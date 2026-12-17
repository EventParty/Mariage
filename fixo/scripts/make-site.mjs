// Génère le site public de Dépanlive (dossier site/) à partir des textes de l'app (src/legal.ts).
// Pages : accueil, mentions légales, confidentialité, CGU, suppression de compte.
// Utilisé pour Google (écran de consentement OAuth), l'App Store et Google Play (URL de confidentialité).
//
//   node --experimental-strip-types scripts/make-site.mjs           # refuse les [À COMPLÉTER]
//   node --experimental-strip-types scripts/make-site.mjs --draft   # aperçu, même incomplet
//
// À relancer après chaque modification de src/legal.ts, puis republier le dossier site/ :
//   sur https://depanlive.fr (hébergement d'Alex : envoyer le contenu de site/ dans public_html,
//   zip prêt : cd site && zip -r ../docs/site/depanlive-site.zip .) et, en secours, EAS Hosting.
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { LEGAL_DOCS, LEGAL_VERSION, COMPANY } = await import(join(root, 'src/legal.ts'));
const draft = process.argv.includes('--draft');
const out = join(root, 'site');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const PAGES = [
  { file: 'index.html', label: 'Accueil' },
  { file: 'mentions-legales.html', label: 'Mentions légales', doc: 'mentions' },
  { file: 'confidentialite.html', label: 'Confidentialité', doc: 'privacy' },
  { file: 'cgu.html', label: 'CGU / CGV', doc: 'terms' },
  { file: 'suppression-compte.html', label: 'Supprimer mon compte' },
];

const css = `
:root{--ink:#0F172A;--muted:#475569;--line:#E2E8F0;--bg:#FFFFFF;--soft:#F8FAFC;--primary:#0A5BFF;--primarySoft:#E6EEFF;--accent:#F97316}
@media (prefers-color-scheme:dark){:root{--ink:#F1F5F9;--muted:#94A3B8;--line:#1E293B;--bg:#0B1220;--soft:#111A2E;--primary:#5B8CFF;--primarySoft:#16244A}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
a{color:var(--primary)}
header{border-bottom:1px solid var(--line)}
.wrap{max-width:760px;margin:0 auto;padding:0 16px}
.top{display:flex;align-items:center;gap:12px;padding:14px 0;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);font-weight:800;font-size:20px;margin-right:auto}
.brand img{width:36px;height:36px;border-radius:9px}
nav a{color:var(--muted);text-decoration:none;font-size:14px;margin-left:14px}
nav a[aria-current]{color:var(--ink);font-weight:600}
main.wrap{padding:32px 16px 48px}
h1{font-size:30px;line-height:1.2;margin:0 0 8px}
h2{font-size:19px;margin:32px 0 8px}
p,li{color:var(--ink)}
.muted{color:var(--muted)}
.hero{background:var(--primarySoft);border-radius:18px;padding:28px 22px;margin-bottom:28px}
.hero p{font-size:18px;margin:8px 0 0}
.steps{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin:0;padding:0;list-style:none}
.steps li{background:var(--soft);border:1px solid var(--line);border-radius:14px;padding:16px}
.steps b{display:block;color:var(--accent);margin-bottom:4px}
.warn{border-left:4px solid var(--accent);background:var(--soft);padding:12px 16px;border-radius:8px}
footer{border-top:1px solid var(--line);padding:20px 0 32px;font-size:14px;color:var(--muted)}
footer a{color:var(--muted);margin-right:14px}
`;

function layout(current, title, body) {
  const nav = PAGES.filter((p) => p.file !== 'index.html' && p.file !== 'suppression-compte.html')
    .map((p) => `<a href="${p.file}"${p.file === current ? ' aria-current="page"' : ''}>${p.label}</a>`)
    .join('');
  const foot = PAGES.map((p) => `<a href="${p.file}">${p.label}</a>`).join('');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(COMPANY.brand)} : un intervenant vous guide en visio pour diagnostiquer votre panne à la maison.">
