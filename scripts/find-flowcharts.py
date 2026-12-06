"""Находим PNG блок-схем Рис. 4.1 и Рис. 4.3 внутри ready2_final.docx."""
import io
import re
import zipfile

PATH = r"C:\Users\pasha\Desktop\program\ready2_final.docx"
out = io.StringIO()

with zipfile.ZipFile(PATH) as z:
    doc_xml = z.read('word/document.xml').decode('utf-8')
    rels = z.read('word/_rels/document.xml.rels').decode('utf-8')

# rId -> media
rid_map = {}
for m in re.finditer(r'Id="(rId\d+)"[^>]*Target="media/([^"]+)"', rels):
    rid_map[m.group(1)] = m.group(2)

# Порядок rId в document.xml
order = re.findall(r'r:embed="(rId\d+)"', doc_xml)
print(f"картинок в документе: {len(order)}", file=out)

# Находим подписи Рис. 4.1 и Рис. 4.3 и ближайшие к ним r:embed
# Идём по XML, запоминая последний r:embed перед каждой подписью
for target_caption in ['Рис. 4.1', 'Рис. 4.3', 'Рис. 4.2']:
    idx = doc_xml.find(target_caption)
    if idx < 0:
        print(f"\n{target_caption}: подпись не найдена", file=out)
        continue
    # Ищем последний r:embed до подписи
    before = doc_xml[:idx]
    embeds = re.findall(r'r:embed="(rId\d+)"', before)
    if embeds:
        rid = embeds[-1]
        media = rid_map.get(rid, '?')
        print(f"\n{target_caption}: rId={rid} -> {media}", file=out)
        # Проверяем — это картинка?
        if media != '?' and media.endswith('.png'):
            with zipfile.ZipFile(PATH) as z:
                if f'word/media/{media}' in z.namelist():
                    size = len(z.read(f'word/media/{media}'))
                    print(f"  размер: {size} байт", file=out)

# Общий список всех PNG с размерами
print("\n=== ВСЕ PNG ===", file=out)
with zipfile.ZipFile(PATH) as z:
    media = sorted([n for n in z.namelist() if n.startswith('word/media/') and n.endswith('.png')])
    for m in media:
        print(f"  {m.split('/')[-1]:20s} {len(z.read(m)):8d} байт", file=out)

with open(r"C:\Users\pasha\Desktop\program\find-flowcharts.txt", "w", encoding="utf-8") as f:
    f.write(out.getvalue())
print("ok")
