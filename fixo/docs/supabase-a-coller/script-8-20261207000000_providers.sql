-- =====================================================================
-- Dépanéo — nouveaux métiers, particuliers bricoleurs, une demande = un intervenant
-- 1. Catégories plomberie (déjà là), menuiserie / serrurerie, bricolage / montage, électroménager.
-- 2. Deux sortes d'intervenants : « pro » (SIRET + RC Pro, badge) et « particulier » (compétences
--    déclarées, jamais électricité / VMC / bornes / chauffage-gaz).
-- 3. Chaque intervenant ne voit que les demandes libres de SES compétences, puis seulement celles
--    qu'il a prises. Le premier qui accepte prend la demande.
-- 4. Coordonnées du client (téléphone, e-mail, adresse) rangées à part, lisibles seulement par le
--    client, l'intervenant qui a pris la demande et l'administrateur. Avant acceptation, l'intervenant
--    ne voit que « Prénom I. · Ville ».
-- À exécuter APRÈS les scripts précédents (SQL Editor > New query > Run).
-- Ensuite, redéployer la fonction livekit-token (docs/supabase-a-coller/fonction-livekit-token.ts).
-- =====================================================================

-- ---------- 1. Catégories --------------------------------------------
-- (Ces valeurs ne sont pas utilisées plus bas : PostgreSQL l'interdit dans la même transaction.)
alter type public.category add value if not exists 'menuiserie';
alter type public.category add value if not exists 'bricolage';
alter type public.category add value if not exists 'electromenager';

-- ---------- 2. Pro ou particulier ------------------------------------
alter table public.profiles
  add column if not exists provider_kind text check (provider_kind in ('pro', 'particulier'));
update public.profiles set provider_kind = 'pro' where role = 'expert' and provider_kind is null;

-- Le badge est réservé aux pros.
create or replace function public.is_verified_pro(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = uid and role = 'expert' and coalesce(provider_kind, 'pro') = 'pro'
      and verified_at is not null and rc_pro_expires_on >= current_date
  );
$$;

create or replace function public.has_pro_only(cats public.category[])
returns boolean language sql immutable as $$
  select exists (select 1 from unnest(cats) c where public.is_pro_only(c));
$$;

-- Champs protégés + un particulier ne peut pas s'ajouter une catégorie réservée aux pros.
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
    if row(new.is_admin, new.siret, new.rc_pro_insurer, new.rc_pro_expires_on, new.verified_at, new.provider_kind)
       is distinct from row(old.is_admin, old.siret, old.rc_pro_insurer, old.rc_pro_expires_on, old.verified_at, old.provider_kind) then
      raise exception 'Informations de vérification modifiables uniquement par Dépanéo';
    end if;
  end if;
  if new.provider_kind = 'particulier' and public.has_pro_only(new.categories) then
    raise exception 'Catégorie réservée aux pros vérifiés';
  end if;
  return new;
end $$;

-- ---------- Candidatures de particuliers -----------------------------
alter table public.pro_applications
  add column if not exists applicant_kind text not null default 'pro' check (applicant_kind in ('pro', 'particulier'));
alter table public.pro_applications
  alter column siret drop not null,
  alter column rc_pro_path drop not null,
  alter column rc_pro_expires_on drop not null;
alter table public.pro_applications drop constraint if exists pro_applications_pro_fields;
alter table public.pro_applications add constraint pro_applications_pro_fields check (
  applicant_kind = 'particulier' or (siret is not null and rc_pro_path is not null and rc_pro_expires_on is not null)
);

drop policy if exists "candidatures: déposer la mienne" on public.pro_applications;
create policy "candidatures: déposer la mienne" on public.pro_applications for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'en_attente' and review_note is null and reviewed_at is null and reviewed_by is null
    and (
      (applicant_kind = 'pro' and rc_pro_expires_on > current_date and split_part(rc_pro_path, '/', 1) = auth.uid()::text)
      or (applicant_kind = 'particulier' and kind = 'inscription' and siret is null and rc_pro_path is null
          and rc_pro_expires_on is null and cardinality(categories) > 0 and not public.has_pro_only(categories))
    )
  );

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
    if a.applicant_kind = 'particulier' then
      update public.profiles p set
        role = 'expert',
        provider_kind = 'particulier',
        title = case when coalesce(p.title, '') = '' then a.trade else p.title end,
        categories = array(select c from unnest(a.categories) c where not public.is_pro_only(c))
      where p.id = a.user_id;
    else
      update public.profiles p set
        role = 'expert',
        provider_kind = 'pro',
        siret = a.siret,
        rc_pro_insurer = nullif(a.insurer, ''),
        rc_pro_expires_on = a.rc_pro_expires_on,
        verified_at = now(),
        company = case when coalesce(p.company, '') = '' then a.company else p.company end,
        title = case when coalesce(p.title, '') = '' then a.trade else p.title end,
        categories = case when a.kind = 'inscription' and cardinality(a.categories) > 0 then a.categories else p.categories end
      where p.id = a.user_id;
    end if;
    perform set_config('allofix.trusted', 'off', true);
  end if;
