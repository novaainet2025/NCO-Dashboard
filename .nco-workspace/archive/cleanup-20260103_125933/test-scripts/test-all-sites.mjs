/**
 * Comprehensive Visual Comparison Test
 * Compares downloaded sites (preview) with original sites
 * Tests: images, CSS, JS, animations
 */
import { chromium } from 'playwright';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Unique sites to test (one taskId per unique baseUrl)
const SITES = [
  { taskId: 'dl-1766744933786-yarif7w', name: 'Pearl', url: 'https://pearl.framer.website' },
  { taskId: 'dl-1766745293024-78ms49i', name: 'Viral-SMA', url: 'https://viral-sma.framer.website' },
  { taskId: 'dl-1766745304228-krh0ton', name: 'Cryptix', url: 'https://cryptix.framer.website' },
  { taskId: 'dl-1766745339872-nx0tgtp', name: 'Fizens', url: 'https://fizens.framer.website' },
  { taskId: 'dl-1766748793895-7j9t4ki', name: 'Unusually', url: 'https://unusually.webflow.io' },
  { taskId: 'dl-1766748807020-n9ouzb4', name: 'Vrtxs', url: 'https://vrtxs.webflow.io' },
  { taskId: 'dl-1766801069136-y8zxwa5', name: 'Fitflow', url: 'https://fitflow-template.framer.website' },
  { taskId: 'dl-1766801076354-21l9vmc', name: 'Wallet', url: 'https://wallettemplate.framer.website' },
];

