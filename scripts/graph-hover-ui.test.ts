import assert from 'node:assert/strict';
import { chromium, type Page, type ViewportSize } from 'playwright';

const DASHBOARD_URL = process.env.NCO_DASHBOARD_URL ?? 'http://localhost:5173/';
const FIXTURE_TEAM_NODE_ID = 'team:team_ui-accessibility';
const FIXTURE_PROMPT = Array.from(
  { length: 120 },
  (_, index) => `[상세 ${String(index + 1).padStart(3, '0')}] 팀 provider 작업 원문과 검증 근거를 손실 없이 표시한다.`,
).join('\n');
const FIXTURE_TASK = {
  id: 'task_graph_hover_fixture',
  mode: 'single',
  prompt: FIXTURE_PROMPT,
  provider: 'codex',
  assigned_to: 'codex',
  status: 'running',
  progress: 42,
  currentStep: '구현 2/4 · 상호작용 검증',
  workflow_stage: 'implementation',
  liveness: 'working',
  created_at: '2026-08-01 07:40:00',
  updated_at: '2026-08-01 07:41:00',
  lastActivityAt: new Date().toISOString(),
  completed_at: null,
  team_id: 'team_ui-accessibility',
};

const VIEWPORTS: Array<{ label: string; viewport: ViewportSize }> = [
  { label: 'desktop', viewport: { width: 1440, height: 900 } },
  { label: 'small', viewport: { width: 480, height: 640 } },
];

interface ElementPoint {
  x: number;
  y: number;
  nodeId: string;
  topTag: string;
}

interface ScrollMetrics {
  top: number;
  clientHeight: number;
  scrollHeight: number;
  overflowY: string;
}

function assertInsideViewport(
  box: { x: number; y: number; width: number; height: number },
  viewport: ViewportSize,
  message: string,
) {
  const tolerance = 1;
  assert.ok(box.x >= -tolerance, `${message}: left edge ${box.x}px escaped viewport`);
  assert.ok(box.y >= -tolerance, `${message}: top edge ${box.y}px escaped viewport`);
  assert.ok(
    box.x + box.width <= viewport.width + tolerance,
    `${message}: right edge ${box.x + box.width}px exceeds ${viewport.width}px`,
  );
  assert.ok(
    box.y + box.height <= viewport.height + tolerance,
    `${message}: bottom edge ${box.y + box.height}px exceeds ${viewport.height}px`,
  );
}

async function currentTopmostTeamButton(page: Page): Promise<ElementPoint | null> {
  return page.locator('[data-open-team-detail]').evaluateAll(elements => {
    for (const element of elements) {
      const box = element.getBoundingClientRect();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      if (!box.width || !box.height || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
      const top = document.elementFromPoint(x, y);
      // Dense D3 layouts frequently place another node over a TEAM card. Only
      // a button that is the browser's real hit-test winner is a valid target.
      if (top !== element) continue;
      return {
        x,
        y,
        nodeId: element.getAttribute('data-open-team-detail') ?? '',
        topTag: `${top.tagName.toLowerCase()}[data-open-team-detail]`,
      };
    }
    return null;
  });
}

async function hoverTopmostTeamCard(page: Page): Promise<ElementPoint> {
  const inspector = page.locator('[data-node-inspector="team"]');
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const point = await currentTopmostTeamButton(page);
    if (point) {
      await page.mouse.move(point.x, point.y);
      if (await inspector.isVisible().catch(() => false)) return point;
      await page.waitForTimeout(50);
      if (await inspector.isVisible().catch(() => false)) return point;
    }
    await page.waitForTimeout(60);
  }
  throw new Error('no elementFromPoint-topmost TEAM detail icon produced a real pointer hover');
}

async function clickTopmostTeamDetail(page: Page): Promise<ElementPoint> {
  const overlay = page.locator('[data-node-detail-overlay]');
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const point = await currentTopmostTeamButton(page);
    if (point) {
      // page.mouse is intentional: locator.click waits for a moving D3 node to
      // become stable and can mask the exact overlap regression under test.
      await page.mouse.click(point.x, point.y);
      await page.waitForTimeout(50);
      if (await overlay.isVisible().catch(() => false)) return point;
    }
    await page.waitForTimeout(60);
  }
  throw new Error('no elementFromPoint-topmost TEAM detail icon accepted a real mouse click');
}

