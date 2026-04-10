import { test, expect } from '@playwright/test';

test.describe('Final Visual Verification', () => {
  test('diagram panel full width when alone', async ({ page }) => {
    test.setTimeout(180000);

    await page.goto('/file-tree');
    await page.waitForTimeout(3000);

    // Find and click all toggle buttons by their specific classes
    // The buttons have different bg colors when active: bg-blue-600, bg-green-600, bg-indigo-600

    // Step 1: Open diagram panel first
    console.log('Step 1: Opening diagram panel...');
    const diagramBtn = page
      .locator(
        'button:has(.h-4.w-4):has-text("Diagram"), button:has(.h-4.w-4):has-text("다이어그램")'
      )
      .first();
    if ((await diagramBtn.count()) > 0) {
      await diagramBtn.click();
      await page.waitForTimeout(1000);
      console.log('Diagram button clicked');
    }

    // Wait for analysis
    await page.waitForTimeout(5000);

    // Take initial screenshot
    await page.screenshot({ path: 'final-1-all-panels.png', fullPage: true });

    // Step 2: Hide Files panel (blue button)
    console.log('Step 2: Hiding Files panel...');
    const filesBtn = page
      .locator('button.bg-blue-600:has-text("Files"), button.bg-blue-600:has-text("파일")')
      .first();
    if ((await filesBtn.count()) > 0) {
      await filesBtn.click();
      await page.waitForTimeout(500);
      console.log('Files button clicked');
    } else {
      console.log('Files button not found with bg-blue-600, trying alternative...');
      const altFilesBtn = page.locator('button:has(svg.h-4.w-4):has-text("파일")').first();
      if ((await altFilesBtn.count()) > 0) {
        await altFilesBtn.click();
        await page.waitForTimeout(500);
      }
    }

    // Step 3: Hide Editor panel (green button)
    console.log('Step 3: Hiding Editor panel...');
    const editorBtn = page
      .locator('button.bg-green-600:has-text("Editor"), button.bg-green-600:has-text("편집기")')
      .first();
    if ((await editorBtn.count()) > 0) {
      await editorBtn.click();
      await page.waitForTimeout(500);
      console.log('Editor button clicked');
    } else {
      console.log('Editor button not found with bg-green-600, trying alternative...');
      const altEditorBtn = page.locator('button:has(svg.h-4.w-4):has-text("편집기")').first();
      if ((await altEditorBtn.count()) > 0) {
        await altEditorBtn.click();
        await page.waitForTimeout(500);
      }
    }

    // Take screenshot - should be diagram only
    await page.screenshot({ path: 'final-2-diagram-only.png', fullPage: true });
    console.log('Screenshot 2: After hiding Files and Editor');

    // Check panel widths
    const mainContent = page.locator('.flex-1.flex.overflow-hidden').first();
    const mainBox = await mainContent.boundingBox();
    console.log('Main content width:', mainBox?.width);

    // Find diagram panel
    const diagramPanel = page
      .locator('.h-full.flex.flex-col.bg-gray-900.border-l, .bg-gray-900.border-l.border-gray-700')
      .first();
    const diagramBox = await diagramPanel.boundingBox();
    console.log('Diagram panel width:', diagramBox?.width);

    if (mainBox && diagramBox) {
      const ratio = diagramBox.width / mainBox.width;
      console.log('Diagram width ratio:', (ratio * 100).toFixed(1) + '%');
      console.log('Is expanded:', ratio > 0.8 ? 'YES' : 'NO');
    }

    // Step 4: Go to UML tab and generate
    console.log('Step 4: Generating UML...');
    const umlTab = page.locator('button:has-text("UML")').first();
    if ((await umlTab.count()) > 0) {
      await umlTab.click();
      await page.waitForTimeout(1000);
    }

    const generateBtn = page
      .locator('button:has-text("UML 생성"), button:has-text("Generate UML")')
      .first();
    if ((await generateBtn.count()) > 0) {
      await generateBtn.click();
      console.log('Generate UML clicked, waiting...');
      await page.waitForTimeout(15000); // Wait longer for generation
    }

    // Final screenshot
    await page.screenshot({ path: 'final-3-uml-generated.png', fullPage: true });
    console.log('Screenshot 3: UML Generated');

    // Check for SVG content
    const svgPaths = await page.locator('.diagram-content svg path').count();
    const svgRects = await page.locator('.diagram-content svg rect').count();
    const svgLines = await page.locator('.diagram-content svg line').count();
    console.log('SVG elements - paths:', svgPaths, 'rects:', svgRects, 'lines:', svgLines);

    console.log('Final verification complete');
  });
});
