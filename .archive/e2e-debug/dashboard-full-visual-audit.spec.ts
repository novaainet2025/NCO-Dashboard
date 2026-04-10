import { test, expect } from '@playwright/test';

/**
 * NCO Dashboard 전체 시각적 감사 테스트
 * Task Master 프로젝트: Dashboard Security & Quality Review
 */
test.describe('Dashboard Full Visual Audit', () => {
  test.setTimeout(120000);

  test('should audit all main pages visually', async ({ page }) => {
    const screenshots: string[] = [];
    const issues: string[] = [];

    // Console 에러 수집
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        issues.push(`[Console Error] ${msg.text()}`);
      }
    });

    // 네트워크 에러 수집
    page.on('requestfailed', (request) => {
      issues.push(`[Network Error] ${request.url()} - ${request.failure()?.errorText}`);
    });

    console.log('\n=== NCO Dashboard Visual Audit ===\n');

    // 1. Dashboard 메인
    console.log('1. Auditing Dashboard...');
    await page.goto('http://localhost:6260/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-1-dashboard.png', fullPage: true });
    screenshots.push('audit-1-dashboard.png');

    // 체크: AI Status Panel
    const aiPanel = page.locator('[class*="AIStatusPanel"], [data-testid="ai-status"]').first();
    const hasAIPanel = await aiPanel.isVisible().catch(() => false);
    console.log(`   AI Status Panel: ${hasAIPanel ? '✅' : '❌'}`);

    // 2. Chat 페이지 - Individual Mode
    console.log('2. Auditing Chat (Individual)...');
    await page.goto('http://localhost:6260/chat');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-2-chat-individual.png', fullPage: true });
    screenshots.push('audit-2-chat-individual.png');

    // 체크: Chat Input
    const chatInput = page.locator('textarea, input[type="text"]').first();
    const hasChatInput = await chatInput.isVisible().catch(() => false);
    console.log(`   Chat Input: ${hasChatInput ? '✅' : '❌'}`);

    // 3. Chat - Parallel Mode
    console.log('3. Auditing Chat (Parallel)...');
    const parallelBtn = page.locator('button:has-text("Parallel"), [data-mode="parallel"]').first();
    if (await parallelBtn.isVisible().catch(() => false)) {
      await parallelBtn.click();
      await page.waitForTimeout(1000);
    }
    await page.screenshot({ path: 'temp-ing/audit-3-chat-parallel.png', fullPage: true });
    screenshots.push('audit-3-chat-parallel.png');

    // 4. Chat - Discussion Mode
    console.log('4. Auditing Chat (Discussion)...');
    const discussionBtn = page
      .locator('button:has-text("Discussion"), [data-mode="discussion"]')
      .first();
    if (await discussionBtn.isVisible().catch(() => false)) {
      await discussionBtn.click();
      await page.waitForTimeout(1000);
    }
    await page.screenshot({ path: 'temp-ing/audit-4-chat-discussion.png', fullPage: true });
    screenshots.push('audit-4-chat-discussion.png');

    // 5. Tasks 페이지
    console.log('5. Auditing Tasks...');
    await page.goto('http://localhost:6260/tasks');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-5-tasks.png', fullPage: true });
    screenshots.push('audit-5-tasks.png');

    // 6. Task Master 탭
    console.log('6. Auditing Task Master...');
    await page.goto('http://localhost:6260/tasks?view=taskmaster');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-6-taskmaster.png', fullPage: true });
    screenshots.push('audit-6-taskmaster.png');

    // Task Master 프로젝트 카드 확인
    const projectCards = page.locator(
      '.bg-card.border.rounded-lg.p-4, [data-testid="project-card"]'
    );
    const cardCount = await projectCards.count();
    console.log(`   Project Cards: ${cardCount}`);

    // 7. Task Master 프로젝트 상세
    console.log('7. Auditing Task Master Detail...');
    if (cardCount > 0) {
      await projectCards.first().click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'temp-ing/audit-7-taskmaster-detail.png', fullPage: true });
      screenshots.push('audit-7-taskmaster-detail.png');
    }

    // 8. Monitoring 페이지
    console.log('8. Auditing Monitoring...');
    await page.goto('http://localhost:6260/monitoring');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-8-monitoring.png', fullPage: true });
    screenshots.push('audit-8-monitoring.png');

    // 9. Marketplace 페이지
    console.log('9. Auditing Marketplace...');
    await page.goto('http://localhost:6260/marketplace');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-9-marketplace.png', fullPage: true });
    screenshots.push('audit-9-marketplace.png');

    // 10. Personas 페이지
    console.log('10. Auditing Personas...');
    await page.goto('http://localhost:6260/personas');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-10-personas.png', fullPage: true });
    screenshots.push('audit-10-personas.png');

    // 11. File Tree 페이지
    console.log('11. Auditing File Tree...');
    await page.goto('http://localhost:6260/files');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-11-filetree.png', fullPage: true });
    screenshots.push('audit-11-filetree.png');

    // 12. Health 페이지
    console.log('12. Auditing Health...');
    await page.goto('http://localhost:6260/health');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-12-health.png', fullPage: true });
    screenshots.push('audit-12-health.png');

    // 13. Learning 페이지
    console.log('13. Auditing Learning...');
    await page.goto('http://localhost:6260/learning');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/audit-13-learning.png', fullPage: true });
    screenshots.push('audit-13-learning.png');

    // 요약 출력
    console.log('\n=== Audit Summary ===');
    console.log(`Screenshots: ${screenshots.length}`);
    console.log(`Issues Found: ${issues.length}`);

    if (issues.length > 0) {
      console.log('\nIssues:');
      issues.forEach((issue, i) => console.log(`  ${i + 1}. ${issue}`));
    }

    // 최소한의 검증
    expect(screenshots.length).toBeGreaterThanOrEqual(10);
  });

  test('should check accessibility basics', async ({ page }) => {
    console.log('\n=== Accessibility Audit ===\n');

    await page.goto('http://localhost:6260/');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // 1. 키보드 네비게이션 체크
    console.log('1. Keyboard Navigation...');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const focusedElement = await page.evaluate(() => document.activeElement?.tagName);
    console.log(`   Focused Element: ${focusedElement}`);

    // 2. 이미지 alt 텍스트 체크
    console.log('2. Image Alt Text...');
    const imagesWithoutAlt = await page.locator('img:not([alt])').count();
    console.log(`   Images without alt: ${imagesWithoutAlt}`);

    // 3. 버튼 접근성 체크
    console.log('3. Button Accessibility...');
    // Count buttons that have neither aria-label nor visible text content
    const buttonsWithoutLabel = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      let count = 0;
      buttons.forEach((btn) => {
        const hasAriaLabel = btn.hasAttribute('aria-label');
        const hasText = btn.textContent?.trim().length > 0;
        if (!hasAriaLabel && !hasText) count++;
      });
      return count;
    });
    console.log(`   Buttons without label: ${buttonsWithoutLabel}`);

    // 4. 색상 대비 (시각적 확인용 스크린샷)
    console.log('4. Taking dark mode screenshot...');
    await page.screenshot({ path: 'temp-ing/audit-accessibility.png', fullPage: true });

    console.log('\n=== Accessibility Summary ===');
    console.log(`Images without alt: ${imagesWithoutAlt}`);
    console.log(`Buttons without label: ${buttonsWithoutLabel}`);
  });

  test('should test responsive design', async ({ page }) => {
    console.log('\n=== Responsive Design Audit ===\n');

    const viewports = [
      { name: 'mobile', width: 375, height: 667 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'desktop', width: 1920, height: 1080 },
    ];

    for (const vp of viewports) {
      console.log(`Testing ${vp.name} (${vp.width}x${vp.height})...`);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('http://localhost:6260/');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);
      await page.screenshot({
        path: `temp-ing/audit-responsive-${vp.name}.png`,
        fullPage: true,
      });

      // 채팅 페이지도 테스트
      await page.goto('http://localhost:6260/chat');
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);
      await page.screenshot({
        path: `temp-ing/audit-responsive-chat-${vp.name}.png`,
        fullPage: true,
      });
    }

    console.log('\nResponsive screenshots saved!');
  });
});
