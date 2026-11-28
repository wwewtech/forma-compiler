import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(900);

console.log("=== ДЕФЕКТ: активный этап не сохраняется ===");
await page.locator(".stage-tab", { hasText: /Семантика/ }).click();
await page.waitForTimeout(500);
console.log("выбрали этап:", (await page.locator(".stage-tab.is-active").innerText()).trim());

const stored = await page.evaluate(() => {
  const raw = localStorage.getItem("forma.workspace.v1");
  return raw ? Object.keys(JSON.parse(raw)) : null;
});
console.log("что сохраняется в workspace:", JSON.stringify(stored));

await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(1000);
console.log("после перезагрузки активен:", (await page.locator(".stage-tab.is-active").innerText()).trim());

// Проверяем ещё: сохраняется ли прокрутка редактора
await page.locator(".code-editor").click();
await page.keyboard.press("Control+End");
await page.waitForTimeout(800);
const scrollBefore = await page.evaluate(() => document.querySelector(".code-scroll")?.scrollTop);
await page.reload({ waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(1000);
const scrollAfter = await page.evaluate(() => document.querySelector(".code-scroll")?.scrollTop);
console.log("\nпрокрутка редактора: до перезагрузки", scrollBefore, "→ после", scrollAfter);
await browser.close();
