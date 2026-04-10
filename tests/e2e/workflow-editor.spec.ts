/**
 * Workflow Editor E2E Tests
 *
 * Tests for NCO + n8n hybrid workflow editor
 */

import { test, expect } from '@playwright/test';

test.describe('Workflow Editor Page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/workflow-editor');
    // Wait for page to load
    await page.waitForLoadState('networkidle');
  });

  test('should display workflow editor page header', async ({ page }) => {
    // Check page title (use more specific selector to avoid global header h1)
    await expect(page.getByRole('heading', { name: '워크플로우 에디터' })).toBeVisible();

    // Check subtitle
    await expect(page.locator('text=NCO + n8n 하이브리드 에디터')).toBeVisible();
  });

  test('should show view mode tabs', async ({ page }) => {
    // Check all three view mode tabs exist
    await expect(page.locator('button:has-text("목록")')).toBeVisible();
    await expect(page.locator('button:has-text("NCO 에디터")')).toBeVisible();
    await expect(page.locator('button:has-text("n8n 고급")')).toBeVisible();
  });

  test('should display workflow list by default', async ({ page }) => {
    // Check that we're on list view by default
    const listButton = page.locator('button:has-text("목록")');
    await expect(listButton).toHaveClass(/bg-orange-600/);

    // Should show workflows or empty state
    const hasWorkflows = await page.locator('.grid').count() > 0;
    const hasEmptyState = await page.locator('text=워크플로우가 없습니다').count() > 0;

    expect(hasWorkflows || hasEmptyState).toBeTruthy();
  });

  test('should switch to NCO editor view', async ({ page }) => {
    // Click NCO editor tab
    await page.click('button:has-text("NCO 에디터")');

    // Wait for React Flow to initialize
    await page.waitForTimeout(1000);

    // Check for node palette
    const palette = page.locator('text=노드 팔레트');
    await expect(palette).toBeVisible();

    // Check for some palette nodes (use first() to avoid matching node labels)
    await expect(page.getByText('트리거', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('NCO AI', { exact: true }).first()).toBeVisible();
  });

  test('should switch to n8n iframe view', async ({ page }) => {
    // Click n8n advanced tab
    await page.click('button:has-text("n8n 고급")');

    // Wait for iframe to load (or loading state)
    await page.waitForTimeout(2000);

    // Check for n8n header or loading indicator
    const headerVisible = await page.locator('text=n8n 워크플로우 에디터').isVisible();
    const loadingVisible = await page.locator('text=n8n 로딩 중').isVisible();

    expect(headerVisible || loadingVisible).toBeTruthy();

    // Check for "open in new tab" link
    await expect(page.locator('text=새 탭에서 열기')).toBeVisible();
  });

  test('should have new workflow button in list view', async ({ page }) => {
    // Check for new workflow button
    await expect(page.locator('button:has-text("새 워크플로우")')).toBeVisible();
  });

  test('should have external n8n link', async ({ page }) => {
    // Check for external n8n link
    const link = page.locator('a:has-text("n8n 열기")');
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', 'http://localhost:5678');
    await expect(link).toHaveAttribute('target', '_blank');
  });

  test('should navigate back from editor views', async ({ page }) => {
    // Go to NCO editor
    await page.click('button:has-text("NCO 에디터")');
    await page.waitForTimeout(500);

    // Check return button exists
    await expect(page.locator('button:has-text("목록으로 돌아가기")')).toBeVisible();

    // Click return button
    await page.click('button:has-text("목록으로 돌아가기")');

    // Should be back on list view
    const listButton = page.locator('button:has-text("목록")');
    await expect(listButton).toHaveClass(/bg-orange-600/);
  });
});

