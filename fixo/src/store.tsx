import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Annotation, CLIENT, CallShared, Capture, CategoryId, ClientProfile, EMPTY_CALL, EXPERT, ExpertProfile, ProStatus, Request, priceRange } from './data';
import { ensureNotificationPermission, getPushToken, scheduleRcProReminder, storedPushToken } from './notify';
import { LEGAL_VERSION } from './legal';
import * as api from './lib/api';
import { signInWithApple, signInWithGoogle } from './lib/socialAuth';
import { supabase } from './lib/supabase';

export type Route =
  | { name: 'C1' }
  | { name: 'C2' }
  | { name: 'C3' }
  | { name: 'C4' }
  | { name: 'C5' }
  | { name: 'C6' }
  | { name: 'C7' }
  | { name: 'PREP' }
  | { name: 'C8' }
  | { name: 'C9' }
  | { name: 'C10'; requestId: string }
  | { name: 'C11'; requestId?: string }
  | { name: 'E0' }
  | { name: 'EP' }
  | { name: 'CP' }
  | { name: 'LEGAL'; doc: 'mentions' | 'privacy' | 'terms' }
  | { name: 'AUTH'; signup?: boolean; thenBack?: boolean }
  | { name: 'PRO' }
  | { name: 'PRO_CONTACT' }
  /** Candidature artisan (inscription) ou renouvellement de l'attestation RC Pro. */
  | { name: 'PRO_APPLY'; renewal?: boolean }
  /** Administrateur : validation des artisans. */
  | { name: 'ADMIN_VERIF' }
  /** Client : signaler un problème après la visio. */
  | { name: 'REPORT_ISSUE'; requestId: string }
  /** Administrateur : signalements des clients. */
  | { name: 'ADMIN_ISSUES' }
  /** Intervenant : informations de facturation + mandat (script SQL 16). */
  | { name: 'BILLING' }
  /** Intervenant : relevé mensuel. */
  | { name: 'STATEMENT' }
  | { name: 'NEW_PASSWORD' }
  | { name: 'SIGN'; requestId: string }
  | { name: 'E1' }
  | { name: 'E2'; requestId: string }
  | { name: 'E3'; requestId: string }
  | { name: 'E4'; requestId: string };

export type Mode = 'client' | 'expert';

/** Écrans racine des onglets du bas (la barre d'onglets n'apparaît que sur eux). */
export const isTabRoot = (r: Route) =>
  r.name === 'C1' || (r.name === 'C11' && !r.requestId) || r.name === 'CP' || r.name === 'E0' || r.name === 'E1' || r.name === 'EP';

type Draft = Partial<Omit<Request, 'slot'>> & {
  category?: CategoryId;
  slot?: { kind: 'now' } | { kind: 'later'; label: string; at: string };
};

