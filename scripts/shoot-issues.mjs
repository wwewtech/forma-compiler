import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

/** Визуальная фиксация: как каждый дефект выглядит на экране. */
const outDir = 'shots/issues';
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const shots = [];
const shot = async (page, name, selector) => {
  const path = `${outDir}/${name}.png`;
  if (selector) {
    await page.locator(selector).screenshot({ path });
  } else {
    await page.screenshot({ path });
  }
  shots.push(path);
  console.log(`  снимок: ${path}`);
};

const fresh = async (opts = {}) => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2, ...opts });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(800);
  return page;
};

// ═══ 1. Shift+Tab: вид строки до и после ═══
{
  console.log('\n[1] Shift+Tab');
  const page = await fresh();
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText('program var\n  dim a int\nbegin\n    a as 1\nend.');
  await page.waitForTimeout(400);
  await editor.click();
  await page.keyboard.press('Control+Home');
  for (let k = 0; k < 3; k += 1) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('End');
  await shot(page, '01-shifttab-before', '.editor-pane');
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(500);
  await shot(page, '01-shifttab-after', '.editor-pane');
  const visible = await page.evaluate(() => {
    const ta = document.querySelector('.code-editor');
    return { line: ta.value.split('\n')[3], caret: ta.selectionStart };
  });
  console.log(`  строка после: ${JSON.stringify(visible.line)}`);
  await page.close();
}

// ═══ 2. Ctrl+Z: количество строк ═══
{
  console.log('\n[2] Ctrl+Z после Ctrl+D');
  const page = await fresh();
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText('program var\n  dim a int\nbegin\n  a as 1\nend.');
  await page.waitForTimeout(400);
  await editor.click();
  await page.keyboard.press('Control+Home');
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(400);
  await shot(page, '02-ctrlz-after-dup', '.editor-pane');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(600);
  await shot(page, '02-ctrlz-after-undo', '.editor-pane');
  await page.close();
}

// ═══ 3. Статус при смене программы ═══
{
  console.log('\n[3] Статус при смене программы');
  const page = await fresh();
  await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
  await page.waitForTimeout(700);
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(500);
  await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
  await page.waitForTimeout(900);
  await shot(page, '03-status-after-switch', '.ide-statusbar');
  const text = await page.evaluate(() => ({
    status: [...document.querySelectorAll('.ide-statusbar-item')]
      .find((x) => /Стр \d+/.test(x.textContent ?? ''))?.textContent?.trim(),
    lines: document.querySelector('.code-editor').value.split('\n').length,
  }));
  console.log(`  статус: "${text.status}", строк в документе: ${text.lines}`);
  await page.close();
}

// ═══ 4. Фокус вне окна настроек ═══
{
  console.log('\n[4] Фокус выходит из настроек');
  const page = await fresh();
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(700);
  for (let k = 0; k < 10; k += 1) await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  const state = await page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const a = document.activeElement;
    return {
      inside: d ? d.contains(a) : null,
      tag: a?.tagName,
      outline: a ? getComputedStyle(a).outlineWidth : null,
    };
  });
  console.log(`  фокус на: ${state.tag}, внутри окна: ${state.inside}`);
  await shot(page, '04-focus-escaped');
  await page.close();
}

// ═══ 5. Ширина столбца ═══
{
  console.log('\n[5] Ширина столбца');
  const page = await fresh();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(500);
  const handle = page.locator('.data-table thead th:nth-child(3) .col-resizer');
  const box = await handle.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(500);
  }
  await shot(page, '05-column-widened', '.stage-view');
  await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
  await page.waitForTimeout(400);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(600);
  await shot(page, '05-column-reset', '.stage-view');
  await page.close();
}

