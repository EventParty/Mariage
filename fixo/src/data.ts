export type CategoryId = 'elec' | 'vmc' | 'borne';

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
  { id: 'plomberie', label: 'Plomberie', emoji: '🚰', available: false },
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
};

export const HOUSING = ['Maison', 'Appartement', 'Local pro'];

export const PRICE_EUR = 25;

/** Disponibilité de l'expert au démarrage (modifiable en mode expert). */
export const EXPERT_AVAILABLE_DEFAULT = true;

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

export type Quote = { label: string; amountHT: number };

export type Request = {
  id: string;
  clientName: string;
  category: CategoryId;
  symptomId: string;
  symptomLabel: string;
  description: string;
  housing: string;
  photos: string[];
  details?: string[];
  slot: { kind: 'now' } | { kind: 'later'; label: string };
  status: Status;
  createdAt: number;
  report?: Report;
  quote?: Quote;
  rating?: { stars: number; comment: string };
  callSeconds?: number;
  /** Demande du client de cet appareil (historique « Mes demandes »). */
  mine?: boolean;
  /** Coordonnées du client au moment de la demande (profil client). */
  contact?: { email: string; phone: string; address: string };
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
  rating: number;
};

export const EXPERT: ExpertProfile = {
  name: 'Alex',
  company: 'Bornes&Co',
  title: 'Électricien IRVE Q1/Q2',
  bio: 'Électricien depuis 12 ans, spécialiste des bornes de recharge et de la VMC.',
  categories: ['elec', 'vmc', 'borne'],
  zone: 'Lyon et alentours (30 km)',
  price: 25,
  rating: 4.9,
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

export const SEED_REQUESTS: Request[] = [
  {
    id: 'r-1001',
    clientName: 'Claire M.',
    category: 'vmc',
    symptomId: 'bruit',
    symptomLabel: 'Ma VMC fait du bruit',
    description: 'Bruit de claquement depuis hier soir, plus fort la nuit.',
    housing: 'Maison',
    photos: [],
    slot: { kind: 'now' },
    status: 'en attente',
    createdAt: Date.now() - 6 * 60 * 1000,
  },
  {
    id: 'r-1002',
    clientName: 'Karim B.',
    category: 'borne',
    symptomId: 'code',
    symptomLabel: 'Un code d’erreur s’affiche',
    description: 'Voyant rouge clignotant, code E05 sur l’écran.',
    housing: 'Maison',
    photos: [],
    slot: { kind: 'later', label: 'Demain 18:00' },
    status: 'en attente',
    createdAt: Date.now() - 25 * 60 * 1000,
  },
  {
    id: 'r-0990',
    clientName: 'Vous',
    mine: true,
    category: 'elec',
    symptomId: 'diff',
    symptomLabel: 'Le différentiel se déclenche',
    description: 'Saute quand le lave-linge démarre.',
    housing: 'Appartement',
    photos: [],
    slot: { kind: 'now' },
    status: 'terminée',
    createdAt: Date.now() - 9 * 24 * 3600 * 1000,
    callSeconds: 512,
    report: {
      diagnosis: 'Défaut d’isolement probable sur le lave-linge (résistance).',
      advice: ['Débrancher le lave-linge', 'Réarmer le différentiel', 'Faire contrôler l’appareil'],
      urgency: 'faible',
      needsIntervention: false,
    },
    rating: { stars: 5, comment: 'Très clair, merci !' },
  },
];

export const LATER_SLOTS = ['Aujourd’hui 17:30', 'Aujourd’hui 19:00', 'Demain 08:30', 'Demain 12:15', 'Demain 18:00'];

/** Heure (HH:MM) extraite d'un libellé de créneau, ex. « Aujourd’hui 17:30 » → « 17:30 ». */
export const slotTime = (label: string) => label.match(/\d{1,2}:\d{2}/)?.[0] ?? label;

/* ---------- Tableau de bord expert (données fictives du prototype) ---------- */

/** Activité déjà réalisée aujourd'hui avant l'ouverture de l'app (s'ajoute à celle de la session). */
export const EXPERT_TODAY_BASE = { visios: 3, seconds: 41 * 60 };

/** Cumul du mois en cours (hors session). */
export const EXPERT_MONTH = {
  visios: 42,
  quotesSent: 14,
  quotesSigned: 9,
  /** Chiffre d'affaires chantiers signés, HT. */
  worksRevenueHT: 4850,
};

/** Objectif de conversion visio → devis (cahier des charges : 30 %). */
export const CONVERSION_TARGET = 0.3;

export const EXPERT_REVIEWS = [
  { stars: 5, comment: 'Très clair, merci !', author: 'Nadia, Bron', ago: 'il y a 9 j' },
  { stars: 5, comment: 'Ma borne ne chargeait plus, réglé en 8 minutes sans déplacement.', author: 'Sophie, Lyon', ago: 'il y a 2 j' },
  { stars: 4, comment: 'Diagnostic rapide, devis reçu dans la foulée.', author: 'Marc, Villeurbanne', ago: 'il y a 5 j' },
];