async function assertTeamIconTextSeparation(page: Page, label: string) {
  const result = await page.locator('[data-open-team-detail]').evaluateAll(elements => {
    const overlaps: Array<{ nodeId: string; text: string; overlapWidth: number; overlapHeight: number }> = [];
    const glyphOverflows: Array<{ nodeId: string; button: string; glyph: string }> = [];
    let visibleButtons = 0;

    for (const button of elements) {
      const buttonBox = button.getBoundingClientRect();
      if (!buttonBox.width || !buttonBox.height) continue;
      if (buttonBox.right <= 0 || buttonBox.bottom <= 0 || buttonBox.left >= innerWidth || buttonBox.top >= innerHeight) continue;
      visibleButtons += 1;
      const nodeId = button.getAttribute('data-open-team-detail') ?? '';
      const buttonGroup = button.parentElement;
      const glyph = buttonGroup?.querySelector(':scope > text');
      if (glyph) {
        const glyphBox = glyph.getBoundingClientRect();
        const tolerance = 1;
        if (
          glyphBox.left < buttonBox.left - tolerance
          || glyphBox.right > buttonBox.right + tolerance
          || glyphBox.top < buttonBox.top - tolerance
          || glyphBox.bottom > buttonBox.bottom + tolerance
        ) {
          glyphOverflows.push({
            nodeId,
            button: `${buttonBox.left},${buttonBox.top},${buttonBox.width},${buttonBox.height}`,
            glyph: `${glyphBox.left},${glyphBox.top},${glyphBox.width},${glyphBox.height}`,
          });
        }
      }

      const teamNode = button.closest('g[data-node-id^="team:"]');
      if (!teamNode) continue;
      for (const text of teamNode.querySelectorAll('text')) {
        if (buttonGroup?.contains(text) || !text.textContent?.trim()) continue;
        const textBox = text.getBoundingClientRect();
        if (!textBox.width || !textBox.height) continue;
        const overlapWidth = Math.min(buttonBox.right, textBox.right) - Math.max(buttonBox.left, textBox.left);
        const overlapHeight = Math.min(buttonBox.bottom, textBox.bottom) - Math.max(buttonBox.top, textBox.top);
        if (overlapWidth > 0.75 && overlapHeight > 0.75) {
          overlaps.push({
            nodeId,
            text: text.textContent.trim(),
            overlapWidth: Number(overlapWidth.toFixed(2)),
            overlapHeight: Number(overlapHeight.toFixed(2)),
          });
        }
      }
    }
    return { visibleButtons, overlaps, glyphOverflows };
  });

  assert.ok(result.visibleButtons > 0, `${label}: at least one TEAM detail icon must be on screen`);
  assert.deepEqual(result.glyphOverflows, [], `${label}: the ↗ glyph must stay inside its icon button`);
  assert.deepEqual(result.overlaps, [], `${label}: TEAM card text must not overlap its detail icon`);
  return result.visibleButtons;
}

async function readScrollMetrics(
  page: Page,
  selector = '[data-node-detail-scroll]',
): Promise<ScrollMetrics> {
  return page.locator(selector).evaluate(element => ({
    top: element.scrollTop,
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    overflowY: getComputedStyle(element).overflowY,
  }));
}

