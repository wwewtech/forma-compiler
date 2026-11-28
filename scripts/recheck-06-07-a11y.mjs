import { chromium } from 'playwright';

/** Строгая перепроверка дефектов 6 и 7: Tab-порядок и фокус-ловушка. */
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(900);

// ═══ ДЕФЕКТ 6: сколько Tab до редактора ═══
const focusableCount = await page.evaluate(() => {
  const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const all = [...document.querySelectorAll(sel)].filter((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  });
  const idx = all.findIndex((el) => el.classList.contains('code-editor'));
  return { total: all.length, editorIndex: idx };
});
console.log('=== ДЕФЕКТ 6: Tab-порядок ===');
console.log('всего фокусируемых элементов:', focusableCount.total);
console.log('позиция редактора (0-based):', focusableCount.editorIndex);
console.log('значит, нужно нажатий Tab:', focusableCount.editorIndex);

// Эмпирическая проверка
await page.evaluate(() => { document.activeElement?.blur(); document.body.focus(); });
await page.waitForTimeout(300);
let presses = 0;
let reached = false;
for (let i = 0; i < 70; i += 1) {
  await page.keyboard.press('Tab');
  presses += 1;
  reached = await page.evaluate(() => document.activeElement?.classList?.contains('code-editor') === true);
  if (reached) break;
}
console.log('эмпирически Tab-нажатий:', presses, '| дошло:', reached);

// Контроль: сколько из них — программы
const programItems = await page.evaluate(() =>
  document.querySelectorAll('.program-item').length);
console.log('элементов в списке программ:', programItems);
console.log('проверка: editorIndex ≈ 6 (шапка+поиск) + programItems =', 6 + programItems);

// ═══ ДЕФЕКТ 7: фокус-ловушка ═══
console.log('\n=== ДЕФЕКТ 7: фокус в модальном окне ===');
await page.evaluate(() => { document.activeElement?.blur(); });
await page.keyboard.press('Control+,');
await page.waitForTimeout(800);

const dialogInfo = await page.evaluate(() => {
  const d = document.querySelector('dialog[open]');
  if (!d) return null;
  return {
    isModal: d.matches(':modal'),
    tagName: d.tagName,
    focusables: [...d.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')].length,
  };
});
console.log('диалог открыт, :modal =', dialogInfo?.isModal);
console.log('фокусируемых внутри:', dialogInfo?.focusables);

const path = [];
let escapedAt = null;
for (let i = 0; i < 25; i += 1) {
  await page.keyboard.press('Tab');
  const info = await page.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    const a = document.activeElement;
    return {
      inside: d ? d.contains(a) : false,
      tag: a?.tagName,
      cls: String(a?.className ?? '').slice(0, 30),
    };
  });
  path.push(`${i + 1}: ${info.inside ? 'внутри' : 'ВНЕ'} <${info.tag}>`);
  if (!info.inside && escapedAt === null) escapedAt = i + 1;
}
console.log('фокус вышел на нажатии:', escapedAt);
console.log('первые 12 шагов:', path.slice(0, 12).join(' | '));

await browser.close();
