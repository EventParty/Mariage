// Accès aux données Supabase : conversion base ⇄ app et actions métier.
// Les règles d'accès sont garanties côté base (RLS, voir supabase/migrations).
import { CategoryId, ClientProfile, ExpertProfile, Report, Request, Status, Urgency, slotLabel } from '../data';
import { supabase } from './supabase';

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
};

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
});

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
};

const one = <T,>(x: T | T[] | null | undefined): T | undefined => (Array.isArray(x) ? x[0] : x ?? undefined);

function toRequest(r: DbRequest, me: string, photoUrls: Record<string, string>): Request {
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
  return rows.filter((r) => r.status !== 'brouillon' || r.client_id === me).map((r) => toRequest(r, me, photoUrls));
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

/** Crée la demande, envoie les photos puis simule le paiement (prototype). Renvoie l'id. */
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

  const { error: e3 } = await supabase.rpc('simulate_payment', { rid: id });
  if (e3) throw e3;
  return id;
}

async function setStatus(id: string, status: Status, extra: Record<string, unknown> = {}) {
  const { error } = await supabase.from('requests').update({ status: TO_DB[status], ...extra }).eq('id', id);
  if (error) throw error;
}

export const cancelRequest = (id: string) => setStatus(id, 'annulée');

/* ---------- Actions expert ---------- */

export const acceptAndStartVisio = (id: string, expertId: string) => setStatus(id, 'en visio', { expert_id: expertId });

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

/* ---------- Connexion simulée (prototype) ---------- */

export type DemoProvider = 'apple' | 'google' | 'email';

/**
 * PROTOTYPE : « Continuer avec Apple / Google » et « Recevoir un lien par e-mail » sont simulés.
 * Un appui crée un compte client fictif (e-mail et mot de passe aléatoires) et ouvre sa session,
 * pour que la demande, les photos et le paiement simulé soient enregistrés normalement.
 * Nécessite « Confirm email » désactivé dans Supabase. À remplacer par signInWithIdToken (Apple / Google)
 * et signInWithOtp (lien magique) avant la mise en production.
 */
export async function demoSignIn(provider: DemoProvider, termsVersion: string) {
  const rand = Math.random().toString(36).slice(2, 10);
  const email = `demo-${provider}-${Date.now().toString(36)}-${rand}@depaneo-demo.fr`;
  const password = `Demo-${rand}-${Math.random().toString(36).slice(2, 10)}`;
  const names: Record<DemoProvider, string> = { apple: 'Client Apple (démo)', google: 'Client Google (démo)', email: 'Client e-mail (démo)' };
  const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: names[provider], terms_version: termsVersion } } });
  if (error) throw error;
  if (!data.session) throw new Error('Connexion de démonstration impossible : désactivez « Confirm email » dans Supabase (Authentication > Sign In / Providers > Email).');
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
    note: 'Export Dépanéo (RGPD, art. 15 et 20). Les photos sont accessibles depuis l’app tant qu’elles sont conservées.',
  };
}

/** Supprime les photos du client (Storage), puis le compte (RPC, cascade sur toutes ses données). */
export async function deleteMyAccount(me: string) {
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
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return 'Confirmez d’abord votre e-mail (lien reçu par mail).';
  if (/User already registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail.';
  if (/Password should be at least/i.test(m)) return 'Le mot de passe doit contenir au moins 6 caractères.';
  if (/Function not found|404/i.test(m)) return 'Le service de visio n’est pas encore installé sur le serveur (fonction livekit-token).';
  if (/network|fetch/i.test(m)) return 'Pas de connexion internet.';
  return m;
}
