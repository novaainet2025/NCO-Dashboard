// UI 회사 독립 감사 하니스 — 실제 브라우저(headless chromium)에서 화면 증거를 수집한다.
// 사용자의 Chrome 세션을 건드리지 않는다(별도 브라우저 인스턴스, reload 대상 아님).
//
//   node scripts/ui-audit.mjs [--out output/playwright/audit] [--url http://127.0.0.1:5173/]
//
// 산출물: 스크린샷 + audit-report.json (겹침/오버플로/대비/콘솔오류/포커스 측정치)
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const argOf = (flag, fallback) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

const URL = argOf('--url', 'http://127.0.0.1:5173/');
const OUT = resolve(process.cwd(), argOf('--out', 'output/playwright/audit'));
const TAG = argOf('--tag', 'run');

/** 그래프 오버레이 사이의 실제 겹침 + 잘림을 브라우저 안에서 직접 잰다. */
const MEASURE = `(() => {
  const sel = {
    dock: '.graph-overlay-dock',
    hud: '.graph-hud-stack',
    ticker: '.graph-activity-ticker',
    memory: '.graph-memory-overlay',
    liveFeed: '.graph-live-activity-feed',
    legend: '.graph-communication-legend',
    layout: '.graph-layout-controls',
    topbar: '.top-bar',
    rightPanel: '.right-panel-container',
  };
  const box = (el) => { const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1) }; };
  const boxes = {};
  for (const [k, s] of Object.entries(sel)) { const el = document.querySelector(s); if (el) boxes[k] = box(el); }

  const inter = (a, b) => {
    const w = Math.min(a.right, b.right) - Math.max(a.x, b.x);
    const h = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
    return w > 1 && h > 1 ? +(w * h).toFixed(0) : 0;
  };
  // 조상-자손 관계(HUD 안의 legend/layout 등)는 겹침이 아니다. 형제 오버레이만 센다.
  const keys = Object.keys(boxes);
  const nodeOf = (k) => document.querySelector(sel[k]);
  const overlaps = [];
  for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
    const na = nodeOf(keys[i]), nb = nodeOf(keys[j]);
    if (na && nb && (na.contains(nb) || nb.contains(na))) continue;
    const area = inter(boxes[keys[i]], boxes[keys[j]]);
    if (area > 0) overlaps.push({ a: keys[i], b: keys[j], area });
  }

  // 텍스트 잘림: 가로로 넘치는(=한글 라벨 잘림 위험) 요소
  const clipped = [];
  for (const el of document.querySelectorAll('.top-bar *, .graph-hud-stack *, .right-panel-container *, .graph-overlay-dock *')) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.children.length > 0) continue;
    const text = (el.textContent || '').trim();
    if (!text) continue;
    if (el.scrollWidth - el.clientWidth > 1 && el.clientWidth > 0) {
      clipped.push({ tag: el.tagName.toLowerCase(), cls: el.className || null, text: text.slice(0, 40), scrollW: el.scrollWidth, clientW: el.clientWidth });
    }
  }

  // 뷰포트 밖으로 나간 조작 요소
  const offscreen = [];
  for (const el of document.querySelectorAll('button, input, [role="toolbar"]')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right > window.innerWidth + 1 || r.x < -1 || r.bottom > window.innerHeight + 1 || r.y < -1) {
      offscreen.push({ tag: el.tagName.toLowerCase(), label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30), rect: box(el) });
    }
  }

  // 최소 타겟 크기(포인터 접근성) 미달 조작 요소
  const tiny = [];
  for (const el of document.querySelectorAll('.top-bar button, .graph-overlay-dock button, .graph-layout-controls input')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    if (r.height < 20 || r.width < 20) {
      tiny.push({ label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24), w: +r.width.toFixed(1), h: +r.height.toFixed(1) });
    }
  }

  // 대비 측정 — 실제 계산된 색 기준 (배경은 가장 가까운 불투명 조상)
  const lum = (c) => { const [r,g,b] = c.map(v => { const s = v/255; return s <= 0.03928 ? s/12.92 : Math.pow((s+0.055)/1.055, 2.4); }); return 0.2126*r + 0.7152*g + 0.0722*b; };
  const parse = (s) => { const m = s.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const p = m[1].split(',').map(Number); return { rgb: [p[0],p[1],p[2]], a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (el) => { let n = el; while (n && n !== document.documentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c && c.a > 0.5) return c.rgb; n = n.parentElement; } return [26,26,46]; };
  const contrast = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('.top-bar *, .graph-hud-stack *, .graph-overlay-dock button, .right-panel-container *')) {
    if (!(el instanceof HTMLElement) || el.children.length > 0) continue;
    const text = (el.textContent || '').trim();
    if (!text) continue;
    const cs = getComputedStyle(el);
    const fg = parse(cs.color); if (!fg) continue;
    const bg = bgOf(el);
    const l1 = lum(fg.rgb), l2 = lum(bg);
    const ratio = +(((Math.max(l1,l2) + 0.05) / (Math.min(l1,l2) + 0.05))).toFixed(2);
    const size = parseFloat(cs.fontSize);
    const key = cs.color + '|' + bg.join(',') + '|' + size;
    if (seen.has(key)) continue;
    seen.add(key);
    contrast.push({ text: text.slice(0, 26), color: cs.color, fontSize: size, ratio });
  }
  contrast.sort((a, b) => a.ratio - b.ratio);

  const fontSizes = contrast.map(c => c.fontSize).filter(Boolean);

  return {
    viewport: { w: window.innerWidth, h: window.innerHeight },
    boxes, overlaps, clipped, offscreen, tiny,
    contrastWorst: contrast.slice(0, 14),
    contrastBelow4_5: contrast.filter(c => c.ratio < 4.5).length,
    contrastBelow3: contrast.filter(c => c.ratio < 3).length,
    minFontSize: fontSizes.length ? Math.min(...fontSizes) : null,
    fontUnder9: contrast.filter(c => c.fontSize < 9).length,
    graphNodes: document.querySelectorAll('.graph-wrap svg g.node, .graph-wrap svg g[class*="node"]').length,
    svgTextCount: document.querySelectorAll('.graph-wrap svg text').length,
  };
})()`;

