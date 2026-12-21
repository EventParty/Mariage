// Accès aux données Supabase : conversion base ⇄ app et actions métier.
// Les règles d'accès sont garanties côté base (RLS, voir supabase/migrations).
import { AdminIssue, CategoryId, ClientProfile, ExpertProfile, ISSUE_WINDOW_DAYS, IssueReason, ProApplication, ProStatus, Report, Request, RequestIssue, Status, Urgency, slotLabel } from '../data';
import { supabase } from './supabase';
import { authorizeVisio, canUseStripe } from './payment';
import { revokeAppleSignIn, usesAppleSignIn } from './socialAuth';

/* ---------- Statuts ---------- */

type DbStatus =
  | 'brouillon' | 'payee' | 'en_attente' | 'acceptee' | 'en_visio'
  | 'terminee' | 'devis_demande' | 'devis_signe' | 'annulee' | 'remboursee';

const TO_APP: Record<DbStatus, Status> = {
  brouillon: 'brouillon',
  payee: 'payée',
  en_attente: 'en attente',
  acceptee: 'acceptée',
  en_visio: 'en visio',
  terminee: 'terminée',
  devis_demande: 'devis demandé',
  devis_signe: 'devis signé',
  annulee: 'annulée',
  remboursee: 'remboursée',
};
const TO_DB = Object.fromEntries(Object.entries(TO_APP).map(([k, v]) => [v, k])) as Record<Status, DbStatus>;

/* ---------- Profils ---------- */

export type Role = 'client' | 'expert';

export type DbProfile = {
  id: string;
  role: Role;
  full_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  housing: string | null;
  company: string | null;
  title: string | null;
  bio: string | null;
  zone: string | null;
  categories: CategoryId[];
  visio_price_cents: number;
  available: boolean;
  photo_url: string | null;
  terms_version: string | null;
  terms_accepted_at: string | null;
  // Vérification Pro (script SQL 6 ; absents avant)
  is_admin?: boolean;
  siret?: string | null;
  rc_pro_insurer?: string | null;
  rc_pro_expires_on?: string | null;
  verified_at?: string | null;
  /** Calculé par la vue public_experts. */
  verified?: boolean | null;
  /** Pro ou particulier (script SQL 8 ; absent avant). */
  provider_kind?: 'pro' | 'particulier' | null;
};

/** Aujourd'hui au format AAAA-MM-JJ (heure locale). */
export const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const isVerified = (p: DbProfile) =>
  p.verified != null ? !!p.verified : p.role === 'expert' && !!p.verified_at && !!p.rc_pro_expires_on && p.rc_pro_expires_on >= todayIso();

export const toProStatus = (p: DbProfile): ProStatus => ({
  isAdmin: !!p.is_admin,
  siret: p.siret ?? undefined,
  insurer: p.rc_pro_insurer ?? undefined,
  expiresOn: p.rc_pro_expires_on ?? undefined,
  // Script SQL 6 pas encore exécuté (colonne absente) : pas d'alerte, comportement d'avant.
  verified: p.verified_at === undefined ? true : isVerified(p),
  kind: p.provider_kind ?? undefined,
});

export const toClientProfile = (p: DbProfile): ClientProfile => ({
  name: p.full_name ?? '',
  email: p.email ?? '',
  phone: p.phone ?? '',
  address: p.address ?? '',
  housing: p.housing ?? undefined,
});

export const toExpertProfile = (p: DbProfile, rating?: { rating: number; reviews: number }): ExpertProfile => ({
  id: p.id,
  name: p.full_name || 'Expert',
  company: p.company ?? '',
  title: p.title ?? '',
  bio: p.bio ?? '',
  categories: p.categories ?? [],
  zone: p.zone ?? '',
  price: Math.round((p.visio_price_cents ?? 2500) / 100),
  photoUri: p.photo_url ?? undefined,
  available: p.available,
  rating: rating ? Number(rating.rating) : undefined,
  reviews: rating?.reviews ?? 0,
  // Colonne absente (script SQL 6 pas encore exécuté) : pas de badge.
  verified: p.verified != null || p.verified_at !== undefined ? isVerified(p) : undefined,
  kind: p.provider_kind ?? (p.role === 'expert' ? 'pro' : undefined),
});

/** Tous les intervenants (fiche publique, lisible sans connexion). Vide si la vue est absente. */
export async function fetchProviders(): Promise<ExpertProfile[]> {
  const { data, error } = await supabase.from('public_experts').select('*').order('created_at');
  if (error || !data) return [];
  return (data as any[]).map((d) =>
    toExpertProfile(
      { ...d, role: 'expert', email: null, phone: null, address: null, housing: null, terms_version: null, terms_accepted_at: null } as DbProfile,
      d.rating != null ? { rating: Number(d.rating), reviews: d.reviews } : undefined,
    ),
  );
}

export async function fetchMyProfile(userId: string): Promise<DbProfile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data as DbProfile | null;
}

