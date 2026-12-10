"""Проверка разметки Markdown.

Ловит три вида дефектов, которые не видны при чтении и ломают рендер:

  * разрыв таблицы — строка таблицы, пустая строка, снова таблица;
  * двойной пробел между русскими словами;
  * непарное выделение ``**``.

Содержимое инлайн-кода (между обратными кавычками) не проверяется:
глобы вроде ``src/**/*.tsx`` содержат ``**`` и не являются разметкой.

Запуск из корня репозитория:
    python scripts/lint-docs.py

Возвращает код 1, если найдены проблемы.
"""

import glob
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

INLINE_CODE = re.compile(r"`[^`]*`")
# Инлайн-код заменяется символом-заглушкой, а не пустой строкой: иначе
# «текст `код` текст» превращается в «текст  текст» и даёт ложный двойной пробел.
CODE_PLACEHOLDER = "x"
DOUBLE_SPACE = re.compile(r"[а-яА-ЯёЁ]  +[а-яА-ЯёЁ]")


def md_files():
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


def check(path):
    """Возвращает список проблем в одном файле."""
    problems = []
    rel = os.path.relpath(path, ROOT)
    lines = io.open(path, encoding="utf-8").read().splitlines()

    # Строки внутри блоков кода ``` не являются разметкой.
    in_fence = False
    for index, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith("```"):
            in_fence = not in_fence
            continue
        if in_fence:
            continue

        # Разрыв таблицы: | ... |, пусто, | ... |
        if line.startswith("|") and index + 2 < len(lines):
            if lines[index + 1].strip() == "" and lines[index + 2].startswith("|"):
                problems.append((index + 1, "разрыв таблицы"))

        # Текст без инлайн-кода — иначе глобы дают ложные срабатывания.
        plain = INLINE_CODE.sub(CODE_PLACEHOLDER, line)

        if not line.startswith("|") and DOUBLE_SPACE.search(plain):
            problems.append((index + 1, "двойной пробел"))

        if plain.count("**") % 2 != 0:
            problems.append((index + 1, "непарный **"))

    return rel, problems


def main():
    total = 0
    files = 0
    for path in sorted(md_files()):
        files += 1
        rel, problems = check(path)
        for line, why in problems:
            print(f"  {rel}:{line}: {why}")
            total += 1

    print(f"\nпроверено файлов: {files}")
    if total:
        print(f"всего замечаний: {total}")
        return 1
    print("проблем не найдено")
    return 0


if __name__ == "__main__":
    sys.exit(main())
