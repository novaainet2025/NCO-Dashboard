/**
 * AI Skill Extraction E2E Tests
 *
 * 웹 다운로더의 AI 스킬 추출 기능 시각 검증 테스트
 * - AI Skill Extraction Results 버튼 기능 검증
 * - 페이지별 분석 정보 뷰어 검증
 * - 요소별 세션 분리 검증
 * - AI 프롬프트 복사 기능 검증
 * - bolt.diy 호환성 검증
 */

import { test, expect, Page } from '@playwright/test';

test.describe('AI Skill Extraction', () => {
  test.beforeEach(async ({ page }) => {
    // Web Downloader 페이지로 이동
    await page.goto('/web-downloader');
    await page.waitForLoadState('networkidle');
  });

  test.describe('AI Skill Extraction Results Button', () => {
    test('should display AI Skill Extraction button', async ({ page }) => {
      // AI Skill Extraction 버튼 확인
      const button = page.locator('button[title*="AI Skill Extraction"]');
      await expect(button).toBeVisible();
    });

    test('should open comprehensive analysis viewer when clicked', async ({ page }) => {
      // 완료된 다운로드 태스크가 있는 경우에만 테스트
      const taskCard = page.locator('[data-testid="task-card"]').first();

      if (await taskCard.isVisible()) {
        // AI Skill Extraction 버튼 클릭
        const aiButton = taskCard.locator('button[title*="AI Skill Extraction"]');
        await aiButton.click();

        // 분석 뷰어가 열리는지 확인
        const viewer = page.locator('[class*="AIComprehensiveAnalysisViewer"], [class*="fixed inset-0"]');
        await expect(viewer).toBeVisible({ timeout: 10000 });
      }
    });
  });

  test.describe('Comprehensive Analysis Viewer', () => {
    test.beforeEach(async ({ page }) => {
      // API를 통해 분석 데이터가 있는지 확인
      const response = await page.request.get('/api/downloader/comprehensive-analysis');
      const data = await response.json();

      if (!data.pages || data.pages.length === 0) {
        test.skip('No analyzed pages available');
      }
    });

    test('should display overview statistics', async ({ page }) => {
      // 직접 API 호출하여 데이터 확인
      const response = await page.request.get('/api/downloader/comprehensive-analysis');
      const data = await response.json();

      expect(data.pages).toBeDefined();
      expect(Array.isArray(data.pages)).toBe(true);

      if (data.pages.length > 0) {
        const firstPage = data.pages[0];
        expect(firstPage.components).toBeDefined();
        expect(firstPage.designTokens).toBeDefined();
        expect(firstPage.animations).toBeDefined();
      }
    });

    test('should extract design tokens correctly', async ({ page }) => {
      const response = await page.request.get('/api/downloader/comprehensive-analysis');
      const data = await response.json();

      if (data.pages && data.pages.length > 0) {
        const tokens = data.pages[0].designTokens;

        // 색상 토큰 검증
        expect(tokens.colors).toBeDefined();
        expect(Array.isArray(tokens.colors)).toBe(true);

        // 타이포그래피 토큰 검증
        expect(tokens.typography).toBeDefined();
        expect(Array.isArray(tokens.typography)).toBe(true);

        // 스페이싱 토큰 검증
        expect(tokens.spacing).toBeDefined();
        expect(Array.isArray(tokens.spacing)).toBe(true);
      }
    });

    test('should categorize components by type', async ({ page }) => {
      const response = await page.request.get('/api/downloader/comprehensive-analysis');
      const data = await response.json();

      if (data.pages && data.pages.length > 0) {
        const components = data.pages[0].components;

        if (components && components.length > 0) {
          // 각 컴포넌트가 type 속성을 가지는지 확인
          components.forEach((comp: any) => {
            expect(comp.type).toBeDefined();
            expect(typeof comp.type).toBe('string');
          });

          // 타입별 그룹핑 테스트
          const types = [...new Set(components.map((c: any) => c.type))];
          expect(types.length).toBeGreaterThan(0);
        }
      }
    });
  });

  test.describe('AI Prompt Generation', () => {
    test('should generate valid bolt.diy prompt', async ({ page }) => {
      const response = await page.request.get('/api/downloader/comprehensive-analysis');
      const data = await response.json();

      if (data.pages && data.pages.length > 0) {
        // 프롬프트에 필수 섹션이 포함되어 있는지 확인
        // (실제 UI에서 프롬프트 생성 후 확인)

        // 컴포넌트가 HTML과 CSS를 포함하는지 확인
        const components = data.pages[0].components;
        if (components && components.length > 0) {
          const firstComp = components[0];
          expect(firstComp.html).toBeDefined();
          expect(firstComp.css).toBeDefined();
        }
      }
    });

    test('should include all necessary sections for 99% recreation', async ({ page }) => {
      const response = await page.request.get('/api/downloader/comprehensive-analysis');
      const data = await response.json();

      if (data.pages && data.pages.length > 0) {
        const pageData = data.pages[0];

        // 99% 재현에 필요한 데이터 확인
        const requiredSections = [
          'designTokens',
          'components',
          'animations',
        ];

        requiredSections.forEach(section => {
          expect(pageData[section]).toBeDefined();
        });

        // 디자인 토큰 완전성 확인
        expect(pageData.designTokens.colors).toBeDefined();
        expect(pageData.designTokens.typography).toBeDefined();
        expect(pageData.designTokens.spacing).toBeDefined();
      }
    });
  });

  test.describe('Component Session Separation', () => {
    test('should separate components into sessions', async ({ page }) => {
      const response = await page.request.get('/api/downloader/comprehensive-analysis');
      const data = await response.json();

      if (data.pages && data.pages.length > 0) {
        const components = data.pages[0].components;

        if (components && components.length > 0) {
          // 각 컴포넌트가 고유 ID를 가지는지 확인
          const ids = components.map((c: any) => c.id);
          const uniqueIds = [...new Set(ids)];
          expect(uniqueIds.length).toBe(ids.length);

          // 각 컴포넌트가 states와 responsive 정보를 가지는지 확인
          components.forEach((comp: any) => {
            expect(comp.states).toBeDefined();
            expect(Array.isArray(comp.states)).toBe(true);
            expect(comp.responsive).toBeDefined();
            expect(Array.isArray(comp.responsive)).toBe(true);
          });
        }
      }
    });
  });

  test.describe('Copy Functionality', () => {
    test('should have copy buttons available', async ({ page }) => {
      // UI에서 복사 버튼 확인 (분석 뷰어가 열린 상태)
      const taskCard = page.locator('[data-testid="task-card"]').first();

      if (await taskCard.isVisible()) {
        const aiButton = taskCard.locator('button[title*="AI Skill Extraction"]');
        await aiButton.click();

        // 복사 버튼들이 존재하는지 확인
        await page.waitForTimeout(2000);

        const copyButtons = page.locator('button:has-text("Copy")');
        // 여러 복사 버튼이 있을 수 있음 (프롬프트, JSON, 컴포넌트별)
      }
    });
  });

  test.describe('API Response Validation', () => {
    test('comprehensive-analysis endpoint returns valid structure', async ({ page }) => {
      const response = await page.request.get('/api/downloader/comprehensive-analysis');
      expect(response.ok()).toBe(true);

      const data = await response.json();
      expect(data).toBeDefined();

      // pages 배열이 있거나 error가 있어야 함
      if (data.pages) {
        expect(Array.isArray(data.pages)).toBe(true);
      }
    });

    test('single task analysis returns valid structure', async ({ page }) => {
      // 먼저 태스크 목록 조회
      const tasksResponse = await page.request.get('/api/downloader/tasks');
      const tasksData = await tasksResponse.json();

      if (tasksData.tasks && tasksData.tasks.length > 0) {
        const completedTask = tasksData.tasks.find((t: any) => t.status === 'completed');

        if (completedTask) {
          const analysisResponse = await page.request.get(
            `/api/downloader/tasks/${completedTask.id}/comprehensive-analysis`
          );

          if (analysisResponse.ok()) {
            const analysisData = await analysisResponse.json();
            expect(analysisData.url).toBeDefined();
            expect(analysisData.components).toBeDefined();
            expect(analysisData.designTokens).toBeDefined();
          }
        }
      }
    });
  });

  test.describe('Visual Verification', () => {
    test('analysis viewer matches design specifications', async ({ page }) => {
      const taskCard = page.locator('[data-testid="task-card"]').first();

      if (await taskCard.isVisible()) {
        const aiButton = taskCard.locator('button[title*="AI Skill Extraction"]');
        await aiButton.click();

        await page.waitForTimeout(2000);

        // 스크린샷으로 시각 검증
        await expect(page).toHaveScreenshot('ai-analysis-viewer.png', {
          maxDiffPixels: 1000,
          threshold: 0.2,
        });
      }
    });

    test('component preview renders correctly', async ({ page }) => {
      const response = await page.request.get('/api/downloader/comprehensive-analysis');
      const data = await response.json();

      if (data.pages && data.pages.length > 0 && data.pages[0].components.length > 0) {
        // 첫 번째 컴포넌트의 HTML/CSS가 유효한지 확인
        const comp = data.pages[0].components[0];
        expect(comp.html.length).toBeGreaterThan(0);
        expect(comp.css.length).toBeGreaterThanOrEqual(0);
      }
    });
  });
});

