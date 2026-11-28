import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);

await page.locator(".rail-search input").fill("while");
await page.waitForTimeout(500);
const results = await page.evaluate(() =>
  [...document.querySelectorAll(".program-item")].map(i => i.textContent.trim().slice(0, 70))
);
console.log("результаты поиска «while»:");
results.forEach((r, i) => console.log(`  ${i + 1}. ${r}`));

// Проверяем прокрутку списка
const scrollInfo = await page.evaluate(() => {
  const candidates = [".rail-scroll", ".rail-list", ".rail-body", ".desktop-rail"];
  const out = {};
  for (const sel of candidates) {
    const el = document.querySelector(sel);
    if (el) out[sel] = { scrollH: el.scrollHeight, clientH: el.clientHeight, overflowY: getComputedStyle(el).overflowY };
  }
  return out;
});
console.log("\nпрокрутка:", JSON.stringify(scrollInfo, null, 1));
await browser.close();
