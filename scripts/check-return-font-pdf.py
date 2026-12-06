"""Проверка шрифта строки return в PDF: должен быть моноширинным."""
import io
import os
import pymupdf

PDF = r"C:\Users\pasha\Desktop\program\final-pdf\ready2_final.pdf"
OUT = r"C:\Users\pasha\Desktop\program\pdf-check"
os.makedirs(OUT, exist_ok=True)

doc = pymupdf.open(PDF)
print(f"страниц: {doc.page_count}")

out = io.StringIO()
print(f"страниц: {doc.page_count}", file=out)

# Последняя страница — ищем строку return и смотрим её шрифт
last = doc.page_count - 1
page = doc[last]
d = page.get_text('dict')

print(f"\n=== ШРИФТЫ НА СТР {page.number + 1} ===")
print(f"\n=== ШРИФТЫ НА СТР {page.number + 1} ===", file=out)

found_return = False
for block in d['blocks']:
    if block.get('type') != 0:
        continue
    for line in block['lines']:
        text = ''.join(span['text'] for span in line['spans'])
        if 'return' in text and 'allErrors' in text:
            found_return = True
            print(f"\nСТРОКА RETURN: {text!r}", file=out)
            for span in line['spans']:
                print(f"  шрифт={span['font']!r} размер={span['size']:.1f} текст={span['text']!r}", file=out)

# Соседние строки для сравнения
print("\n=== СОСЕДНИЕ СТРОКИ ===", file=out)
for block in d['blocks']:
    if block.get('type') != 0:
        continue
    for line in block['lines']:
        text = ''.join(span['text'] for span in line['spans'])
        if any(k in text for k in ['allErrors = [', '];', 'return {']):
            fonts = {span['font'] for span in line['spans']}
            sizes = {round(span['size'], 1) for span in line['spans']}
            print(f"  {text[:60]!r:62s} шрифты={fonts} размеры={sizes}", file=out)

if not found_return:
    print("\nстрока return НЕ найдена на последней странице", file=out)

# Все шрифты в документе на стр. 78
fonts_all = set()
for block in d['blocks']:
    if block.get('type') != 0:
        continue
    for line in block['lines']:
        for span in line['spans']:
            fonts_all.add(span['font'])
print(f"\nвсе шрифты на стр. {page.number + 1}: {sorted(fonts_all)}", file=out)

doc.close()

with open(r"C:\Users\pasha\Desktop\program\font-check.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
