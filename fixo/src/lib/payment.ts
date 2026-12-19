// Paiement réel des visios avec Stripe (empreinte, débitée après la visio par le serveur).
// Fonction Edge « stripe » (supabase/functions/stripe) + script SQL 13. Mise en place : docs/PAIEMENT.md.
// Le module natif @stripe/stripe-react-native existe à partir de la version 1.2.0 de l'app de test,
// pas dans Expo Go : là, seul l'administrateur peut encore simuler un paiement (RPC simulate_payment).
import { Platform } from 'react-native';
import { isExpoGo } from '../video/env';
import { supabase } from './supabase';

export const MERCHANT_ID = 'merchant.com.bornesandco.depanlive';

/** Paiement abandonné par le client (feuille fermée) : pas de message d'erreur. */
export class PaymentCancelled extends Error {
  constructor() {
    super('Paiement annulé');
  }
}

/** Vrai paiement possible sur cet appareil (app native hors Expo Go). */
export const canUseStripe = !isExpoGo && Platform.OS !== 'web';

type Created =
  | { alreadyAuthorized: true }
  | { alreadyAuthorized?: false; clientSecret: string; paymentIntentId: string; publishableKey: string; amount: number; merchantName: string };

async function callStripe<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('stripe', { body });
  if (error) {
    let msg = error.message;
    try {
      const b = await (error as any).context?.json?.();
      if (b?.error) msg = b.error;
    } catch {
      // corps illisible
    }
    if (/Failed to send a request|not found|404/i.test(msg)) msg = 'Le paiement n’est pas encore installé sur le serveur (fonction « stripe »).';
    throw new Error(msg);
  }
  return data as T;
}

let initializedKey: string | null = null;
// Chargé à la demande : le module natif n'existe pas dans Expo Go.
const sdk = () => require('@stripe/stripe-react-native') as typeof import('@stripe/stripe-react-native');

async function init(publishableKey: string) {
  if (initializedKey === publishableKey) return;
  await sdk().initStripe({ publishableKey, merchantIdentifier: MERCHANT_ID, urlScheme: 'depaneo' });
  initializedKey = publishableKey;
}

/** Apple Pay / Google Pay prêt sur ce téléphone (carte enregistrée dans le portefeuille). */
export async function walletAvailable(): Promise<boolean> {
  if (!canUseStripe) return false;
  try {
    return await sdk().isPlatformPaySupported({ googlePay: { testEnv: true } });
  } catch {
    return false;
  }
}

const euros = (cents: number) => (cents / 100).toFixed(2);

/**
 * Empreinte de la visio pour une demande déjà créée (brouillon). `wallet` : Apple Pay / Google Pay ;
 * sinon feuille de paiement Stripe (carte, Apple Pay proposé aussi). Lève PaymentCancelled si le client ferme.
 */
export async function authorizeVisio(requestId: string, method: 'wallet' | 'card'): Promise<void> {
  const c = await callStripe<Created>({ action: 'create', requestId });
  if (c.alreadyAuthorized) return;
  await init(c.publishableKey);
  const S = sdk();
  const testEnv = c.publishableKey.startsWith('pk_test');

  if (method === 'wallet') {
    const { error } = await S.confirmPlatformPayPayment(c.clientSecret, {
      applePay: {
        cartItems: [{ label: c.merchantName, amount: euros(c.amount), paymentType: S.PlatformPay.PaymentType.Immediate }],
        merchantCountryCode: 'FR',
        currencyCode: 'EUR',
      },
      googlePay: { testEnv, merchantName: c.merchantName, merchantCountryCode: 'FR', currencyCode: 'EUR' },
    });
    if (error) {
      if (error.code === 'Canceled') throw new PaymentCancelled();
      throw new Error(error.localizedMessage || error.message);
    }
  } else {
    const init = await S.initPaymentSheet({
      paymentIntentClientSecret: c.clientSecret,
      merchantDisplayName: c.merchantName,
      returnURL: 'depaneo://stripe-redirect',
      applePay: { merchantCountryCode: 'FR' },
      googlePay: { merchantCountryCode: 'FR', currencyCode: 'EUR', testEnv },
      primaryButtonLabel: `Valider l’empreinte de ${euros(c.amount).replace('.', ',')} €`,
    });
    if (init.error) throw new Error(init.error.localizedMessage || init.error.message);
    const { error } = await S.presentPaymentSheet();
    if (error) {
      if (error.code === 'Canceled') throw new PaymentCancelled();
      throw new Error(error.localizedMessage || error.message);
    }
  }

  // Vérification côté serveur (le webhook Stripe fait la même chose si l'app est fermée entre-temps).
  const r = await callStripe<{ status: string }>({ action: 'confirm', requestId, paymentIntentId: c.paymentIntentId });
  if (r.status !== 'authorized') throw new Error('Paiement non validé par la banque. Réessayez ou utilisez une autre carte.');
}
