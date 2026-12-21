-- Script 15 : une facture n'est envoyée qu'une fois, même si deux synchronisations tournent en même temps.
-- (21 déc. 2026 : le débit déclenche à la fois le réveil de la base et le webhook Stripe ; les deux appels
-- de la fonction `stripe` recevaient la même facture et l'envoyaient chacun.)
-- issue_pending_invoices() réserve désormais pour 5 minutes les lignes qu'elle renvoie (claimed_until) :
-- un appel simultané ne les reçoit pas ; en cas d'échec, la réservation expire et l'envoi est retenté.
-- À exécuter après le script 14. Aucune modification de la fonction Edge.

alter table public.invoices add column if not exists claimed_until timestamptz;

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
    for update of i skip locked
  loop
    insert into public.invoices (number, kind, payment_id, request_id, client_id, credit_for, service_date,
      client_name, client_email, client_address, description, amount_ttc_cents, vat_rate, amount_ht_cents,
      vat_cents, stripe_payment_intent_id)
    values (public.next_invoice_number('AV'), 'avoir', rec.payment_id, rec.request_id, rec.client_id, rec.id,
      rec.service_date, rec.client_name, rec.client_email, rec.client_address,
      'Remboursement de la facture ' || rec.number || ' · ' || rec.description,
      rec.amount_ttc_cents, rec.vat_rate, rec.amount_ht_cents, rec.vat_cents, rec.stripe_payment_intent_id);
  end loop;

  -- Lignes à fabriquer ou à envoyer, réservées 5 minutes pour cet appel seulement.
  return query
    update public.invoices i set claimed_until = now() + interval '5 minutes'
    where i.id in (
      select j.id from public.invoices j
      where (j.pdf_path is null or (j.emailed_at is null and j.client_email is not null and j.email_attempts < 5))
        and (j.claimed_until is null or j.claimed_until < now())
      order by j.issued_at
      limit 20
      for update skip locked
    )
    returning i.*;
end $$;
revoke all on function public.issue_pending_invoices() from public, anon, authenticated;
grant execute on function public.issue_pending_invoices() to service_role;

-- Renvoi par l'administrateur : lève aussi la réservation.
create or replace function public.resend_invoice(iid uuid, email text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé à l’administrateur'; end if;
  update public.invoices set emailed_at = null, email_attempts = 0, email_error = null, claimed_until = null,
    client_email = coalesce(nullif(trim(email), ''), client_email)
  where id = iid;
  perform public.kick_stripe();
end $$;
revoke all on function public.resend_invoice(uuid, text) from public, anon;
grant execute on function public.resend_invoice(uuid, text) to authenticated;