/** Le premier expert (MVP : un seul expert, Alex). Lisible sans connexion via la vue public_experts. */
export async function fetchExpert(): Promise<ExpertProfile | null> {
  const pub = await supabase.from('public_experts').select('*').order('created_at').limit(1).maybeSingle();
  if (!pub.error && pub.data) {
    const d = pub.data as any;
    return toExpertProfile(
      { ...d, role: 'expert', email: null, phone: null, address: null, housing: null, terms_version: null, terms_accepted_at: null } as DbProfile,
      d.rating != null ? { rating: Number(d.rating), reviews: d.reviews } : undefined,
    );
  }
  return fetchExpertFromProfiles();
}

/** Repli (script SQL 4 pas encore exécuté) : lecture directe, possible seulement une fois connecté. */
async function fetchExpertFromProfiles(): Promise<ExpertProfile | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('role', 'expert').order('created_at').limit(1).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { data: r } = await supabase.from('expert_ratings').select('rating, reviews').eq('expert_id', data.id).maybeSingle();
  return toExpertProfile(data as DbProfile, r ?? undefined);
}

export async function updateMyProfile(userId: string, patch: Partial<DbProfile>) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw error;
}

export const clientPatch = (c: ClientProfile): Partial<DbProfile> => ({
  full_name: c.name,
  email: c.email || null,
  phone: c.phone || null,
  address: c.address || null,
  housing: c.housing ?? null,
});

export const expertPatch = (e: ExpertProfile): Partial<DbProfile> => ({
  full_name: e.name,
  company: e.company,
  title: e.title,
  bio: e.bio,
  categories: e.categories,
  zone: e.zone,
  visio_price_cents: Math.round(e.price * 100),
  photo_url: e.photoUri ?? null,
});

/* ---------- Fichiers ---------- */

async function uploadFile(bucket: string, path: string, uri: string) {
  const res = await fetch(uri);
  const body = await res.arrayBuffer();
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
}

/** Envoie la photo de profil (bucket public « avatars ») et renvoie son URL publique. */
export async function uploadAvatar(userId: string, uri: string): Promise<string> {
  const path = `${userId}/avatar-${Date.now()}.jpg`;
  await uploadFile('avatars', path, uri);
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}

/* ---------- Captures de la visio (vraie visio LiveKit) ---------- */

/**
 * Photo prise par le client à la demande de l'artisan pendant la visio. Rangée avec les photos de la
 * demande (bucket privé request-photos, dossier du client) : mêmes règles d'accès, même purge.
 */
export async function uploadCapture(clientId: string, requestId: string, uri: string): Promise<string> {
  const path = `${clientId}/${requestId}/capture-${Date.now()}.jpg`;
  await uploadFile('request-photos', path, uri);
  return path;
}

export async function signedPhotoUrl(path: string): Promise<string | undefined> {
  const { data } = await supabase.storage.from('request-photos').createSignedUrl(path, 3600);
  return data?.signedUrl;
}

/** Facture ou avoir d'une demande (script SQL 14), lisible par le client de la demande et l'admin. */
export type InvoiceLink = { id: string; number: string; kind: 'facture' | 'avoir'; amountTtcCents: number; issuedAt: string; pdfPath: string | null };

export async function fetchInvoices(requestId: string): Promise<InvoiceLink[]> {
  const { data, error } = await supabase
    .from('invoices')
    .select('id, number, kind, amount_ttc_cents, issued_at, pdf_path')
    .eq('request_id', requestId)
    .order('issued_at', { ascending: true });
  if (error || !data) return []; // script 14 absent ou réseau : pas de carte
  return data.map((i) => ({
    id: i.id,
    number: i.number,
    kind: i.kind,
    amountTtcCents: i.amount_ttc_cents,
    issuedAt: i.issued_at,
    pdfPath: i.pdf_path,
  }));
}

/** Lien temporaire (10 min) vers le PDF d'une facture (bucket privé invoices). */
export async function invoicePdfUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('invoices').createSignedUrl(path, 600);
  if (error || !data?.signedUrl) throw new Error('Facture indisponible pour le moment, réessayez dans un instant.');
  return data.signedUrl;
}

/** Informations de facturation de l'intervenant connecté (script SQL 16). null : rien d'enregistré. */
export type BillingInfo = {
  legalName: string;
  address: string;
  vatStatus: 'franchise' | 'assujetti' | null;
  vatNumber: string;
  mandateVersion: string | null;
  mandateAcceptedAt: string | null;
};

export async function fetchBillingInfo(): Promise<BillingInfo | null> {
  const uid = (await supabase.auth.getUser()).data.user?.id;
  if (!uid) return null;
  const { data, error } = await supabase.from('provider_billing').select('*').eq('expert_id', uid).maybeSingle();
  if (error) throw new Error('Informations de facturation indisponibles pour le moment.');
  if (!data) return null;
  return {
    legalName: data.legal_name ?? '',
    address: data.address ?? '',
    vatStatus: data.vat_status,
    vatNumber: data.vat_number ?? '',
    mandateVersion: data.mandate_version,
    mandateAcceptedAt: data.mandate_accepted_at,
  };
}

/** Enregistre les informations ; mandateVersion non nul = acceptation (horodatée par le serveur). */
export async function saveBillingInfo(b: { legalName: string; address: string; vatStatus: 'franchise' | 'assujetti'; vatNumber: string; mandateVersion: string | null }) {
  const { error } = await supabase.rpc('save_billing_info', {
    p_legal_name: b.legalName,
    p_address: b.address,
    p_vat_status: b.vatStatus,
    p_vat_number: b.vatNumber,
    p_mandate_version: b.mandateVersion,
  });
  if (error) throw new Error(error.message);
}

