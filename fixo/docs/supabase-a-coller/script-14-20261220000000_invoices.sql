-- =====================================================================
-- Script 14 : factures automatiques (après le débit de la visio) et avoirs (après un remboursement).
-- À exécuter APRÈS le script 13 (Stripe). SQL Editor > New query > coller > Run. Rejouable.
--
-- Fonctionnement :
--  - Visio débitée chez Stripe (payments.stripe_state = 'captured') → facture « F-2026-00001 »
--    du montant réellement débité (tarif de l'intervenant).
--  - Visio remboursée après débit (stripe_state = 'refunded') → avoir « AV-2026-00001 » qui annule la facture.
--  - Une empreinte libérée sans débit (annulation avant la visio) ne donne lieu à aucune facture.
--  - Numérotation continue, sans trou, par année (une série F, une série AV), attribuée par la base.
--  - La fonction Edge `stripe` appelle issue_pending_invoices() après chaque synchronisation,
--    fabrique le PDF (bucket privé `invoices`) et l'envoie au client par e-mail.
--  - Les factures sont conservées 10 ans (obligation comptable) : elles survivent à la suppression
--    du compte client (copie des coordonnées dans la facture, liens remis à null).
-- Émetteur : EVENT PARTY (src/legal.ts, COMPANY), TVA 20 % incluse dans les prix affichés (TTC).
-- =====================================================================

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  kind text not null check (kind in ('facture', 'avoir')),
  payment_id uuid references public.payments (id) on delete set null,
  request_id uuid references public.requests (id) on delete set null,
  client_id uuid references auth.users (id) on delete set null,
  credit_for uuid references public.invoices (id),
  issued_at timestamptz not null default now(),
  service_date date not null,
  client_name text not null,
  client_email text,
  client_address text,
  description text not null,
  amount_ttc_cents integer not null check (amount_ttc_cents > 0),
  vat_rate numeric(4, 2) not null,
  amount_ht_cents integer not null,
  vat_cents integer not null,
  payment_method text not null default 'Carte bancaire (Stripe)',
  stripe_payment_intent_id text,
  pdf_path text,
  emailed_at timestamptz,
  email_attempts integer not null default 0,
  email_error text
);
comment on table public.invoices is
  'Factures (après débit) et avoirs (après remboursement) émis par EVENT PARTY. Conservées 10 ans, jamais supprimées.';
-- Une seule facture et un seul avoir par paiement (idempotence).
create unique index if not exists invoices_one_per_payment on public.invoices (payment_id, kind) where payment_id is not null;
create index if not exists invoices_client on public.invoices (client_id);

alter table public.invoices enable row level security;
drop policy if exists "factures: le client lit les siennes" on public.invoices;
create policy "factures: le client lit les siennes" on public.invoices for select to authenticated
  using (client_id = auth.uid() or public.is_admin());
-- Aucune policy d'écriture : seules les fonctions ci-dessous (security definer) et le serveur écrivent.

create table if not exists public.invoice_counters (
  series text not null,
  year integer not null,
  last integer not null,
  primary key (series, year)
);
alter table public.invoice_counters enable row level security;

-- Prochain numéro de la série (verrou de ligne : pas de doublon, pas de trou ; annulé avec la transaction).
create or replace function public.next_invoice_number(series text)
returns text language plpgsql security definer set search_path = public as $$
declare y integer := extract(year from now() at time zone 'Europe/Paris'); n integer;
begin
  insert into public.invoice_counters (series, year, last) values (series, y, 1)
    on conflict on constraint invoice_counters_pkey do update set last = public.invoice_counters.last + 1
    returning last into n;
  return series || '-' || y || '-' || lpad(n::text, 5, '0');
end $$;
revoke all on function public.next_invoice_number(text) from public, anon, authenticated;

-- Crée les factures et avoirs manquants, puis renvoie ceux qui restent à fabriquer (PDF) ou à envoyer.
create or replace function public.issue_pending_invoices()
returns setof public.invoices
language plpgsql security definer set search_path = public as $$
declare
  rec record;
  vat constant numeric := 20.00; -- TVA française sur une prestation de service
  ttc integer;
  ht integer;