// ═══ 6. Мобильная раскладка ═══
{
  console.log('\n[6] Мобильная раскладка');
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  await shot(page, '06-mobile-top', null);
  // Прокручиваем вниз, чтобы показать растянутую панель
  await page.evaluate(() => window.scrollTo(0, 2000));
  await page.waitForTimeout(500);
  await shot(page, '06-mobile-scrolled', null);
  const m = await page.evaluate(() => ({
    docH: document.documentElement.scrollHeight,
    viewport: window.innerHeight,
    inspectorH: Math.round(document.querySelector('.inspector-pane')?.getBoundingClientRect().height ?? 0),
  }));
  console.log(`  документ ${m.docH}px при окне ${m.viewport}px, панель ${m.inspectorH}px`);
  await page.close();
}

// ═══ 7. Tab-порядок ═══
{
  console.log('\n[7] Tab до редактора');
  const page = await fresh();
  await page.evaluate(() => document.activeElement?.blur());
  for (let k = 0; k < 5; k += 1) await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  const f = await page.evaluate(() => {
    const a = document.activeElement;
    return { tag: a?.tagName, label: (a?.getAttribute('aria-label') || a?.textContent || '').trim().slice(0, 30) };
  });
  console.log(`  после 5 Tab фокус на: ${f.tag} «${f.label}»`);
  await shot(page, '07-tab-order', '.desktop-rail');
  await page.close();
}

// ═══ 8-9. Настройки не применяются ═══
{
  console.log('\n[8-9] Настройки отступа');
  const page = await fresh();
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
  await page.waitForTimeout(400);
  await page.locator('.settings-choice button', { hasText: '4' }).first().click();
  await page.waitForTimeout(400);
  await page.locator('.settings-choice').nth(1).locator('button', { hasText: '4' }).click();
  await page.waitForTimeout(400);
  await shot(page, '08-settings-chosen', 'dialog[open]');
  const chosen = await page.evaluate(() => {
    const groups = [...document.querySelectorAll('.settings-choice')];
    return groups.map((g) => g.querySelector('[aria-checked="true"]')?.textContent?.trim());
  });
  console.log(`  выбрано в интерфейсе: ${JSON.stringify(chosen)}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await editor.click();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const spaces = await page.evaluate(() => document.querySelector('.code-editor').value.length);
  console.log(`  Tab вставил пробелов: ${spaces}`);
  await shot(page, '08-tab-result', '.editor-pane');
  await page.close();
}

// ═══ 10. Автозапуск ═══
{
  console.log('\n[10] Автозапуск');
  const page = await fresh();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
  await page.waitForTimeout(300);
  await page.locator('.switch-control[aria-label="Запуск после правки"]').click();
  await page.waitForTimeout(400);
  await shot(page, '10-autorun-on', 'dialog[open]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('\n# новая строка #');
  await page.waitForTimeout(2000);
  await shot(page, '10-autorun-result', '.ide-statusbar');
  await page.close();
}

// ═══ 11. Статус при клике по таблице ═══
{
  console.log('\n[11] Статус при клике по таблице');
  const page = await fresh();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(500);
  const target = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.stage-view .data-table tbody tr')];
    for (let k = 0; k < rows.length; k += 1) {
      const cells = [...rows[k].querySelectorAll('td')];
      if (Number(cells[cells.length - 1]?.textContent?.trim()) === 5) return k;
    }
    return null;
  });
  if (target !== null) await page.locator('.stage-view .data-table tbody tr').nth(target).click();
  await page.waitForTimeout(800);
  await shot(page, '11-status-mismatch', null);
  const state = await page.evaluate(() => {
    const items = [...document.querySelectorAll('.ide-statusbar-item')];
    const status = items.find((x) => /Стр \d+/.test(x.textContent ?? ''))?.textContent?.replace(/\s+/g, ' ').trim();
    const lines = [...document.querySelectorAll('.line-highlights > div')];
    const a = document.querySelector('.line-highlights .is-active');
    return { status, active: a ? lines.indexOf(a) + 1 : -1 };
  });
  console.log(`  подсвечена строка ${state.active}, статус "${state.status}"`);
  await page.close();
}

console.log(`\nснимков: ${shots.length}`);
await browser.close();
