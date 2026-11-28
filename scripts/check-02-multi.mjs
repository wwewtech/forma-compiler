import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);

const editor = page.locator(".code-editor");
const val = () => page.evaluate(() => document.querySelector(".code-editor").value);

await editor.click();
await page.keyboard.press("Control+a");
await page.keyboard.press("Delete");
await editor.click();
await page.keyboard.insertText("program var\n  dim a int\nbegin\n  a as 1\nend.");
await page.waitForTimeout(500);

await editor.click();
await page.keyboard.press("Control+Home");
const original = await val();
console.log("исходно строк:", original.split("\n").length);
console.log(JSON.stringify(original));

await page.keyboard.press("Control+d");
await page.waitForTimeout(400);
console.log("\nпосле Ctrl+D строк:", (await val()).split("\n").length);

for (let i = 1; i <= 5; i++) {
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(350);
  const v = await val();
  console.log(`после Ctrl+Z #${i}: строк=${v.split("\n").length}, совпадает с исходным: ${v === original}`);
}
console.log("\nитоговый текст:");
console.log(JSON.stringify(await val()));
await browser.close();
