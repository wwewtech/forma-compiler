import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(600);

const issues = [];

async function auditZone(label) {
  const report = await page.evaluate(() => {
    const view = document.querySelector('.stage-view');
    if (!view) return { empty: true };
    const vr = view.getBoundingClientRect();
    const problems = [];

    // 1. Горизонтальное переполнение в зоне
    if (view.scrollWidth > view.clientWidth + 1) {
      problems.push(`overflow-x ${view.scrollWidth} > ${view.clientWidth}`);
    }

    // 2. Элементы, выходящие за границы зоны
    for (const el of view.querySelectorAll('.data-table, .tape-card, .tree-scroll, .debugger-panels, .debugger-bar, .subview-toolbar, .table-grid, .table-card')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > vr.right + 2 || r.left < vr.left - 2)) {
        problems.push(`${el.className.split(' ')[0]} выходит за зону`);
      }
    }

    // 3. Наложение ячеек в таблицах
    for (const table of view.querySelectorAll('.data-table')) {
      const ths = [...table.querySelectorAll('thead th')];
      const rects = ths.map((th) => th.getBoundingClientRect());
      for (let i = 0; i < rects.length - 1; i++) {
        if (rects[i].right > rects[i + 1].left + 1) {
          problems.push(`наезд заголовков ${i}/${i + 1}`);
          break;
        }
      }
      // Пустые ячейки нулевой ширины
      if (rects.some((r) => r.width < 10)) problems.push('столбец нулевой ширины');
      // Таблица не доходит до правого края своего контейнера
      const scroll = table.closest('.table-scroll');
      if (scroll) {
        // Таблица не должна вылезать за контейнер; небольшое поле справа допустимо и нужно.
        const sr = scroll.getBoundingClientRect();
        const tableRight = rects[rects.length - 1].right;
        if (tableRight > sr.right + 1) {
          problems.push(`таблица вылезает за край (${Math.round(tableRight)} / ${Math.round(sr.right)})`);
        }
        if (sr.right - tableRight > 24) {
          problems.push(`слишком большое поле справа (${Math.round(sr.right - tableRight)}px)`);
        }
      }
    }

    // 4. Обрезанный текст в заголовках
    for (const label of view.querySelectorAll('.th-label, .stage-tab, .tree-name')) {
      if (label.scrollWidth > label.clientWidth + 2) {
        problems.push(`обрезан текст «${label.textContent.trim().slice(0, 18)}»`);
        break;
      }
    }

    return { problems, height: Math.round(vr.height) };
  });
  if (report.empty) { issues.push(`${label}: пустая зона`); return; }
  report.problems.forEach((p) => issues.push(`${label}: ${p}`));
}

// Проходим все этапы и подвкладки
const stages = [
  { tab: /Лексер/, subs: ['Лексемы', 'Таблицы'] },
  { tab: /Синтаксис/, subs: ['Дерево разбора', 'Вывод', 'Таблица TI'] },
  { tab: /Семантика/, subs: ['Символы', 'Стек типов', 'Таблица TOP'] },
  { tab: /ПОЛИЗ/, subs: null },
  { tab: /Выполнение/, subs: null },
];

for (const stage of stages) {
  await page.locator('.stage-tab', { hasText: stage.tab }).click();
  await page.waitForTimeout(400);
  if (!stage.subs) {
    await auditZone(String(stage.tab));
    continue;
  }
  for (const sub of stage.subs) {
    const btn = page.locator('.segmented-tabs button', { hasText: new RegExp(sub) });
    if (await btn.count()) {
      await btn.first().click();
      await page.waitForTimeout(350);
    }
    await auditZone(`${String(stage.tab)} / ${sub}`);
  }
}

// Программы разных размеров
const programs = ['minimal-derivation', 'valid-4-physics-trajectory', 'err-sem-type-mismatch', 'valid-1-radices-and-branch'];
for (const id of programs) {
  await page.locator(`[data-preset-id="${id}"]`).click();
  await page.waitForTimeout(500);
  for (const tab of [/Лексер/, /Синтаксис/, /Семантика/]) {
    await page.locator('.stage-tab', { hasText: tab }).click();
    await page.waitForTimeout(250);
    await auditZone(`${id} / ${String(tab)}`);
  }
}

await browser.close();

console.log(`Проверено зон: ${stages.length}\n`);
if (issues.length === 0) {
  console.log('ПРОБЛЕМ НЕ НАЙДЕНО — все таблицы и блоки в порядке');
} else {
  console.log(`ПРОБЛЕМЫ (${issues.length}):`);
  [...new Set(issues)].forEach((i) => console.log(' -', i));
}
if (errors.length) console.log('\nОШИБКИ JS:', errors.slice(0, 3));
process.exit(issues.length ? 1 : 0);
