import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(700);

// 1. Обводка на выбранном (is-active) пункте
await page.locator('.program-item.is-active').first().focus();
await page.keyboard.press('Tab');
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(250);
console.log('выбранный под фокусом:', JSON.stringify(await page.evaluate(() => {
  const a = document.activeElement;
  const cs = getComputedStyle(a);
  return { cls: a.className, outline: `${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}`, offset: cs.outlineOffset };
})));

// 2. Shift+Tab из списка — назад к поиску, не проваливаемся во все 35
await page.locator('.program-item.is-active').first().focus();
await page.keyboard.press('Shift+Tab');
await page.waitForTimeout(200);
console.log('Shift+Tab из списка:', JSON.stringify(await page.evaluate(() => ({
  tag: document.activeElement?.tagName,
  label: (document.activeElement?.getAttribute('aria-label') || document.activeElement?.className || '').slice(0, 40),
}))));

// 3. Пустой результат поиска — список не сломан
await page.locator('.rail-search input').fill('zzzz-нет-такого');
await page.waitForTimeout(500);
console.log('пустой поиск:', JSON.stringify(await page.evaluate(() => ({
  items: document.querySelectorAll('.program-item').length,
  empty: document.querySelector('.catalog-empty')?.textContent?.trim(),
}))));
await page.keyboard.press('Tab');
await page.waitForTimeout(150);
console.log('Tab при пустом списке:', await page.evaluate(() => document.activeElement?.className?.slice?.(0, 40) ?? document.activeElement?.tagName));

// 4. Стрелки на отфильтрованном списке + Home/End
await page.locator('.rail-search input').fill('Цикл');
await page.waitForTimeout(500);
await page.locator('.program-item').first().focus();
const seq = [];
for (const k of ['ArrowDown', 'End', 'ArrowUp', 'ArrowUp', 'Home']) {
  await page.keyboard.press(k);
  await page.waitForTimeout(120);
  seq.push(`${k}=${(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '')).slice(0, 28)}`);
}
console.log('фильтр «Цикл»:', seq.join(' | '));

// 5. Стрелки не «съедают» прокрутку страницы / не выходят за границы
await page.locator('.rail-search input').fill('');
await page.waitForTimeout(400);
await page.locator('.program-item').first().focus();
await page.keyboard.press('ArrowUp');
await page.waitForTimeout(120);
console.log('ArrowUp на первом:', await page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 30)));
await page.locator('.program-item').last().focus();
await page.keyboard.press('ArrowDown');
await page.waitForTimeout(120);
console.log('ArrowDown на последнем:', await page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 30)));

await browser.close();
