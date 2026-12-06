"""Проверяем ВСЕ страницы Приложения А (76-78) на моноширинность кода."""
import pymupdf
doc = pymupdf.open(r"C:\Users\pasha\Desktop\program\final-pdf\ready2_final.pdf")
bad = []
total_code_spans = 0
for pno in range(75, 78):
    page = doc[pno]
    d = page.get_text('dict')
    for block in d['blocks']:
        if block.get('type') != 0: continue
        for line in block['lines']:
            for span in line['spans']:
                t = span['text']
                if not t.strip(): continue
                # Пропускаем колонтитул и номер страницы
                if 'Продолжение приложения' in t or t.strip().isdigit():
                    continue
                total_code_spans += 1
                if 'Courier' not in span['font']:
                    bad.append((pno+1, span['font'], t[:70]))
doc.close()
print(f"проверено фрагментов кода: {total_code_spans}")
print(f"не Courier: {len(bad)}")
for p, f, t in bad[:10]:
    print(f"  стр {p}: шрифт={f} текст={t!r}")
