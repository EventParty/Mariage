// Adresse en trois champs (rue, code postal, ville), stockée dans une seule colonne au format
// « 27 rue de la Rigaudière, 44640 Saint-Jean-de-Boiseau » (lisible par l'expert et par cityOf()).

export type AddressParts = { street: string; postalCode: string; city: string };

/** Découpe une adresse libre ; tolère l'absence de virgule (« 27 rue … 44640 Saint-Jean… »). */
export function splitAddress(full: string | undefined | null): AddressParts {
  const s = (full ?? '').trim();
  if (!s) return { street: '', postalCode: '', city: '' };
  const m = s.match(/^(.*?)[,\s]+(\d{5})\s+(.+)$/s);
  if (m) return { street: m[1].replace(/[,\s]+$/, '').trim(), postalCode: m[2], city: m[3].trim() };
  const cpOnly = s.match(/^(\d{5})\s+(.+)$/);
  if (cpOnly) return { street: '', postalCode: cpOnly[1], city: cpOnly[2].trim() };
  return { street: s, postalCode: '', city: '' };
}

/** Recompose « rue, CP ville » (parties vides ignorées). */
export function joinAddress({ street, postalCode, city }: AddressParts): string {
  const tail = [postalCode.trim(), city.trim()].filter(Boolean).join(' ');
  return [street.trim(), tail].filter(Boolean).join(', ');
}

export const isPostalCode = (cp: string) => /^\d{5}$/.test(cp.trim());

/**
 * Communes d'un code postal via l'API publique geo.api.gouv.fr (sans clé, données publiques).
 * Renvoie [] en cas d'erreur réseau : la ville reste saisissable à la main.
 */
export async function citiesForPostalCode(cp: string): Promise<string[]> {
  if (!isPostalCode(cp)) return [];
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(`https://geo.api.gouv.fr/communes?codePostal=${cp}&fields=nom&format=json`, { signal: ctrl.signal });
    if (!res.ok) return [];
    const data = (await res.json()) as { nom: string }[];
    return [...new Set(data.map((c) => c.nom))].sort((a, b) => a.localeCompare(b, 'fr'));
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}
