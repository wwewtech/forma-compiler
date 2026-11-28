import { chromium } from 'playwright';

/** Точные координаты и элементы: где именно виден каждый дефект. */
const browser = await chromium.launch();
const fresh = async (opts = {}) => {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2, ...opts });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(800);
  return page;
};
const box = (el) => {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
};

// 1: где виден результат Shift+Tab
{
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
  await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => {
    const ta = document.querySelector('.code-editor');
    const gutter = document.querySelector('.line-number-gutter');
    const line4 = ta.value.split('\n')[3];
    return {
      line4,
      gutterExists: Boolean(gutter),
      editorBox: (() => { const r = ta.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; })(),
      caretLine: Math.min(ta.value.slice(0, ta.selectionStart).split('\n').length, 99),
    };
  });
  console.log(`[1] строка 4 в редакторе: ${JSON.stringify(info.line4)}`);
  console.log(`    редактор: x=${info.editorBox.x} y=${info.editorBox.y} ${info.editorBox.w}×${info.editorBox.h}`);
  console.log(`    каретка на строке: ${info.caretLine}`);
  await page.close();
}

// 2: состояние консоли после Ctrl+Z
{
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
  await page.waitForTimeout(300);
  const afterDup = await page.evaluate(() => ({
    lines: document.querySelector('.code-editor').value.split('\n').length,
    status: [...document.querySelectorAll('.ide-statusbar-item')].find((x) => /строк/.test(x.textContent ?? ''))?.textContent?.trim(),
  }));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(600);
  const afterUndo = await page.evaluate(() => ({
    lines: document.querySelector('.code-editor').value.split('\n').length,
    status: [...document.querySelectorAll('.ide-statusbar-item')].find((x) => /строк/.test(x.textContent ?? ''))?.textContent?.trim(),
  }));
  console.log(`[2] после Ctrl+D: ${afterDup.lines} строк, в статусе «${afterDup.status}»`);
  console.log(`    после Ctrl+Z: ${afterUndo.lines} строк, в статусе «${afterUndo.status}»`);
  await page.close();
}

// 3: точное место в статусбаре
{
  const page = await fresh();
  await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
  await page.waitForTimeout(700);
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(500);
  await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => {
    const bar = document.querySelector('.ide-statusbar');
    const item = [...document.querySelectorAll('.ide-statusbar-item')].find((x) => /Стр \d+/.test(x.textContent ?? ''));
    const r = item?.getBoundingClientRect();
    return {
      text: item?.textContent?.trim(),
      box: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
      barBox: (() => { const b = bar.getBoundingClientRect(); return { y: Math.round(b.y), h: Math.round(b.height) }; })(),
      docLines: document.querySelector('.code-editor').value.split('\n').length,
    };
  });
  console.log(`[3] элемент статусбара: ${JSON.stringify(info.box)}`);
  console.log(`    текст «${info.text}», документ ${info.docLines} строк`);
  await page.close();
}

// 4: где оказывается фокус
{
  const page = await fresh();
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(700);
  const dialogBox = await page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const r = d.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  });
  for (let k = 0; k < 10; k += 1) await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  const focusInfo = await page.evaluate(() => {
    const a = document.activeElement;
    const d = document.querySelector('dialog[open]');
    return {
      tag: a?.tagName,
      inside: d ? d.contains(a) : null,
      hasOutline: a ? getComputedStyle(a).outlineWidth : null,
      isBody: a === document.body,
    };
  });
  console.log(`[4] окно настроек: ${JSON.stringify(dialogBox)}`);
  console.log(`    после 10 Tab фокус: ${focusInfo.tag}, внутри окна: ${focusInfo.inside}, это body: ${focusInfo.isBody}`);
  await page.close();
}

// 5: ширина столбца в пикселях
{
  const page = await fresh();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(500);
  const before = await page.evaluate(() =>
    Math.round(document.querySelectorAll('.data-table thead th')[2].getBoundingClientRect().width));
  const handle = page.locator('.data-table thead th:nth-child(3) .col-resizer');
  const hb = await handle.boundingBox();
  if (hb) {
    await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
    await page.mouse.down();
    await page.mouse.move(hb.x + hb.width / 2 + 70, hb.y + hb.height / 2, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(500);
  }
  const widened = await page.evaluate(() =>
    Math.round(document.querySelectorAll('.data-table thead th')[2].getBoundingClientRect().width));
  await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
  await page.waitForTimeout(400);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(600);
  const reset = await page.evaluate(() =>
    Math.round(document.querySelectorAll('.data-table thead th')[2].getBoundingClientRect().width));
  const headerText = await page.evaluate(() =>
    document.querySelectorAll('.data-table thead th')[2]?.textContent?.trim());
  console.log(`[5] столбец «${headerText}»: ${before}px → ${widened}px → после возврата ${reset}px`);
  await page.close();
}

// 6: разбивка высот
{
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 });
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(700);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(900);
  const m = await page.evaluate(() => {
    const h = (s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().height) : null; };
    return {
      viewport: window.innerHeight,
      doc: document.documentElement.scrollHeight,
      shell: h('.app-shell'),
      mobile: h('.mobile-workspace'),
      inspector: h('.inspector-pane'),
      stageView: h('.stage-view'),
      tableScroll: h('.table-scroll'),
    };
  });
  console.log(`[6] окно ${m.viewport}px → документ ${m.doc}px`);
  console.log(`    shell=${m.shell} mobile=${m.mobile} inspector=${m.inspector} stageView=${m.stageView} table=${m.tableScroll}`);
  await page.close();
}

