import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173/';
const browser = await chromium.launch();
const problems = [];

function report(condition, message) {
  if (!condition) problems.push(message);
}

async function audit(name, width, height, theme = 'light', action) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', (err) => consoleErrors.push(String(err)));

  await page.addInitScript((mode) => {
    localStorage.setItem('forma.settings.v1', JSON.stringify({ theme: mode, fontSize: 14, lineNumbers: true, wordWrap: false }));
  }, theme);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('.editor-pane', { timeout: 15000 });
  await page.waitForTimeout(600);
  if (action) { await action(page); await page.waitForTimeout(600); }

  const data = await page.evaluate(() => {
    const root = document.documentElement;
    const overflowX = root.scrollWidth - root.clientWidth;

    const box = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
    };

    const panels = ['.editor-pane', '.inspector-pane', '.console-dock', '.pipeline', '.stage-view']
      .map((sel) => ({ sel, rect: box(sel) }))
      .filter((entry) => entry.rect);

    // Elements whose text overflows their own box horizontally, excluding
    // elements that intentionally show a truncation ellipsis.
    const clipped = [...document.querySelectorAll('.program-item-title, .breadcrumb-current, .stage-label, .stage-metric, .debugger-counter, .topbar-button span')]
      .filter((el) => getComputedStyle(el).textOverflow !== 'ellipsis')
      .filter((el) => el.scrollWidth > el.clientWidth + 2)
      .map((el) => `${el.className}: "${(el.textContent || '').trim().slice(0, 40)}" ${el.scrollWidth}>${el.clientWidth}`)
      .slice(0, 8);

    // Interactive targets smaller than 24px in either direction.
    const smallTargets = [...document.querySelectorAll('button, input, [role="switch"], textarea')]
      .filter((el) => !el.matches('.sr-only') && !el.closest('.sr-only'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.height < 22 || r.width < 18);
      })
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}:${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`)
      .slice(0, 10);

    const unlabeledButtons = [...document.querySelectorAll('button')]
      .filter((el) => !(el.textContent || '').trim() && !el.getAttribute('aria-label') && !el.getAttribute('title'))
      .map((el) => String(el.className).slice(0, 48));

    const visibleText = document.body.innerText.replace(/\s+/g, ' ').slice(0, 160);

    return {
      overflowX, panels, clipped, smallTargets, unlabeledButtons, visibleText,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      inkColor: getComputedStyle(document.body).color,
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
    };
  });

  report(data.overflowX <= 1, `[${name}] горизонтальное переполнение страницы: ${data.overflowX}px`);
  report(data.unlabeledButtons.length === 0, `[${name}] кнопки без подписи: ${data.unlabeledButtons.join(', ')}`);
  report(data.clipped.length === 0, `[${name}] обрезанный текст: ${data.clipped.join(' | ')}`);
  report(consoleErrors.length === 0, `[${name}] ошибки консоли: ${consoleErrors.slice(0, 3).join(' | ')}`);
  report(data.theme === theme, `[${name}] тема не применилась: ${data.theme}`);
  const editor = data.panels.find((p) => p.sel === '.editor-pane')?.rect;
  const inspector = data.panels.find((p) => p.sel === '.inspector-pane')?.rect;
  if (width >= 1024) {
    report(Boolean(editor && inspector), `[${name}] не найдены обе основные панели`);
    if (editor && inspector) {
      report(editor.w >= 260, `[${name}] редактор слишком узкий: ${editor.w}px`);
      report(inspector.w >= 300, `[${name}] инспектор слишком узкий: ${inspector.w}px`);
      report(Math.abs((editor.x + editor.w) - inspector.x) <= 12, `[${name}] панели разъехались: ${editor.x + editor.w} vs ${inspector.x}`);
    }
  }
  report(data.smallTargets.length === 0, `[${name}] слишком мелкие цели: ${data.smallTargets.join(', ')}`);

  console.log(`\n=== ${name} (${width}x${height}, ${theme}) ===`);
  console.log('bg:', data.bodyBg, '| ink:', data.inkColor, '| overflowX:', data.overflowX);
  data.panels.forEach((p) => console.log(` ${p.sel.padEnd(16)} x=${p.rect.x} y=${p.rect.y} w=${p.rect.w} h=${p.rect.h}`));
  if (data.overflowX > 1 || data.smallTargets.length) console.log('details:', JSON.stringify({ clipped: data.clipped, small: data.smallTargets }, null, 1));

  await context.close();
}

await audit('desktop-light', 1600, 1000, 'light');
await audit('desktop-dark', 1600, 1000, 'dark');
await audit('laptop', 1280, 800, 'light');
await audit('narrow', 1100, 860, 'light');
await audit('tablet-portrait', 900, 1000, 'light');
await audit('mobile', 420, 900, 'light');
await audit('semantic-tab-dark', 1600, 1000, 'dark', async (page) => {
  await page.getByRole('tab', { name: /Семантика/ }).click();
});
await audit('error-state', 1600, 1000, 'light', async (page) => {
  await page.locator('[data-preset-id="err-sem-type-mismatch"]').click();
});
await audit('interpreter', 1600, 1000, 'light', async (page) => {
  await page.getByRole('tab', { name: /Выполнение/ }).click();
});

await browser.close();

console.log(`\n\nПРОБЛЕМЫ: ${problems.length}`);
problems.forEach((p) => console.log(' -', p));
process.exit(problems.length ? 1 : 0);
