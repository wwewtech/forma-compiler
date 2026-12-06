"""Проверка ready2.docx: есть ли исправления из веб-проекта."""
import io, zipfile, hashlib
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready2.docx"
doc = Document(PATH)
out = io.StringIO()

out.write("=== МЕТАДАННЫЕ ===\n")
cp = doc.core_properties
print(f"создан:    {cp.created}", file=out)
print(f"изменён:   {cp.modified}", file=out)
print(f"автор:     {cp.author}", file=out)
print(f"заголовок: {cp.title}", file=out)

# 1. Приложение А — старый или новый код
all_text = "\n".join(p.text for p in doc.paragraphs)
out.write("\n=== ПРИЛОЖЕНИЕ А: старый код? ===\n")
old = ['validateNumberLiteral', 'runLexer', 'compileModelLanguage', '/^[01]+B$/']
new = ['binarySearchLexeme', 'formatTnMachineRepresentation', 'compileAndRun', 'tokenize']
for pat in old:
    print(f"  СТАРЫЙ {pat:32s} {all_text.count(pat)}", file=out)
for pat in new:
    print(f"  новый  {pat:32s} {all_text.count(pat)}", file=out)

# 2. Дубли подписей внутри заглушек
out.write("\n=== ЗАГЛУШКИ: сколько абзацев ===\n")
for idx in range(13, 24):
    t = doc.tables[idx]
    cell = t.rows[0].cells[0]
    paras = [p.text.strip() for p in cell.paragraphs if p.text.strip()]
    print(f"  #{idx}: {len(paras)} абзацев {paras[:2]}", file=out)

# 3. Диаграммы: сколько PNG и есть ли отличия от ready.docx
out.write("\n=== ИЗОБРАЖЕНИЯ ===\n")
with zipfile.ZipFile(PATH) as z:
    m2 = sorted([n for n in z.namelist() if n.startswith('word/media/') and n.endswith('.png')])
    print(f"  PNG в ready2: {len(m2)}", file=out)

with zipfile.ZipFile(r"C:\Users\pasha\Desktop\program\ready.docx") as z1, zipfile.ZipFile(PATH) as z2:
    m1 = sorted([n for n in z1.namelist() if n.startswith('word/media/') and n.endswith('.png')])
    same = diff = 0
    for a, b in zip(m1, m2):
        if hashlib.sha256(z1.read(a)).hexdigest() == hashlib.sha256(z2.read(b)).hexdigest():
            same += 1
        else:
            diff += 1
    print(f"  одинаковых с ready.docx: {same}, различающихся: {diff}", file=out)

with open(r"C:\Users\pasha\Desktop\program\r2-verify.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
