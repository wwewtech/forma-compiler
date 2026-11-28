import { chromium } from 'playwright';

/** Серия 10: дерево разбора, панели этапов, взаимодействие. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(800);
await page.keyboard.press('Control+Enter');
await page.waitForTimeout(900);
await page.locator('.stage-tab', { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(600);

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

// ── 1. Дерево построено ──
const tree = await page.evaluate(() => ({
  nodes: document.querySelectorAll('.graph-node').length,
  wires: document.querySelectorAll('.graph-wires path').length,
  rules: document.querySelectorAll('.graph-node.is-rule').length,
  terminals: document.querySelectorAll('.graph-node.is-terminal').length,
}));
check('Дерево содержит узлы', tree.nodes > 10, `${tree.nodes} узлов`);
check('Связей на одну меньше, чем узлов', tree.wires === tree.nodes - 1, `${tree.wires} связей, ${tree.nodes} узлов`);
check('Есть и правила, и терминалы', tree.rules > 0 && tree.terminals > 0, `${tree.rules}/${tree.terminals}`);

// ── 2. Узлы не перекрываются ──
const overlaps = await page.evaluate(() => {
  const nodes = [...document.querySelectorAll('.graph-node')];
  const boxes = nodes.map((n) => n.getBoundingClientRect());
  let count = 0;
  for (let i = 0; i < Math.min(boxes.length, 120); i++) {
    for (let j = i + 1; j < Math.min(boxes.length, 120); j++) {
      const a = boxes[i], b = boxes[j];
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) count++;
    }
  }
  return count;
});
check('Узлы дерева не перекрываются', overlaps === 0, `${overlaps} пересечений`);

// ── 3. Связи не проходят сквозь узлы ──
const wiresThrough = await page.evaluate(() => {
  const paths = [...document.querySelectorAll('.graph-wires path')].slice(0, 40);
  const nodes = [...document.querySelectorAll('.graph-node')].slice(0, 40).map((n) => n.getBoundingClientRect());
  let bad = 0;
  for (const p of paths) {
    const len = p.getTotalLength();
    for (let t = 0.2; t < 0.9; t += 0.2) {
      const pt = p.getPointAtLength(len * t);
      const svg = p.ownerSVGElement.getBoundingClientRect();
      const x = svg.left + pt.x, y = svg.top + pt.y;
      if (nodes.some((n) => x > n.left + 2 && x < n.right - 2 && y > n.top + 2 && y < n.bottom - 2)) { bad++; break; }
    }
  }
  return bad;
});
check('Связи не проходят сквозь узлы', wiresThrough === 0, `${wiresThrough} связей`);

// ── 4. Клик по правилу сворачивает ──
const beforeCollapse = await page.locator('.graph-node').count();
await page.locator('.graph-node.is-rule').first().click();
await page.waitForTimeout(600);
const afterCollapse = await page.locator('.graph-node').count();
check('Клик по правилу сворачивает узел', afterCollapse < beforeCollapse, `${beforeCollapse} → ${afterCollapse}`);

// ── 5. Повторный клик разворачивает ──
await page.locator('.graph-node.is-rule').first().click();
await page.waitForTimeout(600);
const afterExpand = await page.locator('.graph-node').count();
check('Повторный клик разворачивает', afterExpand > afterCollapse, `${afterCollapse} → ${afterExpand}`);

// ── 6. Клик по терминалу подсвечивает строку кода ──
await page.locator('.tree-tools .text-button', { hasText: 'Развернуть' }).click();
await page.waitForTimeout(700);
const term = page.locator('.graph-node.is-terminal').first();
await term.click();
await page.waitForTimeout(600);
const highlight = await page.evaluate(() => ({
  highlight: document.querySelectorAll('.line-highlights .is-active').length,
  gutter: document.querySelectorAll('.line-number-gutter .is-active').length,
}));
check('Клик по терминалу подсвечивает строку', highlight.highlight === 1, `${highlight.highlight}`);

// ── 7. Свёрнутый узел показывает счётчик детей ──
await page.locator('.graph-node.is-rule').first().click();
await page.waitForTimeout(600);
const collapsedBadge = await page.evaluate(() => {
  const node = document.querySelector('.graph-node.is-collapsed');
  return node ? node.textContent.trim() : null;
});
check('Свёрнутый узел показывает количество детей', collapsedBadge !== null, collapsedBadge ?? 'нет');

// ── 8. Зум работает ──
const zoomBefore = await page.evaluate(() => document.querySelector('.tree-zoom span')?.textContent);
await page.locator('.tree-zoom button[aria-label="Уменьшить масштаб"]').click();
await page.waitForTimeout(400);
const zoomAfter = await page.evaluate(() => document.querySelector('.tree-zoom span')?.textContent);
check('Зум уменьшается', zoomBefore !== zoomAfter, `${zoomBefore} → ${zoomAfter}`);

// ── 9. Зум имеет пределы ──
for (let i = 0; i < 15; i++) {
  await page.locator('.tree-zoom button[aria-label="Уменьшить масштаб"]').click();
  await page.waitForTimeout(80);
}
const zoomMin = await page.evaluate(() => document.querySelector('.tree-zoom span')?.textContent);
check('Зум не уходит ниже 35%', parseInt(zoomMin ?? '0') >= 35, zoomMin ?? '');
for (let i = 0; i < 30; i++) {
  await page.locator('.tree-zoom button[aria-label="Увеличить масштаб"]').click();
  await page.waitForTimeout(50);
}
const zoomMax = await page.evaluate(() => document.querySelector('.tree-zoom span')?.textContent);
check('Зум не поднимается выше 200%', parseInt(zoomMax ?? '999') <= 200, zoomMax ?? '');

// ── 10. Переключение вкладок сохраняет дерево ──
await page.locator('.stage-tab', { hasText: /ПОЛИЗ/ }).click();
await page.waitForTimeout(400);
await page.locator('.stage-tab', { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(600);
const treeAfter = await page.evaluate(() => document.querySelectorAll('.graph-node').length);
check('Дерево сохраняется при переключении вкладок', treeAfter > 0, `${treeAfter} узлов`);

// ── 11. Вывод: прокрутка больших таблиц ──
await page.locator('.segmented-tabs button', { hasText: /Вывод/ }).click();
await page.waitForTimeout(600);
const derivation = await page.evaluate(() => {
  const scroll = document.querySelector('.stage-view .table-scroll');
  return { scrollH: scroll?.scrollHeight, clientH: scroll?.clientHeight, rows: document.querySelectorAll('.stage-view .data-table tbody tr').length };
});
check('Таблица вывода прокручивается', derivation.scrollH > derivation.clientH,
  `${derivation.rows} строк, ${derivation.clientH}/${derivation.scrollH}px`);

// ── 12. Таблица TI ──
await page.locator('.segmented-tabs button', { hasText: /Таблица TI/ }).click();
await page.waitForTimeout(600);
const ti = await page.evaluate(() => ({
  rows: document.querySelectorAll('.stage-view .data-table tbody tr').length,
  headers: [...document.querySelectorAll('.stage-view .data-table thead th')].map((t) => t.textContent.trim()),
}));
check('Таблица TI содержит строки', ti.rows > 0, `${ti.rows} строк`);
check('Таблица TI содержит заголовки', ti.headers.length >= 4, ti.headers.join(', '));

const failed = results.filter((r) => !r.ok);
console.log(`\n${'='.repeat(56)}\nПРОЙДЕНО: ${results.length - failed.length} / ${results.length}`);
if (failed.length) {
  console.log('\nНАЙДЕННЫЕ ПРОБЛЕМЫ:');
  failed.forEach((r) => console.log(`  • ${r.name}${r.detail ? ` — ${r.detail}` : ''}`));
}
await browser.close();
process.exit(0);
