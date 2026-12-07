-- Script 9 : notifications push (Expo), même application fermée.
--  - Nouvelle demande libre (payée, sans intervenant) → les intervenants disponibles de la catégorie.
--  - Visio lancée par l'intervenant (ou rappel) → le client.
-- Fonctionnement : un déclencheur sur `requests` écrit dans la file `push_outbox`, puis réveille la
-- fonction Edge `notify` (pg_net). La fonction lit la file avec `claim_push_batch()` (réservée au
-- serveur) et envoie au service push d'Expo. Appeler `notify` sans raison ne fait que vider la file :
-- aucun secret nécessaire, aucune notification inventée possible.
-- Sans pg_net, rien ne bloque : la file attend le prochain appel (l'app appelle aussi `notify`).

do $$ begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net indisponible : activez-le dans Database > Extensions (les notifications partiront au prochain appel de l''app)';
end $$;

-- Jetons des téléphones (un jeton = un appareil ; il suit le dernier compte connecté dessus).
create table if not exists public.push_tokens (
  token text primary key check (token ~ '^Expo(nent)?PushToken\[[^]]+\]$' and char_length(token) <= 200),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;
-- Aucune policy : lecture et écriture seulement par les fonctions ci-dessous et le serveur.

create or replace function public.register_push_token(p_token text, p_platform text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, auth.uid(), nullif(p_platform, ''))
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

create or replace function public.unregister_push_token(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke all on function public.register_push_token(text, text) from public, anon;
revoke all on function public.unregister_push_token(text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;

-- File d'envoi.
create table if not exists public.push_outbox (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('new_request', 'expert_ready', 'expert_recall')),
  request_id uuid not null references public.requests (id) on delete cascade,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  result jsonb
);
create index if not exists push_outbox_pending_idx on public.push_outbox (id) where sent_at is null;
alter table public.push_outbox enable row level security;
-- Aucune policy : invisible depuis l'app.

-- Réveille la fonction Edge `notify` (asynchrone ; annulé si la transaction échoue).
create or replace function public.kick_push()
returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://qyzkknmmzbceoglugyck.supabase.co/functions/v1/notify',
    body := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
exception when others then
  null; -- pg_net absent : la file sera vidée au prochain appel
end;
$$;
revoke all on function public.kick_push() from public, anon, authenticated;

create or replace function public.queue_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  was_free boolean := tg_op = 'UPDATE' and old.expert_id is null and old.status in ('payee', 'en_attente');
  kind text;
begin
  if new.expert_id is null and new.status in ('payee', 'en_attente') and not was_free then
    kind := 'new_request';
  elsif tg_op = 'UPDATE' and new.status = 'en_visio' and old.status is distinct from 'en_visio' then
    kind := case when old.status in ('terminee', 'devis_demande', 'devis_signe') then 'expert_recall' else 'expert_ready' end;
  end if;
  if kind is not null then
    insert into public.push_outbox (kind, request_id) values (kind, new.id);
    perform public.kick_push();
  end if;
  return null;
end;
$$;

drop trigger if exists requests_queue_push on public.requests;
create trigger requests_queue_push after insert or update of status, expert_id on public.requests
  for each row execute function public.queue_push();

-- Libellé lisible d'une catégorie (pour le texte de la notification).
create or replace function public.category_label(c public.category)
returns text language sql immutable as $$
  select case c::text
    when 'elec' then 'Électricité'
    when 'vmc' then 'VMC'
    when 'borne' then 'Borne de recharge'
    when 'chauffage' then 'Chauffage'
    when 'plomberie' then 'Plomberie'
    when 'menuiserie' then 'Menuiserie / serrurerie'
    when 'bricolage' then 'Bricolage / montage'
    when 'electromenager' then 'Électroménager'
    else initcap(c::text)
  end;
$$;

-- Prend les envois en attente (au plus 50 éléments de file) et renvoie un message par appareil.
-- Réservée au serveur (clé secrète de la fonction Edge). Pas de données personnelles du client
-- dans le texte : seulement la catégorie, le symptôme et le créneau.
create or replace function public.claim_push_batch()
returns table (outbox_id bigint, token text, title text, body text, data jsonb)
language plpgsql security definer set search_path = public as $$
begin
  -- Ménage : la file ne garde que 30 jours.
  delete from public.push_outbox where created_at < now() - interval '30 days';
  return query
  with claimed as (
    update public.push_outbox o set sent_at = now()
    where o.id in (
      select id from public.push_outbox where sent_at is null order by id limit 50 for update skip locked
    )
    returning o.id, o.kind, o.request_id, o.created_at
  ),
  live as (
    -- Ignore les événements périmés (plus de 30 min) ou dépassés (demande déjà prise, visio finie).
    select c.*, r.category, r.symptom_label, r.slot_kind, r.slot_at, r.client_id, r.expert_id
    from claimed c join public.requests r on r.id = c.request_id
    where c.created_at > now() - interval '30 minutes'
      and case c.kind
            when 'new_request' then r.expert_id is null and r.status in ('payee', 'en_attente')
            else r.status = 'en_visio'
          end
  )
  select l.id, t.token,
    'Nouvelle demande · ' || public.category_label(l.category),
    '« ' || l.symptom_label || ' » · '
      || case when l.slot_kind = 'later' and l.slot_at is not null
           then 'créneau le ' || to_char(l.slot_at at time zone 'Europe/Paris', 'DD/MM à HH24"h"MI')
           else 'visio maintenant' end
      || '. Touchez pour la prendre.',
    jsonb_build_object('type', 'new-request', 'requestId', l.request_id)
  from live l
  join public.profiles p on p.role = 'expert' and l.category = any (p.categories)
    and (p.available or l.slot_kind = 'later') -- indisponible : seulement les créneaux
    and p.id <> l.client_id
    and (not public.is_pro_only(l.category) or public.is_verified_pro(p.id))
  join public.push_tokens t on t.user_id = p.id
  where l.kind = 'new_request'
  union all
  select l.id, t.token,
    'Dépanéo',
    coalesce(nullif(split_part(e.full_name, ' ', 1), ''), 'Votre intervenant')
      || case when l.kind = 'expert_recall' then ' vous rappelle, rejoignez la visio' else ' vous attend, rejoignez la visio' end,
    jsonb_build_object('type', 'expert-ready', 'requestId', l.request_id)
  from live l
  left join public.profiles e on e.id = l.expert_id
  join public.push_tokens t on t.user_id = l.client_id
  where l.kind in ('expert_ready', 'expert_recall');
end;
$$;
revoke all on function public.claim_push_batch() from public, anon, authenticated;
grant execute on function public.claim_push_batch() to service_role;

-- Un intervenant tout juste validé est « Disponible » : sinon il ne recevrait aucune demande immédiate.
create or replace function public.new_provider_available()
returns trigger language plpgsql as $$
begin
  if new.role = 'expert' and old.role is distinct from 'expert' then
    new.available := true;
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_new_provider_available on public.profiles;
create trigger profiles_new_provider_available before update of role on public.profiles
  for each row execute function public.new_provider_available();
