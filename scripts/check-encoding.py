"""Проверка кодировки текстовых файлов проекта.

Ловит три проблемы:
  * файл не в UTF-8;
  * BOM в начале файла (для `.json` и `.toml` он ломает разбор);
  * текст перекодирован дважды, то есть прошёл через UTF-8 → CP1251 →
    UTF-8. Кириллица в нём превращается в поток редких символов.

Проверяются не только документы: битая кириллица в комментариях `.mjs`
или `.css` так же портит вид репозитория, как и в `.md`.

Запуск из корня репозитория:
    python scripts/check-encoding.py

Возвращает код 1, если найдены проблемы.
"""

import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Расширения, которые считаем текстом. Бинарники (png, ico, woff2, exe)
# не проверяются: для них UTF-8 неприменим.
TEXT_EXT = {
    ".md", ".txt", ".ts", ".tsx", ".js", ".mjs", ".json", ".css", ".html",
    ".yml", ".yaml", ".toml", ".rs", ".py", ".svg", ".gitignore",
    ".gitattributes", ".editorconfig", ".mailmap",
}

# При двойном перекодировании UTF-8 → CP1251 → UTF-8 русский текст
# превращается в сплошной поток редких символов. Признак надёжный:
# подряд идущие «слова» почти целиком состоят из символов, которых в
# обычном тексте единицы.
#
# Простая проверка «сколько редких символов в строке» даёт ложные
# срабатывания: в строке про буквы «Р», «С», «Ђ» их тоже много.
# Поэтому смотрим не на строку, а на непрерывные последовательности
# кириллицы без пробелов: если в такой последовательности редких
# символов больше половины — это mojibake.
RARE_CYRILLIC = set(
    [chr(c) for c in range(0x0400, 0x0410)]   # Ѐ..Џ
    + [chr(c) for c in range(0x0450, 0x0460)]  # ѐ..џ
    + [chr(0x0490), chr(0x0491), chr(0x0402), chr(0x0403), chr(0x0405),
       chr(0x0408), chr(0x0409), chr(0x040A), chr(0x040B), chr(0x040F)]
)
# Непрерывная кириллица без пробелов и знаков. Готовая «битая» строка
# распадается на несколько таких кусков, и каждый почти целиком состоит
# из редких символов — по этому и опознаём.
CYRILLIC_RUN = re.compile(r"[\u0400-\u04FF]{2,}")

# Если строку нужно оставить как пример битого текста, в ней должен быть
# этот маркер — иначе проверка справедливо ругнётся на неё саму.
ALLOW_MARKER = "encoding-check: allow-mojibake"
# Минимальная длина «слова», чтобы судить: короче — не показательно.
MIN_RUN = 4
# Доля редких символов, выше которой считаем текст битым. У настоящего
# mojibake она держится около 0.4–0.5: примерно половина букв в «слове»
# оказывается из начала кириллического блока. У обычного русского текста
# эта доля нулевая или почти нулевая.
RARE_SHARE = 0.3


def tracked_files():
    """Файлы под контролем версий — чтобы не читать node_modules."""
    result = subprocess.run(
        ["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=False
    )
    if result.returncode != 0:
        return []
    names = result.stdout.decode("utf-8", errors="replace").split("\0")
    return [name for name in names if name]


def looks_like_text(path):
    base = os.path.basename(path)
    if base in (".gitignore", ".gitattributes", ".editorconfig", ".mailmap"):
        return True
    return os.path.splitext(path)[1].lower() in TEXT_EXT


def main():
    problems = []
    checked = 0

    for rel in tracked_files():
        if not looks_like_text(rel):
            continue
        full = os.path.join(ROOT, rel)
        if not os.path.isfile(full):
            continue
        checked += 1

        raw = open(full, "rb").read()
        if raw.startswith(b"\xef\xbb\xbf"):
            # BOM допустим только в SVG/HTML, где его иногда ставят редакторы,
            # но в .json/.toml он ломает разбор — там считаем ошибкой.
            if rel.endswith((".json", ".toml")):
                problems.append((rel, 0, "BOM в начале — сломает разбор"))
                continue

        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError as exc:
            problems.append((rel, 0, f"не UTF-8: {exc}"))
            continue

        if "\ufffd" in text:
            problems.append((rel, 0, "символы замены U+FFFD — данные потеряны"))
            continue

        for number, line in enumerate(text.splitlines(), 1):
            # Строки с этим маркером — намеренные примеры битой кодировки
            # в документации. Иначе проверка ругалась бы на саму себя.
            if ALLOW_MARKER in line:
                continue
            # Диапазоны вида [а-яА-Я] в регулярках — не текст, а код.
            # Без этого правила строка `re.compile(r"[а-яА-ЯёЁ]  +...")`
            # выглядит как сплошные редкие символы.
            candidate = re.sub(r"\[[^\]]*\]", " ", line)
            broken = False
            for run in CYRILLIC_RUN.finditer(candidate):
                word = run.group(0)
                if len(word) < MIN_RUN:
                    continue
                rare = sum(1 for ch in word if ch in RARE_CYRILLIC)
                if rare / len(word) > RARE_SHARE:
                    broken = True
                    break
            if broken:
                problems.append((rel, number, "двойное перекодирование"))
                break

    print(f"проверено файлов: {checked}")
    if problems:
        for rel, line, why in problems:
            where = f"{rel}:{line}" if line else rel
            print(f"  ПРОБЛЕМА: {where} — {why}")
        print(f"\nвсего проблем: {len(problems)}")
        return 1

    print("  все текстовые файлы в UTF-8, двойного перекодирования нет")
    return 0


if __name__ == "__main__":
    sys.exit(main())
