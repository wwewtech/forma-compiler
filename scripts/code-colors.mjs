import { chromium } from 'playwright';

const browser = await chromium.launch();

function luminance({ r, g, b }) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function parse(css) {
  const m = css.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) } : null;
}

function contrast(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** CIE76 colour distance, enough to tell whether two tokens read as different hues. */
function distance(a, b) {
  const toLab = ({ r, g, b }) => {
    const f = (v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    const [R, G, B] = [f(r), f(g), f(b)];
    const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
    const y = R * 0.2126 + G * 0.7152 + B * 0.0722;
    const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
    const t = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
    return [116 * t(y) - 16, 500 * (t(x) - t(y)), 200 * (t(y) - t(z))];
  };
  const [l1, a1, b1] = toLab(a);
  const [l2, a2, b2] = toLab(b);
  return Math.sqrt((l1 - l2) ** 2 + (a1 - a2) ** 2 + (b1 - b2) ** 2);
}

const failures = [];
const TOKENS = ['keyword', 'type', 'bool', 'number', 'comment', 'operator', 'identifier', 'plain'];

for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, colorScheme: theme });
  const page = await context.newPage();
  await page.addInitScript((mode) => {
    localStorage.setItem('forma.settings.v1', JSON.stringify({ theme: mode, fontSize: 14, lineNumbers: true, wordWrap: false }));
  }, theme);
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
  await page.waitForSelector('.code-editor');
  await page.waitForTimeout(350);

  const data = await page.evaluate(() => {
    const probe = document.querySelector('.code-scroll');
    let bg = 'rgb(255, 255, 255)';
    let node = probe;
    while (node) {
      const value = getComputedStyle(node).backgroundColor;
      if (value && !/rgba?\([^)]*,\s*0\)/.test(value) && value !== 'transparent') { bg = value; break; }
      node = node.parentElement;
    }
    const tokens = {};
    for (const el of document.querySelectorAll('.code-highlight span')) {
      const cls = [...el.classList].find((c) => c.startsWith('syntax-'));
      if (!cls || tokens[cls]) continue;
      tokens[cls] = getComputedStyle(el).color;
    }
    return { bg, tokens };
  });

  const bg = parse(data.bg) ?? { r: 255, g: 255, b: 255 };
  console.log(`\n=== ${theme} (фон ${data.bg}) ===`);

  const seen = {};
  for (const token of TOKENS) {
    const color = data.tokens[`syntax-${token}`];
    if (!color) {
      console.log(`  ${token.padEnd(11)} не найден в тексте примера`);
      continue;
    }
    const rgb = parse(color);
    const ratio = contrast(rgb, bg);
    seen[token] = rgb;
    const ok = ratio >= 4.5;
    if (!ok) failures.push(`[${theme}] ${token}: контраст ${ratio.toFixed(2)} < 4.5`);
    console.log(`  ${token.padEnd(11)} ${color.padEnd(20)} контраст ${ratio.toFixed(2)} ${ok ? '' : '← НИЗКИЙ'}`);
  }

  // Distinctness: every pair must differ enough to be told apart at a glance.
  const names = Object.keys(seen);
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      const d = distance(seen[names[i]], seen[names[j]]);
      if (d < 8) failures.push(`[${theme}] ${names[i]} и ${names[j]} почти одного цвета (ΔE ${d.toFixed(1)})`);
    }
  }

  await context.close();
}

await browser.close();
console.log(`\nПРОБЛЕМЫ: ${failures.length}`);
failures.forEach((f) => console.log(' -', f));
process.exit(failures.length ? 1 : 0);
