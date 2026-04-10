import { test, expect } from '@playwright/test';

test('Debug drag capture verification', async ({ page }) => {
  // 대시보드 접속
  await page.goto('http://localhost:6260');
  await page.waitForLoadState('networkidle');

  // 1. 초기 상태 스크린샷
  await page.screenshot({ path: 'temp-ing/drag-test-1-initial.png', fullPage: true });
  console.log('1. Initial state captured');

  // Debug 버튼 찾기
  const debugButton = page.locator('button:has-text("Debug")');
  await expect(debugButton).toBeVisible({ timeout: 10000 });

  // 2. Debug 버튼 클릭
  await debugButton.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/drag-test-2-panel-open.png', fullPage: true });
  console.log('2. Debug panel opened');

  // Drag Capture 버튼 찾기
  const dragCaptureButton = page.locator('button:has-text("Drag Capture")');
  await expect(dragCaptureButton).toBeVisible({ timeout: 5000 });

  // 3. Drag Capture 버튼 클릭
  await dragCaptureButton.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'temp-ing/drag-test-3-capture-mode.png', fullPage: true });
  console.log('3. Capture mode activated');

  // 4. 드래그 실행 (화면 중앙 영역)
  const viewport = page.viewportSize();
  const startX = 100;
  const startY = 100;
  const endX = 400;
  const endY = 300;

  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(endX, endY, { steps: 10 });
  await page.waitForTimeout(100);
  await page.screenshot({ path: 'temp-ing/drag-test-4-dragging.png', fullPage: true });
  console.log('4. Dragging in progress');

  await page.mouse.up();

  // 5. 캡쳐 완료 후 대기
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'temp-ing/drag-test-5-after-capture.png', fullPage: true });
  console.log('5. After capture - checking panel visibility');

  // 6. Debug 패널이 보이는지 확인
  const debugPanel = page.locator('.bg-background.shadow-2xl');
  const isVisible = await debugPanel.isVisible().catch(() => false);
  console.log(`Debug panel visible: ${isVisible}`);

  // 7. Debug 버튼이 보이는지 확인
  const debugButtonAfter = page.locator('button:has-text("Debug")');
  const buttonVisible = await debugButtonAfter.isVisible().catch(() => false);
  console.log(`Debug button visible: ${buttonVisible}`);

  // 8. 최종 상태 확인
  await page.screenshot({ path: 'temp-ing/drag-test-6-final.png', fullPage: true });
  console.log('6. Final state captured');

  // 결과 출력
  console.log('\n=== VERIFICATION RESULTS ===');
  console.log(`Panel visible after capture: ${isVisible}`);
  console.log(`Button visible after capture: ${buttonVisible}`);
});
