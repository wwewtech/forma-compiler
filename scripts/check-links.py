import io, os, re, glob
root = r"C:\Users\pasha\Desktop\program"
files = glob.glob(root + r"\*.md") + glob.glob(root + r"\docs\*.md") + glob.glob(root + r"\.github\**\*.md", recursive=True)
bad = []
for p in files:
    base = os.path.dirname(p)
    t = io.open(p, encoding="utf-8").read()
    for m in re.finditer(r"\]\(([^)]+)\)", t):
        link = m.group(1)
        if link.startswith(("http://", "https://", "#", "mailto:")):
            continue
        target = link.split("#")[0]
        if not target:
            continue
        full = os.path.normpath(os.path.join(base, target))
        if not os.path.exists(full):
            line = t[:m.start()].count("\n") + 1
            bad.append(f"{os.path.relpath(p, root)}:{line}: {link}")
if bad:
    for b in bad:
        print("  БИТАЯ:", b)
    print(f"\nвсего битых: {len(bad)}")
else:
    print("  все внутренние ссылки валидны")
