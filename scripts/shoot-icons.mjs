import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1760, height: 1400 }, deviceScaleFactor: 2 });
await page.goto("file:///C:/Users/pasha/Desktop/program/icon-variants.html", { waitUntil: "networkidle" });
await page.waitForTimeout(900);
await page.screenshot({ path: "shots/icon-variants.png", fullPage: true });
console.log("обновлён shots/icon-variants.png");
await browser.close();
