/**
 * Framer Site Full Verification Test
 *
 * Tests:
 * 1. Scroll animations
 * 2. All navigation links
 * 3. Console errors
 * 4. JS execution
 */
import { test, expect } from '@playwright/test';

test.describe('Framer Site Full Verification', () => {
  const taskId = 'dl-1766487349509-4y80d7i';
  const previewUrl = `http://localhost:6260/api/downloader/preview?taskId=${taskId}`;

  test('check console errors and JS execution', async ({ page }) => {
    const consoleErrors: string[] = [];
    const consoleWarnings: string[] = [];
    const jsErrors: string[] = [];

    page.on('console', msg => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      } else if (msg.type() === 'warning') {
        consoleWarnings.push(msg.text());
      }
    });

    page.on('pageerror', error => {
      jsErrors.push(error.message);
    });

    await page.goto(previewUrl);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    console.log('\n=== Console Errors ===');
    if (consoleErrors.length > 0) {
      consoleErrors.forEach(e => console.log('ERROR:', e));
    } else {
      console.log('No console errors');
    }

    console.log('\n=== JS Errors ===');
    if (jsErrors.length > 0) {
      jsErrors.forEach(e => console.log('JS ERROR:', e));
    } else {
      console.log('No JS errors');
    }

    console.log('\n=== Console Warnings ===');
    if (consoleWarnings.length > 0) {
      consoleWarnings.slice(0, 10).forEach(w => console.log('WARN:', w));
    }

    await page.screenshot({ path: 'temp-ing/framer-test-initial.png' });
  });

  test('verify scroll animations work', async ({ page }) => {
    await page.goto(previewUrl);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take screenshot at top
    await page.screenshot({ path: 'temp-ing/framer-scroll-1-top.png' });

    // Get initial computed styles of elements below fold
    const getElementStates = async () => {
      return await page.evaluate(() => {
        const results: any[] = [];

        // Find all elements that might be animated
        const selectors = [
          '[data-framer-appear-id]',
          '[data-framer-name]',
          '.framer-1234', // Generic framer class pattern
          'section',
          'h1, h2, h3',
          '[style*="opacity"]',
          '[style*="transform"]'
        ];

        for (const selector of selectors) {
          const elements = document.querySelectorAll(selector);
          elements.forEach((el, i) => {
            const rect = el.getBoundingClientRect();
            const styles = getComputedStyle(el);
            if (rect.top > 500) { // Elements below fold
              results.push({
                selector,
                index: i,
                top: rect.top,
                opacity: styles.opacity,
                transform: styles.transform,
                visibility: styles.visibility
              });
            }
          });
        }
        return results.slice(0, 20); // Limit to 20 elements
      });
    };

    const beforeScroll = await getElementStates();
    console.log('\n=== Before Scroll (elements below fold) ===');
    console.log(JSON.stringify(beforeScroll.slice(0, 5), null, 2));

    // Scroll down slowly to trigger animations
    for (let i = 0; i < 5; i++) {
      await page.evaluate((scrollY) => {
        window.scrollTo({ top: scrollY, behavior: 'smooth' });
      }, (i + 1) * 400);
      await page.waitForTimeout(500);
    }

    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/framer-scroll-2-middle.png' });

    const afterScroll = await getElementStates();
    console.log('\n=== After Scroll ===');
    console.log(JSON.stringify(afterScroll.slice(0, 5), null, 2));

    // Scroll to bottom
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/framer-scroll-3-bottom.png' });

    // Check if any opacity values changed (indication of animation)
    const hasAnimationChange = beforeScroll.some((before, i) => {
      const after = afterScroll[i];
      if (!after) return false;
      return before.opacity !== after.opacity || before.transform !== after.transform;
    });

    console.log('\n=== Animation Detection ===');
    console.log('Elements with animation state change:', hasAnimationChange);
  });

  test('verify all navigation links', async ({ page }) => {
    await page.goto(previewUrl);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Get all links
    const links = await page.evaluate(() => {
      const allLinks = document.querySelectorAll('a[href]');
      return Array.from(allLinks).map(a => ({
        href: a.getAttribute('href'),
        text: a.textContent?.trim().substring(0, 50),
        isInternal: a.getAttribute('href')?.startsWith('/') ||
                    a.getAttribute('href')?.startsWith('#') ||
                    a.getAttribute('href')?.startsWith('./'),
        isExternal: a.getAttribute('href')?.startsWith('http')
      }));
    });

    console.log('\n=== All Links Found ===');
    console.log(`Total links: ${links.length}`);

    const internalLinks = links.filter(l => l.isInternal);
    const externalLinks = links.filter(l => l.isExternal);
    const hashLinks = links.filter(l => l.href?.startsWith('#'));

    console.log(`Internal links: ${internalLinks.length}`);
    console.log(`External links: ${externalLinks.length}`);
    console.log(`Hash links: ${hashLinks.length}`);

    console.log('\n=== Link Details ===');
    links.forEach(l => {
      console.log(`  ${l.href} - "${l.text}"`);
    });

    // Test clicking internal/hash links
    console.log('\n=== Testing Hash Links ===');
    for (const link of hashLinks.slice(0, 5)) {
      if (link.href && link.href !== '#') {
        try {
          const linkElement = await page.locator(`a[href="${link.href}"]`).first();
          if (await linkElement.isVisible()) {
            await linkElement.click();
            await page.waitForTimeout(500);
            const scrollY = await page.evaluate(() => window.scrollY);
            console.log(`  Clicked ${link.href} -> scrollY: ${scrollY}`);
          }
        } catch (e) {
          console.log(`  Failed to click ${link.href}: ${e}`);
        }
      }
    }

    // Test navigation menu links
    console.log('\n=== Testing Navigation Menu ===');
    const navLinks = await page.locator('nav a, header a').all();
    for (const navLink of navLinks.slice(0, 10)) {
      const href = await navLink.getAttribute('href');
      const text = await navLink.textContent();
      console.log(`  Nav link: ${href} - "${text?.trim()}"`);
    }
  });

  test('compare with original site animations', async ({ browser }) => {
    // Test original site
    const originalContext = await browser.newContext();
    const originalPage = await originalContext.newPage();

    console.log('\n=== Testing Original Site ===');
    await originalPage.goto('https://cryptix.framer.website/', { waitUntil: 'networkidle' });
    await originalPage.waitForTimeout(2000);

    // Check for Framer motion elements on original
    const originalAnimatedElements = await originalPage.evaluate(() => {
      return {
        framerAppearId: document.querySelectorAll('[data-framer-appear-id]').length,
        framerName: document.querySelectorAll('[data-framer-name]').length,
        withOpacity: document.querySelectorAll('[style*="opacity"]').length,
        withTransform: document.querySelectorAll('[style*="transform"]').length
      };
    });
    console.log('Original site animated elements:', originalAnimatedElements);

    await originalPage.screenshot({ path: 'temp-ing/framer-original-initial.png' });

    // Scroll on original
    await originalPage.evaluate(() => window.scrollTo({ top: 800, behavior: 'smooth' }));
    await originalPage.waitForTimeout(1500);
    await originalPage.screenshot({ path: 'temp-ing/framer-original-scrolled.png' });

    await originalContext.close();

    // Test downloaded site
    const downloadedContext = await browser.newContext();
    const downloadedPage = await downloadedContext.newPage();

    console.log('\n=== Testing Downloaded Site ===');
    await downloadedPage.goto(previewUrl, { waitUntil: 'networkidle' });
    await downloadedPage.waitForTimeout(2000);

    const downloadedAnimatedElements = await downloadedPage.evaluate(() => {
      return {
        framerAppearId: document.querySelectorAll('[data-framer-appear-id]').length,
        framerName: document.querySelectorAll('[data-framer-name]').length,
        withOpacity: document.querySelectorAll('[style*="opacity"]').length,
        withTransform: document.querySelectorAll('[style*="transform"]').length
      };
    });
    console.log('Downloaded site animated elements:', downloadedAnimatedElements);

    await downloadedPage.screenshot({ path: 'temp-ing/framer-downloaded-initial.png' });

    // Scroll on downloaded
    await downloadedPage.evaluate(() => window.scrollTo({ top: 800, behavior: 'smooth' }));
    await downloadedPage.waitForTimeout(1500);
    await downloadedPage.screenshot({ path: 'temp-ing/framer-downloaded-scrolled.png' });

    await downloadedContext.close();

    console.log('\n=== Comparison ===');
    console.log('Original framer-appear-id:', originalAnimatedElements.framerAppearId);
    console.log('Downloaded framer-appear-id:', downloadedAnimatedElements.framerAppearId);
  });

  test('check if Framer motion is initialized', async ({ page }) => {
    await page.goto(previewUrl);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    const framerState = await page.evaluate(() => {
      const win = window as any;
      return {
        // Check for Framer globals
        hasFramer: typeof win.Framer !== 'undefined',
        hasReact: typeof win.React !== 'undefined',
        hasMotion: typeof win.__framer_importFromPackage__ !== 'undefined',

        // Check for motion elements
        motionDivs: document.querySelectorAll('[data-framer-component-type="Motion"]').length,
        framerAppearIds: document.querySelectorAll('[data-framer-appear-id]').length,

        // Check for event listeners (rough check)
        bodyHasClickHandler: typeof (document.body as any).onclick === 'function',

        // Check if any IntersectionObserver is active
        hasIntersectionObserver: typeof IntersectionObserver !== 'undefined',

        // Check for scroll event listeners on document
        documentScrollListeners: (window as any).__framer_scroll_listeners || 'unknown'
      };
    });

    console.log('\n=== Framer State ===');
    console.log(JSON.stringify(framerState, null, 2));

    // Check if scripts executed
    const scriptExecution = await page.evaluate(() => {
      const scripts = document.querySelectorAll('script[type="module"]');
      return Array.from(scripts).map(s => ({
        src: s.getAttribute('src')?.substring(0, 50),
        hasContent: !!s.textContent
      }));
    });

    console.log('\n=== Module Scripts ===');
    console.log(JSON.stringify(scriptExecution, null, 2));
  });
});
