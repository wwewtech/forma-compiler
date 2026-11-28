import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);

const status = () => page.evaluate(() => {
  const items = [...document.querySelectorAll(".ide-statusbar-item")];
  return items.find(i => /Стр \d+/.test(i.textContent ?? ""))?.textContent?.replace(/\s+/g, " ").trim();
});
const real = () => page.evaluate(() => {
  const ta = document.querySelector(".code-editor");
  const b = ta.value.slice(0, ta.selectionStart).split("\n");
  return { line: b.length, col: (b.at(-1)?.length ?? 0) + 1, sel: ta.selectionStart };
});

await page.locator('[data-preset-id="valid-1-radices-and-branch"]').click();
await page.waitForTimeout(700);
await page.locator(".code-editor").click();
await page.keyboard.press("Control+End");
await page.waitForTimeout(400);
console.log("A: статус =", await status(), "| реально =", JSON.stringify(await real()));

await page.locator('[data-preset-id="valid-3-while-euclid"]').click();
await page.waitForTimeout(900);
console.log("\nпосле смены на B:");
console.log("  статус =", await status());
console.log("  реально =", JSON.stringify(await real()));

// Кликаем в редактор
await page.locator(".code-editor").click();
await page.waitForTimeout(400);
console.log("\nпосле клика в редактор:");
console.log("  статус =", await status());
console.log("  реально =", JSON.stringify(await real()));

await page.keyboard.press("ArrowDown");
await page.waitForTimeout(400);
console.log("\nпосле ArrowDown:");
console.log("  статус =", await status());
console.log("  реально =", JSON.stringify(await real()));
await browser.close();
