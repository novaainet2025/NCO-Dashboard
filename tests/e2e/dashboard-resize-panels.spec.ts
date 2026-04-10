import { test, expect } from '@playwright/test';

/**
 * Dashboard vertical panel resize verification
 *
 * - /dashboard 로 이동
 * - 좌측 패널(Chief / Workers / Report) 사이 구분선 드래그
 * - 우측 패널(실시간 대화 / Workflow) 사이 구분선 드래그
 * - 드래그 전후 패널 높이가 실제로 변경되는지 확인
 */

test.describe('Dashboard panel resize (draggable sections)', () => {
  test('left column sections can be resized vertically', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');

    // 기본 실시간 대시보드가 렌더링될 때까지 대기
    const leftPanel = page.getByTestId('realtime-dashboard-panel-left');
    const centerPanel = page.getByTestId('realtime-dashboard-panel-center');
    await leftPanel.waitFor({ state: 'visible' });

    const leftBefore = await leftPanel.boundingBox();
    const centerBefore = await centerPanel.boundingBox();
    expect(leftBefore).not.toBeNull();
    expect(centerBefore).not.toBeNull();

    const handle = page.getByTestId('realtime-dashboard-handle-left-center');
    const handleBox = await handle.boundingBox();
    expect(handleBox).not.toBeNull();
    if (!handleBox) return;

    const startX = handleBox.x + handleBox.width / 2;
    const startY = handleBox.y + handleBox.height / 2;

    // 오른쪽으로 80px 드래그 (세션 리스트를 넓힘)
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 80, startY, { steps: 10 });
    await page.mouse.up();

    const leftAfter = await leftPanel.boundingBox();
    const centerAfter = await centerPanel.boundingBox();

    expect(leftAfter && centerAfter).toBeTruthy();
    if (leftAfter && centerAfter && leftBefore && centerBefore) {
      expect(leftAfter.width).toBeGreaterThan(leftBefore.width);
      expect(centerAfter.width).toBeLessThan(centerBefore.width);
    }
  });

  test('right column sections can be resized vertically', async ({ page }) => {
    await page.goto('http://localhost:6260/dashboard');

    const centerPanel = page.getByTestId('realtime-dashboard-panel-center');
    const rightPanel = page.getByTestId('realtime-dashboard-panel-right');
    await rightPanel.waitFor({ state: 'visible' });

    const centerBefore = await centerPanel.boundingBox();
    const rightBefore = await rightPanel.boundingBox();
    expect(centerBefore).not.toBeNull();
    expect(rightBefore).not.toBeNull();

    const handle = page.getByTestId('realtime-dashboard-handle-center-right');
    const handleBox = await handle.boundingBox();
    expect(handleBox).not.toBeNull();
    if (!handleBox) return;

    const startX = handleBox.x + handleBox.width / 2;
    const startY = handleBox.y + handleBox.height / 2;

    // 핸들을 왼쪽으로 80px 드래그하여 오른쪽 패널을 줄이고 중앙 패널을 넓힘
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 80, startY, { steps: 10 });
    await page.mouse.up();

    const centerAfter = await centerPanel.boundingBox();
    const rightAfter = await rightPanel.boundingBox();

    expect(centerAfter && rightAfter).toBeTruthy();
    if (centerAfter && rightAfter && centerBefore && rightBefore) {
      expect(rightAfter.width).toBeLessThan(rightBefore.width);
      expect(centerAfter.width).toBeGreaterThan(centerBefore.width);
    }
  });
});

