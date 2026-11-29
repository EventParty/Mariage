import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CLIENT, CategoryId, ClientProfile, EXPERT, EXPERT_AVAILABLE_DEFAULT, ExpertProfile, Request, SEED_REQUESTS } from './data';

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
  | { name: 'E1' }
  | { name: 'E2'; requestId: string }
  | { name: 'E3'; requestId: string }
  | { name: 'E4'; requestId: string };

export type Mode = 'client' | 'expert';

type Draft = Partial<Request> & { category?: CategoryId };

type Store = {
  mode: Mode;
  setMode: (m: Mode) => void;
  route: Route;
  canGoBack: boolean;
  push: (r: Route) => void;
  back: () => void;
  reset: (r: Route) => void;
  requests: Request[];
  upsert: (r: Request) => void;
  patch: (id: string, p: Partial<Request>) => void;
  draft: Draft;
  setDraft: (p: Draft) => void;
  clearDraft: () => void;
  commitDraft: () => Request;
  activeId?: string;
  expertAvailable: boolean;
  setExpertAvailable: (v: boolean) => void;
  expert: ExpertProfile;
  setExpert: (p: ExpertProfile) => void;
  client: ClientProfile;
  setClient: (p: ClientProfile) => void;
};

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<Mode>('client');
  const [stack, setStack] = useState<Route[]>([{ name: 'C1' }]);
  const [requests, setRequests] = useState<Request[]>(SEED_REQUESTS);
  const [draft, setDraftState] = useState<Draft>({});
  const [activeId, setActiveId] = useState<string | undefined>();
  const [expertAvailable, setExpertAvailable] = useState(EXPERT_AVAILABLE_DEFAULT);
  const [expert, setExpert] = useState<ExpertProfile>(EXPERT);
  const [client, setClient] = useState<ClientProfile>(CLIENT);

  const push = useCallback((r: Route) => setStack((s) => [...s, r]), []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const reset = useCallback((r: Route) => setStack([r]), []);

  const setMode = useCallback((m: Mode) => {
    setModeState(m);
    setStack([{ name: m === 'client' ? 'C1' : 'E0' }]);
  }, []);

  const upsert = useCallback(
    (r: Request) =>
      setRequests((list) => {
        const i = list.findIndex((x) => x.id === r.id);
        if (i === -1) return [r, ...list];
        const copy = [...list];
        copy[i] = r;
        return copy;
      }),
    [],
  );

  const patch = useCallback(
    (id: string, p: Partial<Request>) => setRequests((list) => list.map((x) => (x.id === id ? { ...x, ...p } : x))),
    [],
  );

  const setDraft = useCallback((p: Draft) => setDraftState((d) => ({ ...d, ...p })), []);
  const clearDraft = useCallback(() => setDraftState({}), []);

  const commitDraft = useCallback(() => {
    const r: Request = {
      id: `r-${Math.floor(Date.now() / 1000) % 100000}`,
      clientName: client.name.trim() || 'Vous',
      mine: true,
      contact: { email: client.email.trim(), phone: client.phone.trim(), address: client.address.trim() },
      category: draft.category ?? 'elec',
      symptomId: draft.symptomId ?? 'autre',
      symptomLabel: draft.symptomLabel ?? 'Autre',
      description: draft.description ?? '',
      housing: draft.housing ?? 'Non précisé',
      photos: draft.photos ?? [],
      details: draft.details ?? [],
      slot: draft.slot ?? { kind: 'now' },
      status: 'payée',
      createdAt: Date.now(),
    };
    setRequests((list) => [r, ...list]);
    setActiveId(r.id);
    return r;
  }, [draft, client]);

  const value = useMemo<Store>(
    () => ({
      mode,
      setMode,
      route: stack[stack.length - 1],
      canGoBack: stack.length > 1,
      push,
      back,
      reset,
      requests,
      upsert,
      patch,
      draft,
      setDraft,
      clearDraft,
      commitDraft,
      activeId,
      expertAvailable,
      setExpertAvailable,
      expert,
      setExpert,
      client,
      setClient,
    }),
    [mode, setMode, stack, push, back, reset, requests, upsert, patch, draft, setDraft, clearDraft, commitDraft, activeId, expertAvailable, expert, client],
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

/** Profil expert courant (modifiable dans « Mon profil »). */
export const useExpert = () => useStore().expert;
