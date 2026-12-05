"""Merges the captured layers into 1920x1080 Store screenshots (run after capture.spec.ts)."""
import json, os
from PIL import Image, ImageDraw, ImageFilter

D = os.path.join(os.path.dirname(__file__), 'screenshots')
p = lambda n: os.path.join(D, n)

def scene(name):
    img = Image.open(p(f'.{name}-bg.png')).convert('RGBA').resize((1920, 1080))
    img.alpha_composite(Image.open(p(f'.{name}-overlay.png')).convert('RGBA').resize((1920, 1080)))
    if os.path.exists(p(f'.{name}-toolbar.png')):
        tb = Image.open(p(f'.{name}-toolbar.png')).convert('RGBA')
        b = json.load(open(p(f'.{name}-toolbar.json')))
        # Keep only the rounded toolbar itself (drop the window's 4px padding edge).
        pad = 4
        inner = tb.crop((pad, pad, tb.width - pad, tb.height - pad))
        mask = Image.new('L', inner.size, 0)
        r = min(inner.size) // 2 if min(inner.size) < 60 else 12
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, inner.width - 1, inner.height - 1], r, fill=255)
        shadow = Image.new('RGBA', img.size, (0, 0, 0, 0))
        ImageDraw.Draw(shadow).rounded_rectangle([b['x'] + pad, b['y'] + pad + 6, b['x'] + pad + inner.width, b['y'] + pad + inner.height + 6], r, fill=(0, 0, 0, 90))
        img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(10)))
        img.paste(inner, (b['x'] + pad, b['y'] + pad), mask)
    img.convert('RGB').save(p(f'{name}.png'))

for n in ['1-lesson', '2-meeting', '3-whiteboard']:
    scene(n)

bg = Image.open(p('.4-settings-bg.png')).convert('RGBA').resize((1920, 1080))
win = Image.open(p('.4-settings-window.png')).convert('RGBA')
x, y = (1920 - win.width) // 2, (1080 - win.height) // 2
shadow = Image.new('RGBA', bg.size, (0, 0, 0, 0))
ImageDraw.Draw(shadow).rounded_rectangle([x + 10, y + 24, x + win.width + 10, y + win.height + 24], 16, fill=(0, 0, 0, 150))
bg.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(22)))
mask = Image.new('L', win.size, 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, win.width - 1, win.height - 1], 14, fill=255)
bg.paste(win, (x, y), mask)
bg.convert('RGB').save(p('4-settings.png'))
for f in os.listdir(D):
    if f.startswith('.'):
        os.remove(p(f))
print('ok', sorted(f for f in os.listdir(D)))
