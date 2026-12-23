"""python3 sheet.py <frames dir> <out.png> <columns> <thumb width>: labelled contact sheet."""
import sys, glob, os
from PIL import Image, ImageDraw
d, out, c, w = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
fs = [f for f in sorted(glob.glob(d + '/*.jpg')) if '_' not in os.path.basename(f) or f.endswith('_0.jpg')]
i0 = Image.open(fs[0]); h = i0.height * w // i0.width
s = Image.new('RGB', ((w + 6) * c, (h + 20) * ((len(fs) + c - 1) // c)), (120, 120, 130)); dr = ImageDraw.Draw(s)
for k, f in enumerate(fs):
    x, y = k % c * (w + 6), k // c * (h + 20); s.paste(Image.open(f).resize((w, h)), (x, y + 14)); n = int(os.path.basename(f)[:5]); dr.text((x + 2, y + 1), f'{n}  {n/60:.2f}s', fill='white')
s.save(out)
