// Rend disjoncteur.html en vidéo verticale 1080 × 1920, 30 i/s, avec deux « clac » sonores.
// Usage : node render.cjs [dossier_de_sortie] [--src appli.html] [--frames 0.7,5,12]  (images de contrôle seulement)
// Sons : window.VIDEO.sounds = [secondes…] (un « clac » à chaque instant) ; disjoncteur.html : 0,6 s et 19,1 s.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const out = path.resolve(process.argv[2] || '.');
const fi = process.argv.indexOf('--frames');
const si = process.argv.indexOf('--src');
const SRC = si > 0 ? process.argv[si + 1] : 'disjoncteur.html';
let NAME = SRC === 'disjoncteur.html' ? 'depanlive-tiktok-disjoncteur' : 'depanlive-tiktok-' + SRC.replace(/\.html.*$/, '');
const FPS = 30;
let DUR = 30;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const [file, query] = SRC.split('?');
  await p.goto('file://' + path.join(__dirname, file) + (query !== undefined ? '?' + query : ''));
  await p.evaluate(() => document.fonts.ready);
  const meta = await p.evaluate(() => window.VIDEO || {});
  if (meta.duration) DUR = meta.duration;
  if (meta.name) NAME = meta.name;
  if (fi > 0) {
    for (const t of process.argv[fi + 1].split(',').map(Number)) {
      await p.evaluate((t) => window.render(t), t);
      await p.screenshot({ path: path.join(out, `${NAME}-frame-${t}.png`) });
    }
    await b.close();
    return;
  }
  const dir = path.join(out, 'frames');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < FPS * DUR; i++) {
    await p.evaluate((t) => window.render(t), i / FPS);
    await p.screenshot({ path: path.join(dir, `f${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  const sounds = await p.evaluate(() => (window.VIDEO && window.VIDEO.sounds) || [0.6, 19.1]);
  await b.close();
  // Son : deux « clac » (bruit bref filtré) à 0,6 s et 19,1 s, silence ailleurs.
  const clac = 'anoisesrc=d=0.09:c=brown:a=0.9,highpass=f=900,afade=t=out:st=0:d=0.09';
  const out_ = path.join(out, NAME + '.mp4');
  const args = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%04d.jpg'),
    '-f', 'lavfi', '-t', String(DUR), '-i', 'anullsrc=r=44100:cl=stereo'];
  sounds.forEach(() => args.push('-f', 'lavfi', '-i', clac));
  const delays = sounds.map((s, i) => `[${i + 2}]adelay=${Math.round(s * 1000)}|${Math.round(s * 1000)}[c${i}]`);
  const mix = `[1]${sounds.map((_, i) => `[c${i}]`).join('')}amix=inputs=${sounds.length + 1}:duration=first:normalize=0[a]`;
  args.push('-filter_complex', [...delays, mix].join(';'), '-map', '0:v', '-map', '[a]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-t', String(DUR), out_);
  execFileSync('ffmpeg', args);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('Vidéo : ' + path.join(out, NAME + '.mp4'));
})();
