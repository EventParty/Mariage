-- =====================================================================
-- Script 16 : informations de facturation des intervenants + relevé mensuel.
-- À exécuter APRÈS le script 15. SQL Editor > New query > coller > Run. Rejouable.
--
--  - Table provider_billing : raison sociale, adresse de facturation, statut TVA
--    (franchise en base / assujetti + numéro de TVA), acceptation du mandat de facturation
--    (version + date, horodatées par le serveur). Lisible par l'intervenant et l'administrateur
--    seulement (jamais par les clients). Écriture par la RPC save_billing_info().
--  - invoices.expert_id : l'intervenant de la visio facturée, gardé même si le client supprime
--    son compte (la demande disparaît, la ligne du relevé reste).
--  - my_statement(mois) : lignes du relevé mensuel de l'intervenant connecté (factures et avoirs),
--    avec la commission Dépanlive PROVISOIRE (platform_commission_bps : 12 %, à confirmer).
--    Rien n'est stocké : le relevé est recalculé à chaque consultation.
-- Les factures restent émises par EVENT PARTY tant que le mandat n'est pas validé par le comptable.
-- =====================================================================

-- 1. Informations de facturation
create table if not exists public.provider_billing (
  expert_id uuid primary key references public.profiles (id) on delete cascade,
  legal_name text,
  address text,
  vat_status text check (vat_status in ('franchise', 'assujetti')),
  vat_number text check (vat_number is null or vat_number ~ '^FR[0-9A-Z]{2}[0-9]{9}$'),
  mandate_version text,
  mandate_accepted_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint provider_billing_vat_number_required check (vat_status is distinct from 'assujetti' or vat_number is not null)
);
comment on table public.provider_billing is
  'Facturation des intervenants (statut TVA, adresse, mandat de facturation). Lecture : l''intervenant et l''admin.';

alter table public.provider_billing enable row level security;
drop policy if exists "facturation: l'intervenant et l'admin lisent" on public.provider_billing;
create policy "facturation: l'intervenant et l'admin lisent" on public.provider_billing for select to authenticated
  using (expert_id = auth.uid() or public.is_admin());
-- Aucune policy d'écriture : save_billing_info() ci-dessous.

create or replace function public.save_billing_info(
  p_legal_name text, p_address text, p_vat_status text, p_vat_number text, p_mandate_version text
) returns public.provider_billing
language plpgsql security definer set search_path = public as $$
declare
  v_vat text := nullif(upper(regexp_replace(coalesce(p_vat_number, ''), '\s', '', 'g')), '');
  v_siren bigint;
  res public.provider_billing;
begin
  if auth.uid() is null or not public.is_expert() then
    raise exception 'Réservé aux intervenants';
  end if;
  if coalesce(trim(p_address), '') = '' then raise exception 'Adresse de facturation manquante'; end if;
  if p_vat_status not in ('franchise', 'assujetti') then raise exception 'Statut TVA invalide'; end if;
  if p_vat_status = 'franchise' then
    v_vat := null;
  else
    if v_vat is null or v_vat !~ '^FR[0-9]{11}$' then raise exception 'Numéro de TVA invalide (FR + 11 chiffres)'; end if;
    v_siren := right(v_vat, 9)::bigint;
    if substr(v_vat, 3, 2)::int <> (12 + 3 * (v_siren % 97)) % 97 then
      raise exception 'Numéro de TVA invalide (clé incorrecte)';
    end if;
  end if;
  insert into public.provider_billing as b (expert_id, legal_name, address, vat_status, vat_number, mandate_version, mandate_accepted_at, updated_at)
  values (auth.uid(), nullif(trim(p_legal_name), ''), trim(p_address), p_vat_status, v_vat,
          nullif(p_mandate_version, ''), case when nullif(p_mandate_version, '') is not null then now() end, now())
  on conflict (expert_id) do update set
    legal_name = excluded.legal_name,
    address = excluded.address,
    vat_status = excluded.vat_status,
    vat_number = excluded.vat_number,
    -- Nouvelle acceptation seulement si la version change ; sans version, l'acceptation existante est gardée.
    mandate_version = coalesce(excluded.mandate_version, b.mandate_version),
    mandate_accepted_at = case
      when excluded.mandate_version is null then b.mandate_accepted_at
      when excluded.mandate_version is distinct from b.mandate_version then now()
      else b.mandate_accepted_at end,
    updated_at = now()
  returning * into res;
  return res;
end $$;
revoke all on function public.save_billing_info(text, text, text, text, text) from public, anon;
grant execute on function public.save_billing_info(text, text, text, text, text) to authenticated;

-- 2. L'intervenant sur chaque facture / avoir
alter table public.invoices add column if not exists expert_id uuid references public.profiles (id) on delete set null;
create index if not exists invoices_expert on public.invoices (expert_id, issued_at);

create or replace function public.invoice_set_expert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.expert_id is null and new.request_id is not null then
    select r.expert_id into new.expert_id from public.requests r where r.id = new.request_id;
  end if;
  if new.expert_id is null and new.credit_for is not null then
    select i.expert_id into new.expert_id from public.invoices i where i.id = new.credit_for;
  end if;
  return new;
end $$;
drop trigger if exists invoice_set_expert on public.invoices;
create trigger invoice_set_expert before insert on public.invoices
  for each row execute function public.invoice_set_expert();

update public.invoices i set expert_id = r.expert_id
from public.requests r
where r.id = i.request_id and i.expert_id is null and r.expert_id is not null;

-- 3. Commission Dépanlive (PROVISOIRE : 12 % du montant TTC payé par le client, à confirmer)
create or replace function public.platform_commission_bps()
returns integer language sql immutable as $$ select 1200 $$;

-- 4. Relevé mensuel de l'intervenant connecté (mois civil, heure de Paris)
drop function if exists public.my_statement(date);
create function public.my_statement(p_month date)
returns table (
  invoice_id uuid, issued_at timestamptz, number text, kind text, description text, client_name text,
  amount_ttc_cents integer, amount_ht_cents integer, vat_cents integer,
  commission_ht_cents integer, commission_vat_cents integer, net_cents integer, vat_status text
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_start timestamptz := (date_trunc('month', p_month)::timestamp) at time zone 'Europe/Paris';
  v_end timestamptz := ((date_trunc('month', p_month) + interval '1 month')::timestamp) at time zone 'Europe/Paris';
  v_status text;
begin
  if auth.uid() is null or not public.is_expert() then
    raise exception 'Réservé aux intervenants';
  end if;
  select b.vat_status into v_status from public.provider_billing b where b.expert_id = auth.uid();
  return query
  with lines as (
    select i.id, i.issued_at, i.number, i.kind, i.description, i.client_name,
           (case when i.kind = 'avoir' then -1 else 1 end) * i.amount_ttc_cents as ttc
    from public.invoices i
    where i.expert_id = auth.uid() and i.issued_at >= v_start and i.issued_at < v_end
  ), calc as (
    select l.*,
           case when v_status = 'assujetti' then round(l.ttc / 1.2)::int else l.ttc end as ht,
           round(l.ttc * public.platform_commission_bps() / 10000.0)::int as com_ht
    from lines l
  )
  select c.id, c.issued_at, c.number, c.kind, c.description, c.client_name,
         c.ttc, c.ht, c.ttc - c.ht, c.com_ht, round(c.com_ht * 0.2)::int,
         c.ttc - c.com_ht - round(c.com_ht * 0.2)::int, coalesce(v_status, 'inconnu')
  from calc c
  order by c.issued_at;
end $$;
revoke all on function public.my_statement(date) from public, anon;
grant execute on function public.my_statement(date) to authenticated;
