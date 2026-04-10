import { test, expect } from '@playwright/test';

test.describe('Skills Marketplace', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to Marketplace page (using query param)
    await page.goto('/?page=marketplace');
    await page.waitForLoadState('networkidle');
  });

  test('should display marketplace tabs', async ({ page }) => {
    // Wait for tabs to load - the page uses tab-based navigation
    await page.waitForSelector('button, [role="tab"]', { timeout: 10000 });

    // Should display some tabs/buttons for navigation
    const tabButtons = await page.locator('button').count();
    expect(tabButtons).toBeGreaterThan(0);
  });

  test('should search skills via realtime API', async ({ page }) => {
    // Make API request
    const response = await page.request.get('/api/skills/search/realtime?q=debug&sources=local');
    const data = await response.json();

    expect(data.success).toBe(true);
    expect(data.skills).toBeDefined();
    expect(Array.isArray(data.skills)).toBe(true);
  });

  test('should stream skills from SSE endpoint', async ({ page }) => {
    // Test SSE endpoint directly
    const events: string[] = [];

    // Create EventSource connection
    const response = await page.evaluate(async () => {
      return new Promise((resolve) => {
        const events: string[] = [];
        const es = new EventSource('/api/skills/marketplace/stream?q=test&sources=claudemarketplaces,claudecode');

        es.addEventListener('start', (e) => events.push(`start:${(e as MessageEvent).data}`));
        es.addEventListener('fetched', (e) => events.push(`fetched:${(e as MessageEvent).data}`));
        es.addEventListener('skill', (e) => events.push(`skill`));
        es.addEventListener('done', (e) => {
          events.push(`done:${(e as MessageEvent).data}`);
          es.close();
          resolve(events);
        });

        es.onerror = () => {
          es.close();
          resolve(events);
        };

        // Timeout after 15 seconds
        setTimeout(() => {
          es.close();
          resolve(events);
        }, 15000);
      });
    });

    expect(Array.isArray(response)).toBe(true);
    expect((response as string[]).length).toBeGreaterThan(0);
  });

  test('should get download stats', async ({ page }) => {
    const response = await page.request.get('/api/skills/download-stats');
    const data = await response.json();

    expect(data.success).toBe(true);
    expect(data.unique_skills).toBeGreaterThan(0);
    expect(data.top_10).toBeDefined();
  });

  test('should install skill via API', async ({ page }) => {
    const response = await page.request.post('/api/skills/marketplace/download', {
      data: {
        name: 'test-skill',
        source: 'github',
        repository: 'https://github.com/test/test-skill'
      }
    });

    const data = await response.json();
    expect(data.success).toBe(true);
  });

  test('should get skill content', async ({ page }) => {
    // First get list of skills
    const listResponse = await page.request.get('/api/skills/search/realtime?q=&sources=local');
    const listData = await listResponse.json();

    if (listData.skills && listData.skills.length > 0) {
      const skillName = listData.skills[0].name;

      const response = await page.request.get(`/api/skills/${skillName}/content`);
      const data = await response.json();

      expect(data.success).toBe(true);
      expect(data.content).toBeDefined();
      expect(typeof data.content).toBe('string');
    }
  });

  test('should sync skills from filesystem', async ({ page }) => {
    const response = await page.request.post('/api/skills/marketplace/sync-github');
    const data = await response.json();

    expect(data.success).toBe(true);
    expect(data.total).toBeGreaterThan(0);
  });
});
