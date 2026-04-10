import { chromium } from 'playwright';

const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing';

async function main() {
  console.log('=== Fresh Comparison Test ===\n');
  
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 }
  });
  const page = await context.newPage();
  
  // Live site
  console.log('Loading live site: viral-sma.framer.website');
  await page.goto('https://viral-sma.framer.website', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3000);
  
  await page.screenshot({ path: `${SCREENSHOT_DIR}/compare-viral-sma-LIVE.png`, fullPage: false });
  console.log('Live screenshot saved');
  
  // Get live H1 dimensions
  const liveH1 = await page.evaluate(() => {
    const h1 = document.querySelector('h1');
    if (!h1) return null;
    const rect = h1.getBoundingClientRect();
    return {
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      text: h1.textContent?.slice(0, 50),
      fontSize: getComputedStyle(h1).fontSize
    };
  });
  console.log('Live H1:', JSON.stringify(liveH1, null, 2));
  
  // Check how Framer renders text
  const framerInfo = await page.evaluate(() => {
    const richText = document.querySelector('[data-framer-component-type="RichTextContainer"]');
    const framerText = document.querySelector('.framer-text');
    const spans = document.querySelectorAll('.framer-text span');
    
    return {
      richTextCount: document.querySelectorAll('[data-framer-component-type="RichTextContainer"]').length,
      framerTextCount: document.querySelectorAll('.framer-text').length,
      spanCount: spans.length,
      richTextStyle: richText ? {
        display: getComputedStyle(richText).display,
        width: getComputedStyle(richText).width,
        position: getComputedStyle(richText).position
      } : null,
      framerTextStyle: framerText ? {
        display: getComputedStyle(framerText).display,
        width: getComputedStyle(framerText).width,
        whiteSpace: getComputedStyle(framerText).whiteSpace
      } : null,
      firstSpanStyle: spans[0] ? {
        display: getComputedStyle(spans[0]).display,
        position: getComputedStyle(spans[0]).position
      } : null
    };
  });
  console.log('Framer structure:', JSON.stringify(framerInfo, null, 2));
  
  await context.close();
  await browser.close();
  
  console.log('\nDone!');
}

main().catch(console.error);
