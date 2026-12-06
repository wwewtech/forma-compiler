"""Где на стр. 78 встречается Times New Roman."""
import pymupdf
doc = pymupdf.open(r"C:\Users\pasha\Desktop\program\final-pdf\ready2_final.pdf")
page = doc[77]
d = page.get_text('dict')
print("=== ФРАГМЕНТЫ Times New Roman на стр. 78 ===")
for block in d['blocks']:
    if block.get('type') != 0: continue
    for line in block['lines']:
        for span in line['spans']:
            if 'Times' in span['font']:
                print(f"  шрифт={span['font']} размер={span['size']:.1f} текст={span['text']!r}")
doc.close()
