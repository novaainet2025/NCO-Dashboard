const { chromium } = require('playwright');

(async () => {
  console.log('Starting browser...');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const dir = '/mnt/d/NCO-Dashboard/temp-ing';
  
  try {
    // Test with 127.0.0.1 instead of localhost
    console.log('Testing bolt.diy on 127.0.0.1:6202...');
    await page.goto('http://127.0.0.1:6202', { waitUntil: 'networkidle', timeout: 60000 });
    console.log('Page loaded!');
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${dir}/bolt-test-1.png`, fullPage: true });
    console.log('Screenshot 1 saved');
    
    console.log('Testing Dashboard on 127.0.0.1:6260...');
    await page.goto('http://127.0.0.1:6260', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `${dir}/bolt-test-2-dashboard.png`, fullPage: true });
    console.log('Screenshot 2 saved');
    
    console.log('Done!');
  } catch (error) {
    console.error('Error:', error.message);
    await page.screenshot({ path: `${dir}/bolt-test-error.png` }).catch(() => {});
  } finally {
    await browser.close();
  }
})();
