// Edge Function Supabase « apple-revoke » : révoque l'accès « Se connecter avec Apple » quand un client
// supprime son compte (exigence App Store, règle 5.1.1(v)).
// L'app redemande une confirmation Apple juste avant la suppression et envoie le code d'autorisation obtenu.
// La fonction échange ce code contre un jeton chez Apple puis révoque ce jeton.
// Secrets à définir (Dashboard > Edge Functions > Secrets) :
//   APPLE_TEAM_ID      identifiant d'équipe Apple (10 caractères)
//   APPLE_KEY_ID       identifiant de la clé « Sign in with Apple » (10 caractères)
//   APPLE_PRIVATE_KEY  contenu complet du fichier AuthKey_XXXXXXXXXX.p8 (lignes BEGIN / END comprises)
//   APPLE_CLIENT_ID    com.bornesandco.depaneo
// « Verify JWT » : laisser activé (appel avec la session de l'utilisateur).
import { createClient } from 'npm:@supabase/supabase-js@2';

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

const b64url = (data: Uint8Array | string) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** « client_secret » exigé par Apple : JWT ES256 signé avec la clé .p8 (valable 5 minutes). */
async function appleClientSecret(teamId: string, keyId: string, clientId: string, pem: string): Promise<string> {
  const body = pem.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '').replace(/\\n/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'ES256', kid: keyId }));
  const claims = b64url(JSON.stringify({ iss: teamId, iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: clientId }));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(`${head}.${claims}`)));
  return `${head}.${claims}.${b64url(sig)}`;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Méthode non autorisée' });

  const TEAM = Deno.env.get('APPLE_TEAM_ID');
  const KEY_ID = Deno.env.get('APPLE_KEY_ID');
  const PEM = Deno.env.get('APPLE_PRIVATE_KEY');
  const CLIENT_ID = Deno.env.get('APPLE_CLIENT_ID') ?? 'com.bornesandco.depaneo';
  if (!TEAM || !KEY_ID || !PEM) return json(500, { error: 'Révocation Apple non configurée : secrets APPLE_* manquants.' });

  const authorization = req.headers.get('Authorization');
  if (!authorization) return json(401, { error: 'Non connecté' });

  let code: string | undefined;
  try {
    ({ authorizationCode: code } = await req.json());
  } catch {
    // corps invalide
  }
  if (!code) return json(400, { error: 'authorizationCode manquant' });

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, supabaseKey('SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEYS'), {
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(authorization.replace(/^Bearer\s+/i, ''));
  if (userError || !userData.user) return json(401, { error: 'Session invalide, reconnectez-vous.' });

  try {
    const secret = await appleClientSecret(TEAM, KEY_ID, CLIENT_ID, PEM);
    // 1. Code d'autorisation → jetons Apple.
    const tokenRes = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: secret, code, grant_type: 'authorization_code' }),
    });
    const tokens = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok) return json(502, { error: `Apple a refusé le code (${tokens.error ?? tokenRes.status}).` });
    const token: string | undefined = tokens.refresh_token ?? tokens.access_token;
    const hint = tokens.refresh_token ? 'refresh_token' : 'access_token';
    if (!token) return json(502, { error: 'Apple n’a pas renvoyé de jeton.' });

    // 2. Révocation : l'app disparaît de « Réglages > Identifiant Apple > Se connecter avec Apple ».
    const revokeRes = await fetch('https://appleid.apple.com/auth/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: secret, token, token_type_hint: hint }),
    });
    if (!revokeRes.ok) return json(502, { error: `Révocation refusée par Apple (${revokeRes.status}).` });
    return json(200, { revoked: true });
  } catch (e) {
    return json(500, { error: `Révocation Apple impossible : ${(e as Error).message}` });
  }
});
