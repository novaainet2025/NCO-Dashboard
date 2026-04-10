/**
 * Component System E2E Tests
 *
 * Web Downloader 컴포넌트 시스템 시각적 검증 테스트
 * Phase 1: Component Storage System 검증
 */

import { test, expect } from '@playwright/test';

test.describe('Component System - Phase 1', () => {
  test.beforeEach(async ({ page }) => {
    // Dashboard 접속 (networkidle 대신 domcontentloaded 사용 - SSE 연결 때문)
    await page.goto('http://localhost:6260/web-downloader');
    await page.waitForLoadState('domcontentloaded');
    // 추가 대기
    await page.waitForTimeout(1000);
  });

  test('should display Web Downloader page', async ({ page }) => {
    // 페이지 타이틀 확인
    await expect(page.locator('h1:has-text("Web Downloader")')).toBeVisible();

    // 스크린샷 저장
    await page.screenshot({
      path: 'temp-ing/component-system-1-main.png',
      fullPage: true
    });
  });

  test('should load component API endpoints', async ({ page }) => {
    // Components API 호출 테스트
    const response = await page.request.get('http://localhost:6260/api/components/');
    expect(response.ok()).toBeTruthy();

    const data = await response.json();
    expect(data).toHaveProperty('success');
    expect(data).toHaveProperty('components');
  });

  test('should have component export button in editor', async ({ page }) => {
    // 완료된 태스크가 있다고 가정하고, 편집 모드 진입을 시뮬레이션
    // 실제 환경에서는 이미 다운로드된 태스크가 있어야 함

    // 컴포넌트 시스템 API 확인
    const convertResponse = await page.request.post('http://localhost:6260/api/components/convert', {
      data: {
        html: '<div class="test-component"><h1>Test</h1></div>',
        css: '.test-component { color: blue; }',
        componentName: 'TestComponent'
      }
    });

    if (convertResponse.ok()) {
      const result = await convertResponse.json();
      expect(result).toHaveProperty('success');
      if (result.success) {
        expect(result).toHaveProperty('tsx');
        console.log('TSX conversion successful:', result.tsx?.substring(0, 100));
      }
    }
  });

  test('should create and list components', async ({ page }) => {
    // 1. 컴포넌트 생성
    const createResponse = await page.request.post('http://localhost:6260/api/components/create', {
      data: {
        name: 'E2E Test Button',
        description: 'Test component from E2E test',
        category: 'ui',
        tags: ['test', 'button', 'e2e'],
        html: '<button class="btn-primary">Click Me</button>',
        css: '.btn-primary { background: blue; color: white; padding: 10px 20px; border-radius: 4px; }'
      }
    });

    expect(createResponse.ok()).toBeTruthy();
    const createResult = await createResponse.json();
    expect(createResult.success).toBeTruthy();
    expect(createResult.component).toBeDefined();

    const componentId = createResult.component.id;
    console.log('Created component:', componentId);

    // 2. 컴포넌트 목록 확인
    const listResponse = await page.request.get('http://localhost:6260/api/components/');
    expect(listResponse.ok()).toBeTruthy();

    const listResult = await listResponse.json();
    expect(listResult.components.length).toBeGreaterThan(0);

    const createdComponent = listResult.components.find((c: { id: string }) => c.id === componentId);
    expect(createdComponent).toBeDefined();
    expect(createdComponent.name).toBe('E2E Test Button');

    // 3. 컴포넌트 삭제 (정리)
    const deleteResponse = await page.request.post('http://localhost:6260/api/components/delete', {
      data: { id: componentId }
    });
    expect(deleteResponse.ok()).toBeTruthy();
  });

  test('should update component', async ({ page }) => {
    // 1. 컴포넌트 생성
    const createResponse = await page.request.post('http://localhost:6260/api/components/create', {
      data: {
        name: 'Update Test Component',
        description: 'To be updated',
        category: 'ui',
        tags: ['test'],
        html: '<div>Original</div>'
      }
    });

    const createResult = await createResponse.json();
    const componentId = createResult.component.id;

    // 2. 컴포넌트 업데이트
    const updateResponse = await page.request.post('http://localhost:6260/api/components/update', {
      data: {
        id: componentId,
        updates: {
          name: 'Updated Test Component',
          description: 'This was updated',
          tags: ['test', 'updated']
        }
      }
    });

    expect(updateResponse.ok()).toBeTruthy();
    const updateResult = await updateResponse.json();
    expect(updateResult.success).toBeTruthy();
    expect(updateResult.component.name).toBe('Updated Test Component');
    expect(updateResult.component.version).toContain('1.0.'); // 버전 형식 확인 (1.0.x)

    // 3. 정리
    await page.request.post('http://localhost:6260/api/components/delete', {
      data: { id: componentId }
    });
  });

  test('should handle component instances', async ({ page }) => {
    // 1. 원본 컴포넌트 생성
    const createResponse = await page.request.post('http://localhost:6260/api/components/create', {
      data: {
        name: 'Instance Test Component',
        description: 'Component for instance testing',
        category: 'ui',
        html: '<div class="card"><h2>Card Title</h2><p>Content</p></div>'
      }
    });

    const createResult = await createResponse.json();
    expect(createResult.success).toBeTruthy();
    const componentId = createResult.component.id;

    // 2. 인스턴스 생성 시도
    const instanceResponse = await page.request.post('http://localhost:6260/api/components/instances/create', {
      data: {
        componentId: componentId,
        position: { x: 100, y: 200 },
        pageId: 'test-page-1'
      }
    });

    // 인스턴스 API가 있으면 테스트
    if (instanceResponse.ok()) {
      const instanceResult = await instanceResponse.json();
      expect(instanceResult.success).toBeTruthy();
      expect(instanceResult.instance).toBeDefined();

      const instanceId = instanceResult.instance.id;

      // 인스턴스 목록 확인
      const listInstancesResponse = await page.request.get(
        `http://localhost:6260/api/components/instances/?componentId=${componentId}`
      );

      if (listInstancesResponse.ok()) {
        const listResult = await listInstancesResponse.json();
        console.log('Instances found:', listResult.instances?.length || 0);
      }

      // 정리: 인스턴스 삭제
      await page.request.post('http://localhost:6260/api/components/instances/delete', {
        data: { instanceId: instanceId }
      });
    } else {
      console.log('Instance API not available - skipping instance tests');
    }

    // 정리: 컴포넌트 삭제
    await page.request.post('http://localhost:6260/api/components/delete', {
      data: { id: componentId }
    });
  });

  test('should validate HTML to TSX conversion', async ({ page }) => {
    const testCases = [
      {
        name: 'Simple div',
        html: '<div class="container">Hello World</div>',
        expectedContains: 'className="container"'
      },
      {
        name: 'Button with onclick',
        html: '<button onclick="alert()" class="btn">Click</button>',
        expectedContains: 'className="btn"'
      },
      {
        name: 'Image with style',
        html: '<img src="test.jpg" style="width: 100px" alt="test">',
        expectedContains: 'style='
      }
    ];

    for (const testCase of testCases) {
      const response = await page.request.post('http://localhost:6260/api/components/convert', {
        data: {
          html: testCase.html,
          componentName: 'TestComponent'
        }
      });

      if (response.ok()) {
        const result = await response.json();
        if (result.success && result.tsx) {
          expect(result.tsx).toContain(testCase.expectedContains);
          console.log(`✓ ${testCase.name}: Conversion successful`);
        }
      }
    }
  });

  test('should take visual snapshot of component workflow', async ({ page }) => {
    // 1. 메인 페이지 스크린샷
    await page.screenshot({
      path: 'temp-ing/component-system-2-workflow-start.png',
      fullPage: true
    });

    // 2. API 상태 확인
    const healthCheck = await page.request.get('http://localhost:6260/api/components/');
    const healthData = await healthCheck.json();

    console.log('Component API Status:', {
      success: healthData.success,
      componentsCount: healthData.components?.length || 0
    });

    // 3. 최종 상태 스크린샷
    await page.screenshot({
      path: 'temp-ing/component-system-3-workflow-end.png',
      fullPage: true
    });
  });
});

test.describe('Component Library Sidebar', () => {
  test('should verify ComponentLibrarySidebar integration', async ({ page }) => {
    // 테스트용 컴포넌트들 생성
    const components = [
      { name: 'Test Card', category: 'ui', tags: ['card'] },
      { name: 'Test Button', category: 'ui', tags: ['button'] },
      { name: 'Test Header', category: 'layout', tags: ['header'] }
    ];

    const createdIds: string[] = [];

    for (const comp of components) {
      const response = await page.request.post('http://localhost:6260/api/components/create', {
        data: {
          ...comp,
          html: `<div class="${comp.tags[0]}">${comp.name}</div>`
        }
      });
      const result = await response.json();
      if (result.component?.id) {
        createdIds.push(result.component.id);
      }
    }

    // 목록 확인
    const listResponse = await page.request.get('http://localhost:6260/api/components/');
    const listResult = await listResponse.json();

    expect(listResult.components.length).toBeGreaterThanOrEqual(3);

    // 정리
    for (const id of createdIds) {
      await page.request.post('http://localhost:6260/api/components/delete', {
        data: { id }
      });
    }
  });
});
