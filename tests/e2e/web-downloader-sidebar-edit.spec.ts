import { test, expect } from '@playwright/test';

test.describe('Web Downloader - Sidebar and Edit Mode', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to Web Downloader page
    await page.goto('http://localhost:6260');
    await page.waitForLoadState('networkidle');

    // Navigate to Web Downloader
    const webDownloaderLink = page.locator('a[href="/web-downloader"], button:has-text("Web Downloader")');
    await webDownloaderLink.first().click();
    await page.waitForTimeout(2000);

    // Wait for page to be ready
    await page.waitForSelector('text="Web Downloader"', { timeout: 5000 });
  });

  test('Phase 6.1: Sidebar buttons display after task selection', async ({ page }) => {
    console.log('Starting sidebar buttons test...');

    // Wait for task cards to load (look for URLs in the content)
    await page.waitForSelector('text=/https?:\\/\\//', { timeout: 10000 });
    await page.screenshot({ path: 'temp-ing/sidebar-edit-1-initial.png', fullPage: true });

    // Find task cards - they contain URLs and thumbnails
    const taskSelectors = [
      'div:has(img):has-text("http")',  // Task card with thumbnail and URL
      'div:has-text("https://"):has-text("completed")',  // Completed tasks
      'div:has-text("https://"):has-text("initializing")',  // In-progress tasks
      'div:has-text("http") >> nth=0',  // First element with URL
    ];

    let taskClicked = false;
    for (const selector of taskSelectors) {
      const tasks = page.locator(selector);
      const count = await tasks.count();
      if (count > 0) {
        console.log(`Found ${count} tasks with selector: ${selector}`);
        // Click on a completed task for better testing
        await tasks.first().click();
        taskClicked = true;
        break;
      }
    }

    if (!taskClicked) {
      console.log('No tasks found, trying to click any element with https://');
      const urlElement = page.locator('text=/https:\\/\\//').first();
      if (await urlElement.count() > 0) {
        // Click the parent container
        await urlElement.locator('..').click();
        taskClicked = true;
      }
    }

    if (!taskClicked) {
      console.log('No tasks found, checking page structure...');
      await page.screenshot({ path: 'temp-ing/sidebar-edit-no-tasks.png', fullPage: true });
      throw new Error('No tasks found to select');
    }

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/sidebar-edit-2-task-selected.png', fullPage: true });

    // Check for sidebar buttons
    const sidebarSelectors = {
      files: ['button:has-text("Files")', '[data-testid="files-button"]', 'button[aria-label*="Files"]'],
      screenshot: ['button:has-text("Screenshot")', '[data-testid="screenshot-button"]', 'button[aria-label*="Screenshot"]'],
      linkVerify: [
        'button:has-text("Link Verify")',
        'button:has-text("Verify Links")',
        '[data-testid="link-verify-button"]',
        'button:has-text("Link Repair")',
        'button:has-text("Repair Links")'
      ],
      redownload: ['button:has-text("Redownload")', '[data-testid="redownload-button"]', 'button:has-text("Re-download")'],
      nextjs: [
        'button:has-text("Next.js")',
        'button:has-text("NextJS")',
        '[data-testid="nextjs-button"]',
        'button:has-text("Migration")',
        'button:has-text("Next.js Migration")'
      ]
    };

    const buttonResults: Record<string, boolean> = {};

    for (const [name, selectors] of Object.entries(sidebarSelectors)) {
      let found = false;
      for (const selector of selectors) {
        const button = page.locator(selector);
        if (await button.count() > 0) {
          console.log(`✓ Found ${name} button with selector: ${selector}`);
          found = true;
          buttonResults[name] = true;
          break;
        }
      }
      if (!found) {
        console.log(`✗ ${name} button not found`);
        buttonResults[name] = false;
      }
    }

    await page.screenshot({ path: 'temp-ing/sidebar-edit-3-buttons-check.png', fullPage: true });

    console.log('Button Results:', buttonResults);

    // Check for any sidebar or action panel
    const sidebarPanelSelectors = [
      '[data-testid="sidebar"]',
      '[class*="sidebar"]',
      '[class*="Sidebar"]',
      '[class*="action-panel"]',
      '[class*="ActionPanel"]',
      'aside',
      '[role="complementary"]'
    ];

    let sidebarFound = false;
    for (const selector of sidebarPanelSelectors) {
      const sidebar = page.locator(selector);
      if (await sidebar.count() > 0) {
        console.log(`Found sidebar with selector: ${selector}`);
        sidebarFound = true;
        break;
      }
    }

    console.log(`Sidebar panel found: ${sidebarFound}`);
  });

  test('Phase 6.2: Edit mode and HTML editor', async ({ page }) => {
    console.log('Starting edit mode test...');

    // Select a task first
    await page.waitForSelector('text=/https?:\\/\\//', { timeout: 10000 });

    // Click on a completed task
    const completedTask = page.locator('div:has-text("https://"):has-text("completed")').first();
    if (await completedTask.count() > 0) {
      await completedTask.click();
    } else {
      // Fallback: click any task with URL
      await page.locator('text=/https:\\/\\//').first().locator('..').click();
    }

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/sidebar-edit-4-before-edit.png', fullPage: true });

    // Look for edit button or tab
    const editSelectors = [
      'button:has-text("Edit")',
      'button:has-text("편집")',
      '[data-testid="edit-button"]',
      '[data-testid="edit-tab"]',
      'button[aria-label*="Edit"]',
      'div[role="tab"]:has-text("Edit")',
      'div[role="tab"]:has-text("편집")',
      'button:has-text("HTML")',
      'button:has-text("Code")'
    ];

    let editButtonFound = false;
    for (const selector of editSelectors) {
      const button = page.locator(selector);
      if (await button.count() > 0) {
        console.log(`Found edit button with selector: ${selector}`);
        await button.first().click();
        editButtonFound = true;
        await page.waitForTimeout(1000);
        break;
      }
    }

    if (!editButtonFound) {
      console.log('Edit button not found, checking for tabs...');
      // Look for tab navigation
      const tabs = page.locator('[role="tab"], .tab, [class*="tab"]');
      const tabCount = await tabs.count();
      console.log(`Found ${tabCount} tabs`);

      for (let i = 0; i < tabCount; i++) {
        const tab = tabs.nth(i);
        const text = await tab.textContent();
        console.log(`Tab ${i}: ${text}`);
      }
    }

    await page.screenshot({ path: 'temp-ing/sidebar-edit-5-edit-mode.png', fullPage: true });

    // Check for HTML editor (Monaco or textarea)
    const editorSelectors = [
      '[data-testid="html-editor"]',
      '[class*="monaco-editor"]',
      '[class*="MonacoEditor"]',
      'textarea[placeholder*="HTML"]',
      'textarea[placeholder*="html"]',
      '[data-mode-id="html"]',
      '.view-lines', // Monaco editor content
      '[class*="code-editor"]',
      '[class*="CodeEditor"]'
    ];

    let editorFound = false;
    for (const selector of editorSelectors) {
      const editor = page.locator(selector);
      if (await editor.count() > 0) {
        console.log(`✓ Found HTML editor with selector: ${selector}`);
        editorFound = true;
        break;
      }
    }

    console.log(`HTML Editor found: ${editorFound}`);
    await page.screenshot({ path: 'temp-ing/sidebar-edit-6-editor-check.png', fullPage: true });
  });

  test('Phase 6.3: File tree functionality', async ({ page }) => {
    console.log('Starting file tree test...');

    // Select a task
    await page.waitForSelector('text=/https?:\\/\\//', { timeout: 10000 });

    const completedTask = page.locator('div:has-text("https://"):has-text("completed")').first();
    if (await completedTask.count() > 0) {
      await completedTask.click();
    } else {
      await page.locator('text=/https:\\/\\//').first().locator('..').click();
    }

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/sidebar-edit-7-before-files.png', fullPage: true });

    // Look for Files button
    const filesButtonSelectors = [
      'button:has-text("Files")',
      '[data-testid="files-button"]',
      'button:has-text("파일")',
      'div[role="tab"]:has-text("Files")'
    ];

    let filesClicked = false;
    for (const selector of filesButtonSelectors) {
      const button = page.locator(selector);
      if (await button.count() > 0) {
        console.log(`Clicking Files button: ${selector}`);
        await button.first().click();
        filesClicked = true;
        await page.waitForTimeout(1000);
        break;
      }
    }

    await page.screenshot({ path: 'temp-ing/sidebar-edit-8-files-view.png', fullPage: true });

    // Check for file tree structure
    const fileTreeSelectors = [
      '[data-testid="file-tree"]',
      '[class*="file-tree"]',
      '[class*="FileTree"]',
      '[role="tree"]',
      'ul[role="tree"]',
      '[class*="file-list"]',
      '[class*="FileList"]'
    ];

    let fileTreeFound = false;
    for (const selector of fileTreeSelectors) {
      const tree = page.locator(selector);
      if (await tree.count() > 0) {
        console.log(`✓ Found file tree with selector: ${selector}`);
        const itemCount = await tree.locator('li, [role="treeitem"]').count();
        console.log(`File tree contains ${itemCount} items`);
        fileTreeFound = true;
        break;
      }
    }

    if (!fileTreeFound) {
      console.log('✗ File tree not found');
    }

    // Look for common file extensions
    const fileExtensions = ['.html', '.css', '.js', '.json', '.png', '.jpg'];
    const foundFiles: string[] = [];

    for (const ext of fileExtensions) {
      const files = page.locator(`text="${ext}"`);
      const count = await files.count();
      if (count > 0) {
        foundFiles.push(`${ext} (${count})`);
      }
    }

    console.log(`Found files: ${foundFiles.join(', ')}`);
    await page.screenshot({ path: 'temp-ing/sidebar-edit-9-file-tree.png', fullPage: true });
  });

  test('Phase 6.4: Preview functionality', async ({ page }) => {
    console.log('Starting preview test...');

    // Select a task
    await page.waitForSelector('text=/https?:\\/\\//', { timeout: 10000 });

    const completedTask = page.locator('div:has-text("https://"):has-text("completed")').first();
    if (await completedTask.count() > 0) {
      await completedTask.click();
    } else {
      await page.locator('text=/https:\\/\\//').first().locator('..').click();
    }

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/sidebar-edit-10-before-preview.png', fullPage: true });

    // Look for preview button or tab
    const previewSelectors = [
      'button:has-text("Preview")',
      '[data-testid="preview-button"]',
      'div[role="tab"]:has-text("Preview")',
      'button:has-text("미리보기")',
      'button:has-text("Live Preview")'
    ];

    let previewClicked = false;
    for (const selector of previewSelectors) {
      const button = page.locator(selector);
      if (await button.count() > 0) {
        console.log(`Clicking Preview button: ${selector}`);
        await button.first().click();
        previewClicked = true;
        await page.waitForTimeout(1000);
        break;
      }
    }

    await page.screenshot({ path: 'temp-ing/sidebar-edit-11-preview-view.png', fullPage: true });

    // Check for iframe or preview area
    const previewAreaSelectors = [
      'iframe[title*="Preview"]',
      'iframe[title*="preview"]',
      '[data-testid="preview-iframe"]',
      '[class*="preview-frame"]',
      '[class*="PreviewFrame"]',
      'iframe[src*="localhost"]',
      'iframe[src*="http"]'
    ];

    let previewFound = false;
    for (const selector of previewAreaSelectors) {
      const preview = page.locator(selector);
      if (await preview.count() > 0) {
        console.log(`✓ Found preview area with selector: ${selector}`);
        const src = await preview.getAttribute('src');
        console.log(`Preview src: ${src}`);
        previewFound = true;
        break;
      }
    }

    console.log(`Preview area found: ${previewFound}`);

    // Check for local server button
    const serverButtonSelectors = [
      'button:has-text("Start Server")',
      'button:has-text("시작")',
      '[data-testid="start-server"]',
      'button:has-text("Local Server")',
      'button:has-text("Preview Server")'
    ];

    let serverButtonFound = false;
    for (const selector of serverButtonSelectors) {
      const button = page.locator(selector);
      if (await button.count() > 0) {
        console.log(`✓ Found server button with selector: ${selector}`);
        serverButtonFound = true;
        break;
      }
    }

    console.log(`Server button found: ${serverButtonFound}`);
    await page.screenshot({ path: 'temp-ing/sidebar-edit-12-preview-final.png', fullPage: true });
  });

  test('Phase 6.5: Button click actions', async ({ page }) => {
    console.log('Starting button action test...');

    // Select a task
    await page.waitForSelector('text=/https?:\\/\\//', { timeout: 10000 });

    const completedTask = page.locator('div:has-text("https://"):has-text("completed")').first();
    if (await completedTask.count() > 0) {
      await completedTask.click();
    } else {
      await page.locator('text=/https:\\/\\//').first().locator('..').click();
    }

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/sidebar-edit-13-buttons-initial.png', fullPage: true });

    // Test each button action
    const buttonsToTest = [
      { name: 'Screenshot', selectors: ['button:has-text("Screenshot")', '[data-testid="screenshot-button"]'] },
      { name: 'Link Verify', selectors: ['button:has-text("Link Verify")', 'button:has-text("Verify Links")'] },
      { name: 'Redownload', selectors: ['button:has-text("Redownload")', '[data-testid="redownload-button"]'] }
    ];

    for (const { name, selectors } of buttonsToTest) {
      console.log(`\nTesting ${name} button...`);

      for (const selector of selectors) {
        const button = page.locator(selector);
        if (await button.count() > 0) {
          console.log(`Found ${name} button, clicking...`);
          await button.first().click();
          await page.waitForTimeout(1500);

          const screenshotName = name.toLowerCase().replace(/\s+/g, '-');
          await page.screenshot({
            path: `temp-ing/sidebar-edit-14-${screenshotName}-clicked.png`,
            fullPage: true
          });

          // Check for modal, dialog, or toast
          const feedbackSelectors = [
            '[role="dialog"]',
            '[role="alertdialog"]',
            '[class*="modal"]',
            '[class*="Modal"]',
            '[class*="toast"]',
            '[class*="Toast"]',
            '[class*="notification"]'
          ];

          let feedbackFound = false;
          for (const feedbackSelector of feedbackSelectors) {
            const feedback = page.locator(feedbackSelector);
            if (await feedback.count() > 0) {
              const text = await feedback.textContent();
              console.log(`${name} action feedback: ${text}`);
              feedbackFound = true;
              break;
            }
          }

          if (!feedbackFound) {
            console.log(`${name} button clicked but no feedback UI found`);
          }

          break;
        }
      }
    }

    await page.screenshot({ path: 'temp-ing/sidebar-edit-15-actions-complete.png', fullPage: true });
  });

  test('Phase 6.6: Full workflow verification', async ({ page }) => {
    console.log('Starting full workflow verification...');

    // 1. Initial state
    await page.waitForSelector('text=/https?:\\/\\//', { timeout: 10000 });
    await page.screenshot({ path: 'temp-ing/sidebar-edit-16-workflow-start.png', fullPage: true });

    // 2. Select task
    const completedTask = page.locator('div:has-text("https://"):has-text("completed")').first();
    if (await completedTask.count() > 0) {
      await completedTask.click();
    } else {
      await page.locator('text=/https:\\/\\//').first().locator('..').click();
    }

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/sidebar-edit-17-workflow-task-selected.png', fullPage: true });

    // 3. Check all UI elements
    const uiElements = {
      sidebar: false,
      files: false,
      edit: false,
      preview: false,
      screenshot: false,
      linkVerify: false,
      redownload: false,
      nextjs: false
    };

    // Sidebar check
    const sidebarSelectors = ['[data-testid="sidebar"]', '[class*="sidebar"]', 'aside'];
    for (const selector of sidebarSelectors) {
      if (await page.locator(selector).count() > 0) {
        uiElements.sidebar = true;
        break;
      }
    }

    // Files button
    if (await page.locator('button:has-text("Files"), [data-testid="files-button"]').count() > 0) {
      uiElements.files = true;
    }

    // Edit button
    if (await page.locator('button:has-text("Edit"), [data-testid="edit-button"]').count() > 0) {
      uiElements.edit = true;
    }

    // Preview button
    if (await page.locator('button:has-text("Preview"), [data-testid="preview-button"]').count() > 0) {
      uiElements.preview = true;
    }

    // Screenshot button
    if (await page.locator('button:has-text("Screenshot"), [data-testid="screenshot-button"]').count() > 0) {
      uiElements.screenshot = true;
    }

    // Link Verify button
    if (await page.locator('button:has-text("Link Verify"), button:has-text("Verify Links")').count() > 0) {
      uiElements.linkVerify = true;
    }

    // Redownload button
    if (await page.locator('button:has-text("Redownload"), [data-testid="redownload-button"]').count() > 0) {
      uiElements.redownload = true;
    }

    // Next.js button
    if (await page.locator('button:has-text("Next.js"), button:has-text("Migration")').count() > 0) {
      uiElements.nextjs = true;
    }

    console.log('\n=== UI Elements Summary ===');
    console.log('Sidebar:', uiElements.sidebar ? '✓' : '✗');
    console.log('Files button:', uiElements.files ? '✓' : '✗');
    console.log('Edit button:', uiElements.edit ? '✓' : '✗');
    console.log('Preview button:', uiElements.preview ? '✓' : '✗');
    console.log('Screenshot button:', uiElements.screenshot ? '✓' : '✗');
    console.log('Link Verify button:', uiElements.linkVerify ? '✓' : '✗');
    console.log('Redownload button:', uiElements.redownload ? '✓' : '✗');
    console.log('Next.js button:', uiElements.nextjs ? '✓' : '✗');
    console.log('========================\n');

    await page.screenshot({ path: 'temp-ing/sidebar-edit-18-workflow-complete.png', fullPage: true });

    // Calculate coverage
    const totalElements = Object.keys(uiElements).length;
    const foundElements = Object.values(uiElements).filter(v => v).length;
    const coverage = ((foundElements / totalElements) * 100).toFixed(1);

    console.log(`UI Coverage: ${foundElements}/${totalElements} (${coverage}%)`);
  });
});
