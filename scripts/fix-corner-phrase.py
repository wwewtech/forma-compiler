import io
p = r"C:\Users\pasha\Desktop\program\docs\APPENDIX-A-MISMATCH.md"
t = io.open(p, encoding="utf-8").read()
fixes = [
 ("Приложение А описывает **другую реализацию**, не ту, что в настольном приложении `корень репозитория`.",
  "Приложение А описывает **другую реализацию**, не ту, что в настольном приложении этого репозитория."),
 ("Тогда на защите вы открываете IDE с `корень репозитория src\\compiler\\*.ts` и показываете ровно те функции, что напечатаны.",
  "Тогда на защите открывается `src/compiler/*.ts` и показываются ровно те функции, что напечатаны."),
]
for a, b in fixes:
    if a in t:
        t = t.replace(a, b); print("ок:", a[:55])
    else:
        print("НЕ НАЙДЕНО:", a[:70])
io.open(p, "w", encoding="utf-8", newline="\n").write(t)

# проверяем остальные "корень репозитория"
import glob, os
root = r"C:\Users\pasha\Desktop\program"
for f in glob.glob(root + r"\*.md") + glob.glob(root + r"\docs\*.md"):
    s = io.open(f, encoding="utf-8").read()
    if "корень репозитория" in s:
        print("  осталось в:", os.path.relpath(f, root), "×", s.count("корень репозитория"))
