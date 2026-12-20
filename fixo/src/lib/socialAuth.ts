// Vraie connexion « Continuer avec Apple » (iOS, natif) et « Continuer avec Google » (navigateur sécurisé).
// Apple : jeton d'identité natif → supabase.auth.signInWithIdToken (fournisseur Apple activé dans Supabase,
//         « Client IDs » = com.bornesandco.depaneo). Nom transmis par Apple seulement à la 1re connexion.
// Google : OAuth Supabase (flux PKCE) dans une fenêtre sécurisée, retour vers depaneo://auth-callback
//          (à ajouter dans Supabase > Authentication > URL Configuration > Redirect URLs).
// Modules natifs (expo-apple-authentication, expo-crypto, expo-web-browser) : présents à partir de la
// version 1.1.0 de l'app de test. Chargés à la demande pour ne pas planter ailleurs (web, Expo Go).
import { Platform } from 'react-native';
import { ensureCryptoGlobals, supabase } from './supabase';

/** Annulé par l'utilisateur : pas de message d'erreur à afficher. */
export class AuthCancelled extends Error {
  constructor() {
    super('Connexion annulée');
  }
}

export async function appleAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  try {
    const Apple = await import('expo-apple-authentication');
    return await Apple.isAvailableAsync();
  } catch {
    return false;
  }
}

/** Connexion Apple. Renvoie le nom transmis par Apple (1re connexion seulement), sinon ''. */
export async function signInWithApple(): Promise<string> {
  const Apple = await import('expo-apple-authentication');
  const Crypto = await import('expo-crypto');
  const rawNonce = Crypto.randomUUID() + Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let cred: Awaited<ReturnType<typeof Apple.signInAsync>>;
  try {
    cred = await Apple.signInAsync({
      requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
  } catch (e: any) {
    if (e?.code === 'ERR_REQUEST_CANCELED') throw new AuthCancelled();
    throw e;
  }
  if (!cred.identityToken) throw new Error('Apple n’a pas renvoyé d’identifiant. Réessayez.');
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken, nonce: rawNonce });
  if (error) throw error;
  const name = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(' ').trim();
  return name;
}

/**
 * Mot de passe oublié : e-mail Supabase avec un lien qui rouvre l'app (depaneo://reset-password?code=…).
 * Flux PKCE : le lien doit être ouvert sur le téléphone qui a fait la demande (le vérificateur y est stocké).
 */
export async function requestPasswordReset(email: string): Promise<void> {
  ensureCryptoGlobals();
  const Linking = await import('expo-linking');
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: Linking.createURL('reset-password') });
  if (error) throw error;
}

/** Paramètres d'un lien de retour (après « ? » et « # »). */
export function linkParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of url.split(/[?#]/).slice(1)) {
    for (const kv of part.split('&')) {
      const [k, v = ''] = kv.split('=');
      if (k) out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    }
  }
  return out;
}

/** Le compte connecté a-t-il été créé / lié avec « Se connecter avec Apple » ? */
export async function usesAppleSignIn(): Promise<boolean> {
  const { data } = await supabase.auth.getUser();
  const u = data.user;
  if (!u) return false;
  const providers = (u.app_metadata?.providers as string[] | undefined) ?? [u.app_metadata?.provider];
  return providers.includes('apple') || !!u.identities?.some((i) => i.provider === 'apple');
}

/**
 * Suppression de compte (exigence App Store) : nouvelle confirmation Apple pour obtenir un code
 * d'autorisation, que l'Edge Function « apple-revoke » échange puis révoque chez Apple.
 * Lève AuthCancelled si l'utilisateur annule. Renvoie false si la révocation n'a pas pu se faire côté serveur.
 */
export async function revokeAppleSignIn(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false;
  const Apple = await import('expo-apple-authentication');
  let code: string | null = null;
  try {
    const cred = await Apple.signInAsync({ requestedScopes: [] });
    code = cred.authorizationCode;
  } catch (e: any) {
    if (e?.code === 'ERR_REQUEST_CANCELED') throw new AuthCancelled();
    throw e;
  }
  if (!code) return false;
  const { error } = await supabase.functions.invoke('apple-revoke', { body: { authorizationCode: code } });
  if (error) {
    console.warn('Révocation Apple impossible', error.message);
    return false;
  }
  return true;
}

/** Connexion Google (fenêtre sécurisée du système, puis retour dans l'app). */
export async function signInWithGoogle(): Promise<void> {
  ensureCryptoGlobals();
  const WebBrowser = await import('expo-web-browser');
  const Linking = await import('expo-linking');
  const redirectTo = Linking.createURL('auth-callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
  if (!data?.url) throw new Error('Connexion Google indisponible.');
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (res.type !== 'success') throw new AuthCancelled();
  const url = new URL(res.url);
  const params = new URLSearchParams(url.search || url.hash.replace(/^#/, ''));
  const err = params.get('error_description') ?? params.get('error');
  if (err) throw new Error(err);
  const code = params.get('code');
  if (!code) throw new Error('Connexion Google interrompue. Réessayez.');
  const { error: e2 } = await supabase.auth.exchangeCodeForSession(code);
  if (e2) throw e2;
}
