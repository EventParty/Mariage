// Compte rendu en PDF (expo-print) puis feuille de partage (expo-sharing). Fonctionne dans Expo Go.
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { Capture, ClientProfile, ExpertProfile, Request, categoryLabel } from './data';
import { COMPANY } from './legal';

const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const euros = (n: number) => `${n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} €`;
const dateFr = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const URGENCY: Record<string, string> = { faible: '#16A34A', moyenne: '#D97706', haute: '#DC2626' };

export function reportHtml(r: Request, expert: ExpertProfile, client: ClientProfile, captures: Capture[] = []): string {
  const rep = r.report;
  const q = r.quote;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8" />
<style>
  @page { margin: 28mm 18mm; }
  body { font-family: -apple-system, 'Helvetica Neue', Roboto, Arial, sans-serif; color: #0F172A; font-size: 12.5pt; line-height: 1.45; }
  .logo { font-size: 30pt; font-weight: 800; letter-spacing: -1px; margin: 0; }
  .logo .a { color: #1D4ED8; } .logo .b { color: #EA580C; }
  .muted { color: #64748B; }
  h1 { font-size: 17pt; margin: 22px 0 4px; }
  h2 { font-size: 13pt; margin: 22px 0 6px; color: #1D4ED8; }
  .meta { width: 100%; border-collapse: collapse; margin-top: 14px; }
  .meta td { padding: 6px 0; border-bottom: 1px solid #E2E8F0; vertical-align: top; }
  .meta td:first-child { color: #64748B; width: 34%; }
  ul { margin: 6px 0 0 18px; padding: 0; }
  .pill { display: inline-block; padding: 2px 10px; border-radius: 999px; color: #fff; font-weight: 700; font-size: 11pt; }
  .quote { border: 1.5px solid #1D4ED8; border-radius: 10px; padding: 12px 16px; margin-top: 8px; }
  .total { font-size: 15pt; font-weight: 800; margin-top: 6px; }
  .caps { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
  .cap { width: 150px; }
  .cap img, .cap .ph { width: 150px; height: 200px; object-fit: cover; border-radius: 8px; border: 1px solid #E2E8F0; }
  .cap .ph { display: flex; align-items: center; justify-content: center; background: #F1F5F9; color: #64748B; font-size: 10pt; }
  .cap div.l { font-size: 9.5pt; color: #64748B; margin-top: 3px; }
  .foot { margin-top: 34px; font-size: 9.5pt; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 10px; }
</style></head><body>
  <p class="logo"><span class="a">dépa</span><span class="b">néo</span></p>
  <div class="muted">Compte rendu de diagnostic en visio</div>
  <h1>${esc(r.symptomLabel)}</h1>
  <table class="meta">
    <tr><td>Date</td><td>${esc(dateFr(r.createdAt))}</td></tr>
    <tr><td>Client</td><td>${esc(client.name || r.clientName)}</td></tr>
    <tr><td>Catégorie</td><td>${esc(categoryLabel(r.category))}</td></tr>
    <tr><td>Expert</td><td>${esc(expert.name)}${expert.company ? ' · ' + esc(expert.company) : ''}<br/><span class="muted">${esc(expert.title)}</span></td></tr>
  </table>
  <h2>Diagnostic</h2>
  <div>${esc(rep?.diagnosis ?? 'Compte rendu en cours de rédaction.')}</div>
  ${rep?.advice.length ? `<h2>Gestes conseillés</h2><ul>${rep.advice.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
  ${rep ? `<h2>Niveau d’urgence</h2><span class="pill" style="background:${URGENCY[rep.urgency] ?? '#64748B'}">${esc(rep.urgency)}</span>
  <span class="muted">&nbsp;${rep.needsIntervention ? 'Une intervention sur place est recommandée.' : 'Pas d’intervention nécessaire pour le moment.'}</span>` : ''}
  ${captures.length ? `<h2>Captures de la visio</h2><div class="caps">${captures
    .map((c, i) => `<div class="cap">${c.uri ? `<img src="${esc(c.uri)}" />` : `<div class="ph">Capture n° ${i + 1}</div>`}<div class="l">n° ${i + 1} · ${new Date(c.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</div></div>`)
    .join('')}</div>` : ''}
  ${q ? `<h2>Devis</h2><div class="quote"><div>${esc(q.label)}</div>
    <div class="total">${euros(q.amountHT)} HT · ${euros(q.amountHT * 1.2)} TTC</div>
    <div class="muted">TVA 20 % · ${q.status === 'signe' ? 'devis signé' : 'en attente de signature'}</div></div>` : ''}
  <div class="foot">Diagnostic réalisé à distance : il ne remplace pas une intervention sur place quand celle-ci est nécessaire.
  Ne jamais ouvrir un tableau électrique ni toucher un conducteur. ${esc(COMPANY.brand)} — ${esc(COMPANY.legalName)}, SIRET ${esc(COMPANY.siret)}.</div>
</body></html>`;
}

/** Génère le PDF du compte rendu et ouvre la feuille de partage (Fichiers, Mail, WhatsApp…). */
export async function shareReportPdf(r: Request, expert: ExpertProfile, client: ClientProfile, captures: Capture[] = []) {
  const html = reportHtml(r, expert, client, captures);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  if (!(await Sharing.isAvailableAsync())) throw new Error('Le partage n’est pas disponible sur cet appareil.');
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Compte rendu Dépanvisio' });
}
