import { chromium } from 'playwright';

const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing';

async function main() {
  console.log('=== Testing LOCAL Downloaded Site ===\n');
  
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  
  console.log('Loading local site...');
  await page.goto('http://localhost:9920', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3000);
  
  // Screenshot
  const shotPath = `${SCREENSHOT_DIR}/test-local-downloaded.png`;
  await page.screenshot({ path: shotPath, fullPage: false });
  console.log(`Screenshot: ${shotPath}`);
  
  // Analyze
  const info = await page.evaluate(() => {
    const title = document.title;
    const h1 = document.querySelector('h1');
    const allText = document.body?.innerText?.slice(0, 500);
    
    // Check for broken layout indicators
    const richTexts = document.querySelectorAll('[data-framer-component-type="RichTextContainer"]');
    const brokenLayouts = [];
    
    richTexts.forEach((rt, i) => {
      const rect = rt.getBoundingClientRect();
      const style = getComputedStyle(rt);
      if (rect.width < 50 && rect.height < 50) {
        brokenLayouts.push({
          index: i,
          width: rect.width,
          height: rect.height,
          text: rt.textContent?.slice(0, 30)
        });
      }
    });
    
    return {
      title,
      h1Text: h1?.textContent?.slice(0, 100),
      h1Width: h1 ? h1.getBoundingClientRect().width : 0,
      textPreview: allText,
      richTextCount: richTexts.length,
      brokenCount: brokenLayouts.length,
      brokenExamples: brokenLayouts.slice(0, 3)
    };
  });
  
  console.log('\nSite Info:');
  console.log('  Title:', info.title);
  console.log('  H1:', info.h1Text);
  console.log('  H1 Width:', info.h1Width);
  console.log('  RichText elements:', info.richTextCount);
  console.log('  Broken layouts:', info.brokenCount);
  
  if (info.brokenExamples?.length > 0) {
    console.log('\nBroken examples:');
    info.brokenExamples.forEach(ex => {
      console.log(`  - "${ex.text}" (${ex.width}x${ex.height}px)`);
    });
  }
  
  await context.close();
  await browser.close();
}

main().catch(console.error);
