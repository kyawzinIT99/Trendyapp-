"""Every Trendy logo size, from the one master picture (the iPhone app icon).  python3 scripts/make-logo.py"""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter
import base64, io
root = Path(__file__).resolve().parent.parent; res = root / 'android/app/src/main/res'; ios = root / 'ios/App/App/Assets.xcassets'
master = Image.open(ios / 'AppIcon.appiconset/AppIcon-512@2x.png').convert('RGB'); N = master.width; GREEN = (10, 76, 57)

def feather(inner=.40, outer=.5):
    """Opaque in the middle and clear at the edge, so the picture melts into a green background."""
    m = Image.new('L', (256, 256)); m.putdata([max(0, min(255, int(255 * (outer - ((x / 255 - .5) ** 2 + (y / 255 - .5) ** 2) ** .5) / (outer - inner)))) for y in range(256) for x in range(256)]); return m
def tile(size, crop=.09, radius=.24):
    """Rounded square, slightly closer in, for top bars and tabs."""
    e = round(N * crop); im = master.crop((e, e, N - e, N - e)); k = 4; m = Image.new('L', (size * k, size * k)); ImageDraw.Draw(m).rounded_rectangle((0, 0, size * k - 1, size * k - 1), size * k * radius, fill=255)
    im = im.resize((size, size), Image.LANCZOS).convert('RGBA'); im.putalpha(m.resize((size, size), Image.LANCZOS)); return im
def on_green(w, h, size, inner=.40, outer=.5):
    im = Image.new('RGB', (w, h), GREEN); logo = master.resize((size, size), Image.LANCZOS); im.paste(logo, ((w - size) // 2, (h - size) // 2), feather(inner, outer).resize((size, size), Image.BICUBIC)); return im

(root / 'src/assets').mkdir(exist_ok=True)
tile(144).quantize(256, dither=Image.Dither.FLOYDSTEINBERG).save(root / 'src/assets/trendy-mark.png', optimize=True)
b = io.BytesIO(); tile(192).quantize(256).save(b, 'PNG', optimize=True)
(root / 'public/favicon.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><image width="192" height="192" href="data:image/png;base64,{base64.b64encode(b.getvalue()).decode()}"/></svg>\n')
tile(48).save(root / 'public/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
for n in (192, 512): master.resize((n, n), Image.LANCZOS).quantize(256).save(root / f'public/icon-{n}.png', optimize=True)
master.resize((180, 180), Image.LANCZOS).save(root / 'public/apple-touch-icon.png', optimize=True)
# Android shows only the middle two thirds of this layer, so the whole logo has to fit inside it.
for d, n in dict(mdpi=108, hdpi=162, xhdpi=216, xxhdpi=324, xxxhdpi=432).items(): on_green(n, n, round(n * .76), .42, .5).save(res / f'mipmap-{d}/ic_launcher_foreground.png', optimize=True)
# Opening screens: same size as before, without the dark square round the logo.
for p in [*res.glob('drawable*/splash.png'), *(ios / 'Splash.imageset').glob('*.png')]:
    w, h = Image.open(p).size; on_green(w, h, round(min(w, h) * .42)).save(p, optimize=True)