test.describe('NCO Flow Editor', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');
    await page.click('button:has-text("NCO 에디터")');
    await page.waitForTimeout(1500); // Wait for React Flow to initialize
  });

  test('should display node palette with all node types', async ({ page }) => {
    // Check all node types in palette (use first() to avoid matching node labels)
    await expect(page.getByText('트리거', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('NCO AI', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('HTTP', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('조건', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('응답', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('코드', { exact: true }).first()).toBeVisible();
  });

  test('should have save and n8n edit buttons', async ({ page }) => {
    await expect(page.locator('button:has-text("저장")')).toBeVisible();
    await expect(page.locator('button:has-text("n8n에서 고급 편집")')).toBeVisible();
  });

  test('should have workflow name input', async ({ page }) => {
    // Check for workflow name input (in the top panel)
    const nameInput = page.locator('input[placeholder="워크플로우 이름"]');
    await expect(nameInput).toBeVisible();

    // Should have default name
    await expect(nameInput).toHaveValue('새 워크플로우');
  });

  test('should display initial nodes', async ({ page }) => {
    // Wait for React Flow to render
    await page.waitForTimeout(500);

    // Check that React Flow container exists
    const reactFlow = page.locator('.react-flow');
    await expect(reactFlow).toBeVisible();

    // Check for nodes (should have at least 3 default nodes)
    const nodes = page.locator('.react-flow__node');
    await expect(nodes).toHaveCount(3); // trigger, ai, response
  });

  test('should have flow controls', async ({ page }) => {
    // Check for React Flow controls (zoom buttons)
    const controls = page.locator('.react-flow__controls');
    await expect(controls).toBeVisible();
  });

  test('should have minimap', async ({ page }) => {
    // Check for React Flow minimap
    const minimap = page.locator('.react-flow__minimap');
    await expect(minimap).toBeVisible();
  });
});

test.describe('n8n Iframe View', () => {
  test('should show loading state initially', async ({ page }) => {
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');

    // Click n8n advanced tab
    await page.click('button:has-text("n8n 고급")');

    // Check that loading state appears initially
    const loadingText = page.locator('text=n8n 로딩 중');
    await expect(loadingText).toBeVisible({ timeout: 2000 });
  });

  test('should show iframe blocked message after timeout', async ({ page }) => {
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');

    // Click n8n advanced tab
    await page.click('button:has-text("n8n 고급")');

    // Wait for the 3 second timeout to detect iframe blocking
    await page.waitForTimeout(4000);

    // Check for the blocked message (n8n uses X-Frame-Options: sameorigin)
    const blockedMessage = page.locator('text=n8n 보안 정책으로 인해 iframe 임베딩이 차단됨');
    await expect(blockedMessage).toBeVisible();

    // Check for helpful explanation
    await expect(page.locator('text=보안상의 이유로 iframe 내에서 실행되지 않습니다')).toBeVisible();
  });

  test('should have open in new tab button when blocked', async ({ page }) => {
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');

    await page.click('button:has-text("n8n 고급")');

    // Wait for blocked state
    await page.waitForTimeout(4000);

    // Check for prominent "open in new tab" button
    const externalLink = page.locator('a:has-text("n8n 새 탭에서 열기")');
    await expect(externalLink).toBeVisible();
    await expect(externalLink).toHaveAttribute('href', 'http://localhost:5678');

    // Check for "return to list" button (use first() since there are two such buttons)
    await expect(page.getByRole('button', { name: '목록으로 돌아가기' }).first()).toBeVisible();
  });

  test('should show helpful tip when blocked', async ({ page }) => {
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');

    await page.click('button:has-text("n8n 고급")');

    // Wait for blocked state
    await page.waitForTimeout(4000);

    // Check for the tip about syncing changes
    await expect(page.locator('text=n8n 편집 후 목록 새로고침')).toBeVisible();
  });
});

test.describe('Visual Screenshot Tests', () => {
  test('capture workflow editor list view', async ({ page }) => {
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    await page.screenshot({
      path: 'temp-ing/workflow-editor-list.png',
      fullPage: false
    });
  });

  test('capture NCO flow editor', async ({ page }) => {
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');

    await page.click('button:has-text("NCO 에디터")');
    await page.waitForTimeout(2000); // Wait for React Flow

    await page.screenshot({
      path: 'temp-ing/workflow-editor-nco.png',
      fullPage: false
    });
  });

  test('capture n8n iframe view', async ({ page }) => {
    await page.goto('/workflow-editor');
    await page.waitForLoadState('networkidle');

    await page.click('button:has-text("n8n 고급")');
    await page.waitForTimeout(3000); // Wait for iframe

    await page.screenshot({
      path: 'temp-ing/workflow-editor-n8n-iframe.png',
      fullPage: false
    });
  });
});
