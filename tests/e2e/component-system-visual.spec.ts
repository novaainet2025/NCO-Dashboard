/**
 * Component System Visual Verification Tests
 *
 * Takes screenshots for visual verification of:
 * - Web Downloader page
 * - Component Library Sidebar
 * - Component Export Dialog
 */

import { test, expect } from '@playwright/test';

test.describe('Component System Visual Verification', () => {
  const BASE_URL = 'http://localhost:6260';

  test('capture web-downloader page', async ({ page }) => {
    await page.goto(`${BASE_URL}/web-downloader`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1000);

    await page.screenshot({
      path: 'temp-ing/component-system-1-webdownloader.png',
      fullPage: true,
    });
  });

  test('verify component API functionality', async ({ page, request }) => {
    // Test the component convert API
    const convertResponse = await request.post(`${BASE_URL}/api/components/convert`, {
      data: {
        html: '<div class="hero-section"><h1>Welcome</h1><p>Description</p><button>Get Started</button></div>',
        css: 'display: flex; flex-direction: column; align-items: center; padding: 48px; background-color: #1a1a2e; border-radius: 12px;',
        componentName: 'HeroSection',
        useShadcn: true,
        useClientDirective: false,
      },
    });

    expect(convertResponse.ok()).toBeTruthy();
    const result = await convertResponse.json();

    // Verify TSX output quality
    expect(result.success).toBe(true);
    expect(result.tsx).toContain('import React');
    expect(result.tsx).toContain('interface');
    expect(result.tsx).toContain('className');

    // Log the generated TSX for visual inspection
    console.log('Generated TSX:');
    console.log(result.tsx);
    console.log('\nTailwind Classes:', result.tailwindClasses);
    console.log('Unconverted Styles:', result.unconvertedStyles);
    console.log('shadcn Imports:', result.shadcnImports);
  });

  test('capture component list API response', async ({ request }) => {
    const response = await request.get(`${BASE_URL}/api/components/`);
    expect(response.ok()).toBeTruthy();
    const result = await response.json();

    console.log('\n=== Component Registry ===');
    console.log(`Total Components: ${result.total}`);

    for (const comp of result.components.slice(0, 5)) {
      console.log(`\n--- ${comp.name} (${comp.id}) ---`);
      console.log(`Category: ${comp.category}`);
      console.log(`Version: ${comp.version}`);
      console.log(`Tailwind: ${comp.code?.tailwindClasses || 'none'}`);
    }
  });

  test('verify instance management API', async ({ request }) => {
    // First, get component list
    const componentsResponse = await request.get(`${BASE_URL}/api/components/`);
    const componentsData = await componentsResponse.json();

    if (componentsData.components.length === 0) {
      console.log('No components to create instances from');
      return;
    }

    const componentId = componentsData.components[0].id;

    // Create an instance
    const createResponse = await request.post(`${BASE_URL}/api/components/instances/create`, {
      data: {
        componentId,
        name: 'Visual Test Instance',
        position: { x: 50, y: 50 },
      },
    });

    if (createResponse.ok()) {
      const createResult = await createResponse.json();
      console.log('\n=== Instance Created ===');
      console.log(`Instance ID: ${createResult.instance.id}`);
      console.log(`Component: ${componentId}`);
      console.log(`Position: (${createResult.instance.position.x}, ${createResult.instance.position.y})`);
    }

    // List all instances
    const instancesResponse = await request.get(`${BASE_URL}/api/components/instances`);
    const instancesData = await instancesResponse.json();

    console.log('\n=== All Instances ===');
    console.log(`Total: ${instancesData.total}`);
    for (const inst of instancesData.instances.slice(0, 3)) {
      console.log(`- ${inst.id}: ${inst.name || 'unnamed'}`);
    }
  });

  test('verify resource deduplication', async ({ request }) => {
    const resourcesResponse = await request.get(`${BASE_URL}/api/components/resources`);
    expect(resourcesResponse.ok()).toBeTruthy();
    const resources = await resourcesResponse.json();

    console.log('\n=== Resources Summary ===');
    console.log(`Styles: ${resources.resources.styles?.length || 0}`);
    console.log(`Scripts: ${resources.resources.scripts?.length || 0}`);
    console.log(`Assets: ${resources.resources.assets?.length || 0}`);

    // Show style resources with usage count
    if (resources.resources.styles?.length > 0) {
      console.log('\nStyle Resources:');
      for (const style of resources.resources.styles) {
        console.log(`- ${style.id}: ${style.usedBy?.length || 0} components using`);
      }
    }
  });
});
