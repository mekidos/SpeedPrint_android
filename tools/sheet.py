# contact sheet: python tools/sheet.py out.jpg cols label1=file1 label2=file2 ...
import sys
from PIL import Image, ImageDraw, ImageFont
out, cols, items = sys.argv[1], int(sys.argv[2]), [a.split('=', 1) for a in sys.argv[3:]]
import os
crop = [float(v) for v in os.environ.get('CROP', '0,0,1,1').split(',')]
def load(f):
    im = Image.open(f).convert('RGB'); W, Hh = im.size
    return im.crop((int(crop[0] * W), int(crop[1] * Hh), int(crop[2] * W), int(crop[3] * Hh)))
ims = [(l, load(f)) for l, f in items]
w = int(os.environ.get('TILE', '380')); h = int(ims[0][1].height * w / ims[0][1].width); top = 34
rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (w + 10) + 10, rows * (h + top + 10) + 10), (24, 24, 30))
d = ImageDraw.Draw(sheet)
try: font = ImageFont.truetype('segoeuib.ttf', 20)
except Exception: font = ImageFont.load_default()
for i, (l, im) in enumerate(ims):
    x = 10 + (i % cols) * (w + 10); y = 10 + (i // cols) * (h + top + 10)
    d.text((x + 4, y + 4), l, fill=(255, 220, 140), font=font)
    sheet.paste(im.resize((w, h), Image.LANCZOS), (x, y + top))
sheet.save(out, quality=88)
print('saved', out)
