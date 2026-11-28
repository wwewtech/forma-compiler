import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(800);

const info = await page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    if (r.height > 1500) {
      out.push({
        tag: el.tagName,
        cls: String(el.className).split(" ").slice(0, 3).join("."),
        h: Math.round(r.height),
        w: Math.round(r.width),
      });
    }
  }
  return { scrollH: document.documentElement.scrollHeight, bodyH: document.body.scrollHeight, tall: out.slice(0, 8) };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
