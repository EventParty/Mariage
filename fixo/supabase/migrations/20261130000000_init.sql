-- =====================================================================
-- Dépanéo — schéma initial Supabase (MVP)
-- À exécuter une fois dans Supabase : SQL Editor > New query > coller > Run.
-- Tables : profiles, requests, calls, reports, quotes, payments, ratings.
-- Sécurité : RLS sur toutes les tables, rôles client / expert.
-- Les paiements ne sont écrits que par le serveur (service_role / webhooks Stripe).
-- =====================================================================

-- ---------- Types ----------------------------------------------------
create type public.user_role as enum ('client', 'expert');
create type public.category as enum ('elec', 'vmc', 'borne', 'plomberie', 'chauffage');
create type public.request_status as enum (
  'brouillon', 'payee', 'en_attente', 'acceptee', 'en_visio',
  'terminee', 'devis_demande', 'devis_signe', 'annulee', 'remboursee'
);
create type public.slot_kind as enum ('now', 'later');
create type public.urgency as enum ('faible', 'moyenne', 'haute');
create type public.quote_status as enum ('envoye', 'signe', 'refuse');
create type public.payment_status as enum ('empreinte', 'debite', 'rembourse', 'annule');

-- ---------- Utilitaire : updated_at automatique ----------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- profiles -------------------------------------------------
-- Un profil par compte Supabase Auth. Rôle « client » par défaut.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'client',
  full_name text not null default '',
  email text,
  phone text,
  address text,
  housing text,
  -- Champs expert
  company text,
  title text,                       -- métier et qualifications (ex. IRVE Q1/Q2)
  bio text,
  zone text,
  categories public.category[] not null default '{}',
  visio_price_cents integer not null default 2500 check (visio_price_cents between 500 and 20000),
  available boolean not null default false,
  photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Est-ce que l'utilisateur connecté est un expert ?
-- security definer : lit profiles sans repasser par la RLS (évite la récursion).
create or replace function public.is_expert()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'expert');
$$;

-- Création automatique du profil à l'inscription.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Vrai quand la requête vient d'un utilisateur de l'app (et non de l'éditeur SQL ou du serveur).
create or replace function public.is_end_user()
returns boolean language sql stable as $$
  select auth.uid() is not null and coalesce(auth.role(), '') <> 'service_role';
$$;

-- Un utilisateur ne peut pas changer son propre rôle (seuls l'éditeur SQL et le serveur le peuvent).
create or replace function public.protect_profile_role()
returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and public.is_end_user() then
    raise exception 'Changement de rôle interdit';
  end if;
  return new;
end $$;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_profile_role();

-- ---------- requests -------------------------------------------------
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  expert_id uuid references public.profiles (id) on delete set null,
  category public.category not null,
  symptom_id text not null,
  symptom_label text not null,
  details text[] not null default '{}',
  description text not null default '' check (char_length(description) <= 300),
  housing text,
  photos text[] not null default '{}' check (cardinality(photos) <= 3),  -- chemins dans le bucket request-photos
  slot_kind public.slot_kind not null default 'now',
  slot_at timestamptz,
  status public.request_status not null default 'brouillon',
  -- Copie des coordonnées du client au moment de la demande
  contact_phone text,
  contact_email text,
  contact_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint slot_later_has_time check (slot_kind = 'now' or slot_at is not null)
);
create index requests_client_idx on public.requests (client_id, created_at desc);
create index requests_expert_idx on public.requests (expert_id, created_at desc);
create index requests_status_idx on public.requests (status);
create trigger requests_updated_at before update on public.requests
  for each row execute function public.set_updated_at();

