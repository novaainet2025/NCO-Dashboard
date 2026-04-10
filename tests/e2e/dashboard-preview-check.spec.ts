import { test, expect } from '@playwright/test';

test('Check dashboard preview resources', async ({ page }) => {
  test.setTimeout(120000);

  const failedRequests: string[] = [];
  const allRequests: string[] = [];

  // 모든 응답 모니터링
  page.on('response', (response) => {
    const url = response.url();
    if (url.includes('/api/downloader/preview')) {
      allRequests.push(`${response.status()}: ${url}`);
      if (response.status() >= 400) {
        failedRequests.push(`${response.status()}: ${url}`);
      }
    }
  });

  // 1. 대시보드 열기
  console.log('Opening dashboard...');
  await page.goto('http://localhost:6260/web-downloader', {
    waitUntil: 'networkidle',
    timeout: 30000,
  });
  await page.waitForTimeout(2000);

  // 2. 다운로드 목록에서 첫 번째 항목 클릭 (있으면)
  const taskItems = page.locator('[data-task-id], .task-item, [class*="task"]').first();
  if (await taskItems.count() > 0) {
    console.log('Clicking first task item...');
    await taskItems.click();
    await page.waitForTimeout(3000);
  }

  // 3. 또는 직접 미리보기 URL로 이동
  console.log('Navigating to preview page...');
  await page.goto('http://localhost:6260/web-downloader?taskId=dl-1766715928590-0ck0jol', {
    waitUntil: 'networkidle',
    timeout: 60000,
  });
  await page.waitForTimeout(5000);

  // 결과 출력
  console.log('\n=== All Preview Requests ===');
  allRequests.slice(0, 30).forEach(r => console.log(r));
  if (allRequests.length > 30) {
    console.log(`... and ${allRequests.length - 30} more requests`);
  }

  console.log('\n=== Failed Requests ===');
  if (failedRequests.length > 0) {
    failedRequests.forEach(r => console.log(r));
  } else {
    console.log('No failed requests!');
  }

  // 스크린샷 저장
  await page.screenshot({ path: 'temp-ing/dashboard-preview-check.png', fullPage: false });
  console.log('\nScreenshot saved to temp-ing/dashboard-preview-check.png');
});
