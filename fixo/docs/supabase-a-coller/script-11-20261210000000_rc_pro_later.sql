-- Script 11 : un artisan peut s'inscrire sans son attestation RC Pro sous la main.
-- Validé par l'administrateur (SIRET contrôlé), il intervient comme artisan SANS badge :
-- seulement les domaines sans risque (plomberie, menuiserie, bricolage, électroménager).
-- Il envoie l'attestation plus tard (« renouvellement », déjà existant) pour obtenir le badge
-- « Pro vérifié » et les domaines à risque (électricité, VMC, bornes, chauffage).
-- Prérequis : scripts 1 à 10.

alter table public.pro_applications drop constraint if exists pro_applications_pro_fields;
alter table public.pro_applications add constraint pro_applications_pro_fields check (
  applicant_kind = 'particulier'
  or (siret is not null and (rc_pro_path is null) = (rc_pro_expires_on is null)
      and (rc_pro_path is not null or kind = 'inscription'))
);

drop policy if exists "candidatures: déposer la mienne" on public.pro_applications;
create policy "candidatures: déposer la mienne" on public.pro_applications for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'en_attente' and review_note is null and reviewed_at is null and reviewed_by is null
    and (
      (applicant_kind = 'pro' and rc_pro_expires_on > current_date and split_part(rc_pro_path, '/', 1) = auth.uid()::text)
      or (applicant_kind = 'pro' and kind = 'inscription' and rc_pro_path is null and rc_pro_expires_on is null)
      or (applicant_kind = 'particulier' and kind = 'inscription' and siret is null and rc_pro_path is null
          and rc_pro_expires_on is null and cardinality(categories) > 0 and not public.has_pro_only(categories))
    )
  );

create or replace function public.review_pro_application(aid uuid, approve boolean, note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare a public.pro_applications;
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs Dépanéo'; end if;
  select * into a from public.pro_applications where id = aid and status = 'en_attente' for update;
  if a.id is null then raise exception 'Candidature introuvable ou déjà traitée'; end if;
  if not approve and coalesce(trim(note), '') = '' then raise exception 'Indiquez le motif du refus'; end if;

  update public.pro_applications
     set status = case when approve then 'validee' else 'refusee' end,
         review_note = nullif(trim(note), ''), reviewed_at = now(), reviewed_by = auth.uid()
   where id = aid;

  if approve then
    perform set_config('allofix.trusted', 'on', true);
    if a.applicant_kind = 'particulier' then
      update public.profiles p set
        role = 'expert',
        provider_kind = 'particulier',
        title = case when coalesce(p.title, '') = '' then a.trade else p.title end,
        categories = array(select c from unnest(a.categories) c where not public.is_pro_only(c))
      where p.id = a.user_id;
    elsif a.rc_pro_path is null then
      -- Artisan sans attestation : SIRET enregistré, pas de badge (verified_at inchangé, nul).
      update public.profiles p set
        role = 'expert',
        provider_kind = 'pro',
        siret = a.siret,
        company = case when coalesce(p.company, '') = '' then a.company else p.company end,
        title = case when coalesce(p.title, '') = '' then a.trade else p.title end,
        categories = case when cardinality(a.categories) > 0 then a.categories else p.categories end
      where p.id = a.user_id;
    else
      update public.profiles p set
        role = 'expert',
        provider_kind = 'pro',
        siret = a.siret,
        rc_pro_insurer = nullif(a.insurer, ''),
        rc_pro_expires_on = a.rc_pro_expires_on,
        verified_at = now(),
        company = case when coalesce(p.company, '') = '' then a.company else p.company end,
        title = case when coalesce(p.title, '') = '' then a.trade else p.title end,
        categories = case when a.kind = 'inscription' and cardinality(a.categories) > 0 then a.categories else p.categories end
      where p.id = a.user_id;
    end if;
    perform set_config('allofix.trusted', 'off', true);
  end if;
end $$;
revoke all on function public.review_pro_application(uuid, boolean, text) from public;
grant execute on function public.review_pro_application(uuid, boolean, text) to authenticated;
