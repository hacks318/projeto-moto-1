from PIL import Image
import sys, os
src, out, x, y, w, h = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6])
im = Image.open(src)
c = im.crop((x, y, x + w, y + h))
sc = float(sys.argv[7]) if len(sys.argv) > 7 else 1.8
c = c.resize((int(w * sc), int(h * sc)), Image.LANCZOS)
c.save(out)
print('ok', c.size)
