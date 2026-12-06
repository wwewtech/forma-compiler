"""OCR блок-схем: ищем LEX-коды."""
import io
import easyocr

OUT = r"C:\Users\pasha\Desktop\program\img-extract"
reader = easyocr.Reader(['en'], gpu=False, verbose=False)

for name in ['image44.png', 'image46.png']:
    print(f"\n=== {name} ===")
    res = reader.readtext(f"{OUT}/{name}", detail=1)
    # Ищем LEX
    for bbox, text, conf in res:
        if 'LEX' in text.upper() or 'ER' == text.upper().strip() or 'ERR' in text.upper():
            x = int(bbox[0][0]); y = int(bbox[0][1])
            print(f"  [{x},{y}] {text!r} conf={conf:.2f}")
    print(f"  всего распознано фрагментов: {len(res)}")