async function assertDetailFitsViewport(page: Page, viewport: ViewportSize, label: string) {
  const overlay = page.locator('[data-node-detail-overlay]');
  const dialog = overlay.getByRole('dialog');
  const detailScroll = page.locator('[data-node-detail-scroll]');
  const closeButton = overlay.getByRole('button', { name: '전체 내용 닫기' });
  const [dialogBox, scrollBox, closeBox] = await Promise.all([
    dialog.boundingBox(),
    detailScroll.boundingBox(),
    closeButton.boundingBox(),
  ]);
  assert.ok(dialogBox, `${label}: detail dialog must have measurable bounds`);
  assert.ok(scrollBox, `${label}: detail scroll body must have measurable bounds`);
  assert.ok(closeBox, `${label}: close button must have measurable bounds`);
  assertInsideViewport(dialogBox, viewport, `${label} detail dialog`);
  assertInsideViewport(closeBox, viewport, `${label} close button`);
  assert.ok(scrollBox.y >= dialogBox.y, `${label}: scroll body starts above the dialog`);
  assert.ok(
    scrollBox.y + scrollBox.height <= dialogBox.y + dialogBox.height + 1,
    `${label}: scroll body extends below the dialog`,
  );
  const metrics = await readScrollMetrics(page);
  assert.equal(metrics.overflowY, 'auto', `${label}: only the detail body should own vertical scrolling`);
  assert.ok(metrics.clientHeight >= 100, `${label}: detail body is too short to read (${metrics.clientHeight}px)`);
  return { dialogBox, scrollBox, metrics };
}

