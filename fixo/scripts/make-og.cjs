// Image de partage (Facebook, WhatsApp, LinkedIn, Google Discover) 1200 × 630 : assets/og.png.
// Lancer après make-site (utilise les polices de site/fonts) : node scripts/make-og.cjs
const { chromium } = require('playwright');
const path = require('path');
const root = path.join(__dirname, '..');
const f = (w) => `url(file://${path.join(root, 'site/fonts', `jakarta-${w}.ttf`)})`;
const html = `<!doctype html><html><head><style>
@font-face{font-family:J;font-weight:400;src:${f(400)}}@font-face{font-family:J;font-weight:700;src:${f(700)}}@font-face{font-family:J;font-weight:800;src:${f(800)}}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;font-family:J,sans-serif;background:#0B1B3F;color:#fff;padding:72px 80px;display:flex;flex-direction:column;justify-content:space-between;position:relative;overflow:hidden}
.glow{position:absolute;right:-160px;top:-160px;width:620px;height:620px;border-radius:50%;background:radial-gradient(circle,rgba(29,78,216,.55) 0%,rgba(29,78,216,0) 70%)}body>div:not(.glow){position:relative;z-index:1}
.logo{font-size:44px;font-weight:800;letter-spacing:-1px}.logo b{color:#60A5FA}.logo i{font-style:normal;color:#FB923C}
h1{font-size:74px;line-height:1.05;font-weight:800;letter-spacing:-2px;max-width:900px}h1 span{color:#FB923C}
p{font-size:30px;color:#CBD5E1;margin-top:22px}
.chips{display:flex;gap:14px}.chip{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:12px 24px;font-size:24px;font-weight:700}
</style></head><body><div class="glow"></div>
<div class="logo"><b>dépan</b><i>live</i></div>
<div><h1>Une panne ? Un pro vous guide <span>en visio.</span></h1><p>Artisans vérifiés · 15 minutes · sans déplacement</p></div>
<div class="chips"><span class="chip">Électricité</span><span class="chip">Plomberie</span><span class="chip">Chauffage</span><span class="chip">Électroménager</span></div>
</body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(root, 'assets/og.png') });
  await b.close();
  console.log('assets/og.png');
})();