/** Numéro de TVA intracommunautaire français : FR + clé (2 chiffres) + SIREN, clé = (12 + 3 × (SIREN mod 97)) mod 97. */
export function isValidFrVat(v: string) {
  const n = v.replace(/\s/g, '').toUpperCase();
  const m = /^FR(\d{2})(\d{9})$/.exec(n);
  if (!m) return false;
  return Number(m[1]) === (12 + 3 * (Number(m[2]) % 97)) % 97;
}

/** Ligne du relevé mensuel (montants en centimes, avoirs négatifs). */
export type StatementLine = {
  id: string;
  issuedAt: string;
  number: string;
  kind: 'facture' | 'avoir';
  description: string;
  clientName: string;
  ttc: number;
  ht: number;
  vat: number;
  commissionHt: number;
  commissionVat: number;
  net: number;
  vatStatus: 'franchise' | 'assujetti' | 'inconnu';
};

/** Relevé du mois (month = « AAAA-MM »), recalculé par la base à chaque appel. */
export async function fetchStatement(month: string): Promise<StatementLine[]> {
  const { data, error } = await supabase.rpc('my_statement', { p_month: `${month}-01` });
  if (error) throw new Error('Relevé indisponible pour le moment, réessayez dans un instant.');
  return ((data ?? []) as Record<string, any>[]).map((l) => ({
    id: l.invoice_id,
    issuedAt: l.issued_at,
    number: l.number,
    kind: l.kind,
    description: l.description,
    clientName: l.client_name,
    ttc: l.amount_ttc_cents,
    ht: l.amount_ht_cents,
    vat: l.vat_cents,
    commissionHt: l.commission_ht_cents,
    commissionVat: l.commission_vat_cents,
    net: l.net_cents,
    vatStatus: l.vat_status,
  }));
}

/** Captures enregistrées d'une demande (fichiers « capture-<horodatage>.jpg »), avec liens temporaires. */
export async function fetchCaptures(clientId: string, requestId: string) {
  const folder = `${clientId}/${requestId}`;
  const bucket = supabase.storage.from('request-photos');
  const { data, error } = await bucket.list(folder, { limit: 100, sortBy: { column: 'name', order: 'asc' } });
  if (error || !data?.length) return [];
  const files = data.filter((f) => f.name.startsWith('capture-'));
  if (!files.length) return [];
  const paths = files.map((f) => `${folder}/${f.name}`);
  const { data: signed } = await bucket.createSignedUrls(paths, 3600);
  return paths.map((path, i) => ({
    id: path,
    path,
    at: Number(/capture-(\d+)/.exec(path)?.[1]) || Date.now(),
    uri: signed?.find((s) => s.path === path)?.signedUrl ?? signed?.[i]?.signedUrl ?? undefined,
  }));
}

/* ---------- Vérification des artisans ---------- */

