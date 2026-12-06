"""Полный листинг Приложения А: от 580 до конца или до следующего Heading."""
import io
from docx import Document

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
doc = Document(PATH)
out = io.StringIO()

# Находим границы листинга
start = end = None
for i, p in enumerate(doc.paragraphs):
    if p.text.strip() == 'Приложение А':
        start = i
    if start is not None and i > start:
        if p.style.name.startswith('Heading'):
            end = i
            break
print(f"Приложение А: параграфы {start}..{end if end else len(doc.paragraphs)-1}", file=out)

# Первый и последний абзац листинга
code_paras = []
for i in range(start+1, end if end else len(doc.paragraphs)):
    p = doc.paragraphs[i]
    if p.runs and p.runs[0].font.name == 'Courier New':
        code_paras.append((i, p.text))
print(f"абзацев с Courier New: {len(code_paras)}", file=out)
if code_paras:
    print(f"  первый: [{code_paras[0][0]}] {code_paras[0][1][:70]!r}", file=out)
    print(f"  последний: [{code_paras[-1][0]}] {code_paras[-1][1][:70]!r}", file=out)

print("\n=== ПОЛНЫЙ ЛИСТИНГ ===", file=out)
for i, t in code_paras:
    print(f"[{i}] {t}", file=out)

with open(r"C:\Users\pasha\Desktop\program\inv-listing.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
