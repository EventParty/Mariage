"""Génère l'icône (proposition A : « dé » bleu + orange sur blanc), l'icône adaptative Android
et l'image de l'écran de démarrage (logo « dépanvisio ») dans assets/.
Usage : python3 scripts/make-icons.py   (depuis le dossier fixo/, après npm install)."""
from PIL import Image, ImageDraw, ImageFont
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = os.path.join(ROOT, 'node_modules/@expo-google-fonts/plus-jakarta-sans/800ExtraBold/PlusJakartaSans_800ExtraBold.ttf')
A = os.path.join(ROOT, 'assets')
BLUE, ORANGE, WHITE = '#1D4ED8', '#EA580C', '#FFFFFF'
N = 1024
SPACING = -0.04  # letterSpacing -1 à 26 px ≈ -0,04 em, comme le logo de l'app


def draw_runs(img, runs, size, scale_box=None, dy=0):
    """Dessine des morceaux de texte côte à côte, centrés sur leur encre."""
    f = ImageFont.truetype(FONT, size)
    d = ImageDraw.Draw(img)
    W, H = img.size
    sp = SPACING * size
    widths = [d.textlength(t, font=f) for t, _ in runs]
    # encre totale : on dessine à blanc pour mesurer
    probe = Image.new('L', img.size, 0)
    pd = ImageDraw.Draw(probe)
    x = 0
    for (t, _), w in zip(runs, widths):
        pd.text((x, 0), t, font=f, fill=255)
        x += w + sp
    l, t, r, b = probe.getbbox()
    ox = (W - (r - l)) / 2 - l
    oy = (H - (b - t)) / 2 - t + dy
    x = ox
    for (txt, col), w in zip(runs, widths):
        d.text((x, oy), txt, font=f, fill=col)
        x += w + sp


def fit_size(runs, max_w, max_h, start=900):
    """Plus grande taille de police dont l'encre tient dans max_w × max_h."""
    size = start
    while size > 10:
        f = ImageFont.truetype(FONT, size)
        probe = Image.new('L', (4000, 2000), 0)
        pd = ImageDraw.Draw(probe)
        x = 0
        for t, _ in runs:
            pd.text((x, 300), t, font=f, fill=255)
            x += pd.textlength(t, font=f) + SPACING * size
        l, t_, r, b = probe.getbbox()
        if r - l <= max_w and b - t_ <= max_h:
            return size
        size -= 4
    return size


DE = [('d', BLUE), ('é', ORANGE)]

# Icône iOS / générale : 1024², sans transparence (exigence Apple). « dé » ≈ 58 % de la largeur.
icon = Image.new('RGB', (N, N), WHITE)
draw_runs(icon, DE, fit_size(DE, N * 0.58, N * 0.62))
icon.save(os.path.join(A, 'icon.png'))

# Android adaptatif : le masque peut être un cercle → contenu dans la zone sûre (≈ 60 %).
fg = Image.new('RGBA', (N, N), (0, 0, 0, 0))
draw_runs(fg, DE, fit_size(DE, N * 0.46, N * 0.50))
fg.save(os.path.join(A, 'android-icon-foreground.png'))
Image.new('RGBA', (N, N), WHITE).save(os.path.join(A, 'android-icon-background.png'))
mono = Image.new('RGBA', (N, N), (0, 0, 0, 0))
draw_runs(mono, [('d', WHITE), ('é', WHITE)], fit_size(DE, N * 0.46, N * 0.50))
mono.save(os.path.join(A, 'android-icon-monochrome.png'))

# Écran de démarrage : logo « dépanvisio » sur fond transparent (le fond blanc est réglé dans app.json).
LOGO = [('dépan', BLUE), ('visio', ORANGE)]
splash = Image.new('RGBA', (1200, 400), (0, 0, 0, 0))
draw_runs(splash, LOGO, fit_size(LOGO, 1140, 380))
splash = splash.crop(splash.getbbox())
pad = 24
canvas = Image.new('RGBA', (splash.width + 2 * pad, splash.height + 2 * pad), (0, 0, 0, 0))
canvas.paste(splash, (pad, pad), splash)
canvas.save(os.path.join(A, 'splash-icon.png'))

# Android 12+ découpe l'image de démarrage en cercle : on y met le « dé » de l'icône (le logo large serait rogné).
sa = Image.new('RGBA', (N, N), (0, 0, 0, 0))
draw_runs(sa, DE, fit_size(DE, N * 0.56, N * 0.60))
sa.save(os.path.join(A, 'splash-icon-android.png'))

# Favicon (web)
icon.resize((48, 48), Image.LANCZOS).save(os.path.join(A, 'favicon.png'))
print('icônes générées dans', A)