/** Contrôle de la clé d'un SIRET (algorithme de Luhn ; exception : établissements de La Poste). */
export function isValidSiret(raw: string): boolean {
  const s = raw.replace(/\s/g, '');
  if (!/^\d{14}$/.test(s)) return false;
  if (s.startsWith('356000000')) return s.split('').reduce((a, c) => a + Number(c), 0) % 5 === 0;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    let n = Number(s[13 - i]);
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

export const formatSiret = (s: string) => s.replace(/\D/g, '').slice(0, 14).replace(/^(\d{3})(\d{0,3})(\d{0,3})(\d{0,5}).*/, (_, a, b, c, d) => [a, b, c, d].filter(Boolean).join(' '));

export type SiretCheck =
  | { status: 'ok'; company: string; city: string; naf: string; building: boolean }
  | { status: 'closed'; company: string }
  | { status: 'not_found' }
  | { status: 'unavailable' };

/**
 * Vérifie un SIRET dans l'annuaire officiel des entreprises (API publique et gratuite de l'État,
 * recherche-entreprises.api.gouv.fr, sans clé). « building » : activité du bâtiment (NAF section F,
 * ou 33.20 installation d'équipements, 71.12 ingénierie).
 */
export async function lookupSiret(raw: string): Promise<SiretCheck> {
  const siret = raw.replace(/\D/g, '');
  try {
    const res = await fetch(`https://recherche-entreprises.api.gouv.fr/search?q=${siret}&page=1&per_page=1`);
    if (!res.ok) return { status: 'unavailable' };
    const data = await res.json();
    const r = data?.results?.[0];
    if (!r || r.siren !== siret.slice(0, 9)) return { status: 'not_found' };
    const etab = [r.siege, ...(r.matching_etablissements ?? [])].find((e: any) => e?.siret === siret);
    if (!etab) return { status: 'not_found' };
    const company: string = r.nom_complet || r.nom_raison_sociale || '';
    if (etab.etat_administratif !== 'A' || r.etat_administratif === 'C') return { status: 'closed', company };
    const naf: string = etab.activite_principale || r.activite_principale || '';
    const building = r.section_activite_principale === 'F' || /^(41|42|43)\./.test(naf) || /^33\.20|^71\.12/.test(naf);
    return { status: 'ok', company, city: etab.libelle_commune || '', naf, building };
  } catch {
    return { status: 'unavailable' };
  }
}

const toApplication = (a: any, url?: string): ProApplication => ({
  id: a.id,
  userId: a.user_id,
  kind: a.kind,
  applicant: a.applicant_kind ?? 'pro',
  fullName: a.full_name ?? '',
  phone: a.phone ?? undefined,
  siret: a.siret ?? '',
  company: a.company ?? '',
  naf: a.naf ?? undefined,
  siretChecked: !!a.siret_checked,
  trade: a.trade ?? '',
  categories: a.categories ?? [],
  insurer: a.insurer ?? '',
  documentUrl: url,
  expiresOn: a.rc_pro_expires_on ?? '',
  status: a.status,
  reviewNote: a.review_note ?? undefined,
  createdAt: new Date(a.created_at).getTime(),
});

export type NewApplication = {
  kind: 'inscription' | 'renouvellement';
  fullName: string;
  phone: string;
  siret: string;
  company: string;
  naf?: string;
  siretChecked: boolean;
  trade: string;
  categories: CategoryId[];
  insurer: string;
  expiresOn: string | null; // AAAA-MM-JJ ; null = attestation envoyée plus tard (script SQL 11)
  documentUri: string | null; // photo locale de l'attestation
};

/** Particulier bricoleur (script SQL 8) : pas de SIRET ni d'attestation, compétences sans danger. */
export async function submitParticulierApplication(me: string, n: { fullName: string; phone: string; trade: string; categories: CategoryId[] }) {
  const { error } = await supabase.from('pro_applications').insert({
    user_id: me,
    applicant_kind: 'particulier',
    kind: 'inscription',
    full_name: n.fullName,
    phone: n.phone || null,
    trade: n.trade,
    categories: n.categories,
  });
  if (error) throw error;
}

/** Envoie l'attestation (bucket privé « pro-documents ») puis la candidature. */
export async function submitProApplication(me: string, n: NewApplication) {
  const path = n.documentUri ? `${me}/rc-pro-${Date.now()}.jpg` : null;
  if (path && n.documentUri) await uploadFile('pro-documents', path, n.documentUri);
  const { error } = await supabase.from('pro_applications').insert({
    user_id: me,
    kind: n.kind,
    full_name: n.fullName,
    phone: n.phone || null,
    siret: n.siret.replace(/\D/g, ''),
    company: n.company,
    naf: n.naf ?? null,
    siret_checked: n.siretChecked,
    trade: n.trade,
    categories: n.categories,
    insurer: n.insurer,
    rc_pro_path: path,
    rc_pro_expires_on: n.expiresOn,
  });
  if (error) {
    if (path) await supabase.storage.from('pro-documents').remove([path]);
    throw error;
  }
}

/** Mes candidatures, la plus récente d'abord ([] si le script SQL 6 n'est pas encore exécuté). */
export async function fetchMyApplications(me: string): Promise<ProApplication[]> {
  const { data, error } = await supabase.from('pro_applications').select('*').eq('user_id', me).order('created_at', { ascending: false }).limit(5);
  if (error) return [];
  return (data ?? []).map((a) => toApplication(a));
}

/** Administrateur : candidatures en attente, avec un lien temporaire vers chaque attestation. */
export async function fetchPendingApplications(): Promise<ProApplication[]> {
  const { data, error } = await supabase.from('pro_applications').select('*').eq('status', 'en_attente').order('created_at');
  if (error) return [];
  const rows = data ?? [];
  const urls: Record<string, string> = {};
  const docPaths = rows.map((r) => r.rc_pro_path).filter(Boolean);
  if (docPaths.length) {
    const { data: signed } = await supabase.storage.from('pro-documents').createSignedUrls(docPaths, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
  }
  return rows.map((a) => toApplication(a, urls[a.rc_pro_path]));
}

export async function reviewApplication(id: string, approve: boolean, note?: string) {
  const { error } = await supabase.rpc('review_pro_application', { aid: id, approve, note: note ?? null });
  if (error) throw error;
}

/* ---------- Demandes ---------- */

const REQUEST_SELECT =
  '*, client:profiles!requests_client_id_fkey(full_name), reports(*), quotes(*), ratings(*), calls(started_at, ended_at, duration_seconds)';

type DbRequest = {
  id: string;
  client_id: string;
  expert_id: string | null;
  category: CategoryId;
  symptom_id: string;
  symptom_label: string;
  details: string[];
  description: string;
  housing: string | null;
  photos: string[];
  slot_kind: 'now' | 'later';
  slot_at: string | null;
  status: DbStatus;
  contact_phone: string | null;
  contact_email: string | null;
  contact_address: string | null;
  created_at: string;
  client: { full_name: string } | null;
  reports: any;
  quotes: any[];
  ratings: any;
  calls: { started_at: string | null; ended_at: string | null; duration_seconds: number | null }[];
  call_outcome?: Request['callOutcome'] | null;
  price_cents?: number | null;
  /** « Prénom I. · Ville », calculé par la base (script SQL 8). */
  client_label?: string | null;
  client_resolved?: boolean | null;
};

const one = <T,>(x: T | T[] | null | undefined): T | undefined => (Array.isArray(x) ? x[0] : x ?? undefined);

function toRequest(r: DbRequest, me: string, photoUrls: Record<string, string>, issue?: RequestIssue): Request {
  const report = one(r.reports);
  const quotes = (r.quotes ?? []).slice().sort((a: any, b: any) => (a.created_at < b.created_at ? 1 : -1));
  const quote = quotes[0];
  const rating = one(r.ratings);
  const callSeconds = (r.calls ?? []).reduce((a, c) => a + (c.duration_seconds ?? 0), 0);
  const lastEnd = Math.max(0, ...(r.calls ?? []).map((c) => (c.ended_at ? new Date(c.ended_at).getTime() : 0)));
  return {
    id: r.id,
    clientId: r.client_id,
    expertId: r.expert_id ?? undefined,
    clientName: r.client?.full_name || (r.client_id === me ? 'Vous' : 'Client'),
    clientLabel: r.client_label ?? undefined,
    mine: r.client_id === me,
    contact: { email: r.contact_email ?? '', phone: r.contact_phone ?? '', address: r.contact_address ?? '' },
    category: r.category,
    symptomId: r.symptom_id,
    symptomLabel: r.symptom_label,
    details: r.details ?? [],
    description: r.description ?? '',
    housing: r.housing ?? 'Non précisé',
    photos: (r.photos ?? []).map((p) => photoUrls[p]).filter(Boolean),
    slot: r.slot_kind === 'later' && r.slot_at ? { kind: 'later', label: slotLabel(new Date(r.slot_at)), at: r.slot_at } : { kind: 'now' },
    status: TO_APP[r.status] ?? 'brouillon',
    createdAt: new Date(r.created_at).getTime(),
    callSeconds: r.calls?.length ? callSeconds : undefined,
    lastCallEndedAt: lastEnd || undefined,
    callOutcome: r.call_outcome ?? undefined,
    price: r.price_cents ? r.price_cents / 100 : undefined,
    clientResolved: 'client_resolved' in r ? r.client_resolved ?? null : undefined,
    issue,
    report: report
      ? { diagnosis: report.diagnosis, advice: report.advice ?? [], urgency: report.urgency as Urgency, needsIntervention: report.needs_intervention }
      : undefined,
    quote: quote ? { id: quote.id, label: quote.label, amountHT: quote.amount_ht_cents / 100, status: quote.status } : undefined,
    rating: rating ? { stars: rating.stars, comment: rating.comment ?? '' } : undefined,
  };
}

/** Toutes les demandes visibles par l'utilisateur (RLS : les siennes pour un client, toutes pour l'expert). */
export async function fetchRequests(me: string): Promise<Request[]> {
  const { data, error } = await supabase.from('requests').select(REQUEST_SELECT).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  const rows = (data ?? []) as unknown as DbRequest[];
  // URLs signées (1 h) pour les photos du bucket privé.
  const paths = [...new Set(rows.flatMap((r) => r.photos ?? []))];
  const photoUrls: Record<string, string> = {};
  if (paths.length) {
    const { data: signed } = await supabase.storage.from('request-photos').createSignedUrls(paths, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) photoUrls[s.path] = s.signedUrl;
  }
  // Signalements (table du script SQL 7 ; absente avant : ignorés). Le plus récent par demande.
  const issues: Record<string, RequestIssue> = {};
  const ids = rows.filter((r) => r.client_id === me).map((r) => r.id);
  if (ids.length) {
    const { data: iss } = await supabase.from('request_issues').select('*').in('request_id', ids).order('created_at');
    for (const i of iss ?? []) issues[i.request_id] = toIssue(i);
  }
  // Coordonnées (table du script SQL 8, lisible par le client, l'intervenant de la demande et l'admin).
  const contacts: Record<string, { phone: string | null; email: string | null; address: string | null }> = {};
  if (rows.length) {
    const { data: cs } = await supabase.from('request_contacts').select('*').in('request_id', rows.map((r) => r.id));
    for (const c of cs ?? []) contacts[c.request_id] = c;
  }
  return rows
    .filter((r) => r.status !== 'brouillon') // brouillon = paiement pas encore validé
    .map((r) => {
      const c = contacts[r.id];
      const row = c ? { ...r, contact_phone: c.phone, contact_email: c.email, contact_address: c.address } : r;
      return toRequest(row, me, photoUrls, issues[r.id]);
    });
}

export type NewRequest = {
  category: CategoryId;
  symptomId: string;
  symptomLabel: string;
  details: string[];
  description: string;
  housing?: string;
  photos: string[]; // URIs locales
  slot: { kind: 'now' } | { kind: 'later'; at: string };
};

/** Crée la demande (brouillon, non payée) et envoie les photos. Renvoie l'id. Paiement : payRequest. */
export async function createRequest(me: string, n: NewRequest, contact: ClientProfile): Promise<string> {
  const { data, error } = await supabase
    .from('requests')
    .insert({
      client_id: me,
      category: n.category,
      symptom_id: n.symptomId,
      symptom_label: n.symptomLabel,
      details: n.details,
      description: n.description.slice(0, 300),
      housing: n.housing ?? null,
      slot_kind: n.slot.kind,
      slot_at: n.slot.kind === 'later' ? n.slot.at : null,
      contact_phone: contact.phone || null,
      contact_email: contact.email || null,
      contact_address: contact.address || null,
    })
    .select('id')
    .single();
  if (error) throw error;
  const id = data.id as string;

  if (n.photos.length) {
    const paths: string[] = [];
    for (const [i, uri] of n.photos.slice(0, 3).entries()) {
      const path = `${me}/${id}/${i + 1}.jpg`;
      await uploadFile('request-photos', path, uri);
      paths.push(path);
    }
    const { error: e2 } = await supabase.from('requests').update({ photos: paths }).eq('id', id);
    if (e2) throw e2;
  }

  return id;
}

/**
 * Empreinte de la visio : Stripe dans l'app (src/lib/payment.ts), paiement simulé dans Expo Go
 * (réservé à l'administrateur depuis le script SQL 13). Puis les intervenants sont prévenus.
 */
export async function payRequest(id: string, method: 'wallet' | 'card') {
  if (canUseStripe) {
    await authorizeVisio(id, method);
  } else {
    const { error } = await supabase.rpc('simulate_payment', { rid: id });
    if (error) throw error;
  }
  kickNotify(); // prévenir les intervenants de la catégorie
}

async function setStatus(id: string, status: Status, extra: Record<string, unknown> = {}) {
  const { error } = await supabase.from('requests').update({ status: TO_DB[status], ...extra }).eq('id', id);
  if (error) throw error;
  if (status === 'en visio') kickNotify(); // rappel : prévenir le client
}

export const cancelRequest = (id: string) => setStatus(id, 'annulée');

/* ---------- Actions expert ---------- */

/** Prendre la demande : le premier intervenant qui accepte la garde (0 ligne = déjà prise). */
export async function acceptAndStartVisio(id: string, expertId: string) {
  const { data, error } = await supabase
    .from('requests')
    .update({ status: TO_DB['en visio'], expert_id: expertId })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Demande déjà prise par un autre intervenant');
  kickNotify(); // prévenir le client
}

/** Refus : la demande passe en « remboursée » (le remboursement réel sera fait par Stripe côté serveur). */
export const refuseRequest = (id: string) => setStatus(id, 'remboursée');

export async function endCall(id: string, seconds: number) {
  const ended = new Date();
  const started = new Date(ended.getTime() - seconds * 1000);
  const { error } = await supabase.from('calls').insert({ request_id: id, started_at: started.toISOString(), ended_at: ended.toISOString() });
  if (error) throw error;
  await setStatus(id, 'terminée');
}

/** Enregistre le compte rendu (et le devis éventuel), puis met à jour le statut pour prévenir le client. */
export async function saveReport(req: Request, expertId: string, report: Report, quote?: { label: string; amountHT: number }) {
  const { error } = await supabase.from('reports').upsert(
    {
      request_id: req.id,
      expert_id: expertId,
      diagnosis: report.diagnosis,
      advice: report.advice,
      urgency: report.urgency,
      needs_intervention: report.needsIntervention,
    },
    { onConflict: 'request_id' },
  );
  if (error) throw error;
  if (quote && quote.label) {
    const { error: eq } = await supabase
      .from('quotes')
      .insert({ request_id: req.id, expert_id: expertId, label: quote.label, amount_ht_cents: Math.round(quote.amountHT * 100) });
    if (eq) throw eq;
    await setStatus(req.id, 'devis demandé');
  } else {
    // Toujours une mise à jour de la demande : le client est prévenu en temps réel.
    await setStatus(req.id, req.status === 'en visio' || req.status === 'acceptée' ? 'terminée' : req.status);
  }
}

/* ---------- Mode dégradé de la visio ---------- */

/** Durée pendant laquelle l'expert peut rappeler le client après avoir raccroché. */
export const RECALL_MINUTES = 30;

export const canRecall = (r: Request, now = Date.now()) =>
  r.status === 'terminée' && !!r.lastCallEndedAt && now - r.lastCallEndedAt < RECALL_MINUTES * 60_000;

/** Enregistre l'issue de l'appel. Sans le script SQL 5, la colonne n'existe pas : on ignore l'erreur. */
async function setOutcome(id: string, outcome: NonNullable<Request['callOutcome']>) {
  const { error } = await supabase.from('requests').update({ call_outcome: outcome }).eq('id', id);
  if (error && !/call_outcome|column|schema cache/i.test(error.message)) throw error;
}

/** L'appel a abouti : l'expert passe au compte rendu. */
export const markCallOk = (id: string) => setOutcome(id, 'abouti');

/** Appel coupé : l'expert rouvre la salle ; le client est prévenu (temps réel + notification). */
export async function recallClient(id: string) {
  await setStatus(id, 'en visio');
  await setOutcome(id, 'coupe_rappel');
}

/** Appel coupé : nouveau créneau proposé au client (la demande repasse en attente). */
export async function proposeNewSlot(id: string, at: string) {
  const { error } = await supabase.from('requests').update({ status: 'en_attente', slot_kind: 'later', slot_at: at }).eq('id', id);
  if (error) throw error;
  await setOutcome(id, 'coupe_creneau');
}

/** Appel coupé : remboursement (statut remboursée ; le remboursement réel sera fait par Stripe). */
export async function refundAfterDrop(id: string) {
  await setStatus(id, 'remboursée');
  await setOutcome(id, 'coupe_rembourse');
}

/* ---------- Après la visio : problème réglé ? signalement ---------- */

const toIssue = (i: any): RequestIssue => ({
  id: i.id,
  requestId: i.request_id,
  reason: i.reason,
  message: i.message,
  status: i.status,
  resolutionNote: i.resolution_note ?? undefined,
  createdAt: new Date(i.created_at).getTime(),
});

/** Le client peut signaler un problème pendant 7 jours après la dernière visio (vérifié aussi en base). */
export const canReportIssue = (r: Request, now = Date.now()) =>
  !!r.mine &&
  r.clientResolved !== undefined &&
  ['terminée', 'devis demandé', 'devis signé'].includes(r.status) &&
  !!r.lastCallEndedAt &&
  now - r.lastCallEndedAt < ISSUE_WINDOW_DAYS * 86_400_000 &&
  r.issue?.status !== 'ouvert';

export async function confirmResolution(id: string, resolved: boolean) {
  const { error } = await supabase.rpc('confirm_resolution', { rid: id, resolved });
  if (error) throw error;
}

export async function reportIssue(r: Request, me: string, reason: IssueReason, message: string) {
  const { error } = await supabase.from('request_issues').insert({ request_id: r.id, client_id: me, reason, message: message.trim() });
  if (error) throw error;
}

/** Administrateur : signalements ouverts, avec le contexte de la demande ([] sans le script SQL 7). */
export async function fetchOpenIssues(): Promise<AdminIssue[]> {
  const { data, error } = await supabase
    .from('request_issues')
    .select('*, request:requests(symptom_label, category, created_at, client_resolved, client:profiles!requests_client_id_fkey(full_name), calls(duration_seconds))')
    .eq('status', 'ouvert')
    .order('created_at');
  if (error) return [];
  return (data ?? []).map((i: any) => {
    const req = one<any>(i.request) ?? {};
    const secs = (req.calls ?? []).reduce((a: number, c: any) => a + (c.duration_seconds ?? 0), 0);
    return {
      ...toIssue(i),
      clientName: one<any>(req.client)?.full_name || 'Client',
      symptomLabel: req.symptom_label ?? '',
      category: req.category ?? '',
      requestCreatedAt: req.created_at ? new Date(req.created_at).getTime() : 0,
      callSeconds: req.calls?.length ? secs : undefined,
      clientResolved: req.client_resolved ?? null,
    };
  });
}

/** Administrateur : clore (artisan payé normalement) ou rembourser le client. Réponse obligatoire. */
export async function handleIssue(id: string, refund: boolean, note: string) {
  const { error } = await supabase.rpc('handle_issue', { iid: id, refund, note: note.trim() });
  if (error) throw error;
}

/* ---------- Actions client ---------- */

export async function requestQuote(id: string) {
  const { error } = await supabase.rpc('request_quote', { rid: id });
  if (error) throw error;
}

export async function signQuote(quoteId: string) {
  const { error } = await supabase.rpc('sign_quote', { qid: quoteId });
  if (error) throw error;
}

export async function rateExpert(req: Request, me: string, stars: number, comment: string) {
  if (!req.expertId) throw new Error('Aucun expert sur cette demande');
  const { error } = await supabase.from('ratings').insert({ request_id: req.id, client_id: me, expert_id: req.expertId, stars, comment });
  if (error) throw error;
}

/* ---------- Après une connexion Apple / Google ---------- */

/**
 * Enregistre l'acceptation des conditions (le bouton dit « En continuant, vous acceptez… ») et,
 * pour Apple, le nom transmis à la 1re connexion si le profil n'en a pas encore.
 */
export async function afterSocialSignIn(name: string, termsVersion: string) {
  await acceptTerms(termsVersion).catch(() => undefined); // sans le script RGPD : ignoré
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid) return;
  const meta = data.user?.user_metadata ?? {};
  const best = name || meta.full_name || meta.name || '';
  if (!best) return;
  await supabase.from('profiles').update({ full_name: best }).eq('id', uid).eq('full_name', '');
  if (name && !meta.full_name) await supabase.auth.updateUser({ data: { full_name: name } });
}

/* ---------- RGPD ---------- */

export async function acceptTerms(version: string) {
  const { error } = await supabase.rpc('accept_terms', { version });
  if (error) throw error;
}

/** Toutes les données du compte, lisibles (droit d'accès et à la portabilité). */
export async function exportMyData(me: string) {
  const [{ data: profile }, { data: requests }, { data: payments }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', me).maybeSingle(),
    supabase
      .from('requests')
      .select('*, reports(*), quotes(*), ratings(*), calls(started_at, ended_at, duration_seconds)')
      .eq('client_id', me)
      .order('created_at', { ascending: false }),
    supabase.from('payments').select('request_id, amount_cents, status, created_at'),
  ]);
  return {
    exporte_le: new Date().toISOString(),
    profil: profile,
    demandes: requests ?? [],
    paiements: payments ?? [],
    note: 'Export Dépanlive (RGPD, art. 15 et 20). Les photos sont accessibles depuis l’app tant qu’elles sont conservées.',
  };
}

