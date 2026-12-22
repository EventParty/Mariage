-- =====================================================================
-- Script 17 : panel administrateur web (depanlive.fr/admin).
-- À exécuter APRÈS le script 16. SQL Editor > New query > coller > Run. Rejouable.
--
-- Fonctions réservées à l'administrateur (profiles.is_admin), contrôlé par le serveur :
--  - admin_dashboard(début, fin) : chiffres de la période (demandes, visios, chiffre d'affaires,
--    notes, délais, domaines, villes, inscriptions) + courbe par jour.
--  - admin_todo() : ce qui attend une action (candidatures, signalements, factures non envoyées,
--    demandes sans intervenant, attestations qui expirent).
--  - admin_experts() : intervenants avec leurs chiffres ; admin_coverage() : couverture par domaine.
--  - admin_search(texte) : demandes par nom, e-mail, ville, numéro de facture ou début d'identifiant.
--  - admin_invoices(début, fin) : factures et avoirs pour l'export comptable.
--  - admin_refund_request(demande, motif) : rembourse une demande (Stripe suit automatiquement).
-- Aucune table nouvelle : tout est calculé à la demande.
-- =====================================================================

create or replace function public.require_admin()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs Dépanlive'; end if;
end $$;
revoke all on function public.require_admin() from public, anon;
grant execute on function public.require_admin() to authenticated;

-- 1. Tableau de bord de la période [p_from, p_to[
create or replace function public.admin_dashboard(p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  perform public.require_admin();
  with r as (
    select * from public.requests where created_at >= p_from and created_at < p_to and status <> 'brouillon'
  ), c as (
    select cl.*, rq.created_at as req_at, rq.slot_kind
    from public.calls cl join public.requests rq on rq.id = cl.request_id
    where cl.started_at >= p_from and cl.started_at < p_to
  ), inv as (
    select * from public.invoices where issued_at >= p_from and issued_at < p_to
  ), rt as (
    select * from public.ratings where created_at >= p_from and created_at < p_to
  )
  select jsonb_build_object(
    'requests', (select count(*) from r),
    'finished', (select count(*) from r where status in ('terminee', 'devis_demande', 'devis_signe')),
    'cancelled', (select count(*) from r where status = 'annulee'),
    'refunded', (select count(*) from r where status = 'remboursee'),
    'unanswered', (select count(*) from r where expert_id is null and status in ('annulee', 'remboursee')),
    'quotes_requested', (select count(*) from r where status in ('devis_demande', 'devis_signe')),
    'quotes_signed', (select count(*) from r where status = 'devis_signe'),
    'visios', (select count(*) from c),
    'avg_duration_s', (select round(avg(duration_seconds)) from c where duration_seconds > 0),
    'avg_wait_s', (select round(avg(extract(epoch from (started_at - req_at)))) from c where slot_kind = 'now' and started_at > req_at),
    'revenue_ttc', (select coalesce(sum(case when kind = 'avoir' then -amount_ttc_cents else amount_ttc_cents end), 0) from inv),
    'invoices', (select count(*) from inv where kind = 'facture'),
    'credit_notes', (select count(*) from inv where kind = 'avoir'),
    'commission_ht', (select coalesce(round(sum(case when kind = 'avoir' then -amount_ttc_cents else amount_ttc_cents end) * public.platform_commission_bps() / 10000.0), 0) from inv),
    'avg_rating', (select round(avg(stars)::numeric, 2) from rt),
    'ratings', (select count(*) from rt),
    'resolved_yes', (select count(*) from r where client_resolved is true),
    'resolved_no', (select count(*) from r where client_resolved is false),
    'new_clients', (select count(*) from public.profiles where role = 'client' and created_at >= p_from and created_at < p_to),
    'new_experts', (select count(*) from public.pro_applications where status = 'validee' and reviewed_at >= p_from and reviewed_at < p_to),
    'applications', (select count(*) from public.pro_applications where created_at >= p_from and created_at < p_to),
    'issues', (select count(*) from public.request_issues where created_at >= p_from and created_at < p_to),
    'total_clients', (select count(*) from public.profiles where role = 'client'),
    'total_experts', (select count(*) from public.profiles where role = 'expert'),
    'by_category', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
        select category::text as category, count(*) as n from r group by category) x),
    'by_city', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
        select trim(split_part(client_label, '·', 2)) as city, count(*) as n from r
        where coalesce(trim(split_part(client_label, '·', 2)), '') <> '' group by 1 order by 2 desc limit 10) x),
    'daily', (select coalesce(jsonb_agg(x order by x.day), '[]') from (
        select d::date as day,
               (select count(*) from r where (r.created_at at time zone 'Europe/Paris')::date = d::date) as requests,
               (select count(*) from c where (c.started_at at time zone 'Europe/Paris')::date = d::date) as visios,
               (select coalesce(sum(case when kind = 'avoir' then -amount_ttc_cents else amount_ttc_cents end), 0)
                  from inv where (inv.issued_at at time zone 'Europe/Paris')::date = d::date) as revenue
        from generate_series((p_from at time zone 'Europe/Paris')::date, ((p_to - interval '1 second') at time zone 'Europe/Paris')::date, interval '1 day') d) x)
  ) into res;
  return res;
end $$;

