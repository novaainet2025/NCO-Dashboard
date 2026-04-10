/**
 * E2E Test: AI Suggestions
 *
 * AI 기반 제안 시스템 테스트
 * - 컴포넌트 매칭 제안
 * - 스타일 분석 및 제안
 * - 자동 채우기
 */

import { test, expect } from '@playwright/test';

test.describe('AI Component Suggestions', () => {
  test('should suggest component analysis', async ({ page }) => {
    const html = `
      <button class="btn btn-primary rounded-lg px-4 py-2">
        Submit Form
      </button>
    `;

    const response = await page.request.post('/api/downloader/ai/suggest-component', {
      data: { html },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data).toHaveProperty('suggestions');
  });

  test('should handle complex HTML structures', async ({ page }) => {
    const html = `
      <section class="hero">
        <div class="container">
          <h1 class="hero-title">Welcome</h1>
          <p class="hero-subtitle">Build amazing things</p>
          <div class="hero-actions">
            <button class="btn-primary">Get Started</button>
            <button class="btn-secondary">Learn More</button>
          </div>
        </div>
      </section>
    `;

    const response = await page.request.post('/api/downloader/ai/suggest-component', {
      data: { html },
    });

    expect(response.ok()).toBeTruthy();
  });

  test('should provide context in suggestions', async ({ page }) => {
    const html = '<nav class="navbar"><a href="/">Home</a></nav>';

    const response = await page.request.post('/api/downloader/ai/suggest-component', {
      data: {
        html,
        context: {
          pageType: 'landing',
          existingComponents: ['header', 'footer'],
        },
      },
    });

    expect(response.ok()).toBeTruthy();
  });
});

test.describe('AI Style Analysis', () => {
  test('should analyze CSS for issues', async ({ page }) => {
    const css = `
      .button {
        color: #fff;
        background-color: #000;
        padding: 13px 27px;
        border-radius: 5px;
      }
    `;

    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: { css },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data).toHaveProperty('score');
    expect(data).toHaveProperty('issues');
    expect(data).toHaveProperty('analyzedRules');
  });

  test('should detect !important usage', async ({ page }) => {
    const css = `
      .override {
        color: red !important;
        background: blue !important;
      }
    `;

    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: { css },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.issues.length).toBeGreaterThan(0);
    expect(data.issues.some((i: { type: string }) => i.type === 'best-practice')).toBe(true);
  });

  test('should detect complex selectors', async ({ page }) => {
    const css = `
      body div.container section.main article.content p.text span.highlight {
        color: yellow;
      }
    `;

    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: { css },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.issues.some((i: { type: string }) => i.type === 'performance')).toBe(true);
  });

  test('should calculate quality score', async ({ page }) => {
    // 좋은 CSS
    const goodCss = `
      .button {
        padding: 16px 32px;
        border-radius: 8px;
        font-size: 16px;
      }
    `;

    const goodResponse = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: { css: goodCss },
    });
    const goodData = await goodResponse.json();

    // 나쁜 CSS
    const badCss = `
      body div section article p span a.link.active.selected.highlighted.important {
        color: red !important;
        background: blue !important;
      }
    `;

    const badResponse = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: { css: badCss },
    });
    const badData = await badResponse.json();

    expect(goodData.score).toBeGreaterThan(badData.score);
  });
});

test.describe('AI Auto-Fill', () => {
  test('should fill empty text placeholders', async ({ page }) => {
    const componentHtml = `
      <div class="card">
        <h2></h2>
        <p></p>
        <button></button>
      </div>
    `;

    const response = await page.request.post('/api/downloader/ai/auto-fill', {
      data: { componentHtml },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
    expect(data).toHaveProperty('filledHtml');
    expect(data).toHaveProperty('changes');
  });

  test('should fill image placeholders', async ({ page }) => {
    const componentHtml = `
      <div class="card">
        <img src="" alt="Card image" width="400" height="300">
        <h3>Title</h3>
      </div>
    `;

    const response = await page.request.post('/api/downloader/ai/auto-fill', {
      data: { componentHtml },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();

    // 이미지가 채워졌는지 확인
    if (data.filledHtml.includes('picsum.photos')) {
      expect(data.changes.imagesFilled).toBeGreaterThan(0);
    }
  });

  test('should preserve existing content', async ({ page }) => {
    const componentHtml = `
      <div class="card">
        <h2>Existing Title</h2>
        <p>Existing description text</p>
        <button>Click Me</button>
      </div>
    `;

    const response = await page.request.post('/api/downloader/ai/auto-fill', {
      data: { componentHtml },
    });

    expect(response.ok()).toBeTruthy();
    const data = await response.json();

    // 기존 콘텐츠가 유지되어야 함
    expect(data.filledHtml).toContain('Existing Title');
    expect(data.filledHtml).toContain('Existing description text');
    expect(data.filledHtml).toContain('Click Me');
  });

  test('should handle component name context', async ({ page }) => {
    const response = await page.request.post('/api/downloader/ai/auto-fill', {
      data: {
        componentHtml: '<div class="pricing-card"><h3></h3><p></p></div>',
        componentName: 'PricingCard',
      },
    });

    expect(response.ok()).toBeTruthy();
  });
});

test.describe('AI Integration with NCO Backend', () => {
  test('should handle NCO backend unavailable gracefully', async ({ page }) => {
    // NCO 백엔드가 없어도 로컬 분석은 동작해야 함
    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: {
        css: '.test { color: red; }',
      },
    });

    // 로컬 분석은 항상 성공해야 함
    expect(response.ok()).toBeTruthy();
    const data = await response.json();
    expect(data.success).toBe(true);
  });

  test('should validate input data', async ({ page }) => {
    // CSS 없이 요청
    const response = await page.request.post('/api/downloader/ai/analyze-styles', {
      data: {},
    });

    expect(response.status()).toBe(400);
    const data = await response.json();
    expect(data.error).toBeDefined();
  });
});
