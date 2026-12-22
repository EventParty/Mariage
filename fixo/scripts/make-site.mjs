// Génère le site public de Dépanlive (dossier site/) : page d'accueil (vitrine de l'app) et pages
// juridiques produites à partir des textes de l'app (src/legal.ts), donc toujours identiques à l'app.
// Pages : accueil, mentions légales, confidentialité, CGU, suppression de compte.
// Utilisé pour Google (écran de consentement OAuth), l'App Store et Google Play (URL de confidentialité).
//
//   node --experimental-strip-types scripts/make-site.mjs           # refuse les [À COMPLÉTER]
//   node --experimental-strip-types scripts/make-site.mjs --draft   # aperçu, même incomplet
//
// À relancer après chaque modification de src/legal.ts, puis republier le dossier site/ :
//   sur https://depanlive.fr (hébergement d'Alex : envoyer le contenu de site/ dans public_html,
//   zip prêt : cd site && zip -r ../docs/site/depanlive-site.zip .) et, en secours, EAS Hosting.
//
// Règles du contenu : aucun avis client, aucune note ni statistique inventée (pratique commerciale
// trompeuse). Les liens des stores restent « Bientôt » tant que APP_STORE_URL / PLAY_STORE_URL sont null.
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { LEGAL_DOCS, LEGAL_VERSION, COMPANY } = await import(join(root, 'src/legal.ts'));
const { PRICE_MIN, PRICE_MAX } = await import(join(root, 'src/data.ts'));
const { articles } = await import(join(root, 'scripts/site-articles.mjs'));
const draft = process.argv.includes('--draft');
const out = join(root, 'site');

/** Liens des stores une fois l'app publiée (null = badge « Bientôt »). */
const APP_STORE_URL = null;
const PLAY_STORE_URL = null;
const SITE_URL = 'https://depanlive.fr';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const B = esc(COMPANY.brand);
const mail = esc(COMPANY.email);
const notifyHref = `mailto:${COMPANY.email}?subject=${encodeURIComponent(`Prévenez-moi du lancement de ${COMPANY.brand}`)}`;
const joinHref = `mailto:${COMPANY.email}?subject=${encodeURIComponent(`Devenir intervenant ${COMPANY.brand}`)}`;

const PAGES = [
  { file: 'index.html', label: 'Accueil' },
  { file: 'mentions-legales.html', label: 'Mentions légales', doc: 'mentions' },
  { file: 'confidentialite.html', label: 'Confidentialité', doc: 'privacy' },
  { file: 'cgu.html', label: 'CGU / CGV', doc: 'terms' },
  { file: 'suppression-compte.html', label: 'Supprimer mon compte' },
];

// ---------- Icônes (traits, 24 × 24) ----------
const ICONS = {
  flash: '<path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/>',
  fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 0-7 3-7s3 3.5-1.5 7"/><path d="M13.8 13c3 2.6 4.4 5.4 2.6 7.6s-4.7-.6-4.2-5.4"/><path d="M10.3 13.2c-3.9 1.4-7 1-7.7-1.7s3.2-3.6 7.2-.9"/>',
  plug: '<path d="M8 3v5M16 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
  drop: '<path d="M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0C6 9.9 12 3.5 12 3.5z"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m10.9 12.1 8.6-8.6M16.5 6.5l2.5 2.5M14 9l2 2"/>',
  hammer: '<path d="m14.5 3.5 6 6-2.5 2.5-6-6z"/><path d="m12 6-9 9a2.1 2.1 0 0 0 3 3l9-9"/>',
  washer: '<rect x="4" y="2.5" width="16" height="19" rx="3"/><circle cx="12" cy="13.5" r="4.5"/><path d="M8 6h.01M11 6h.01"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  shield: '<path d="M12 2.5 4.5 5.5v6c0 4.6 3.2 8.4 7.5 10 4.3-1.6 7.5-5.4 7.5-10v-6z"/><path d="m8.8 12 2.2 2.2 4.4-4.4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  video: '<rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="m15.5 10.5 6-3.5v10l-6-3.5"/>',
  euro: '<path d="M17.5 6.5A7 7 0 1 0 17.5 17.5"/><path d="M4 10h9M4 14h9"/>',
  doc: '<path d="M6 2.5h8l4 4v15H6z"/><path d="M14 2.5v4h4M9 12h6M9 16h6"/>',
  pin: '<path d="M12 21.5s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9.5" r="2.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="16" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 9.5v4.5M12 17h.01"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  tool: '<path d="M14.5 6.5a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3z"/><path d="M14.5 6.5 17 4l3 3-2.5 2.5"/>',
};
const icon = (name, cls = 'ic') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

const APPLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.4 2-3.6 2.1-3.6-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.2 1-4 2.5-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.6-1-2.6-4.1zM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4.2 2.6c-.3.3-.4.7-.4 1.2v16.4c0 .5.1.9.4 1.2l9.2-9.4zM14.6 13.2l2.7 2.8-11 6.2c-.4.2-.8.2-1.1.1zm3.9-3.9 2.9 1.6c.9.5.9 1.8 0 2.3l-2.9 1.6-3-3zM5.2 1.8c.3-.1.7 0 1.1.2l11 6.2-2.7 2.7z"/></svg>';

function storeBadge(url, logo, small, big) {
  const inner = `${logo}<span><small>${small}</small><b>${big}</b></span>`;
  return url
    ? `<a class="store" href="${esc(url)}">${inner}</a>`
    : `<span class="store is-soon" title="Bientôt disponible">${inner}<i>Bientôt</i></span>`;
}
const stores = `<div class="stores">${storeBadge(APP_STORE_URL, APPLE, 'Télécharger dans', 'l’App Store')}${storeBadge(PLAY_STORE_URL, PLAY, 'Disponible sur', 'Google Play')}</div>`;

