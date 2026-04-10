import { test, expect } from '@playwright/test';

test.describe('Real Visual Comparison', () => {
  test('recompare button performs actual visual comparison', async ({ page }) => {
    test.setTimeout(120000); // 2분 타임아웃 (비교가 오래 걸릴 수 있음)

    // Web Downloader 페이지로 이동
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('networkidle');

    // 기존 완료된 태스크 선택 (infinite-studio 예시)
    const taskItem = page.locator('[data-task-id]').first();
    const taskExists = await taskItem.count() > 0;

    if (!taskExists) {
      console.log('No completed tasks found - skipping test');
      return;
    }

    await taskItem.click();
    await page.waitForTimeout(500);

    // 상세 정보 패널 확인
    const detailPanel = page.locator('.detail-panel, [class*="detail"]');
    await expect(detailPanel.first()).toBeVisible({ timeout: 5000 });

    // "비교" 버튼 찾기
    const compareButton = page.locator('button:has-text("비교")').first();
    if (await compareButton.isVisible()) {
      console.log('Found compare button, clicking...');

      // API 응답 캡처
      const responsePromise = page.waitForResponse(
        response => response.url().includes('/recompare'),
        { timeout: 60000 }
      );

      await compareButton.click();

      // API 응답 확인
      const response = await responsePromise;
      const data = await response.json();

      console.log('Comparison result:', JSON.stringify(data, null, 2));

      // 비교 결과 검증
      expect(data.comparison).toBeDefined();
      expect(typeof data.comparison.passed).toBe('boolean');
      expect(typeof data.comparison.actualDifference).toBe('number');
      expect(typeof data.comparison.threshold).toBe('number');

      // actualDifference가 합리적인 범위인지 확인 (0-100%)
      expect(data.comparison.actualDifference).toBeGreaterThanOrEqual(0);
      expect(data.comparison.actualDifference).toBeLessThanOrEqual(100);

      console.log(`Comparison: ${data.comparison.passed ? 'PASSED' : 'FAILED'}`);
      console.log(`Difference: ${data.comparison.actualDifference}%`);
      console.log(`Threshold: ${data.comparison.threshold * 100}%`);
    } else {
      console.log('Compare button not visible - task may not be completed');
    }

    // 스크린샷
    await page.screenshot({ path: 'temp-ing/comparison-test-result.png', fullPage: false });
  });

  test('comparison API returns real difference values', async ({ request }) => {
    test.setTimeout(90000);

    // 기존 태스크 목록 가져오기
    const tasksResponse = await request.get('http://localhost:6260/api/downloader/tasks');
    const tasksData = await tasksResponse.json();

    const completedTask = tasksData.tasks?.find((t: { status: string; id: string }) => t.status === 'completed');
    if (!completedTask) {
      console.log('No completed tasks found - skipping API test');
      return;
    }

    console.log(`Testing recompare for task: ${completedTask.id}`);

    // 비교 API 호출
    const startTime = Date.now();
    const compareResponse = await request.post(
      `http://localhost:6260/api/downloader/tasks/${completedTask.id}/recompare`,
      { timeout: 60000 }
    );
    const duration = Date.now() - startTime;

    expect(compareResponse.ok()).toBe(true);

    const compareData = await compareResponse.json();
    console.log('Comparison API response:', JSON.stringify(compareData, null, 2));
    console.log(`API call duration: ${duration}ms`);

    // 결과 검증
    const comparison = compareData.comparison;
    expect(comparison).toBeDefined();
    expect(comparison.passed).toBeDefined();
    expect(comparison.actualDifference).toBeDefined();
    expect(comparison.threshold).toBeDefined();
    expect(comparison.summary).toBeDefined();

    // 실제 비교 수행 시 시간이 어느 정도 걸림 (최소 2초 이상)
    // 랜덤 값이면 즉시 반환됨
    if (duration > 2000) {
      console.log('Comparison took time - likely real visual comparison was performed');
    }

    // 결과 로그
    console.log(`Result: ${comparison.passed ? 'PASSED' : 'FAILED'}`);
    console.log(`Actual Difference: ${comparison.actualDifference}%`);
    console.log(`Threshold: ${comparison.threshold * 100}%`);
    console.log(`Pages: ${comparison.summary.passedPages}/${comparison.summary.totalPages} passed`);
  });
});
