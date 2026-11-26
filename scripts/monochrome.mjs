import { chromium } from 'playwright';

/**
 * The application chrome must stay strictly monochrome. The code editor is the
 * single sanctioned exception: syntax highlighting is allowed to carry hue,
 * the same way it does in ordinary code editors.
 */
const CODE_TOKENS = new Set([
  '--code-keyword',
  '--code-type',
  '--code-bool',
  '--code-number',
  '--code-comment',
  '--code-operator',
  '--code-identifier',
  '--code-foreground',
]);

const browser = await chromium.launch();

async function checkTheme(theme) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, colorScheme: theme });
  const page = await context.newPage();
  await page.addInitScript((mode) => {
    localStorage.setItem('forma.settings.v1', JSON.stringify({ theme: mode, fontSize: 14, lineNumbers: true, wordWrap: false }));
  }, theme);
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.editor-pane');
  await page.waitForTimeout(400);

  const result = await page.evaluate((codeTokens) => {
    const chrome = new Map();
    const code = new Map();

    const classify = (value, inCodeBlock) => {
      const full = value.length === 4
        ? '#' + value.slice(1).split('').map((c) => c + c).join('')
        : value;
      const r = parseInt(full.slice(1, 3), 16);
      const g = parseInt(full.slice(3, 5), 16);
      const b = parseInt(full.slice(5, 7), 16);
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      if (chroma <= 20) return;
      const target = inCodeBlock ? code : chrome;
      target.set(full, (target.get(full) || 0) + 1);
    };

    for (const sheet of document.styleSheets) {
      let rules;
      try { rules = sheet.cssRules; } catch { continue; }
      const visit = (list) => {
        for (const rule of list) {
          if (rule.cssRules) { visit(rule.cssRules); continue; }
          const text = rule.cssText || '';
          const isCodeRule = /--code-|\.syntax-/.test(text);
          for (const m of text.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g)) {
            classify(m[0], isCodeRule);
          }
        }
      };
      visit(rules);
    }

    // Also verify that no coloured token leaked into chrome computed styles.
    const colouredChromeElements = [];
    for (const el of document.querySelectorAll('.app-header, .desktop-rail, .console, .stage-bar, .subview-toolbar, .app-menu-popup')) {
      const style = getComputedStyle(el);
      for (const prop of ['backgroundColor', 'color', 'borderTopColor']) {
        const m = style[prop].match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (!m) continue;
        const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
        if (Math.max(r, g, b) - Math.min(r, g, b) > 20) {
          colouredChromeElements.push(`${el.className}.${prop}`);
        }
      }
    }

    const declaredCodeTokens = codeTokens.filter((token) =>
      getComputedStyle(document.documentElement).getPropertyValue(token).trim().length > 0);

    return {
      chrome: [...chrome.entries()],
      code: [...code.entries()],
      colouredChromeElements,
      declaredCodeTokens,
      font: getComputedStyle(document.body).fontFamily,
    };
  }, [...CODE_TOKENS]);

  await context.close();
  console.log(`\n=== ${theme} ===`);
  console.log('оболочка — цветных значений:', result.chrome.length);
  result.chrome.forEach(([value, n]) => console.log(`  ПРОБЛЕМА ${value} ×${n}`));
  console.log('редактор — цветовых токенов:', result.declaredCodeTokens.length, `(${result.declaredCodeTokens.join(', ')})`);
  console.log('цветных элементов оболочки:', result.colouredChromeElements.length);
  result.colouredChromeElements.forEach((item) => console.log(`  ПРОБЛЕМА ${item}`));
  console.log('шрифт:', result.font);

  return result.chrome.length === 0 && result.colouredChromeElements.length === 0;
}

const light = await checkTheme('light');
const dark = await checkTheme('dark');
await browser.close();

console.log(`\nИТОГ: оболочка монохромна — ${light && dark ? 'да' : 'нет'}`);
process.exit(light && dark ? 0 : 1);
