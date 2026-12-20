// Factures Dépanlive : PDF (pdf-lib) et e-mail (SMTP Hostinger). Appelé par index.ts après chaque synchronisation.
// Sans dépendance Deno : les bibliothèques sont passées en paramètre (testable dans Node).
//
// Émetteur : mêmes informations que COMPANY dans src/legal.ts (à garder identiques).

export const ISSUER = {
  brand: 'Dépanlive',
  legalName: 'EVENT PARTY',
  details: 'SARL au capital de 1 €',
  address: ['27 rue de la Rigaudière', '44640 Saint-Jean-de-Boiseau, France'],
  siret: '914 026 430 00019',
  rcs: 'RCS Nantes 914 026 430',
  vat: 'FR76 914 026 430',
  email: 'support@depanlive.fr',
  site: 'depanlive.fr',
};

export type Invoice = {
  id: string;
  number: string;
  kind: 'facture' | 'avoir';
  issued_at: string;
  service_date: string;
  client_name: string;
  client_email: string | null;
  client_address: string | null;
  description: string;
  amount_ttc_cents: number;
  vat_rate: number | string;
  amount_ht_cents: number;
  vat_cents: number;
  payment_method: string;
  credit_for_number?: string | null;
};

/** « 35,00 € » sans espace insécable fine (non encodable dans les polices PDF standard). */
export function euros(cents: number): string {
  const s = (Math.abs(cents) / 100).toFixed(2).replace('.', ',');
  const [int, dec] = s.split(',');
  return `${cents < 0 ? '-' : ''}${int.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')},${dec} €`;
}

export function frDate(iso: string): string {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  return d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric' });
}

/* ---------- PDF ---------- */

// deno-lint-ignore no-explicit-any
type Lib = any;