// ---------- Maquette du téléphone (visio avec annotation de l'artisan) ----------
const phone = `
<svg class="phone" viewBox="0 0 300 610" role="img" aria-label="Aperçu de l’app : un intervenant entoure un disjoncteur pendant la visio">
  <defs>
    <linearGradient id="scr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1E293B"/><stop offset="1" stop-color="#0B1220"/></linearGradient>
    <linearGradient id="av" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FB923C"/><stop offset="1" stop-color="#EA580C"/></linearGradient>
    <clipPath id="clip"><rect x="14" y="14" width="272" height="582" rx="38"/></clipPath>
  </defs>
  <rect x="2" y="2" width="296" height="606" rx="48" fill="#0B1220"/>
  <rect x="6" y="6" width="288" height="598" rx="45" fill="#1F2937"/>
  <g clip-path="url(#clip)">
    <rect x="14" y="14" width="272" height="582" fill="url(#scr)"/>
    <!-- mur + tableau électrique filmé par le client -->
    <rect x="14" y="14" width="272" height="582" fill="#CBD5E1" opacity=".16"/>
    <rect x="52" y="150" width="196" height="250" rx="14" fill="#F8FAFC"/>
    <rect x="52" y="150" width="196" height="30" rx="14" fill="#E2E8F0"/>
    <rect x="52" y="166" width="196" height="14" fill="#E2E8F0"/>
    <g fill="#CBD5E1">
      <rect x="70" y="200" width="160" height="70" rx="6" fill="#E2E8F0"/>
      <rect x="70" y="290" width="160" height="70" rx="6" fill="#E2E8F0"/>
    </g>
    <g>
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${78 + i * 21}" y="210" width="15" height="50" rx="3" fill="#fff" stroke="#94A3B8"/><rect x="${81 + i * 21}" y="${i === 3 ? 240 : 216}" width="9" height="12" rx="2" fill="${i === 3 ? '#EF4444' : '#334155'}"/>`).join('')}
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${78 + i * 21}" y="300" width="15" height="50" rx="3" fill="#fff" stroke="#94A3B8"/><rect x="${81 + i * 21}" y="306" width="9" height="12" rx="2" fill="#334155"/>`).join('')}
    </g>
    <!-- annotation de l'artisan -->
    <ellipse cx="148" cy="236" rx="22" ry="34" fill="none" stroke="#F97316" stroke-width="5" stroke-linecap="round" stroke-dasharray="190 30" transform="rotate(-8 148 236)"/>
    <path d="M214 120 C 196 150, 182 168, 170 190" fill="none" stroke="#F97316" stroke-width="5" stroke-linecap="round"/>
    <path d="M160 180 L170 192 L178 176" fill="none" stroke="#F97316" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- barre du haut -->
    <rect x="30" y="34" width="112" height="28" rx="14" fill="#0B1220" opacity=".75"/>
    <circle cx="46" cy="48" r="5" fill="#22C55E"/>
    <text x="58" y="53" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="13" font-weight="700" fill="#fff">En visio · 04:12</text>
    <!-- vignette de l'artisan -->
    <rect x="200" y="30" width="72" height="96" rx="16" fill="#334155" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>
    <circle cx="236" cy="70" r="22" fill="url(#av)"/>
    <text x="236" y="78" text-anchor="middle" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="22" font-weight="800" fill="#fff">A</text>
    <!-- message de l'artisan -->
    <rect x="30" y="420" width="240" height="58" rx="18" fill="#fff"/>
    <text x="48" y="444" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="12" font-weight="800" fill="#1D4ED8">Alex · Pro vérifié ✓</text>
    <text x="48" y="464" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="13" font-weight="600" fill="#0F172A">Remontez cette manette 👆</text>
    <!-- barre d'outils -->
    <g>
      <circle cx="78" cy="540" r="24" fill="#fff" opacity=".16"/>
      <circle cx="134" cy="540" r="24" fill="#fff" opacity=".16"/>
      <circle cx="190" cy="540" r="24" fill="#fff" opacity=".16"/>
      <circle cx="246" cy="540" r="24" fill="#EF4444"/>
      <path d="M78 530v12M72 538a6 6 0 0 0 12 0M78 548v4" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <rect x="123" y="533" width="16" height="14" rx="3" stroke="#fff" stroke-width="2.4" fill="none"/><path d="m139 538 6-3v10l-6-3" stroke="#fff" stroke-width="2.4" fill="none" stroke-linejoin="round"/>
      <path d="M183 546l12-12M190 533l6 0 0 6" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <path d="M234 542c8-6 16-6 24 0l-2 4-5-1v-3c-3-1-7-1-10 0v3l-5 1z" fill="#fff"/>
    </g>
  </g>
  <rect x="112" y="22" width="76" height="22" rx="11" fill="#0B1220"/>
</svg>`;

// ---------- Styles ----------
const css = `
@font-face{font-family:"Jakarta";src:url(fonts/jakarta-400.ttf) format("truetype");font-weight:400;font-display:swap}
@font-face{font-family:"Jakarta";src:url(fonts/jakarta-700.ttf) format("truetype");font-weight:700;font-display:swap}
@font-face{font-family:"Jakarta";src:url(fonts/jakarta-800.ttf) format("truetype");font-weight:800;font-display:swap}
:root{color-scheme:light;--ink:#0F172A;--ink2:#334155;--muted:#64748B;--line:#E2E8F0;--bg:#FFFFFF;--soft:#F5F8FF;--blue:#1D4ED8;--primary:#0A5BFF;--blueSoft:#E6EEFF;--orange:#EA580C;--orange2:#F97316;--orangeSoft:#FFEDD5;--night:#0B1220;--radius:22px}
*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:400 17px/1.6 Jakarta,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}
img,svg{display:block;max-width:100%}
a{color:var(--primary)}
h1,h2,h3{font-weight:800;letter-spacing:-.02em;line-height:1.12;margin:0}
p{margin:0}
.wrap{max-width:1120px;margin:0 auto;padding:0 20px}
.ic{width:22px;height:22px;flex:none}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}

