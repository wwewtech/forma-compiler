"""Инвентаризация ready2_final.docx: Приложение А, Пример 2, структура листинга."""
import io
from docx import Document
from docx.shared import Pt

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
doc = Document(PATH)
out = io.StringIO()

print(f"параграфов: {len(doc.paragraphs)}", file=out)

# 1. Находим Приложение А
app_idx = None
for i, p in enumerate(doc.paragraphs):
    if p.text.strip() == 'Приложение А':
        app_idx = i
        break
print(f"\n=== ПРИЛОЖЕНИЕ А: параграф {app_idx} ===", file=out)

if app_idx is not None:
    # Показываем 40 параграфов после
    for i in range(app_idx, min(app_idx + 45, len(doc.paragraphs))):
        p = doc.paragraphs[i]
        t = p.text
        if not t.strip():
            print(f"  [{i}] (пусто)", file=out)
            continue
        f = p.runs[0].font if p.runs else None
        name = f.name if f else None
        size = f.size.pt if f and f.size else None
        print(f"  [{i}] font={name} size={size} style={p.style.name}", file=out)
        print(f"       {t[:110]!r}", file=out)

with open(r"C:\Users\pasha\Desktop\program\inv-appendix.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
