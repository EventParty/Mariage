// Edge Function Supabase « livekit-token » : délivre un jeton d'accès LiveKit pour la visio d'une demande.
// Secrets à définir (Dashboard > Edge Functions > Secrets) : LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET.
// Appel depuis l'app : supabase.functions.invoke('livekit-token', { body: { requestId } }).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { AccessToken } from 'npm:livekit-server-sdk@2';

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
  if (req.method !== 'POST') return json(405, { error: 'Méthode non autorisée' });

  const LIVEKIT_URL = Deno.env.get('LIVEKIT_URL');
  const LIVEKIT_API_KEY = Deno.env.get('LIVEKIT_API_KEY');
  const LIVEKIT_API_SECRET = Deno.env.get('LIVEKIT_API_SECRET');
  if (!LIVEKIT_URL || !LIVEKIT_API_KEY || !LIVEKIT_API_SECRET) {
    return json(500, { error: 'Visio non configurée : secrets LiveKit manquants sur le serveur.' });
  }

  const authorization = req.headers.get('Authorization');
  if (!authorization) return json(401, { error: 'Non connecté' });

  let requestId: string | undefined;
  try {
    ({ requestId } = await req.json());
  } catch {
    // corps invalide
  }
  if (!requestId) return json(400, { error: 'requestId manquant' });

  // Client Supabase « au nom de l'utilisateur » : la RLS s'applique à toutes les lectures ci-dessous.
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    supabaseKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS'),
    { global: { headers: { Authorization: authorization } } },
  );

  const { data: userData, error: userError } = await supabase.auth.getUser(authorization.replace(/^Bearer\s+/i, ''));
  if (userError || !userData.user) return json(401, { error: 'Session invalide, reconnectez-vous.' });
  const user = userData.user;

  // Visible seulement si l'utilisateur est le client de la demande ou l'expert (RLS).
  const { data: request } = await supabase
    .from('requests')
    .select('id, status, client_id, expert_id')
    .eq('id', requestId)
    .maybeSingle();
  if (!request) return json(404, { error: 'Demande introuvable' });

  const { data: profile } = await supabase.from('profiles').select('role, full_name').eq('id', user.id).single();
  const isClient = request.client_id === user.id;
  // Seul l'intervenant qui a pris la demande entre dans la salle (script SQL 8 : une demande = un intervenant).
  const isExpert = profile?.role === 'expert' && request.expert_id === user.id;
  if (!isClient && !isExpert) return json(403, { error: 'Accès refusé' });
  if (request.status !== 'en_visio') {
    return json(409, { error: 'La visio n’est pas ouverte pour cette demande (l’expert doit d’abord l’accepter).' });
  }

  const token = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: user.id,
    name: profile?.full_name || (isExpert ? 'Expert' : 'Client'),
    ttl: '30m',
  });
  token.addGrant({
    room: `request-${request.id}`,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
  });

  return json(200, { token: await token.toJwt(), url: LIVEKIT_URL });
});
