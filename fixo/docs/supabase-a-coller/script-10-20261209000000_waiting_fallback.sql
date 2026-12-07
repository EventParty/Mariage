-- Script 10 : solution de repli de la salle d'attente.
-- Personne n'a pris la visio immédiate au bout de quelques minutes : le client peut la transformer
-- en créneau (sans repayer) ; tous les intervenants du domaine sont prévenus, même indisponibles.
-- (L'autre issue, « Annuler sans frais », existe déjà : statut annulee.)
-- Prérequis : scripts 1 à 9.

create or replace function public.reschedule_waiting_request(rid uuid, at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if at < now() + interval '30 minutes' or at > now() + interval '15 days' then
    raise exception 'Créneau invalide : choisissez un horaire entre 30 minutes et 15 jours';
  end if;
  perform set_config('allofix.trusted', 'on', true);
  update public.requests
     set slot_kind = 'later', slot_at = at, status = 'en_attente'
   where id = rid and client_id = auth.uid() and expert_id is null and status in ('payee', 'en_attente');
  if not found then
    perform set_config('allofix.trusted', 'off', true);
    raise exception 'Demande déjà prise par un intervenant, ou introuvable';
  end if;
  perform set_config('allofix.trusted', 'off', true);
  -- Nouvelle notification « créneau » aux intervenants du domaine.
  insert into public.push_outbox (kind, request_id) values ('new_request', rid);
  perform public.kick_push();
end;
$$;
revoke all on function public.reschedule_waiting_request(uuid, timestamptz) from public, anon;
grant execute on function public.reschedule_waiting_request(uuid, timestamptz) to authenticated;
