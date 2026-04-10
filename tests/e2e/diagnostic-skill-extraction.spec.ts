import { test, expect } from '@playwright/test';

test.describe('AI Skill Extraction v3.1 Diagnostic', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/web-downloader');
    // Reduced strictness for load state as there might be background fetch noise
    await page.waitForSelector('h1', { timeout: 15000 });
  });

  test('should open dashboard and handle analysis flow', async ({ page }) => {
    // 1. Click the Sparkles button on the first task
    // Using title wildcard to support both languages or just title match
    const sparklesBtn = page.locator('button[title*="AI Skill Extraction"], button[title*="AI 스킬 추출"]').first();
    
    await sparklesBtn.click();

    // 2. Check if Dashboard is visible
    const dashboard = page.locator('h1:has-text("AI Skill Extractor"), h1:has-text("AI 스킬 추출")');
    await expect(dashboard).toBeVisible({ timeout: 10000 });

    // 3. Check for Project Overview and Empty State
    const emptyState = page.locator('h3:has-text("No Analyzed Pages Found"), h3:has-text("분석된 페이지가 없습니다")');
    const runAnalysisBtn = page.locator('button:has-text("Run Comprehensive Analysis"), button:has-text("종합 분석 실행")');

    if (await emptyState.isVisible()) {
      console.log('Diagnostic: Empty state detected. Attempting to run analysis...');
      await runAnalysisBtn.click();
      // Wait for analysis to potentially start
      await expect(page.locator('button:has-text("Analyzing..."), button:has-text("분석 중...")')).toBeVisible();
    } else {
      console.log('Diagnostic: Pages found in Project Overview.');
      // 4. Navigate to Interactive Canvas
      const launchCanvasBtn = page.locator('button:has-text("Launch Interactive Canvas"), button:has-text("인터랙티브 캔버스")').first();
      await launchCanvasBtn.click();

      // 5. Verify Canvas Tab and Iframe
      await expect(page.getByRole('button', { name: 'Interactive Canvas', exact: true })).toHaveClass(/bg-blue-600/);
      const iframe = page.frameLocator('iframe[title="Extraction Canvas"]');
      
      console.log('Diagnostic: Canvas loaded. Checking element selection...');
      
      // 6. Test element selection (click body as a fallback)
      await iframe.locator('body').click({ position: { x: 100, y: 100 }, force: true });
      
      // 7. Check if Selection Action Panel appears
      await expect(page.locator('h4').filter({ hasText: /Selected:|선택됨:/ })).toBeVisible({ timeout: 15000 });
      
      console.log('Diagnostic: Element selection working.');
    }
  });
});
