import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);
const s = await page.evaluate(() => ({
  stages: [...document.querySelectorAll(".stage-tab")].map(t => ({ text: t.textContent.trim(), active: t.classList.contains("is-active") })),
  stageView: document.querySelector(".stage-view")?.textContent?.slice(0, 60),
  hasAutosave: Boolean(localStorage.getItem("forma.workspace.v1")),
}));
console.log(JSON.stringify(s, null, 1));
await browser.close();
