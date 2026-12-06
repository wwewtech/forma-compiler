"""Правильная правка image44: меняем ТОЛЬКО вторую строку, сохраняя первую.

Структура блока в оригинале (OCR, уверенность в скобках):
  x=1209..1420  y=429..458  h=29  «Вывод ошибки ЛА»      (0.49)
  x=1214..1418  y=464..490  h=26  «(LEX-01..LEX-06)»     (0.84)

Прошлая правка ошибочно закрасила обе строки и нарисовала одну крупную
(кегль 44 вместо нужного ~26). Здесь:
  • берём ОРИГИНАЛЬНОЕ изображение из резервной копии;
  • закрашиваем только вторую строку;
  • рисуем новую тем же кеглем, что у соседних блоков (h ≈ 26-28 px);
  • подбираем кегль по высоте И по ширине, чтобы не наехать на рамку.
"""
import io
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SRC = r"C:\Users\pasha\Desktop\program\img-orig\image44_orig.png"
DST = r"C:\Users\pasha\Desktop\program\img-fixed\image44.png"
os.makedirs(os.path.dirname(DST), exist_ok=True)

NEW_TEXT = '(LEX-01..LEX-07)'
FONT_PATH = r"C:\Windows\Fonts\consola.ttf"

# Точные границы второй строки из OCR (с небольшим запасом)
TY0, TY1 = 464, 490
TX0, TX1 = 1214, 1418
PAD = 2

im = Image.open(SRC).convert('RGB')
draw = ImageDraw.Draw(im)

# 1) Закрашиваем ТОЛЬКО вторую строку
draw.rectangle([TX0 - PAD, TY0 - PAD, TX1 + PAD, TY1 + PAD], fill=(255, 255, 255))

orig_h = TY1 - TY0          # 26 px — высота строки в оригинале
target_w = (TX1 - TX0) + 12  # 216 px — допускаем чуть шире исходной

# 2) Подбираем кегль: высота букв ≈ orig_h, ширина ≤ target_w
best = None
for size in range(orig_h + 4, 6, -1):
    font = ImageFont.truetype(FONT_PATH, size)
    b = draw.textbbox((0, 0), NEW_TEXT, font=font)
    w = b[2] - b[0]
    h = b[3] - b[1]
    if h <= orig_h + 1 and w <= target_w:
        best = (font, w, h, b)
        break

if best is None:
    font = ImageFont.truetype(FONT_PATH, max(8, orig_h - 6))
    b = draw.textbbox((0, 0), NEW_TEXT, font=font)
    best = (font, b[2]-b[0], b[3]-b[1], b)

font, w, h, b = best
print(f"кегль подобран: {font.size}, ширина текста {w} px (лимит {target_w}), высота {h} px (оригинал {orig_h})")

# 3) Центрируем в границах исходной строки
x = TX0 + ((TX1 - TX0) - w) // 2
y = TY0 + (orig_h - h) // 2 - b[1]
draw.text((x, y), NEW_TEXT, fill=(0, 0, 0), font=font)

print(f"текст нарисован в x={x}, y={y}")

im.save(DST)
print(f"сохранено: {DST}")

# 4) Контроль: первая строка не тронута
arr = np.array(im)
first_line = arr[429:459, 1209:1421]
dark_first = np.sum(np.any(first_line < 128, axis=2))
orig_arr = np.array(Image.open(SRC).convert('RGB'))
orig_first = orig_arr[429:459, 1209:1421]
orig_dark = np.sum(np.any(orig_first < 128, axis=2))
print(f"первая строка: тёмных пикселей {dark_first} (в оригинале {orig_dark}) — {'не тронута' if abs(dark_first-orig_dark) < 20 else 'ИЗМЕНЕНА'}")
