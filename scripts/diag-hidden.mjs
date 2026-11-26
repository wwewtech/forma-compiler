import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(500);

await page.keyboard.press("Control+,");
await page.waitForTimeout(500);
await page.locator('.switch-control[aria-label="Строка состояния этапов"]').click();
await page.waitForTimeout(400);
await page.keyboard.press("Escape");
await page.waitForTimeout(500);

const state = await page.evaluate(() => {
  const bar = document.querySelector(".ide-statusbar");
  return {
    html: bar.innerHTML.slice(0, 400),
    text: bar.textContent.replace(/\s+/g, " ").trim(),
    items: bar.querySelectorAll(".ide-statusbar-item").length,
    ok: bar.querySelectorAll(".ide-statusbar-item.is-ok").length,
    err: bar.querySelectorAll(".ide-statusbar-item.is-error").length,
    pipeline: bar.querySelectorAll(".pipeline-item").length,
  };
});
console.log(JSON.stringify(state, null, 1));
await browser.close();
