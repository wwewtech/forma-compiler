"""Замена image44.png и image46.png внутри ready2_final.docx на исправленные.

Работаем через zipfile: docx — это ZIP-архив. Заменяем байты конкретных
файлов в word/media/, не пересобирая документ (это сохраняет всё
остальное: стили, картинки, оглавление).
"""
import io
import os
import shutil
import zipfile

DOCX = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
IMG_DIR = r"C:\Users\pasha\Desktop\program\img-extract"
TMP = DOCX + ".tmp"

REPLACE = {
    'word/media/image44.png': os.path.join(IMG_DIR, 'image44.png'),  # Рис. 4.1
    'word/media/image46.png': os.path.join(IMG_DIR, 'image46.png'),  # Рис. 4.3
}

log = io.StringIO()

with zipfile.ZipFile(DOCX, 'r') as zin:
    items = zin.infolist()
    log.write(f"файлов в docx: {len(items)}\n")
    with zipfile.ZipFile(TMP, 'w', zipfile.ZIP_DEFLATED) as zout:
        for item in items:
            data = zin.read(item.filename)
            if item.filename in REPLACE:
                new_data = open(REPLACE[item.filename], 'rb').read()
                log.write(f"  {item.filename}: {len(data)} -> {len(new_data)} байт\n")
                data = new_data
            zout.writestr(item, data)

shutil.move(TMP, DOCX)
log.write(f"Сохранено: {DOCX}\n")
log.write(f"Размер: {os.path.getsize(DOCX)/1024/1024:.2f} МБ\n")

with open(r"C:\Users\pasha\Desktop\program\step3-log.txt", "w", encoding="utf-8") as f:
    f.write(log.getvalue())
print(log.getvalue())
