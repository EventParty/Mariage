export type CategoryId = 'elec' | 'vmc' | 'borne' | 'plomberie' | 'menuiserie' | 'bricolage' | 'electromenager';

export type Category = {
  id: CategoryId | string;
  label: string;
  emoji: string;
  available: boolean;
};

export const CATEGORIES: Category[] = [
  { id: 'elec', label: 'Électricité', emoji: '⚡', available: true },
  { id: 'vmc', label: 'VMC', emoji: '🌀', available: true },
  { id: 'borne', label: 'Borne de recharge', emoji: '🔌', available: true },
  { id: 'plomberie', label: 'Plomberie', emoji: '🚰', available: true },
  { id: 'menuiserie', label: 'Menuiserie / serrurerie', emoji: '🚪', available: true },
  { id: 'bricolage', label: 'Bricolage / montage', emoji: '🔨', available: true },
  { id: 'electromenager', label: 'Électroménager', emoji: '🧺', available: true },
  { id: 'chauffage', label: 'Chauffage', emoji: '🔥', available: false },
];

export type Symptom = { id: string; label: string; dangerous?: boolean };

export const SYMPTOMS: Record<CategoryId, Symptom[]> = {
  elec: [
    { id: 'disj', label: 'Mon disjoncteur saute' },
    { id: 'diff', label: 'Le différentiel se déclenche' },
    { id: 'prise', label: 'Une prise ne fonctionne plus' },
    { id: 'lumiere', label: 'Une lumière clignote ou ne s’allume plus' },
    { id: 'brule', label: 'Odeur de brûlé', dangerous: true },
    { id: 'fumee', label: 'Fumée ou étincelles', dangerous: true },
    { id: 'autre', label: 'Autre' },
  ],
  vmc: [
    { id: 'bruit', label: 'Ma VMC fait du bruit' },
    { id: 'arret', label: 'Ma VMC ne tourne plus' },
    { id: 'humid', label: 'Humidité / condensation' },
    { id: 'odeur', label: 'Mauvaises odeurs' },
    { id: 'brule', label: 'Odeur de brûlé au moteur', dangerous: true },
    { id: 'autre', label: 'Autre' },
  ],
  borne: [
    { id: 'charge', label: 'Ma borne ne charge plus' },
    { id: 'code', label: 'Un code d’erreur s’affiche' },
    { id: 'lente', label: 'La charge est très lente' },
    { id: 'disj', label: 'Le disjoncteur saute pendant la charge' },
    { id: 'chaud', label: 'Câble ou prise très chaud, odeur', dangerous: true },
    { id: 'autre', label: 'Autre' },
  ],
  plomberie: [
    { id: 'fuite', label: 'Une fuite d’eau' },
    { id: 'robinet', label: 'Un robinet goutte ou est cassé' },
    { id: 'wc', label: 'La chasse d’eau coule en continu' },
    { id: 'bouche', label: 'Évier, douche ou WC bouché' },
    { id: 'pression', label: 'Plus de pression ou plus d’eau' },
    { id: 'autre', label: 'Autre' },
  ],
  menuiserie: [
    { id: 'porte', label: 'Une porte frotte ou ferme mal' },
    { id: 'fenetre', label: 'Une fenêtre ferme mal ou laisse passer l’air' },
    { id: 'serrure', label: 'Serrure bloquée ou clé qui tourne mal' },
    { id: 'volet', label: 'Un volet est bloqué' },
    { id: 'placard', label: 'Porte de placard ou tiroir abîmé' },
    { id: 'autre', label: 'Autre' },
  ],
  bricolage: [
    { id: 'meuble', label: 'Monter ou réparer un meuble' },
    { id: 'fixation', label: 'Fixer au mur (étagère, TV, miroir)' },
    { id: 'joint', label: 'Refaire un joint (douche, évier)' },
    { id: 'petit', label: 'Une petite réparation dans la maison' },
    { id: 'autre', label: 'Autre' },
  ],
  electromenager: [
    { id: 'lavage', label: 'Le lave-linge ou le lave-vaisselle ne vidange plus' },
    { id: 'demarre', label: 'Un appareil ne démarre plus' },
    { id: 'froid', label: 'Le réfrigérateur ne refroidit plus' },
    { id: 'code', label: 'Un code d’erreur s’affiche' },
    { id: 'brule', label: 'Odeur de brûlé, fumée ou étincelles', dangerous: true },
    { id: 'autre', label: 'Autre' },
  ],
};

export const HOUSING = ['Maison', 'Appartement', 'Local pro'];

