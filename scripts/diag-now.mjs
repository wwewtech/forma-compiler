import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(700);

// 1. МЕНЮ
await page.locator(".app-header").getByRole("button", { name: "Меню" }).click();
await page.waitForTimeout(400);
const menu = await page.evaluate(() => {
  const popup = document.querySelector(".app-menu-popup");
  const pr = popup.getBoundingClientRect();
  return {
    w: Math.round(pr.width),
    items: [...popup.querySelectorAll('[role="menuitem"]')].map(el => {
      const text = el.querySelector(".app-menu-text");
      const r = text ? text.getBoundingClientRect() : el.getBoundingClientRect();
      const lh = parseFloat(getComputedStyle(text || el).lineHeight) || 16;
      return {
        text: text?.textContent?.trim() ?? el.textContent.trim().slice(0, 30),
        w: Math.round(r.width),
        h: Math.round(r.height),
        lines: Math.round(r.height / lh),
        nowrap: getComputedStyle(text || el).whiteSpace,
      };
    }),
  };
});
console.log("МЕНЮ ширина:", menu.w);
for (const i of menu.items) console.log(`  ${i.text.padEnd(26)} w=${String(i.w).padStart(3)} h=${i.h} строк=${i.lines} white-space=${i.nowrap}`);
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

// 2. НАСТРОЙКИ
await page.keyboard.press("Control+,");
await page.waitForTimeout(800);
const dl = await page.evaluate(() => {
  const d = document.querySelector("dialog[open]");
  const dr = d.getBoundingClientRect();
  const bad = [];
  for (const el of d.querySelectorAll("*")) {
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(" ").trim();
    if (!own || own.length < 2) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    const cs = getComputedStyle(el);
    const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    const lines = Math.round(r.height / lh);
    if (lines > 1) bad.push({ text: own.slice(0, 36), cls: String(el.className).split(" ")[0] || el.tagName, lines, w: Math.round(r.width) });
  }
  return { w: Math.round(dr.width), h: Math.round(dr.height), bad };
});
console.log("\nНАСТРОЙКИ:", dl.w + "x" + dl.h, "| многострочных:", dl.bad.length);
for (const b of dl.bad) console.log(`  «${b.text}» [${b.cls}] строк=${b.lines} w=${b.w}`);
await browser.close();
