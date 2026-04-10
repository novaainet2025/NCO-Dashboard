import { test } from '@playwright/test';

test('Debug drag capture DOM check', async ({ page }) => {
  // 콘솔 로그 캡쳐
  const consoleLogs: string[] = [];
  page.on('console', (msg) => {
    consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
  });

  await page.goto('http://localhost:6260');
  await page.waitForTimeout(3000);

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

  // DOM 검사
  const debugButtonCount = await page.locator('button:has-text("Debug")').count();
  const debugPanelHTML = await page.evaluate(() => {
    // DebugPanel의 루트 요소 찾기
    const buttons = document.querySelectorAll('button');
    let debugBtn = null;
    buttons.forEach((btn) => {
      if (btn.textContent?.includes('Debug')) debugBtn = btn;
    });

    // 화면의 fixed 요소들 확인
    const fixedElements = document.querySelectorAll('[class*="fixed"]');
    const fixedInfo: string[] = [];
    fixedElements.forEach((el) => {
      const rect = (el as HTMLElement).getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        fixedInfo.push(
          `${el.tagName}.${el.className.split(' ').slice(0, 3).join('.')} [${rect.width}x${rect.height}]`
        );
      }
    });

    return {
      debugButtonFound: !!debugBtn,
      debugButtonText: debugBtn?.textContent || null,
      fixedElementCount: fixedElements.length,
      fixedElements: fixedInfo.slice(0, 10),
      bodyChildCount: document.body.children.length,
    };
  });

  console.log('\n=== DOM INSPECTION ===');
  console.log('Debug button count:', debugButtonCount);
  console.log('Debug button found:', debugPanelHTML.debugButtonFound);
  console.log('Fixed elements:', debugPanelHTML.fixedElementCount);
  console.log('Fixed element details:', debugPanelHTML.fixedElements);
  console.log('Body children:', debugPanelHTML.bodyChildCount);

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/drag-test-dom-check.png', fullPage: true });

  // 콘솔 로그
  console.log('\n=== RELEVANT LOGS ===');
  consoleLogs.filter((l) => l.includes('DebugPanel')).forEach((l) => console.log(l));
});
