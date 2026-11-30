import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
page.on("pageerror", e => errors.push(String(e).slice(0, 120)));
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(1000);

const icons = await page.evaluate(() => {
  const svgs = [...document.querySelectorAll("svg")];
  const lucide = svgs.filter(s => (s.getAttribute("class") || "").includes("lucide"));
  const visible = lucide.filter(s => { const r = s.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
  return { всего_svg: svgs.length, lucide: lucide.length, видимых: visible.length, пустых: lucide.filter(s => s.children.length === 0).length };
});
console.log("иконки:", JSON.stringify(icons));
console.log("ошибок JS:", errors.length, errors.slice(0, 2).join(" | "));
await browser.close();
