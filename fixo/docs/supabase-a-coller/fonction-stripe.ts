// Edge Function Supabase « stripe » : paiement des visios (empreinte, débit après la visio, remboursement).
// Script SQL 13 requis. À déployer avec « Verify JWT » DÉSACTIVÉ : Stripe (webhook) et la base (pg_net)
// l'appellent sans session ; les actions de l'app vérifient elles-mêmes la session de l'utilisateur.
//
// Actions (corps JSON { action, ... }) :
//  - create  (app, connecté)  : crée l'empreinte de la demande (PaymentIntent en capture manuelle) ;
//                               montant = tarif le plus haut des intervenants du domaine, calculé ici,
//                               jamais par l'app. Le débit sera le tarif de celui qui prend la demande.
//  - confirm (app, connecté)  : après la feuille de paiement, vérifie chez Stripe que l'empreinte est
//                               acceptée et passe la demande en attente.
//  - sync    (base / cron)    : exécute chez Stripe ce que la base a décidé (claim_payment_actions) :
//                               libérer, débiter ou rembourser. Sans secret : ne fait rien d'autre.
//  - webhook Stripe (en-tête Stripe-Signature) : empreinte acceptée, annulée, remboursée.
//
// Secrets (Edge Functions > Secrets) : STRIPE_SECRET_KEY (sk_test_… puis sk_live_…),
// STRIPE_PUBLISHABLE_KEY (pk_test_… / pk_live_…), STRIPE_WEBHOOK_SECRET (whsec_…).
// Factures (script SQL 14) : SMTP_PASSWORD (mot de passe de la boîte support@depanlive.fr) ; facultatifs :
// SMTP_HOST (smtp.hostinger.com), SMTP_PORT (465), SMTP_USER (support@depanlive.fr), INVOICE_BCC (copie, = SMTP_USER).
import { createClient, SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { Buffer } from 'node:buffer';
import { buildInvoicePdf, invoiceEmail, type Invoice } from './invoice.ts';

const MERCHANT_NAME = 'Dépanlive';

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

/* ---------- Stripe (API REST, sans dépendance) ---------- */

type Params = Record<string, string | number | boolean | undefined | Params | string[]>;

/** Encodage « formulaire » de Stripe : metadata[request_id]=…, payment_method_types[0]=card. */
function formEncode(params: Params, prefix = ''): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => out.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(x)}`));
    else if (typeof v === 'object') out.push(...formEncode(v, key));
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

class StripeError extends Error {
  constructor(message: string, public code?: string, public status?: number) {
    super(message);
  }
}

// deno-lint-ignore no-explicit-any
async function stripe(method: 'GET' | 'POST', path: string, params: Params = {}, idempotencyKey?: string): Promise<any> {
  const key = Deno.env.get('STRIPE_SECRET_KEY');
  if (!key) throw new StripeError('Paiement non configuré : secret STRIPE_SECRET_KEY manquant.');
  const body = formEncode(params).join('&');
  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, 'Stripe-Version': '2024-06-20' };
  if (method === 'POST') headers['Content-Type'] = 'application/x-www-form-urlencoded';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const url = `https://api.stripe.com/v1/${path}${method === 'GET' && body ? `?${body}` : ''}`;
  const res = await fetch(url, { method, headers, body: method === 'POST' ? body : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new StripeError(data?.error?.message ?? `Stripe ${res.status}`, data?.error?.code, res.status);
  return data;
}

/** Vérifie la signature d'un webhook Stripe (en-tête « t=…,v1=… », HMAC-SHA256, 5 min de tolérance). */
async function verifyStripeSignature(payload: string, header: string, secret: string, now = Date.now()): Promise<boolean> {
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=', 2) as [string, string]));
  const t = Number(parts.t);
  const signatures = header.split(',').filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!t || !signatures.length || Math.abs(now / 1000 - t) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${payload}`)));
  const expected = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
  return signatures.some((s) => s.length === expected.length && [...s].every((c, i) => c === expected[i]));
}

/* ---------- Base ---------- */

const admin = (): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, supabaseKey('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS'), {
    auth: { persistSession: false },
  });

async function currentUser(req: Request, db: SupabaseClient) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  return data.user ?? null;
}

// deno-lint-ignore no-explicit-any
async function markAuthorized(db: SupabaseClient, pi: any): Promise<boolean> {
  const rid = pi?.metadata?.request_id;
  if (!rid || !['requires_capture', 'succeeded'].includes(pi.status)) return false;
  const { data, error } = await db.rpc('mark_payment_authorized', { rid, pi: pi.id, amount: pi.amount });
  if (error) throw error;
  if (pi.status === 'succeeded') {
    await db.from('payments').update({ stripe_state: 'captured', status: 'debite' }).eq('stripe_payment_intent_id', pi.id);
  }
  return !!data;
}

/** Exécute chez Stripe ce que la base a décidé. */
async function sync(db: SupabaseClient) {
  const report = { done: 0, failed: 0, errors: [] as string[] };
  const { data: actions, error } = await db.rpc('claim_payment_actions');
  if (error) throw error;
  for (const a of (actions ?? []) as { payment_id: string; payment_intent: string; action: string; reason: string; amount_to_capture: number }[]) {
    try {
      let patch: Record<string, unknown>;
      if (a.action === 'capture') {
        // Débit du tarif de l'intervenant qui a fait la visio (le reste de l'empreinte est libéré).
        await stripe('POST', `payment_intents/${a.payment_intent}/capture`, { amount_to_capture: a.amount_to_capture }, `capture-${a.payment_intent}`);
        patch = { stripe_state: 'captured', status: 'debite', captured_cents: a.amount_to_capture };
      } else if (a.action === 'cancel') {
        await stripe('POST', `payment_intents/${a.payment_intent}/cancel`, { cancellation_reason: 'requested_by_customer' }, `cancel-${a.payment_intent}`);
        patch = { stripe_state: 'canceled', status: a.reason === 'Demande annulée' ? 'annule' : 'rembourse', refund_reason: a.reason };
      } else {
        await stripe('POST', 'refunds', { payment_intent: a.payment_intent, metadata: { reason: a.reason } }, `refund-${a.payment_intent}`);
        patch = { stripe_state: 'refunded', status: 'rembourse', refund_reason: a.reason };
      }
      await db.from('payments').update({ ...patch, stripe_error: null, synced_at: new Date().toISOString() }).eq('id', a.payment_id);
      report.done++;
    } catch (e) {
      // État déjà changé chez Stripe (empreinte expirée au bout de 7 jours, action faite ailleurs…) : on relit.
      try {
        const pi = await stripe('GET', `payment_intents/${a.payment_intent}`, { expand: ['latest_charge'] });
        const refunded = pi.latest_charge?.refunded || (pi.latest_charge?.amount_refunded ?? 0) > 0;
        const state = pi.status === 'canceled' ? 'canceled' : refunded ? 'refunded' : pi.status === 'succeeded' ? 'captured' : null;
        if (state && state !== 'authorized') {
          const status = state === 'captured' ? 'debite' : state === 'refunded' ? 'rembourse' : 'annule';
          await db.from('payments').update({ stripe_state: state, status, stripe_error: (e as Error).message, synced_at: new Date().toISOString() }).eq('id', a.payment_id);
          continue;
        }
      } catch {
        // on garde l'erreur d'origine
      }
      report.failed++;
      report.errors.push(`${a.action} ${a.payment_intent} : ${(e as Error).message}`);
      await db.from('payments').update({ stripe_error: (e as Error).message, synced_at: new Date().toISOString() }).eq('id', a.payment_id);
    }
  }
  return report;
}

/* ---------- Factures (script SQL 14) ---------- */

/** Crée les factures / avoirs dus, fabrique les PDF (bucket `invoices`) et les envoie par e-mail. */
async function processInvoices(db: SupabaseClient): Promise<{ issued: number; sent: number; failed: number }> {
  const out = { issued: 0, sent: 0, failed: 0 };
  const { data, error } = await db.rpc('issue_pending_invoices');
  if (error) {
    // Script 14 pas encore exécuté : rien à faire.
    if (/issue_pending_invoices/.test(error.message)) return out;
    throw error;
  }
  const rows = (data ?? []) as (Invoice & { credit_for: string | null; pdf_path: string | null; emailed_at: string | null })[];
  if (!rows.length) return out;
  // Chargées à la demande : une panne ici ne doit jamais bloquer les paiements.
  const PDFLib = await import('npm:pdf-lib@1.17.1');
  const user = Deno.env.get('SMTP_USER') ?? 'support@depanlive.fr';
  const pass = Deno.env.get('SMTP_PASSWORD');
  // deno-lint-ignore no-explicit-any
  let transport: any = null;
  for (const inv of rows) {
    try {
      if (inv.kind === 'avoir' && inv.credit_for) {
        const { data: f } = await db.from('invoices').select('number').eq('id', inv.credit_for).maybeSingle();
        inv.credit_for_number = f?.number ?? null;
      }
      const pdf = await buildInvoicePdf(inv, PDFLib);
      const path = inv.pdf_path ?? `${inv.issued_at.slice(0, 4)}/${inv.number}.pdf`;
      if (!inv.pdf_path) {
        const { error: upErr } = await db.storage.from('invoices').upload(path, pdf, { contentType: 'application/pdf', upsert: true });
        if (upErr) throw upErr;
        out.issued++;
      }
      if (!inv.emailed_at && inv.client_email && pass) {
        if (!transport) {
          const nodemailer = (await import('npm:nodemailer@6.9.16')).default;
          transport = nodemailer.createTransport({
            host: Deno.env.get('SMTP_HOST') ?? 'smtp.hostinger.com',
            port: Number(Deno.env.get('SMTP_PORT') ?? 465),
            secure: true,
            auth: { user, pass },
          });
        }
        const mail = invoiceEmail(inv);
        await transport.sendMail({
          from: `"Dépanlive" <${user}>`,
          to: inv.client_email,
          bcc: Deno.env.get('INVOICE_BCC') ?? user,
          replyTo: user,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          attachments: [{ filename: `${inv.number}.pdf`, content: Buffer.from(pdf), contentType: 'application/pdf' }],
        });
        await db.rpc('mark_invoice_sent', { iid: inv.id, path, sent: true, err: null });
        out.sent++;
      } else {
        // Pas d'adresse ou SMTP non configuré : PDF enregistré, envoi à la prochaine synchronisation.
        await db.rpc('mark_invoice_sent', { iid: inv.id, path, sent: false, err: null });
      }
    } catch (e) {
      out.failed++;
      await db.rpc('mark_invoice_sent', { iid: inv.id, path: null, sent: false, err: String((e as Error).message ?? e).slice(0, 500) });
    }
  }
  return out;
}

/** Synchronisation Stripe puis factures (une erreur de facture n'empêche jamais la synchronisation). */
async function syncAll(db: SupabaseClient) {
  const report = await sync(db);
  let invoices: unknown;
  try {
    invoices = await processInvoices(db);
  } catch (e) {
    invoices = { error: (e as Error).message };
  }
  return { ...report, invoices };
}

/* ---------- Point d'entrée ---------- */

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Méthode non autorisée' });
  const raw = await req.text();
  const db = admin();

  try {
    // Webhook Stripe.
    const signature = req.headers.get('Stripe-Signature');
    if (signature) {
      const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
      if (!secret || !(await verifyStripeSignature(raw, signature, secret))) return json(400, { error: 'Signature invalide' });
      const event = JSON.parse(raw);
      const obj = event.data?.object;
      if (event.type === 'payment_intent.amount_capturable_updated' || event.type === 'payment_intent.succeeded') {
        await markAuthorized(db, obj);
      } else if (event.type === 'payment_intent.canceled') {
        await db.from('payments').update({ stripe_state: 'canceled', synced_at: new Date().toISOString() })
          .eq('stripe_payment_intent_id', obj.id).eq('stripe_state', 'authorized');
        await db.from('payments').update({ status: 'annule' }).eq('stripe_payment_intent_id', obj.id).eq('status', 'empreinte');
      } else if (event.type === 'charge.refunded' && obj.payment_intent) {
        if (obj.captured === false) {
          // Empreinte libérée (jamais débitée) : Stripe l'annonce aussi comme « refunded ». Ne pas écraser
          // l'état « annulée » déjà écrit par sync ; ne compléter que si l'empreinte était encore active.
          await db.from('payments').update({ stripe_state: 'canceled', synced_at: new Date().toISOString() })
            .eq('stripe_payment_intent_id', obj.payment_intent).eq('stripe_state', 'authorized');
        } else {
          await db.from('payments').update({ stripe_state: 'refunded', status: 'rembourse', synced_at: new Date().toISOString() })
            .eq('stripe_payment_intent_id', obj.payment_intent);
        }
      }
      await syncAll(db);
      return json(200, { received: true });
    }

    let body: { action?: string; requestId?: string; paymentIntentId?: string } = {};
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return json(400, { error: 'Corps invalide' });
    }

    if (!body.action || body.action === 'sync') return json(200, await syncAll(db));

    // Actions de l'app : session obligatoire.
    const user = await currentUser(req, db);
    if (!user) return json(401, { error: 'Session invalide, reconnectez-vous.' });
    if (!body.requestId) return json(400, { error: 'requestId manquant' });

    const { data: request } = await db.from('requests').select('id, client_id, status, category').eq('id', body.requestId).maybeSingle();
    if (!request || request.client_id !== user.id) return json(404, { error: 'Demande introuvable' });

    if (body.action === 'create') {
      if (request.status !== 'brouillon') return json(409, { error: 'Cette demande est déjà payée.' });
      const publishableKey = Deno.env.get('STRIPE_PUBLISHABLE_KEY');
      if (!publishableKey) return json(500, { error: 'Paiement non configuré : secret STRIPE_PUBLISHABLE_KEY manquant.' });
      const { data: amount, error } = await db.rpc('max_visio_price_cents', { cat: request.category });
      if (error) throw error;
      const pi = await stripe(
        'POST',
        'payment_intents',
        {
          amount: amount as number,
          currency: 'eur',
          capture_method: 'manual',
          payment_method_types: ['card'],
          description: 'Visio de dépannage Dépanlive',
          metadata: { request_id: request.id, client_id: user.id },
        },
        `create-${request.id}-${amount}`,
      );
      if (pi.status === 'requires_capture') {
        await markAuthorized(db, pi);
        return json(200, { alreadyAuthorized: true });
      }
      return json(200, { clientSecret: pi.client_secret, paymentIntentId: pi.id, publishableKey, amount, merchantName: MERCHANT_NAME });
    }

    if (body.action === 'confirm') {
      if (!body.paymentIntentId) return json(400, { error: 'paymentIntentId manquant' });
      const pi = await stripe('GET', `payment_intents/${body.paymentIntentId}`);
      if (pi.metadata?.request_id !== request.id || pi.metadata?.client_id !== user.id) return json(403, { error: 'Paiement non reconnu' });
      const ok = await markAuthorized(db, pi);
      return json(200, { status: ok ? 'authorized' : pi.status });
    }

    return json(400, { error: 'Action inconnue' });
  } catch (e) {
    const msg = (e as Error).message ?? String(e);
    return json(e instanceof StripeError && e.status && e.status < 500 ? 402 : 500, { error: msg });
  }
});
