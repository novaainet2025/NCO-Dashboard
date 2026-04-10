import { test } from '@playwright/test';

test('Debug capture full DOM inspection', async ({ page }) => {
  const logs: string[] = [];
  page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));

  await page.goto('http://localhost:6260');
  await page.waitForTimeout(3000);

  // 초기 DOM 확인
  const initialDOM = await page.evaluate(() => {
    const root = document.getElementById('root');
    return {
      rootChildCount: root?.children.length || 0,
      hasDebugPanel: !!document.querySelector('button')?.textContent?.includes('Debug'),
      bodyHTML: document.body.innerHTML.substring(0, 500),
    };
  });
  console.log('Initial DOM:', initialDOM);

  // Debug 버튼 클릭
  await page.locator('button:has-text("Debug")').click();
  await page.waitForTimeout(500);

  // Drag Capture 클릭
  await page.locator('button:has-text("Drag Capture")').click();
  await page.waitForTimeout(500);

  // 드래그
  await page.mouse.move(100, 100);
  await page.mouse.down();
  await page.mouse.move(400, 300, { steps: 10 });
  await page.mouse.up();

  await page.waitForTimeout(3000);

  // 캡쳐 후 DOM 확인
  const afterDOM = await page.evaluate(() => {
    const root = document.getElementById('root');
    const buttons = Array.from(document.querySelectorAll('button')).map((b) =>
      b.textContent?.substring(0, 20)
    );
    const errorBoundary = document.querySelector('.bg-gray-50'); // ErrorBoundary fallback UI

    // React 상태 확인 시도 (React DevTools 스타일)
    const reactFiber = (root as any)?._reactRootContainer?._internalRoot?.current;

    return {
      rootChildCount: root?.children.length || 0,
      bodyChildCount: document.body.children.length,
      buttonCount: buttons.length,
      buttons: buttons.slice(0, 10),
      hasErrorBoundary: !!errorBoundary,
      rootInnerHTML: root?.innerHTML.substring(0, 300) || 'NO ROOT',
    };
  });

  console.log('\n=== AFTER CAPTURE DOM ===');
  console.log('Root child count:', afterDOM.rootChildCount);
  console.log('Body child count:', afterDOM.bodyChildCount);
  console.log('Button count:', afterDOM.buttonCount);
  console.log('Buttons:', afterDOM.buttons);
  console.log('Error boundary present:', afterDOM.hasErrorBoundary);
  console.log('Root innerHTML preview:', afterDOM.rootInnerHTML);

  // 관련 로그
  console.log('\n=== CONSOLE LOGS ===');
  logs
    .filter((l) => l.includes('DebugPanel') || l.includes('Error') || l.includes('error'))
    .forEach((l) => console.log(l));

  // 스크린샷
  await page.screenshot({ path: 'temp-ing/drag-test-full-dom.png', fullPage: true });
});
