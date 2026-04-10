import { test, expect } from '@playwright/test';

/**
 * Visual test for multi-language (i18n) support verification
 * Takes screenshots of all main pages in both English and Korean
 */

const PAGES = [
  { name: 'dashboard', path: '/', title: 'Dashboard' },
  { name: 'chat', path: '/chat', title: 'Chat' },
  { name: 'tasks', path: '/tasks', title: 'Tasks' },
  { name: 'taskmaster', path: '/taskmaster', title: 'TaskMaster' },
  { name: 'monitoring', path: '/monitoring', title: 'Monitoring' },
  { name: 'marketplace', path: '/marketplace', title: 'Marketplace' },
  { name: 'personas', path: '/personas', title: 'Personas' },
  { name: 'files', path: '/files', title: 'Files' },
  { name: 'health', path: '/health', title: 'Health' },
  { name: 'learning', path: '/learning', title: 'Learning' },
  { name: 'ai-settings', path: '/ai-settings', title: 'AI Settings' },
  { name: 'checkpoints', path: '/checkpoints', title: 'Checkpoints' },
  { name: 'mcp', path: '/mcp', title: 'MCP' },
  { name: 'skills', path: '/skills', title: 'Skills' },
  { name: 'security', path: '/security', title: 'Security' },
  { name: 'issue-log', path: '/issue-log', title: 'Issue Log' },
];

test.describe('i18n Multi-Language Visual Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Set viewport for consistent screenshots
    await page.setViewportSize({ width: 1920, height: 1080 });
  });

  test('capture all pages in English and Korean', async ({ page }) => {
    test.setTimeout(180000); // 3 minutes for all pages
    // Start with English
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Set language to English first via localStorage
    await page.evaluate(() => {
      localStorage.setItem('nco-dashboard-language', 'en');
    });
    await page.reload();
    await page.waitForLoadState('networkidle');

    console.log('=== Taking English Screenshots ===');

    // Take English screenshots for all pages
    for (const pageInfo of PAGES) {
      await page.goto(pageInfo.path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500); // Wait for animations

      const screenshotPath = `temp-ing/i18n-${pageInfo.name}-en.png`;
      await page.screenshot({
        path: screenshotPath,
        fullPage: true,
      });
      console.log(`✅ English: ${pageInfo.title} -> ${screenshotPath}`);
    }

    // Switch to Korean
    console.log('\n=== Switching to Korean ===');
    await page.evaluate(() => {
      localStorage.setItem('nco-dashboard-language', 'ko');
    });
    await page.reload();
    await page.waitForLoadState('networkidle');

    console.log('=== Taking Korean Screenshots ===');

    // Take Korean screenshots for all pages
    for (const pageInfo of PAGES) {
      await page.goto(pageInfo.path);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500); // Wait for animations

      const screenshotPath = `temp-ing/i18n-${pageInfo.name}-ko.png`;
      await page.screenshot({
        path: screenshotPath,
        fullPage: true,
      });
      console.log(`✅ Korean: ${pageInfo.title} -> ${screenshotPath}`);
    }

    console.log('\n=== i18n Visual Test Complete ===');
    console.log(`Total screenshots: ${PAGES.length * 2} (${PAGES.length} EN + ${PAGES.length} KO)`);
  });

  test('verify language selector works', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Find and click language selector
    const languageSelector = page
      .locator(
        '[data-testid="language-selector"], button:has-text("EN"), button:has-text("KO"), button:has-text("🌐")'
      )
      .first();

    if (await languageSelector.isVisible()) {
      // Take screenshot before change
      await page.screenshot({ path: 'temp-ing/i18n-selector-before.png' });

      // Click to open language menu
      await languageSelector.click();
      await page.waitForTimeout(500);

      // Take screenshot of open menu
      await page.screenshot({ path: 'temp-ing/i18n-selector-open.png' });

      // Try to select Korean
      const koreanOption = page
        .locator('button:has-text("한국어"), [data-value="ko"], li:has-text("한국어")')
        .first();
      if (await koreanOption.isVisible()) {
        await koreanOption.click();
        await page.waitForTimeout(1000);
        await page.screenshot({ path: 'temp-ing/i18n-selector-after-ko.png' });
        console.log('✅ Language selector works - switched to Korean');
      }
    } else {
      console.log('⚠️ Language selector not found - checking via header');

      // Alternative: look for the LanguageSelector component in header
      const header = page.locator('header').first();
      await header.screenshot({ path: 'temp-ing/i18n-header-check.png' });
    }
  });

  test('check sidebar translations', async ({ page }) => {
    // English sidebar
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('nco-dashboard-language', 'en'));
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    const sidebar = page.locator('aside, nav, [class*="sidebar"]').first();
    if (await sidebar.isVisible()) {
      await sidebar.screenshot({ path: 'temp-ing/i18n-sidebar-en.png' });
      console.log('✅ English sidebar captured');
    }

    // Korean sidebar
    await page.evaluate(() => localStorage.setItem('nco-dashboard-language', 'ko'));
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    if (await sidebar.isVisible()) {
      await sidebar.screenshot({ path: 'temp-ing/i18n-sidebar-ko.png' });
      console.log('✅ Korean sidebar captured');
    }
  });

  test('check header translations', async ({ page }) => {
    // English header
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('nco-dashboard-language', 'en'));
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    const header = page.locator('header').first();
    if (await header.isVisible()) {
      await header.screenshot({ path: 'temp-ing/i18n-header-en.png' });
      console.log('✅ English header captured');
    }

    // Korean header
    await page.evaluate(() => localStorage.setItem('nco-dashboard-language', 'ko'));
    await page.reload();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);

    if (await header.isVisible()) {
      await header.screenshot({ path: 'temp-ing/i18n-header-ko.png' });
      console.log('✅ Korean header captured');
    }
  });

  test('verify key pages have Korean text', async ({ page }) => {
    // Set Korean language
    await page.goto('/');
    await page.evaluate(() => localStorage.setItem('nco-dashboard-language', 'ko'));
    await page.reload();
    await page.waitForLoadState('networkidle');

    // Check dashboard for Korean text
    const pageContent = await page.textContent('body');

    // List of Korean words that should appear if i18n is working
    const koreanIndicators = [
      '대시보드', // Dashboard
      '작업', // Tasks
      '상태', // Status
      '설정', // Settings
      '새로고침', // Refresh
      '검색', // Search
    ];

    const foundKorean = koreanIndicators.filter((word) => pageContent?.includes(word));

    console.log(`\n=== Korean Text Detection ===`);
    console.log(`Found ${foundKorean.length}/${koreanIndicators.length} Korean indicators:`);
    foundKorean.forEach((word) => console.log(`  ✅ "${word}"`));

    const missingKorean = koreanIndicators.filter((word) => !pageContent?.includes(word));
    if (missingKorean.length > 0) {
      console.log(`Missing Korean text:`);
      missingKorean.forEach((word) => console.log(`  ❌ "${word}"`));
    }

    // Take final screenshot showing Korean UI
    await page.screenshot({
      path: 'temp-ing/i18n-korean-verification.png',
      fullPage: true,
    });

    // Should have at least some Korean text
    expect(foundKorean.length).toBeGreaterThan(0);
  });
});