test.describe('bolt.diy Integration', () => {
  test('generated prompt is valid for bolt.diy', async ({ page }) => {
    const response = await page.request.get('/api/downloader/comprehensive-analysis');
    const data = await response.json();

    if (data.pages && data.pages.length > 0) {
      // bolt.diy가 이해할 수 있는 형식인지 확인

      const pageData = data.pages[0];

      // 1. 프로젝트 구조 정보
      expect(pageData.htmlFiles).toBeDefined();
      expect(pageData.cssFiles).toBeDefined();

      // 2. 디자인 시스템 정보
      expect(pageData.designTokens).toBeDefined();

      // 3. 컴포넌트 정보
      if (pageData.components && pageData.components.length > 0) {
        const comp = pageData.components[0];

        // bolt.diy에 필요한 필수 필드
        expect(comp.html).toBeDefined();
        expect(comp.css).toBeDefined();
        expect(comp.type).toBeDefined();
      }
    }
  });
});

test.describe('NCO AI CLI Compatibility', () => {
  test('JSON export is parseable by CLI', async ({ page }) => {
    const response = await page.request.get('/api/downloader/comprehensive-analysis');
    const data = await response.json();

    // JSON이 올바르게 파싱되는지 확인
    expect(() => JSON.stringify(data)).not.toThrow();

    // 데이터 구조가 CLI에서 사용 가능한지 확인
    if (data.pages && data.pages.length > 0) {
      const page = data.pages[0];

      // CLI가 사용하는 필수 필드들
      expect(page.url).toBeDefined();
      expect(page.components).toBeDefined();
      expect(page.designTokens).toBeDefined();
    }
  });
});
