import { chromium } from "playwright";
const MEASURE = `(() => {
  const sel = { dock: ".graph-overlay-dock", hud: ".graph-hud-stack", ticker: ".graph-activity-ticker", memory: ".graph-memory-overlay", legend: ".graph-communication-legend", layout: ".graph-layout-controls", topbar: ".top-bar", rightPanel: ".right-panel-container" };
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) }; };
  const boxes = {}; for (const [k, s] of Object.entries(sel)) { const el = document.querySelector(s); if (el) boxes[k] = box(el); }
  const inter = (a, b) => { const w = Math.min(a.right, b.right) - Math.max(a.x, b.x); const h = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y); return w > 1 && h > 1 ? +(w * h).toFixed(0) : 0; };
  const keys = Object.keys(boxes); const nodeOf = (k) => document.querySelector(sel[k]); const overlaps = [];
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) { const na = nodeOf(keys[i]), nb = nodeOf(keys[j]); if (na && nb && (na.contains(nb) || nb.contains(na))) continue; const area = inter(boxes[keys[i]], boxes[keys[j]]); if (area > 0) overlaps.push({ a: keys[i], b: keys[j], area }); }
  const offscreen = []; for (const el of document.querySelectorAll("button, input, [role=toolbar]")) { const r = el.getBoundingClientRect(); if (r.width === 0 && r.height === 0) continue; if (r.right > window.innerWidth + 1 || r.x < -1 || r.bottom > window.innerHeight + 1 || r.y < -1) offscreen.push({ tag: el.tagName.toLowerCase(), label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30), rect: box(el) }); }
  return { viewport: { w: window.innerWidth, h: window.innerHeight }, overlaps, offscreen };
})()`;
const URL = "http://127.0.0.1:5173/";
const viewports = [{ w: 1280, h: 800 }, { w: 1440, h: 900 }];
const browser = await chromium.launch();
const ctx = await browser.newContext({ locale: "ko-KR" });
const page = await ctx.newPage();
const consoleErrors = [];
page.on("console", m => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 300)); });
page.on("pageerror", e => consoleErrors.push(String(e).slice(0, 300)));
await page.goto(URL, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(6500);
const results = [];
for (const { w, h } of viewports) {
  consoleErrors.length = 0;
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(2000);
  const m = await page.evaluate(MEASURE);
  results.push({ viewport: `${w}x${h}`, overlaps: m.overlaps.length, overlapDetails: m.overlaps, offscreen: m.offscreen.length, offscreenDetails: m.offscreen, consoleErrors: [...consoleErrors] });
  console.log(`[${w}x${h}] overlaps=${m.overlaps.length} offscreen=${m.offscreen.length} consoleErrors=${consoleErrors.length}`);
}
await browser.close();
console.log("\n== VIEWPORT METRICS ==");
console.log(JSON.stringify(results, null, 2));
