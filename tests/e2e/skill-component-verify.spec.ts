import { test, expect } from '@playwright/test';

test.describe('Skill Library & Component Library Visual Verification', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(5000);
  });

  test('스킬 라이브러리 - 실제 데이터 표시 확인', async ({ page }) => {
    // 스킬 라이브러리 탭 클릭
    const skillTab = page.locator('button').filter({ hasText: '스킬 라이브러리' });
    await expect(skillTab).toBeVisible({ timeout: 10000 });
    await skillTab.click();
    await page.waitForTimeout(3000);

    // 스크린샷 저장
    await page.screenshot({ path: 'temp-ing/playwright-skill-1.png', fullPage: true });

    // 스킬 개수 배지 확인
    const skillBadge = page.locator('text=/\\d+ skills/');
    await expect(skillBadge).toBeVisible({ timeout: 10000 });
    const badgeText = await skillBadge.textContent();
    console.log('Skill badge text:', badgeText);

    // 스킬 카테고리 확인
    const categories = page.locator('text=/Ui Pattern|Button|Navigation|Form|Testimonials/');
    const categoryCount = await categories.count();
    console.log('Category count:', categoryCount);
    expect(categoryCount).toBeGreaterThan(0);

    // 스킬 목록 확인
    const skillItems = page.locator('[class*="skill"], [class*="accordion"]');
    const skillCount = await skillItems.count();
    console.log('Skill items in UI:', skillCount);

    await page.screenshot({ path: 'temp-ing/playwright-skill-2.png' });
  });

  test('컴포넌트 라이브러리 - 실제 데이터 및 프리뷰 확인', async ({ page }) => {
    // 컴포넌트 탭 클릭
    const compTab = page.locator('button').filter({ hasText: '컴포넌트' });
    await expect(compTab).toBeVisible({ timeout: 10000 });
    await compTab.click();
    await page.waitForTimeout(3000);

    await page.screenshot({ path: 'temp-ing/playwright-comp-1.png', fullPage: true });

    // 컴포넌트 개수 배지 확인
    const compBadge = page.locator('text=/\\d+ components/');
    await expect(compBadge).toBeVisible({ timeout: 10000 });
    const badgeText = await compBadge.textContent();
    console.log('Component badge text:', badgeText);

    // 컴포넌트 카드 확인
    const compCards = page.locator('[class*="component"], [class*="card"]').filter({ has: page.locator('img, [class*="preview"]') });
    const cardCount = await compCards.count();
    console.log('Component cards with preview:', cardCount);

    // 프리뷰 이미지 확인
    const previews = page.locator('[class*="preview"] img, [class*="thumbnail"]');
    const previewCount = await previews.count();
    console.log('Preview images:', previewCount);

    await page.screenshot({ path: 'temp-ing/playwright-comp-2.png' });

    // 첫 번째 컴포넌트 클릭하여 상세 확인
    const firstCard = page.locator('[class*="bg-gray-800"]').first();
    if (await firstCard.isVisible()) {
      await firstCard.click();
      await page.waitForTimeout(2000);
      await page.screenshot({ path: 'temp-ing/playwright-comp-3-detail.png' });
    }
  });

  test('API 직접 호출 테스트', async ({ page }) => {
    // Skills API 테스트
    const skillsResponse = await page.evaluate(async () => {
      const res = await fetch('/api/downloader/skills/list');
      return res.json();
    });
    console.log('Skills API - success:', skillsResponse.success);
    console.log('Skills API - count:', skillsResponse.skills?.length || 0);
    expect(skillsResponse.success).toBe(true);
    expect(skillsResponse.skills?.length).toBeGreaterThan(0);

    // Components API 테스트
    const compResponse = await page.evaluate(async () => {
      const res = await fetch('/api/downloader/components/registry');
      return res.json();
    });
    console.log('Components API - success:', compResponse.success);
    console.log('Components API - count:', compResponse.components?.length || 0);
    expect(compResponse.success).toBe(true);
  });
});
