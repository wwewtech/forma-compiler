"""Подстановка исправленного image44.png в ready2_final.docx."""
import io
import os
import shutil
import zipfile

DOCX = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
NEW_IMG = r"C:\Users\pasha\Desktop\program\img-fixed\image44.png"
TMP = DOCX + ".tmp"

log = io.StringIO()
old_size = new_size = 0

with zipfile.ZipFile(DOCX, 'r') as zin:
    items = zin.infolist()
    with zipfile.ZipFile(TMP, 'w', zipfile.ZIP_DEFLATED) as zout:
        for item in items:
            data = zin.read(item.filename)
            if item.filename == 'word/media/image44.png':
                old_size = len(data)
                data = open(NEW_IMG, 'rb').read()
                new_size = len(data)
                log.write(f"image44.png: {old_size} -> {new_size} байт\n")
            zout.writestr(item, data)

shutil.move(TMP, DOCX)
log.write(f"Сохранено: {DOCX} ({os.path.getsize(DOCX)/1024/1024:.2f} МБ)\n")
print(log.getvalue())
