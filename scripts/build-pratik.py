"""Makes the site's pictures of Pratik from one cut-out drawing (transparent PNG).
   python3 scripts/build-pratik.py cutout.png
The cut-out itself is not in the repo. Only the three pictures the site uses are."""
import sys
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'assets' / 'pratik'
YELLOW = '#FFD400'
im = Image.open(sys.argv[1]).convert('RGBA')
OUT.mkdir(parents=True, exist_ok=True)

def on_yellow(box, size, name, quality=86):
    bg = Image.new('RGB', (box[2] - box[0], box[3] - box[1]), YELLOW)
    part = im.crop(box); bg.paste(part, mask=part.split()[3])
    bg.resize(size, Image.LANCZOS).save(OUT / name, quality=quality, method=6)

# Head to waistband, see-through: stands behind the black card in the homepage banner.
left, _, right, _ = im.getbbox()
hero = im.crop((left, 318, right, 1640))
hero.resize((760, round(760 * hero.height / hero.width)), Image.LANCZOS).save(OUT / 'hero.webp', quality=86, method=6)
on_yellow((256, 210, 1496, 1760), (880, 1100), 'portrait.webp')   # coach section and About
on_yellow((520, 280, 1260, 1020), (256, 256), 'face.webp')        # small round picture
