/** Диагностика дефектов скриншотов: тост и прокрутка TN. */
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(1000);

// ── 1. Тост: появляется ли и перекрывает ли статусбар ──
console.log('=== ТОСТ ===');
await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(1200);

const toastInfo = await page.evaluate(() => {
  const t = document.querySelector('.toast, [role="status"], .toast-region');
  if (!t) return null;
  const r = t.getBoundingClientRect();
  const bar = document.querySelector('.ide-statusbar');
  const br = bar ? bar.getBoundingClientRect() : null;
  return {
    exists: true,
    toast: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    statusbar: br ? { y: Math.round(br.y), h: Math.round(br.height) } : null,
    overlaps: br ? (r.bottom > br.top && r.top < br.bottom) : null,
  };
});
console.log('после загрузки пресета:', JSON.stringify(toastInfo));

await page.keyboard.press('Control+Enter');
await page.waitForTimeout(1500);
const toastAfterRun = await page.evaluate(() => {
  const all = [...document.querySelectorAll('.toast, [role="status"]')];
  return all.map(t => {
    const r = t.getBoundingClientRect();
    return { text: t.textContent.trim().slice(0, 40), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  });
});
console.log('после Ctrl+Enter:', JSON.stringify(toastAfterRun));

// Сколько живёт тост
console.log('\nпроверяю, исчезает ли тост со временем:');
for (const wait of [2000, 4000, 6000, 8000]) {
  await page.waitForTimeout(wait === 2000 ? 2000 : 2000);
  const c = await page.locator('.toast').count();
  console.log(`  через ~${wait/1000}с: тостов ${c}`);
  if (c === 0) break;
}

// ── 2. TN: сколько строк видно, есть ли прокрутка ──
console.log('\n=== TN НА РИС. 5.2 ===');
await page.locator('.stage-tab', { hasText: /Лексер/ }).click();
await page.waitForTimeout(600);
await page.locator('.segmented-tabs button', { hasText: /Таблицы/ }).click();
await page.waitForTimeout(800);

const tnInfo = await page.evaluate(() => {
  const card = [...document.querySelectorAll('.board-card')].find(c =>
    c.querySelector('.board-card-title')?.textContent?.includes('TN'));
  if (!card) return null;
  const body = card.querySelector('.board-card-body');
  const rows = [...card.querySelectorAll('.board-row')];
  const br = body.getBoundingClientRect();
  // Какие строки полностью видны
  const visible = rows.map((r, i) => {
    const rr = r.getBoundingClientRect();
    const fullyVisible = rr.top >= br.top - 1 && rr.bottom <= br.bottom + 1;
    const partiallyVisible = rr.bottom > br.top && rr.top < br.bottom;
    return { i: i + 1, fullyVisible, partiallyVisible, bottom: Math.round(rr.bottom), bodyBottom: Math.round(br.bottom) };
  });
  return {
    totalRows: rows.length,
    bodyH: Math.round(br.height),
    bodyScrollH: body.scrollHeight,
    scrollable: body.scrollHeight > body.clientHeight,
    visible,
  };
});
console.log('TN:', JSON.stringify({ totalRows: tnInfo.totalRows, bodyH: tnInfo.bodyH, bodyScrollH: tnInfo.bodyScrollH, scrollable: tnInfo.scrollable }));
console.log('строки:');
tnInfo.visible.forEach(v => console.log(`  [${v.i}] полностью=${v.fullyVisible} частично=${v.partiallyVisible} низ=${v.bottom} граница=${v.bodyBottom}`));

await browser.close();