end $$;
revoke all on function public.review_pro_application(uuid, boolean, text) from public;
grant execute on function public.review_pro_application(uuid, boolean, text) to authenticated;

-- ---------- 3. Qui voit quelle demande -------------------------------
-- Intervenant : les demandes qu'il a prises, et les demandes libres (payées, en attente) de ses
-- compétences (catégories réservées : seulement s'il a le badge). Administrateur : tout.
create or replace function public.expert_sees(eid uuid, cat public.category, st public.request_status)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'expert'
      and (
        eid = p.id
        or (eid is null and st in ('payee', 'en_attente') and cat = any (p.categories)
            and (not public.is_pro_only(cat) or public.is_verified_pro(p.id)))
      )
  );
$$;

-- L'intervenant qui a pris la demande (ou l'administrateur).
create or replace function public.is_assigned(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from public.requests r where r.id = rid and r.expert_id = auth.uid());
$$;

create or replace function public.can_access_request(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.requests r
    where r.id = rid and (r.client_id = auth.uid() or public.expert_sees(r.expert_id, r.category, r.status))
  );
$$;

drop policy if exists "requests: l'expert lit tout" on public.requests;
drop policy if exists "requests: l'expert traite" on public.requests;
drop policy if exists "requests: l'intervenant lit" on public.requests;
drop policy if exists "requests: l'intervenant traite" on public.requests;
create policy "requests: l'intervenant lit" on public.requests for select to authenticated
  using (public.expert_sees(expert_id, category, status));
create policy "requests: l'intervenant traite" on public.requests for update to authenticated
  using (public.expert_sees(expert_id, category, status))
  with check (expert_id = auth.uid() or public.is_admin());

-- Prendre une demande : seulement une demande libre, et pour soi. Le premier qui accepte la garde
-- (la seconde mise à jour concurrente ne trouve plus la ligne : 0 ligne modifiée).
create or replace function public.guard_assignment()
returns trigger language plpgsql as $$
begin
  if public.is_end_user() and current_setting('allofix.trusted', true) is distinct from 'on'
     and public.is_expert() and not public.is_admin()
     and new.expert_id is distinct from old.expert_id
     and (old.expert_id is not null or new.expert_id is distinct from auth.uid()) then
    raise exception 'Demande déjà prise par un autre intervenant';
  end if;
  return new;
end $$;
drop trigger if exists requests_guard_assignment on public.requests;
create trigger requests_guard_assignment before update on public.requests
  for each row execute function public.guard_assignment();

-- Appels, comptes rendus, devis : écrits par l'intervenant de la demande seulement.
drop policy if exists "calls: l'expert écrit" on public.calls;
drop policy if exists "calls: l'intervenant écrit" on public.calls;
create policy "calls: l'intervenant écrit" on public.calls for all to authenticated
  using (public.is_assigned(request_id)) with check (public.is_assigned(request_id));
