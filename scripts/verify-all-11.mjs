import { chromium } from 'playwright';

/**
 * Полная перепроверка всех 11 записанных дефектов.
 *
 * Для каждого: что делаем, что меряем, вердикт (подтверждён / опровергнут),
 * классификация UI (визуально / вёрстка) или UX (поведение / взаимодействие).
 * Каждая проверка — 3 повтора.
 */

const browser = await chromium.launch();
const results = [];

const record = (id, name, kind, verdict, evidence) => {
  results.push({ id, name, kind, verdict, evidence });
  const mark = verdict === 'подтверждён' ? 'ПОДТВЕРЖДЁН' : verdict === 'опровергнут' ? 'ОПРОВЕРГНУТ' : verdict;
  console.log(`\n[${id}] ${name}`);
  console.log(`  класс: ${kind}`);
  console.log(`  вердикт: ${mark}`);
  console.log(`  доказательство: ${evidence}`);
};

const fresh = async (opts = {}) => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, ...opts });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(800);
  return page;
};

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 1: Shift+Tab добавляет отступ
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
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
    const before = (await editor.inputValue()).split('\n')[3];
    await page.keyboard.press('Shift+Tab');
    await page.waitForTimeout(400);
    const after = (await editor.inputValue()).split('\n')[3];
    details.push(`${JSON.stringify(before)}(${before.length}) → ${JSON.stringify(after)}(${after.length})`);
    if (after.length >= before.length) fails += 1;
    await page.close();
  }
  record('1', 'Shift+Tab добавляет отступ вместо удаления', 'UX — поведение клавиатуры',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. ${details[0]}`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 2: Ctrl+Z не отменяет Ctrl+D
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await page.keyboard.insertText('program var\n  dim a int\nbegin\n  a as 1\nend.');
    await page.waitForTimeout(400);
    await editor.click();
    await page.keyboard.press('Control+Home');
    const before = (await editor.inputValue()).split('\n').length;
    await page.keyboard.press('Control+d');
    await page.waitForTimeout(300);
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(500);
    const after = (await editor.inputValue()).split('\n').length;
    details.push(`${before}→${after}`);
    if (after !== before) fails += 1;
    await page.close();
  }
  record('2', 'Ctrl+Z не отменяет дублирование строки', 'UX — поведение клавиатуры',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. строки: ${details.join(', ')}`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 3: статус не сбрасывается при смене программы
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
    await page.waitForTimeout(700);
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+End');
    await page.waitForTimeout(400);
    await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
    await page.waitForTimeout(800);
    const state = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.ide-statusbar-item')];
      const status = items.find((x) => /Стр \d+/.test(x.textContent ?? ''))?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
      return { status, lines: document.querySelector('.code-editor').value.split('\n').length };
    });
    details.push(`"${state.status}" при ${state.lines} строках`);
    if (state.status !== 'Стр 1, Стлб 1') fails += 1;
    await page.close();
  }
  record('3', 'Статусбар не сбрасывается при смене программы', 'UI — текст индикатора',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. ${details[0]}`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 4: фокус выходит за пределы модального окна
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('Control+,');
    await page.waitForTimeout(700);
    let escaped = 0;
    for (let k = 0; k < 25; k += 1) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => {
        const d = document.querySelector('dialog[open]');
        return d ? d.contains(document.activeElement) : false;
      });
      if (!inside && escaped === 0) escaped = k + 1;
    }
    details.push(`выход на ${escaped}`);
    if (escaped > 0) fails += 1;
    await page.close();
  }
  record('4', 'Фокус выходит за пределы окна настроек', 'UX — доступность с клавиатуры',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. ${details[0]}`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 5: ширина столбца сбрасывается при смене этапа
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(800);
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(500);
    const width0 = await page.evaluate(() =>
      Math.round(document.querySelectorAll('.data-table thead th')[2].getBoundingClientRect().width));
    const handle = page.locator('.data-table thead th:nth-child(3) .col-resizer');
    const box = await handle.boundingBox();
    if (box) {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 70, box.y + box.height / 2, { steps: 10 });
      await page.mouse.up();
      await page.waitForTimeout(500);
    }
    const width1 = await page.evaluate(() =>
      Math.round(document.querySelectorAll('.data-table thead th')[2].getBoundingClientRect().width));
    await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
    await page.waitForTimeout(400);
    await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
    await page.waitForTimeout(600);
    const width2 = await page.evaluate(() =>
      Math.round(document.querySelectorAll('.data-table thead th')[2].getBoundingClientRect().width));
    details.push(`${width0}→${width1}→${width2}`);
    if (width1 !== width0 && width2 === width0) fails += 1;
    await page.close();
  }
  record('5', 'Ширина столбца сбрасывается при смене этапа', 'UI — сохранение раскладки',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. ширины: ${details[0]}`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 6: мобильная раскладка раздувает страницу
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
    await page.waitForSelector('.code-editor');
    await page.waitForTimeout(700);
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(900);
    const m = await page.evaluate(() => ({
      overflow: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      mobile: Boolean(document.querySelector('.mobile-workspace')),
    }));
    details.push(`${m.overflow}px`);
    if (m.mobile && m.overflow > 500) fails += 1;
    await page.close();
  }
  record('6', 'Мобильная раскладка раздувает страницу', 'UI — вёрстка',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. переполнение: ${details[0]} при окне 700px`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 7: до редактора много нажатий Tab
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.evaluate(() => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      document.body.focus();
    });
    await page.waitForTimeout(250);
    let presses = 0;
    for (let k = 0; k < 70; k += 1) {
      await page.keyboard.press('Tab');
      presses += 1;
      const reached = await page.evaluate(() =>
        document.activeElement?.classList?.contains('code-editor') === true);
      if (reached) break;
    }
    details.push(`${presses}`);
    if (presses > 20) fails += 1;
    await page.close();
  }
  record('7', 'До редактора кода много нажатий Tab', 'UX — доступность с клавиатуры',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. нажатий: ${details[0]}`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 8: размер отступа не применяется
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.keyboard.press('Control+,');
    await page.waitForTimeout(600);
    await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
    await page.waitForTimeout(300);
    await page.locator('.settings-choice button', { hasText: '4' }).first().click();
    await page.waitForTimeout(500);
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('forma.settings.v1') ?? '{}').indentSize);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    const editor = page.locator('.code-editor');
    await editor.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Delete');
    await editor.click();
    await page.keyboard.press('Tab');
    await page.waitForTimeout(400);
    const spaces = (await editor.inputValue()).length;
    details.push(`сохранено ${stored}, вставлено ${spaces}`);
    if (stored === 4 && spaces !== 4) fails += 1;
    await page.close();
  }
  record('8', 'Настройка «Размер отступа» не применяется', 'UX — настройка не действует',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. ${details[0]}`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 9: ширина табуляции ни на что не влияет
//
// ИСПРАВЛЕНИЕ ТЕСТА. Раньше проверка была такой же, как в дефекте 8:
// нажимали Tab и мерили число вставленных пробелов. Это неверно — по
// EditorPane.tsx:267 вставка Tab зависит ТОЛЬКО от indentSize, а tabSize
// управляет ДРУГИМ: CSS-свойством tab-size (визуальная ширина табуляции,
// index.css:1170). Из-за этого тест «подтверждал» несуществующий дефект.
//
// Правильная проверка: переключить tabSize и измерить CSS-свойство
// tab-size у .code-editor.
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.keyboard.press('Control+,');
    await page.waitForTimeout(600);
    await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
    await page.waitForTimeout(300);
    // Выбираем 4 для «Ширина табуляции» (второй блок .settings-choice)
    await page.locator('.settings-choice').nth(1).locator('button', { hasText: '4' }).click();
    await page.waitForTimeout(500);
    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('forma.settings.v1') ?? '{}').tabSize);
    const cssTabSize = await page.evaluate(() =>
      getComputedStyle(document.querySelector('.code-editor')).tabSize);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    details.push(`сохранено ${stored}, CSS tab-size ${cssTabSize}`);
    if (stored === 4 && cssTabSize === '4') {
      // дефект опровергнут: настройка действует
    } else {
      fails += 1;
    }
    await page.close();
  }
  record('9', 'Настройка «Ширина табуляции» ни на что не влияет', 'UX — настройка не действует',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. ${details[0]}`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 10: автозапуск не работает
//
// ИСПРАВЛЕНИЕ ТЕСТА. Раньше строка вставлялась через Control+End, то есть
// ПОСЛЕ завершающей точки «end.». Лексер останавливается на точке (2,11),
// поэтому число лексем не менялось — тест «подтверждал» несуществующий
// дефект. Вставлять надо ВНУТРЬ программы (перед «end.»).
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
    const page = await fresh();
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(800);
    await page.keyboard.press('Control+,');
    await page.waitForTimeout(600);
    await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
    await page.waitForTimeout(300);
    const toggle = page.locator('.switch-control[aria-label="Запуск после правки"]');
    await toggle.click();
    await page.waitForTimeout(500);
    const enabled = await toggle.getAttribute('aria-checked');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const editor = page.locator('.code-editor');
    await editor.click();
    const before = await page.evaluate(() =>
      (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*лексем/)?.[1] ?? null);
    // Ставим каретку на предпоследнюю строку (перед «end.») и вставляем
    // оператор ВНУТРЬ программы.
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('End');
    await page.keyboard.insertText('\nwrite(98765);');
    await page.waitForTimeout(2000);
    const after = await page.evaluate(() =>
      (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*лексем/)?.[1] ?? null);
    details.push(`включён=${enabled}, лексем ${before}→${after}`);
    if (enabled === 'true' && before === after) fails += 1;
    await page.close();
  }
  record('10', 'Настройка «Запуск после правки» не работает', 'UX — настройка не действует',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. ${details[0]}`);
}

