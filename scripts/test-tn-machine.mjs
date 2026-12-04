/** Строгая проверка TN: раскладка, отсутствие переполнений, содержимое. */
import { chromium } from 'playwright';

const browser = await chromium.launch();
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const setup = async (width, height = 900) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(800);
  const src = 'program var\n  dim a int\n  dim f float\nbegin\n  a as 101B;\n  a as 17O;\n  a as 42;\n  a as 1AH;\n  f as 2.5;\n  f as 0.1\nend.';
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await editor.click();
  await page.keyboard.insertText(src);
  await page.waitForTimeout(400);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(400);
  await page.locator('.segmented-tabs button', { hasText: /Таблицы/ }).click();
  await page.waitForTimeout(600);
  return page;
};

const tnInfo = (page) =>
  page.evaluate(() => {
    const card = [...document.querySelectorAll('.board-card')].find((c) =>
      c.querySelector('.board-card-title')?.textContent?.includes('TN'));
    if (!card) return null;
    const rows = [...card.querySelectorAll('.board-row')];
    const cb = card.getBoundingClientRect();
    return {
      cardW: Math.round(cb.width),
      cardOverflowX: card.scrollWidth - Math.round(cb.width),
      rows: rows.map((r) => ({
        cells: [...r.children].map((c) => c.textContent.trim().replace(/\s+/g, ' ')),
        cellOverflow: [...r.children].map((c) => c.scrollWidth - c.clientWidth),
        right: Math.round(r.getBoundingClientRect().right),
      })),
    };
  });

// ═══ 1. Содержимое: машинное представление есть у всех ═══
{
  const page = await setup(1600);
  const info = await tnInfo(page);
  const hasMachine = info.rows.every((r) => /0x[0-9A-F]{8}/.test(r.cells[3] ?? ''));
  check('Машинное представление есть у всех записей TN', hasMachine,
    `${info.rows.length} записей, пример: ${info.rows[0].cells[3].slice(0, 40)}`);
  const hasHex8 = info.rows.every((r) => /0x[0-9A-F]{8}/.test(r.cells[3] ?? ''));
  check('Формат 8 hex-цифр (32 бита)', hasHex8, info.rows[0].cells[3].match(/0x[0-9A-F]+/)?.[0] ?? '');
  const hasLexeme = info.rows.every((r) => /^\(.+\)$/.test(r.cells[1] ?? ''));
  check('Строковая лексема в скобках', hasLexeme, info.rows.map((r) => r.cells[1]).join(' '));
  const hasType = info.rows.every((r) => /int \(|float \(/.test(r.cells[2] ?? ''));
  check('Тип с системой счисления', hasType, info.rows[0].cells[2] + ' / ' + info.rows[4].cells[2]);
  await page.close();
}

// ═══ 2. IEEE 754 для float: конкретные значения ═══
{
  const page = await setup(1600);
  const info = await tnInfo(page);
  const f25 = info.rows.find((r) => r.cells[1] === '(2.5)');
  const f01 = info.rows.find((r) => r.cells[1] === '(0.1)');
  check('2.5 → 0x40200000', Boolean(f25?.cells[3].includes('0x40200000')), f25?.cells[3].slice(0, 45) ?? 'не найдено');
  check('0.1 → 0x3DCCCCCD', Boolean(f01?.cells[3].includes('0x3DCCCCCD')), f01?.cells[3].slice(0, 45) ?? 'не найдено');
  check('Показан знак S', Boolean(f25?.cells[3].includes('S=0')), '');
  check('Показан порядок E в 2сс и 10сс', Boolean(f25?.cells[3].includes('E=') && f25?.cells[3].includes('[128]')), '');
  check('Показана мантисса M', Boolean(f25?.cells[3].includes('M=')), '');
  await page.close();
}

// ═══ 3. int: hex и младшие 16 бит двоичного ═══
{
  const page = await setup(1600);
  const info = await tnInfo(page);
  const h1a = info.rows.find((r) => r.cells[1] === '(1AH)');
  check('1AH → 0x0000001A', Boolean(h1a?.cells[3].includes('0x0000001A')), h1a?.cells[3].slice(0, 45) ?? '');
  check('Показаны младшие 16 бит группами по 4', Boolean(/[01]{4} [01]{4} [01]{4} [01]{4}/.test(h1a?.cells[3] ?? '')), '');
  await page.close();
}

// ═══ 4. Нет переполнения на разных ширинах ═══
for (const width of [1920, 1600, 1400, 1200]) {
  const page = await setup(width);
  const info = await tnInfo(page);
  const maxCellOverflow = Math.max(...info.rows.flatMap((r) => r.cellOverflow));
  check(`${width}px: нет переполнения в ячейках`, info.cardOverflowX <= 0 && maxCellOverflow <= 0,
    `карточка ${info.cardW}px, overflowX=${info.cardOverflowX}, макс. в ячейке=${maxCellOverflow}`);
  await page.close();
}

// ═══ 5. Нет ошибок JS ═══
{
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 80)));
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(800);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(400);
  await page.locator('.segmented-tabs button', { hasText: /Таблицы/ }).click();
  await page.waitForTimeout(600);
  check('Нет ошибок JS', errors.length === 0, errors.slice(0, 2).join(' | ') || 'чисто');
  await page.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(60)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНЕ ПРОЙДЕНО:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(failed.length ? 1 : 0);
