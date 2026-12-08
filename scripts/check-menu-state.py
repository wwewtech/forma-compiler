from docx import Document
d = Document(r"<repo>\ready2_final.docx")
t = d.paragraphs[479].text
print(f"  содержит 'Файл': {'Файл' in t}")
print(f"  длина: {len(t)}")
print(f"  {t[:200]}")
