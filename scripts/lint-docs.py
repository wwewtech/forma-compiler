import io, os, glob, re
root = r"C:\Users\pasha\Desktop\program"
files = glob.glob(root + r"\*.md") + glob.glob(root + r"\docs\*.md") + glob.glob(root + r"\.github\**\*.md", recursive=True)
problems = []
for p in files:
    lines = io.open(p, encoding="utf-8").read().splitlines()
    rel = os.path.relpath(p, root)
    for i, line in enumerate(lines):
        # разрыв таблицы: строка таблицы, пустая, снова таблица
        if line.startswith("|") and i + 2 < len(lines):
            if lines[i+1].strip() == "" and lines[i+2].startswith("|"):
                problems.append(f"{rel}:{i+1}: разрыв таблицы")
        # двойные пробелы в тексте
        if "  " in line and not line.startswith("|") and "`" not in line and line.strip() and not line.startswith(" "):
            if re.search(r"[а-яА-Я]  +[а-яА-Я]", line):
                problems.append(f"{rel}:{i+1}: двойной пробел")
        # незакрытый жирный
        if line.count("**") % 2 != 0:
            problems.append(f"{rel}:{i+1}: непарный **")
if problems:
    for x in problems[:30]:
        print(" ", x)
    print(f"\nвсего: {len(problems)}")
else:
    print("проблем не найдено")
