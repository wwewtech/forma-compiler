from PIL import Image
import os, glob
d = r"C:\Users\pasha\Desktop\program\shots\figures"
out = []
for f in sorted(glob.glob(os.path.join(d, "*.png"))):
    im = Image.open(f)
    px = im.size[0] * im.size[1]
    out.append((os.path.basename(f), im.size, os.path.getsize(f), px))
for name, size, sz, px in out:
    print(f"{name:32s} {size[0]:5d}x{size[1]:4d}  {sz/1024:6.0f} КБ  {px/1e6:.1f} Мпикс")
print(f"\nвсего: {len(out)} файлов")
