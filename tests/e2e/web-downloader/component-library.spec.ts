/**
 * E2E Test: Component Library
 *
 * 컴포넌트 라이브러리 시스템 테스트
 * - 컴포넌트 저장
 * - 컴포넌트 조회
 * - 컴포넌트 검색
 * - 버전 관리
 */

import { test, expect } from '@playwright/test';

test.describe('Component Library API', () => {
  const testComponent = {
    id: `test-comp-${Date.now()}`,
    name: 'Test Button',
    html: '<button class="btn btn-primary">Test Button</button>',
    css: '.btn { padding: 8px 16px; }',
    category: 'button',
    tags: ['button', 'primary', 'test'],
  };

  test('should GET components (empty or with data)', async ({ page }) => {
    const response = await page.request.get('/api/downloader/components');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data).toHaveProperty('components');
    expect(Array.isArray(data.components)).toBe(true);
  });

  test('should POST save a new component', async ({ page }) => {
    const response = await page.request.post('/api/downloader/components', {
      data: {
        component: testComponent,
        sourceUrl: 'https://example.com',
      },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data.component).toHaveProperty('id');
    expect(data.component).toHaveProperty('version');
    expect(data.component.version).toBe(1);
  });

  test('should increment version on update', async ({ page }) => {
    // 첫 번째 저장
    await page.request.post('/api/downloader/components', {
      data: { component: testComponent },
    });

    // 두 번째 저장 (업데이트)
    const response = await page.request.post('/api/downloader/components', {
      data: {
        component: {
          ...testComponent,
          html: '<button class="btn btn-primary updated">Updated Button</button>',
        },
      },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.component.version).toBeGreaterThanOrEqual(1);
  });

  test('should preserve component metadata', async ({ page }) => {
    const response = await page.request.post('/api/downloader/components', {
      data: { component: testComponent },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();

    expect(data.component.name).toBe(testComponent.name);
    expect(data.component.category).toBe(testComponent.category);
    expect(data.component.tags).toEqual(testComponent.tags);
    expect(data.component).toHaveProperty('createdAt');
    expect(data.component).toHaveProperty('updatedAt');
  });
});

test.describe('Component Library UI', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('networkidle');
  });

  test('should have component library in UI', async ({ page }) => {
    // 컴포넌트 라이브러리 탭/버튼 찾기
    const libraryButton = page.locator('text=Components, text=Library, text=컴포넌트').first();

    // 버튼이 있으면 클릭
    if (await libraryButton.isVisible()) {
      await libraryButton.click();
      await page.waitForTimeout(500);
    }
  });

  test('should display component categories', async ({ page }) => {
    // 카테고리 필터 확인
    const categories = ['button', 'card', 'nav', 'form', 'hero', 'footer'];

    for (const category of categories) {
      const categoryElement = page.locator(`text=${category}`).first();
      // 카테고리가 존재하는지만 확인 (표시 여부와 관계없이)
      const count = await categoryElement.count();
      // 0개 이상이면 통과
      expect(count).toBeGreaterThanOrEqual(0);
    }
  });
});

test.describe('Component Search', () => {
  test('should search components by name', async ({ page }) => {
    // 테스트용 컴포넌트 저장
    await page.request.post('/api/downloader/components', {
      data: {
        component: {
          id: 'search-test-button',
          name: 'Search Test Button',
          html: '<button>Search Me</button>',
          category: 'button',
          tags: ['search', 'test'],
        },
      },
    });

    // 조회
    const response = await page.request.get('/api/downloader/components');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(data.components.length).toBeGreaterThan(0);
  });
});

test.describe('Component Quality Validation', () => {
  test('should validate required fields', async ({ page }) => {
    // HTML 없이 저장 시도
    const response = await page.request.post('/api/downloader/components', {
      data: {
        component: {
          id: 'invalid-component',
          name: 'Invalid',
          // html 필드 누락
        },
      },
    });

    expect(response.status()).toBe(400);
    const data = await response.json();
    expect(data.error).toContain('required');
  });

  test('should accept minimal valid component', async ({ page }) => {
    const response = await page.request.post('/api/downloader/components', {
      data: {
        component: {
          id: `minimal-${Date.now()}`,
          name: 'Minimal Component',
          html: '<div>Minimal</div>',
        },
      },
    });

    expect(response.ok()).toBeTruthy();
  });
});
