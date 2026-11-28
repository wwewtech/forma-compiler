import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);

// Считаем все фокусируемые элементы
const focusables = await page.evaluate(() => {
  const sel = 'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
  return [...document.querySelectorAll(sel)].map((el, i) => ({
    i,
    tag: el.tagName,
    cls: String(el.className).split(" ").slice(0, 2).join("."),
    label: (el.getAttribute("aria-label") || el.getAttribute("title") || el.textContent || "").trim().slice(0, 25),
    visible: el.offsetParent !== null,
  }));
});
console.log("всего фокусируемых:", focusables.length);
console.log("невидимых:", focusables.filter(f => !f.visible).length);

// Где в списке редактор
const editorIdx = focusables.findIndex(f => f.tag === "TEXTAREA");
console.log("индекс редактора в списке:", editorIdx);

// Показываем первые 30
console.log("\nпервые 30:");
focusables.slice(0, 30).forEach(f => console.log(`  ${String(f.i).padStart(2)} ${f.visible ? " " : "×"} ${f.tag.padEnd(8)} ${f.label}`));
await browser.close();
