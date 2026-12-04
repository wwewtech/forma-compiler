from docx import Document
PATH = r"C:\Users\pasha\Desktop\program\ready.docx"
doc = Document(PATH)
out = open(r"C:\Users\pasha\Desktop\program\docx-ti-context.txt", "w", encoding="utf-8")

# Ищем параграфы вокруг Таблицы 3.4 (таблица #7)
paras = doc.paragraphs
for i, p in enumerate(paras):
    if 'Таблица 3.4' in p.text:
        lo = max(0, i - 6)
        hi = min(len(paras), i + 3)
        print(f"=== Контекст вокруг 'Таблица 3.4' (параграф {i}) ===", file=out)
        for j in range(lo, hi):
            t = paras[j].text.strip()
            if t:
                print(f"  [{j}] {t[:200]}", file=out)
        break

# Также показать текст описания раздела 3.3
print("\n=== Поиск упоминаний TI в тексте ===", file=out)
for i, p in enumerate(paras):
    t = p.text
    if 'TI' in t and len(t) > 40:
        print(f"  [{i}] {t[:250]}", file=out)
out.close()
print("ok")
