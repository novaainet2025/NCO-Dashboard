/**
 * Smart Start UI Detailed Verification Test
 * Next.js Editor Smart Start 버튼 및 진행 UI 상세 검증
 */
import { test } from '@playwright/test';

test.describe('Smart Start UI Detailed Verification', () => {
  test.setTimeout(120000);

  test('Smart Start Button and Editor', async ({ page }) => {
    // WebDownloader 페이지로 이동
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForTimeout(4000);

    // Next.js 탭 클릭
    const nextjsTab = page.locator('button:has-text("Next.js")').first();
    if (await nextjsTab.isVisible({ timeout: 5000 }).catch(() => false)) {
      await nextjsTab.click();
      await page.waitForTimeout(3000);
    }

    // 첫 번째 프로젝트 항목 클릭 (편집 버튼)
    const editBtn = page.locator('button:has-text("편집")').first();
    if (await editBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await editBtn.click();
      await page.waitForTimeout(3000);

      await page.screenshot({
        path: 'temp-ing/smart-start-01-editor-opened.png',
        fullPage: false
      });

      // Smart Start 버튼 찾기
      const smartStartBtn = page.locator('button:has-text("Smart Start"), button:has-text("스마트 시작")');
      if (await smartStartBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await page.screenshot({
          path: 'temp-ing/smart-start-02-button-visible.png',
          fullPage: false
        });
      }

      // 전체 에디터 패널 캡처
      await page.screenshot({
        path: 'temp-ing/smart-start-03-full-editor.png',
        fullPage: true
      });
    } else {
      // 편집 버튼이 없으면 프로젝트 항목 직접 클릭
      const projectItem = page.locator('[class*="project"]').first();
      if (await projectItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await projectItem.click();
        await page.waitForTimeout(3000);
      }

      await page.screenshot({
        path: 'temp-ing/smart-start-01-project-view.png',
        fullPage: false
      });
    }
  });
});
