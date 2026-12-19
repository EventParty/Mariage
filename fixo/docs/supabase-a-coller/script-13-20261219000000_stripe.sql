-- =====================================================================
-- Script 13 : paiement réel avec Stripe (empreinte puis débit après la visio).
-- À exécuter APRÈS les scripts précédents. SQL Editor > New query > coller > Run.
--
-- Fonctionnement :
--  1. L'app crée la demande (brouillon), puis demande à la fonction Edge `stripe` une empreinte de
--     la carte (PaymentIntent Stripe en capture manuelle). Le montant est calculé par le serveur.
--  2. Empreinte acceptée → `mark_payment_authorized` (serveur seulement) : ligne `payments`
--     (stripe_state = 'authorized') et demande en attente (les intervenants sont prévenus).
--  3. Ensuite la base décide, Stripe exécute : `claim_payment_actions()` liste ce qu'il faut faire
--     selon le statut de la demande, la fonction `stripe` l'exécute chez Stripe :
--       - libérer l'empreinte (annulée, remboursée, devis signé avant débit) : aucun frais ;
--       - débiter (visio terminée : issue « abouti », compte rendu écrit, ou 24 h après l'appel ;
--         devis demandé : au plus tard 6 jours après l'empreinte, avant son expiration à 7 jours) ;
--       - rembourser un débit (remboursée par l'administrateur ou l'intervenant, devis signé).
--     La fonction est réveillée par un déclencheur (pg_net) et toutes les 30 min (pg_cron).
--  4. `simulate_payment` (paiement fictif) reste possible, mais seulement pour l'administrateur.
-- =====================================================================

do $$ begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net indisponible : activez-le dans Database > Extensions';
end $$;

-- État réel chez Stripe (null = paiement simulé, ignoré par la synchronisation).
alter table public.payments
  add column if not exists stripe_state text
    check (stripe_state in ('authorized', 'captured', 'canceled', 'refunded')),
  add column if not exists stripe_error text,
  add column if not exists synced_at timestamptz;
comment on column public.payments.stripe_state is
  'État réel chez Stripe : authorized (empreinte), captured (débité), canceled (empreinte libérée), refunded. Null = paiement simulé.';

-- Une seule empreinte par demande.
do $$ begin
  create unique index if not exists payments_one_per_request on public.payments (request_id);
exception when others then
  raise notice 'Index unique payments_one_per_request non créé (doublons existants) : %', sqlerrm;
end $$;

-- ---------- Paiement simulé : administrateur seulement ----------------
create or replace function public.simulate_payment(rid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare price integer;
begin
  if not public.is_admin() then
    raise exception 'Paiement simulé réservé à l’administrateur : utilisez le vrai paiement';
  end if;
  select coalesce((select visio_price_cents from public.profiles where role = 'expert' order by created_at limit 1), 2500)
    into price;
  perform set_config('allofix.trusted', 'on', true);
  update public.requests set status = 'en_attente'
    where id = rid and client_id = auth.uid() and status = 'brouillon';
  if not found then
    raise exception 'Demande introuvable ou déjà payée';
  end if;
  perform set_config('allofix.trusted', 'off', true);
  insert into public.payments (request_id, stripe_payment_intent_id, amount_cents, status)
    values (rid, 'simulated_' || rid, price, 'empreinte');
end $$;
revoke all on function public.simulate_payment(uuid) from public;
grant execute on function public.simulate_payment(uuid) to authenticated;

-- ---------- Prix de la visio (calculé par le serveur, jamais par l'app) ----
create or replace function public.visio_price_cents()
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((select visio_price_cents from public.profiles where role = 'expert' order by created_at limit 1), 2500);
$$;
revoke all on function public.visio_price_cents() from public, anon, authenticated;
grant execute on function public.visio_price_cents() to service_role;

-- ---------- Empreinte acceptée (fonction Edge `stripe`, service_role) ----
-- Idempotent : appelé par l'app (confirmation) et par le webhook Stripe.
create or replace function public.mark_payment_authorized(rid uuid, pi text, amount integer)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into public.payments (request_id, stripe_payment_intent_id, amount_cents, status, stripe_state, synced_at)
    values (rid, pi, amount, 'empreinte', 'authorized', now())
    on conflict do nothing;
  perform set_config('allofix.trusted', 'on', true);
  update public.requests set status = 'en_attente' where id = rid and status = 'brouillon';
  perform set_config('allofix.trusted', 'off', true);
  return exists (select 1 from public.payments where request_id = rid and stripe_payment_intent_id = pi);
end $$;
revoke all on function public.mark_payment_authorized(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.mark_payment_authorized(uuid, text, integer) to service_role;

-- ---------- Ce que Stripe doit faire (service_role) ---------------------
create or replace function public.claim_payment_actions()
returns table (payment_id uuid, payment_intent text, action text, reason text)
language sql stable security definer set search_path = public as $$
  with p as (
    select p.id, p.stripe_payment_intent_id as pi, p.stripe_state, p.created_at, r.status,
           to_jsonb(r) ->> 'call_outcome' as outcome,
           (to_jsonb(r) ->> 'client_resolved')::boolean as resolved,
           exists (select 1 from public.reports x where x.request_id = r.id) as has_report,
           (select max(c.ended_at) from public.calls c where c.request_id = r.id) as ended_at
    from public.payments p join public.requests r on r.id = p.request_id
    where p.stripe_state in ('authorized', 'captured')
      and p.stripe_payment_intent_id like 'pi\_%'
  )
  select id, pi,
    case
      when stripe_state = 'authorized' and status in ('annulee', 'remboursee', 'devis_signe') then 'cancel'
      when stripe_state = 'captured' and status in ('annulee', 'remboursee', 'devis_signe') then 'refund'
      else 'capture'
    end,
    case status
      when 'annulee' then 'Demande annulée'
      when 'remboursee' then 'Visio remboursée'
      when 'devis_signe' then 'Devis signé : visio offerte'
      else 'Visio réalisée'
    end
  from p
  where (status in ('annulee', 'remboursee', 'devis_signe'))
     or (stripe_state = 'authorized' and (
          (status = 'terminee' and (outcome = 'abouti' or resolved is true or has_report
                                    or ended_at < now() - interval '24 hours'
                                    or created_at < now() - interval '6 days'))
          or (status = 'devis_demande' and created_at < now() - interval '6 days')
        ))
  limit 50;
$$;
revoke all on function public.claim_payment_actions() from public, anon, authenticated;
grant execute on function public.claim_payment_actions() to service_role;

-- ---------- Réveil de la fonction `stripe` ------------------------------
-- Appeler `stripe` sans raison ne fait qu'exécuter ce que la base a décidé : aucun secret nécessaire.
create or replace function public.kick_stripe()
returns void language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://qyzkknmmzbceoglugyck.supabase.co/functions/v1/stripe',
    body := '{"action":"sync"}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
exception when others then
  null; -- pg_net absent : prochaine synchronisation planifiée
end;
$$;
revoke all on function public.kick_stripe() from public, anon, authenticated;

-- Changement de statut d'une demande, nouveau compte rendu, issue de l'appel.
create or replace function public.kick_stripe_on_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.payments p where p.request_id = new.id and p.stripe_state in ('authorized', 'captured')) then
    perform public.kick_stripe();
  end if;
  return null;
end $$;

drop trigger if exists requests_kick_stripe on public.requests;
create trigger requests_kick_stripe after update of status on public.requests
  for each row when (old.status is distinct from new.status)
  execute function public.kick_stripe_on_request();

create or replace function public.kick_stripe_on_report()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.payments p where p.request_id = new.request_id and p.stripe_state = 'authorized') then
    perform public.kick_stripe();
  end if;
  return null;
end $$;
drop trigger if exists reports_kick_stripe on public.reports;
create trigger reports_kick_stripe after insert on public.reports
  for each row execute function public.kick_stripe_on_report();

-- Débits différés (24 h après l'appel, 6 jours pour un devis) : toutes les 30 minutes.
do $$ begin
  create extension if not exists pg_cron;
  perform cron.unschedule('stripe-sync') where exists (select 1 from cron.job where jobname = 'stripe-sync');
  perform cron.schedule('stripe-sync', '*/30 * * * *', 'select public.kick_stripe()');
exception when others then
  raise notice 'pg_cron indisponible : activez-le dans Database > Extensions puis relancez ce script (les débits différés attendront le prochain changement)';
end $$;
