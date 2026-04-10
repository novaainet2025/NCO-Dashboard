/**
 * Debug Wallet site issue
 */
import { chromium } from 'playwright';

const TASK_ID = 'dl-1766801076354-21l9vmc';
const PREVIEW_URL = `http://localhost:6260/api/downloader/preview?taskId=${TASK_ID}`;

async function debugWallet() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  // Collect console logs
  const logs = [];
  page.on('console', msg => logs.push({ type: msg.type(), text: msg.text() }));

  // Collect errors
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));

  // Track failed resources
  const failed = [];
  page.on('requestfailed', r => failed.push({ url: r.url(), error: r.failure()?.errorText }));

  console.log('Loading Wallet preview...\n');
  await page.goto(PREVIEW_URL, { waitUntil: 'networkidle', timeout: 30000 });
  await page.waitForTimeout(2000);

  // Check page content
  const bodyContent = await page.evaluate(() => {
    const body = document.body;
    return {
      innerHTML: body.innerHTML.substring(0, 500),
      childCount: body.children.length,
      firstChild: body.firstElementChild?.tagName,
      hasMain: !!document.querySelector('#main'),
      mainContent: document.querySelector('#main')?.innerHTML?.substring(0, 200),
      visibleText: body.innerText.substring(0, 200),
      hiddenElements: Array.from(document.querySelectorAll('[style*="display: none"], [style*="opacity: 0"]')).length,
      preloaderVisible: document.querySelector('[data-framer-name="Preloader"]')?.style?.display,
    };
  });

  console.log('=== Page Content Analysis ===');
  console.log('Body child count:', bodyContent.childCount);
  console.log('First child tag:', bodyContent.firstChild);
  console.log('Has #main:', bodyContent.hasMain);
  console.log('Hidden elements:', bodyContent.hiddenElements);
  console.log('Preloader display:', bodyContent.preloaderVisible);
  console.log('\nVisible text:', bodyContent.visibleText || '(empty)');

  console.log('\n=== Console Logs ===');
  logs.filter(l => l.type === 'error' || l.text.includes('NCO')).forEach(l =>
    console.log(`[${l.type}] ${l.text.substring(0, 100)}`)
  );

  console.log('\n=== Page Errors ===');
  errors.slice(0, 5).forEach(e => console.log(e.substring(0, 100)));

  console.log('\n=== Failed Resources ===');
  failed.slice(0, 5).forEach(f => console.log(`${f.error}: ${f.url.substring(0, 80)}`));

  // Check CSS display rules
  const cssIssues = await page.evaluate(() => {
    const main = document.querySelector('#main');
    if (!main) return 'No #main element';
    const style = getComputedStyle(main);
    return {
      display: style.display,
      visibility: style.visibility,
      opacity: style.opacity,
      overflow: style.overflow,
      height: style.height,
    };
  });
  console.log('\n=== #main styles ===', cssIssues);

  // Framer content analysis
  const framerInfo = await page.evaluate(() => {
    const framerEls = document.querySelectorAll('[data-framer-component-type], [class*="framer-"]');
    const allDivs = document.querySelectorAll('div');
    const visibleDivs = [...allDivs].filter(d => d.offsetWidth > 0 && d.offsetHeight > 0);
    return {
      framerElements: framerEls.length,
      totalDivs: allDivs.length,
      visibleDivs: visibleDivs.length,
      firstFramer: framerEls[0]?.outerHTML?.substring(0, 200),
      bodyChildren: [...document.body.children].map(c => c.tagName).join(', ')
    };
  });
  console.log('\n=== Framer Analysis ===');
  console.log('Framer elements:', framerInfo.framerElements);
  console.log('Total divs:', framerInfo.totalDivs);
  console.log('Visible divs:', framerInfo.visibleDivs);
  console.log('Body children:', framerInfo.bodyChildren);
  console.log('First framer:', framerInfo.firstFramer);

  // Take screenshot
  await page.screenshot({ path: 'temp-ing/wallet-debug.png', fullPage: true });
  console.log('\nScreenshot saved to temp-ing/wallet-debug.png');

  await browser.close();
}

debugWallet().catch(console.error);
