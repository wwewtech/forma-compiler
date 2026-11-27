import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(900);
const s = await page.evaluate(() => ({
  welcome: Boolean(document.querySelector(".stage-welcome")),
  title: document.querySelector(".stage-welcome h3")?.textContent,
  tabs: [...document.querySelectorAll(".stage-welcome-tab")].map(t => t.textContent.trim()),
}));
console.log("ПУСТОЕ СОСТОЯНИЕ:", JSON.stringify(s, null, 1));
await page.locator(".inspector-pane").screenshot({ path: "shots/stage-welcome.png" });
await browser.close();
