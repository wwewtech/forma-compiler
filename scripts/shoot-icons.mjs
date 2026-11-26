import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1700, height: 1300 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", e => errors.push(String(e)));
await page.goto("file:///C:/Users/pasha/Desktop/program/icon-variants.html", { waitUntil: "networkidle" });
await page.waitForTimeout(700);
await page.screenshot({ path: "shots/icon-variants.png", fullPage: true });

// Проверяем, что все 5 вариантов отрисовались и размеры не нулевые
const info = await page.evaluate(() => {
  const cards = [...document.querySelectorAll(".card")];
  return cards.map((c) => {
    const hero = c.querySelector(".hero svg");
    const r = hero.getBoundingClientRect();
    const shapes = hero.querySelectorAll("path, rect, circle").length;
    const small = c.querySelectorAll(".sizes svg").length;
    return {
      num: c.querySelector(".num").textContent,
      name: c.querySelector(".name").textContent,
      size: `${Math.round(r.width)}x${Math.round(r.height)}`,
      shapes,
      small,
    };
  });
});
console.log(JSON.stringify(info, null, 1));
console.log("ошибок JS:", errors.length);
await browser.close();
