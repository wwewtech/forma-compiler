import { chromium } from 'playwright';

/** Диагностика: что происходит с кареткой при наборе текста (sourceCode меняется на каждый символ). */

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
    const scrollTop = document.querySelector('.code-scroll')?.scrollTop;
    return {
      status,
      readout,
      scrollTop,
      real: `Стр ${before.length}, Стлб ${(before.at(-1)?.length ?? 0) + 1}`,
      selectionStart: ta.selectionStart,
    };
  });

// ставим каретку в конец
await page.locator('.code-editor').click();
await page.keyboard.press('Control+End');
await page.waitForTimeout(300);
console.log('после Ctrl+End:', await read());

// скроллируем вверх, чтобы понять, прыгает ли scrollTop
await page.evaluate(() => { document.querySelector('.code-scroll').scrollTop = 0; });
await page.waitForTimeout(100);

// набираем один символ в конце
await page.keyboard.type('#');
await page.waitForTimeout(500);
console.log('после набора "#":', await read());

// ещё два символа
await page.keyboard.type('x');
await page.waitForTimeout(300);
await page.keyboard.type('y');
await page.waitForTimeout(500);
console.log('после набора "xy":', await read());

// Backspace
await page.keyboard.press('Backspace');
await page.waitForTimeout(400);
console.log('после Backspace:', await read());

// что видно в консоли редактора (readout внутри EditorPane)
await browser.close();
