import io
FIX = {
 r"C:\Users\pasha\Desktop\program\docs\ARCHITECTURE-REVIEW.md": [
  ("Проверено на коммите `ba6a07b`. Все числа получены командами из этого документа, выполнены в `корень репозитория`.",
   "Проверено на коммите `ba6a07b`. Все числа получены командами из этого документа."),
 ],
 r"C:\Users\pasha\Desktop\program\docs\DIAGRAM-FIXES.md": [
  ("В настольном проекте `корень репозитория` этих исходников",
   "В настольном проекте этих исходников"),
 ],
}
for path, pairs in FIX.items():
    t = io.open(path, encoding="utf-8").read()
    for a, b in pairs:
        if a in t:
            t = t.replace(a, b); print("ок:", a[:55])
        else:
            print("НЕ НАЙДЕНО:", a[:65])
    io.open(path, "w", encoding="utf-8", newline="\n").write(t)
