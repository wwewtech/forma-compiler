import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);

// Слушатель в bubble-фазе на document — сработает ПОСЛЕ обработчика React
await page.evaluate(() => {
  window.__after = [];
  document.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      window.__after.push({ key: e.key, shift: e.shiftKey, defaultPrevented: e.defaultPrevented });
    }
  }, false);
});

const editor = page.locator(".code-editor");
await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await page.keyboard.insertText("program var\n  dim a int\nbegin\n    a as 1\nend.");
await page.waitForTimeout(400);
await editor.click();
await page.keyboard.press("Control+Home");
for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
await page.keyboard.press("End");
await page.waitForTimeout(300);

const before = await page.evaluate(() => ({
  line: document.querySelector(".code-editor").value.split("\n")[3],
  focus: document.activeElement?.className,
}));
await page.keyboard.press("Shift+Tab");
await page.waitForTimeout(500);
const after = await page.evaluate(() => ({
  line: document.querySelector(".code-editor").value.split("\n")[3],
  events: window.__after,
  focus: document.activeElement?.className,
}));

console.log("до:   ", JSON.stringify(before.line));
console.log("после:", JSON.stringify(after.line));
console.log("события после обработчика React:", JSON.stringify(after.events));
console.log("фокус остался в редакторе:", after.focus?.includes("code-editor"));
await browser.close();