export async function buildInvoicePdf(inv: Invoice, PDFLib: Lib): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.create();
  const isCredit = inv.kind === 'avoir';
  const title = isCredit ? 'AVOIR' : 'FACTURE';
  doc.setTitle(`${title} ${inv.number}`);
  doc.setAuthor(ISSUER.legalName);
  doc.setCreator(ISSUER.brand);
  const page = doc.addPage([595.28, 841.89]); // A4
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const BLUE = rgb(10 / 255, 91 / 255, 1);
  const ORANGE = rgb(249 / 255, 115 / 255, 22 / 255);
  const INK = rgb(15 / 255, 23 / 255, 42 / 255);
  const MUTED = rgb(100 / 255, 116 / 255, 139 / 255);
  const LINE = rgb(226 / 255, 232 / 255, 240 / 255);
  const SOFT = rgb(241 / 255, 245 / 255, 249 / 255);
  const L = 50;
  const R = 545;

  // Caractères hors de l'encodage des polices standard (emoji…) : remplacés.
  // deno-lint-ignore no-explicit-any
  const safe = (t: string, f: any = regular) =>
    [...t.normalize('NFC')].map((ch) => {
      try {
        f.encodeText(ch);
        return ch;
      } catch {
        const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        try {
          f.encodeText(base);
          return base;
        } catch {
          return '';
        }
      }
    }).join('').replace(/\s{2,}/g, ' ').trim();
  // deno-lint-ignore no-explicit-any
  const text = (t: string, x: number, y: number, size = 10, f: any = regular, color = INK) =>
    page.drawText(safe(t, f), { x, y, size, font: f, color });
  // deno-lint-ignore no-explicit-any
  const right = (t: string, xr: number, y: number, size = 10, f: any = regular, color = INK) => {
    const s = safe(t, f);
    page.drawText(s, { x: xr - f.widthOfTextAtSize(s, size), y, size, font: f, color });
  };
  // deno-lint-ignore no-explicit-any
  const wrap = (t: string, width: number, size: number, f: any = regular): string[] => {
    const out: string[] = [];
    let line = '';
    for (const word of safe(t, f).split(/\s+/)) {
      const tryLine = line ? `${line} ${word}` : word;
      if (f.widthOfTextAtSize(tryLine, size) > width && line) {
        out.push(line);
        line = word;
      } else line = tryLine;
    }
    if (line) out.push(line);
    return out;
  };

  // En-tête : logo + titre.
  let y = 780;
  page.drawText('dépan', { x: L, y, size: 26, font: bold, color: BLUE });
  page.drawText('live', { x: L + bold.widthOfTextAtSize('dépan', 26), y, size: 26, font: bold, color: ORANGE });
  right(title, R, y + 2, 22, bold);
  right(`N° ${inv.number}`, R, y - 18, 11, bold);
  right(`Date : ${frDate(inv.issued_at)}`, R, y - 33, 10, regular, MUTED);

  // Émetteur et client.
  y = 700;
  text('ÉMETTEUR', L, y, 8, bold, MUTED);
  text('CLIENT', 320, y, 8, bold, MUTED);
  y -= 16;
  const issuerLines = [
    [ISSUER.legalName, bold],
    [`${ISSUER.details}`, regular],
    ...ISSUER.address.map((a) => [a, regular]),
    [`SIRET ${ISSUER.siret} · ${ISSUER.rcs}`, regular],
    [`TVA intracommunautaire ${ISSUER.vat}`, regular],
    [`${ISSUER.email} · ${ISSUER.site}`, regular],
  ] as const;
  let yi = y;
  for (const [t, f] of issuerLines) {
    text(t, L, yi, 9.5, f);
    yi -= 13;
  }
  let yc = y;
  text(inv.client_name, 320, yc, 9.5, bold);
  yc -= 13;
  for (const part of (inv.client_address ?? '').split(',').map((s) => s.trim()).filter(Boolean)) {
    for (const l of wrap(part, 225, 9.5)) {
      text(l, 320, yc, 9.5);
      yc -= 13;
    }
  }
  if (inv.client_email) {
    text(inv.client_email, 320, yc, 9.5, regular, MUTED);
    yc -= 13;
  }

  // Tableau.
  y = Math.min(yi, yc) - 24;
  page.drawRectangle({ x: L, y: y - 6, width: R - L, height: 22, color: SOFT });
  text('Désignation', L + 8, y, 9, bold, MUTED);
  right('Qté', 345, y, 9, bold, MUTED);
  right('Prix unit. HT', 425, y, 9, bold, MUTED);
  right('TVA', 470, y, 9, bold, MUTED);
  right('Total HT', R - 8, y, 9, bold, MUTED);
  y -= 26;
  const sign = isCredit ? -1 : 1;
  const descLines = wrap(inv.description, 260, 10);
  descLines.forEach((l, i) => text(l, L + 8, y - i * 14, 10));
  const rate = Number(inv.vat_rate);
  right('1', 345, y, 10);
  right(euros(sign * inv.amount_ht_cents), 425, y, 10);
  right(`${String(rate).replace('.', ',')} %`, 470, y, 10);
  right(euros(sign * inv.amount_ht_cents), R - 8, y, 10);
  y -= descLines.length * 14;
  text(`Prestation réalisée le ${frDate(inv.service_date)}`, L + 8, y, 9, regular, MUTED);
  y -= 14;
  page.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 1, color: LINE });

  // Totaux.
  y -= 22;
  const totals: [string, string, boolean][] = [
    ['Total HT', euros(sign * inv.amount_ht_cents), false],
    [`TVA ${String(rate).replace('.', ',')} %`, euros(sign * inv.vat_cents), false],
    [isCredit ? 'Total TTC remboursé' : 'Total TTC', euros(sign * inv.amount_ttc_cents), true],
  ];
  for (const [label, value, strong] of totals) {
    if (strong) page.drawRectangle({ x: 330, y: y - 8, width: R - 330, height: 26, color: SOFT });
    text(label, 340, y, strong ? 11 : 10, strong ? bold : regular, strong ? INK : MUTED);
    right(value, R - 8, y, strong ? 12 : 10, strong ? bold : regular);
    y -= strong ? 30 : 18;
  }

  // Paiement et mentions.
  y -= 16;
  const notes = isCredit
    ? [
      `Avoir sur la facture ${inv.credit_for_number ?? ''}.`.replace(' .', '.'),
      `Montant remboursé sur le moyen de paiement utilisé (${inv.payment_method}).`,
    ]
    : [
      `Facture acquittée : payée le ${frDate(inv.issued_at)} par ${inv.payment_method.charAt(0).toLowerCase()}${inv.payment_method.slice(1)}.`,
      'Aucun montant restant dû.',
    ];
  notes.push('Nature de l\'opération : prestation de services (assistance au dépannage par visioconférence).');
  for (const n of notes) {
    for (const l of wrap(n, R - L, 9.5)) {
      text(l, L, y, 9.5, regular, n === notes[0] ? INK : MUTED);
      y -= 13;
    }
  }

  // Pied de page.
  const foot = `${ISSUER.legalName} · ${ISSUER.details} · ${ISSUER.address.join(', ')} · SIRET ${ISSUER.siret} · TVA ${ISSUER.vat}`;
  page.drawLine({ start: { x: L, y: 62 }, end: { x: R, y: 62 }, thickness: 0.5, color: LINE });
  wrap(foot, R - L, 7.5).forEach((l, i) => {
    const s = l;
    page.drawText(s, { x: (595.28 - regular.widthOfTextAtSize(s, 7.5)) / 2, y: 50 - i * 10, size: 7.5, font: regular, color: MUTED });
  });

  return await doc.save();
}

