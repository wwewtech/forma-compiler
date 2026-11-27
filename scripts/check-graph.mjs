import { chromium } from "playwright";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", e => errors.push(String(e)));
await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
await page.waitForSelector(".code-editor");
await page.waitForTimeout(800);
await page.locator(".stage-tab", { hasText: /Синтаксис/ }).click();
await page.waitForTimeout(700);

const g = await page.evaluate(() => {
  const canvas = document.querySelector(".graph-canvas");
  const inner = document.querySelector(".graph-inner");
  const nodes = [...document.querySelectorAll(".graph-node")];
  const wires = document.querySelectorAll(".graph-wires path");
  const ir = inner?.getBoundingClientRect();
  // Проверяем: есть ли узлы левее и правее центра (значит, дерево ветвится)
  const cx = ir ? ir.left + ir.width / 2 : 0;
  const left = nodes.filter(n => n.getBoundingClientRect().left < cx).length;
  const right = nodes.filter(n => n.getBoundingClientRect().left > cx).length;
  // Проверяем перекрытия узлов
  let overlaps = 0;
  const boxes = nodes.map(n => n.getBoundingClientRect());
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlaps++;
    }
  return {
    nodes: nodes.length, wires: wires.length,
    canvasW: Math.round(canvas?.clientWidth ?? 0), innerW: Math.round(ir?.width ?? 0),
    scrollW: canvas?.scrollWidth ?? 0, scrollH: canvas?.scrollHeight ?? 0,
    leftOfCenter: left, rightOfCenter: right, overlaps,
    tools: [...document.querySelectorAll(".tree-tools > *")].map(t => {
      const r = t.getBoundingClientRect();
      return { text: t.textContent.trim().slice(0, 18), w: Math.round(r.width), h: Math.round(r.height) };
    }),
  };
});
console.log("ГРАФ:", JSON.stringify(g, null, 1));
console.log("ошибок JS:", errors.length);
await page.locator(".stage-view").screenshot({ path: "shots/tree-graph.png" });
await browser.close();