drop policy if exists "reports: l'expert écrit" on public.reports;
drop policy if exists "reports: l'intervenant écrit" on public.reports;
create policy "reports: l'intervenant écrit" on public.reports for all to authenticated
  using (public.is_assigned(request_id)) with check (public.is_assigned(request_id) and expert_id = auth.uid());
drop policy if exists "quotes: l'expert écrit" on public.quotes;

-- Devis : réservés aux pros (un particulier n'émet pas de devis professionnel).
create or replace function public.is_pro_provider(uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = uid and role = 'expert' and coalesce(provider_kind, 'pro') = 'pro');
$$;
drop policy if exists "quotes: l'intervenant écrit" on public.quotes;
create policy "quotes: l'intervenant écrit" on public.quotes for all to authenticated
  using (public.is_assigned(request_id))
  with check (public.is_assigned(request_id) and expert_id = auth.uid() and public.is_pro_provider(auth.uid()));

create or replace function public.request_quote(rid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('allofix.trusted', 'on', true);
  update public.requests r set status = 'devis_demande'
    where r.id = rid and r.client_id = auth.uid() and r.status = 'terminee'
      and exists (select 1 from public.reports p where p.request_id = r.id and p.needs_intervention)
      and public.is_pro_provider(r.expert_id);
  if not found then
    raise exception 'Devis impossible pour cette demande';
  end if;
  perform set_config('allofix.trusted', 'off', true);
end $$;
revoke all on function public.request_quote(uuid) from public;
grant execute on function public.request_quote(uuid) to authenticated;

-- Photos : l'intervenant lit celles des demandes qu'il voit (chemin <client>/<demande>/<fichier>).
create or replace function public.try_uuid(t text)
returns uuid language plpgsql immutable as $$
begin
  return t::uuid;
exception when others then
  return null;
end $$;
drop policy if exists "photos: l'expert lit tout" on storage.objects;
drop policy if exists "photos: l'intervenant lit" on storage.objects;
create policy "photos: l'intervenant lit" on storage.objects for select to authenticated
  using (bucket_id = 'request-photos' and public.can_access_request(public.try_uuid((storage.foldername(name))[2])));

-- Profils : plus de lecture libre des intervenants (adresse, téléphone…) ; la fiche publique passe
-- par la vue public_experts. Le client lit l'intervenant de ses demandes, l'intervenant lit les
-- clients des demandes qu'il a prises, l'administrateur lit tout.
drop policy if exists "profiles: lire les experts" on public.profiles;
drop policy if exists "profiles: l'expert lit ses clients" on public.profiles;
drop policy if exists "profiles: le client lit son intervenant" on public.profiles;
drop policy if exists "profiles: l'intervenant lit ses clients" on public.profiles;
drop policy if exists "profiles: l'admin lit tout" on public.profiles;
create policy "profiles: le client lit son intervenant" on public.profiles for select to authenticated
  using (exists (select 1 from public.requests r where r.client_id = auth.uid() and r.expert_id = profiles.id));
create policy "profiles: l'intervenant lit ses clients" on public.profiles for select to authenticated
  using (exists (select 1 from public.requests r where r.expert_id = auth.uid() and r.client_id = profiles.id));
create policy "profiles: l'admin lit tout" on public.profiles for select to authenticated
  using (public.is_admin());

-- ---------- 4. Coordonnées du client ---------------------------------
create table if not exists public.request_contacts (
  request_id uuid primary key references public.requests (id) on delete cascade deferrable initially deferred,
  phone text,
  email text,
  address text
);
alter table public.request_contacts enable row level security;
drop policy if exists "coordonnées: client, intervenant, admin" on public.request_contacts;
create policy "coordonnées: client, intervenant, admin" on public.request_contacts for select to authenticated
  using (exists (
    select 1 from public.requests r
    where r.id = request_id and (r.client_id = auth.uid() or r.expert_id = auth.uid() or public.is_admin())
  ));
-- Pas d'écriture directe : le déclencheur ci-dessous range les coordonnées.

alter table public.requests add column if not exists client_label text;

-- « Karim B. · Rezé » à partir du nom du profil et de l'adresse « rue, 44400 Rezé ».
create or replace function public.make_client_label(full_name text, address text)
returns text language sql immutable as $$
  select nullif(concat_ws(' · ',
    nullif(trim(concat_ws(' ',
      split_part(trim(coalesce(full_name, '')), ' ', 1),
      case when position(' ' in trim(coalesce(full_name, ''))) > 0
           then upper(left(regexp_replace(trim(full_name), '^.*\s', ''), 1)) || '.' end)), ''),
    nullif(trim(substring(coalesce(address, '') from '[0-9]{5}\s+([^,]+)$')), '')
  ), '');
$$;

-- À l'insertion (et si l'app renvoie des coordonnées plus tard) : copie dans request_contacts,
-- effacement dans requests, calcul de l'étiquette « Prénom I. · Ville ».
create or replace function public.stash_request_contact()
returns trigger language plpgsql security definer set search_path = public as $$
declare name text;
begin
  if tg_op = 'INSERT' then
    select full_name into name from public.profiles where id = new.client_id;
    new.client_label := public.make_client_label(name, new.contact_address);
  end if;
  if new.contact_phone is not null or new.contact_email is not null or new.contact_address is not null then
    insert into public.request_contacts (request_id, phone, email, address)
    values (new.id, new.contact_phone, new.contact_email, new.contact_address)
    on conflict (request_id) do update
      set phone = coalesce(excluded.phone, request_contacts.phone),
          email = coalesce(excluded.email, request_contacts.email),
          address = coalesce(excluded.address, request_contacts.address);
    new.contact_phone := null;
    new.contact_email := null;
    new.contact_address := null;
  end if;
  return new;
end $$;
drop trigger if exists requests_stash_contact on public.requests;
create trigger requests_stash_contact before insert or update of contact_phone, contact_email, contact_address on public.requests
  for each row execute function public.stash_request_contact();

-- Demandes existantes.
insert into public.request_contacts (request_id, phone, email, address)
  select id, contact_phone, contact_email, contact_address from public.requests
  where contact_phone is not null or contact_email is not null or contact_address is not null
  on conflict (request_id) do nothing;
update public.requests r
   set client_label = public.make_client_label(p.full_name, coalesce(r.contact_address, c.address))
  from public.profiles p, public.request_contacts c
 where p.id = r.client_id and c.request_id = r.id and r.client_label is null;
update public.requests r
   set client_label = public.make_client_label(p.full_name, null)
  from public.profiles p
 where p.id = r.client_id and r.client_label is null;
alter table public.requests disable trigger requests_stash_contact;
update public.requests set contact_phone = null, contact_email = null, contact_address = null
 where contact_phone is not null or contact_email is not null or contact_address is not null;
alter table public.requests enable trigger requests_stash_contact;

-- ---------- Fiche publique des intervenants --------------------------
-- Particulier : prénom + initiale seulement. Badge : pros à jour seulement.
create or replace view public.public_experts with (security_invoker = off) as
  select
    p.id,
    case when p.provider_kind = 'particulier' then public.make_client_label(p.full_name, null) else p.full_name end as full_name,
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
    (coalesce(p.provider_kind, 'pro') = 'pro' and p.verified_at is not null and p.rc_pro_expires_on >= current_date) as verified,
    coalesce(p.provider_kind, 'pro') as provider_kind
  from public.profiles p
  left join (
    select expert_id, round(avg(stars)::numeric, 1) as rating, count(*) as reviews
    from public.ratings group by expert_id
  ) r on r.expert_id = p.id
  where p.role = 'expert';

revoke all on public.public_experts from public;
grant select on public.public_experts to anon, authenticated;
