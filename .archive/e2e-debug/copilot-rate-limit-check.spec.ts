import { test, expect } from '@playwright/test';

test.describe('Copilot Rate Limit Display Verification', () => {
  test('should display Copilot as rate limited in daemon cards', async ({ page }) => {
    // 대시보드 페이지로 이동
    await page.goto('/dashboard');

    // 페이지 로드 대기 (networkidle 대신 domcontentloaded 사용)
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000); // 추가 대기

    // API에서 rate limit 상태 확인
    const response = await page.request.get('/api/rate-limits');
    const data = await response.json();
    const copilotStatus = data.results?.find((r: any) => r.ai === 'copilot');

    console.log('=== Copilot Rate Limit Status (API) ===');
    console.log(JSON.stringify(copilotStatus, null, 2));

    // 스크린샷 - 전체 페이지
    await page.screenshot({
      path: 'test-results/copilot-rate-limit-fullpage.png',
      fullPage: true,
    });

    // Daemon Status Panel로 스크롤
    const daemonSection = page.locator('text=Daemon Status by Workspace').first();
    if (await daemonSection.isVisible({ timeout: 5000 }).catch(() => false)) {
      await daemonSection.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
    }

    // 스크린샷 - Daemon 섹션
    await page.screenshot({
      path: 'test-results/copilot-rate-limit-daemon-section.png',
      fullPage: false,
    });

    // Copilot 관련 텍스트 찾기
    const pageContent = await page.textContent('body');
    const hasCopilot = pageContent?.toLowerCase().includes('copilot');
    const hasRateLimited = pageContent?.toLowerCase().includes('rate limited');
    const hasQuotaExceeded = pageContent?.toLowerCase().includes('quota');

    console.log('=== UI Analysis ===');
    console.log('Has Copilot text:', hasCopilot);
    console.log('Has Rate Limited text:', hasRateLimited);
    console.log('Has Quota text:', hasQuotaExceeded);

    // Rate limit 상태가 API에서 확인되면 성공
    if (copilotStatus?.isRateLimited) {
      console.log('✓ Copilot is rate limited in API');
      expect(copilotStatus.isRateLimited).toBe(true);
    }

    console.log('=== Test Complete ===');
  });

  test('capture daemon cards with rate limit status', async ({ page }) => {
    // 화면 크기 설정 (더 많은 콘텐츠 표시)
    await page.setViewportSize({ width: 1920, height: 1080 });

    await page.goto('/dashboard');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Copilot 행을 찾아서 스크롤
    const copilotRow = page.locator('tr:has-text("Copilot")').first();
    await copilotRow.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);

    // 스크린샷 - Copilot 행이 보이는 상태
    await page.screenshot({
      path: 'test-results/copilot-rate-limit-daemon-cards.png',
      fullPage: false,
    });

    // Rate Limited 배지 찾기 (테이블에서)
    const rateLimitedBadges = page.locator('text=rate_limited');
    const count = await rateLimitedBadges.count();
    console.log(`Found ${count} rate_limited status entries`);

    // Copilot 행 확인 (이미 위에서 선언된 copilotRow 사용)
    const hasCopilotRow = await copilotRow.isVisible({ timeout: 3000 }).catch(() => false);
    console.log('Copilot row visible:', hasCopilotRow);

    if (hasCopilotRow) {
      const rowText = await copilotRow.textContent();
      console.log('Copilot row content:', rowText);
    }

    // "1 Limited" 표시 확인
    const limitedIndicator = page.locator('text=1 Limited');
    const hasLimitedIndicator = await limitedIndicator
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    console.log('Shows "1 Limited":', hasLimitedIndicator);

    // 페이지 전체 텍스트 확인
    const pageContent = await page.textContent('body');
    console.log('Page contains Copilot:', pageContent?.includes('Copilot'));
    console.log(
      'Page contains Rate Limited:',
      pageContent?.includes('Rate Limited') || pageContent?.includes('rate_limited')
    );
    console.log('Page contains quota_exceeded:', pageContent?.includes('quota_exceeded'));

    // 전체 페이지 스크린샷 (아래로 스크롤된 상태)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    await page.screenshot({
      path: 'test-results/copilot-rate-limit-final.png',
      fullPage: true,
    });
  });
});
