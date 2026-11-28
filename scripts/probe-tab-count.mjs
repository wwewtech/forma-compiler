import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);

await page.evaluate(() => { document.activeElement?.blur(); document.body.focus(); });
let presses = 0;
for (let i = 0; i < 60; i++) {
  await page.keyboard.press("Tab");
  presses++;
  const reached = await page.evaluate(() => document.activeElement?.classList?.contains("code-editor") === true);
  if (reached) break;
}
console.log("Tab до редактора (базовый замер):", presses);

const focusables = await page.evaluate(() => {
  const sel = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const all = [...document.querySelectorAll(sel)].filter(el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  return { total: all.length, programs: document.querySelectorAll(".program-item").length };
});
console.log(JSON.stringify(focusables));
await browser.close();
