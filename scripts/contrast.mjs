import { chromium } from 'playwright';

const base = 'http://127.0.0.1:4173/';
const browser = await chromium.launch();

function parseColor(value) {
  const m = value.match(/rgba?\(([^)]+)\)/);
  if (!m) return null;
  const [r, g, b, a = 1] = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  return { r, g, b, a };
}

function luminance({ r, g, b }) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function ratio(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

async function auditTheme(theme) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, colorScheme: theme });
  const page = await context.newPage();
  await page.addInitScript((mode) => {
    localStorage.setItem('forma.settings.v1', JSON.stringify({ theme: mode, fontSize: 14, lineNumbers: true, wordWrap: false }));
  }, theme);
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('.editor-pane');
  await page.waitForTimeout(500);

  const findings = await page.evaluate(() => {
    const out = [];
    const isVisible = (el) => {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.1) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    // Effective background: walk ancestors until a non-transparent background.
    const bgOf = (el) => {
      let node = el;
      while (node && node !== document.documentElement) {
        const bg = getComputedStyle(node).backgroundColor;
        if (bg && !/rgba?\([^)]*,\s*0\)/.test(bg) && bg !== 'transparent') return bg;
        node = node.parentElement;
      }
      return getComputedStyle(document.body).backgroundColor;
    };

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = node.textContent.trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || !isVisible(el)) continue;
      const style = getComputedStyle(el);
      if (style.textIndent === '-9999px') continue;
      // Skip the transparent textarea overlay (its text is intentionally invisible).
      if (el.classList.contains('code-editor')) continue;
      out.push({
        text: text.slice(0, 34),
        cls: String(el.className).slice(0, 46),
        tag: el.tagName.toLowerCase(),
        color: style.color,
        bg: bgOf(el),
        size: parseFloat(style.fontSize),
        weight: style.fontWeight,
      });
    }
    return out;
  });

  const failures = [];
  for (const f of findings) {
    const fg = parseColor(f.color);
    const bgRaw = parseColor(f.bg);
    if (!fg || !bgRaw) continue;
    // Composite semi-transparent background onto white/black baseline.
    const baseTone = theme === 'dark' ? { r: 17, g: 17, b: 17 } : { r: 255, g: 255, b: 255 };
    const bg = {
      r: bgRaw.r * bgRaw.a + baseTone.r * (1 - bgRaw.a),
      g: bgRaw.g * bgRaw.a + baseTone.g * (1 - bgRaw.a),
      b: bgRaw.b * bgRaw.a + baseTone.b * (1 - bgRaw.a),
    };
    if (fg.a < 1) continue;
    const r = ratio(fg, bg);
    const large = f.size >= 18.66 || (f.size >= 14 && Number(f.weight) >= 700);
    const min = large ? 3 : 4.5;
    if (r < min) failures.push({ ...f, ratio: Number(r.toFixed(2)), min });
  }

  await context.close();
  return { theme, checked: findings.length, failures };
}

const report = [];
for (const theme of ['light', 'dark']) report.push(await auditTheme(theme));
await browser.close();

let total = 0;
for (const r of report) {
  console.log(`\n=== ${r.theme}: проверено ${r.checked} текстовых узлов, проблем ${r.failures.length} ===`);
  const grouped = new Map();
  for (const f of r.failures) {
    const key = `${f.cls} @ ${f.color} on ${f.bg} ${f.size}px`;
    if (!grouped.has(key)) grouped.set(key, f);
  }
  for (const f of grouped.values()) {
    total++;
    console.log(`  ${f.ratio} < ${f.min}  (${f.size}px)  "${f.text}"  [${f.cls}]  ${f.color} / ${f.bg}`);
  }
}
console.log(`\nИТОГО проблем контраста: ${total}`);
process.exit(total ? 1 : 0);
