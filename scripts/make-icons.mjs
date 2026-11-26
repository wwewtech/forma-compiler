import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, copyFileSync, statSync } from 'node:fs';
import { resolve, extname, basename } from 'node:path';

/**
 * Собирает полный набор иконок Tauri из готового исходника.
 *
 * Принимает PNG или SVG. Основная работа — убрать прозрачные поля вокруг
 * плитки: Windows рисует иконку в панели задач по её видимым границам, поэтому
 * 8% пустоты по краям выглядят как «иконка слишком маленькая».
 *
 * Использование:
 *   node scripts/make-icons.mjs путь/к/иконке.png
 *   node scripts/make-icons.mjs иконка.png --inset 2
 *   node scripts/make-icons.mjs знак.svg --no-mask
 *
 * Ключи:
 *   --inset N     сколько процентов оставить по краям после обрезки (по умолчанию 2)
 *   --radius N    радиус скругления в процентах (по умолчанию 0 — не трогать форму)
 *   --no-mask     не применять маску скругления
 *   --no-trim     не обрезать поля (если исходник уже плотный)
 *   --keep        не удалять промежуточные файлы
 */

const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith('--'));

if (!input) {
  console.error('Укажите исходник: node scripts/make-icons.mjs путь/к/иконке.png');
  process.exit(1);
}

const readNum = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const value = args[i + 1];
  return value && !value.startsWith('--') ? Number(value) : fallback;
};

const insetPct = readNum('inset', 2);
const radiusPct = readNum('radius', 0);
const noMask = args.includes('--no-mask');
const noTrim = args.includes('--no-trim');
const keep = args.includes('--keep');

const src = resolve(input);
if (!existsSync(src)) {
  console.error(`Файл не найден: ${src}`);
  process.exit(1);
}

const ext = extname(src).toLowerCase();
if (!['.png', '.svg'].includes(ext)) {
  console.error(`Нужен PNG или SVG, получено: ${ext || 'без расширения'}`);
  process.exit(1);
}

const run = (cmd, cmdArgs) => {
  try {
    return execFileSync(cmd, cmdArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (error) {
    const detail = String(error.stderr ?? error.message).split('\n').slice(0, 3).join(' ');
    throw new Error(`${cmd}: ${detail}`);
  }
};

const work = resolve('.icon-work');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const SIZE = 1024;
const report = [];

/** Видимые границы непрозрачной части в процентах от стороны. */
const fillPercent = (file) => {
  const box = run('magick', [file, '-alpha', 'extract', '-threshold', '5%', '-format', '%@', 'info:']).trim();
  const m = box.match(/(\d+)x(\d+)\+(-?\d+)\+(-?\d+)/);
  if (!m) return 0;
  const [, w, h] = m;
  const dims = run('magick', ['identify', '-format', '%w', file]).trim();
  return Math.round((100 * Math.max(Number(w), Number(h))) / Number(dims));
};

// 1. Приводим к рабочему размеру.
const base = resolve(work, 'base.png');
run('magick', [
  src,
  '-background', 'none',
  '-resize', `${SIZE}x${SIZE}`,
  '-gravity', 'center',
  '-extent', `${SIZE}x${SIZE}`,
  base,
]);
report.push(`исходник: ${basename(src)}, заполнение ${fillPercent(base)}%`);

// 2. Убираем прозрачные поля — главная причина «мелкой» иконки в трее.
let shaped = base;
if (!noTrim) {
  const trimmed = resolve(work, 'trimmed.png');
  run('magick', [base, '-trim', '+repage', trimmed]);

  // Вписываем обрезанное обратно в квадрат с минимальным полем.
  const inner = Math.max(Math.round(SIZE * (1 - (insetPct * 2) / 100)), 2);
  const square = resolve(work, 'squared.png');
  run('magick', [
    trimmed,
    '-resize', `${inner}x${inner}`,
    '-background', 'none',
    '-gravity', 'center',
    '-extent', `${SIZE}x${SIZE}`,
    square,
  ]);
  shaped = square;
  report.push(`поля обрезаны, оставлено ${insetPct}% по краям`);
}

// 3. Необязательное скругление поверх готовой плитки.
let final = shaped;
if (!noMask && radiusPct > 0) {
  const radius = Math.round(SIZE * (radiusPct / 100));
  const mask = resolve(work, 'mask.png');
  run('magick', [
    '-size', `${SIZE}x${SIZE}`, 'xc:none',
    '-fill', 'white',
    '-draw', `roundrectangle 0,0,${SIZE - 1},${SIZE - 1},${radius},${radius}`,
    mask,
  ]);
  final = resolve(work, 'masked.png');
  run('magick', [shaped, mask, '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', final]);
  report.push(`скругление ${radiusPct}%`);
}

const fill = fillPercent(final);
report.push(`итог: заполнение ${fill}%`);

if (fill < 92) {
  console.warn(`  Внимание: заполнение ${fill}% — иконка может выглядеть мелкой в трее.`);
}

// 4. Нарезаем набор официальным генератором Tauri.
const appIcon = resolve('src-tauri', 'app-icon.png');
copyFileSync(final, appIcon);
console.log(report.map((l) => `  ${l}`).join('\n'));
console.log('\nНарезка через tauri icon…');
run('bunx', ['tauri', 'icon', appIcon]);

// 5. Проверяем, что малые размеры действительно заполнены.
console.log('\nЗаполнение по размерам:');
const sizes = [['16x16', '16'], ['32x32', '32'], ['64x64', '64'], ['128x128', '128']];
let worst = 100;
for (const [file] of sizes) {
  const path = resolve('src-tauri', 'icons', `${file}.png`);
  if (!existsSync(path)) continue;
  const pct = fillPercent(path);
  worst = Math.min(worst, pct);
  const kb = Math.round(statSync(path).size / 1024);
  console.log(`  ${file.padEnd(10)} ${String(pct).padStart(3)}%  ${String(kb).padStart(4)} КБ`);
}

const ico = resolve('src-tauri', 'icons', 'icon.ico');
if (existsSync(ico)) {
  console.log(`  icon.ico   ${Math.round(statSync(ico).size / 1024)} КБ (16, 24, 32, 48, 64, 256)`);
}

if (worst < 90) {
  console.warn(`\n  Самый маленький размер заполнен на ${worst}% — стоит уменьшить --inset.`);
}

if (!keep) {
  rmSync(work, { recursive: true, force: true });
} else {
  console.log(`\nПромежуточные файлы: ${work}`);
}

console.log('\nДальше: bunx tauri build — и сборки появятся в release/.');