// 7: полный путь фокуса
{
  const page = await fresh();
  await page.evaluate(() => { document.activeElement?.blur(); document.body.focus(); });
  await page.waitForTimeout(250);
  const path = [];
  for (let k = 0; k < 46; k += 1) {
    await page.keyboard.press('Tab');
    const f = await page.evaluate(() => {
      const a = document.activeElement;
      return {
        tag: a?.tagName,
        cls: String(a?.className ?? '').split(' ')[0],
        label: (a?.getAttribute?.('aria-label') || a?.textContent || '').trim().slice(0, 24),
        isEditor: a?.classList?.contains('code-editor') === true,
      };
    });
    path.push(`${k + 1}.${f.isEditor ? 'РЕДАКТОР' : f.label || f.cls}`);
    if (f.isEditor) break;
  }
  console.log(`[7] путь фокуса: ${path.slice(0, 9).join(' → ')} … ${path.slice(-2).join(' → ')}`);
  const programCount = await page.evaluate(() => document.querySelectorAll('.program-item').length);
  console.log(`    программ в списке: ${programCount}, всего шагов: ${path.length}`);
  await page.close();
}

// 8-9: настройки
{
  const page = await fresh();
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
  await page.waitForTimeout(400);
  const labels = await page.evaluate(() =>
    [...document.querySelectorAll('.settings-row-label')].map((l) => l.textContent.trim()));
  console.log(`[8-9] строки в разделе «Редактор»: ${JSON.stringify(labels)}`);
  await page.locator('.settings-choice button', { hasText: '4' }).first().click();
  await page.waitForTimeout(300);
  await page.locator('.settings-choice').nth(1).locator('button', { hasText: '4' }).click();
  await page.waitForTimeout(400);
  const state = await page.evaluate(() => ({
    chosen: [...document.querySelectorAll('.settings-choice')].map((g) =>
      g.querySelector('[aria-checked="true"]')?.textContent?.trim()),
    stored: JSON.parse(localStorage.getItem('forma.settings.v1') ?? '{}'),
  }));
  console.log(`    выбрано: ${JSON.stringify(state.chosen)}, сохранено: indentSize=${state.stored.indentSize} tabSize=${state.stored.tabSize}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+a');
  await page.keyboard.press('Delete');
  await editor.click();
  await page.keyboard.press('Tab');
  await page.waitForTimeout(400);
  const len = await page.evaluate(() => document.querySelector('.code-editor').value.length);
  console.log(`    Tab вставил: ${len} пробелов (ожидалось 4)`);
  await page.close();
}

// 10: автозапуск
{
  const page = await fresh();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);
  await page.keyboard.press('Control+,');
  await page.waitForTimeout(600);
  await page.locator('.settings-nav-item', { hasText: 'Редактор' }).click();
  await page.waitForTimeout(300);
  const label = await page.locator('.switch-control[aria-label="Запуск после правки"]').getAttribute('aria-label');
  await page.locator('.switch-control[aria-label="Запуск после правки"]').click();
  await page.waitForTimeout(400);
  const on = await page.locator('.switch-control[aria-label="Запуск после правки"]').getAttribute('aria-checked');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const before = await page.evaluate(() => ({
    lex: (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*лексем/)?.[1],
    lines: (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*строк/)?.[1],
  }));
  const editor = page.locator('.code-editor');
  await editor.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.insertText('\n# строка #');
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({
    lex: (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*лексем/)?.[1],
    lines: (document.querySelector('.ide-statusbar')?.textContent ?? '').match(/(\d+)\s*строк/)?.[1],
  }));
  console.log(`[10] тумблер «${label}» включён: ${on}`);
  console.log(`     до правки: лексем=${before.lex} строк=${before.lines}`);
  console.log(`     после правки: лексем=${after.lex} строк=${after.lines}`);
  console.log(`     пересборка: ${before.lex !== after.lex ? 'ДА' : 'НЕТ'}`);
  await page.close();
}

// 11: два индикатора одной позиции
{
  const page = await fresh();
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(800);
  await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
  await page.waitForTimeout(500);
  const target = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.stage-view .data-table tbody tr')];
    for (let k = 0; k < rows.length; k += 1) {
      const cells = [...rows[k].querySelectorAll('td')];
      const line = Number(cells[cells.length - 1]?.textContent?.trim());
      if (line === 5) return { i: k, text: rows[k].textContent.replace(/\s+/g, ' ').trim().slice(0, 50) };
    }
    return null;
  });
  if (target) await page.locator('.stage-view .data-table tbody tr').nth(target.i).click();
  await page.waitForTimeout(800);
  const state = await page.evaluate(() => {
    const item = [...document.querySelectorAll('.ide-statusbar-item')].find((x) => /Стр \d+/.test(x.textContent ?? ''));
    const lines = [...document.querySelectorAll('.line-highlights > div')];
    const a = document.querySelector('.line-highlights .is-active');
    return {
      statusBar: item?.textContent?.trim(),
      statusBox: item ? (() => { const r = item.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; })() : null,
      editorHighlight: a ? lines.indexOf(a) + 1 : -1,
    };
  });
  console.log(`[11] кликнули по строке таблицы: «${target?.text}`);
  console.log(`     подсветка в редакторе: строка ${state.editorHighlight}`);
  console.log(`     статусбар печатает: «${state.statusBar}» в ${JSON.stringify(state.statusBox)}`);
  await page.close();
}

await browser.close();