-- Le client ne peut modifier que certains champs, et seulement tant que la demande est un brouillon
-- (sauf pour l'annuler). Le reste du cycle de vie appartient à l'expert ou au serveur.
create or replace function public.guard_request_update()
returns trigger language plpgsql as $$
begin
  if not public.is_end_user() or public.is_expert() then
    return new;
  end if;
  if new.client_id <> old.client_id or new.expert_id is distinct from old.expert_id then
    raise exception 'Champ non modifiable';
  end if;
  if old.status = 'brouillon' and new.status in ('brouillon') then
    return new;
  end if;
  -- Signature d'un devis (via sign_quote) : autorisée seulement si un devis de la demande est signé.
  if old.status = 'devis_demande' and new.status = 'devis_signe'
     and exists (select 1 from public.quotes q where q.request_id = new.id and q.status = 'signe') then
    return new;
  end if;
  if new.status = 'annulee' and old.status in ('brouillon', 'payee', 'en_attente')
     and row(new.category, new.symptom_id, new.details, new.description, new.photos)
         is not distinct from row(old.category, old.symptom_id, old.details, old.description, old.photos) then
    return new;
  end if;
  raise exception 'Modification non autorisée pour le statut %', old.status;
end $$;
create trigger requests_guard_update before update on public.requests
  for each row execute function public.guard_request_update();

-- ---------- calls ----------------------------------------------------
create table public.calls (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests (id) on delete cascade,
  room_name text,                   -- salle Daily / LiveKit / Agora
  started_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer generated always as (
    case when started_at is not null and ended_at is not null
      then greatest(0, extract(epoch from (ended_at - started_at))::integer) end
  ) stored,
  created_at timestamptz not null default now()
);
create index calls_request_idx on public.calls (request_id);

-- ---------- reports --------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.requests (id) on delete cascade,
  expert_id uuid not null references public.profiles (id),
  diagnosis text not null,
  advice text[] not null default '{}',
  urgency public.urgency not null default 'moyenne',
  needs_intervention boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger reports_updated_at before update on public.reports
  for each row execute function public.set_updated_at();

-- ---------- quotes ---------------------------------------------------
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests (id) on delete cascade,
  expert_id uuid not null references public.profiles (id),
  label text not null,
  amount_ht_cents integer not null check (amount_ht_cents >= 0),
  vat_rate numeric(4, 3) not null default 0.200,
  status public.quote_status not null default 'envoye',
  signed_at timestamptz,
  pdf_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index quotes_request_idx on public.quotes (request_id);
create trigger quotes_updated_at before update on public.quotes
  for each row execute function public.set_updated_at();

-- ---------- payments (écrits uniquement par le serveur) -------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests (id) on delete cascade,
  stripe_payment_intent_id text unique,
  amount_cents integer not null check (amount_cents >= 0),
  status public.payment_status not null default 'empreinte',
  refund_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_request_idx on public.payments (request_id);
create trigger payments_updated_at before update on public.payments
  for each row execute function public.set_updated_at();

-- ---------- ratings --------------------------------------------------
create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.requests (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  expert_id uuid not null references public.profiles (id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 500),
  created_at timestamptz not null default now()
);
create index ratings_expert_idx on public.ratings (expert_id, created_at desc);

-- Note moyenne publique des experts.
create view public.expert_ratings with (security_invoker = on) as
  select expert_id, round(avg(stars)::numeric, 1) as rating, count(*) as reviews
  from public.ratings group by expert_id;

-- ---------- Accès : est-ce que je participe à cette demande ? --------
create or replace function public.can_access_request(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.requests r
    where r.id = rid and (r.client_id = auth.uid() or public.is_expert())
  );
$$;

-- ---------- Row Level Security ---------------------------------------
alter table public.profiles enable row level security;
alter table public.requests enable row level security;
alter table public.calls    enable row level security;
alter table public.reports  enable row level security;
alter table public.quotes   enable row level security;
alter table public.payments enable row level security;
alter table public.ratings  enable row level security;

-- profiles : je lis et modifie le mien ; tout le monde lit les experts ; l'expert lit ses clients.
create policy "profiles: lire le mien" on public.profiles for select to authenticated
  using (id = auth.uid());
create policy "profiles: lire les experts" on public.profiles for select to authenticated
  using (role = 'expert');
create policy "profiles: l'expert lit ses clients" on public.profiles for select to authenticated
  using (public.is_expert() and exists (select 1 from public.requests r where r.client_id = profiles.id));
create policy "profiles: modifier le mien" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- requests : le client gère les siennes ; l'expert voit et traite toutes les demandes (MVP : un seul expert).
create policy "requests: le client lit les siennes" on public.requests for select to authenticated
  using (client_id = auth.uid());
create policy "requests: le client crée" on public.requests for insert to authenticated
  with check (client_id = auth.uid() and status = 'brouillon' and expert_id is null);
create policy "requests: le client modifie les siennes" on public.requests for update to authenticated
  using (client_id = auth.uid()) with check (client_id = auth.uid());
create policy "requests: l'expert lit tout" on public.requests for select to authenticated
  using (public.is_expert());
create policy "requests: l'expert traite" on public.requests for update to authenticated
  using (public.is_expert()) with check (public.is_expert());

-- calls / reports : lecture par les participants, écriture par l'expert.
create policy "calls: lire" on public.calls for select to authenticated
  using (public.can_access_request(request_id));
create policy "calls: l'expert écrit" on public.calls for all to authenticated
  using (public.is_expert()) with check (public.is_expert());

create policy "reports: lire" on public.reports for select to authenticated
  using (public.can_access_request(request_id));
create policy "reports: l'expert écrit" on public.reports for all to authenticated
  using (public.is_expert()) with check (public.is_expert() and expert_id = auth.uid());

-- quotes : lecture par les participants, écriture par l'expert ; signature via sign_quote().
create policy "quotes: lire" on public.quotes for select to authenticated
  using (public.can_access_request(request_id));
create policy "quotes: l'expert écrit" on public.quotes for all to authenticated
  using (public.is_expert()) with check (public.is_expert() and expert_id = auth.uid());

-- payments : lecture seule pour les participants (écriture : service_role, qui ignore la RLS).
create policy "payments: lire" on public.payments for select to authenticated
  using (public.can_access_request(request_id));

-- ratings : avis publics ; le client note une demande terminée qui lui appartient.
create policy "ratings: lire" on public.ratings for select to authenticated using (true);
create policy "ratings: le client note" on public.ratings for insert to authenticated
  with check (
    client_id = auth.uid()
    and exists (
      select 1 from public.requests r
      where r.id = request_id and r.client_id = auth.uid() and r.expert_id = ratings.expert_id
        and r.status in ('terminee', 'devis_demande', 'devis_signe')
    )
  );

-- ---------- Le client signe un devis ---------------------------------
-- Passe le devis à « signe » et la demande à « devis_signe ». Le remboursement de la visio
-- est déclenché côté serveur (webhook / fonction Edge) en lisant ce changement.
create or replace function public.sign_quote(qid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  select q.request_id into rid
  from public.quotes q join public.requests r on r.id = q.request_id
  where q.id = qid and q.status = 'envoye' and r.client_id = auth.uid();
  if rid is null then
    raise exception 'Devis introuvable ou déjà traité';
  end if;
  update public.quotes set status = 'signe', signed_at = now() where id = qid;
  update public.requests set status = 'devis_signe' where id = rid;
end $$;
revoke all on function public.sign_quote(uuid) from public;
grant execute on function public.sign_quote(uuid) to authenticated;

-- ---------- Stockage des photos --------------------------------------
-- Bucket privé ; chemin attendu : <id du client>/<id de la demande>/<fichier>.
insert into storage.buckets (id, name, public)
values ('request-photos', 'request-photos', false)
on conflict (id) do nothing;

create policy "photos: le client dépose dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'request-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos: le client lit les siennes" on storage.objects for select to authenticated
  using (bucket_id = 'request-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos: le client supprime les siennes" on storage.objects for delete to authenticated
  using (bucket_id = 'request-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos: l'expert lit tout" on storage.objects for select to authenticated
  using (bucket_id = 'request-photos' and public.is_expert());

-- ---------- Temps réel (file d'attente expert, statut côté client) ---
alter publication supabase_realtime add table public.requests;
