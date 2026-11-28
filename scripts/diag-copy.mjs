import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(800);

const buttons = await page.evaluate(() => {
  const consoleEl = document.querySelector(".console");
  if (!consoleEl) return { found: false };
  return {
    found: true,
    buttons: [...consoleEl.querySelectorAll("button")].map(b => ({
      text: b.textContent.trim().slice(0, 30),
      label: b.getAttribute("aria-label"),
      title: b.getAttribute("title"),
    })),
  };
});
console.log(JSON.stringify(buttons, null, 1));
await browser.close();
