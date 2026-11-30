-- =====================================================================
-- Dépanéo — compléments pour l'app (à exécuter APRÈS 20261130000000_init.sql)
-- SQL Editor > New query > coller > Run.
-- =====================================================================

-- ---------- Opérations serveur de confiance --------------------------
-- (Le nom interne « allofix.trusted » date de l'ancien nom de l'app ; il est déjà utilisé en base, ne pas le renommer.)
-- Les fonctions security definer ci-dessous (paiement simulé, devis en un clic) modifient le statut
-- d'une demande pour le compte du client. Elles posent un marqueur local à la transaction que
-- guard_request_update() reconnaît. L'app ne peut pas le poser elle-même : l'API Supabase n'expose
-- que les fonctions du schéma public, pas set_config ni le SQL brut.
create or replace function public.guard_request_update()
returns trigger language plpgsql as $$
begin
  if not public.is_end_user() or public.is_expert()
     or current_setting('allofix.trusted', true) = 'on' then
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

-- ---------- PROTOTYPE : paiement simulé ------------------------------
-- Remplace l'empreinte Stripe tant que l'Edge Function de paiement n'existe pas :
-- passe une demande du client de « brouillon » à « en_attente » et enregistre une empreinte fictive.
-- À SUPPRIMER quand Stripe sera branché (drop function public.simulate_payment(uuid);).
create or replace function public.simulate_payment(rid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare price integer;
begin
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

-- ---------- Le client demande un devis en un clic --------------------
-- Autorisé si la visio est terminée et que le compte rendu recommande une intervention.
create or replace function public.request_quote(rid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('allofix.trusted', 'on', true);
  update public.requests r set status = 'devis_demande'
    where r.id = rid and r.client_id = auth.uid() and r.status = 'terminee'
      and exists (select 1 from public.reports p where p.request_id = r.id and p.needs_intervention);
  if not found then
    raise exception 'Devis impossible pour cette demande';
  end if;
  perform set_config('allofix.trusted', 'off', true);
end $$;
revoke all on function public.request_quote(uuid) from public;
grant execute on function public.request_quote(uuid) to authenticated;

-- ---------- Photos de profil (bucket public) -------------------------
-- Chemin attendu : <id utilisateur>/<fichier>. Lecture publique, écriture dans son dossier.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "avatars: lire" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');
create policy "avatars: déposer dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: remplacer le sien" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: supprimer le sien" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
