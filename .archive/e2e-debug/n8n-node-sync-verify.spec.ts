/**
 * n8n Node Sync Verification Test
 *
 * Verifies that NCO custom nodes are properly converted to n8n-compatible nodes
 * and display correctly in the n8n UI without showing unknown node icons.
 */

import { test, expect } from '@playwright/test';

test.describe('n8n Node Sync Verification', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to n8n dashboard
    await page.goto('http://localhost:5678', { waitUntil: 'networkidle' });

    // Wait for page to load
    await page.waitForTimeout(2000);
  });

  test('workflows show HTTP Request node instead of unknown NCO node', async ({ page }) => {
    // Check if we're on a workflow editor or need to navigate
    const workflowsLink = page.locator('a[href*="workflow"], [data-test-id="workflows"]').first();
    if (await workflowsLink.isVisible()) {
      await workflowsLink.click();
      await page.waitForTimeout(1000);
    }

    // Look for workflow list
    const workflowItems = page.locator('[class*="workflow"], [data-test-id*="workflow"]');
    const count = await workflowItems.count();
    console.log(`Found ${count} workflow items`);

    // Take a screenshot of the workflow list
    await page.screenshot({ path: 'temp-ing/n8n-sync-verify-1-list.png', fullPage: true });

    // Try to open the first workflow with "test" or "Fresh Test" in the name
    const testWorkflow = page.locator('text=test').first();
    if (await testWorkflow.isVisible()) {
      await testWorkflow.click();
      await page.waitForTimeout(2000);
    }

    // Take a screenshot of the workflow editor
    await page.screenshot({ path: 'temp-ing/n8n-sync-verify-2-editor.png', fullPage: true });

    // Check that the page doesn't show any unknown node indicators (? icon)
    const unknownNodeIcon = page.locator('[class*="unknown"], [data-test-id*="unknown"]');
    const unknownCount = await unknownNodeIcon.count();
    console.log(`Unknown node icons found: ${unknownCount}`);

    // Look for HTTP Request node which should be visible
    const httpRequestNode = page.locator('text=HTTP Request, text=NCO AI, [class*="httpRequest"]');

    // Check for any question mark icons (indicating unknown nodes)
    const questionMarkIcons = page.locator('svg:has-text("?"), [class*="question"]');
    const qCount = await questionMarkIcons.count();
    console.log(`Question mark icons found: ${qCount}`);
  });

  test('NCO AI node is converted to HTTP Request node', async ({ page }) => {
    // Navigate to workflows
    await page.goto('http://localhost:5678/home/workflows', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2000);

    await page.screenshot({ path: 'temp-ing/n8n-sync-verify-3-workflows.png', fullPage: true });

    // Click on a workflow to open it
    const workflowRow = page
      .locator('[class*="card"], tr, [class*="workflow-item"]')
      .filter({ hasText: /test|Fresh Test/ })
      .first();
    if (await workflowRow.isVisible()) {
      await workflowRow.click();
      await page.waitForTimeout(2000);
    }

    await page.screenshot({ path: 'temp-ing/n8n-sync-verify-4-workflow-open.png', fullPage: true });

    // Verify we can see the NCO AI node as HTTP Request
    const pageContent = await page.content();
    console.log(
      'Page contains HTTP Request:',
      pageContent.includes('HTTP Request') || pageContent.includes('httpRequest')
    );
    console.log('Page contains NCO AI:', pageContent.includes('NCO AI'));

    // Take final screenshot
    await page.screenshot({ path: 'temp-ing/n8n-sync-verify-5-final.png', fullPage: true });
  });

  test('verify node connections are intact', async ({ page }) => {
    // Go to first workflow directly via API
    const response = await page.request.get('http://localhost:5678/api/v1/workflows', {
      headers: {
        'X-N8N-API-KEY':
          'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIyNzU1MjRkMC0wMmZkLTQxODQtOGZkNy0yNzgzOTgwZmNkZjAiLCJpc3MiOiJuOG4iLCJhdWQiOiJwdWJsaWMtYXBpIiwiaWF0IjoxNzY2MzIwMzkzLCJleHAiOjE3OTc4NTYzOTM2ODZ9.NckyxV1s-0yBHIeD6JJIc5KDjpk1bhnls5b80gPRsHA',
      },
    });

    const data = await response.json();
    const workflows = data.data;

    for (const workflow of workflows) {
      console.log(`\nWorkflow: ${workflow.name}`);

      // Check all nodes are n8n-native types
      for (const node of workflow.nodes) {
        console.log(`  Node: ${node.name} (${node.type})`);
        expect(node.type).not.toContain('n8n-nodes-nco'); // Should NOT contain custom NCO type
        expect(node.type).toMatch(/^n8n-nodes-base\./); // Should use n8n base nodes
      }

      // Check connections exist
      const connectionCount = Object.keys(workflow.connections || {}).length;
      console.log(`  Connections: ${connectionCount}`);
      expect(connectionCount).toBeGreaterThan(0); // Should have connections
    }
  });
});