/* En-tête */
.top{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.86);backdrop-filter:saturate(1.6) blur(14px);-webkit-backdrop-filter:saturate(1.6) blur(14px);border-bottom:1px solid rgba(226,232,240,.7)}
.top .wrap{display:flex;align-items:center;gap:24px;height:68px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;margin-right:auto}
.brand img{width:38px;height:38px;border-radius:11px;box-shadow:0 2px 8px rgba(15,23,42,.1)}
.word{font-weight:800;font-size:23px;letter-spacing:-.04em;line-height:1}
.word b{color:var(--blue);font-weight:800}.word i{color:var(--orange);font-style:normal}
.nav{display:flex;gap:22px}
.nav a{color:var(--ink2);text-decoration:none;font-weight:700;font-size:15px}
.nav a:hover,.nav a[aria-current]{color:var(--blue)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:999px;padding:12px 20px;font-weight:800;font-size:15px;text-decoration:none;border:0;cursor:pointer;transition:transform .15s,box-shadow .15s,background .15s}
.btn:hover{transform:translateY(-1px)}
.btn-primary{background:var(--primary);color:#fff;box-shadow:0 8px 22px rgba(10,91,255,.32)}
.btn-primary:hover{box-shadow:0 12px 28px rgba(10,91,255,.4)}
.btn-ghost{background:#fff;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--line)}
.btn-orange{background:var(--orange2);color:#fff;box-shadow:0 8px 22px rgba(249,115,22,.35)}

/* Hero */
.launch{background:var(--night);color:#fff;font-size:14px}.launch .wrap{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;justify-content:center;padding-top:9px;padding-bottom:9px;text-align:center}.launch b{background:var(--orange2);border-radius:999px;padding:2px 10px;font-size:12px;letter-spacing:.2px}.launch a{color:#fff;font-weight:700;text-decoration:underline}
.hero{position:relative;overflow:hidden;background:radial-gradient(900px 500px at 85% 10%,#DCE7FF 0,rgba(220,231,255,0) 70%),radial-gradient(700px 420px at 0% 100%,#FFE7D6 0,rgba(255,231,214,0) 70%),linear-gradient(#F8FAFF,#fff)}
.hero .wrap{display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:center;padding-top:64px;padding-bottom:72px}
.pill{display:inline-flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--line);border-radius:999px;padding:7px 14px 7px 9px;font-size:14px;font-weight:700;color:var(--ink2);box-shadow:0 2px 10px rgba(15,23,42,.05)}
.pill .dot{width:22px;height:22px;border-radius:50%;background:#DCFCE7;display:grid;place-items:center}
.pill .dot::after{content:"";width:8px;height:8px;border-radius:50%;background:#22C55E;box-shadow:0 0 0 0 rgba(34,197,94,.6);animation:pulse 1.8s infinite}
@keyframes pulse{70%{box-shadow:0 0 0 8px rgba(34,197,94,0)}100%{box-shadow:0 0 0 0 rgba(34,197,94,0)}}
.hero h1{font-size:clamp(38px,5.6vw,64px);margin:22px 0 20px}
.hero h1 em{font-style:normal;color:var(--blue);position:relative;white-space:nowrap}
.hero h1 em::after{content:"";position:absolute;left:-2%;right:-2%;bottom:.04em;height:.22em;background:var(--orangeSoft);z-index:-1;border-radius:6px}
.lead{font-size:clamp(18px,2vw,20px);color:var(--ink2);max-width:560px}
.cta{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
.stores{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
.store{position:relative;display:inline-flex;align-items:center;gap:10px;background:var(--night);color:#fff;border-radius:14px;padding:10px 18px 10px 14px;text-decoration:none;min-width:178px}
.store svg{width:26px;height:26px}
.store span{display:flex;flex-direction:column;line-height:1.15}
.store small{font-size:11px;opacity:.8}.store b{font-size:17px;font-weight:800}
.store.is-soon{opacity:.92}
.store i{position:absolute;top:-9px;right:-8px;background:var(--orange2);color:#fff;font-style:normal;font-size:11px;font-weight:800;padding:3px 8px;border-radius:999px;box-shadow:0 4px 10px rgba(249,115,22,.4)}
.notify{margin-top:14px;font-size:15px;color:var(--muted)}
.notify a{font-weight:700;color:var(--blue)}
.visual{position:relative;display:flex;justify-content:center}
.visual::before{content:"";position:absolute;width:78%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#C7D8FF,rgba(199,216,255,0) 70%);top:12%}
.phone{position:relative;width:min(320px,78vw);filter:drop-shadow(0 30px 60px rgba(15,23,42,.28));animation:float 6s ease-in-out infinite}
@keyframes float{50%{transform:translateY(-10px)}}
.chip{position:absolute;display:flex;align-items:center;gap:10px;background:#fff;border-radius:16px;padding:10px 14px;box-shadow:0 14px 34px rgba(15,23,42,.14);font-size:14px;font-weight:700;color:var(--ink);white-space:nowrap}
.chip .ic{width:20px;height:20px;padding:7px;box-sizing:content-box;border-radius:11px}
.chip small{display:block;font-weight:600;color:var(--muted);font-size:12px}
.chip.c1{top:16%;left:-4%}.chip.c1 .ic{background:#DCFCE7;color:#15803D}
.chip.c2{top:44%;right:-9%}.chip.c2 .ic{background:var(--orangeSoft);color:var(--orange)}
.chip.c3{bottom:-1%;left:-3%}.chip.c3 .ic{background:var(--blueSoft);color:var(--blue)}

/* Bandeau d'atouts */
.facts{background:var(--night);color:#fff}
.facts .wrap{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;padding-top:26px;padding-bottom:26px}
.fact{display:flex;align-items:center;gap:12px;font-weight:700;font-size:15px}
.fact .ic{width:22px;height:22px;padding:9px;box-sizing:content-box;border-radius:12px;background:rgba(255,255,255,.08);color:#93C5FD}
.fact small{display:block;color:#94A3B8;font-weight:600;font-size:13px}

/* Sections */
section.block{padding:96px 0}
.kicker{display:inline-block;font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--orange);margin-bottom:14px}
.title{font-size:clamp(30px,4vw,44px);max-width:720px}
.sub{color:var(--ink2);font-size:18px;max-width:640px;margin-top:14px}
.center{text-align:center}.center .title,.center .sub{margin-left:auto;margin-right:auto}

.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin-top:52px;counter-reset:s}
.step{position:relative;background:#fff;border:1px solid var(--line);border-radius:var(--radius);padding:30px 26px;box-shadow:0 10px 30px rgba(15,23,42,.05)}
.step .num{position:absolute;top:22px;right:24px;font-size:56px;font-weight:800;line-height:1;color:var(--blueSoft)}
.step .ic{width:26px;height:26px;padding:13px;box-sizing:content-box;border-radius:16px;background:var(--blue);color:#fff;margin-bottom:20px;box-shadow:0 10px 20px rgba(29,78,216,.28)}
.step:nth-child(2) .ic{background:var(--orange2);box-shadow:0 10px 20px rgba(249,115,22,.3)}
.step:nth-child(3) .ic{background:#16A34A;box-shadow:0 10px 20px rgba(22,163,74,.28)}
.step h3{font-size:21px;margin-bottom:8px}
.step p{color:var(--ink2);font-size:16px}

.soft{background:var(--soft)}
.cats{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:48px}
.cat{background:#fff;border-radius:20px;padding:22px;border:1px solid var(--line);transition:transform .2s,box-shadow .2s}
.cat:hover{transform:translateY(-3px);box-shadow:0 16px 36px rgba(15,23,42,.08)}
.cat .ic{width:26px;height:26px;padding:12px;box-sizing:content-box;border-radius:15px;background:var(--blueSoft);color:var(--blue);margin-bottom:16px}
.cat h3{font-size:18px;margin-bottom:6px}
.cat p{font-size:14.5px;color:var(--muted);line-height:1.5}
.cat .pro{display:inline-flex;align-items:center;gap:5px;margin-top:12px;font-size:12px;font-weight:800;color:#15803D;background:#DCFCE7;border-radius:999px;padding:4px 10px}
.cat .pro .ic{width:13px;height:13px;padding:0;margin:0;background:none;color:inherit}
.cat.more{background:linear-gradient(135deg,var(--blue),#3B82F6);color:#fff;border:0;display:flex;flex-direction:column;justify-content:center}
.cat.more p{color:#DBEAFE}

.split{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center}
.price{position:relative;background:#fff;border-radius:28px;padding:38px;border:1px solid var(--line);box-shadow:0 30px 60px rgba(15,23,42,.1)}
.price .tag{display:inline-block;background:var(--orangeSoft);color:var(--orange);font-weight:800;font-size:13px;border-radius:999px;padding:5px 12px}
.price .amount{display:flex;align-items:flex-end;gap:10px;margin:18px 0 4px}
.price .amount b{font-size:72px;font-weight:800;letter-spacing:-.04em;line-height:.9}
.price .amount span{color:var(--muted);font-weight:700;padding-bottom:8px}
.price ul{list-style:none;padding:0;margin:24px 0 0;display:grid;gap:12px}
.price li{display:flex;gap:12px;align-items:flex-start;font-size:16px;color:var(--ink2)}
.price li .ic{width:16px;height:16px;padding:4px;box-sizing:content-box;border-radius:50%;background:#DCFCE7;color:#15803D;margin-top:2px}
.perks{display:grid;gap:22px;margin-top:30px}
.perk{display:flex;gap:16px}
.perk .ic{width:22px;height:22px;padding:11px;box-sizing:content-box;border-radius:14px;background:var(--blueSoft);color:var(--blue)}
.perk h3{font-size:18px;margin-bottom:4px}
.perk p{color:var(--ink2);font-size:16px}

.safety{display:flex;gap:18px;align-items:flex-start;background:#FFF7ED;border:1px solid #FED7AA;border-radius:var(--radius);padding:24px 26px;margin-top:56px}
.safety .ic{width:24px;height:24px;padding:11px;box-sizing:content-box;border-radius:14px;background:var(--orange2);color:#fff}
.safety b{display:block;font-size:17px;margin-bottom:4px}
.safety p{color:#7C2D12;font-size:16px}

.pros{background:radial-gradient(700px 400px at 100% 0,rgba(59,130,246,.35),rgba(59,130,246,0) 70%),var(--night);color:#fff;border-radius:32px;padding:64px 56px;display:grid;grid-template-columns:1.1fr .9fr;gap:48px;align-items:center}
.pros .kicker{color:#FDBA74}
.pros .sub{color:#CBD5E1}
.pros ul{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.pros li{display:flex;gap:14px;align-items:flex-start;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);border-radius:18px;padding:16px 18px}
.pros li .ic{color:#93C5FD;margin-top:2px}
.pros li b{display:block;font-size:16px}
.pros li span{color:#94A3B8;font-size:14.5px}
.pros .how{margin-top:28px;color:#CBD5E1;font-size:15px}
.pros .how b{color:#fff}

.faq{max-width:820px;margin:44px auto 0;display:grid;gap:12px}
.faq details{background:#fff;border:1px solid var(--line);border-radius:18px;padding:0 22px;transition:box-shadow .2s}
.faq details[open]{box-shadow:0 14px 30px rgba(15,23,42,.07)}
.faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:20px 0;font-weight:800;font-size:17px}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";flex:none;width:30px;height:30px;border-radius:50%;background:var(--blueSoft);color:var(--blue);display:grid;place-items:center;font-size:20px;font-weight:700;transition:transform .2s}
.faq details[open] summary::after{transform:rotate(45deg)}
.faq details p{color:var(--ink2);padding:0 0 20px;font-size:16px}

.final{text-align:center;background:linear-gradient(135deg,var(--blue),#3B82F6 60%,#60A5FA);color:#fff;border-radius:32px;padding:64px 28px;position:relative;overflow:hidden}
.final::after{content:"";position:absolute;width:420px;height:420px;border-radius:50%;background:rgba(255,255,255,.08);right:-120px;top:-160px}
.final .title{color:#fff;margin:0 auto}
.final .sub{color:#DBEAFE;margin:14px auto 0}
.final .stores{justify-content:center}
.final .store{background:#fff;color:var(--night)}

/* Pied de page */
footer{background:var(--night);color:#94A3B8;margin-top:96px;padding:56px 0 36px;font-size:15px}
footer .grid{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:32px}
.doc ul.list,.doc ol.list{color:var(--ink2);font-size:16.5px;margin:0 0 14px;padding-left:22px}
.doc .list li{margin:0 0 8px}
.doc .callout{display:flex;gap:16px;align-items:flex-start;background:var(--blueSoft);border:1px solid #C7D7FE;border-radius:var(--radius);padding:20px 22px;margin:26px 0}
.doc .callout .ic{width:22px;height:22px;padding:10px;box-sizing:content-box;border-radius:12px;background:var(--primary);color:#fff;flex:none}
.doc .callout b{display:block;margin-bottom:4px}.doc .callout p{margin:0}
.doc .safety{margin:0 0 26px}
.doc details{border-bottom:1px solid var(--line);padding:14px 0}.doc summary{font-weight:700;cursor:pointer}.doc details p{margin-top:10px}
.related a{display:block;padding:14px 18px;border:1px solid var(--line);border-radius:16px;margin:10px 0;text-decoration:none;font-weight:700;color:var(--ink)}
footer .word{font-size:24px}
footer .word b{color:#93C5FD}footer .word i{color:#FDBA74}
footer h4{color:#fff;font-size:14px;margin:0 0 12px;letter-spacing:.04em;text-transform:uppercase}
footer a{color:#CBD5E1;text-decoration:none;display:block;margin:6px 0}
footer a:hover{color:#fff}
footer .legal{border-top:1px solid rgba(255,255,255,.08);margin-top:36px;padding-top:22px;font-size:13px}

/* Pages juridiques */
.page-head{background:radial-gradient(700px 300px at 90% 0,#DCE7FF,rgba(220,231,255,0) 70%),var(--soft);padding:56px 0 44px;border-bottom:1px solid var(--line)}
.page-head h1{font-size:clamp(32px,4.5vw,46px)}
.page-head p{color:var(--muted);margin-top:10px}
.doc{max-width:800px;margin:0 auto;padding:44px 20px 0}
.doc nav.toc{background:var(--soft);border:1px solid var(--line);border-radius:18px;padding:18px 22px;margin-bottom:36px}
.doc nav.toc b{display:block;font-size:14px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:8px}
.doc nav.toc ol{margin:0;padding-left:20px;columns:2;column-gap:28px}
.doc nav.toc a{color:var(--ink2);text-decoration:none;font-size:15px;line-height:1.9}
.doc nav.toc a:hover{color:var(--blue)}
.doc h2{font-size:22px;margin:38px 0 12px;scroll-margin-top:90px}
.doc p{color:var(--ink2);margin:0 0 12px;font-size:16.5px}

@media (max-width:980px){
  .hero .wrap,.split,.pros{grid-template-columns:1fr}
  .visual{margin-top:8px}
  .cats{grid-template-columns:repeat(2,1fr)}
  .facts .wrap{grid-template-columns:repeat(2,1fr)}
  .pros{padding:44px 28px}
}
@media (max-width:760px){
  .nav{display:none}
  .top .btn{padding:10px 16px;font-size:14px}
  .hero .wrap{padding-top:40px;padding-bottom:52px}
  .steps{grid-template-columns:1fr}
  section.block{padding:68px 0}
  .chip{font-size:13px;padding:8px 12px}
  .chip.c1{left:0}.chip.c2,.chip.c3{display:none}
  .price{padding:28px}
  .price .amount b{font-size:60px}
  footer .grid{grid-template-columns:1fr}
  .doc nav.toc ol{columns:1}
}
@media (max-width:440px){
  .cats{grid-template-columns:1fr}
  .facts .wrap{grid-template-columns:1fr}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`;

const ARTICLES = articles({ B, icon, PRICE_MIN, PRICE_MAX });

// ---------- Gabarit commun ----------
const wordmark = '<span class="word"><b>dépan</b><i>live</i></span>';

function layout(current, title, description, body, jsonLd = null, { ogType = 'website', noindex = false } = {}) {
  const isHome = current === 'index.html';
  const h = (a) => (isHome ? a : `index.html${a}`);
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#1D4ED8">${noindex ? '\n<meta name="robots" content="noindex, follow">' : ''}
<link rel="canonical" href="${SITE_URL}/${isHome ? '' : current}">
<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${B}">
<meta property="og:locale" content="fr_FR">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE_URL}/${isHome ? '' : current}">
<meta property="og:image" content="${SITE_URL}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.png">
<link rel="apple-touch-icon" href="icon.png">
<link rel="preload" href="fonts/jakarta-800.ttf" as="font" type="font/ttf" crossorigin>
<style>${css}</style>${jsonLd ? `\n<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<div class="launch" role="status"><div class="wrap"><b>Lancement très bientôt</b><span>L’application ${B} est en cours de finalisation et ouvre très prochainement sur iPhone et Android.</span><a href="${h('#telecharger')}">Être prévenu</a></div></div>
<header class="top"><div class="wrap">
<a class="brand" href="index.html" aria-label="${B}, accueil"><img src="icon.png" alt="" width="38" height="38">${wordmark}</a>
<nav class="nav" aria-label="Menu">
<a href="${h('#comment')}">Comment ça marche</a>
<a href="${h('#domaines')}">Domaines</a>
<a href="${h('#tarif')}">Tarif</a>
<a href="${h('#artisans')}">Artisans</a>
<a href="${h('#faq')}">FAQ</a>
</nav>
<a class="btn btn-primary" href="${h('#telecharger')}">Télécharger</a>
</div></header>
<main>
${body}
</main>
<footer><div class="wrap">
<div class="grid">
<div>${wordmark}<p style="margin-top:14px;max-width:340px">Un pro vous guide en visio pour régler votre panne à la maison, sans attendre et sans frais de déplacement.</p></div>
<div><h4>${B}</h4><a href="${h('#comment')}">Comment ça marche</a><a href="${h('#tarif')}">Tarif</a><a href="${h('#artisans')}">Devenir intervenant</a><a href="mailto:${mail}">Nous écrire</a></div>
<div><h4>Conseils</h4>${ARTICLES.map((a) => `<a href="${a.file}">${esc(a.menu)}</a>`).join('')}</div>
<div><h4>Informations</h4>${PAGES.filter((p) => p.file !== 'index.html').map((p) => `<a href="${p.file}">${p.label}</a>`).join('')}</div>
</div>
<p class="legal">© ${new Date().getFullYear()} ${esc(COMPANY.legalName)} · ${B} est un service édité par ${esc(COMPANY.legalName)}, ${esc(COMPANY.address)}.</p>
</div></footer>
</body>
</html>
`;
}

// ---------- Accueil ----------
const CATS = [
  { i: 'flash', t: 'Électricité', d: 'Disjoncteur qui saute, prise ou lumière en panne.', pro: true },
  { i: 'fan', t: 'VMC', d: 'Bruit anormal, ventilation à l’arrêt, humidité.', pro: true },
  { i: 'plug', t: 'Borne de recharge', d: 'La voiture ne charge plus, voyant en défaut.', pro: true },
  { i: 'drop', t: 'Plomberie', d: 'Fuite, chasse d’eau, robinet, évacuation bouchée.' },
  { i: 'key', t: 'Menuiserie / serrurerie', d: 'Porte qui frotte, serrure bloquée, volet coincé.' },
  { i: 'hammer', t: 'Bricolage / montage', d: 'Meuble à monter, fixation, petits travaux.' },
  { i: 'washer', t: 'Électroménager', d: 'Lave-linge, lave-vaisselle, four : code d’erreur.' },
];

const FAQ = [
  ['Combien coûte une visio ?', `Chaque intervenant fixe son prix, entre ${PRICE_MIN} et ${PRICE_MAX} € TTC la visio de 15 minutes. Le prix est affiché avant de payer et vous ne payez que celui de l’intervenant qui prend votre demande, après l’appel. La visio est remboursée si vous signez le devis proposé, et rien n’est débité si aucun intervenant ne la réalise. Si le problème n’est pas réglé, signalez-le dans l’app : chaque cas est étudié et un remboursement est possible.`],
  ['Qui sont les intervenants ?', 'Des artisans vérifiés (SIRET contrôlé et assurance responsabilité civile professionnelle à jour, badge « Pro vérifié ») et des particuliers bricoleurs, clairement signalés. L’électricité, la VMC et les bornes de recharge sont réservées aux artisans vérifiés.'],
  ['Quand puis-je être aidé ?', 'Tout de suite si un intervenant est disponible, ou au créneau de votre choix. Si personne ne répond rapidement, vous pouvez choisir un créneau sans repayer, ou annuler sans frais.'],
  ['Faut-il un compte ?', 'Vous décrivez votre panne sans compte. La connexion (Apple, Google ou e-mail) n’est demandée qu’au moment du paiement, pour suivre votre demande.'],
  ['Et si un déplacement est nécessaire ?', 'L’artisan peut vous proposer un devis directement dans l’app. Vous le signez si vous le souhaitez, et la visio vous est alors remboursée.'],
  ['La visio est-elle enregistrée ?', 'Non. Le son et l’image transitent en direct et ne sont jamais enregistrés. Seuls le compte rendu et les photos que vous partagez sont conservés, les photos étant supprimées automatiquement au bout de 90 jours.'],
  ['Est-ce que c’est dangereux ?', 'L’intervenant ne vous fait faire que des gestes simples et sans risque. En cas d’odeur de brûlé, de gaz, de fumée ou d’étincelles, l’app vous oriente vers le 18 ou le 112 et aucune visio n’est proposée.'],
];

const home = `
<section class="hero"><div class="wrap">
<div>
<span class="pill"><span class="dot"></span>Bientôt disponible · dépannage en visio, 7 domaines</span>
<h1>Une panne&nbsp;? Un pro vous guide <em>en visio</em>.</h1>
<p class="lead">Montrez le problème avec votre téléphone : un intervenant vérifié vous dit quoi faire, en direct, en 15 minutes. Sans attendre un rendez-vous, sans frais de déplacement.</p>
<div class="cta"><a class="btn btn-primary" href="#telecharger">Télécharger l’app ${icon('arrow')}</a><a class="btn btn-ghost" href="#comment">Comment ça marche</a></div>
</div>
<div class="visual">
${phone}
<div class="chip c1">${icon('shield')}<span>Pro vérifié<small>SIRET + RC Pro contrôlés</small></span></div>
<div class="chip c2">${icon('euro')}<span>Prix affiché d’avance<small>débité après l’appel</small></span></div>
<div class="chip c3">${icon('pin')}<span>Sans déplacement<small>depuis chez vous</small></span></div>
</div>
</div></section>

<section class="facts" aria-label="L’essentiel"><div class="wrap">
<div class="fact">${icon('clock')}<span>15 min de visio<small>tout de suite ou sur créneau</small></span></div>
<div class="fact">${icon('euro')}<span>${PRICE_MIN} à ${PRICE_MAX} € TTC<small>prix fixé par l’intervenant</small></span></div>
<div class="fact">${icon('shield')}<span>Artisans vérifiés<small>SIRET et assurance contrôlés</small></span></div>
<div class="fact">${icon('doc')}<span>Compte rendu écrit<small>et devis si besoin</small></span></div>
</div></section>

<section class="block" id="comment"><div class="wrap center">
<span class="kicker">Comment ça marche</span>
<h2 class="title">Réglé en trois étapes, depuis votre canapé</h2>
<p class="sub">Pas besoin de savoir nommer la panne : vous montrez, l’intervenant vous guide.</p>
<div class="steps" style="text-align:left">
<div class="step"><span class="num">1</span>${icon('tool')}<h3>Décrivez la panne</h3><p>Choisissez le domaine et le symptôme, ajoutez une photo. Une minute suffit.</p></div>
<div class="step"><span class="num">2</span>${icon('video')}<h3>Visio de 15 minutes</h3><p>Un intervenant vous rejoint tout de suite ou au créneau choisi. Il voit ce que vous filmez et vous montre où agir à l’écran.</p></div>
<div class="step"><span class="num">3</span>${icon('doc')}<h3>Compte rendu et devis</h3><p>Vous recevez le diagnostic et les gestes à retenir. S’il faut intervenir, l’artisan vous propose un devis à signer dans l’app.</p></div>
</div>
</div></section>

<section class="block soft" id="domaines"><div class="wrap center">
<span class="kicker">Domaines</span>
<h2 class="title">Les pannes du quotidien, enfin simples</h2>
<p class="sub">Les domaines à risque sont réservés aux artisans « Pro vérifié ».</p>
<div class="cats" style="text-align:left">
${CATS.map((c) => `<div class="cat">${icon(c.i)}<h3>${c.t}</h3><p>${c.d}</p>${c.pro ? `<span class="pro">${icon('check')}Pro vérifié uniquement</span>` : ''}</div>`).join('\n')}
<div class="cat more"><h3>Et bientôt</h3><p>Chauffage et d’autres domaines arrivent. Dites-nous ce qui vous manque.</p></div>
</div>
</div></section>

<section class="block" id="tarif"><div class="wrap">
<div class="split">
<div>
<span class="kicker">Tarif</span>
<h2 class="title">Un prix clair, sans mauvaise surprise</h2>
<p class="sub">Vous payez la visio, pas le déplacement. Et si elle ne règle rien, dites-le-nous : chaque cas est étudié.</p>
<div class="perks">
<div class="perk">${icon('clock')}<div><h3>Plus besoin d’attendre</h3><p>Pour un disjoncteur à réarmer ou un code d’erreur, quelques minutes de visio évitent souvent des jours d’attente.</p></div></div>
<div class="perk">${icon('calendar')}<div><h3>Maintenant ou plus tard</h3><p>Visio immédiate si un intervenant est libre, ou créneau de votre choix.</p></div></div>
<div class="perk">${icon('shield')}<div><h3>Paiement sécurisé</h3><p>Apple Pay, Google Pay ou carte bancaire. Vos numéros de carte ne passent jamais par ${B}.</p></div></div>
</div>
</div>
<div class="price">
<span class="tag">Visio de 15 minutes</span>
<div class="amount"><b>${PRICE_MIN}–${PRICE_MAX} €</b><span>TTC</span></div>
<p style="color:var(--muted)">Chaque intervenant fixe son prix, affiché avant de payer. Débité seulement après l’appel, sans abonnement.</p>
<ul>
<li>${icon('check')}<span>Remboursée si vous signez le devis proposé</span></li>
<li>${icon('check')}<span>Rien n’est débité si aucun intervenant ne la réalise</span></li>
<li>${icon('check')}<span>Problème pas réglé ? Signalez-le, remboursement possible</span></li>
<li>${icon('check')}<span>Compte rendu écrit, téléchargeable en PDF</span></li>
</ul>
<a class="btn btn-primary" style="width:100%;margin-top:28px" href="#telecharger">Télécharger l’app</a>
</div>
</div>
<div class="safety">${icon('alert')}<div><b>Odeur de brûlé, de gaz, fumée ou étincelles ?</b><p>Quittez la pièce, coupez le courant si c’est possible sans danger et appelez le 18 ou le 112. ${B} ne remplace pas les secours.</p></div></div>
</div></section>

<section class="block" id="artisans" style="padding-top:0"><div class="wrap">
<div class="pros">
<div>
<span class="kicker">Artisans et bricoleurs</span>
<h2 class="title" style="color:#fff">Dépannez à distance, entre deux chantiers</h2>
<p class="sub">Rejoignez ${B} : vous recevez les demandes de vos domaines et vous aidez vos clients en visio, sans vous déplacer.</p>
<p class="how">Pour vous inscrire : téléchargez l’app, puis <b>Profil › Vous êtes artisan ou bricoleur ?</b> Inscription en quelques étapes, validée par notre équipe.</p>
<div class="cta"><a class="btn btn-orange" href="${esc(joinHref)}">Devenir intervenant ${icon('arrow')}</a></div>
</div>
<ul>
<li>${icon('flash')}<div><b>Des demandes qualifiées</b><span>Domaine, symptôme et photos avant d’accepter.</span></div></li>
<li>${icon('calendar')}<div><b>Vous choisissez quand</b><span>Disponible ou non en un geste, notifications à chaque demande.</span></div></li>
<li>${icon('doc')}<div><b>Devis signé dans l’app</b><span>Le compte rendu et le devis se font en quelques minutes.</span></div></li>
<li>${icon('shield')}<div><b>Badge « Pro vérifié »</b><span>Avec votre SIRET et votre attestation d’assurance.</span></div></li>
</ul>
</div>
</div></section>

<section class="block soft" id="faq"><div class="wrap center">
<span class="kicker">Questions fréquentes</span>
<h2 class="title">Tout ce qu’il faut savoir</h2>
<div class="faq" style="text-align:left">
${FAQ.map(([q, a], i) => `<details${i === 0 ? ' open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
</div>
</div></section>

<section class="block" id="telecharger" style="padding-bottom:0"><div class="wrap">
<div class="final">
<h2 class="title">La prochaine panne, réglez-la en visio</h2>
<p class="sub">${B} est en cours de finalisation et ouvre très bientôt sur iPhone et Android. Le lancement ne devrait plus tarder.</p>
${stores}
<p class="notify" style="color:#DBEAFE">Être prévenu du lancement : <a style="color:#fff" href="${esc(notifyHref)}">écrivez-nous</a></p>
</div>
</div></section>
`;

// ---------- Pages juridiques ----------
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function docPage(doc) {
  const toc = doc.sections.map((s) => `<li><a href="#${slug(s.title)}">${esc(s.title)}</a></li>`).join('');
  const sections = doc.sections
    .map((s) => `<h2 id="${slug(s.title)}">${esc(s.title)}</h2>\n${s.body.map((b) => `<p>${esc(b)}</p>`).join('\n')}`)
    .join('\n');
  return `<section class="page-head"><div class="wrap"><span class="kicker">Informations</span><h1>${esc(doc.title)}</h1><p>Application ${B} · version du ${esc(LEGAL_VERSION)}</p></div></section>
<div class="doc">${doc.sections.length > 4 ? `<nav class="toc" aria-label="Sommaire"><b>Sommaire</b><ol>${toc}</ol></nav>` : ''}
${sections}
</div>`;
}

const deletion = `<section class="page-head"><div class="wrap"><span class="kicker">Vos données</span><h1>Supprimer mon compte</h1><p>Application ${B}</p></div></section>
<div class="doc">
<h2>Depuis l’application</h2>
<p>Ouvrez ${B}, allez dans <b>Profil</b>, puis touchez <b>Supprimer mon compte</b> et confirmez. La suppression est immédiate.</p>
<h2>Sans l’application</h2>
<p>Écrivez à <a href="mailto:${esc(COMPANY.dpoEmail)}">${esc(COMPANY.dpoEmail)}</a> depuis l’adresse e-mail de votre compte, avec l’objet « Suppression de compte ». Nous la traitons sous un mois au plus.</p>
<h2>Ce qui est supprimé</h2>
<p>Votre compte, vos coordonnées, vos demandes, vos photos et vos notes sont effacés. Seules les pièces comptables (paiements, devis signés, factures) sont conservées en archive à accès restreint, pendant la durée imposée par la loi (10 ans).</p>
<p>Détails : <a href="confidentialite.html">politique de confidentialité</a>.</p>
</div>`;

const DESC = `Panne d’électricité, fuite, chauffage, électroménager ? Un artisan vérifié vous guide en visio en 15 min, sans déplacement. Prix affiché d’avance.`;
const HOME_LD = [
  { '@context': 'https://schema.org', '@type': 'Organization', name: COMPANY.brand, legalName: COMPANY.legalName, url: SITE_URL, logo: `${SITE_URL}/icon.png`, email: COMPANY.email },
  { '@context': 'https://schema.org', '@type': 'WebSite', name: COMPANY.brand, url: `${SITE_URL}/`, inLanguage: 'fr-FR' },
  {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: 'Dépannage à distance en visio',
    serviceType: 'Assistance au dépannage à domicile par visioconférence',
    provider: { '@type': 'Organization', name: COMPANY.brand, url: SITE_URL },
    areaServed: { '@type': 'Country', name: 'France' },
    offers: { '@type': 'AggregateOffer', priceCurrency: 'EUR', lowPrice: PRICE_MIN, highPrice: PRICE_MAX },
  },
  { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })) },
];
const html = {
  'index.html': layout('index.html', `Dépannage à distance en visio avec un artisan · ${COMPANY.brand}`, DESC, home, HOME_LD),
  'suppression-compte.html': layout('suppression-compte.html', `Supprimer mon compte · ${COMPANY.brand}`, `Comment supprimer votre compte ${COMPANY.brand} et vos données.`, deletion, null, { noindex: true }),
};
for (const p of PAGES.filter((p) => p.doc)) {
  const doc = LEGAL_DOCS[p.doc];
  html[p.file] = layout(p.file, `${doc.title} · ${COMPANY.brand}`, `${doc.title} de l’application ${COMPANY.brand}.`, docPage(doc), null, { noindex: true });
}

const frDate = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
for (const a of ARTICLES) {
  const others = ARTICLES.filter((o) => o !== a);
  const body = `<section class="page-head"><div class="wrap"><span class="kicker">Conseils · ${esc(a.kicker)}</span><h1>${esc(a.title)}</h1><p>Publié le ${frDate(a.published)} · ${a.readMinutes} min de lecture · par l’équipe ${B}</p></div></section>
<article class="doc">
${a.body}
<h2 id="faq">Questions fréquentes</h2>
${a.faq.map(([q, r]) => `<details><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join('\n')}
${others.length ? `<h2>Autres conseils</h2><div class="related">${others.map((o) => `<a href="${o.file}">${esc(o.title)}</a>`).join('')}</div>` : ''}
</article>`;
  const url = `${SITE_URL}/${a.file}`;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: a.title,
      description: a.description,
      datePublished: a.published,
      inLanguage: 'fr-FR',
      mainEntityOfPage: url,
      image: `${SITE_URL}/icon.png`,
      author: { '@type': 'Organization', name: COMPANY.brand, url: SITE_URL },
      publisher: { '@type': 'Organization', name: COMPANY.legalName, logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon.png` } },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: a.faq.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r } })),
    },
  ];
  html[a.file] = layout(a.file, `${a.title} · ${COMPANY.brand}`, a.description, body, jsonLd, { ogType: 'article' });
}

const todo = Object.entries(html).filter(([, h]) => /À COMPLÉTER|À VÉRIFIER/.test(h));
if (todo.length && !draft) {
  console.error('Textes incomplets ([À COMPLÉTER] / [À VÉRIFIER]) dans : ' + todo.map(([f]) => f).join(', '));
  console.error('Complète src/legal.ts (COMPANY) ou relance avec --draft pour un simple aperçu.');
  process.exit(1);
}

mkdirSync(join(out, 'fonts'), { recursive: true });
for (const [file, h] of Object.entries(html)) writeFileSync(join(out, file), h);
copyFileSync(join(root, 'assets/icon.png'), join(out, 'icon.png'));
copyFileSync(join(root, 'assets/favicon.png'), join(out, 'favicon.png'));
if (existsSync(join(root, 'assets/og.png'))) copyFileSync(join(root, 'assets/og.png'), join(out, 'og.png')); // image de partage (scripts/make-og.cjs)
// Panel administrateur (script SQL 17) : page statique, données réservées au compte admin par Supabase.
mkdirSync(join(out, 'admin'), { recursive: true });
copyFileSync(join(root, 'admin/index.html'), join(out, 'admin/index.html'));
writeFileSync(join(out, 'admin/.htaccess'), '<IfModule mod_headers.c>\nHeader set X-Robots-Tag "noindex, nofollow"\nHeader set X-Frame-Options "DENY"\n</IfModule>\n');
copyFileSync(join(root, 'node_modules/@supabase/supabase-js/dist/umd/supabase.js'), join(out, 'admin/supabase.js')); // même version que l'app, hébergée sur le site
// Police de la marque hébergée sur le site (pas de Google Fonts : aucune donnée envoyée à un tiers).
const fontDir = join(root, 'node_modules/@expo-google-fonts/plus-jakarta-sans');
for (const [w, name] of [['400', '400Regular'], ['700', '700Bold'], ['800', '800ExtraBold']]) {
  const src = join(fontDir, name, `PlusJakartaSans_${name}.ttf`);
  if (existsSync(src)) copyFileSync(src, join(out, 'fonts', `jakarta-${w}.ttf`));
  else console.warn(`Police absente (${src}) : lancer npm install. Le site utilisera la police du système.`);
}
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
    '<IfModule mod_expires.c>',
    'ExpiresActive On',
    'ExpiresByType font/ttf "access plus 1 year"',
    'ExpiresByType image/png "access plus 1 month"',
    '</IfModule>',
    '',
  ].join('\n'),
);
const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  join(out, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(html)
    .filter((f) => !html[f].includes('noindex'))
    .map((f) => `  <url><loc>${SITE_URL}/${f === 'index.html' ? '' : f}</loc><lastmod>${ARTICLES.find((a) => a.file === f)?.published ?? today}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`,
);
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: ${SITE_URL}/sitemap.xml\n`);
console.log(`site/ : ${Object.keys(html).length} pages${todo.length ? ' (BROUILLON : textes incomplets)' : ''}`);
