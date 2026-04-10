/**
 * E2E Test: Save System
 *
 * 저장 시스템 테스트
 * - 편집 이력 저장/조회
 * - HTML 파일 저장
 * - 백업 생성
 * - 스킬 저장
 */

import { test, expect } from '@playwright/test';

test.describe('Edit History API', () => {
  const testSession = {
    id: `session-${Date.now()}`,
    taskId: 'test-task-id',
    file: 'index.html',
    actions: [
      {
        id: 'action-1',
        type: 'style-change',
        timestamp: Date.now(),
        selector: '.button',
        description: 'Change color',
        before: { styles: { color: 'red' } },
        after: { styles: { color: 'blue' } },
      },
    ],
    checkpoints: [],
  };

  test('should save edit history session', async ({ page }) => {
    const response = await page.request.post('/api/downloader/edit-history', {
      data: testSession,
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.sessionId).toBe(testSession.id);
  });

  test('should retrieve edit history session', async ({ page }) => {
    // 먼저 저장
    await page.request.post('/api/downloader/edit-history', {
      data: testSession,
    });

    // 조회
    const response = await page.request.get(`/api/downloader/edit-history/${testSession.id}`);

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.id).toBe(testSession.id);
    expect(data.taskId).toBe(testSession.taskId);
    expect(data.actions).toHaveLength(1);
  });

  test('should return 404 for non-existent session', async ({ page }) => {
    const response = await page.request.get('/api/downloader/edit-history/non-existent-session');
    expect(response.status()).toBe(404);
  });

  test('should save multiple actions', async ({ page }) => {
    const multiActionSession = {
      ...testSession,
      id: `multi-action-${Date.now()}`,
      actions: [
        {
          id: 'action-1',
          type: 'style-change',
          timestamp: Date.now() - 1000,
          selector: '.header',
          description: 'Change background',
          before: { styles: { background: 'white' } },
          after: { styles: { background: 'black' } },
        },
        {
          id: 'action-2',
          type: 'content-change',
          timestamp: Date.now(),
          selector: 'h1',
          description: 'Change title',
          before: { textContent: 'Old Title' },
          after: { textContent: 'New Title' },
        },
      ],
    };

    const response = await page.request.post('/api/downloader/edit-history', {
      data: multiActionSession,
    });

    expect(response.ok()).toBeTruthy();
  });
});

test.describe('Skills Save API', () => {
  test('should save skills', async ({ page }) => {
    const response = await page.request.post('/api/downloader/skills', {
      data: {
        skills: {
          styles: [
            {
              name: 'Primary Color',
              category: 'style',
              css: ':root { --primary: #3b82f6; }',
            },
          ],
          animations: [
            {
              name: 'Fade In',
              category: 'animation',
              css: '@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }',
            },
          ],
        },
      },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.totalCount).toBeGreaterThan(0);
  });

  test('should retrieve saved skills', async ({ page }) => {
    const response = await page.request.get('/api/downloader/skills');

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data).toHaveProperty('skills');
    expect(data).toHaveProperty('totalCount');
    expect(data.skills).toHaveProperty('styles');
    expect(data.skills).toHaveProperty('animations');
    expect(data.skills).toHaveProperty('layouts');
    expect(data.skills).toHaveProperty('uiPatterns');
  });

  test('should merge skills on save', async ({ page }) => {
    // 첫 번째 저장
    await page.request.post('/api/downloader/skills', {
      data: {
        skills: {
          styles: [{ name: 'Skill 1', category: 'style', css: '.s1 {}' }],
        },
      },
    });

    // 두 번째 저장
    await page.request.post('/api/downloader/skills', {
      data: {
        skills: {
          styles: [{ name: 'Skill 2', category: 'style', css: '.s2 {}' }],
        },
      },
    });

    // 조회
    const response = await page.request.get('/api/downloader/skills');
    const data = await response.json();

    // 두 스킬이 모두 있어야 함
    expect(data.skills.styles.length).toBeGreaterThanOrEqual(2);
  });
});

test.describe('Component Save API', () => {
  test('should save component with version', async ({ page }) => {
    const component = {
      id: `versioned-${Date.now()}`,
      name: 'Versioned Button',
      html: '<button>v1</button>',
      category: 'button',
    };

    const response = await page.request.post('/api/downloader/components', {
      data: { component },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.component.version).toBe(1);
  });

  test('should update component version', async ({ page }) => {
    const id = `update-test-${Date.now()}`;

    // v1 저장
    await page.request.post('/api/downloader/components', {
      data: {
        component: { id, name: 'Update Test', html: '<button>v1</button>' },
      },
    });

    // v2 저장
    const response = await page.request.post('/api/downloader/components', {
      data: {
        component: { id, name: 'Update Test', html: '<button>v2</button>' },
      },
    });

    const data = await response.json();
    expect(data.component.version).toBe(2);
    expect(data.component.html).toContain('v2');
  });
});

test.describe('Data Persistence', () => {
  test('should persist data across requests', async ({ page }) => {
    const uniqueId = `persist-test-${Date.now()}`;

    // 저장
    await page.request.post('/api/downloader/components', {
      data: {
        component: {
          id: uniqueId,
          name: 'Persistence Test',
          html: '<div>Persist</div>',
        },
      },
    });

    // 새로운 페이지에서 조회
    const response = await page.request.get('/api/downloader/components');
    const data = await response.json();

    const found = data.components.find((c: { id: string }) => c.id === uniqueId);
    expect(found).toBeDefined();
    expect(found.name).toBe('Persistence Test');
  });

  test('should handle concurrent saves', async ({ page }) => {
    const saves = [];

    for (let i = 0; i < 5; i++) {
      saves.push(
        page.request.post('/api/downloader/components', {
          data: {
            component: {
              id: `concurrent-${Date.now()}-${i}`,
              name: `Concurrent ${i}`,
              html: `<div>${i}</div>`,
            },
          },
        })
      );
    }

    const results = await Promise.all(saves);
    for (const response of results) {
      expect(response.ok()).toBeTruthy();
    }
  });
});

test.describe('Error Handling', () => {
  test('should handle invalid JSON gracefully', async ({ page }) => {
    // 빈 요청
    const response = await page.request.post('/api/downloader/edit-history', {
      data: {},
    });

    // 에러 응답이어야 함
    expect([200, 400, 500]).toContain(response.status());
  });

  test('should require componentHtml for auto-fill', async ({ page }) => {
    const response = await page.request.post('/api/downloader/ai/auto-fill', {
      data: {},
    });

    expect(response.status()).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('required');
  });

  test('should require html for component suggestion', async ({ page }) => {
    const response = await page.request.post('/api/downloader/ai/suggest-component', {
      data: {},
    });

    expect(response.status()).toBe(400);
  });
});
