import { chromium } from "playwright";
const browser = await chromium.launch();
for (const w of [1100, 1050, 1040, 1000, 900, 800]) {
  const page = await browser.newPage({ viewport: { width: w, height: 700 } });
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page.waitForSelector(".code-editor");
  await page.waitForTimeout(700);
  await page.keyboard.press("Control+Enter");
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => ({
    mobile: Boolean(document.querySelector(".mobile-workspace")),
    scrollH: document.documentElement.scrollHeight,
    overflowY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  }));
  console.log(`${w}px: мобильная=${info.mobile} высота=${info.scrollH} переполнение=${info.overflowY}`);
  await page.close();
}
await browser.close();
