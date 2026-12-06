"""Проверка: Рис. 4.1 с двумя строками и число страниц."""
import io
import os
import numpy as np
import pymupdf
import easyocr
from PIL import Image

PDF = r"C:\Users\pasha\Desktop\program\final-pdf\ready2_final.pdf"
OUT = r"C:\Users\pasha\Desktop\program\pdf-check"
os.makedirs(OUT, exist_ok=True)

doc = pymupdf.open(PDF)
print(f"страниц: {doc.page_count}")
out = io.StringIO()
print(f"страниц: {doc.page_count}", file=out)

# Рендерим стр. 45 (Рис. 4.1)
page = doc[44]
pix = page.get_pixmap(dpi=200)
path = os.path.join(OUT, 'p45.png')
pix.save(path)
doc.close()

reader = easyocr.Reader(['en'], gpu=False, verbose=False)
res = reader.readtext(path, detail=1)

print("\n=== РИС. 4.1: блоки ошибок ===")
blocks = []
for bbox, text, conf in res:
    xs = [p[0] for p in bbox]; ys = [p[1] for p in bbox]
    x0 = int(min(xs)); y0 = int(min(ys)); y1 = int(max(ys))
    if x0 > 900 and y1 > 300:
        blocks.append((y0, y1, x0, text, conf))
        print(f"  y={y0}..{y1} h={y1-y0} x={x0}  {text!r} conf={conf:.2f}")

with open(r"C:\Users\pasha\Desktop\program\check-final.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