-- 2. À traiter
create or replace function public.admin_todo()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'applications', (select count(*) from public.pro_applications where status = 'en_attente'),
    'issues', (select count(*) from public.request_issues where status = 'ouvert'),
    'invoices_unsent', (select count(*) from public.invoices where emailed_at is null and client_email is not null and issued_at < now() - interval '15 minutes'),
    'invoices_failed', (select count(*) from public.invoices where emailed_at is null and email_attempts >= 5),
    'waiting', (select count(*) from public.requests where expert_id is null and status in ('payee', 'en_attente') and slot_kind = 'now' and created_at < now() - interval '10 minutes'),
    'in_visio', (select count(*) from public.requests where status = 'en_visio'),
    'reports_late', (select count(*) from public.requests rq where rq.status = 'terminee'
                      and not exists (select 1 from public.reports rp where rp.request_id = rq.id)
                      and rq.updated_at < now() - interval '24 hours'),
    'rc_pro_expiring', (select count(*) from public.profiles where role = 'expert' and rc_pro_expires_on between current_date and current_date + 30),
    'experts_available', (select count(*) from public.profiles where role = 'expert' and available)
  );
end $$;

-- 3. Intervenants
create or replace function public.admin_experts()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return (select coalesce(jsonb_agg(x order by x.visios desc, x.name), '[]') from (
    select p.id, p.full_name as name, p.company, coalesce(p.provider_kind, 'pro') as kind,
           coalesce(nullif(p.email, ''), u.email) as email, p.phone, p.zone,
           p.categories::text[] as categories, p.visio_price_cents as price, p.available, p.is_admin,
           (p.verified_at is not null and p.rc_pro_expires_on >= current_date) as verified,
           p.rc_pro_expires_on, p.created_at,
           (select count(*) from public.calls cl join public.requests rq on rq.id = cl.request_id where rq.expert_id = p.id) as visios,
           (select round(avg(stars)::numeric, 1) from public.ratings where expert_id = p.id) as rating,
           (select count(*) from public.ratings where expert_id = p.id) as reviews,
           (select coalesce(sum(case when kind = 'avoir' then -amount_ttc_cents else amount_ttc_cents end), 0) from public.invoices where expert_id = p.id) as revenue,
           (select max(created_at) from public.requests where expert_id = p.id) as last_request
    from public.profiles p left join auth.users u on u.id = p.id
    where p.role = 'expert') x);
end $$;

-- 4. Couverture par domaine
create or replace function public.admin_coverage()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return (select coalesce(jsonb_agg(x order by x.category), '[]') from (
    select c::text as category,
           count(p.id) as experts,
           count(p.id) filter (where p.available) as available,
           count(p.id) filter (where p.verified_at is not null and p.rc_pro_expires_on >= current_date) as verified
    from unnest(enum_range(null::public.category)) c
    left join public.profiles p on p.role = 'expert' and c = any (p.categories)
    group by c) x);
end $$;

-- 5. Recherche
create or replace function public.admin_search(q text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s text := '%' || lower(trim(coalesce(q, ''))) || '%';
begin
  perform public.require_admin();
  if length(trim(coalesce(q, ''))) < 2 then return '[]'::jsonb; end if;
  return (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (
    select rq.id, rq.created_at, rq.status::text as status, rq.category::text as category, rq.symptom_label,
           rq.client_label, cp.full_name as client_name, coalesce(rc.email, cp.email, u.email) as client_email,
           rc.phone as client_phone, ep.full_name as expert_name, rq.price_cents,
           (select string_agg(i.number, ', ' order by i.issued_at) from public.invoices i where i.request_id = rq.id) as invoices,
           (select p.stripe_state from public.payments p where p.request_id = rq.id order by p.created_at desc limit 1) as payment
    from public.requests rq
    left join public.profiles cp on cp.id = rq.client_id
    left join auth.users u on u.id = rq.client_id
    left join public.request_contacts rc on rc.request_id = rq.id
    left join public.profiles ep on ep.id = rq.expert_id
    where rq.status <> 'brouillon' and (
      rq.id::text like lower(trim(q)) || '%'
      or lower(coalesce(cp.full_name, '')) like s
      or lower(coalesce(rc.email, cp.email, u.email, '')) like s
      or lower(coalesce(rc.phone, '')) like s
      or lower(coalesce(rq.client_label, '')) like s
      or lower(coalesce(ep.full_name, '')) like s
      or exists (select 1 from public.invoices i where i.request_id = rq.id and lower(i.number) like s))
    order by rq.created_at desc limit 30) x);
end $$;

-- 6. Factures de la période (export comptable)
create or replace function public.admin_invoices(p_from timestamptz, p_to timestamptz)
returns setof public.invoices language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_admin();
  return query select * from public.invoices where issued_at >= p_from and issued_at < p_to order by issued_at;
end $$;

-- 7. Rembourser une demande (le moteur Stripe libère l'empreinte ou rembourse le débit)
create or replace function public.admin_refund_request(rid uuid, note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare st public.request_status;
begin
  perform public.require_admin();
  select status into st from public.requests where id = rid for update;
  if st is null then raise exception 'Demande introuvable'; end if;
  if st in ('brouillon', 'annulee', 'remboursee') then raise exception 'Cette demande ne peut pas être remboursée (statut %)', st; end if;
  update public.requests set status = 'remboursee' where id = rid;
  update public.request_issues set status = 'rembourse', resolution_note = coalesce(nullif(trim(note), ''), 'Remboursé par Dépanlive'),
         handled_at = now(), handled_by = auth.uid()
  where request_id = rid and status = 'ouvert';
end $$;

do $$
declare f text;
begin
  foreach f in array array[
    'admin_dashboard(timestamptz, timestamptz)', 'admin_todo()', 'admin_experts()', 'admin_coverage()',
    'admin_search(text)', 'admin_invoices(timestamptz, timestamptz)', 'admin_refund_request(uuid, text)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
