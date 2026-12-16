// Réglages modifiables de Dépanvisio (sans toucher au reste du code).

/**
 * Lien vers la fiche Google de Bornes&Co pour laisser un avis.
 * Format recommandé : https://search.google.com/local/writereview?placeid=VOTRE_PLACE_ID
 * (Place ID : outil « Place ID Finder » de Google). Valeur d'exemple à remplacer.
 */
export const GOOGLE_REVIEW_URL = 'https://search.google.com/local/writereview?placeid=EXEMPLE_PLACE_ID';

/**
 * true : l'avis Google n'est proposé qu'après 5 étoiles (demande d'Alex).
 * ATTENTION : les règles de Google interdisent de ne solliciter que les clients satisfaits (« review gating ») ;
 * les avis concernés peuvent être supprimés et la fiche pénalisée. Mettre false pour proposer Google à tous
 * (le retour interne « Qu'aurait-on pu mieux faire ? » reste demandé en dessous de 5 étoiles).
 */
export const GOOGLE_REVIEW_ONLY_5_STARS = true;

/** Offre Dépanvisio Pro (agences, syndics, gestionnaires). price : € HT / mois, null = « [PRIX] » affiché. */
export const PRO_PLANS: { id: string; name: string; scope: string; price: number | null; highlight?: boolean }[] = [
  { id: 'essentiel', name: 'Essentiel', scope: 'Jusqu’à 50 logements', price: null },
  { id: 'pro', name: 'Pro', scope: 'Logements illimités', price: null, highlight: true },
];
