import zipfile, os
DOCX = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
out = r"C:\Users\pasha\Desktop\program\img-work"
os.makedirs(out, exist_ok=True)
with zipfile.ZipFile(DOCX) as z:
    for n in ['image38.png', 'image58.png']:
        data = z.read(f'word/media/{n}')
        p = os.path.join(out, n)
        open(p, 'wb').write(data)
        print(f"  {n}: {len(data)} байт")
