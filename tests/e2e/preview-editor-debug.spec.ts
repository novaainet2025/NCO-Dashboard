/**
 * Preview Editor Debug Test
 * 미리보기 편집기 디버그 테스트
 */

import { test, expect } from '@playwright/test';

test.describe('Preview Editor Debug', () => {
  test('웹 다운로더 페이지 상태 확인', async ({ page }) => {
    // 1. 웹 다운로더 페이지로 이동
    console.log('1. 웹 다운로더 페이지로 이동...');
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(2000);

    // 스크린샷 1
    await page.screenshot({ path: 'temp-ing/preview-debug-01-initial.png', fullPage: true });

    // 2. 작업 목록 확인
    console.log('2. 작업 목록 확인...');
    const taskItems = await page.locator('.task-item, [data-testid="task-item"], .download-task').count();
    console.log('작업 아이템 수:', taskItems);

    // 3. 완료된 작업 카드 찾기
    const completedBadge = await page.locator('text=completed, text=완료').count();
    console.log('완료 배지 수:', completedBadge);

    // 4. 페이지 HTML 일부 확인
    const bodyHtml = await page.locator('body').innerHTML();
    console.log('Body 첫 1000자:', bodyHtml.substring(0, 1000));

    // 5. 편집 버튼 모두 찾기
    const allButtons = await page.locator('button').allTextContents();
    console.log('모든 버튼:', allButtons.filter(t => t.length > 0).slice(0, 10));

    // 6. API 호출하여 작업 확인
    const response = await page.request.get('http://localhost:6260/api/downloader/tasks');
    const data = await response.json();
    console.log('API 작업 수:', data.tasks?.length);

    if (data.tasks && data.tasks.length > 0) {
      const firstTask = data.tasks[0];
      console.log('첫 번째 작업 ID:', firstTask.id);
      console.log('첫 번째 작업 상태:', firstTask.status);

      // 7. 첫 번째 작업의 미리보기 편집기로 직접 이동
      const taskId = firstTask.id;
      console.log(`7. 미리보기 편집기로 이동: /web-downloader/${taskId}`);

      await page.goto(`http://localhost:6260/web-downloader/${taskId}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForTimeout(3000);

      // 스크린샷 2
      await page.screenshot({ path: 'temp-ing/preview-debug-02-editor.png', fullPage: true });

      // 8. iframe 확인
      const iframes = await page.locator('iframe').count();
      console.log('iframe 수:', iframes);

      // 9. 속성 패널 확인
      const propertyPanel = await page.locator('[class*="property"], [class*="panel"]').count();
      console.log('속성 패널 요소 수:', propertyPanel);

      // 10. 편집 모드 버튼들 확인
      const editButtons = await page.locator('button:has-text("편집"), button:has-text("Edit")').count();
      console.log('편집 버튼 수:', editButtons);
    }

    console.log('\n=== 테스트 완료 ===');
  });
});
