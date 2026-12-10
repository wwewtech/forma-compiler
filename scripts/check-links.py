"""Проверка внутренних ссылок в документации.

Ищет ссылки вида [текст](путь) во всех .md файлах и проверяет, что цель
существует на диске. Внешние ссылки (http, https, mailto) и якоря
пропускаются.

Запуск из корня репозитория:
    python scripts/check-links.py

Возвращает код 1, если найдены битые ссылки.
"""

import glob
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def md_files():
    """Все .md файлы проекта, кроме служебных каталогов."""
    patterns = [
        os.path.join(ROOT, "*.md"),
        os.path.join(ROOT, "docs", "*.md"),
        os.path.join(ROOT, ".github", "**", "*.md"),
    ]
    seen = set()
    for pattern in patterns:
        for path in glob.glob(pattern, recursive=True):
            path = os.path.normpath(path)
            if path not in seen:
                seen.add(path)
                yield path


def main():
    bad = []
    total = 0
    for path in sorted(md_files()):
        base = os.path.dirname(path)
        text = io.open(path, encoding="utf-8").read()
        for match in re.finditer(r"\]\(([^)]+)\)", text):
            link = match.group(1).strip()
            if link.startswith(("http://", "https://", "#", "mailto:")):
                continue
            # отбрасываем якорь и заголовок ссылки
            target = link.split("#")[0].split(" ")[0]
            if not target:
                continue
            total += 1
            full = os.path.normpath(os.path.join(base, target))
            if not os.path.exists(full):
                line = text[: match.start()].count("\n") + 1
                bad.append((os.path.relpath(path, ROOT), line, link))

    print(f"проверено ссылок: {total}")
    if bad:
        for rel, line, link in bad:
            print(f"  БИТАЯ: {rel}:{line}: {link}")
        print(f"\nвсего битых: {len(bad)}")
        return 1
    print("  все внутренние ссылки валидны")
    return 0


if __name__ == "__main__":
    sys.exit(main())
