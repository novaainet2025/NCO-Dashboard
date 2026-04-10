import { test, expect } from '@playwright/test';

// Set longer timeout for this test file
test.setTimeout(120000);

test('File Tree Page - Full Feature Test', async ({ page }) => {
  console.log('=== File Tree Full Feature Test ===');

  // Collect console errors
  const consoleErrors: string[] = [];
  const networkRequests: string[] = [];

  page.on('console', msg => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  // Intercept API requests to file-tree
  page.on('request', request => {
    if (request.url().includes('/api/file-tree')) {
      networkRequests.push(`REQ: ${request.method()} ${request.url()}`);
    }
  });

  page.on('response', async response => {
    if (response.url().includes('/api/file-tree')) {
      let bodySize = 'unknown';
      try {
        const body = await response.body();
        bodySize = `${body.length} bytes`;
      } catch (e) {
        bodySize = 'error reading body';
      }
      networkRequests.push(`RES: ${response.status()} ${response.url()} (${bodySize})`);
    }
  });

  // Navigate to file-tree page
  console.log('Navigating to /file-tree...');
  await page.goto('http://localhost:6260/file-tree');

  // 1. Initial page load - wait for page to fully load
  console.log('\n--- Test 1: Page Load ---');

  // Wait for lazy loading to complete (wait for Loading... to disappear)
  await page.waitForTimeout(3000);

  // Wait for File Explorer or file tree content to appear
  try {
    await page.waitForSelector('text=File Explorer', { timeout: 15000 });
    console.log('File Explorer header visible');
  } catch (e) {
    // If File Explorer text not found, check for file tree panel
    const hasFileTree = await page.locator('[role="tree"], .file-tree').isVisible().catch(() => false);
    console.log(`File tree panel visible: ${hasFileTree}`);
  }

  expect(page.url()).toContain('/file-tree');

  // Wait for loading to complete - look for tree items to appear
  // NOTE: API takes ~22 seconds to respond due to 18,000+ file nodes
  console.log('Waiting for file tree to load (API takes ~22s due to 18K+ files)...');
  try {
    // Wait for tree items (role="treeitem") to appear - extended timeout
    await page.waitForSelector('[role="treeitem"]', { timeout: 45000 });
    console.log('Tree items loaded successfully!');
  } catch (e) {
    console.log('File tree still loading or empty, taking diagnostic screenshot...');
    await page.screenshot({ path: 'temp-ing/file-tree-01-loading-issue.png', fullPage: true });

    // Check if "Loading file tree..." is still shown
    const loadingText = await page.locator('text=Loading file tree').isVisible().catch(() => false);
    console.log(`Loading text visible: ${loadingText}`);

    // Log console errors
    if (consoleErrors.length > 0) {
      console.log('Console errors:', consoleErrors.join('\n'));
    }
  }

  await page.screenshot({ path: 'temp-ing/file-tree-01-initial.png', fullPage: true });
  console.log('Screenshot 1: Initial page load');

  // 2. Check file tree structure
  console.log('\n--- Test 2: File Tree Structure ---');

  // Look for tree items with role="treeitem"
  const treeItems = page.locator('[role="treeitem"]');
  const itemCount = await treeItems.count();
  console.log(`Tree items found: ${itemCount}`);

  await page.screenshot({ path: 'temp-ing/file-tree-02-tree.png', fullPage: true });
  console.log('Screenshot 2: File tree structure');

  // If file tree loaded, list some items
  if (itemCount > 0) {
    const firstItems = await treeItems.allTextContents();
    console.log(`First 5 items: ${firstItems.slice(0, 5).join(', ')}`);
  }

  // 3. Test panel toggle buttons (Files, Editor, Terminal, Diagram)
  console.log('\n--- Test 3: Panel Toggle Buttons ---');

  // These are toggle buttons, not navigation tabs
  // Check Files panel toggle (should be active by default)
  const filesToggle = page.locator('button:has-text("Files")').first();
  if (await filesToggle.isVisible({ timeout: 3000 }).catch(() => false)) {
    console.log('Files toggle found');
    // Toggle off and on to test
    const isActive = await filesToggle.evaluate(el => el.classList.contains('bg-blue-600'));
    console.log(`Files toggle active: ${isActive}`);
  }

  // Check Editor panel toggle
  const editorToggle = page.locator('button:has-text("Editor")').first();
  if (await editorToggle.isVisible({ timeout: 3000 }).catch(() => false)) {
    console.log('Editor toggle found');
    const isActive = await editorToggle.evaluate(el => el.classList.contains('bg-green-600'));
    console.log(`Editor toggle active: ${isActive}`);
  }

  // Check Terminal panel toggle
  const terminalToggle = page.locator('button:has-text("Terminal")').first();
  if (await terminalToggle.isVisible({ timeout: 3000 }).catch(() => false)) {
    console.log('Terminal toggle found');
    await terminalToggle.click();
    await page.waitForTimeout(1500);

    // Check if xterm terminal appeared
    const xtermVisible = await page.locator('.xterm').isVisible().catch(() => false);
    console.log(`Terminal (xterm) visible after toggle: ${xtermVisible}`);

    await page.screenshot({ path: 'temp-ing/file-tree-03-terminal-on.png', fullPage: true });
    console.log('Screenshot 3: Terminal toggled on');
  }

  // Check Diagram panel toggle (don't click - it might navigate away)
  const diagramToggle = page.locator('button:has-text("Diagram")').first();
  if (await diagramToggle.isVisible({ timeout: 3000 }).catch(() => false)) {
    console.log('Diagram toggle found');
  }

  // 4. Test file selection (if tree loaded)
  console.log('\n--- Test 4: File Selection ---');

  if (itemCount > 0) {
    // Click on a file (not directory) - look for items without chevron
    const fileItems = page.locator('[role="treeitem"]');
    const allItems = await fileItems.all();

    // Find a file (checking for ones that likely aren't directories)
    let fileClicked = false;
    for (const item of allItems.slice(0, 10)) {
      const text = await item.textContent();
      if (text && (text.includes('.ts') || text.includes('.tsx') || text.includes('.json') || text.includes('.md'))) {
        await item.click();
        await page.waitForTimeout(1500);
        console.log(`Clicked on file: ${text.trim()}`);
        fileClicked = true;

        // Check if Monaco editor appeared
        const monacoLoaded = await page.locator('.monaco-editor').isVisible({ timeout: 5000 }).catch(() => false);
        console.log(`Monaco editor visible after file click: ${monacoLoaded}`);

        await page.screenshot({ path: 'temp-ing/file-tree-04-file-selected.png', fullPage: true });
        console.log('Screenshot 4: File selected');
        break;
      }
    }

    if (!fileClicked) {
      // Just click first item
      await allItems[0]?.click();
      console.log('Clicked first tree item');
    }
  } else {
    console.log('No tree items to select (file tree not loaded)');
  }

  // 5. Test search functionality
  console.log('\n--- Test 5: Search ---');
  const searchInput = page.locator('input[placeholder*="Search"], input[placeholder*="files"]').first();
  if (await searchInput.isVisible({ timeout: 3000 }).catch(() => false)) {
    await searchInput.fill('App');
    await page.waitForTimeout(1500);
    console.log('Search performed for "App"');

    // Count search results
    const searchResults = await page.locator('[role="treeitem"]').count();
    console.log(`Search results count: ${searchResults}`);

    await page.screenshot({ path: 'temp-ing/file-tree-05-search.png', fullPage: true });
    console.log('Screenshot 5: Search results');

    // Clear search
    await searchInput.clear();
    await page.waitForTimeout(500);
  } else {
    console.log('Search input not found');
  }

  // 6. Test workspace selector (select dropdown)
  console.log('\n--- Test 6: Workspace Selector ---');
  const workspaceSelect = page.locator('select').first();
  if (await workspaceSelect.isVisible({ timeout: 3000 }).catch(() => false)) {
    const currentWorkspace = await workspaceSelect.inputValue();
    console.log(`Current workspace: ${currentWorkspace}`);

    // Get all workspace options
    const options = await workspaceSelect.locator('option').allTextContents();
    console.log(`Available workspaces: ${options.join(', ')}`);

    await page.screenshot({ path: 'temp-ing/file-tree-06-workspace.png', fullPage: true });
    console.log('Screenshot 6: Workspace selector');
  }

  // 7. Test right-click context menu
  console.log('\n--- Test 7: Context Menu ---');
  if (itemCount > 0) {
    const firstTreeItem = page.locator('[role="treeitem"]').first();
    await firstTreeItem.click({ button: 'right' });
    await page.waitForTimeout(500);

    // Check for context menu items
    const contextMenu = page.locator('[role="menu"], .context-menu, .fixed.bg-card');
    const menuVisible = await contextMenu.isVisible({ timeout: 2000 }).catch(() => false);
    console.log(`Context menu visible: ${menuVisible}`);

    if (menuVisible) {
      const menuItems = await page.locator('[role="menuitem"], .menu-item, button').allTextContents();
      console.log(`Menu items: ${menuItems.filter(t => t.trim()).slice(0, 5).join(', ')}`);
    }

    await page.screenshot({ path: 'temp-ing/file-tree-07-context-menu.png', fullPage: true });
    console.log('Screenshot 7: Context menu');

    // Close context menu
    await page.keyboard.press('Escape');
  }

  // 8. Check editor panel status
  console.log('\n--- Test 8: Editor Panel ---');
  const monacoEditor = page.locator('.monaco-editor');
  const editorVisible = await monacoEditor.isVisible({ timeout: 3000 }).catch(() => false);
  console.log(`Monaco editor visible: ${editorVisible}`);

  // 9. Check terminal panel
  console.log('\n--- Test 9: Terminal Panel ---');
  const xtermTerminal = page.locator('.xterm');
  const terminalVisible = await xtermTerminal.isVisible({ timeout: 3000 }).catch(() => false);
  console.log(`Xterm terminal visible: ${terminalVisible}`);

  // Check terminal connection status
  const terminalConnected = await page.locator('.bg-green-500').first().isVisible().catch(() => false);
  console.log(`Terminal connected indicator: ${terminalConnected}`);

  // 10. Final overview and summary
  console.log('\n--- Test 10: Final Summary ---');

  // Get page summary
  const buttons = await page.locator('button').count();
  const inputs = await page.locator('input').count();
  const finalTreeItems = await page.locator('[role="treeitem"]').count();

  await page.screenshot({ path: 'temp-ing/file-tree-08-final.png', fullPage: true });
  console.log('Screenshot 8: Final state');

  // Summary report
  console.log('\n========== FILE TREE TEST SUMMARY ==========');
  console.log(`Page URL: ${page.url()}`);
  console.log(`Tree Items Loaded: ${finalTreeItems}`);
  console.log(`Monaco Editor Visible: ${editorVisible}`);
  console.log(`Terminal Visible: ${terminalVisible}`);
  console.log(`Buttons on page: ${buttons}`);
  console.log(`Inputs on page: ${inputs}`);

  // Log API network requests
  if (networkRequests.length > 0) {
    console.log('\n📡 API Network Requests:');
    networkRequests.forEach((req, i) => console.log(`  ${i + 1}. ${req}`));
  } else {
    console.log('\n⚠️ No /api/file-tree requests detected!');
  }

  // Log any console errors collected
  if (consoleErrors.length > 0) {
    console.log('\n⚠️ Console Errors Found:');
    consoleErrors.forEach((err, i) => console.log(`  ${i + 1}. ${err}`));
  } else {
    console.log('\n✅ No console errors detected');
  }

  // Pass/fail summary
  console.log('\n--- Test Results ---');
  const fileTreeLoaded = finalTreeItems > 0;
  console.log(`[${fileTreeLoaded ? '✅ PASS' : '❌ FAIL'}] File Tree Loading`);
  console.log(`[${editorVisible ? '✅ PASS' : '⚠️ INFO'}] Editor Panel (requires file selection)`);
  console.log(`[${terminalVisible ? '✅ PASS' : '⚠️ INFO'}] Terminal Panel (requires toggle)`);
  console.log('==============================================');

  console.log('\n=== File Tree Full Test Complete ===');
});
