import io, os, glob
bad = []
for p in glob.glob(r"C:\Users\pasha\Desktop\program\*.md") + glob.glob(r"C:\Users\pasha\Desktop\program\docs\*.md") + glob.glob(r"C:\Users\pasha\Desktop\program\.github\**\*.md", recursive=True):
    raw = open(p, 'rb').read()
    try:
        t = raw.decode('utf-8')
    except UnicodeDecodeError as e:
        bad.append((p, "не UTF-8: " + str(e)))
        continue
    # Признак двойного перекодирования: кириллица как «Р Р°Р·Р±РѕСЂ»
    if 'Р Р°Р·Р±РѕСЂ' in t or 'РїСЂРёРІРµРґ' in t or '\ufffd' in t:
        bad.append((p, "битая кодировка"))
print("проверено файлов:", len(glob.glob(r"C:\Users\pasha\Desktop\program\*.md")) + len(glob.glob(r"C:\Users\pasha\Desktop\program\docs\*.md")))
if bad:
    for p, why in bad:
        print("  ПРОБЛЕМА:", os.path.relpath(p, r"C:\Users\pasha\Desktop\program"), "—", why)
else:
    print("  все файлы в UTF-8, двойного перекодирования нет")
