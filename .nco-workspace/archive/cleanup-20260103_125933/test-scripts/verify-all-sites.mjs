/**
 * Final verification of all downloaded sites
 */
import { chromium } from 'playwright';

const sites = [
  { name: 'Pearl', taskId: 'dl-1766470073740-vnmxkz4' },
  { name: 'Viral-SMA', taskId: 'dl-1766474310698-q0p1beu' },
  { name: 'Cryptix', taskId: 'dl-1766472028298-rwfnr4g' },
  { name: 'Fizens', taskId: 'dl-1766474917181-d5yyipt' },
  { name: 'Unusually', taskId: 'dl-1766469620679-ylj0bvf' },
  { name: 'Vrtxs', taskId: 'dl-1766469490657-b5lrccw' },
  { name: 'Fitflow', taskId: 'dl-1766472790851-yyg5xw7' },
  { name: 'Wallet', taskId: 'dl-1766801076354-21l9vmc' },
];

async function main() {
  const browser = await chromium.launch({ headless: true });
  const results = [];

  for (const site of sites) {
    const page = await browser.newPage();
    const errors = [];
    const failed = [];

    page.on('pageerror', err => errors.push(err.message));
    page.on('requestfailed', r => {
      if (!r.url().includes('favicon')) {
        failed.push(r.url());
      }
    });

    try {
      await page.goto(`http://localhost:6260/api/downloader/preview?taskId=${site.taskId}`, {
        waitUntil: 'networkidle',
        timeout: 30000
      });
      await page.waitForTimeout(1500);

      const info = await page.evaluate(() => {
        const divs = document.querySelectorAll('div');
        const visibleDivs = [...divs].filter(d => d.offsetWidth > 0 && d.offsetHeight > 0);
        const text = document.body.innerText.trim().substring(0, 100);
        return {
          totalDivs: divs.length,
          visibleDivs: visibleDivs.length,
          hasText: text.length > 10,
          text: text || '(empty)'
        };
      });

      results.push({
        name: site.name,
        status: info.hasText ? 'OK' : 'BLANK',
        divs: `${info.visibleDivs}/${info.totalDivs}`,
        errors: errors.length,
        failed: failed.length,
        text: info.text.substring(0, 50)
      });
    } catch (e) {
      results.push({
        name: site.name,
        status: 'ERROR',
        error: e.message
      });
    }

    await page.close();
  }

  await browser.close();

  console.log('\n=== FINAL SITE VERIFICATION ===\n');
  console.log('Site         | Status | Divs     | Errors | Failed | Preview');
  console.log('-------------|--------|----------|--------|--------|--------');
  for (const r of results) {
    const status = (r.status || 'N/A').padEnd(6);
    const divs = (r.divs || 'N/A').padEnd(8);
    const errors = String(r.errors ?? 'N/A').padEnd(6);
    const failed = String(r.failed ?? 'N/A').padEnd(6);
    const text = (r.text || r.error || '').substring(0, 30);
    console.log(r.name.padEnd(12) + ' | ' + status + ' | ' + divs + ' | ' + errors + ' | ' + failed + ' | ' + text);
  }

  const working = results.filter(r => r.status === 'OK').length;
  console.log('\n' + working + '/' + results.length + ' sites rendering correctly');
}

main().catch(console.error);
