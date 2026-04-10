import { test } from '@playwright/test';

const ORIGINAL_URL = 'https://cryptix.framer.website';
const DOWNLOADED_DIR = '/mnt/d/NCO-Dashboard/downloads/dl-1766722124548-3qn35o3';

test('링크 차이점 상세 분석', async ({ browser }) => {
  const context = await browser.newContext();

  const originalPage = await context.newPage();
  await originalPage.goto(ORIGINAL_URL, { waitUntil: 'networkidle', timeout: 60000 });

  const localPort = 9877;
  const { spawn } = await import('child_process');
  const server = spawn(
    'npx',
    ['http-server', DOWNLOADED_DIR, '-p', String(localPort), '-c-1', '--cors'],
    {
      detached: true,
      stdio: 'ignore',
    }
  );
  server.unref();
  await new Promise((r) => setTimeout(r, 3000));

  const downloadedPage = await context.newPage();
  await downloadedPage.goto('http://localhost:' + localPort, {
    waitUntil: 'networkidle',
    timeout: 60000,
  });

  const originalLinks = await originalPage.evaluate(() => {
    return Array.from(document.querySelectorAll('a')).map((a) => ({
      href: a.getAttribute('href'),
      text: (a.textContent || '').trim().substring(0, 50),
    }));
  });

  const downloadedLinks = await downloadedPage.evaluate(() => {
    return Array.from(document.querySelectorAll('a')).map((a) => ({
      href: a.getAttribute('href'),
      text: (a.textContent || '').trim().substring(0, 50),
    }));
  });

  console.log('\n=== 원본 링크 (' + originalLinks.length + '개) ===');
  originalLinks.forEach((l, i) => console.log(i + 1 + '. ' + l.href));

  console.log('\n=== 다운로드 링크 (' + downloadedLinks.length + '개) ===');
  downloadedLinks.forEach((l, i) => console.log(i + 1 + '. ' + l.href));

  const origHrefs = originalLinks.map((l) => l.href);
  const downHrefs = downloadedLinks.map((l) => l.href);

  const missing = origHrefs.filter((h) => !downHrefs.includes(h));
  const extra = downHrefs.filter((h) => !origHrefs.includes(h));

  console.log('\n=== 누락된 링크 ===');
  missing.forEach((h) => console.log('  - ' + h));

  console.log('\n=== 추가된 링크 ===');
  extra.forEach((h) => console.log('  - ' + h));

  try {
    const { execSync } = await import('child_process');
    execSync('kill $(lsof -t -i:' + localPort + ') 2>/dev/null || true');
  } catch (e) {}

  await context.close();
});