/** Tarif par défaut d'un nouvel intervenant ; chacun fixe le sien entre PRICE_MIN et PRICE_MAX (script SQL 13). */
export const PRICE_EUR = 25;
export const PRICE_MIN = 15;
export const PRICE_MAX = 60;

/** Fourchette des tarifs des intervenants qui peuvent prendre une demande du domaine (tous domaines si absent). */
export function priceRange(providers: { price: number; categories: CategoryId[]; verified?: boolean }[], category?: CategoryId): { min: number; max: number } {
  const ok = providers.filter((p) => !category || (p.categories.includes(category) && (!isProOnly(category) || p.verified)));
  const prices = (ok.length ? ok : providers).map((p) => p.price).filter((x) => Number.isFinite(x) && x > 0);
  if (!prices.length) return { min: PRICE_EUR, max: PRICE_EUR };
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/** « 25 € » ou « 20 à 35 € ». */
export const fmtRange = (r: { min: number; max: number }) => (r.min === r.max ? `${r.max} €` : `${r.min} à ${r.max} €`);

export const REVIEW = {
  stars: 5,
  quote: 'Ma borne ne chargeait plus, réglé en 8 minutes sans déplacement.',
  author: 'Sophie',
  city: 'Lyon',
};

/** Précisions à cocher (plusieurs réponses possibles) sur l'écran de description. */
export const DETAILS: Record<CategoryId, string[]> = {
  elec: ['Depuis aujourd’hui', 'Depuis plusieurs jours', 'Après un orage', 'Après des travaux', 'Un appareil était branché', 'Ça arrive par intermittence'],
  vmc: ['Depuis aujourd’hui', 'Depuis plusieurs jours', 'Après des travaux', 'Plus fort la nuit', 'Bouches jamais nettoyées'],
  borne: ['Depuis aujourd’hui', 'Depuis plusieurs jours', 'Après un orage', 'Après des travaux', 'Voyant rouge allumé', 'Avec un seul véhicule'],
  plomberie: ['Depuis aujourd’hui', 'Depuis plusieurs jours', 'L’eau coule en continu', 'J’ai coupé l’arrivée d’eau', 'Dégât chez le voisin du dessous'],
  menuiserie: ['Depuis aujourd’hui', 'Depuis plusieurs jours', 'Après un choc', 'Bois gonflé (humidité)', 'Je ne peux plus fermer à clé'],
  bricolage: ['J’ai les outils', 'Je n’ai pas d’outils', 'Mur en placo', 'Mur en béton ou brique', 'Notice disponible'],
  electromenager: ['Depuis aujourd’hui', 'Depuis plusieurs jours', 'Après une coupure de courant', 'Appareil de moins de 2 ans (garantie)', 'Bruit anormal'],
};

export type PrepItem = { id: string; label: string; icon: 'flash-outline' | 'sunny-outline' | 'battery-charging-outline' | 'hand-left-outline' };

export const PREP_CHECKLIST: PrepItem[] = [
  { id: 'access', label: 'Le tableau électrique (ou l’équipement) est accessible', icon: 'flash-outline' },
  { id: 'light', label: 'La pièce est éclairée', icon: 'sunny-outline' },
  { id: 'battery', label: 'Le téléphone est chargé ou branché', icon: 'battery-charging-outline' },
  { id: 'wires', label: 'Je ne touche à aucun fil pendant l’appel', icon: 'hand-left-outline' },
];

export type Urgency = 'faible' | 'moyenne' | 'haute';

export type Status =
  | 'brouillon'
  | 'payée'
  | 'en attente'
  | 'acceptée'
  | 'en visio'
  | 'terminée'
  | 'devis demandé'
  | 'devis signé'
  | 'annulée'
  | 'remboursée';

export type Report = {
  diagnosis: string;
  advice: string[];
  urgency: Urgency;
  needsIntervention: boolean;
};

export type Quote = { id?: string; label: string; amountHT: number; status?: 'envoye' | 'signe' | 'refuse' };

export type Request = {
  id: string;
  clientName: string;
  /** « Karim B. · Rezé » calculé par la base, seul nom visible avant acceptation (script SQL 8). */
  clientLabel?: string;
  category: CategoryId;
  symptomId: string;
  symptomLabel: string;
  description: string;
  housing: string;
  photos: string[];
  details?: string[];
  slot: { kind: 'now' } | { kind: 'later'; label: string; at?: string };
  /** Tarif de l'intervenant qui a pris la demande, figé à l'acceptation (€). */
  price?: number;
  clientId?: string;
  expertId?: string;
  status: Status;
  createdAt: number;
  report?: Report;
  quote?: Quote;
  rating?: { stars: number; comment: string };
  callSeconds?: number;
  /** Demande du client de cet appareil (historique « Mes demandes »). */
  mine?: boolean;
  /** Fin du dernier appel (ms) : fenêtre de rappel de l'expert. */
  lastCallEndedAt?: number;
  /** « Votre problème est-il réglé ? » : null = pas encore répondu ; undefined = script SQL 7 absent. */
  clientResolved?: boolean | null;
  /** Dernier signalement du client sur cette demande. */
  issue?: RequestIssue;
  /** Issue de la dernière visio saisie par l'expert (script SQL 5). */
  callOutcome?: 'abouti' | 'coupe_rappel' | 'coupe_creneau' | 'coupe_rembourse';
  /** Coordonnées du client au moment de la demande (profil client). */
  contact?: { email: string; phone: string; address: string };
};

/**
 * Catégories réservées aux pros vérifiés (risque électrique ou gaz). Doit rester identique à
 * public.is_pro_only() dans supabase/migrations/20261205000000_pro_verification.sql.
 */
export const PRO_ONLY_CATEGORIES = ['elec', 'vmc', 'borne', 'chauffage'];
export const isProOnly = (id: string) => PRO_ONLY_CATEGORIES.includes(id);

/** Vérification de l'artisan (profil connecté). */
export type ProStatus = {
  isAdmin: boolean;
  siret?: string;
  insurer?: string;
  /** Date de fin de l'attestation RC Pro (AAAA-MM-JJ). */
  expiresOn?: string;
  verified: boolean;
  /** Pro ou particulier (script SQL 8). */
  kind?: 'pro' | 'particulier';
};

export type ProApplication = {
  id: string;
  userId: string;
  kind: 'inscription' | 'renouvellement';
  /** Pro (SIRET + RC Pro) ou particulier bricoleur (script SQL 8). */
  applicant: 'pro' | 'particulier';
  fullName: string;
  phone?: string;
  siret: string;
  company: string;
  naf?: string;
  siretChecked: boolean;
  trade: string;
  categories: CategoryId[];
  insurer: string;
  /** URL signée (1 h) de l'attestation, pour l'administrateur. */
  documentUrl?: string;
  expiresOn: string;
  status: 'en_attente' | 'validee' | 'refusee';
  reviewNote?: string;
  createdAt: number;
};

export type IssueReason = 'non_resolu' | 'visio_coupee' | 'comportement' | 'tarif' | 'autre';

export const ISSUE_REASONS: { id: IssueReason; label: string }[] = [
  { id: 'non_resolu', label: 'Le problème n’est pas résolu' },
  { id: 'visio_coupee', label: 'La visio a été coupée ou incomplète' },
  { id: 'comportement', label: 'Le comportement de l’artisan' },
  { id: 'tarif', label: 'Le prix ou le paiement' },
  { id: 'autre', label: 'Autre chose' },
];

export const issueReasonLabel = (id: string) => ISSUE_REASONS.find((r) => r.id === id)?.label ?? id;

/** Délai pour signaler un problème après la fin de la dernière visio. */
export const ISSUE_WINDOW_DAYS = 7;

export type RequestIssue = {
  id: string;
  requestId: string;
  reason: IssueReason;
  message: string;
  status: 'ouvert' | 'clos' | 'rembourse';
  resolutionNote?: string;
  createdAt: number;
};

/** Signalement vu par l'administrateur, avec le contexte de la demande. */
export type AdminIssue = RequestIssue & {
  clientName: string;
  symptomLabel: string;
  category: string;
  requestCreatedAt: number;
  callSeconds?: number;
  clientResolved?: boolean | null;
};

export const categoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? id;

export type ExpertProfile = {
  name: string;
  company: string;
  /** Métier et qualifications, ex. « Électricien IRVE Q1/Q2 ». */
  title: string;
  bio: string;
  /** Catégories traitées ; les autres apparaissent « Bientôt » côté client. */
  categories: CategoryId[];
  zone: string;
  /** Prix de la visio, € TTC. */
  price: number;
  photoUri?: string;
  /** Note moyenne ; absente tant que l'expert n'a pas d'avis. */
  rating?: number;
  reviews?: number;
  available?: boolean;
  id?: string;
  /** Badge « Pro vérifié » : SIRET contrôlé et attestation RC Pro à jour, validés par Dépanlive. */
  verified?: boolean;
  /** Pro (SIRET + RC Pro) ou particulier bricoleur (script SQL 8). */
  kind?: 'pro' | 'particulier';
};

export const EXPERT: ExpertProfile = {
  name: 'Alex',
  company: 'Bornes&Co',
  title: 'Électricien IRVE Q1/Q2',
  bio: 'Électricien depuis 12 ans, spécialiste des bornes de recharge et de la VMC.',
  categories: ['elec', 'vmc', 'borne'],
  zone: 'Lyon et alentours (30 km)',
  price: 25,
};

export type ClientProfile = {
  name: string;
  email: string;
  phone: string;
  address: string;
  /** Type de logement, prérempli dans les demandes. */
  housing?: string;
};

export const CLIENT: ClientProfile = { name: '', email: '', phone: '', address: '' };



/** Heure (HH:MM) extraite d'un libellé de créneau, ex. « Aujourd’hui 17:30 » → « 17:30 ». */
export const slotTime = (label: string) => label.match(/\d{1,2}:\d{2}/)?.[0] ?? label;

/* ---------- Tableau de bord expert ---------- */

/** Objectif de conversion visio → devis (cahier des charges : 30 %). */
export const CONVERSION_TARGET = 0.3;


/* ---------- Créneaux « plus tard » (calculés à partir de l'heure actuelle) ---------- */

const SLOT_TIMES: [number, number][] = [[8, 30], [12, 15], [17, 30], [19, 0]];

/** Libellé lisible d'une date de créneau : « Aujourd’hui 17:30 », « Demain 08:30 », « lun. 3 déc. 18:00 ». */
export function slotLabel(d: Date): string {
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return `Aujourd’hui ${hm}`;
  if (d.toDateString() === tomorrow.toDateString()) return `Demain ${hm}`;
  const days = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  const months = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]} ${hm}`;
}

/** Les n prochains créneaux, au moins une heure après maintenant. */
export function upcomingSlots(n = 5, now = new Date()): { label: string; at: string }[] {
  const out: { label: string; at: string }[] = [];
  const min = now.getTime() + 60 * 60 * 1000;
  for (let day = 0; out.length < n && day < 14; day++) {
    for (const [h, m] of SLOT_TIMES) {
      const d = new Date(now);
      d.setDate(now.getDate() + day);
      d.setHours(h, m, 0, 0);
      if (d.getTime() >= min && out.length < n) out.push({ label: slotLabel(d), at: d.toISOString() });
    }
  }
  return out;
}

/* ---------- Visio : annotations et captures (simulées, partagées localement) ---------- */

/** Coordonnées normalisées (0 à 1) : s'affichent au même endroit quelle que soit la taille d'écran. */
export type Annotation = { id: string; kind: 'arrow' | 'circle'; x1: number; y1: number; x2: number; y2: number };
/** Capture prise par l'expert pendant la visio. `uri` : image (data URI) ; absente = vignette simulée. */
/** Capture de la visio. `path` : fichier dans le bucket request-photos (vraie visio), `uri` : image à afficher. */
export type Capture = { id: string; at: number; uri?: string; path?: string };
export type CallShared = { annotations: Annotation[]; captures: Capture[] };
export const EMPTY_CALL: CallShared = { annotations: [], captures: [] };

/* ---------- Comptes professionnels (agences, syndics, gestionnaires) ---------- */

/**
 * Type de compte. « particulier » : client actuel. « pro » : agence, syndic ou gestionnaire qui couvre
 * plusieurs logements (offre Dépanlive Pro, facture mensuelle).
 * TODO : écran de gestion des logements, rattachement des locataires, table SQL `pro_accounts` /
 * `dwellings` avec RLS, et rôle « pro » dans profiles. Pour l'instant : modèle seulement.
 */
export type AccountType = 'particulier' | 'pro';

export type ProStructureKind = 'agence' | 'syndic' | 'gestionnaire';

/** Logement couvert par un compte pro (un locataire peut y déclarer une panne). */
export type Dwelling = {
  id: string;
  label: string; // ex. « Résidence Les Tilleuls — Apt 12 »
  address: string; // format « rue, CP ville » (voir src/lib/address.ts)
  tenantName?: string;
  tenantEmail?: string;
  housing?: 'Maison' | 'Appartement' | 'Local pro';
};

export type ProAccount = {
  id: string;
  type: 'pro';
  kind: ProStructureKind;
  structureName: string;
  contactName: string;
  email: string;
  phone: string;
  planId: string; // voir PRO_PLANS dans src/config.ts
  dwellings: Dwelling[];
};

/** Demande de rappel envoyée depuis l'écran « Dépanlive Pro ». */
export type ProLead = {
  structure: string;
  name: string;
  email: string;
  phone: string;
  dwellings: string;
  at: string;
};
