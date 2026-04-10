/**
 * Figma Integration E2E Tests
 *
 * NCO Designer Vibe Tool - Figma MCP 통합 테스트
 */

import { test, expect } from '@playwright/test';

test.describe('Figma MCP Integration', () => {
  test.beforeEach(async ({ page }) => {
    // Wait for dev server
    await page.goto('http://localhost:6260');
    await page.waitForLoadState('networkidle');
  });

  test('API: /api/figma/status returns connection status', async ({ request }) => {
    const response = await request.get('http://localhost:6260/api/figma/status');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(data).toHaveProperty('connected');
    expect(data).toHaveProperty('hasToken');
    expect(data).toHaveProperty('apiBase');
  });

  test('API: /api/figma/auth/token sets access token', async ({ request }) => {
    // Set a test token (won't be valid for real API calls)
    const response = await request.post('http://localhost:6260/api/figma/auth/token', {
      data: { accessToken: 'test_token_123' },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
  });

  test('API: /api/figma/auth/token requires accessToken', async ({ request }) => {
    const response = await request.post('http://localhost:6260/api/figma/auth/token', {
      data: {},
    });

    expect(response.status()).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('accessToken');
  });

  test('API: /api/figma/extract-tokens requires fileKey', async ({ request }) => {
    const response = await request.post('http://localhost:6260/api/figma/extract-tokens', {
      data: {},
    });

    expect(response.status()).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('fileKey');
  });

  test('API: /api/figma/generate-code requires fileKey and nodeId', async ({ request }) => {
    const response = await request.post('http://localhost:6260/api/figma/generate-code', {
      data: { fileKey: 'test' },
    });

    expect(response.status()).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('nodeId');
  });

  test('API: /api/figma/import requires fileKey', async ({ request }) => {
    const response = await request.post('http://localhost:6260/api/figma/import', {
      data: {},
    });

    expect(response.status()).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('fileKey');
  });

  test('API: /api/figma/ai-analyze requires fileKey', async ({ request }) => {
    const response = await request.post('http://localhost:6260/api/figma/ai-analyze', {
      data: {},
    });

    expect(response.status()).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('fileKey');
  });

  test('API: Unknown endpoint returns 404', async ({ request }) => {
    const response = await request.get('http://localhost:6260/api/figma/unknown-endpoint');
    expect(response.status()).toBe(404);
  });
});

test.describe('Figma Integration UI Component', () => {
  test.skip('FigmaIntegration component renders correctly', async ({ page }) => {
    // This test would require the component to be mounted on a page
    // Skip for now as it requires a dedicated test route
    await page.goto('http://localhost:6260');

    // Verify the dashboard loads
    await expect(page.locator('body')).toBeVisible();
  });
});
