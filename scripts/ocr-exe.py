import easyocr
reader = easyocr.Reader(['en'], gpu=False, verbose=False)
res = reader.readtext(r"C:\Users\pasha\Desktop\program\shots\exe-122-full.png", detail=0)
with open(r"C:\Users\pasha\Desktop\program\shots\exe-122-ocr.txt", "w", encoding="utf-8") as f:
    f.write("\n".join(res))
print("\n".join(res))