async function runScenario(page: Page, viewport: ViewportSize, label: string) {
  page.setDefaultTimeout(20_000);
  await page.goto(DASHBOARD_URL, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: '그래프 그룹 노드 일괄 펼치기' }).click();

  const teamNodes = page.locator('[data-node-id^="team:"]');
  await teamNodes.first().waitFor({ state: 'visible' });
  assert.ok(await teamNodes.count(), `${label}: expanded graph must render TEAM cards`);
  await page.locator(`[data-node-id="task:${FIXTURE_TASK.id}"]`).waitFor({ state: 'visible' });
  const fixtureTeamNode = page.locator(`[data-node-id="${FIXTURE_TEAM_NODE_ID}"]`);
  await fixtureTeamNode.waitFor({ state: 'visible' });

  // Actual pointer flow on a card that is truly topmost in the dense graph.
  const hoverPoint = await hoverTopmostTeamCard(page);
  const teamInspector = page.locator('[data-node-inspector="team"]');
  await teamInspector.waitFor({ state: 'visible' });
  const inspectorBox = await teamInspector.boundingBox();
  assert.ok(inspectorBox, `${label}: TEAM compact inspector must have measurable bounds`);
  assert.ok(inspectorBox.width <= 310, `${label}: TEAM inspector width must stay compact, got ${inspectorBox.width}`);
  assert.ok(inspectorBox.height <= 280, `${label}: TEAM inspector height must stay compact, got ${inspectorBox.height}`);
  assertInsideViewport(inspectorBox, viewport, `${label} TEAM compact inspector`);
  assert.match(await teamInspector.innerText(), /실시간 작업/);

  const inspectorInteraction = await teamInspector.evaluate(element => ({
    pointerEvents: getComputedStyle(element).pointerEvents,
    ariaHidden: element.getAttribute('aria-hidden'),
  }));
  assert.deepEqual(
    inspectorInteraction,
    { pointerEvents: 'none', ariaHidden: 'true' },
    `${label}: compact hover must not intercept graph pointer interaction`,
  );

  // Deterministic fixture validates that hover progress is source-backed, not
  // inferred. Direct mouseenter avoids pretending an occluded fixture card is
  // clickable; real pointer hit-testing is asserted separately above/below.
  await page.mouse.move(viewport.width - 2, viewport.height - 2);
  await teamInspector.waitFor({ state: 'hidden', timeout: 3_000 });
  await fixtureTeamNode.dispatchEvent('mouseenter');
  await teamInspector.waitFor({ state: 'visible' });
  // Live NCO can legitimately report two concurrent codex rows for the same
  // fixture team. The compact contract allows two rows below, so wait on the
  // first row instead of making Playwright strict-mode depend on fleet idleness.
  await teamInspector.locator('[data-team-task-provider="codex"]').first().waitFor({ state: 'visible' });
  const inspectorText = await teamInspector.innerText();
  const providerRows = await teamInspector.locator('[data-team-task-provider]').count();
  assert.ok(providerRows > 0, `${label}: fixture TEAM hover must list provider work`);
  assert.ok(providerRows <= 2, `${label}: compact TEAM hover must show at most two provider rows`);
  assert.match(inspectorText, /codex/);
  assert.match(inspectorText, /42%/);
  const hoverType = await teamInspector.evaluate(element => {
    const title = element.querySelector('.team-hover-title');
    const state = element.querySelector('.team-hover-state');
    const row = element.querySelector('.team-hover-task-row');
    const provider = element.querySelector('.team-hover-task-row strong');
    const styles = (node: Element | null) => node ? getComputedStyle(node) : null;
    return {
      titleSize: Number.parseFloat(styles(title)?.fontSize ?? '0'),
      stateSize: Number.parseFloat(styles(state)?.fontSize ?? '0'),
      rowSize: Number.parseFloat(styles(row)?.fontSize ?? '0'),
      titleFamily: styles(title)?.fontFamily ?? '',
      providerFamily: styles(provider)?.fontFamily ?? '',
    };
  });
  assert.ok(hoverType.titleSize >= 12, `${label}: TEAM hover title must be at least 12px`);
  assert.ok(hoverType.stateSize >= 10, `${label}: TEAM hover state must be at least 10px`);
  assert.ok(hoverType.rowSize >= 10, `${label}: TEAM hover task rows must be at least 10px`);
  assert.match(hoverType.titleFamily, /Pretendard|Noto Sans KR|Segoe UI/);
  assert.match(hoverType.providerFamily, /JetBrains Mono/);

  const hoverDisable = page.getByRole('button', { name: '노드 호버 정보창 끄기' });
  await hoverDisable.click();
  await teamInspector.waitFor({ state: 'hidden' });
  assert.equal(
    await page.evaluate(() => localStorage.getItem('nco-graph-hover-inspector')),
    '0',
    `${label}: disabled hover preference must persist`,
  );
  const providerNode = page.locator('[data-node-id="codex"]');
  assert.equal(await providerNode.count(), 1, `${label}: codex provider node must exist`);
  await providerNode.dispatchEvent('mouseenter');
  await page.waitForTimeout(50);
  assert.equal(
    await page.locator('.graph-node-inspector').count(),
    0,
    `${label}: disabled hover must suppress every node inspector`,
  );
  const hoverEnable = page.getByRole('button', { name: '노드 호버 정보창 켜기' });
  await hoverEnable.click();
  assert.equal(
    await page.evaluate(() => localStorage.getItem('nco-graph-hover-inspector')),
    '1',
    `${label}: enabled hover preference must persist`,
  );
  await providerNode.dispatchEvent('mouseenter');
  const providerInspector = page.locator('[data-node-inspector="provider"]');
  await providerInspector.waitFor({ state: 'visible' });
  const providerType = await providerInspector.evaluate(element => {
    const style = getComputedStyle(element);
    return { size: Number.parseFloat(style.fontSize), family: style.fontFamily };
  });
  assert.ok(providerType.size >= 12, `${label}: general node inspector text must be at least 12px`);
  assert.match(providerType.family, /Pretendard|Noto Sans KR|Segoe UI/);
  await fixtureTeamNode.dispatchEvent('mouseenter');
  await teamInspector.waitFor({ state: 'visible' });

  const wheelIsolation = await teamInspector.evaluate(element => {
    const graphTransformBefore = document.querySelector('svg > g')?.getAttribute('transform');
    element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 420 }));
    const graphTransformAfter = document.querySelector('svg > g')?.getAttribute('transform');
    return { graphTransformBefore, graphTransformAfter };
  });
  assert.equal(
    wheelIsolation.graphTransformAfter,
    wheelIsolation.graphTransformBefore,
    `${label}: compact inspector wheel must not zoom the graph`,
  );
  await page.screenshot({ path: `/tmp/nco-dashboard-team-hover-${label}.png` });

  await fixtureTeamNode.dispatchEvent('mouseleave');
  await teamInspector.dispatchEvent('mouseleave');
  await page.mouse.move(viewport.width - 2, viewport.height - 2);
  await teamInspector.waitFor({ state: 'hidden', timeout: 3_000 });
  const visibleDetailButtons = await assertTeamIconTextSeparation(page, label);

  // Real mouse click: the selected icon was elementFromPoint's topmost element
  // immediately before the click, so another dense graph node cannot intercept.
  const clickedPoint = await clickTopmostTeamDetail(page);
  const overlay = page.locator('[data-node-detail-overlay]');
  await overlay.waitFor({ state: 'visible' });
  const clickedModal = await assertDetailFitsViewport(page, viewport, `${label} mouse-opened`);
  await page.keyboard.press('Escape');
  await overlay.waitFor({ state: 'hidden' });

  // The deterministic long fixture can sit under another D3 card. Pointer
  // actionability was already proven above on an elementFromPoint winner; this
  // direct event isolates the independent data-integrity/scroll contract.
  const fixtureDetailAction = fixtureTeamNode.locator('[data-open-team-detail]');
  await fixtureDetailAction.dispatchEvent('click');
  await overlay.waitFor({ state: 'visible' });

  const detailScroll = page.locator('[data-node-detail-scroll]');
  const taskReader = page.locator('#team-task-reader');
  await taskReader.waitFor({ state: 'visible' });
  // Live NCO may add newer rows ahead of the fixture between open and render.
  // Select by immutable task ID before asserting the long-form reader content.
  await overlay.locator(`[data-team-task-id="${FIXTURE_TASK.id}"]`).click();
  await taskReader.waitFor({ state: 'visible' });
  const expandedText = await taskReader.innerText();
  assert.ok(expandedText.includes(FIXTURE_PROMPT), `${label}: expanded TEAM detail must preserve the complete prompt`);
  const fittedDetail = await assertDetailFitsViewport(page, viewport, `${label} fixture`);
  const readerMetrics = await readScrollMetrics(page, '#team-task-reader');
  assert.ok(
    readerMetrics.scrollHeight > readerMetrics.clientHeight,
    `${label}: long task must overflow its independent reader so task context remains fixed`,
  );
  const detailType = await overlay.evaluate(element => {
    const heading = element.querySelector('.graph-detail-heading h2');
    const navItem = element.querySelector('.team-task-nav-item');
    const prompt = element.querySelector('.team-task-detail-copy');
    const styles = (node: Element | null) => node ? getComputedStyle(node) : null;
    const promptStyle = styles(prompt);
    const promptSize = Number.parseFloat(promptStyle?.fontSize ?? '0');
    const promptLineHeight = Number.parseFloat(promptStyle?.lineHeight ?? '0');
    return {
      headingSize: Number.parseFloat(styles(heading)?.fontSize ?? '0'),
      navSize: Number.parseFloat(styles(navItem)?.fontSize ?? '0'),
      promptSize,
      promptLineHeight,
      promptFamily: promptStyle?.fontFamily ?? '',
    };
  });
  assert.ok(detailType.headingSize >= 16, `${label}: detail heading must be at least 16px`);
  assert.ok(detailType.navSize >= 10, `${label}: provider navigator must be at least 10px`);
  assert.ok(detailType.promptSize >= 14, `${label}: full task copy must be at least 14px`);
  assert.ok(
    detailType.promptLineHeight / detailType.promptSize >= 1.65,
    `${label}: full task copy line-height must be at least 1.65`,
  );
  assert.match(detailType.promptFamily, /Pretendard|Noto Sans KR|Segoe UI/);

  await taskReader.focus();
  await taskReader.press('Home');
  const scrollBox = await taskReader.boundingBox();
  assert.ok(scrollBox, `${label}: task reader must remain visible before wheel scrolling`);
  const visibleReaderTop = Math.max(scrollBox.y, fittedDetail.scrollBox.y);
  const visibleReaderBottom = Math.min(
    scrollBox.y + scrollBox.height,
    fittedDetail.scrollBox.y + fittedDetail.scrollBox.height,
  );
  assert.ok(
    visibleReaderBottom - visibleReaderTop >= 40,
    `${label}: task reader must expose a usable visible scroll target`,
  );
  const wheelPoint = {
    x: scrollBox.x + scrollBox.width / 2,
    y: (visibleReaderTop + visibleReaderBottom) / 2,
  };
  await page.mouse.move(wheelPoint.x, wheelPoint.y);
  const wheelTarget = await page.evaluate(({ x, y }) => {
    const top = document.elementFromPoint(x, y);
    return {
      tag: top?.tagName,
      className: top?.getAttribute('class'),
      insideReader: !!top?.closest('#team-task-reader'),
    };
  }, wheelPoint);
  assert.equal(wheelTarget.insideReader, true, `${label}: wheel target must be inside the visible reader`);
  await page.mouse.wheel(0, 420);
  await page.waitForTimeout(100);
  const afterWheel = await readScrollMetrics(page, '#team-task-reader');
  assert.ok(afterWheel.top > 0, `${label}: wheel must scroll the independent task reader: ${JSON.stringify({ scrollBox, wheelTarget, readerMetrics, afterWheel })}`);

  await taskReader.press('Home');
  await page.waitForTimeout(50);
  const beforePageDown = await readScrollMetrics(page, '#team-task-reader');
  assert.equal(beforePageDown.top, 0, `${label}: Home must return the task reader to the top`);
  await taskReader.press('PageDown');
  await page.waitForTimeout(50);
  const afterPageDown = await readScrollMetrics(page, '#team-task-reader');
  assert.ok(afterPageDown.top > beforePageDown.top, `${label}: PageDown must advance the task reader`);

  await taskReader.press('End');
  await page.waitForTimeout(50);
  const afterEnd = await readScrollMetrics(page, '#team-task-reader');
  const maxScrollTop = afterEnd.scrollHeight - afterEnd.clientHeight;
  assert.ok(
    Math.abs(maxScrollTop - afterEnd.top) <= 2,
    `${label}: End must reach detail bottom (top=${afterEnd.top}, max=${maxScrollTop})`,
  );
  const dialogAfterScroll = await overlay.getByRole('dialog').boundingBox();
  assert.deepEqual(
    dialogAfterScroll,
    fittedDetail.dialogBox,
    `${label}: scrolling must not resize or move the fixed detail dialog`,
  );
  await page.screenshot({ path: `/tmp/nco-dashboard-team-detail-${label}.png` });

  await page.keyboard.press('Escape');
  await overlay.waitFor({ state: 'hidden' });
  assert.equal(await overlay.isVisible(), false, `${label}: Escape must close expanded detail`);

  return {
    viewport,
    teamNodes: await teamNodes.count(),
    providerRows,
    inspectorBox,
    visibleDetailButtons,
    hoverHit: hoverPoint,
    clickHit: clickedPoint,
    mouseOpenedDialog: clickedModal.dialogBox,
    fixtureDialog: fittedDetail.dialogBox,
    fullPromptChars: FIXTURE_PROMPT.length,
    scroll: { afterWheel, beforePageDown, afterPageDown, afterEnd },
  };
}

