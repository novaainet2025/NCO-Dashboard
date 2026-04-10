import { test, expect } from '@playwright/test';

test('Capture local preview scroll animations frame by frame', async ({ page }) => {
  const taskId = 'dl-1766655937657-w5dgmgt';
  const localUrl = `http://localhost:6260/api/downloader/preview?taskId=${taskId}`;

  console.log('=== Capturing Local Preview Scroll Animations ===\n');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(localUrl, { timeout: 30000, waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);

  // Capture at very small scroll increments to see the animation
  const scrollPositions = [
    0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900, 1000,
  ];

  for (let i = 0; i < scrollPositions.length; i++) {
    const pos = scrollPositions[i];

    // Scroll to position
    await page.evaluate((scrollPos) => {
      window.scrollTo({ top: scrollPos, behavior: 'instant' });
    }, pos);
    await page.waitForTimeout(300);

    // Capture element states
    const elementStates = await page.evaluate(() => {
      const results: any[] = [];

      // Find elements with animation styles
      const allElements = document.querySelectorAll(
        'h1, h2, h3, p, section, div[style*="transform"], div[style*="opacity"], [data-framer-appear-id]'
      );

      allElements.forEach((el, idx) => {
        if (idx > 30) return;
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        const inlineStyle = el.getAttribute('style') || '';

        // Only capture elements near viewport
        if (rect.top < window.innerHeight + 200 && rect.bottom > -200) {
          const opacity = parseFloat(style.opacity);
          const transform = style.transform;

          // Check if element has animation-related styles
          if (
            opacity < 1 ||
            transform !== 'none' ||
            inlineStyle.includes('opacity') ||
            inlineStyle.includes('transform')
          ) {
            results.push({
              tag: el.tagName,
              class: el.className?.toString().slice(0, 30) || '',
              top: Math.round(rect.top),
              opacity: opacity.toFixed(2),
              transform: transform !== 'none' ? transform.slice(0, 60) : 'none',
              inlineOpacity: inlineStyle.match(/opacity:\s*([0-9.]+)/)?.[1] || null,
              inlineTransform: inlineStyle.match(/transform:\s*([^;]+)/)?.[1]?.slice(0, 50) || null,
            });
          }
        }
      });

      return results;
    });

    console.log(`\n--- Scroll Position: ${pos}px ---`);
    if (elementStates.length > 0) {
      elementStates.forEach((el) => {
        console.log(
          `  ${el.tag} (top:${el.top}) opacity:${el.opacity} transform:${el.transform?.slice(0, 40)}`
        );
        if (el.inlineOpacity || el.inlineTransform) {
          console.log(`    inline: opacity=${el.inlineOpacity}, transform=${el.inlineTransform}`);
        }
      });
    } else {
      console.log('  No animated elements in view');
    }

    // Take screenshot
    await page.screenshot({
      path: `temp-ing/local-scroll-${String(pos).padStart(4, '0')}.png`,
      fullPage: false,
    });
  }

  console.log('\n=== Screenshots saved to temp-ing/local-scroll-*.png ===');
});
