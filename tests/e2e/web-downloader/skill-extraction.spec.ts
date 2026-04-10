/**
 * E2E Test: Skill Extraction System
 *
 * 스킬 추출 시스템의 전체 기능 테스트
 * - 스타일 추출
 * - 애니메이션 추출
 * - 레이아웃 추출
 * - UI 패턴 추출
 */

import { test, expect } from '@playwright/test';

test.describe('Skill Extraction System', () => {
  test.beforeEach(async ({ page }) => {
    // 웹 다운로더 페이지로 이동
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('networkidle');
  });

  test('should load web downloader page', async ({ page }) => {
    // 페이지 타이틀 확인
    await expect(page.locator('h1, h2').first()).toBeVisible();
  });

  test('should have skill extraction API available', async ({ page }) => {
    // API 엔드포인트 테스트
    const response = await page.request.post('/api/downloader/tasks/test-task/extract-all-skills', {
      data: {
        file: 'index.html',
        options: {
          extractStyles: true,
          extractAnimations: true,
          extractLayouts: true,
          extractUIPatterns: true,
        },
      },
    });

    // 404 또는 성공 응답 확인 (태스크가 없을 수 있음)
    expect([200, 404]).toContain(response.status());
  });

  test('should have skills GET API available', async ({ page }) => {
    const response = await page.request.get('/api/downloader/skills');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(data).toHaveProperty('skills');
    expect(data.skills).toHaveProperty('styles');
    expect(data.skills).toHaveProperty('animations');
    expect(data.skills).toHaveProperty('layouts');
    expect(data.skills).toHaveProperty('uiPatterns');
  });

  test('should save skills via POST API', async ({ page }) => {
    const response = await page.request.post('/api/downloader/skills', {
      data: {
        skills: {
          styles: [
            {
              name: 'test-style',
              category: 'style',
              css: '.test { color: red; }',
            },
          ],
        },
      },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
  });
});

test.describe('Style Extractor', () => {
  test('should extract color palette from CSS', async ({ page }) => {
    // Mock HTML with styles
    const testHtml = `
      <style>
        .primary { color: #3b82f6; background: #1e40af; }
        .secondary { color: #6b7280; background: #f3f4f6; }
      </style>
      <div class="primary">Primary</div>
      <div class="secondary">Secondary</div>
    `;

    // 스타일 분석 API 테스트
    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: {
        css: '.primary { color: #3b82f6; } .secondary { color: #6b7280; }',
        html: testHtml,
      },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data).toHaveProperty('score');
    expect(data).toHaveProperty('analyzedRules');
  });
});

test.describe('Animation Extractor', () => {
  test('should detect CSS keyframes', async ({ page }) => {
    const css = `
      @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      .animated { animation: fadeIn 0.3s ease; }
    `;

    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: { css },
    });

    expect(response.ok()).toBeTruthy();
  });

  test('should detect transition properties', async ({ page }) => {
    const css = `
      .button {
        transition: all 0.3s ease;
      }
      .button:hover {
        transform: scale(1.05);
      }
    `;

    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: { css },
    });

    expect(response.ok()).toBeTruthy();
  });
});

test.describe('Layout Extractor', () => {
  test('should identify flexbox patterns', async ({ page }) => {
    const css = `
      .flex-container {
        display: flex;
        flex-direction: row;
        justify-content: space-between;
        align-items: center;
        gap: 16px;
      }
    `;

    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: { css },
    });

    expect(response.ok()).toBeTruthy();
  });

  test('should identify grid patterns', async ({ page }) => {
    const css = `
      .grid-container {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 24px;
      }
    `;

    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: { css },
    });

    expect(response.ok()).toBeTruthy();
  });
});

test.describe('UI Pattern Extractor', () => {
  test('should identify button patterns', async ({ page }) => {
    const html = `
      <button class="btn btn-primary">Click me</button>
      <button class="btn btn-secondary">Cancel</button>
    `;

    const response = await page.request.post('/api/downloader/ai/suggest-component', {
      data: { html },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data).toHaveProperty('suggestions');
  });

  test('should identify card patterns', async ({ page }) => {
    const html = `
      <div class="card">
        <img src="image.jpg" alt="Card image">
        <h3>Card Title</h3>
        <p>Card description text</p>
        <button>Learn More</button>
      </div>
    `;

    const response = await page.request.post('/api/downloader/ai/suggest-component', {
      data: { html },
    });

    expect(response.ok()).toBeTruthy();
  });

  test('should identify navigation patterns', async ({ page }) => {
    const html = `
      <nav class="navbar">
        <a href="/" class="logo">Logo</a>
        <ul class="nav-links">
          <li><a href="/about">About</a></li>
          <li><a href="/services">Services</a></li>
          <li><a href="/contact">Contact</a></li>
        </ul>
      </nav>
    `;

    const response = await page.request.post('/api/downloader/ai/suggest-component', {
      data: { html },
    });

    expect(response.ok()).toBeTruthy();
  });
});