/** Supprime les photos du client (Storage), puis le compte (RPC, cascade sur toutes ses données). */
export async function deleteMyAccount(me: string) {
  // Compte Apple : confirmation Apple puis révocation (App Store 5.1.1(v)). Annulation → suppression abandonnée.
  // Si le serveur ne peut pas révoquer (fonction absente…), la suppression des données continue quand même.
  if (await usesAppleSignIn()) await revokeAppleSignIn();
  const bucket = supabase.storage.from('request-photos');
  const { data: folders } = await bucket.list(me, { limit: 1000 });
  const paths: string[] = [];
  for (const f of folders ?? []) {
    const { data: files } = await bucket.list(`${me}/${f.name}`, { limit: 100 });
    for (const x of files ?? []) paths.push(`${me}/${f.name}/${x.name}`);
  }
  if (paths.length) {
    const { error } = await bucket.remove(paths);
    if (error) throw error;
  }
  // Attestations envoyées lors d'une candidature artisan (bucket absent avant le script SQL 6 : ignoré).
  const docs = supabase.storage.from('pro-documents');
  const { data: mine } = await docs.list(me, { limit: 100 });
  if (mine?.length) await docs.remove(mine.map((f) => `${me}/${f.name}`));
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await supabase.auth.signOut();
}

/* ---------- Visio (LiveKit) ---------- */