// ══════════════════════════════════════════════════════════
// ДЕФЕКТ 11: статус не обновляется при клике по строке таблицы
// ══════════════════════════════════════════════════════════
{
  let fails = 0;
  const details = [];
  for (let i = 0; i < 3; i += 1) {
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
    if (target === null) { await page.close(); continue; }
    await page.locator('.stage-view .data-table tbody tr').nth(target).click();
    await page.waitForTimeout(700);
    const state = await page.evaluate(() => {
      const items = [...document.querySelectorAll('.ide-statusbar-item')];
      const status = items.find((x) => /Стр \d+/.test(x.textContent ?? ''))?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
      const lines = [...document.querySelectorAll('.line-highlights > div')];
      const a = document.querySelector('.line-highlights .is-active');
      return { status, active: a ? lines.indexOf(a) + 1 : -1 };
    });
    details.push(`подсветка ${state.active}, статус "${state.status}"`);
    if (state.active === 5 && !state.status.includes('5')) fails += 1;
    await page.close();
  }
  record('11', 'Статусбар не обновляется при клике по строке таблицы', 'UI — текст индикатора',
    fails === 3 ? 'подтверждён' : 'опровергнут',
    `${fails}/3. ${details[0]}`);
}

// ══════════════════════════════════════════════════════════
// ИТОГ
// ══════════════════════════════════════════════════════════
console.log(`\n${'═'.repeat(70)}`);
console.log('ИТОГ');
console.log('═'.repeat(70));
const confirmed = results.filter((r) => r.verdict === 'подтверждён');
const refuted = results.filter((r) => r.verdict !== 'подтверждён');
console.log(`подтверждено: ${confirmed.length} / ${results.length}`);
console.log(`опровергнуто: ${refuted.length}`);
if (refuted.length) {
  console.log('\nопровергнутые:');
  refuted.forEach((r) => console.log(`  [${r.id}] ${r.name} — ${r.evidence}`));
}
console.log('\nпо классам:');
const ui = confirmed.filter((r) => r.kind.startsWith('UI'));
const ux = confirmed.filter((r) => r.kind.startsWith('UX'));
console.log(`  UI (внешний вид, вёрстка, раскладка): ${ui.length}`);
ui.forEach((r) => console.log(`    [${r.id}] ${r.name}`));
console.log(`  UX (поведение, взаимодействие): ${ux.length}`);
ux.forEach((r) => console.log(`    [${r.id}] ${r.name}`));

await browser.close();
