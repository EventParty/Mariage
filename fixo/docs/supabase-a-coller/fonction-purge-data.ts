// Edge Function Supabase « purge-data » : applique les durées de conservation (RGPD).
//  - photos des demandes : effacées après PHOTO_DAYS jours ;
//  - comptes CLIENTS sans connexion depuis INACTIVE_YEARS ans : supprimés (cascade sur leurs données).
// Appelée chaque nuit par une tâche planifiée (voir docs/RGPD.md). Protégée par le secret PURGE_SECRET
// (en-tête « x-purge-secret ») : à déployer avec « Verify JWT » DÉSACTIVÉ.
// Secrets : PURGE_SECRET (à créer). SUPABASE_URL et la clé secrète (SUPABASE_SECRET_KEYS ou l'ancienne SUPABASE_SERVICE_ROLE_KEY) sont fournies par Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

const PHOTO_DAYS = 90; // doit rester aligné avec RETENTION.photosDays (src/legal.ts)
const INACTIVE_YEARS = 3; // RETENTION.inactiveAccountYears

/** Clé Supabase : ancienne variable si présente, sinon la première des nouvelles clés (format JSON {nom: clé}). */
function supabaseKey(legacy: string, modern: string): string {
  const old = Deno.env.get(legacy);
  if (old) return old;
  try {
    const keys = JSON.parse(Deno.env.get(modern) ?? '{}') as Record<string, string>;
    const first = keys.default ?? Object.values(keys)[0];
    if (first) return first;
  } catch {
    // variable absente ou illisible
  }
  throw new Error(`Clé Supabase introuvable (${legacy} / ${modern})`);
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const secret = Deno.env.get('PURGE_SECRET');
  if (!secret || req.headers.get('x-purge-secret') !== secret) return json(401, { error: 'Non autorisé' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, supabaseKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'), {
    auth: { persistSession: false },
  });
  const report = { photosDeleted: 0, requestsCleaned: 0, accountsDeleted: 0, errors: [] as string[] };

  // 1. Photos de plus de PHOTO_DAYS jours.
  const photoLimit = new Date(Date.now() - PHOTO_DAYS * 86400_000).toISOString();
  const { data: old, error: e1 } = await admin
    .from('requests')
    .select('id, photos')
    .lt('created_at', photoLimit)
    .neq('photos', '{}')
    .limit(500);
  if (e1) report.errors.push(e1.message);
  for (const r of old ?? []) {
    const { error } = await admin.storage.from('request-photos').remove(r.photos);
    if (error) {
      report.errors.push(`${r.id}: ${error.message}`);
      continue;
    }
    await admin.from('requests').update({ photos: [] }).eq('id', r.id);
    report.photosDeleted += r.photos.length;
    report.requestsCleaned++;
  }

  // 1 bis. Photos prises pendant la visio (« capture-… », hors de requests.photos) : demandes créées
  // il y a 90 à 120 jours (la purge tourne chaque nuit, la fenêtre de 30 jours suffit).
  const captureFrom = new Date(Date.now() - (PHOTO_DAYS + 30) * 86400_000).toISOString();
  const { data: caps, error: e1b } = await admin
    .from('requests')
    .select('id, client_id')
    .lt('created_at', photoLimit)
    .gte('created_at', captureFrom)
    .limit(1000);
  if (e1b) report.errors.push(e1b.message);
  for (const r of caps ?? []) {
    const folder = `${r.client_id}/${r.id}`;
    const bucket = admin.storage.from('request-photos');
    const { data: files } = await bucket.list(folder, { limit: 100 });
    const paths = (files ?? []).filter((f) => f.name.startsWith('capture-')).map((f) => `${folder}/${f.name}`);
    if (!paths.length) continue;
    const { error } = await bucket.remove(paths);
    if (error) report.errors.push(`${r.id}: ${error.message}`);
    else report.photosDeleted += paths.length;
  }

  // 2. Comptes clients inactifs depuis INACTIVE_YEARS ans (jamais les experts).
  const inactiveLimit = Date.now() - INACTIVE_YEARS * 365 * 86400_000;
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      report.errors.push(error.message);
      break;
    }
    for (const u of data.users) {
      const last = new Date(u.last_sign_in_at ?? u.created_at).getTime();
      if (last > inactiveLimit) continue;
      const { data: p } = await admin.from('profiles').select('role').eq('id', u.id).maybeSingle();
      if (p?.role === 'expert') continue;
      // Photos restantes du client, puis le compte (cascade : profil, demandes, comptes rendus…).
      const bucket = admin.storage.from('request-photos');
      const { data: folders } = await bucket.list(u.id, { limit: 1000 });
      for (const f of folders ?? []) {
        const { data: files } = await bucket.list(`${u.id}/${f.name}`);
        if (files?.length) await bucket.remove(files.map((x) => `${u.id}/${f.name}/${x.name}`));
      }
      const { error: de } = await admin.auth.admin.deleteUser(u.id);
      if (de) report.errors.push(`${u.id}: ${de.message}`);
      else report.accountsDeleted++;
    }
    if (data.users.length < 200) break;
  }

  return json(200, report);
});
