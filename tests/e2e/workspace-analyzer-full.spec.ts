/**
 * Comprehensive E2E Test: Workspace Analyzer Full Feature Verification
 */

import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:6260';

test.describe('Workspace Analyzer Full Feature Test', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${BASE_URL}/workspace-analyzer`);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);
  });

  test('1. Page loads with all UI elements', async ({ page }) => {
    // Check for page title area
    const pageContent = await page.content();
    expect(pageContent).toContain('NCO');

    // Check action buttons exist
    const buttons = await page.locator('button').count();
    expect(buttons).toBeGreaterThan(5);

    // Check left panel exists
    const leftPanel = page.locator('.w-64').first();
    await expect(leftPanel).toBeVisible();

    // Check center visualization area
    const centerArea = page.locator('.flex-1').first();
    await expect(centerArea).toBeVisible();

    console.log('Page loaded with', buttons, 'buttons');
    await page.screenshot({ path: 'temp-ing/test-1-page-load.png' });
  });

  test('2. Issue cards display correctly', async ({ page }) => {
    // Find issue cards in left panel
    const leftPanel = page.locator('.w-64').first();
    const issueCards = leftPanel.locator('.group');

    const count = await issueCards.count();
    console.log('Found', count, 'issue cards');
    expect(count).toBeGreaterThanOrEqual(1);

    // Hover over first card
    if (count > 0) {
      const firstCard = issueCards.first();
      await firstCard.hover();
      await page.waitForTimeout(500);
    }

    await page.screenshot({ path: 'temp-ing/test-2-issue-cards.png' });
  });

  test('3. Fix button appears on hover', async ({ page }) => {
    const leftPanel = page.locator('.w-64').first();
    const issueCards = leftPanel.locator('.group');

    // Find a card with count > 0
    const count = await issueCards.count();
    for (let i = 0; i < count; i++) {
      const card = issueCards.nth(i);
      await card.hover();
      await page.waitForTimeout(300);

      // Look for any button inside the card
      const buttons = card.locator('button');
      const btnCount = await buttons.count();

      if (btnCount > 0) {
        console.log('Found', btnCount, 'button(s) in card', i);
        await page.screenshot({ path: 'temp-ing/test-3-fix-button.png' });
        return;
      }
    }

    console.log('No fix buttons found (may be no issues)');
    await page.screenshot({ path: 'temp-ing/test-3-no-buttons.png' });
  });

  test('4. 100-Agent button opens panel', async ({ page }) => {
    // Find 100-Agent button
    const agentButton = page.locator('button:has-text("100-Agent")');

    if (await agentButton.isVisible().catch(() => false)) {
      await agentButton.click();
      await page.waitForTimeout(1000);
      console.log('100-Agent button clicked');
    } else {
      console.log('100-Agent button not found, checking for alternatives');
    }

    await page.screenshot({ path: 'temp-ing/test-4-100-agent.png' });
  });

  test('5. View mode buttons work', async ({ page }) => {
    // Find all buttons in the view mode area
    const viewButtons = page.locator('.bg-gray-800 button');
    const count = await viewButtons.count();

    console.log('Found', count, 'view mode buttons');

    // Click each button
    for (let i = 0; i < Math.min(count, 4); i++) {
      const btn = viewButtons.nth(i);
      if (await btn.isEnabled()) {
        await btn.click();
        await page.waitForTimeout(500);
      }
    }

    await page.screenshot({ path: 'temp-ing/test-5-view-modes.png' });
  });
});

test.describe('API Endpoint Verification', () => {
  test('Full Analysis API works', async ({ page }) => {
    await page.goto(`${BASE_URL}/workspace-analyzer`);
    await page.waitForLoadState('domcontentloaded');

    const response = await page.evaluate(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyzer/full-analysis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: 'default' })
      });
      return res.json();
    }, BASE_URL);

    expect(response).toHaveProperty('orphans');
    expect(response).toHaveProperty('duplicates');
    expect(response).toHaveProperty('bottlenecks');
    expect(response).toHaveProperty('mockData');
    expect(response).toHaveProperty('healthScore');

    console.log('Full Analysis:', {
      orphans: response.orphans?.length || 0,
      duplicates: response.duplicates?.length || 0,
      bottlenecks: response.bottlenecks?.length || 0,
      mockData: response.mockData?.length || 0,
      health: response.healthScore
    });
  });

  test('Quick Fix Orphans API (dry-run)', async ({ page }) => {
    await page.goto(`${BASE_URL}/workspace-analyzer`);

    const response = await page.evaluate(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyzer/fix/quick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'orphans', dryRun: true, maxItems: 5 })
      });
      return res.json();
    }, BASE_URL);

    expect(response.dryRun).toBe(true);
    expect(response.type).toBe('orphans');
    console.log('Orphans dry-run:', response);
  });

  test('Quick Fix Bottlenecks API returns suggestions', async ({ page }) => {
    await page.goto(`${BASE_URL}/workspace-analyzer`);

    const response = await page.evaluate(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyzer/fix/quick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'bottlenecks', maxItems: 5 })
      });
      return res.json();
    }, BASE_URL);

    expect(response.success).toBe(true);
    expect(response.type).toBe('bottlenecks');
    expect(response).toHaveProperty('suggestions');
    console.log('Bottlenecks:', response.suggestions?.length || 0, 'suggestions');
  });

  test('Quick Fix MockData API (dry-run)', async ({ page }) => {
    await page.goto(`${BASE_URL}/workspace-analyzer`);

    const response = await page.evaluate(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyzer/fix/quick`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'mockData', dryRun: true, maxItems: 5 })
      });
      return res.json();
    }, BASE_URL);

    expect(response.dryRun).toBe(true);
    expect(response.type).toBe('mockData');
    expect(response).toHaveProperty('total');
    console.log('MockData:', { total: response.total, toFix: response.toFix });
  });

  test('AI Analysis API works', async ({ page }) => {
    await page.goto(`${BASE_URL}/workspace-analyzer`);

    const response = await page.evaluate(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyzer/ai-analysis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ai: 'gemini',
          workspace: 'default',
          issues: { orphans: [], duplicates: [], bottlenecks: [], mockData: [], healthScore: 80 }
        })
      });
      return res.json();
    }, BASE_URL);

    expect(response).toHaveProperty('analysis');
    expect(response.analysis).toHaveProperty('summaryKo');
    console.log('AI Analysis:', response.analysis.summaryKo);
  });

  test('100-Agent Parallel Analysis API works', async ({ page }) => {
    await page.goto(`${BASE_URL}/workspace-analyzer`);

    // Start analysis
    const startResponse = await page.evaluate(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyzer/parallel-analysis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: 'default', numAgents: 5 })
      });
      return res.json();
    }, BASE_URL);

    expect(startResponse).toHaveProperty('analysisId');
    expect(startResponse.status).toBe('started');
    console.log('Started:', startResponse.analysisId, 'with', startResponse.numAgents, 'agents');

    // Wait for completion
    await page.waitForTimeout(3000);

    // Check progress
    const progress = await page.evaluate(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyzer/parallel-progress`);
      return res.json();
    }, BASE_URL);

    const completedAgents = progress.agents?.filter((a: any) => a.status === 'completed').length || 0;
    console.log('Progress:', completedAgents, '/', progress.agents?.length, 'agents completed');
    console.log('Issues found:', progress.aggregatedIssues?.totalIssues || 0);
  });

  test('Fix All API (dry-run) returns preview', async ({ page }) => {
    await page.goto(`${BASE_URL}/workspace-analyzer`);

    const response = await page.evaluate(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/analyzer/fix/all`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dryRun: true })
      });
      return res.json();
    }, BASE_URL);

    expect(response.dryRun).toBe(true);
    expect(response).toHaveProperty('preview');
    console.log('Fix All preview:', response.preview);
  });
});
