// Captures d'une demande : celles de la visio en cours (mémoire) + celles enregistrées dans le stockage
// (vraie visio : photos prises par le client à la demande de l'artisan). Doublons fusionnés par chemin.
import { useEffect, useMemo, useState } from 'react';
import { Capture, Request } from '../data';
import { fetchCaptures } from '../lib/api';
import { useStore } from '../store';

export function useCaptures(r?: Request): Capture[] {
  const { callShared } = useStore();
  const local = callShared(r?.id).captures;
  const [remote, setRemote] = useState<Capture[]>([]);
  const clientId = r?.clientId;
  const id = r?.id;
  useEffect(() => {
    let alive = true;
    if (clientId && id) fetchCaptures(clientId, id).then((l) => alive && setRemote(l)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [clientId, id, local.length]);
  return useMemo(() => {
    const byPath = new Map(remote.map((c) => [c.path, c]));
    const merged = [...remote, ...local.filter((c) => !c.path || !byPath.has(c.path))];
    return merged.sort((a, b) => a.at - b.at);
  }, [local, remote]);
}