/**
 * Jeton d'accès à la salle LiveKit de la demande, délivré par l'Edge Function « livekit-token »
 * (vérifie que l'utilisateur est le client de la demande ou l'expert, et que la visio est ouverte).
 */
export async function fetchVideoToken(requestId: string): Promise<{ token: string; url: string }> {
  const { data, error } = await supabase.functions.invoke('livekit-token', { body: { requestId } });
  if (error) {
    let msg = error.message;
    try {
      const body = await (error as any).context?.json?.();
      if (body?.error) msg = body.error;
    } catch {
      // corps illisible : on garde le message générique
    }
    throw new Error(msg);
  }
  if (!data?.token || !data?.url) throw new Error('Réponse du serveur de visio invalide.');
  return data as { token: string; url: string };
}

/** Message d'erreur lisible pour l'utilisateur. */
export function errorMessage(e: unknown): string {
  const m = (e as any)?.message ?? String(e);
  if (/provider is not enabled|Unsupported provider/i.test(m)) return 'Cette connexion n’est pas encore activée sur le serveur Dépanlive (Supabase > Authentication > Providers).';
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return 'Confirmez d’abord votre e-mail (lien reçu par mail).';
  if (/User already registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail.';
  if (/Password should be at least/i.test(m)) return 'Le mot de passe doit contenir au moins 6 caractères.';
  if (/Paiement simulé réservé/i.test(m)) return 'Dans Expo Go, le paiement n’est pas disponible : utilisez l’app Dépanlive installée (version 1.2.0 ou plus).';
  if (/Vérification Pro requise/i.test(m)) return 'Votre attestation RC Pro est expirée ou pas encore validée : renvoyez-la depuis Mon profil pour accepter les demandes en électricité, VMC, borne ou chauffage.';
  if (/déjà prise par un intervenant/i.test(m)) return 'Un intervenant vient de prendre votre demande : la visio va s’ouvrir.';
  if (/reschedule_waiting_request/i.test(m)) return 'Le passage en créneau n’est pas encore installé sur le serveur (script SQL 10).';
  if (/Créneau invalide/i.test(m)) return 'Choisissez un créneau dans au moins 30 minutes.';
  if (/déjà prise par un autre intervenant/i.test(m)) return 'Un autre intervenant vient de prendre cette demande.';
  if (/Catégorie réservée aux pros/i.test(m)) return 'Électricité, VMC, bornes et chauffage sont réservés aux pros vérifiés.';
  if (/request_issues_one_open/i.test(m)) return 'Un signalement est déjà en cours pour cette demande.';
  if (/pro_applications_one_pending/i.test(m)) return 'Une candidature est déjà en cours d’examen.';
  if (/Function not found|404/i.test(m)) return 'Le service de visio n’est pas encore installé sur le serveur (fonction livekit-token).';
  if (/network|fetch/i.test(m)) return 'Pas de connexion internet.';
  return m;
}

/* ---------- Notifications push (script SQL 9) ---------- */

/** Associe le jeton push de ce téléphone au compte connecté. Sans le script 9 : ignoré. */
export async function registerPushToken(token: string, platform: string) {
  const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: platform });
  if (error && !/register_push_token|schema cache/.test(error.message)) throw error;
}

/** Retire le jeton (déconnexion) : ce téléphone ne reçoit plus les notifications du compte. */
export async function unregisterPushToken(token: string) {
  await supabase.rpc('unregister_push_token', { p_token: token });
}

/** Réveille l'envoi des notifications (doublon de sécurité du réveil par la base ; sans effet si la file est vide). */
export function kickNotify() {
  supabase.functions.invoke('notify', { body: {} }).catch(() => undefined);
}

/** Salle d'attente : personne n'a pris la visio immédiate → la demande devient un créneau (script SQL 10). */
export async function rescheduleWaitingRequest(id: string, at: string) {
  const { error } = await supabase.rpc('reschedule_waiting_request', { rid: id, at });
  if (error) throw error;
  kickNotify();
}