type Store = {
  /** Chargement initial de la session. */
  booting: boolean;
  session: Session | null;
  /** Id de l'utilisateur connecté. */
  me?: string;
  role?: api.Role;
  mode: Mode;
  route: Route;
  canGoBack: boolean;
  push: (r: Route) => void;
  back: () => void;
  reset: (r: Route) => void;
  requests: Request[];
  /** Tous les intervenants publics (catégories ouvertes, intervenant de chaque demande). */
  providers: ExpertProfile[];
  /** Intervenant : masquer une demande libre qu'il ne prend pas (gardé sur le téléphone). */
  skipRequest: (id: string) => void;
  loading: boolean;
  /** Recharge demandes et profils depuis Supabase. */
  refresh: () => Promise<void>;
  draft: Draft;
  setDraft: (p: Draft) => void;
  clearDraft: () => void;
  /** Crée la demande en base (photos + paiement simulé) et la rend active. */
  /** Crée la demande puis l'empreinte (Apple / Google Pay ou carte). Lève PaymentCancelled si le client ferme la feuille. */
  submitDraft: (method?: 'wallet' | 'card') => Promise<string>;
  activeId?: string;
  setActiveId: (id?: string) => void;
  expertAvailable: boolean;
  setExpertAvailable: (v: boolean) => Promise<void>;
  /** Profil de l'expert (MVP : un seul expert). */
  expert: ExpertProfile;
  setExpert: (p: ExpertProfile) => Promise<void>;
  /** Vérification Pro du compte connecté (badge, attestation, administrateur). */
  pro: ProStatus;
  client: ClientProfile;
  setClient: (p: ClientProfile) => Promise<void>;
  signOut: () => Promise<void>;
  /** Vrai si le compte n'a pas accepté la version en vigueur des CGU / de la politique. */
  needsTerms: boolean;
  acceptTerms: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  /** PROTOTYPE : connexion simulée Apple / Google / e-mail (compte client fictif). */
  /** Vraie connexion Apple / Google (src/lib/socialAuth.ts). Lève AuthCancelled si l'utilisateur annule. */
  socialSignIn: (provider: 'apple' | 'google') => Promise<void>;
  /**
   * Annotations et captures de la visio, par demande. PROTOTYPE : partagées seulement sur ce téléphone
   * (en mémoire). TODO : diffuser les annotations via le canal de données LiveKit et envoyer les captures
   * dans le stockage Supabase quand le vrai SDK sera branché.
   */
  callShared: (requestId?: string) => CallShared;
  addAnnotation: (requestId: string, a: Annotation) => void;
  clearAnnotations: (requestId: string) => void;
  addCapture: (requestId: string, c: Capture) => void;
};

const Ctx = createContext<Store | null>(null);
const SKIP_KEY = 'depaneo.skippedRequests';

