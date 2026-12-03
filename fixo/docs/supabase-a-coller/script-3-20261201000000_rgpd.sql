-- =====================================================================
-- Dépanéo — RGPD : preuve du consentement et suppression de compte
-- À exécuter APRÈS les deux scripts précédents (SQL Editor > New query > Run).
-- =====================================================================

-- ---------- Preuve d'acceptation des CGU / politique -----------------
alter table public.profiles
  add column if not exists terms_version text,
  add column if not exists terms_accepted_at timestamptz;

-- À l'inscription, l'app envoie la version acceptée (métadonnée « terms_version ») :
-- on l'enregistre avec la date, côté serveur.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, terms_version, terms_accepted_at)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'terms_version',
    case when new.raw_user_meta_data ? 'terms_version' then now() end
  );
  return new;
end $$;

-- Les champs de consentement ne sont modifiables que via accept_terms (pas par un update direct).
create or replace function public.protect_profile_role()
returns trigger language plpgsql as $$
begin
  if public.is_end_user() then
    if new.role is distinct from old.role then
      raise exception 'Changement de rôle interdit';
    end if;
    if (new.terms_version is distinct from old.terms_version or new.terms_accepted_at is distinct from old.terms_accepted_at)
       and current_setting('allofix.trusted', true) is distinct from 'on' then
      raise exception 'Consentement modifiable uniquement via accept_terms';
    end if;
  end if;
  return new;
end $$;

-- Acceptation d'une nouvelle version (comptes existants) : uniquement pour soi, date fixée par le serveur.
create or replace function public.accept_terms(version text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  perform set_config('allofix.trusted', 'on', true);
  update public.profiles set terms_version = version, terms_accepted_at = now() where id = auth.uid();
  perform set_config('allofix.trusted', 'off', true);
end $$;
revoke all on function public.accept_terms(text) from public;
grant execute on function public.accept_terms(text) to authenticated;

-- ---------- Droit à l'effacement : suppression de son compte --------
-- Supprime le compte Auth ; le profil, les demandes, comptes rendus, devis, appels et notes
-- suivent par cascade. Les photos sont supprimées par l'app juste avant (API Storage).
-- L'expert ne peut pas supprimer son compte depuis l'app (il porte l'historique des clients).
-- NB : pièces comptables. Quand Stripe sera branché, archiver les paiements / devis signés
-- (obligation de conservation de 10 ans) avant la suppression, au lieu de les effacer.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Non connecté'; end if;
  if exists (select 1 from public.profiles where id = uid and role = 'expert') then
    raise exception 'Un compte expert ne peut pas être supprimé depuis l’app : contactez le support.';
  end if;
  perform set_config('allofix.trusted', 'on', true);
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