const browser = await chromium.launch({ headless: true });
try {
  const results = [];
  for (const scenario of VIEWPORTS) {
    const context = await browser.newContext({ viewport: scenario.viewport, reducedMotion: 'reduce' });
    await context.addInitScript(() => {
      localStorage.setItem('nco-graph-collapsed', '[]');
      localStorage.setItem('nco-graph-overview-v2', '1');
      localStorage.setItem('nco-graph-hover-inspector', '1');
    });
    const page = await context.newPage();
    await page.route('**/api/tasks?**', async route => {
      if (route.request().method() !== 'GET') return route.continue();
      const response = await route.fetch();
      const payload = await response.json() as { tasks?: unknown[] };
      const tasks = Array.isArray(payload.tasks) ? payload.tasks : [];
      await route.fulfill({
        response,
        json: { ...payload, tasks: [FIXTURE_TASK, ...tasks.filter((task: any) => task?.id !== FIXTURE_TASK.id)] },
      });
    });
    try {
      results.push({ label: scenario.label, ...await runScenario(page, scenario.viewport, scenario.label) });
    } finally {
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await context.close();
    }
  }
  console.log(JSON.stringify({
    scenarios: results,
    elementFromPointVerified: true,
    realMouseClickVerified: true,
    promptPreserved: true,
    escapeClosed: true,
  }, null, 2));
} finally {
  await browser.close();
}