async function testAllSites() {
  console.log('='.repeat(70));
  console.log('COMPREHENSIVE VISUAL COMPARISON TEST');
  console.log('='.repeat(70) + '\n');

  const browser = await chromium.launch({ headless: true });
  const testDir = path.join(__dirname, 'temp-ing', 'site-comparison');
  if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });

  const results = [];

  for (const site of SITES) {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`Testing: ${site.name} (${site.url})`);
    console.log('='.repeat(60));

    const result = {
      name: site.name,
      taskId: site.taskId,
      originalUrl: site.url,
      preview: { loaded: 0, failed: 0, failedUrls: [] },
      original: { loaded: 0, failed: 0 },
      issues: [],
      screenshots: {}
    };

    try {
      // Test Preview
      console.log('\n[1] Testing Preview...');
      const previewCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
      const previewPage = await previewCtx.newPage();

      previewPage.on('response', r => {
        if (r.status() >= 200 && r.status() < 400) result.preview.loaded++;
        else {
          result.preview.failed++;
          if (result.preview.failedUrls.length < 5) result.preview.failedUrls.push(r.url().substring(0, 80));
        }
      });
      previewPage.on('requestfailed', r => {
        result.preview.failed++;
        if (result.preview.failedUrls.length < 5) result.preview.failedUrls.push(r.url().substring(0, 80));
      });

      const previewUrl = `http://localhost:6260/api/downloader/preview?taskId=${site.taskId}`;
      await previewPage.goto(previewUrl, { waitUntil: 'networkidle', timeout: 30000 });
      await previewPage.waitForTimeout(1000); // Wait for animations

      const previewScreenshot = path.join(testDir, `${site.name.toLowerCase()}-preview.png`);
      await previewPage.screenshot({ path: previewScreenshot, fullPage: false });
      result.screenshots.preview = previewScreenshot;

      // Check for visible images
      const previewImages = await previewPage.evaluate(() => {
        const imgs = document.querySelectorAll('img');
        let visible = 0, broken = 0;
        imgs.forEach(img => {
          if (img.complete && img.naturalHeight > 0) visible++;
          else broken++;
        });
        return { total: imgs.length, visible, broken };
      });

      // Check for animations/transitions
      const hasAnimations = await previewPage.evaluate(() => {
        const styles = Array.from(document.querySelectorAll('*')).slice(0, 100);
        return styles.some(el => {
          const cs = getComputedStyle(el);
          return cs.animation !== 'none' || cs.transition !== 'all 0s ease 0s';
        });
      });

      console.log(`    Resources: ${result.preview.loaded} loaded, ${result.preview.failed} failed`);
      console.log(`    Images: ${previewImages.visible}/${previewImages.total} visible`);
      console.log(`    Animations: ${hasAnimations ? 'Yes' : 'No'}`);

      if (previewImages.broken > 0) {
        result.issues.push(`${previewImages.broken} broken images`);
      }

      await previewCtx.close();

      // Test Original (quick check)
      console.log('\n[2] Testing Original (for comparison)...');
      try {
        const origCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
        const origPage = await origCtx.newPage();

        origPage.on('response', r => {
          if (r.status() >= 200 && r.status() < 400) result.original.loaded++;
          else result.original.failed++;
        });

        await origPage.goto(site.url, { waitUntil: 'networkidle', timeout: 30000 });
        await origPage.waitForTimeout(1000);

        const origScreenshot = path.join(testDir, `${site.name.toLowerCase()}-original.png`);
        await origPage.screenshot({ path: origScreenshot, fullPage: false });
        result.screenshots.original = origScreenshot;

        const origImages = await origPage.evaluate(() => {
          const imgs = document.querySelectorAll('img');
          let visible = 0;
          imgs.forEach(img => { if (img.complete && img.naturalHeight > 0) visible++; });
          return { total: imgs.length, visible };
        });

        console.log(`    Resources: ${result.original.loaded} loaded, ${result.original.failed} failed`);
        console.log(`    Images: ${origImages.visible}/${origImages.total} visible`);

        // Compare
        const imgDiff = Math.abs(previewImages.visible - origImages.visible);
        if (imgDiff > 2) {
          result.issues.push(`Image count differs by ${imgDiff} (preview: ${previewImages.visible}, original: ${origImages.visible})`);
        }

        await origCtx.close();
      } catch (origErr) {
        console.log(`    Original site error: ${origErr.message.substring(0, 50)}`);
        result.original.error = origErr.message.substring(0, 100);
      }

    } catch (err) {
      console.log(`    Error: ${err.message.substring(0, 100)}`);
      result.issues.push(`Test error: ${err.message.substring(0, 100)}`);
    }

    // Summary for this site
    console.log(`\n[Result] ${site.name}:`);
    console.log(`    Preview: ${result.preview.loaded} OK, ${result.preview.failed} failed`);
    if (result.issues.length > 0) {
      console.log(`    Issues: ${result.issues.join('; ')}`);
    } else {
      console.log(`    Issues: None`);
    }

    results.push(result);
  }

  await browser.close();

  // Final Summary
  console.log('\n' + '='.repeat(70));
  console.log('FINAL SUMMARY');
  console.log('='.repeat(70));
  console.log('\n| Site       | Preview OK | Failed | Issues |');
  console.log('|------------|------------|--------|--------|');
  for (const r of results) {
    const issueCount = r.issues.length;
    console.log(`| ${r.name.padEnd(10)} | ${String(r.preview.loaded).padStart(10)} | ${String(r.preview.failed).padStart(6)} | ${String(issueCount).padStart(6)} |`);
  }

  const totalFailed = results.reduce((sum, r) => sum + r.preview.failed, 0);
  const totalIssues = results.reduce((sum, r) => sum + r.issues.length, 0);
  console.log(`\nTotal: ${totalFailed} failed resources, ${totalIssues} issues\n`);

  // Save detailed report
  const reportPath = path.join(testDir, 'comparison-report.json');
  fs.writeFileSync(reportPath, JSON.stringify(results, null, 2));
  console.log(`Detailed report saved to: ${reportPath}`);

  // List all issues
  if (totalIssues > 0) {
    console.log('\nAll Issues:');
    for (const r of results) {
      if (r.issues.length > 0) {
        console.log(`  ${r.name}: ${r.issues.join('; ')}`);
      }
    }
  }

  console.log('\nScreenshots saved to:', testDir);
}

testAllSites().catch(e => { console.error(e); process.exit(1); });
