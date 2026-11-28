import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);

const editor = page.locator(".code-editor");
const status = () => page.evaluate(() => {
  const items = [...document.querySelectorAll(".ide-statusbar-item")];
  const pos = items.find(i => /Стр \d+/.test(i.textContent ?? ""));
  return pos?.textContent.replace(/\s+/g, " ").trim();
});

// Открываем программу Б напрямую, без переключения
await page.locator("[data-preset-id=\"valid-3-while-euclid\"]").click();
await page.waitForTimeout(1000);
console.log("после прямой загрузки:", await status());
console.log("строк в программе:", await page.evaluate(() => document.querySelector(".code-editor").value.split("\n").length));

// Ставим курсор в начало, потом двигаем вниз
await editor.click();
await page.keyboard.press("Control+Home");
await page.waitForTimeout(400);
console.log("после Ctrl+Home:", await status());
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(400);
console.log("после ArrowDown:", await status());
await page.keyboard.press("ArrowDown");
await page.waitForTimeout(400);
console.log("после второго ArrowDown:", await status());
await browser.close();