begin
  -- Factures : paiements débités sans facture.
  for rec in
    select p.id as payment_id, p.request_id, p.stripe_payment_intent_id as pi,
           coalesce(p.captured_cents, p.amount_cents) as cents,
           r.client_id, r.category, r.symptom_label,
           coalesce((select max(c.ended_at) from public.calls c where c.request_id = r.id), p.updated_at, now()) as served_at,
           coalesce(nullif(trim(pr.full_name), ''), 'Client Dépanlive') as client_name,
           coalesce(nullif(rc.email, ''), nullif(pr.email, ''), u.email) as client_email,
           coalesce(nullif(rc.address, ''), nullif(pr.address, '')) as client_address,
           coalesce(nullif(split_part(e.full_name, ' ', 1), ''), 'votre intervenant') as expert_name
    from public.payments p
    join public.requests r on r.id = p.request_id
    left join public.profiles pr on pr.id = r.client_id
    left join auth.users u on u.id = r.client_id
    left join public.request_contacts rc on rc.request_id = r.id
    left join public.profiles e on e.id = r.expert_id
    where p.stripe_state in ('captured', 'refunded')
      and coalesce(p.captured_cents, p.amount_cents) > 0
      and p.stripe_payment_intent_id like 'pi\_%'
      and not exists (select 1 from public.invoices i where i.payment_id = p.id and i.kind = 'facture')
    order by p.updated_at
    for update of p skip locked
  loop
    ttc := rec.cents;
    ht := round(ttc / (1 + vat / 100));
    insert into public.invoices (number, kind, payment_id, request_id, client_id, service_date, client_name,
      client_email, client_address, description, amount_ttc_cents, vat_rate, amount_ht_cents, vat_cents,
      stripe_payment_intent_id)
    values (public.next_invoice_number('F'), 'facture', rec.payment_id, rec.request_id, rec.client_id,
      (rec.served_at at time zone 'Europe/Paris')::date, rec.client_name, rec.client_email, rec.client_address,
      'Visio de dépannage à distance · ' || public.category_label(rec.category) || ' · « ' || rec.symptom_label
        || ' » · avec ' || rec.expert_name,
      ttc, vat, ht, ttc - ht, rec.pi);
  end loop;

  -- Avoirs : paiements remboursés après débit dont la facture n'a pas encore d'avoir.
  for rec in
    select i.* from public.invoices i
    join public.payments p on p.id = i.payment_id
    where i.kind = 'facture' and p.stripe_state = 'refunded'
      and not exists (select 1 from public.invoices a where a.payment_id = i.payment_id and a.kind = 'avoir')
    order by i.issued_at
  loop
    insert into public.invoices (number, kind, payment_id, request_id, client_id, credit_for, service_date,
      client_name, client_email, client_address, description, amount_ttc_cents, vat_rate, amount_ht_cents,
      vat_cents, stripe_payment_intent_id)
    values (public.next_invoice_number('AV'), 'avoir', rec.payment_id, rec.request_id, rec.client_id, rec.id,
      rec.service_date, rec.client_name, rec.client_email, rec.client_address,
      'Remboursement de la facture ' || rec.number || ' · ' || rec.description,
      rec.amount_ttc_cents, rec.vat_rate, rec.amount_ht_cents, rec.vat_cents, rec.stripe_payment_intent_id);
  end loop;

  return query
    select * from public.invoices
    where pdf_path is null
       or (emailed_at is null and client_email is not null and email_attempts < 5)
    order by issued_at
    limit 20;
end $$;
revoke all on function public.issue_pending_invoices() from public, anon, authenticated;
grant execute on function public.issue_pending_invoices() to service_role;

-- Résultat d'un envoi (fonction Edge `stripe`, service_role).
create or replace function public.mark_invoice_sent(iid uuid, path text, sent boolean, err text)
returns void language sql security definer set search_path = public as $$
  update public.invoices set
    pdf_path = coalesce(path, pdf_path),
    emailed_at = case when sent then now() else emailed_at end,
    email_attempts = email_attempts + case when sent or err is not null then 1 else 0 end,
    email_error = case when sent then null else err end
  where id = iid;
$$;
revoke all on function public.mark_invoice_sent(uuid, text, boolean, text) from public, anon, authenticated;
grant execute on function public.mark_invoice_sent(uuid, text, boolean, text) to service_role;

-- Renvoyer une facture (administrateur) : remet le compteur d'essais à zéro, la prochaine synchronisation l'envoie.
create or replace function public.resend_invoice(iid uuid, email text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’administrateur'; end if;
  update public.invoices set emailed_at = null, email_attempts = 0, email_error = null,
    client_email = coalesce(nullif(trim(email), ''), client_email)
  where id = iid;
  perform public.kick_stripe();
end $$;
revoke all on function public.resend_invoice(uuid, text) from public, anon;
grant execute on function public.resend_invoice(uuid, text) to authenticated;

-- ---------- PDF (bucket privé) ---------------------------------------
-- Chemin : <année>/<numéro>.pdf, écrit par le serveur ; lu par le client de la facture et l'administrateur.
insert into storage.buckets (id, name, public)
values ('invoices', 'invoices', false)
on conflict (id) do nothing;

drop policy if exists "factures pdf: le client lit les siennes" on storage.objects;
create policy "factures pdf: le client lit les siennes" on storage.objects for select to authenticated
  using (bucket_id = 'invoices' and exists (
    select 1 from public.invoices i where i.pdf_path = storage.objects.name
      and (i.client_id = auth.uid() or public.is_admin())));

-- Le débit déclenche déjà le réveil de la fonction `stripe` (script 13) ; un remboursement aussi.
-- Les envois en échec sont retentés à chaque synchronisation (toutes les 30 min), 5 fois au plus.
