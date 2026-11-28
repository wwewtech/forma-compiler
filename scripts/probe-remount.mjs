import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);

// Проверяем: сохраняется ли DOM-узел .app-shell при смене этапа
// (если сохраняется — CompilerWorkbench не размонтируется)
const before = await page.evaluate(() => {
  const el = document.querySelector(".app-shell");
  el.dataset.probe = "alive";
  return { marked: el.dataset.probe };
});
await page.keyboard.press("Control+Enter");
await page.waitForTimeout(800);
await page.locator(".stage-tab", { hasText: /ПОЛИЗ/ }).click();
await page.waitForTimeout(500);
await page.locator(".stage-tab", { hasText: /Лексер/ }).click();
await page.waitForTimeout(500);
const after = await page.evaluate(() => {
  const el = document.querySelector(".app-shell");
  return { marked: el?.dataset.probe ?? null };
});
console.log("метка на .app-shell до смены этапа:", before.marked);
console.log("метка после смены этапа:", after.marked);
console.log("CompilerWorkbench НЕ размонтируется:", after.marked === "alive" ? "ДА" : "НЕТ (размонтируется)");
await browser.close();
