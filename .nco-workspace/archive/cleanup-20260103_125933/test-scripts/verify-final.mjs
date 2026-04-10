/**
 * Final verification of downloaded sites with ES Module fix
 */
import { chromium } from 'playwright';

const sites = [
  'dl-1766712598836-2uv9v0g',
  'dl-1766712813630-5z15lsc',
  'dl-1766712972976-ear1u2z',
  'dl-1766713143592-ev07wuz',
  'dl-1766801076354-21l9vmc', // Wallet (Framer site)
  'dl-1766806050482-rgenspa',
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const results = [];

  for (const taskId of sites) {
    const page = await browser.newPage();
    const errors = [];
    const failed = [];

    page.on('pageerror', err => errors.push(err.message.substring(0, 50)));
    page.on('requestfailed', r => {
      const url = r.url();
      if (!url.includes('favicon') && !url.includes('analytics')) {
        failed.push(url.substring(0, 60));
      }
    });

    try {
      await page.goto('http://localhost:6260/api/downloader/preview/' + taskId + '/index.html', {
        waitUntil: 'networkidle',
        timeout: 30000
      });
      await page.waitForTimeout(2000);

      const info = await page.evaluate(() => {
        const divs = document.querySelectorAll('div');
        const visibleDivs = [...divs].filter(d => d.offsetWidth > 0 && d.offsetHeight > 0);
        const text = document.body.innerText.trim();
        const imgs = document.querySelectorAll('img[src]');
        return {
          totalDivs: divs.length,
          visibleDivs: visibleDivs.length,
          images: imgs.length,
          textLength: text.length,
          preview: text.substring(0, 80).replace(/\n/g, ' ')
        };
      });

      results.push({
        taskId: taskId,
        status: info.textLength > 20 ? 'OK' : (info.visibleDivs > 5 ? 'PARTIAL' : 'BLANK'),
        divs: info.visibleDivs + '/' + info.totalDivs,
        imgs: info.images,
        errors: errors.length,
        failed: failed.length,
        preview: info.preview || '(empty)',
        failedUrls: failed.slice(0, 2)
      });
    } catch (e) {
      results.push({
        taskId: taskId,
        status: 'ERROR',
        error: e.message.substring(0, 50)
      });
    }

    await page.close();
  }

  await browser.close();

  console.log('\n=== FINAL VERIFICATION RESULTS ===\n');
  for (const r of results) {
    console.log('Task: ' + r.taskId);
    console.log('  Status: ' + r.status);
    if (r.divs) console.log('  Divs: ' + r.divs + ', Images: ' + r.imgs);
    if (r.errors) console.log('  JS Errors: ' + r.errors + ', Failed Resources: ' + r.failed);
    if (r.preview) console.log('  Preview: ' + r.preview.substring(0, 60) + '...');
    if (r.failedUrls && r.failedUrls.length > 0) {
      console.log('  Failed URLs: ');
      r.failedUrls.forEach(u => console.log('    - ' + u));
    }
    if (r.error) console.log('  Error: ' + r.error);
    console.log('');
  }

  const ok = results.filter(r => r.status === 'OK' || r.status === 'PARTIAL').length;
  console.log('Summary: ' + ok + '/' + results.length + ' sites working');
}

main().catch(console.error);
