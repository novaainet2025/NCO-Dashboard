import { chromium } from 'playwright';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

  const errors = [];

  page.on('console', msg => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (text.includes('CSP') || text.includes('worker') || text.includes('blob')) {
        errors.push('[CSP] ' + text.substring(0, 150));
      }
    }
  });

  try {
    await page.goto('http://localhost:6260/web-downloader', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(5000);

    // Debug: take initial screenshot
    await page.screenshot({ path: '/mnt/d/NCO-Dashboard/temp-ing/preview-editor-init.png' });
    console.log('Initial page loaded');

    // First, select a completed task from the list
    // Look for task rows with "completed" status
    const taskRow = page.locator('text=completed').first();
    if (await taskRow.count() > 0) {
      await taskRow.click();
      console.log('Clicked on completed task');
      await page.waitForTimeout(2000);
    } else {
      // Try clicking on any task in the list
      const anyTask = page.locator('[class*="cursor-pointer"]:has-text("https://")').first();
      if (await anyTask.count() > 0) {
        await anyTask.click();
        console.log('Clicked on task row');
        await page.waitForTimeout(2000);
      }
    }

    // Now click the "편집" button (Wand2 icon) to open PreviewEditor
    // Title: "요소 선택 및 편집, 스킬 추출"
    const editAdvancedBtn = page.locator('button[title="요소 선택 및 편집, 스킬 추출"]').first();
    if (await editAdvancedBtn.count() > 0) {
      await editAdvancedBtn.click();
      console.log('Clicked 편집 (Advanced Editor) button');
    } else {
      // Fallback: try any button with 편집 text in task detail
      const editBtn = page.locator('button:has-text("편집")').first();
      if (await editBtn.count() > 0) {
        await editBtn.click();
        console.log('Clicked 편집 button');
      } else {
        console.log('Edit button not found');
        // Debug: list available buttons
        const allTitles = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('button[title]'))
            .map(b => b.getAttribute('title'))
            .slice(0, 20);
        });
        console.log('Available button titles:', allTitles.join(' | '));
      }
    }

    await page.waitForTimeout(5000);  // Wait for PreviewEditor to load

    // Take intermediate screenshot to see current state
    await page.screenshot({ path: '/mnt/d/NCO-Dashboard/temp-ing/preview-editor-00.png' });
    console.log('Intermediate screenshot saved');

    // Let's search for the view mode buttons in the entire page with more detailed query
    const viewModeSection = await page.evaluate(() => {
      // Look for text containing 미리보기, 분할, 코드 in buttons
      const allBtns = Array.from(document.querySelectorAll('button'));
      const viewBtns = allBtns.filter(b => {
        const text = b.textContent || '';
        return text.includes('분할') || text.includes('미리보기') && text.length < 20;
      });
      return viewBtns.map(b => ({ text: b.textContent?.trim(), title: b.getAttribute('title'), classes: b.className.slice(0, 50) }));
    });
    console.log('View buttons search:', JSON.stringify(viewModeSection, null, 2));

    // Try clicking by finding button that contains both icon class and text
    // The buttons have structure: <button><svg/> 분할</button>
    const splitBtn = page.getByRole('button', { name: /분할/ }).first();
    if (await splitBtn.count() > 0) {
      await splitBtn.click({ force: true });
      console.log('Clicked 분할 button via role');
      await page.waitForTimeout(5000);
    } else {
      // Try clicking any button containing "코드" in its visible text
      const codeBtn = page.getByRole('button', { name: /코드/ }).first();
      if (await codeBtn.count() > 0) {
        await codeBtn.click({ force: true });
        console.log('Clicked 코드 button via role');
        await page.waitForTimeout(5000);
      } else {
        console.log('Could not find view mode buttons');
      }
    }

    // Take screenshot after switching view
    await page.screenshot({ path: '/mnt/d/NCO-Dashboard/temp-ing/preview-editor-01.png' });
    console.log('Screenshot: temp-ing/preview-editor-01.png');

    // Check page state
    const pageState = await page.evaluate(() => {
      const hasMonaco = document.querySelector('.monaco-editor') !== null;
      const hasLoadingEditor = document.body.innerText.includes('Loading Editor');
      const hasPreviewIframe = document.querySelector('iframe[src*="preview"]') !== null;
      const htmlTab = document.body.innerText.includes('HTML');
      const cssTab = document.body.innerText.includes('CSS');
      return { hasMonaco, hasLoadingEditor, hasPreviewIframe, htmlTab, cssTab };
    });
    console.log('Page state:', JSON.stringify(pageState, null, 2));

    if (errors.length > 0) {
      console.log('\nCSP Errors:');
      errors.forEach(e => console.log('  -', e));
    } else {
      console.log('\nNo CSP errors!');
    }

  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await browser.close();
  }
}

main();
