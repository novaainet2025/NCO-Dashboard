import { test, expect } from '@playwright/test';

test('Debug drag capture with console logs', async ({ page }) => {
  // 콘솔 로그 캡쳐
  const consoleLogs: string[] = [];
  page.on('console', (msg) => {
    consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
  });

  // 대시보드 접속
  await page.goto('http://localhost:6260');
  await page.waitForTimeout(2000);

  // Debug 버튼 클릭
  const debugButton = page.locator('button:has-text("Debug")');
  await debugButton.click();
  await page.waitForTimeout(500);

  // Drag Capture 버튼 클릭
  const dragCaptureButton = page.locator('button:has-text("Drag Capture")');
  await dragCaptureButton.click();
  await page.waitForTimeout(500);

  // 드래그 실행
  await page.mouse.move(100, 100);
  await page.mouse.down();
  await page.mouse.move(400, 300, { steps: 10 });
  await page.mouse.up();

  // 캡쳐 완료 대기
  await page.waitForTimeout(3000);

  // 콘솔 로그 출력
  console.log('\n=== CONSOLE LOGS ===');
  consoleLogs.filter((log) => log.includes('DebugPanel')).forEach((log) => console.log(log));

  // 에러 로그 출력
  console.log('\n=== ERROR LOGS ===');
  consoleLogs
    .filter((log) => log.includes('error') || log.includes('Error'))
    .forEach((log) => console.log(log));

  // 최종 스크린샷
  await page.screenshot({ path: 'temp-ing/drag-test-console.png', fullPage: true });

  // 상태 확인
  const debugPanel = page.locator('.bg-background.shadow-2xl');
  const panelVisible = await debugPanel.isVisible().catch(() => false);

  const debugButtonAfter = page.locator('button:has-text("Debug")');
  const buttonVisible = await debugButtonAfter.isVisible().catch(() => false);

  console.log('\n=== FINAL STATE ===');
  console.log(`Panel visible: ${panelVisible}`);
  console.log(`Button visible: ${buttonVisible}`);

  // 모든 콘솔 로그 출력
  console.log('\n=== ALL LOGS ===');
  consoleLogs.slice(-30).forEach((log) => console.log(log));
});