<link rel="icon" href="favicon.png">
<style>${css}</style>
</head>
<body>
<header><div class="wrap top">
<a class="brand" href="index.html"><img src="icon.png" alt="">${esc(COMPANY.brand)}</a>
<nav>${nav}</nav>
</div></header>
<main class="wrap">
${body}
</main>
<footer><div class="wrap">
<p>${foot}</p>
<p>© ${new Date().getFullYear()} ${esc(COMPANY.legalName)} · ${esc(COMPANY.brand)} · <a href="mailto:${esc(COMPANY.email)}">${esc(COMPANY.email)}</a></p>
</div></footer>
</body>
</html>
`;
}

function docPage(doc) {
  const sections = doc.sections
    .map((s) => `<h2>${esc(s.title)}</h2>\n${s.body.map((b) => `<p>${esc(b)}</p>`).join('\n')}`)
    .join('\n');
  return `<h1>${esc(doc.title)}</h1>\n<p class="muted">Application ${esc(COMPANY.brand)} · version du ${esc(LEGAL_VERSION)}</p>\n${sections}`;
}

const home = `
<section class="hero">
<h1>Une panne à la maison ? Un pro vous guide en visio.</h1>
<p>${esc(COMPANY.brand)} vous met en relation, en quelques minutes, avec un intervenant qui diagnostique votre problème par vidéo : électricité, VMC, borne de recharge, plomberie, menuiserie, électroménager…</p>
</section>
<h2>Comment ça marche</h2>
<ul class="steps">
<li><b>1. Décrivez</b>Choisissez le domaine, le symptôme et ajoutez des photos.</li>
<li><b>2. Visio de 15 min</b>Un intervenant vous rejoint tout de suite ou au créneau choisi.</li>
<li><b>3. Compte rendu</b>Diagnostic, gestes simples et, si besoin, un devis d’artisan.</li>
</ul>
<h2>Des intervenants contrôlés</h2>
<p>Les artisans « Pro vérifié » ont un SIRET contrôlé et une assurance responsabilité civile professionnelle à jour. L’électricité, le gaz, la VMC et les bornes de recharge leur sont réservés.</p>
<p class="warn">Odeur de brûlé, de gaz, fumée ou étincelles : quittez la pièce et appelez le 18 ou le 112. ${esc(COMPANY.brand)} ne remplace pas les secours.</p>
<h2>Contact</h2>
<p>${esc(COMPANY.legalName)} · ${esc(COMPANY.address)}<br><a href="mailto:${esc(COMPANY.email)}">${esc(COMPANY.email)}</a></p>
`;

const deletion = `
<h1>Supprimer mon compte ${esc(COMPANY.brand)}</h1>
<h2>Depuis l’application</h2>
<p>Ouvrez ${esc(COMPANY.brand)}, allez dans <b>Profil</b>, puis touchez <b>Supprimer mon compte</b> et confirmez. La suppression est immédiate.</p>
<h2>Sans l’application</h2>
<p>Écrivez à <a href="mailto:${esc(COMPANY.dpoEmail)}">${esc(COMPANY.dpoEmail)}</a> depuis l’adresse e-mail de votre compte, avec l’objet « Suppression de compte ». Nous la traitons sous un mois au plus.</p>
<h2>Ce qui est supprimé</h2>
<p>Votre compte, vos coordonnées, vos demandes, vos photos et vos notes sont effacés. Seules les pièces comptables (paiements, devis signés, factures) sont conservées en archive à accès restreint, pendant la durée imposée par la loi (10 ans).</p>
<p class="muted">Détails : <a href="confidentialite.html">politique de confidentialité</a>.</p>
`;

const html = {
  'index.html': layout('index.html', `${COMPANY.brand} · Dépannage en visio`, home),
  'suppression-compte.html': layout('suppression-compte.html', `Supprimer mon compte · ${COMPANY.brand}`, deletion),
};
for (const p of PAGES.filter((p) => p.doc)) {
  const doc = LEGAL_DOCS[p.doc];
  html[p.file] = layout(p.file, `${doc.title} · ${COMPANY.brand}`, docPage(doc));
}

const todo = Object.entries(html).filter(([, h]) => /À COMPLÉTER|À VÉRIFIER/.test(h));
if (todo.length && !draft) {
  console.error('Textes incomplets ([À COMPLÉTER] / [À VÉRIFIER]) dans : ' + todo.map(([f]) => f).join(', '));
  console.error('Complète src/legal.ts (COMPANY) ou relance avec --draft pour un simple aperçu.');
  process.exit(1);
}

mkdirSync(out, { recursive: true });
for (const [file, h] of Object.entries(html)) writeFileSync(join(out, file), h);
copyFileSync(join(root, 'assets/icon.png'), join(out, 'icon.png'));
copyFileSync(join(root, 'assets/favicon.png'), join(out, 'favicon.png'));
// Hébergement Apache / LiteSpeed (depanlive.fr) : https obligatoire, www et .com redirigés vers https://depanlive.fr.
writeFileSync(
  join(out, '.htaccess'),
  [
    '# Une seule adresse : https://depanlive.fr (http, www et depanlive.com y sont redirigés)',
    'RewriteEngine On',
    'RewriteCond %{HTTPS} off [OR]',
    'RewriteCond %{HTTP_HOST} !^depanlive\\.fr$ [NC]',
    'RewriteRule ^ https://depanlive.fr%{REQUEST_URI} [L,R=301]',
    'ErrorDocument 404 /index.html',
    '',
  ].join('\n'),
);
console.log(`site/ : ${Object.keys(html).length} pages${todo.length ? ' (BROUILLON : textes incomplets)' : ''}`);
