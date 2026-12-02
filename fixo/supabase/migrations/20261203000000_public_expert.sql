-- =====================================================================
-- Dépanéo — profil public de l'artisan (lisible sans connexion)
-- Le client découvre l'artisan avant de créer un compte (connexion repoussée au paiement).
-- La vue n'expose que des champs publics : jamais l'e-mail, le téléphone ni l'adresse.
-- À exécuter APRÈS les scripts précédents (SQL Editor > New query > Run).
-- =====================================================================

-- Vue exécutée avec les droits de son propriétaire (security_invoker = off) : elle contourne la RLS
-- de profiles et ratings, mais ne renvoie QUE les colonnes listées ci-dessous, et seulement les experts.
create or replace view public.public_experts with (security_invoker = off) as
  select
    p.id,
    p.full_name,
    p.company,
    p.title,
    p.bio,
    p.zone,
    p.categories,
    p.visio_price_cents,
    p.available,
    p.photo_url,
    p.created_at,
    r.rating,
    coalesce(r.reviews, 0) as reviews
  from public.profiles p
  left join (
    select expert_id, round(avg(stars)::numeric, 1) as rating, count(*) as reviews
    from public.ratings group by expert_id
  ) r on r.expert_id = p.id
  where p.role = 'expert';

revoke all on public.public_experts from public;
grant select on public.public_experts to anon, authenticated;
