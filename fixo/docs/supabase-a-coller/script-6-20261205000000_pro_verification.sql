-- =====================================================================
-- Dépanéo — vérification des artisans (badge « Pro vérifié »)
-- Un compte envoie une candidature (SIRET vérifié par l'app + attestation RC Pro avec sa date
-- de fin) ; un administrateur (Alex) la valide depuis l'app. Validation = rôle expert + badge.
-- Électricité, VMC, bornes et chauffage/gaz sont réservés aux pros dont l'attestation est à jour.
-- À exécuter APRÈS les scripts précédents (SQL Editor > New query > Run).
-- =====================================================================

-- ---------- Profil : administrateur, SIRET, assurance ---------------
alter table public.profiles
  add column if not exists is_admin boolean not null default false,
  add column if not exists siret text check (siret is null or siret ~ '^[0-9]{14}$'),
  add column if not exists rc_pro_insurer text,
  add column if not exists rc_pro_expires_on date,
  add column if not exists verified_at timestamptz;

-- Les experts existants (Alex) deviennent administrateurs et gardent leur accès :
-- 30 jours pour envoyer leur attestation depuis l'app.
update public.profiles
   set is_admin = true,
       verified_at = coalesce(verified_at, now()),
       rc_pro_expires_on = coalesce(rc_pro_expires_on, current_date + 30)
 where role = 'expert';

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_admin);
$$;

-- Pro vérifié = expert validé dont l'attestation RC Pro n'est pas expirée.
create or replace function public.is_verified_pro(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = uid and role = 'expert' and verified_at is not null and rc_pro_expires_on >= current_date
  );
$$;

-- Catégories réservées aux pros vérifiés (risque électrique ou gaz).
create or replace function public.is_pro_only(c public.category)
returns boolean language sql immutable as $$
  select c in ('elec', 'vmc', 'borne', 'chauffage');
$$;

-- Rôle, administrateur, SIRET, assurance et consentement : non modifiables par l'utilisateur lui-même
-- (seulement via les fonctions accept_terms / review_pro_application, l'éditeur SQL ou le serveur).
create or replace function public.protect_profile_role()
returns trigger language plpgsql as $$
begin
  if public.is_end_user() and current_setting('allofix.trusted', true) is distinct from 'on' then
    if new.role is distinct from old.role then
      raise exception 'Changement de rôle interdit';
    end if;
    if new.terms_version is distinct from old.terms_version or new.terms_accepted_at is distinct from old.terms_accepted_at then
      raise exception 'Consentement modifiable uniquement via accept_terms';
    end if;
    if row(new.is_admin, new.siret, new.rc_pro_insurer, new.rc_pro_expires_on, new.verified_at)
       is distinct from row(old.is_admin, old.siret, old.rc_pro_insurer, old.rc_pro_expires_on, old.verified_at) then
      raise exception 'Informations de vérification modifiables uniquement par Dépanéo';
    end if;
  end if;
  return new;
end $$;

-- ---------- Candidatures -------------------------------------------
create table if not exists public.pro_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null default 'inscription' check (kind in ('inscription', 'renouvellement')),
  full_name text not null default '',
  phone text,
  siret text not null check (siret ~ '^[0-9]{14}$'),
  company text not null default '',
  naf text,                          -- code d'activité trouvé par l'app dans l'annuaire des entreprises
  siret_checked boolean not null default false,  -- l'app a trouvé un établissement actif
  trade text not null default '',    -- métier et qualifications déclarés
  categories public.category[] not null default '{}',
  insurer text not null default '',
  rc_pro_path text not null,         -- chemin dans le bucket pro-documents
  rc_pro_expires_on date not null,
  status text not null default 'en_attente' check (status in ('en_attente', 'validee', 'refusee')),
  review_note text,
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists pro_applications_user_idx on public.pro_applications (user_id, created_at desc);
-- Une seule candidature en attente à la fois.
create unique index if not exists pro_applications_one_pending on public.pro_applications (user_id) where status = 'en_attente';

alter table public.pro_applications enable row level security;

create policy "candidatures: lire les miennes" on public.pro_applications for select to authenticated
  using (user_id = auth.uid());
create policy "candidatures: l'admin lit tout" on public.pro_applications for select to authenticated
  using (public.is_admin());
create policy "candidatures: déposer la mienne" on public.pro_applications for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'en_attente' and review_note is null and reviewed_at is null and reviewed_by is null
    and rc_pro_expires_on > current_date
    and split_part(rc_pro_path, '/', 1) = auth.uid()::text
  );
