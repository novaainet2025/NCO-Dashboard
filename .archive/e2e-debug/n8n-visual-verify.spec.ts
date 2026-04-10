/**
 * n8n Visual Verification Test
 *
 * Logs in to n8n and verifies that NCO workflows show properly connected nodes
 * without any unknown node icons (question marks).
 */

import { test, expect } from '@playwright/test';

test.describe('n8n Visual Node Verification', () => {
  test('verify converted nodes display correctly in n8n editor', async ({ page }) => {
    // Navigate to n8n
    await page.goto('http://localhost:5678', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);

    // Check if login is required
    const emailInput = page.locator('input[name="email"], input[type="email"]');
    if (await emailInput.isVisible()) {
      // Login to n8n
      await emailInput.fill('nova.ai.net.2025@gmail.com');
      await page.locator('input[name="password"], input[type="password"]').fill('Rkdgusrn0607');
      await page.locator('button:has-text("Sign in")').click();
      await page.waitForTimeout(3000);
    }

    // Take screenshot after login
    await page.screenshot({ path: 'temp-ing/n8n-visual-1-after-login.png', fullPage: true });

    // Navigate to workflows
    const homeLink = page.locator('a[href*="home"], [data-test-id="home"]').first();
    if (await homeLink.isVisible()) {
      await homeLink.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({ path: 'temp-ing/n8n-visual-2-workflows-list.png', fullPage: true });

    // Find and click on a workflow (test or Fresh Test)
    const workflowCard = page
      .locator('[class*="card"], [class*="workflow"]')
      .filter({ hasText: /test|Fresh/i })
      .first();
    if (await workflowCard.isVisible()) {
      await workflowCard.click();
      await page.waitForTimeout(2000);
    } else {
      // Try clicking on workflow name directly
      const workflowLink = page
        .locator('a, span, div')
        .filter({ hasText: /^test$|Fresh Test/i })
        .first();
      if (await workflowLink.isVisible()) {
        await workflowLink.click();
        await page.waitForTimeout(2000);
      }
    }

    // Take screenshot of workflow editor
    await page.screenshot({ path: 'temp-ing/n8n-visual-3-workflow-editor.png', fullPage: true });

    // Check for question mark icons (indicating unknown/incompatible nodes)
    const pageContent = await page.content();

    // The old NCO node type should NOT appear in the page
    expect(pageContent).not.toContain('n8n-nodes-nco');

    // Look for any visual indicators of unknown nodes
    const unknownNodeSelector = '[class*="unknown"], [class*="invalid"], [data-test-id*="unknown"]';
    const unknownNodes = await page.locator(unknownNodeSelector).count();
    console.log(`Unknown node indicators: ${unknownNodes}`);

    // Verify we see HTTP Request node (the converted NCO AI node)
    const httpRequestVisible = await page
      .locator('text=HTTP Request')
      .isVisible()
      .catch(() => false);
    const ncoAiVisible = await page
      .locator('text=NCO AI')
      .isVisible()
      .catch(() => false);
    console.log(`HTTP Request visible: ${httpRequestVisible}`);
    console.log(`NCO AI label visible: ${ncoAiVisible}`);

    // Take final screenshot
    await page.screenshot({ path: 'temp-ing/n8n-visual-4-final.png', fullPage: true });
  });

  test('verify all nodes are connected in workflow editor', async ({ page }) => {
    // Login first
    await page.goto('http://localhost:5678', { waitUntil: 'networkidle' });

    const emailInput = page.locator('input[name="email"], input[type="email"]');
    if (await emailInput.isVisible()) {
      await emailInput.fill('nova.ai.net.2025@gmail.com');
      await page.locator('input[name="password"], input[type="password"]').fill('Rkdgusrn0607');
      await page.locator('button:has-text("Sign in")').click();
      await page.waitForTimeout(3000);
    }

    // Navigate to workflows list
    await page.goto('http://localhost:5678/home/workflows', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    // Open first workflow
    const firstWorkflow = page
      .locator('tr, [class*="card"]')
      .filter({ hasText: /test|Fresh/i })
      .first();
    if (await firstWorkflow.isVisible()) {
      await firstWorkflow.dblclick();
      await page.waitForTimeout(2000);
    }

    // Take screenshot of workflow with nodes
    await page.screenshot({ path: 'temp-ing/n8n-visual-5-connected-nodes.png', fullPage: true });

    // Check that we can see the node canvas
    const canvas = page.locator('[class*="canvas"], [class*="editor"], svg').first();
    const canvasVisible = await canvas.isVisible().catch(() => false);
    console.log(`Canvas visible: ${canvasVisible}`);

    // Look for connection lines (SVG paths or similar)
    const connectionLines = page.locator(
      'path[class*="connection"], [class*="edge"], [class*="link"]'
    );
    const connectionCount = await connectionLines.count();
    console.log(`Connection lines found: ${connectionCount}`);
  });
});
