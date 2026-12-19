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
