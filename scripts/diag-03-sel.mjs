import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);

// Проверяем: куда реально встаёт каретка после смены программы
await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(700);
await page.locator(".code-editor").click();
await page.keyboard.press("Control+End");
await page.waitForTimeout(400);
const a = await page.evaluate(() => {
  const ta = document.querySelector(".code-editor");
  return { sel: ta.selectionStart, len: ta.value.length, focused: document.activeElement === ta };
});
console.log("программа A: selectionStart =", a.sel, "длина =", a.len, "в фокусе =", a.focused);

await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
await page.waitForTimeout(900);
const b = await page.evaluate(() => {
  const ta = document.querySelector(".code-editor");
  return { sel: ta.selectionStart, len: ta.value.length, focused: document.activeElement === ta };
});
console.log("программа B: selectionStart =", b.sel, "длина =", b.len, "в фокусе =", b.focused);
console.log("каретка осталась на прежнем смещении:", b.sel === a.sel ? "ДА" : "нет");
console.log("смещение за пределами документа:", b.sel > b.len ? "ДА (баг)" : "нет");
await browser.close();
