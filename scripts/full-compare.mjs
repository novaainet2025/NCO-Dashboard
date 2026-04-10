import { chromium } from 'playwright';

const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing';

async function analyzeSite(page, name) {
  // Wait for content
  await page.waitForTimeout(3000);
  
  // Screenshot
  const shotPath = `${SCREENSHOT_DIR}/compare-${name}.png`;
  await page.screenshot({ path: shotPath, fullPage: false });
  
  // Analyze structure
  const analysis = await page.evaluate(() => {
    // Find the main large heading
    const allH1 = document.querySelectorAll('h1');
    let mainH1 = null;
    let maxSize = 0;
    
    allH1.forEach(h1 => {
      const fontSize = parseFloat(getComputedStyle(h1).fontSize);
      if (fontSize > maxSize) {
        maxSize = fontSize;
        mainH1 = h1;
      }
    });
    
    if (!mainH1) return { error: 'No H1 found' };
    
    const rect = mainH1.getBoundingClientRect();
    const style = getComputedStyle(mainH1);
    
    // Check parent containers
    let parent = mainH1.parentElement;
    const parentChain = [];
    while (parent && parentChain.length < 5) {
      const ps = getComputedStyle(parent);
      parentChain.push({
        tag: parent.tagName,
        class: parent.className?.slice(0, 50),
        display: ps.display,
        width: ps.width,
        flexDirection: ps.flexDirection,
        alignItems: ps.alignItems
      });
      parent = parent.parentElement;
    }
    
    return {
      h1: {
        text: mainH1.textContent?.slice(0, 80),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        fontSize: style.fontSize,
        display: style.display,
        whiteSpace: style.whiteSpace
      },
      parentChain,
      bodyOverflow: getComputedStyle(document.body).overflow,
      htmlOverflow: getComputedStyle(document.documentElement).overflow
    };
  });
  
  return { shotPath, analysis };
}

async function main() {
  console.log('=== LIVE vs LOCAL Comparison ===\n');
  
  const browser = await chromium.launch({ headless: true });
  
  // Test LIVE
  console.log('[1] Testing LIVE site...');
  const liveContext = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const livePage = await liveContext.newPage();
  await livePage.goto('https://viral-sma.framer.website', { waitUntil: 'networkidle', timeout: 60000 });
  const liveResult = await analyzeSite(livePage, 'LIVE');
  console.log('LIVE:', JSON.stringify(liveResult.analysis, null, 2));
  await liveContext.close();
  
  // Test LOCAL
  console.log('\n[2] Testing LOCAL site...');
  const localContext = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const localPage = await localContext.newPage();
  await localPage.goto('http://localhost:9920', { waitUntil: 'networkidle', timeout: 60000 });
  const localResult = await analyzeSite(localPage, 'LOCAL');
  console.log('LOCAL:', JSON.stringify(localResult.analysis, null, 2));
  await localContext.close();
  
  await browser.close();
  
  // Compare
  console.log('\n=== COMPARISON ===');
  if (liveResult.analysis.h1 && localResult.analysis.h1) {
    console.log(`H1 Width:  LIVE=${liveResult.analysis.h1.width}px  LOCAL=${localResult.analysis.h1.width}px`);
    console.log(`H1 Height: LIVE=${liveResult.analysis.h1.height}px  LOCAL=${localResult.analysis.h1.height}px`);
    console.log(`Font Size: LIVE=${liveResult.analysis.h1.fontSize}  LOCAL=${localResult.analysis.h1.fontSize}`);
    
    const widthDiff = Math.abs(liveResult.analysis.h1.width - localResult.analysis.h1.width);
    if (widthDiff > 50) {
      console.log(`\n❌ LAYOUT BROKEN: Width difference of ${widthDiff}px`);
    } else {
      console.log(`\n✅ Layout looks similar`);
    }
  }
  
  console.log(`\nScreenshots saved:\n  ${liveResult.shotPath}\n  ${localResult.shotPath}`);
}

main().catch(console.error);
