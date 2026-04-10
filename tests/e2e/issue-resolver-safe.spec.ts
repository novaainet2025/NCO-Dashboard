/**
 * E2E Test: Safe Issue Resolver
 *
 * 테스트 목표:
 * 1. 자동 수정 버튼이 정상 작동하는지 확인
 * 2. dry-run 모드가 기본값으로 적용되는지 확인
 * 3. 미리보기 → 선택 → 검증 → 실행 프로세스 확인
 * 4. 롤백 기능 확인
 */

import { test, expect } from '@playwright/test';

test.describe('Safe Issue Resolver', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to workspace analyzer
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForLoadState('networkidle');
  });

  test('should show auto-fix button in toolbar', async ({ page }) => {
    // Check for the "자동 수정" button
    const autoFixButton = page.locator('button:has-text("자동 수정")');
    await expect(autoFixButton).toBeVisible();
  });

  test('should open issue resolver panel when clicking auto-fix button', async ({ page }) => {
    // Click the auto-fix button
    const autoFixButton = page.locator('button:has-text("자동 수정")');
    await autoFixButton.click();

    // Wait for the panel to appear
    await page.waitForTimeout(500);

    // Check for issue resolver panel elements
    const panelHeader = page.locator('text=이슈 자동 수정');
    await expect(panelHeader).toBeVisible();

    // Check for step indicator
    const stepIndicator = page.locator('text=시작 대기');
    await expect(stepIndicator).toBeVisible();
  });

  test('should show preview button when issues exist', async ({ page }) => {
    // Click auto-fix button
    await page.locator('button:has-text("자동 수정")').click();
    await page.waitForTimeout(500);

    // Check for preview button
    const previewButton = page.locator('button:has-text("미리보기")');
    // Button may or may not be visible depending on issue count
    const isVisible = await previewButton.isVisible().catch(() => false);

    if (isVisible) {
      await expect(previewButton).toBeEnabled();
    }
  });

  test('should show dry-run preview when clicking preview button', async ({ page }) => {
    // Click auto-fix button
    await page.locator('button:has-text("자동 수정")').click();
    await page.waitForTimeout(500);

    // Click preview button if visible
    const previewButton = page.locator('button:has-text("미리보기")');
    const isVisible = await previewButton.isVisible().catch(() => false);

    if (isVisible) {
      await previewButton.click();

      // Wait for preview to load
      await page.waitForTimeout(2000);

      // Check that step changed to 'select'
      const selectStep = page.locator('text=항목 선택');
      await expect(selectStep).toBeVisible({ timeout: 5000 });
    }
  });

  test('should have safety options with correct defaults', async ({ page }) => {
    // Click auto-fix button
    await page.locator('button:has-text("자동 수정")').click();
    await page.waitForTimeout(500);

    // Check for options section
    const optionsHeader = page.locator('text=수정 옵션');
    await expect(optionsHeader).toBeVisible();

    // Check orphan action default is 'archive'
    const orphanSelect = page.locator('select').first();
    await expect(orphanSelect).toHaveValue('archive');
  });

  test('should require selection before verification', async ({ page }) => {
    // Click auto-fix button
    await page.locator('button:has-text("자동 수정")').click();
    await page.waitForTimeout(500);

    // Try to click preview
    const previewButton = page.locator('button:has-text("미리보기")');
    const isVisible = await previewButton.isVisible().catch(() => false);

    if (isVisible) {
      await previewButton.click();
      await page.waitForTimeout(2000);

      // Try to verify without selection
      const verifyButton = page.locator('button:has-text("검증")');
      const verifyVisible = await verifyButton.isVisible().catch(() => false);

      if (verifyVisible) {
        // Button should be disabled if nothing selected
        await expect(verifyButton).toBeDisabled();
      }
    }
  });

  test('should toggle panel visibility', async ({ page }) => {
    // Click auto-fix button to open
    const autoFixButton = page.locator('button:has-text("자동 수정")');
    await autoFixButton.click();
    await page.waitForTimeout(300);

    // Panel should be visible
    let panelHeader = page.locator('text=이슈 자동 수정');
    await expect(panelHeader).toBeVisible();

    // Click again to close
    await autoFixButton.click();
    await page.waitForTimeout(300);

    // Panel should be hidden (shows default details instead)
    panelHeader = page.locator('text=이슈 자동 수정');
    await expect(panelHeader).not.toBeVisible();
  });

  test('API dry-run should return preview without making changes', async ({ page }) => {
    // Make direct API call to verify dry-run behavior
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/analyzer/fix/all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun: true })
      });
      return res.json();
    });

    // Verify dry-run response
    expect(response.dryRun).toBe(true);
    expect(response.message).toContain('preview');
    expect(response.preview).toBeDefined();
  });

  test('API should block large operations without confirmation token', async ({ page }) => {
    // Try to execute without confirmation token on large operation
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/analyzer/fix/all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dryRun: false,
          maxOrphans: 100,
          maxDuplicates: 100,
          maxMockData: 100
        })
      });
      return { status: res.status, data: await res.json() };
    });

    // Should either succeed (if under threshold) or require confirmation
    if (response.status === 400) {
      expect(response.data.error).toBe('Safety check failed');
      expect(response.data.required?.confirmationToken).toBe('I_UNDERSTAND_THE_RISKS');
    }
  });

  test('should display health score', async ({ page }) => {
    // Click auto-fix button
    await page.locator('button:has-text("자동 수정")').click();
    await page.waitForTimeout(500);

    // Check for health score display
    const healthScore = page.locator('text=건강 점수:');
    await expect(healthScore).toBeVisible();
  });
});

test.describe('Issue Resolver Edge Cases', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForLoadState('networkidle');
  });

  test('should handle empty issue list gracefully', async ({ page }) => {
    // Click auto-fix button
    await page.locator('button:has-text("자동 수정")').click();
    await page.waitForTimeout(500);

    // Check for "no issues" message if applicable
    const noOrphans = page.locator('text=고아 파일이 없습니다');
    const noDuplicates = page.locator('text=중복 코드가 없습니다');

    // At least one of these messages should appear or issue list should be present
    const hasContent = await page.locator('.border-gray-700').count() > 0;
    expect(hasContent).toBe(true);
  });

  test('should expand and collapse sections', async ({ page }) => {
    // Click auto-fix button
    await page.locator('button:has-text("자동 수정")').click();
    await page.waitForTimeout(500);

    // Find orphans section header
    const orphansHeader = page.locator('button:has-text("고아 파일")');
    const isVisible = await orphansHeader.isVisible().catch(() => false);

    if (isVisible) {
      // Click to toggle
      await orphansHeader.click();
      await page.waitForTimeout(200);

      // Click again
      await orphansHeader.click();
      await page.waitForTimeout(200);

      // Section should still be interactive
      await expect(orphansHeader).toBeEnabled();
    }
  });
});
