import { chromium } from 'playwright';

/**
 * Диагностика: срабатывает ли эффект [sourceCode] на каждый символ и что он
 * делает со скроллом/кареткой. insertText не даёт keydown/keyup, поэтому
 * «самокоррекция» из onKeyUp/onClick не маскирует результат эффекта.
 */

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('.code-editor');
await page.waitForTimeout(700);

const read = () =>
  page.evaluate(() => {
    const ta = document.querySelector('.code-editor');
    const before = ta.value.slice(0, ta.selectionStart).split('\n');
    const status = [...document.querySelectorAll('.ide-statusbar-item')]
      .find((i) => /Стр \d+/.test(i.textContent ?? ''))?.textContent?.replace(/\s+/g, ' ').trim();
    const readout = document.querySelector('.editor-caret-readout')?.textContent?.replace(/\s+/g, ' ').trim();
    return {
      status,
      readout,
      scrollTop: Math.round(document.querySelector('.code-scroll')?.scrollTop ?? -1),
      real: `Стр ${before.length}, Стлб ${(before.at(-1)?.length ?? 0) + 1}`,
      selectionStart: ta.selectionStart,
    };
  });

await page.locator('.code-editor').click();
await page.keyboard.press('Control+End');
await page.waitForTimeout(300);
console.log('старт (Ctrl+End):', await read());

// прокручиваем документ вниз программно, чтобы увидеть сброс scrollTop
await page.evaluate(() => {
  const el = document.querySelector('.code-scroll');
  el.scrollTop = el.scrollHeight;
});
await page.waitForTimeout(200);
console.log('после прокрутки вниз:', await read());

// insertText: input без keydown/keyup
await page.keyboard.insertText('Z');
await page.waitForTimeout(600);
console.log('после insertText("Z") в конце:', await read());

// ещё раз — проверим, стабильно ли
await page.keyboard.insertText('Q');
await page.waitForTimeout(600);
console.log('после insertText("Q") в конце:', await read());

await browser.close();
