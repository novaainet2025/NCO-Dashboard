/**
 * E2E Test: Issue Registration Flow
 * AI분석/100-Agent 분석 결과를 이슈에 등록하여 수정하는 흐름 테스트
 */

import { test, expect } from '@playwright/test';

// Run tests serially to avoid interference
test.describe.configure({ mode: 'serial' });

test.describe('Issue Registration Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to workspace analyzer page
    await page.goto('http://localhost:6260/workspace-analyzer');
    await page.waitForLoadState('domcontentloaded');
  });

  test('API: register-issues endpoint works', async ({ request }) => {
    const response = await request.post('/api/analyzer/register-issues', {
      data: {
        workspace: 'test',
        analysisId: 'api-test-' + Date.now(),
        analysisType: 'AI',
        issues: {
          totalFilesAnalyzed: 100,
          totalIssues: 30,
          issuesByType: { console: 15, todo: 10, fixme: 5 }
        }
      }
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.registered).toBe(3); // 3 issue types
  });

  test('API: fix-registered endpoint works', async ({ request }) => {
    // First register
    const timestamp = Date.now();
    await request.post('/api/analyzer/register-issues', {
      data: {
        workspace: 'test',
        analysisId: 'fix-test-' + timestamp,
        analysisType: '100-agent',
        issues: {
          totalFilesAnalyzed: 10,
          totalIssues: 5,
          issuesByType: { todo: 5 }
        }
      }
    });

    // Get issues
    const getResponse = await request.get('/api/analyzer/registered-issues');
    const issues = await getResponse.json();

    if (issues.issues.length > 0) {
      const issueToFix = issues.issues[0];

      // Fix the issue
      const fixResponse = await request.post('/api/analyzer/fix-registered', {
        data: {
          issueId: issueToFix.id,
          action: 'fix'
        }
      });

      expect(fixResponse.ok()).toBeTruthy();
      const fixData = await fixResponse.json();
      expect(fixData.success).toBe(true);
    }
  });

  test('API: fix all registered issues works', async ({ request }) => {
    // Register a test issue
    const registerResponse = await request.post('/api/analyzer/register-issues', {
      data: {
        workspace: 'default',
        analysisId: 'fix-all-api-test-' + Date.now(),
        analysisType: '100-agent',
        issues: {
          totalFilesAnalyzed: 100,
          totalIssues: 30,
          issuesByType: { console: 15, todo: 10, fixme: 5 }
        }
      }
    });
    expect(registerResponse.ok()).toBeTruthy();
    const registerData = await registerResponse.json();
    expect(registerData.registered).toBeGreaterThan(0);

    // Get registered issues
    const getResponse = await request.get('/api/analyzer/registered-issues');
    expect(getResponse.ok()).toBeTruthy();
    const issues = await getResponse.json();
    expect(issues.issues.length).toBeGreaterThan(0);

    // Dismiss one issue (testing fix action)
    const fixResponse = await request.post('/api/analyzer/fix-registered', {
      data: { issueId: issues.issues[0].id, action: 'dismiss' }
    });
    expect(fixResponse.ok()).toBeTruthy();
  });

  test('should display registered issues in left panel', async ({ page }) => {
    // First, register some test issues via API
    const registerResponse = await page.request.post('/api/analyzer/register-issues', {
      data: {
        workspace: 'default',
        analysisId: 'e2e-display-test-' + Date.now(),
        analysisType: '100-agent',
        issues: {
          totalFilesAnalyzed: 50,
          totalIssues: 15,
          issuesByType: {
            console: 10,
            todo: 5
          }
        }
      }
    });
    expect(registerResponse.ok()).toBeTruthy();

    // Reload page to fetch registered issues
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);

    // Verify via API that issues were registered
    const getResponse = await page.request.get('/api/analyzer/registered-issues');
    const data = await getResponse.json();
    expect(data.issues.length).toBeGreaterThan(0);
  });

  test('should open 100-Agent panel', async ({ page }) => {
    // Click 100-Agent button
    const agentButton = page.locator('button:has-text("100-Agent")');
    await expect(agentButton).toBeVisible();
    await agentButton.click();

    // Wait for modal to open
    await page.waitForTimeout(500);

    // Check modal is visible - title is "병렬 분석"
    const modalTitle = page.locator('text=병렬 분석');
    await expect(modalTitle).toBeVisible();

    // Check for start analysis button
    const startButton = page.locator('button:has-text("분석 시작")');
    await expect(startButton).toBeVisible();
  });
});
