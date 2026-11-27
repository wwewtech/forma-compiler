import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(600);
await page.keyboard.press("Control+,");
await page.waitForTimeout(800);

const sections = ["Оформление", "Редактор", "Клавиши", "О программе"];
for (const s of sections) {
  await page.locator(".settings-nav-item", { hasText: s }).click();
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const d = document.querySelector("dialog[open]");
    const bad = [];
    for (const el of d.querySelectorAll(".settings-panel *")) {
      const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(" ").trim();
      if (!own || own.length < 2) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0) continue;
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
      if (Math.round(r.height / lh) > 1) bad.push(own.slice(0, 28));
    }
    const rows = d.querySelectorAll(".settings-row").length;
    return { rows, bad, h: Math.round(d.getBoundingClientRect().height) };
  });
  console.log(`${s.padEnd(14)} строк=${info.rows} высота=${info.h} переносов=${info.bad.length} ${info.bad.length ? JSON.stringify(info.bad) : ""}`);
}
// галочка убрана?
const checks = await page.evaluate(() => {
  const btns = [...document.querySelectorAll(".theme-switch button")];
  return btns.map(b => ({ text: b.textContent.trim(), svgs: b.querySelectorAll("svg").length }));
});
console.log("\nКНОПКИ ТЕМЫ:", JSON.stringify(checks));
await page.locator(".settings-nav-item", { hasText: "Оформление" }).click();
await page.waitForTimeout(400);
await page.locator("dialog[open]").screenshot({ path: "shots/settings-vscode.png" });
await browser.close();