-- Pas de policy update / delete : la décision passe par review_pro_application().

-- ---------- Décision de l'administrateur ----------------------------
create or replace function public.review_pro_application(aid uuid, approve boolean, note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare a public.pro_applications;
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs Dépanéo'; end if;
  select * into a from public.pro_applications where id = aid and status = 'en_attente' for update;
  if a.id is null then raise exception 'Candidature introuvable ou déjà traitée'; end if;
  if not approve and coalesce(trim(note), '') = '' then raise exception 'Indiquez le motif du refus'; end if;

  update public.pro_applications
     set status = case when approve then 'validee' else 'refusee' end,
         review_note = nullif(trim(note), ''), reviewed_at = now(), reviewed_by = auth.uid()
   where id = aid;

  if approve then
    perform set_config('allofix.trusted', 'on', true);
    update public.profiles p set
      role = 'expert',
      siret = a.siret,
      rc_pro_insurer = nullif(a.insurer, ''),
      rc_pro_expires_on = a.rc_pro_expires_on,
      verified_at = now(),
      company = case when coalesce(p.company, '') = '' then a.company else p.company end,
      title = case when coalesce(p.title, '') = '' then a.trade else p.title end,
      categories = case when a.kind = 'inscription' and cardinality(a.categories) > 0 then a.categories else p.categories end
    where p.id = a.user_id;
    perform set_config('allofix.trusted', 'off', true);
  end if;
end $$;
revoke all on function public.review_pro_application(uuid, boolean, text) from public;
grant execute on function public.review_pro_application(uuid, boolean, text) to authenticated;

-- ---------- Catégories réservées aux pros à jour --------------------
-- Un expert dont l'attestation est expirée (ou jamais validée) ne peut pas accepter une demande
-- en électricité, VMC, borne ou chauffage/gaz. Le rappel d'un client déjà en cours reste possible.
create or replace function public.require_verified_pro()
returns trigger language plpgsql as $$
begin
  if public.is_end_user() and public.is_expert()
     and old.status in ('payee', 'en_attente') and new.status in ('acceptee', 'en_visio')
     and public.is_pro_only(new.category) and not public.is_verified_pro(auth.uid()) then
    raise exception 'Vérification Pro requise : attestation RC Pro manquante ou expirée';
  end if;
  return new;
end $$;
drop trigger if exists requests_require_verified_pro on public.requests;
create trigger requests_require_verified_pro before update on public.requests
  for each row execute function public.require_verified_pro();

-- ---------- Documents (bucket privé) --------------------------------
-- Chemin attendu : <id utilisateur>/<fichier>. Lus par leur propriétaire et les administrateurs.
insert into storage.buckets (id, name, public)
values ('pro-documents', 'pro-documents', false)
on conflict (id) do nothing;

create policy "documents pro: déposer dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'pro-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "documents pro: lire les siens" on storage.objects for select to authenticated
  using (bucket_id = 'pro-documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "documents pro: l'admin lit tout" on storage.objects for select to authenticated
  using (bucket_id = 'pro-documents' and public.is_admin());
create policy "documents pro: supprimer les siens" on storage.objects for delete to authenticated
  using (bucket_id = 'pro-documents' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Badge visible des clients -------------------------------
create or replace view public.public_experts with (security_invoker = off) as
  select
    p.id,
    p.full_name,
    p.company,
    p.title,
    p.bio,
    p.zone,
    p.categories,
    p.visio_price_cents,
    p.available,
    p.photo_url,
    p.created_at,
    r.rating,
    coalesce(r.reviews, 0) as reviews,
    (p.verified_at is not null and p.rc_pro_expires_on >= current_date) as verified
  from public.profiles p
  left join (
    select expert_id, round(avg(stars)::numeric, 1) as rating, count(*) as reviews
    from public.ratings group by expert_id
  ) r on r.expert_id = p.id
  where p.role = 'expert';

revoke all on public.public_experts from public;
grant select on public.public_experts to anon, authenticated;
