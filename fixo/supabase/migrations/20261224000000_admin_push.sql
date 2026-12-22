-- Dépanlive — script 18 : notifications push pour l'administrateur.
-- À exécuter APRÈS 20261223000000_admin_panel.sql. Rejouable sans risque.
--  - nouvelle candidature d'intervenant (inscription ou nouvelle attestation RC Pro) ;
--  - nouveau signalement d'un client.
-- Envoyées à tous les comptes `is_admin` qui ont un jeton push (même file `push_outbox`
-- et même fonction Edge `notify` que les autres notifications, rien à redéployer).
-- Texte sans nom ni coordonnées (l'écran verrouillé peut être vu par d'autres) : le détail est dans l'app.

alter table public.push_outbox alter column request_id drop not null;
alter table public.push_outbox add column if not exists ref_id uuid;
alter table public.push_outbox drop constraint if exists push_outbox_kind_check;
alter table public.push_outbox add constraint push_outbox_kind_check
  check (kind in ('new_request', 'expert_ready', 'expert_recall', 'admin_application', 'admin_issue'));

create or replace function public.queue_admin_push()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'pro_applications' then
    if new.status = 'en_attente' then
      insert into public.push_outbox (kind, ref_id) values ('admin_application', new.id);
      perform public.kick_push();
    end if;
  elsif new.status = 'ouvert' then
    insert into public.push_outbox (kind, request_id, ref_id) values ('admin_issue', new.request_id, new.id);
    perform public.kick_push();
  end if;
  return null;
end;
$$;
revoke all on function public.queue_admin_push() from public, anon, authenticated;

drop trigger if exists pro_applications_admin_push on public.pro_applications;
create trigger pro_applications_admin_push after insert on public.pro_applications
  for each row execute function public.queue_admin_push();
drop trigger if exists request_issues_admin_push on public.request_issues;
create trigger request_issues_admin_push after insert on public.request_issues
  for each row execute function public.queue_admin_push();

-- Libellé d'un motif de signalement.
create or replace function public.issue_reason_label(r text)
returns text language sql immutable as $$
  select case r
    when 'non_resolu' then 'problème non résolu'
    when 'visio_coupee' then 'visio coupée'
    when 'comportement' then 'comportement de l’intervenant'
    when 'tarif' then 'tarif'
    else 'autre motif'
  end;
$$;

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
    returning o.id, o.kind, o.request_id, o.ref_id, o.created_at
  ),
  live as (
    -- Ignore les événements périmés (plus de 30 min) ou dépassés (demande déjà prise, visio finie).
    select c.*, r.category, r.symptom_label, r.slot_kind, r.slot_at, r.client_id, r.expert_id
    from claimed c join public.requests r on r.id = c.request_id
    where c.kind in ('new_request', 'expert_ready', 'expert_recall')
      and c.created_at > now() - interval '30 minutes'
      and case c.kind
            when 'new_request' then r.expert_id is null and r.status in ('payee', 'en_attente')
            else r.status = 'en_visio'
          end
  ),
  admins as (
    select t.token from public.profiles p join public.push_tokens t on t.user_id = p.id where p.is_admin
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
    'Votre visio est prête',
    coalesce(nullif(split_part(e.full_name, ' ', 1), ''), 'Votre intervenant')
      || case when l.kind = 'expert_recall' then ' vous rappelle, rejoignez la visio' else ' vous attend, rejoignez la visio' end,
    jsonb_build_object('type', 'expert-ready', 'requestId', l.request_id)
  from live l
  left join public.profiles e on e.id = l.expert_id
  join public.push_tokens t on t.user_id = l.client_id
  where l.kind in ('expert_ready', 'expert_recall')
  union all
  -- Administrateur : candidature toujours en attente (pas de limite de 30 min : à traiter quand même).
  select c.id, a.token,
    case when pa.kind = 'renouvellement' then 'Nouvelle attestation RC Pro' else 'Nouvelle candidature' end,
    case when pa.kind = 'renouvellement' then 'Un intervenant a envoyé sa nouvelle attestation'
         when pa.applicant_kind = 'particulier' then 'Un particulier veut rejoindre Dépanlive'
         else 'Un artisan veut rejoindre Dépanlive' end
      || coalesce(' · ' || nullif(array_to_string(array(select public.category_label(x) from unnest(pa.categories) x), ', '), ''), '')
      || '. Touchez pour la vérifier.',
    jsonb_build_object('type', 'admin-application', 'id', c.ref_id)
  from claimed c
  join public.pro_applications pa on pa.id = c.ref_id and pa.status = 'en_attente'
  cross join admins a
  where c.kind = 'admin_application'
  union all
  select c.id, a.token,
    'Problème signalé · ' || public.category_label(r.category),
    'Motif : ' || public.issue_reason_label(i.reason) || '. Touchez pour le traiter.',
    jsonb_build_object('type', 'admin-issue', 'id', c.ref_id)
  from claimed c
  join public.request_issues i on i.id = c.ref_id and i.status = 'ouvert'
  join public.requests r on r.id = i.request_id
  cross join admins a
  where c.kind = 'admin_issue';
end;
$$;
revoke all on function public.claim_push_batch() from public, anon, authenticated;
grant execute on function public.claim_push_batch() to service_role;
