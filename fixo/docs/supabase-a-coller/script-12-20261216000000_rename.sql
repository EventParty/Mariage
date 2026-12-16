-- Dépanvisio — nouveau nom de l'app (anciennement Dépanéo, nom déjà déposé comme marque par un tiers).
-- Script 12 : à exécuter APRÈS 20261210000000_rc_pro_later.sql. Facultatif mais conseillé.
-- Seul changement : le titre de la notification « X vous attend » envoyée au client
-- (« Dépanéo » → « Votre visio est prête » ; le nom de l'app est déjà affiché par le téléphone).
-- Rejouable sans risque.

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
    'Votre visio est prête',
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
