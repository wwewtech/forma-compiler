"""Правка надписей LEX на блок-схемах: Рис. 4.1 = image44, Рис. 4.3 = image46.

Координаты найдены OCR (EasyOCR):
  image44.png: '(LEX-01..LEX-06)' в [1214, 464]
  image46.png: 'ER (LEX-06)'      в [1350, 316]

Стратегия: закрашиваем найденную область белым, рисуем новый текст тем же
кеглем и стилем. Шрифт подбираем по высоте исходного текста, чтобы
не выйти за габариты блока и не сместить линии.
"""
import io
import os
import numpy as np
import easyocr
from PIL import Image, ImageDraw, ImageFont

OUT = r"C:\Users\pasha\Desktop\program\img-extract"
os.makedirs(OUT, exist_ok=True)

reader = easyocr.Reader(['en'], gpu=False, verbose=False)

# Для каждого изображения: что заменить
JOBS = [
    ('image44.png', 'LEX-01', 'LEX-01..LEX-06', 'LEX-01..LEX-07'),
    ('image46.png', 'ER (LEX', 'ER (LEX-06)', 'ER (LEX-06/07)'),
]

# Ищем доступный шрифт
FONT_CANDIDATES = [
    r"C:\Windows\Fonts\consola.ttf",
    r"C:\Windows\Fonts\arial.ttf",
    r"C:\Windows\Fonts\times.ttf",
    r"C:\Windows\Fonts\calibri.ttf",
]
FONT_PATH = next((f for f in FONT_CANDIDATES if os.path.exists(f)), None)
print(f"шрифт: {FONT_PATH}")

log = io.StringIO()

for filename, search_prefix, old_text, new_text in JOBS:
    path = os.path.join(OUT, filename)
    im = Image.open(path).convert('RGB')
    res = reader.readtext(path, detail=1)

    # Ищем бокс с нужным текстом
    target = None
    for bbox, text, conf in res:
        t = text.replace(' ', '').upper()
        if 'LEX' in t and search_prefix.replace(' ', '').upper()[:7] in t:
            target = (bbox, text, conf)
            break

    if not target:
        log.write(f"\n{filename}: НЕ НАЙДЕН '{search_prefix}'\n")
        for bbox, text, conf in res:
            if 'LEX' in text.upper():
                log.write(f"   кандидат: {text!r} conf={conf:.2f}\n")
        continue

    bbox, found_text, conf = target
    xs = [p[0] for p in bbox]
    ys = [p[1] for p in bbox]
    x0, x1 = int(min(xs)), int(max(xs))
    y0, y1 = int(min(ys)), int(max(ys))
    h = y1 - y0
    log.write(f"\n{filename}: найден {found_text!r} conf={conf:.2f}\n")
    log.write(f"  бокс: x={x0}..{x1}, y={y0}..{y1}, высота={h}\n")

    # Закрашиваем область с запасом 3 px
    draw = ImageDraw.Draw(im)
    pad = 3
    draw.rectangle([x0 - pad, y0 - pad, x1 + pad, y1 + pad], fill=(255, 255, 255))

    # Подбираем кегль: высота прописных ≈ 0.7 от кегля
    best = None
    for size in range(h + 2, max(6, h - 8), -1):
        try:
            font = ImageFont.truetype(FONT_PATH, size)
            bbox_t = draw.textbbox((0, 0), new_text, font=font)
            tw = bbox_t[2] - bbox_t[0]
            th = bbox_t[3] - bbox_t[1]
            if tw <= (x1 - x0) + 30:
                best = (font, tw, th)
                break
        except Exception:
            continue

    if not best:
        font = ImageFont.truetype(FONT_PATH, max(8, h - 2))
        bbox_t = draw.textbbox((0, 0), new_text, font=font)
        best = (font, bbox_t[2] - bbox_t[0], bbox_t[3] - bbox_t[1])

    font, tw, th = best
    # Центрируем по вертикали относительно исходной строки
    ty = y0 + (h - th) // 2 - 2
    draw.text((x0, ty), new_text, fill=(0, 0, 0), font=font)

    im.save(path)
    log.write(f"  заменено на {new_text!r}, кегль~{font.size}, ширина текста {tw}\n")

with open(r"C:\Users\pasha\Desktop\program\fix-lex-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
print(log.getvalue())
