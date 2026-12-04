from docx import Document
PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)
out = open(r"C:\Users\pasha\Desktop\program\docx-caption-check.txt", "w", encoding="utf-8")

# Проверяем параграф с подписью Таблица 2.1: сколько в нём прогонов (runs)
for p in doc.paragraphs:
    t = p.text
    if t.strip().startswith("Таблица 2.1"):
        print(f"p.text = {t!r}", file=out)
        print(f"runs = {len(p.runs)}", file=out)
        for i, r in enumerate(p.runs[:20]):
            print(f"  run[{i}] = {r.text!r}", file=out)
        # XML параграфа
        print(f"XML (первые 1200): {p._p.xml[:1200]}", file=out)
        break
out.close()
print("готово")
