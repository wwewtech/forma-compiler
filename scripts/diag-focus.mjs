import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);
await page.keyboard.press("Control+,");
await page.waitForTimeout(600);

for (let i = 0; i < 20; i++) {
  await page.keyboard.press("Tab");
  const info = await page.evaluate(() => {
    const dialog = document.querySelector("dialog[open]");
    const active = document.activeElement;
    return {
      inside: dialog ? dialog.contains(active) : null,
      tag: active?.tagName,
      cls: String(active?.className ?? "").split(" ").slice(0, 2).join("."),
      label: (active?.getAttribute?.("aria-label") || active?.textContent || "").trim().slice(0, 30),
    };
  });
  if (!info.inside) {
    console.log(`нажатие ${i + 1}: фокус ВЫШЕЛ на ${info.tag} .${info.cls} «${info.label}»`);
  }
}
await browser.close();
