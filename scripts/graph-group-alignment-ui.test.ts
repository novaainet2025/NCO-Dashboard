import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const DASHBOARD_URL = process.env.NCO_DASHBOARD_URL ?? 'http://localhost:5173/';
const browser = await chromium.launch({ headless: true });

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    localStorage.setItem('nco-graph-collapsed', '[]');
    localStorage.setItem('nco-graph-overview-v2', '1');
    localStorage.setItem('nco-graph-ui-state-version', '3');
    localStorage.setItem('nco-graph-group-alignment', '0');
    localStorage.setItem('nco-panel-collapsed', '1');
  });
  const page = await context.newPage();
  await page.goto(DASHBOARD_URL, { waitUntil: 'domcontentloaded' });

  const toggle = page.getByRole('button', { name: '회사별 그룹 정렬' });
  await toggle.waitFor({ state: 'visible' });
  await page.locator('[data-node-type="team"]').first().waitFor({ state: 'visible', timeout: 15_000 });
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('svg[data-group-alignment]').getAttribute('data-group-alignment'), 'off');
  assert.equal(await page.locator('[data-alignment-group]').count(), 0, 'free mode must not expose matrix targets');
  await page.screenshot({ path: 'output/playwright/group-alignment-free-t1.png', fullPage: true });

  await toggle.click();
  await page.locator('svg[data-group-alignment="on"]').waitFor({ state: 'visible' });
  await page.locator('[data-node-type="team"][data-alignment-group]').first().waitFor({ state: 'visible' });
  await page.waitForTimeout(1_200);
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true');

  const aligned = await page.locator('svg[data-group-alignment="on"]').evaluate(svg => {
    const cards = [...svg.querySelectorAll<SVGGElement>('[data-node-type="team"][data-alignment-group]')];
    const orgs = [...svg.querySelectorAll<SVGGElement>('[data-node-type="org"][data-alignment-group], [data-node-type="group-badge"][data-alignment-group]')];
    const rectangularHulls = svg.querySelectorAll('[data-hull-shape="rect"] rect.hull-panel').length;
    const groupRects = new Map<string, { left: number; right: number; top: number; bottom: number }>();
    const rowCenters = new Map<string, number[]>();
    cards.forEach(card => {
      const key = card.dataset.alignmentGroup!;
      const rect = card.getBoundingClientRect();
      // The group bbox can grow above the card when a live "working" label is
      // present. Alignment itself is defined by the fixed-size card surface.
      const surfaceRect = card.querySelector<SVGGraphicsElement>(':scope > .node-body')?.getBoundingClientRect() ?? rect;
      const previous = groupRects.get(key);
      groupRects.set(key, previous ? {
        left: Math.min(previous.left, rect.left),
        right: Math.max(previous.right, rect.right),
        top: Math.min(previous.top, rect.top),
        bottom: Math.max(previous.bottom, rect.bottom),
      } : { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom });
      const rowKey = `${key}:${card.dataset.alignmentItemRow}`;
      const centers = rowCenters.get(rowKey) ?? [];
      centers.push(surfaceRect.top + surfaceRect.height / 2);
      rowCenters.set(rowKey, centers);
    });
    const rectEntries = [...groupRects.entries()];
    let maxGroupOverlap = 0;
    for (let i = 0; i < rectEntries.length; i += 1) {
      for (let j = i + 1; j < rectEntries.length; j += 1) {
        const a = rectEntries[i][1];
        const b = rectEntries[j][1];
        const overlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
          * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        maxGroupOverlap = Math.max(maxGroupOverlap, overlap);
      }
    }
    const maxRowDrift = Math.max(0, ...[...rowCenters.values()].map(values => Math.max(...values) - Math.min(...values)));
    return {
      teamCards: cards.length,
      companyAnchors: orgs.length,
      rectangularHulls,
      groups: groupRects.size,
      maxGroupOverlap,
      maxRowDrift,
    };
  });

  assert.ok(aligned.teamCards >= 24, `expected the expanded organization matrix (${aligned.teamCards} cards)`);
  assert.ok(aligned.groups >= 4, `expected several independent company slots (${aligned.groups})`);
  assert.ok(aligned.companyAnchors >= aligned.groups, 'each visible company slot needs its own anchor');
  assert.ok(aligned.rectangularHulls >= aligned.groups, 'each aligned company needs a rectangular panel');
  assert.ok(aligned.maxGroupOverlap <= 1, `company card groups overlap by ${aligned.maxGroupOverlap}px²`);
  assert.ok(aligned.maxRowDrift <= 1, `same-row team cards drifted by ${aligned.maxRowDrift}px`);
  await page.screenshot({ path: 'output/playwright/group-alignment-on-t1.png', fullPage: true });

  await toggle.click();
  await page.locator('svg[data-group-alignment="off"]').waitFor({ state: 'visible' });
  await page.waitForTimeout(350);
  assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(await page.locator('[data-alignment-group]').count(), 0, 'OFF must remove matrix target metadata');
  assert.equal(await page.locator('[data-hull-shape="rect"]').count(), 0, 'OFF must restore the original ellipse hulls');
  await page.screenshot({ path: 'output/playwright/group-alignment-restored-t1.png', fullPage: true });

  console.log(JSON.stringify({
    ...aligned,
    toggle: 'free → aligned → free',
    screenshots: [
      'output/playwright/group-alignment-free-t1.png',
      'output/playwright/group-alignment-on-t1.png',
      'output/playwright/group-alignment-restored-t1.png',
    ],
  }, null, 2));
  await context.close();
} finally {
  await browser.close();
}
