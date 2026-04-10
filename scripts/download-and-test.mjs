/**
 * Direct Framer Site Download and Test
 * Uses Playwright to save page HTML and compare
 */
import { chromium } from 'playwright';
import fs from 'fs/promises';
import path from 'path';

const DOWNLOAD_DIR = '/mnt/d/NCO-Dashboard/downloads/test-viral-sma';
const SCREENSHOT_DIR = '/mnt/d/NCO-Dashboard/temp-ing';

async function main() {
  console.log('=== Direct Framer Download Test ===\n');
  
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  
  // 1. Load live site
  console.log('[1] Loading live site...');
  await page.goto('https://viral-sma.framer.website', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(3000);
  
  // Screenshot live
  await page.screenshot({ path: `${SCREENSHOT_DIR}/viral-LIVE.png`, fullPage: false });
  console.log('Live screenshot saved');
  
  // Get live H1 info
  const liveH1 = await page.evaluate(() => {
    const h1s = document.querySelectorAll('h1');
    let mainH1 = null;
    let maxFontSize = 0;
    h1s.forEach(h1 => {
      const fs = parseFloat(getComputedStyle(h1).fontSize);
      if (fs > maxFontSize) {
        maxFontSize = fs;
        mainH1 = h1;
      }
    });
    if (!mainH1) return null;
    const rect = mainH1.getBoundingClientRect();
    return {
      text: mainH1.textContent,
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      fontSize: getComputedStyle(mainH1).fontSize
    };
  });
  console.log('Live H1:', JSON.stringify(liveH1));
  
  // 2. Save HTML
  console.log('\n[2] Saving HTML...');
  await fs.mkdir(DOWNLOAD_DIR, { recursive: true });
  const html = await page.content();
  await fs.writeFile(path.join(DOWNLOAD_DIR, 'index.html'), html);
  console.log('HTML saved');
  
  await context.close();
  
  // 3. Start local server and test
  console.log('\n[3] Testing saved HTML...');
  
  // Kill old server on 9921
  const { exec } = await import('child_process');
  exec('lsof -ti:9921 | xargs -r kill 2>/dev/null');
  await new Promise(r => setTimeout(r, 1000));
  
  // Start new server
  const { spawn } = await import('child_process');
  const server = spawn('npx', ['serve', '-l', '9921', '-s', DOWNLOAD_DIR], {
    detached: true,
    stdio: 'ignore'
  });
  server.unref();
  await new Promise(r => setTimeout(r, 3000));
  
  // Test local
  const localContext = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const localPage = await localContext.newPage();
  
  try {
    await localPage.goto('http://localhost:9921', { waitUntil: 'networkidle', timeout: 30000 });
    await localPage.waitForTimeout(3000);
    
    // Screenshot local
    await localPage.screenshot({ path: `${SCREENSHOT_DIR}/viral-LOCAL-raw.png`, fullPage: false });
    console.log('Local screenshot saved');
    
    // Get local H1 info
    const localH1 = await localPage.evaluate(() => {
      const h1s = document.querySelectorAll('h1');
      let mainH1 = null;
      let maxFontSize = 0;
      h1s.forEach(h1 => {
        const fs = parseFloat(getComputedStyle(h1).fontSize);
        if (fs > maxFontSize) {
          maxFontSize = fs;
          mainH1 = h1;
        }
      });
      if (!mainH1) return null;
      const rect = mainH1.getBoundingClientRect();
      return {
        text: mainH1.textContent,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        fontSize: getComputedStyle(mainH1).fontSize
      };
    });
    console.log('Local H1:', JSON.stringify(localH1));
    
    // Compare
    console.log('\n=== COMPARISON ===');
    if (liveH1 && localH1) {
      console.log(`H1 Text:   LIVE="${liveH1.text}"  LOCAL="${localH1.text}"`);
      console.log(`H1 Width:  LIVE=${liveH1.width}px  LOCAL=${localH1.width}px`);
      console.log(`H1 Height: LIVE=${liveH1.height}px  LOCAL=${localH1.height}px`);
      console.log(`Font Size: LIVE=${liveH1.fontSize}  LOCAL=${localH1.fontSize}`);
      
      const widthDiff = Math.abs(liveH1.width - localH1.width);
      const heightDiff = Math.abs(liveH1.height - localH1.height);
      
      if (widthDiff > 100 || heightDiff > 50) {
        console.log(`\n❌ LAYOUT BROKEN: Dimension differences (w:${widthDiff}px, h:${heightDiff}px)`);
      } else {
        console.log(`\n✅ Layout looks similar`);
      }
    }
  } catch (e) {
    console.error('Local test error:', e.message);
  }
  
  await localContext.close();
  await browser.close();
  
  console.log('\nScreenshots:');
  console.log(`  ${SCREENSHOT_DIR}/viral-LIVE.png`);
  console.log(`  ${SCREENSHOT_DIR}/viral-LOCAL-raw.png`);
}

main().catch(console.error);
