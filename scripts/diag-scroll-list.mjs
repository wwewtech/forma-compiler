import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 800 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);

const info = await page.evaluate(() => {
  const out = [];
  let el = document.querySelector(".program-item");
  while (el && out.length < 8) {
    const cs = getComputedStyle(el);
    out.push({
      cls: String(el.className).split(" ")[0] || el.tagName,
      scrollH: el.scrollHeight,
      clientH: el.clientHeight,
      overflowY: cs.overflowY,
    });
    el = el.parentElement;
  }
  return out;
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
