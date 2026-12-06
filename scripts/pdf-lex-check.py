"""Проверка Рис. 4.1 и 4.3 в PDF: рендерим страницы и ищем LEX."""
import io, os
import pymupdf, easyocr
import numpy as np
from PIL import Image

PDF = r"C:\Users\pasha\Desktop\program\final-pdf\ready2_final.pdf"
OUT = r"C:\Users\pasha\Desktop\program\pdf-pages"
os.makedirs(OUT, exist_ok=True)
doc = pymupdf.open(PDF)
out = io.StringIO()

# Рис. 4.1 на стр 45, Рис. 4.3 на стр 47
for pno in [44, 46]:
    page = doc[pno]
    pix = page.get_pixmap(dpi=200)
    path = os.path.join(OUT, f"page{pno+1}.png")
    pix.save(path)
    print(f"стр {pno+1}: {pix.width}x{pix.height}", file=out)
doc.close()

# OCR страниц
reader = easyocr.Reader(['en'], gpu=False, verbose=False)
for pno in [45, 47]:
    path = os.path.join(OUT, f"page{pno}.png")
    print(f"\n=== СТРАНИЦА {pno} (Рис. 4.{1 if pno==45 else 3}) ===", file=out)
    res = reader.readtext(path, detail=1)
    for bbox, text, conf in res:
        if 'LEX' in text.upper():
            print(f"  {text!r} conf={conf:.2f}", file=out)

with open(r"C:\Users\pasha\Desktop\program\pdf-lex-check.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
