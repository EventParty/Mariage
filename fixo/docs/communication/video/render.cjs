// Rend disjoncteur.html en vidéo verticale 1080 × 1920, 30 i/s, avec deux « clac » sonores.
// Usage : node render.cjs [dossier_de_sortie] [--frames 0.7,5,12]  (images de contrôle seulement)
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const out = path.resolve(process.argv[2] || '.');
const fi = process.argv.indexOf('--frames');
const FPS = 30, DUR = 30;

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.join(__dirname, 'disjoncteur.html'));
  await p.evaluate(() => document.fonts.ready);
  if (fi > 0) {
    for (const t of process.argv[fi + 1].split(',').map(Number)) {
      await p.evaluate((t) => window.render(t), t);
      await p.screenshot({ path: path.join(out, `frame-${t}.png`) });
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
  await b.close();
  // Son : deux « clac » (bruit bref filtré) à 0,6 s et 19,1 s, silence ailleurs.
  const clac = 'anoisesrc=d=0.09:c=brown:a=0.9,highpass=f=900,afade=t=out:st=0:d=0.09';
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error',
    '-framerate', String(FPS), '-i', path.join(dir, 'f%04d.jpg'),
    '-f', 'lavfi', '-t', String(DUR), '-i', 'anullsrc=r=44100:cl=stereo',
    '-f', 'lavfi', '-i', clac, '-f', 'lavfi', '-i', clac,
    '-filter_complex', '[2]adelay=600|600[c1];[3]adelay=19100|19100[c2];[1][c1][c2]amix=inputs=3:duration=first:normalize=0[a]',
    '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'medium',
    '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-t', String(DUR),
    path.join(out, 'depanlive-tiktok-disjoncteur.mp4')]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('Vidéo : ' + path.join(out, 'depanlive-tiktok-disjoncteur.mp4'));
})();
