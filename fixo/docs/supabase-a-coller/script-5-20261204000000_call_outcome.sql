-- =====================================================================
-- Dépanéo — mode dégradé de la visio : issue de l'appel
-- Après chaque raccrochage, l'expert indique si l'appel a abouti ou s'il a été coupé
-- (rappel, nouveau créneau, remboursement). Sert au suivi des incidents et, avec Stripe,
-- au remboursement automatique. À exécuter APRÈS les scripts précédents.
-- La fenêtre de rappel (30 min) est calculée par l'app depuis calls.ended_at : pas de colonne dédiée.
-- =====================================================================

alter table public.requests
  add column if not exists call_outcome text
    check (call_outcome in ('abouti', 'coupe_rappel', 'coupe_creneau', 'coupe_rembourse'));

comment on column public.requests.call_outcome is
  'Issue de la dernière visio, saisie par l’expert : abouti, coupe_rappel, coupe_creneau, coupe_rembourse.';
