"""Точечная правка image44.png: замена '(LEX-01..LEX-06)' на '(LEX-01..LEX-07)'.

OCR нашёл надпись в [1214, 464] с уверенностью 0.84, распознав как
'(LEX-OL.LEX-06)'. Работаем по координатам напрямую, без повторного
угадывания по тексту.
"""
import io
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT = r"C:\Users\pasha\Desktop\program\img-extract"
PATH = os.path.join(OUT, "image44.png")

im = Image.open(PATH).convert('RGB')
W, H = im.size
print(f"изображение: {W}x{H}")

# Ищем область вокруг [1214, 464]: там текст LEX-01..LEX-06
# Сканируем не-белые пиксели в окрестности, чтобы найти точные границы строки
arr = np.array(im)
y_center, x_start = 464, 1214

# Ищем по вертикали: строка текста — там где много тёмных пикселей
band = arr[max(0, y_center-60):min(H, y_center+60), :, :]
dark_per_row = np.sum(np.any(band < 128, axis=2), axis=1)
rows = np.where(dark_per_row > 3)[0]
if len(rows) == 0:
    raise SystemExit("не нашёл тёмных пикселей в полосе")

# Берём непрерывный блок строк вокруг центра
y0_abs = max(0, y_center-60)
# Группируем строки в блоки
groups = []
cur = [rows[0]]
for r in rows[1:]:
    if r - cur[-1] <= 2:
        cur.append(r)
    else:
        groups.append(cur)
        cur = [r]
groups.append(cur)
# Блок, содержащий центр полосы
center_local = 60
target_group = min(groups, key=lambda g: abs((g[0]+g[-1])/2 - center_local))
ty0 = y0_abs + target_group[0]
ty1 = y0_abs + target_group[-1]
print(f"вертикальные границы текста: y={ty0}..{ty1} (высота {ty1-ty0})")

# Горизонтальные границы: в полосе ty0..ty1 ищем тёмные колонки
strip = arr[ty0:ty1+1, :, :]
dark_per_col = np.sum(np.any(strip < 128, axis=2), axis=0)
cols = np.where(dark_per_col > 0)[0]
# Берём блок вокруг x_start
near = cols[(cols >= x_start - 60) & (cols <= x_start + 320)]
if len(near) == 0:
    raise SystemExit("не нашёл текст горизонтально")
# Группируем колонки
cgroups = []
cur = [near[0]]
for c in near[1:]:
    if c - cur[-1] <= 12:   # пробелы внутри строки
        cur.append(c)
    else:
        cgroups.append(cur)
        cur = [c]
cgroups.append(cur)
# Блок, содержащий x_start
cb = min(cgroups, key=lambda g: abs(g[0] - x_start))
tx0, tx1 = cb[0], cb[-1]
print(f"горизонтальные границы: x={tx0}..{tx1} (ширина {tx1-tx0})")

# Закрашиваем и пишем новый текст
draw = ImageDraw.Draw(im)
th = ty1 - ty0
pad_y, pad_x = 4, 6
draw.rectangle([tx0 - pad_x, ty0 - pad_y, tx1 + pad_x, ty1 + pad_y], fill=(255, 255, 255))

NEW_TEXT = '(LEX-01..LEX-07)'
FONT_PATH = r"C:\Windows\Fonts\consola.ttf"

# Подбираем кегль под ширину исходной надписи
target_w = (tx1 - tx0) + 8
best = None
for size in range(th + 6, 6, -1):
    font = ImageFont.truetype(FONT_PATH, size)
    b = draw.textbbox((0, 0), NEW_TEXT, font=font)
    w = b[2] - b[0]
    if w <= target_w:
        best = (font, w, b)
        break
if not best:
    font = ImageFont.truetype(FONT_PATH, max(8, th - 4))
    b = draw.textbbox((0, 0), NEW_TEXT, font=font)
    best = (font, b[2]-b[0], b)

font, w, b = best
# Центрируем
x = tx0 - 4 + ((tx1 - tx0) + 8 - w) // 2
y = ty0 - 2 + (th - (b[3]-b[1])) // 2
draw.text((x, y), NEW_TEXT, fill=(0, 0, 0), font=font)

im.save(PATH)
print(f"заменено на {NEW_TEXT!r}, кегль {font.size}, ширина {w}")