const steps = [];
const errors = [];

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1512, height: 945 }, deviceScaleFactor: 1, locale: 'ko-KR' });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error') errors.push({ where: 'console', text: m.text().slice(0, 300) }); });
  page.on('pageerror', e => errors.push({ where: 'pageerror', text: String(e).slice(0, 300) }));

  const shot = async (name) => { const p = resolve(OUT, `${TAG}-${name}.png`); await page.screenshot({ path: p }); return p; };
  const record = async (name, note) => {
    const m = await page.evaluate(MEASURE);
    const png = await shot(name);
    steps.push({ name, note, png, ...m });
    console.log(`  [${name}] overlaps=${m.overlaps.length} clipped=${m.clipped.length} offscreen=${m.offscreen.length} tiny=${m.tiny.length} contrast<4.5=${m.contrastBelow4_5} minFont=${m.minFontSize}`);
    return m;
  };

  console.log(`▶ ${URL}`);
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6500); // 초기 fit + 시뮬레이션 안정화
  await record('01-initial-desktop', '기본 시작 뷰포트 (1512x945)');

  // 그룹 접기 — 접근가능 이름은 aria-label("그래프 그룹 노드 일괄 접기")이다.
  const collapse = page.getByRole('button', { name: /일괄 접기/ });
  if (await collapse.count()) { await collapse.first().click(); await page.waitForTimeout(2600); await record('02-groups-collapsed', '그룹 접기 후 fit'); }
  else steps.push({ name: '02-groups-collapsed', note: 'SELECTOR-MISS', missing: true });

  // 그룹 펼치기
  const expand = page.getByRole('button', { name: /일괄 펼치기/ });
  if (await expand.count()) { await expand.first().click(); await page.waitForTimeout(3200); await record('03-groups-expanded', '그룹 펼치기 후 fit'); }
  else steps.push({ name: '03-groups-expanded', note: 'SELECTOR-MISS', missing: true });

  // HUD를 펼쳐야 레이아웃 슬라이더가 존재한다.
  const hudBtn = page.getByRole('button', { name: /HUD/ });
  if (await hudBtn.count() && (await hudBtn.first().getAttribute('aria-pressed')) !== 'true') {
    await hudBtn.first().click(); await page.waitForTimeout(600);
  }
  await record('03b-hud-open', 'HUD 펼침 (레이아웃 슬라이더 노출)');

  // 간격 75 → 180
  const spacing = page.getByLabel('그래프 노드 간격');
  if (await spacing.count()) {
    await spacing.fill('75'); await spacing.dispatchEvent('change'); await page.waitForTimeout(1800); await record('04-spacing-75', '간격 75%');
    await spacing.fill('180'); await spacing.dispatchEvent('change'); await page.waitForTimeout(2600); await record('05-spacing-180', '간격 180%');
    await spacing.fill('100'); await spacing.dispatchEvent('change'); await page.waitForTimeout(1400);
  } else steps.push({ name: '04-spacing', note: 'SELECTOR-MISS', missing: true });

  // 오버레이 전부 펼침 — 최악의 과밀 조건
  for (const label of [/HUD/, /LIVE/, /MEM/]) {
    const b = page.getByRole('button', { name: label });
    if (await b.count() && (await b.first().getAttribute('aria-pressed')) !== 'true') { await b.first().click(); await page.waitForTimeout(400); }
  }
  await page.waitForTimeout(1200);
  await record('06-overlays-all-open', 'HUD+LIVE+MEM 동시 펼침 (최대 과밀)');

  // 우측 패널 접기
  const panelToggle = page.locator('.panel-collapse-toggle');
  if (await panelToggle.count()) { await panelToggle.first().click(); await page.waitForTimeout(1800); await record('07-right-panel-collapsed', '우측 패널 접힘'); await panelToggle.first().click(); await page.waitForTimeout(1200); }

  // 키보드 전용 탐색 — Tab 순서와 포커스 가시성
  await page.evaluate(() => document.body.focus());
  const tabOrder = [];
  for (let i = 0; i < 26; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 28),
        outline: cs.outlineStyle === 'none' ? null : `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
        boxShadow: cs.boxShadow === 'none' ? null : cs.boxShadow.slice(0, 40),
        visible: r.width > 0 && r.height > 0 && r.y >= 0 && r.bottom <= window.innerHeight + 1,
      };
    });
    if (info) tabOrder.push(info);
  }
  await shot('08-keyboard-focus');

  // 태블릿 / 모바일 뷰포트
  await ctx.pages()[0].setViewportSize({ width: 1024, height: 768 });
  await page.waitForTimeout(2000);
  await record('09-tablet-1024', '태블릿 1024x768');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(2200);
  await record('10-mobile-390', '모바일 390x844');

  await browser.close();

  const report = {
    url: URL, tag: TAG, at: new Date().toISOString(),
    steps, consoleErrors: errors,
    keyboard: {
      stops: tabOrder.length,
      withoutVisibleFocusRing: tabOrder.filter(t => !t.outline && !t.boxShadow).length,
      offscreenStops: tabOrder.filter(t => !t.visible).length,
      order: tabOrder,
    },
    totals: {
      overlaps: steps.reduce((n, s) => n + s.overlaps.length, 0),
      clipped: steps.reduce((n, s) => n + s.clipped.length, 0),
      offscreen: steps.reduce((n, s) => n + s.offscreen.length, 0),
      tinyTargets: steps.reduce((n, s) => n + s.tiny.length, 0),
      consoleErrors: errors.length,
    },
  };
  await writeFile(resolve(OUT, `${TAG}-audit-report.json`), JSON.stringify(report, null, 2));
  console.log('\n== TOTALS ==');
  console.log(JSON.stringify(report.totals, null, 2));
  console.log(`keyboard: ${report.keyboard.stops} stops, no-focus-ring=${report.keyboard.withoutVisibleFocusRing}, offscreen=${report.keyboard.offscreenStops}`);
  console.log(`report → ${resolve(OUT, `${TAG}-audit-report.json`)}`);
}

main().catch(e => { console.error(e); process.exit(1); });
