import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, copyFileSync, statSync } from 'node:fs';
import { resolve, extname, basename } from 'node:path';

/**
 * Собирает полный набор иконок Tauri из готового исходника.
 *
 * Принимает PNG или SVG. Если исходник нарисован с фоном вплотную к краям
 * (типичный случай после генератора), скрипт применяет squircle-маску с
 * прозрачностью, чтобы на панели задач Windows не было резкого квадрата.
 *
 * Использование:
 *   node scripts/make-icons.mjs путь/к/иконке.png
 *   node scripts/make-icons.mjs иконка.png --radius 22 --pad 6
 *   node scripts/make-icons.mjs знак.svg --flat
 *
 * Ключи:
 *   --radius N   радиус скругления в процентах от стороны (по умолчанию 22)
 *   --pad N      безопасный отступ в процентах, сжимает знак внутрь (по умолчанию 0)
 *   --flat       не применять маску: исходник уже с прозрачным фоном
 *   --keep       не удалять промежуточные файлы
 */

const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith('--'));

if (!input) {
  console.error('Укажите исходник: node scripts/make-icons.mjs путь/к/иконке.png');
  process.exit(1);
}

const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const value = args[i + 1];
  return value && !value.startsWith('--') ? Number(value) : true;
};

const radiusPct = Number(flag('radius', 22));
const padPct = Number(flag('pad', 0));
const flat = args.includes('--flat');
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
const base = resolve(work, 'base.png');

// 1. Приводим исходник к 1024×1024 с прозрачным полем.
console.log(`Исходник: ${basename(src)} (${Math.round(statSync(src).size / 1024)} КБ)`);
run('magick', [
  src,
  '-background', 'none',
  '-resize', `${SIZE}x${SIZE}`,
  '-gravity', 'center',
  '-extent', `${SIZE}x${SIZE}`,
  base,
]);

// 2. Безопасный отступ: сжимаем содержимое внутрь.
let shaped = base;
if (padPct > 0) {
  const inner = Math.round(SIZE * (1 - (padPct * 2) / 100));
  const padded = resolve(work, 'padded.png');
  run('magick', [
    base,
    '-resize', `${inner}x${inner}`,
    '-background', 'none',
    '-gravity', 'center',
    '-extent', `${SIZE}x${SIZE}`,
    padded,
  ]);
  shaped = padded;
  console.log(`Отступ: ${padPct}% с каждой стороны`);
}

// 3. Squircle-маска: скругляем углы, снаружи прозрачность.
let masked = shaped;
if (!flat) {
  const radius = Math.round(SIZE * (radiusPct / 100));
  const mask = resolve(work, 'mask.png');
  run('magick', [
    '-size', `${SIZE}x${SIZE}`, 'xc:none',
    '-fill', 'white',
    '-draw', `roundrectangle 0,0,${SIZE - 1},${SIZE - 1},${radius},${radius}`,
    mask,
  ]);
  masked = resolve(work, 'masked.png');
  run('magick', [shaped, mask, '-alpha', 'off', '-compose', 'CopyOpacity', '-composite', masked]);
  console.log(`Squircle: радиус ${radiusPct}% (${radius} px)`);
}

// 4. Проверяем, что углы действительно прозрачные и знак не обрезан.
const probe = run('magick', [
  masked,
  '-format', '%[fx:mean.a] %[fx:w] %[fx:h]',
  'info:',
]).trim();
const [meanAlpha, w, h] = probe.split(/\s+/);
console.log(`Проверка: ${w}×${h}, средняя непрозрачность ${Math.round(Number(meanAlpha) * 100)}%`);

if (Math.abs(Number(meanAlpha) - 1) < 0.001 && !flat) {
  console.warn('  Внимание: маска не дала прозрачности — исходник, вероятно, непрозрачный целиком.');
}

// 5. Нарезаем полный набор через официальный генератор Tauri.
const appIcon = resolve('src-tauri', 'app-icon.png');
copyFileSync(masked, appIcon);
console.log('\nНарезка набора через tauri icon…');
const out = run('bunx', ['tauri', 'icon', appIcon]);
const created = out.split('\n').filter((l) => l.includes('→') || l.includes('->')).length;
console.log(created ? `  создано файлов: ${created}` : '  готово');

// 6. Отчёт по ключевым файлам.
const check = [
  ['src-tauri/icons/icon.png', '512'],
  ['src-tauri/icons/32x32.png', '16–32'],
  ['src-tauri/icons/128x128.png', '128'],
  ['src-tauri/icons/icon.ico', 'Windows'],
];
console.log('\nКлючевые файлы:');
for (const [file, note] of check) {
  if (existsSync(file)) {
    const kb = Math.round(statSync(file).size / 1024);
    console.log(`  ✓ ${file.padEnd(34)} ${String(kb).padStart(4)} КБ  (${note})`);
  } else {
    console.log(`  ✗ ${file} — не создан`);
  }
}

if (!keep) {
  rmSync(work, { recursive: true, force: true });
} else {
  console.log(`\nПромежуточные файлы: ${work}`);
}

console.log('\nДальше: bun run desktop:build — и новые сборки появятся в release/.');
