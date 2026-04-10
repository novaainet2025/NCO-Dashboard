import { test, expect } from '@playwright/test';

test('DEBUG: Check actual nodes in editor', async ({ page }) => {
  // Add console listener
  page.on('console', (msg) => {
    if (msg.text().includes('DEBUG_NODE')) {
      console.log(msg.text());
    }
  });

  await page.goto('/workflow-editor');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);

  // Click NCO 에디터 tab to ensure we're in list view first
  await page.click('button:has-text("목록")');
  await page.waitForTimeout(1000);

  // Screenshot list view
  await page.screenshot({ path: 'temp-ing/nodes-debug-1-list.png', fullPage: true });

  // Check for workflow cards
  const cards = page.locator('.bg-gray-800');
  const cardCount = await cards.count();
  console.log('Cards in list: ' + cardCount);

  // Find NCO 편집 button
  const editBtns = page.locator('button:has-text("NCO 편집")');
  const editBtnCount = await editBtns.count();
  console.log('NCO 편집 buttons: ' + editBtnCount);

  if (editBtnCount > 0) {
    // Click first edit button
    await editBtns.first().click();
    await page.waitForTimeout(3000);

    // Screenshot editor
    await page.screenshot({ path: 'temp-ing/nodes-debug-2-editor.png', fullPage: true });

    // Inject script to debug React Flow
    const nodesInfo = await page.evaluate(() => {
      const nodes = document.querySelectorAll('.react-flow__node');
      const info: any[] = [];
      nodes.forEach((node, i) => {
        info.push({
          index: i,
          type: node.getAttribute('data-type') || node.className,
          text: node.textContent?.slice(0, 100),
          style: (node as HTMLElement).style.cssText,
          transform: window.getComputedStyle(node).transform,
        });
      });
      return info;
    });

    console.log('=== NODES INFO ===');
    nodesInfo.forEach((n) => console.log(JSON.stringify(n)));

    const edgesInfo = await page.evaluate(() => {
      const edges = document.querySelectorAll('.react-flow__edge');
      return edges.length;
    });
    console.log('Edges count: ' + edgesInfo);
  }
});
