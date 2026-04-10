import { test, expect } from '@playwright/test';

test('check IDE features in File Tree page', async ({ page }) => {
  const errors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });

  // File Tree 페이지로 이동
  await page.goto('http://localhost:5177/file-tree');
  await page.waitForTimeout(3000);

  // 스크린샷
  await page.screenshot({ path: '/tmp/nco-filetree.png', fullPage: true });

  console.log('=== File Tree Page ===');
  console.log('URL:', page.url());
  console.log('Title:', await page.title());

  // 페이지 내용 확인
  const content = await page.locator('body').textContent();
  console.log('Content preview:', content?.substring(0, 300));

  if (errors.length > 0) {
    console.log('\n=== Errors ===');
    errors.forEach((e) => console.log(e));
  }
});

test('check Terminal page', async ({ page }) => {
  await page.goto('http://localhost:5177/terminal');
  await page.waitForTimeout(2000);
  await page.screenshot({ path: '/tmp/nco-terminal.png', fullPage: true });

  console.log('=== Terminal Page ===');
  console.log('URL:', page.url());
});

test('check all available pages', async ({ page }) => {
  const pages = [
    'dashboard',
    'terminal',
    'task-master',
    'file-tree',
    'collaboration',
    'mcp',
    'skills',
  ];

  for (const pageName of pages) {
    await page.goto(`http://localhost:5177/${pageName}`);
    await page.waitForTimeout(1000);
    const title = await page.title();
    const hasContent = (await page.locator('#root').innerHTML()).length > 100;
    console.log(`${pageName}: ${hasContent ? 'OK' : 'EMPTY'} - ${title}`);
  }
});
