import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const DASHBOARD_URL = process.env.NCO_DASHBOARD_URL ?? 'http://localhost:5173/';
const graphResponse = await fetch('http://127.0.0.1:6200/api/dashboard/graph').then(response => response.json()) as {
  nodes: Array<{ id: string; type: string; data?: { host?: string; label?: string } }>;
};
const expectedProviderIds = graphResponse.nodes
  .filter(node => node.type === 'provider' && !node.id.startsWith('fleet:'))
  .map(node => node.id)
  .sort();
const legacyMacSession = graphResponse.nodes.find(node => node.id === 'session:mac-claude-1');
assert.ok(legacyMacSession, 'live fixture must include the legacy mac-claude-1 identity being diagnosed');

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    localStorage.setItem('nco-graph-collapsed', '[]');
    localStorage.setItem('nco-graph-group-alignment', '0');
    localStorage.setItem('nco-panel-collapsed', '1');
  });
  const page = await context.newPage();
  await page.goto(DASHBOARD_URL, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-node-type="provider"]').first().waitFor({ state: 'visible', timeout: 15_000 });
  await page.locator('[data-node-id="session:mac-claude-1"]').waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForTimeout(1_200);

  const rendered = await page.locator('svg').evaluate(svg => {
    const providerIds = [...svg.querySelectorAll<SVGGElement>('[data-node-type="provider"]')]
      .map(node => node.dataset.nodeId ?? '')
      .sort();
    const legacyNode = svg.querySelector<SVGGElement>('[data-node-id="session:mac-claude-1"]');
    const legacyDatum = legacyNode ? (legacyNode as SVGGElement & { __data__?: { host?: string } }).__data__ : undefined;
    return {
      providerIds,
      localProviderIds: providerIds.filter(id => !id.startsWith('mirror:') && !id.startsWith('fleet:')),
      mirrorMacIds: providerIds.filter(id => id.startsWith('mirror:mac:')),
      allMirrorIds: providerIds.filter(id => id.startsWith('mirror:')),
      fleetMacNodes: svg.querySelectorAll('[data-node-id="fleet:mac"]').length,
      macHulls: svg.querySelectorAll('[data-hull-group="host:mac"]').length,
      legacySessionHost: legacyDatum?.host ?? null,
    };
  });

  assert.deepEqual(rendered.localProviderIds, expectedProviderIds, 'rendered local providers must match the measured NCO provider set exactly');
  assert.deepEqual(rendered.mirrorMacIds, [], 'legacy local mac alias must not create provider mirrors');
  assert.equal(rendered.fleetMacNodes, 0, 'legacy local mac alias must not create a remote fleet host');
  assert.equal(rendered.macHulls, 0, 'legacy local mac alias must not create a separate hull');
  assert.equal(rendered.legacySessionHost, 'nova-macstudio', 'legacy session must remain visible inside the local host');

  await page.screenshot({ path: 'output/playwright/provider-dedup-live-t1.png', fullPage: true });
  console.log(JSON.stringify({
    rawLegacySession: legacyMacSession,
    expectedProviderIds,
    ...rendered,
    screenshot: 'output/playwright/provider-dedup-live-t1.png',
  }, null, 2));
  await context.close();
} finally {
  await browser.close();
}
