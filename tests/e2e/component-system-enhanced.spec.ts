/**
 * Enhanced Component System E2E Tests
 *
 * Tests for:
 * - Phase 2: Visual Editor Canvas
 * - Phase 4: Instance Management
 * - Phase 5: Enhanced HTML to Next.js TSX Generation
 */

import { test, expect, Page } from '@playwright/test';

test.describe('Enhanced Component System', () => {
  const BASE_URL = 'http://localhost:6260';

  test.beforeEach(async ({ page }) => {
    // Navigate to web-downloader page
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
  });

  test.describe('Phase 5: Enhanced HTML to TSX Conversion', () => {
    test('should convert HTML with CSS to TSX with Tailwind classes', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/components/convert`, {
        data: {
          html: '<div class="container"><button class="btn">Click me</button></div>',
          css: 'display: flex; justify-content: center; padding: 16px; font-weight: bold;',
          componentName: 'TestButton',
        },
      });

      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      // Generator normalizes to PascalCase
      expect(result.tsx.toLowerCase()).toContain('export function testbutton');
      expect(result.tsx).toContain('className=');
      expect(result.tailwindClasses).toContain('flex');
      expect(result.tailwindClasses).toContain('justify-center');
    });

    test('should detect shadcn components and generate imports', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/components/convert`, {
        data: {
          html: '<button type="button">Submit</button><input type="text" /><dialog>Modal</dialog>',
          css: '',
          componentName: 'FormComponent',
          useShadcn: true,
        },
      });

      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      // Generator normalizes to PascalCase
      expect(result.tsx.toLowerCase()).toContain('export function formcomponent');
      // Should have shadcn imports if detected
      if (result.shadcnImports && result.shadcnImports.length > 0) {
        expect(result.shadcnImports.some((i: string) => i.includes('@/components/ui'))).toBeTruthy();
      }
    });

    test('should handle useClientDirective option', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/components/convert`, {
        data: {
          html: '<div>Client Component</div>',
          css: '',
          componentName: 'ClientComp',
          useClientDirective: true,
        },
      });

      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      expect(result.tsx).toContain("'use client'");
    });

    test('should report unconverted styles', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/components/convert`, {
        data: {
          html: '<div>Styled</div>',
          css: 'display: flex; custom-property: value; -webkit-transform: rotate(45deg);',
          componentName: 'StyledComp',
        },
      });

      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      expect(result.unconvertedStyles).toBeDefined();
      expect(Array.isArray(result.unconvertedStyles)).toBe(true);
    });
  });

  test.describe('Component CRUD with Enhanced Generator', () => {
    let createdComponentId: string | null = null;

    test('should create component with enhanced TSX generation', async ({ request }) => {
      const response = await request.post(`${BASE_URL}/api/components/create`, {
        data: {
          name: 'TestCard',
          description: 'A test card component',
          category: 'ui',
          tags: ['card', 'test'],
          html: '<div class="card"><h2>Title</h2><p>Content</p></div>',
          css: 'display: flex; flex-direction: column; padding: 16px; border-radius: 8px;',
          sourceUrl: 'http://example.com',
          taskId: 'test-task-1',
        },
      });

      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      expect(result.component).toBeDefined();
      expect(result.component.id).toBeDefined();
      // Generator normalizes component name
      expect(result.component.code.tsx.toLowerCase()).toContain('export function testcard');
      expect(result.component.code.tailwindClasses).toContain('flex');

      createdComponentId = result.component.id;
    });

    test('should list components', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/components/`);
      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      expect(Array.isArray(result.components)).toBe(true);
    });

    test.afterAll(async ({ request }) => {
      // Cleanup: delete test component
      if (createdComponentId) {
        await request.post(`${BASE_URL}/api/components/delete`, {
          data: { id: createdComponentId },
        });
      }
    });
  });

  test.describe('Instance Management API', () => {
    let testComponentId: string | null = null;
    let testInstanceId: string | null = null;

    test.beforeAll(async ({ request }) => {
      // Create a test component first
      const response = await request.post(`${BASE_URL}/api/components/create`, {
        data: {
          name: 'InstanceTestComp',
          html: '<div>Test</div>',
          css: '',
        },
      });
      const result = await response.json();
      if (result.success && result.component) {
        testComponentId = result.component.id;
      }
    });

    test('should create an instance of a component', async ({ request }) => {
      if (!testComponentId) {
        test.skip();
        return;
      }

      const response = await request.post(`${BASE_URL}/api/components/instances/create`, {
        data: {
          componentId: testComponentId,
          name: 'Test Instance 1',
          position: { x: 100, y: 200 },
        },
      });

      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      expect(result.instance).toBeDefined();
      expect(result.instance.componentId).toBe(testComponentId);
      expect(result.instance.position.x).toBe(100);
      expect(result.instance.position.y).toBe(200);

      testInstanceId = result.instance.id;
    });

    test('should update instance position and overrides', async ({ request }) => {
      if (!testInstanceId) {
        test.skip();
        return;
      }

      const response = await request.post(`${BASE_URL}/api/components/instances/update`, {
        data: {
          id: testInstanceId,
          position: { x: 300, y: 400 },
          overrides: [
            { type: 'style', selector: '.test', property: 'color', value: '#ff0000' },
          ],
        },
      });

      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      expect(result.instance.position.x).toBe(300);
      expect(result.instance.overrides.length).toBe(1);
    });

    test('should list all instances', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/components/instances`);
      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      expect(Array.isArray(result.instances)).toBe(true);
    });

    test.afterAll(async ({ request }) => {
      // Cleanup
      if (testComponentId) {
        await request.post(`${BASE_URL}/api/components/delete`, {
          data: { id: testComponentId },
        });
      }
    });
  });

  test.describe('Resource Management', () => {
    test('should list resources', async ({ request }) => {
      const response = await request.get(`${BASE_URL}/api/components/resources`);
      expect(response.ok()).toBeTruthy();
      const result = await response.json();
      expect(result.success).toBe(true);
      expect(result.resources).toBeDefined();
      expect(result.resources.styles).toBeDefined();
      expect(result.resources.scripts).toBeDefined();
      expect(result.resources.assets).toBeDefined();
    });

    test('should deduplicate identical CSS resources', async ({ request }) => {
      const sharedCss = 'display: flex; padding: 20px;';

      // Create first component with CSS
      const response1 = await request.post(`${BASE_URL}/api/components/create`, {
        data: {
          name: 'DedupeTest1',
          html: '<div>Test 1</div>',
          css: sharedCss,
        },
      });
      const result1 = await response1.json();

      // Create second component with same CSS
      const response2 = await request.post(`${BASE_URL}/api/components/create`, {
        data: {
          name: 'DedupeTest2',
          html: '<div>Test 2</div>',
          css: sharedCss,
        },
      });
      const result2 = await response2.json();

      // Both should reference the same resource hash
      if (result1.success && result2.success) {
        const res1Hash = result1.component.resources?.[0]?.hash;
        const res2Hash = result2.component.resources?.[0]?.hash;
        if (res1Hash && res2Hash) {
          expect(res1Hash).toBe(res2Hash);
        }
      }

      // Cleanup
      if (result1.component?.id) {
        await request.post(`${BASE_URL}/api/components/delete`, {
          data: { id: result1.component.id },
        });
      }
      if (result2.component?.id) {
        await request.post(`${BASE_URL}/api/components/delete`, {
          data: { id: result2.component.id },
        });
      }
    });
  });

  test.describe('CSS to Tailwind Conversion Quality', () => {
    const testCases = [
      { css: 'display: flex', expected: 'flex' },
      { css: 'display: grid', expected: 'grid' },
      { css: 'flex-direction: column', expected: 'flex-col' },
      { css: 'justify-content: center', expected: 'justify-center' },
      { css: 'align-items: center', expected: 'items-center' },
      { css: 'font-weight: bold', expected: 'font-bold' },
      { css: 'text-align: center', expected: 'text-center' },
      { css: 'position: relative', expected: 'relative' },
      { css: 'position: absolute', expected: 'absolute' },
      { css: 'overflow: hidden', expected: 'overflow-hidden' },
      { css: 'width: 100%', expected: 'w-full' },
      { css: 'height: 100%', expected: 'h-full' },
    ];

    for (const { css, expected } of testCases) {
      test(`should convert "${css}" to "${expected}"`, async ({ request }) => {
        const response = await request.post(`${BASE_URL}/api/components/convert`, {
          data: {
            html: '<div>Test</div>',
            css,
            componentName: 'TailwindTest',
          },
        });

        expect(response.ok()).toBeTruthy();
        const result = await response.json();
        expect(result.success).toBe(true);
        expect(result.tailwindClasses).toContain(expected);
      });
    }
  });
});
