import io
from docx import Document
PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)
out = io.StringIO()
def clean(cells):
    d = []
    for c in cells:
        c = c.strip().replace("\n", " ")
        if not d or d[-1] != c:
            d.append(c)
    return d
for idx, name in [(7,'TI после СиА'), (11,'правила ПОЛИЗ'), (9,'TOP'), (10,'стек СеА')]:
    t = doc.tables[idx]
    print(f"\n{'='*70}\n#{idx} {name} ({len(t.rows)}x{len(t.columns)})\n{'='*70}", file=out)
    limit = 14 if idx == 9 else 20
    for r_i, row in enumerate(t.rows[:limit]):
        print("  " + " | ".join(clean([c.text for c in row.cells]))[:260], file=out)
    if len(t.rows) > limit:
        print(f"  ... ещё {len(t.rows)-limit} строк", file=out)
with open(r"C:\Users\pasha\Desktop\program\docx-detail.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
