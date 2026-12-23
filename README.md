<div align="center">
  <img src=".github/banner.png" alt="Форма — среда компиляции модельного языка" width="100%">
</div>

Настольное приложение для курсовой работы по дисциплине «Теория автоматов и формальные языки» (ПГУТИ, вариант 112315).

Показывает все пять этапов компиляции модельного языка:
- **Лексер** — поток лексем, пары `(n, k)`, таблицы `TW`, `TL`, `TN`, `TI`.
- **Синтаксис** — рекурсивный спуск, дерево разбора и левосторонний вывод.
- **Семантика** — таблица символов, стек типов, таблица операций `TOP`.
- **ПОЛИЗ** — польская инверсная запись с метками переходов.
- **Выполнение** — пошаговая трассировка стековой машины, память и вывод `write`.

В интерфейсе есть редактор с подсветкой синтаксиса, библиотека из 35 примеров и тестов с ошибками, светлая и тёмная темы, экспорт в JSON.

## Скриншоты

<p align="center">
  <img src="shots/01-light-lexer.png" alt="Лексер в светлой теме" width="49%">
  <img src="shots/02-dark-interpreter.png" alt="Отладчик в тёмной теме" width="49%">
</p>
<p align="center">
  <img src="shots/03-syntax-tree.png" alt="Дерево разбора" width="49%">
  <img src="shots/04-error-program.png" alt="Разбор ошибки" width="49%">
</p>

## Установка

### Готовая сборка (Windows)

Установщик и портативная версия для Windows лежат в [Releases](https://github.com/wwewtech/forma-compiler/releases/latest). Требуется Windows 10/11 (64-бит) и WebView2.

### Из исходников

Нужны [Bun](https://bun.sh/) (или Node.js 20+) и [Rust](https://www.rust-lang.org/) (для сборки Tauri).

```bash
bun install
bun run dev             # веб-версия на http://localhost:3000
bun run build           # сборка фронтенда в dist/
bun run desktop:dev     # запуск в окне Tauri
bun run desktop:build   # сборка установщика
```

## Горячие клавиши

| Действие | Клавиши |
| :--- | :--- |
| Запустить программу | `Ctrl` + `Enter` |
| Сохранить | `Ctrl` + `S` |
| Настройки | `Ctrl` + `,` |
| Горячие клавиши | `F1` |
| Отступ / убрать отступ | `Tab` / `Shift` + `Tab` |
| Дублировать строку | `Ctrl` + `D` |

## Структура

```text
src/
├── compiler/     ядро компилятора (lexer, parser, semantic, poliz, tables, presets)
├── components/   интерфейс этапов и редактор
└── lib/          настройки, темы, экспорт
src-tauri/        оболочка Tauri (Rust)
public/fonts/     акцидентный шрифт Izhitsa
scripts/          UI-тесты, e2e и сборка иконок
.github/          CI, релизный workflow и баннер README
```

## Проверки

```bash
bun run lint        # проверка типов TypeScript
bun run test:unit   # модульные тесты компилятора и подсветки
bun run test:ui     # UI-проверки (нужен vite preview на порту 4173)
bun run test:e2e    # сквозные сценарии (нужен vite preview на порту 4173)
```

## Лицензия

[MIT](LICENSE)