/* ---------- E-mail ---------- */

export function invoiceEmail(inv: Invoice): { subject: string; html: string; text: string } {
  const isCredit = inv.kind === 'avoir';
  const label = isCredit ? 'avoir' : 'facture';
  const subject = isCredit
    ? `Dépanlive : votre avoir ${inv.number} (remboursement)`
    : `Dépanlive : votre facture ${inv.number}`;
  const intro = isCredit
    ? `Votre visio a été remboursée. Vous trouverez ci-joint l’avoir <strong>${inv.number}</strong> qui annule la facture ${inv.credit_for_number ?? ''}. Le montant de <strong>${euros(inv.amount_ttc_cents)}</strong> est recrédité sur votre moyen de paiement (comptez quelques jours selon votre banque).`
    : `Merci d’avoir fait appel à Dépanlive. Vous trouverez ci-joint la facture <strong>${inv.number}</strong> de votre visio du ${frDate(inv.service_date)}, d’un montant de <strong>${euros(inv.amount_ttc_cents)} TTC</strong>, réglée par carte.`;
  const F = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F1F5F9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F1F5F9;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">
<tr><td style="padding:0 4px 20px;font-family:${F};font-size:26px;font-weight:800;letter-spacing:-1px;"><span style="color:#0A5BFF;">dépan</span><span style="color:#F97316;">live</span></td></tr>
<tr><td style="background:#FFFFFF;border-radius:16px;padding:32px 28px;font-family:${F};color:#0F172A;">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;">Votre ${label} ${inv.number}</h1>
<p style="margin:0 0 16px;font-size:16px;line-height:1.55;">Bonjour ${inv.client_name.split(' ')[0]},</p>
<p style="margin:0 0 16px;font-size:16px;line-height:1.55;">${intro}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;background:#F1F5F9;border-radius:12px;">
<tr><td style="padding:14px 16px;font-size:14px;color:#64748B;">${isCredit ? 'Avoir' : 'Facture'}</td><td align="right" style="padding:14px 16px;font-size:14px;font-weight:700;">${inv.number}</td></tr>
<tr><td style="padding:0 16px 14px;font-size:14px;color:#64748B;">Montant TTC</td><td align="right" style="padding:0 16px 14px;font-size:14px;font-weight:700;">${isCredit ? '-' : ''}${euros(inv.amount_ttc_cents)}</td></tr>
</table>
<p style="margin:0;font-size:14px;line-height:1.5;color:#64748B;">Le document PDF est joint à cet e-mail. Conservez-le : il peut vous être demandé par votre assurance ou votre propriétaire.</p>
</td></tr>
<tr><td style="padding:20px 4px 0;font-family:${F};font-size:12px;line-height:1.5;color:#64748B;text-align:center;">
${ISSUER.legalName} · ${ISSUER.address.join(', ')} · SIRET ${ISSUER.siret}<br>
Une question ? Répondez simplement à cet e-mail ou écrivez à <a href="mailto:${ISSUER.email}" style="color:#64748B;">${ISSUER.email}</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = `Bonjour,\n\n${intro.replace(/<[^>]+>/g, '')}\n\nLe document PDF est joint à cet e-mail.\n\nDépanlive · ${ISSUER.legalName} · ${ISSUER.email}`;
  return { subject, html, text };
}