/** Intervenant mis en avant à l'accueil : le premier pro vérifié (Alex), sinon le premier inscrit. */
const featured = (provs: ExpertProfile[]) => provs.find((p) => p.kind !== 'particulier' && p.verified !== false) ?? provs[0];

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<api.Role | undefined>();
  const [stack, setStack] = useState<Route[]>([{ name: 'C1' }]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraftState] = useState<Draft>({});
  const [activeId, setActiveId] = useState<string | undefined>();
  const [expert, setExpertState] = useState<ExpertProfile>({ ...EXPERT, name: '…', company: '', bio: '' });
  const [providers, setProviders] = useState<ExpertProfile[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  useEffect(() => {
    AsyncStorage.getItem(SKIP_KEY)
      .then((v) => v && setSkipped(JSON.parse(v)))
      .catch(() => undefined);
  }, []);
  const skipRequest = useCallback((id: string) => {
    setSkipped((l) => {
      const next = [...l.filter((x) => x !== id), id].slice(-200);
      AsyncStorage.setItem(SKIP_KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);
  const [client, setClientState] = useState<ClientProfile>(CLIENT);
  const [pro, setPro] = useState<ProStatus>({ isAdmin: false, verified: false });
  const [termsVersion, setTermsVersion] = useState<string | null | undefined>();
  // Connexion Apple / Google en cours : les conditions sont acceptées par le geste (« En continuant… ») ;
  // évite d'afficher l'écran d'acceptation le temps que la base enregistre la version.
  const pendingTerms = useRef(false);
  const termsOf = (v: string | null | undefined) => (pendingTerms.current ? LEGAL_VERSION : v);
  const [calls, setCalls] = useState<Record<string, CallShared>>({});
  const me = session?.user.id;
  const mode: Mode = role === 'expert' ? 'expert' : 'client';

  /* ---------- Session ---------- */
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setBooting(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  /* ---------- Chargement ---------- */
  const meRef = useRef(me);
  meRef.current = me;

  const refresh = useCallback(async () => {
    const uid = meRef.current;
    if (!uid) return;
    setLoading(true);
    try {
      const [profile, list, provs] = await Promise.all([api.fetchMyProfile(uid), api.fetchRequests(uid), api.fetchProviders()]);
      setProviders(provs);
      if (profile) {
        setRole(profile.role);
        setTermsVersion(termsOf('terms_version' in profile ? profile.terms_version : undefined));
        setClientState(api.toClientProfile(profile));
        setPro(api.toProStatus(profile));
      }
      if (profile?.role === 'expert') {
        // Intervenant connecté : son propre profil (et sa note publique).
        const mine = provs.find((p) => p.id === uid);
        setExpertState({ ...api.toExpertProfile(profile), rating: mine?.rating, reviews: mine?.reviews ?? 0 });
      } else {
        const exp = featured(provs) ?? (await api.fetchExpert().catch(() => null));
        if (exp) setExpertState(exp);
      }
      // Intervenant : ses demandes + les demandes libres de ses compétences. (L'administrateur reçoit
      // tout de la base, pour le suivi ; son tableau de bord garde la même règle que les autres.)
      const cats = profile?.role === 'expert' ? profile.categories ?? [] : [];
      setRequests(
        profile?.role === 'expert'
          ? list.filter((r) => r.mine || r.expertId === uid || (!r.expertId && cats.includes(r.category)))
          : list,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Notifications push : l'intervenant est invité à les autoriser (c'est ainsi qu'il reçoit les demandes) ;
  // le client, s'il les a déjà autorisées (salle d'attente), enregistre aussi son téléphone.
  useEffect(() => {
    if (!me || !role) return;
    let alive = true;
    (async () => {
      if (role === 'expert') await ensureNotificationPermission();
      const token = alive ? await getPushToken() : null;
      if (token && alive) await api.registerPushToken(token, Platform.OS).catch(() => undefined);
    })();
    return () => {
      alive = false;
    };
  }, [me, role]);

  // À la connexion : charger puis ouvrir l'écran d'accueil du rôle.
  useEffect(() => {
    if (!me) {
      // Visiteur (sans compte) : mode client, profil public de l'artisan seulement.
      setRole(undefined);
      setTermsVersion(undefined);
      setRequests([]);
      setClientState(CLIENT);
      setPro({ isAdmin: false, verified: false });
      api
        .fetchProviders()
        .then(async (provs) => {
          setProviders(provs);
          const exp = featured(provs) ?? (await api.fetchExpert());
          if (exp) setExpertState(exp);
        })
        .catch(() => undefined);
      return;
    }
    let cancelled = false;
    (async () => {
      const profile = await api.fetchMyProfile(me).catch(() => null);
      if (cancelled) return;
      setRole(profile?.role ?? 'client');
      // Colonne absente (migration RGPD pas encore exécutée) : on ne bloque pas l'utilisateur.
      setTermsVersion(termsOf(profile && 'terms_version' in profile ? profile.terms_version : undefined));
      // L'expert arrive sur son tableau de bord. Le client, lui, garde son parcours en cours
      // (la connexion peut avoir lieu au moment du paiement, la saisie doit être conservée).
      if (profile?.role === 'expert') setStack([{ name: 'E0' }]);
      await refresh().catch(() => undefined);
    })();
    return () => {
      cancelled = true;
    };
  }, [me, refresh]);

  // Temps réel : toute modification d'une demande visible déclenche un rechargement (léger, regroupé).
  useEffect(() => {
    if (!me) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => refresh().catch(() => undefined), 300);
    };
    // Le jeton doit être connu du temps réel AVANT l'abonnement, sinon la RLS masque les événements.
    if (session?.access_token) supabase.realtime.setAuth(session.access_token);
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    const connect = () => {
      if (closed) return;
      const old = channel;
      channel = undefined;
      if (old) supabase.removeChannel(old);
      const mine = supabase
        .channel(`requests-${me}-${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'requests' }, later)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, later)
        .subscribe((status) => {
          // Connexion perdue : on se réabonne et on recharge (les événements manqués sont rattrapés).
          // (on ignore les canaux déjà remplacés, sinon leur fermeture relancerait une boucle)
          if (channel !== mine || closed) return;
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            if (retry) clearTimeout(retry);
            retry = setTimeout(() => {
              later();
              connect();
            }, 3000);
          }
        });
      channel = mine;
    };
    connect();
    // Retour au premier plan : rechargement immédiat.
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') later();
    });
    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      if (retry) clearTimeout(retry);
      app.remove();
      if (channel) supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, refresh]);

  // Rappel local un mois avant la fin de l'attestation RC Pro (et le jour J).
  useEffect(() => {
    if (role === 'expert' && pro.expiresOn) scheduleRcProReminder(pro.expiresOn);
  }, [role, pro.expiresOn]);

  /* ---------- Navigation ---------- */
  const push = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const reset = useCallback((r: Route) => setStack([r]), []);

  /* ---------- Brouillon de demande ---------- */
  const setDraft = useCallback((p: Draft) => setDraftState((d) => ({ ...d, ...p })), []);
  const clearDraft = useCallback(() => setDraftState({}), []);

  // Demande créée mais pas encore payée (feuille de paiement fermée, carte refusée) : réutilisée au nouvel essai.
  const unpaid = useRef<{ draft: Draft; id: string } | null>(null);
  const submitDraft = useCallback(async (method: 'wallet' | 'card' = 'wallet') => {
    if (!me) throw new Error('Non connecté');
    const id = unpaid.current?.draft === draft ? unpaid.current.id : await api.createRequest(
      me,
      {
        category: draft.category ?? 'elec',
        symptomId: draft.symptomId ?? 'autre',
        symptomLabel: draft.symptomLabel ?? 'Autre',
        details: draft.details ?? [],
        description: draft.description ?? '',
        housing: draft.housing,
        photos: draft.photos ?? [],
        slot: draft.slot?.kind === 'later' ? { kind: 'later', at: draft.slot.at } : { kind: 'now' },
      },
      client,
    );
    unpaid.current = { draft, id };
    await api.payRequest(id, method);
    unpaid.current = null;
    setActiveId(id);
    await refresh();
    return id;
  }, [me, draft, client, refresh]);

  /* ---------- Profils ---------- */
  const setClient = useCallback(
    async (p: ClientProfile) => {
      if (!me) return;
      await api.updateMyProfile(me, api.clientPatch(p));
      setClientState(p);
    },
    [me],
  );

  const setExpert = useCallback(
    async (p: ExpertProfile) => {
      if (!me || role !== 'expert') return;
      let photoUri = p.photoUri;
      // Nouvelle photo choisie dans la galerie : on l'envoie dans le bucket public « avatars ».
      if (photoUri && !photoUri.startsWith('http')) photoUri = await api.uploadAvatar(me, photoUri);
      const next = { ...p, photoUri };
      await api.updateMyProfile(me, api.expertPatch(next));
      setExpertState((e) => ({ ...e, ...next }));
    },
    [me, role],
  );

  const setExpertAvailable = useCallback(
    async (v: boolean) => {
      if (!me || role !== 'expert') return;
      setExpertState((e) => ({ ...e, available: v }));
      await api.updateMyProfile(me, { available: v });
    },
    [me, role],
  );

  const signOut = useCallback(async () => {
    // Ce téléphone ne doit plus recevoir les notifications de ce compte.
    const token = await storedPushToken();
    if (token) await api.unregisterPushToken(token).catch(() => undefined);
    await supabase.auth.signOut();
    setStack([{ name: 'C1' }]);
    setDraftState({});
    setActiveId(undefined);
  }, []);

  const acceptTerms = useCallback(async () => {
    await api.acceptTerms(LEGAL_VERSION);
    setTermsVersion(LEGAL_VERSION);
  }, []);

  const deleteAccount = useCallback(async () => {
    if (!me) return;
    await api.deleteMyAccount(me);
    setStack([{ name: 'C1' }]);
    setDraftState({});
    setActiveId(undefined);
  }, [me]);

  const socialSignIn = useCallback(
    async (provider: 'apple' | 'google') => {
      pendingTerms.current = true;
      try {
        const name = provider === 'apple' ? await signInWithApple() : (await signInWithGoogle(), '');
        await api.afterSocialSignIn(name, LEGAL_VERSION);
        setTermsVersion(LEGAL_VERSION);
        await refresh().catch(() => undefined);
      } finally {
        pendingTerms.current = false;
      }
    },
    [refresh],
  );

  const callShared = useCallback((id?: string) => (id && calls[id]) || EMPTY_CALL, [calls]);
  const patchCall = useCallback(
    (id: string, f: (c: CallShared) => CallShared) => setCalls((all) => ({ ...all, [id]: f(all[id] ?? EMPTY_CALL) })),
    [],
  );
  const addAnnotation = useCallback((id: string, a: Annotation) => patchCall(id, (c) => ({ ...c, annotations: [...c.annotations, a] })), [patchCall]);
  const clearAnnotations = useCallback((id: string) => patchCall(id, (c) => ({ ...c, annotations: [] })), [patchCall]);
  const addCapture = useCallback((id: string, cap: Capture) => patchCall(id, (c) => ({ ...c, captures: [...c.captures, cap] })), [patchCall]);

  const needsTerms = !!me && termsVersion !== undefined && termsVersion !== LEGAL_VERSION;

  // Demandes libres « passées » par l'intervenant : masquées de ses listes.
  const shown = useMemo(
    () => (skipped.length ? requests.filter((r) => !(skipped.includes(r.id) && !r.expertId && !r.mine)) : requests),
    [requests, skipped],
  );

  const value = useMemo<Store>(
    () => ({
      booting,
      session,
      me,
      role,
      mode,
      route: stack[stack.length - 1],
      canGoBack: stack.length > 1,
      push,
      back,
      reset,
      requests: shown,
      providers,
      skipRequest,
      loading,
      refresh,
      draft,
      setDraft,
      clearDraft,
      submitDraft,
      activeId,
      setActiveId,
      expertAvailable: expert.available ?? false,
      setExpertAvailable,
      expert,
      setExpert,
      pro,
      client,
      setClient,
      signOut,
      needsTerms,
      acceptTerms,
      deleteAccount,
      socialSignIn,
      callShared,
      addAnnotation,
      clearAnnotations,
      addCapture,
    }),
    [booting, session, me, role, mode, stack, push, back, reset, shown, providers, skipRequest, loading, refresh, draft, setDraft, clearDraft, submitDraft, activeId, setExpertAvailable, expert, setExpert, pro, client, setClient, signOut, needsTerms, acceptTerms, deleteAccount, socialSignIn, callShared, addAnnotation, clearAnnotations, addCapture],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside provider');
  return s;
}

export const useRequest = (id?: string) => {
  const { requests } = useStore();
  return requests.find((r) => r.id === id);
};

/** Profil expert courant : le sien pour un intervenant connecté, sinon l'intervenant mis en avant. */
export const useExpert = () => useStore().expert;

/** Intervenant d'une demande vu par le client (« Votre intervenant » tant que personne ne l'a prise). */
export const WAITING_PROVIDER: ExpertProfile = {
  name: 'Votre intervenant',
  company: '',
  title: '',
  bio: 'Les intervenants disponibles sont prévenus. Le premier qui accepte vous rejoint en visio.',
  categories: [],
  zone: '',
  price: 25,
};
export function useRequestExpert(r?: Request): ExpertProfile {
  const { providers, expert, role } = useStore();
  if (role === 'expert') return expert;
  if (!r?.expertId) return { ...WAITING_PROVIDER, price: priceRange(providers.length ? providers : [expert], r?.category).max };
  const p = providers.find((x) => x.id === r.expertId) ?? expert;
  // Tarif figé quand l'intervenant a pris la demande (script SQL 13), sinon son tarif actuel.
  return r.price ? { ...p, price: r.price } : p;
}

/** Fourchette des tarifs des intervenants du domaine (accueil, bandeau, paiement). */
export function usePriceRange(category?: CategoryId) {
  const { providers, expert } = useStore();
  return priceRange(providers.length ? providers : [expert], category);
}

/** Exécute une action réseau avec gestion d'erreur uniforme (alerte). Renvoie false en cas d'échec. */
export async function attempt(fn: () => Promise<unknown>, onError: (msg: string) => void): Promise<boolean> {
  try {
    await fn();
    return true;
  } catch (e) {
    onError(api.errorMessage(e));
    return false;
  }
}
