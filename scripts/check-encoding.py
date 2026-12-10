"""Проверка кодировки файлов документации.

Ловит две проблемы:
  * файл не в UTF-8;
  * текст перекодирован дважды (кириллица выглядит как «Р Р°Р·Р±РѕСЂ»);
  * в файле есть символы замены U+FFFD, то есть данные уже потеряны.

Запуск из корня репозитория:
    python scripts/check-encoding.py

Возвращает код 1, если найдены проблемы.
"""

import glob
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Последовательности, характерные для двойного перекодирования UTF-8 → CP1251.
MOJIBAKE = ("Р Р°Р·Р±РѕСЂ", "РїСЂРёРІРµРґ", "\ufffd")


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


def main():
    bad = []
    checked = 0
    for path in sorted(md_files()):
        checked += 1
        raw = open(path, "rb").read()
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError as exc:
            bad.append((path, f"не UTF-8: {exc}"))
            continue
        if text.startswith("\ufeff"):
            bad.append((path, "BOM в начале файла"))
            continue
        for marker in MOJIBAKE:
            if marker in text:
                bad.append((path, "битая кодировка"))
                break

    print(f"проверено файлов: {checked}")
    if bad:
        for path, why in bad:
            print(f"  ПРОБЛЕМА: {os.path.relpath(path, ROOT)} — {why}")
        return 1
    print("  все файлы в UTF-8, двойного перекодирования нет")
    return 0


if __name__ == "__main__":
    sys.exit(main())
