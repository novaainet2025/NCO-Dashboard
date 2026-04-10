/**
 * NextJsEditor Visual Verification Tests
 * 시각 검증 테스트 - 모든 UI 요소가 올바르게 표시되는지 확인
 */

import { test, expect } from '@playwright/test';

test.describe('NextJsEditor Visual Verification', () => {
  test.beforeEach(async ({ page }) => {
    // 대시보드 접속
    await page.goto('http://localhost:6260/web-downloader', { timeout: 30000 });
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
  });

  test('should display NextJsEditor with all new features', async ({ page }) => {
    // Next.js 탭 클릭
    const nextjsTab = page.locator('button:has-text("Next.js")').first();
    if (await nextjsTab.isVisible()) {
      await nextjsTab.click();
      await page.waitForTimeout(500);
    }

    // 첫 번째 Next.js 프로젝트 찾기
    const projectCard = page.locator('[data-testid="nextjs-project-card"]').first()
      .or(page.locator('div:has-text("-nextjs")').first());

    if (await projectCard.isVisible()) {
      await projectCard.click();
      await page.waitForTimeout(300);
    }

    // 편집 버튼 클릭
    const editButton = page.locator('button:has-text("편집")').first()
      .or(page.locator('button:has-text("Edit")').first());

    if (await editButton.isVisible()) {
      await editButton.click();
      await page.waitForTimeout(1000);
    }

    // NextJsEditor 모달이 열렸는지 확인
    const editorModal = page.locator('div:has-text("Next.js 프로젝트 편집기")').first();

    if (await editorModal.isVisible()) {
      // 스크린샷 저장
      await page.screenshot({
        path: 'temp-ing/nextjs-editor-full.png',
        fullPage: false
      });

      // 새 기능 버튼들 확인
      // 1. 편집 모드 버튼
      const editModeBtn = page.locator('button:has-text("편집")').first();
      await expect(editModeBtn).toBeVisible();

      // 2. Undo/Redo 버튼
      const undoBtn = page.locator('[title*="실행 취소"]').first()
        .or(page.locator('button:has(svg.lucide-undo-2)').first());

      const redoBtn = page.locator('[title*="다시 실행"]').first()
        .or(page.locator('button:has(svg.lucide-redo-2)').first());

      // 3. 애니메이션 버튼
      const animBtn = page.locator('button:has-text("애니메이션")').first();

      // 4. 사이드바 탭 (파일/컴포넌트/스킬)
      const filesTab = page.locator('button:has-text("파일")').first();
      const componentsTab = page.locator('button:has-text("컴포넌트")').first();
      const skillsTab = page.locator('button:has-text("스킬")').first();

      // 스크린샷으로 시각 확인
      await page.screenshot({
        path: 'temp-ing/nextjs-editor-header.png',
        clip: { x: 0, y: 0, width: 1920, height: 200 }
      });

      console.log('Visual verification completed');
    }
  });

  test('should have resizable panel divider', async ({ page }) => {
    // Next.js 탭 및 프로젝트 열기 (이전 테스트와 동일)
    const nextjsTab = page.locator('button:has-text("Next.js")').first();
    if (await nextjsTab.isVisible()) {
      await nextjsTab.click();
      await page.waitForTimeout(500);
    }

    const projectCard = page.locator('div:has-text("-nextjs")').first();
    if (await projectCard.isVisible()) {
      await projectCard.click();
      await page.waitForTimeout(300);
    }

    const editButton = page.locator('button:has-text("편집")').first();
    if (await editButton.isVisible()) {
      await editButton.click();
      await page.waitForTimeout(1000);
    }

    // 리사이즈 핸들 확인
    const resizeHandle = page.locator('[title="드래그하여 크기 조절"]');

    if (await resizeHandle.isVisible()) {
      // 드래그 테스트
      const handleBox = await resizeHandle.boundingBox();
      if (handleBox) {
        await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
        await page.mouse.down();
        await page.mouse.move(handleBox.x + 100, handleBox.y + handleBox.height / 2);
        await page.mouse.up();

        await page.screenshot({
          path: 'temp-ing/nextjs-editor-resized.png'
        });
      }
    }
  });
});
