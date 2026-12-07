// Edge Function Supabase « notify » : envoie les notifications push en attente (file `push_outbox`, script SQL 9).
//  - nouvelle demande libre → intervenants disponibles de la catégorie ;
//  - visio lancée ou rappel → client.
// Réveillée par la base (pg_net, déclencheur sur `requests`) et par l'app après le paiement.
// À déployer avec « Verify JWT » DÉSACTIVÉ : elle ne fait que vider la file, ce que la base a décidé d'envoyer
// (appelée sans raison, elle ne trouve rien). Aucun secret à créer : SUPABASE_URL et la clé secrète sont fournies.
// Envoi via le service push d'Expo (aucune clé : les identifiants Apple / Google sont gérés par EAS).
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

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

type Message = { outbox_id: number; token: string; title: string; body: string; data: Record<string, unknown> };
type Ticket = { status: 'ok' | 'error'; message?: string; details?: { error?: string } };

Deno.serve(async () => {
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, supabaseKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'), {
    auth: { persistSession: false },
  });
  const report = { sent: 0, failed: 0, tokensRemoved: 0, errors: [] as string[] };

  // Au plus 5 lots de 50 événements par appel (la base réveille la fonction à chaque événement).
  for (let round = 0; round < 5; round++) {
    const { data, error } = await admin.rpc('claim_push_batch');
    if (error) {
      report.errors.push(error.message);
      break;
    }
    const messages = (data ?? []) as Message[];
    if (!messages.length) break;

    const dead: string[] = [];
    for (let i = 0; i < messages.length; i += 100) {
      const chunk = messages.slice(i, i + 100);
      try {
        const res = await fetch(EXPO_PUSH_URL, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(
            chunk.map((m) => ({
              to: m.token,
              title: m.title,
              body: m.body,
              data: m.data,
              sound: 'default',
              priority: 'high',
              channelId: 'default',
            })),
          ),
        });
        const out = (await res.json()) as { data?: Ticket[]; errors?: { message: string }[] };
        if (!res.ok || !out.data) {
          report.failed += chunk.length;
          report.errors.push(out.errors?.map((e) => e.message).join(' ; ') ?? `HTTP ${res.status}`);
          continue;
        }
        out.data.forEach((t, k) => {
          if (t.status === 'ok') report.sent++;
          else {
            report.failed++;
            if (t.details?.error === 'DeviceNotRegistered') dead.push(chunk[k].token);
            else if (t.message) report.errors.push(t.message);
          }
        });
      } catch (e) {
        report.failed += chunk.length;
        report.errors.push(String(e));
      }
    }
    // Téléphone désinstallé ou notifications révoquées : on oublie le jeton.
    if (dead.length) {
      const { error: de } = await admin.from('push_tokens').delete().in('token', dead);
      if (de) report.errors.push(de.message);
      else report.tokensRemoved += dead.length;
    }
  }

  return json(200, report);
});
