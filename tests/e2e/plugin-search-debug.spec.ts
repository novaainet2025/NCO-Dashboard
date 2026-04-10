/**
 * Plugin Search Debug Test
 * Tests real-time streaming search functionality
 */
import { test, expect } from '@playwright/test';

test.describe('Plugin Streaming Search Debug', () => {
  test('should search for n8n-skills and display results', async ({ page }) => {
    test.setTimeout(60000);

    // Collect console logs
    const consoleLogs: string[] = [];
    page.on('console', msg => {
      consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
    });

    // Collect network requests
    const sseRequests: string[] = [];
    page.on('request', req => {
      if (req.url().includes('/api/plugins/marketplace/stream')) {
        sseRequests.push(req.url());
      }
    });

    // Go to Settings page (don't wait for networkidle - SSE keeps it active)
    await page.goto('http://localhost:6260/settings');
    await page.waitForTimeout(2000);

    // Take initial screenshot
    await page.screenshot({ path: 'temp-ing/plugin-search-1-initial.png', fullPage: true });

    // Click on Plugins tab - look for it in sidebar or tabs
    const pluginsTab = page.locator('text=Plugins').first();
    if (await pluginsTab.isVisible()) {
      await pluginsTab.click();
      await page.waitForTimeout(3000);
    } else {
      // Maybe we need to navigate differently
      await page.goto('http://localhost:6260/settings/plugins');
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: 'temp-ing/plugin-search-2-plugins-tab.png', fullPage: true });

    // Wait for initial streaming to complete
    await page.waitForTimeout(5000);

    // Check if search input exists
    const searchInput = page.locator('input[placeholder*="Search"]').first();
    const searchVisible = await searchInput.isVisible().catch(() => false);
    console.log('Search input visible:', searchVisible);

    if (searchVisible) {
      // Clear and type search query
      await searchInput.fill('');
      await searchInput.fill('n8n-skills');

      // Wait for debounced search (500ms) + streaming
      await page.waitForTimeout(5000);

      await page.screenshot({ path: 'temp-ing/plugin-search-3-after-search.png', fullPage: true });

      // Check for results - look at the page content
      const pageContent = await page.content();

      // Look for czlonkowski specifically
      const hasCzlonkowski = pageContent.includes('czlonkowski');
      const hasN8nSkills = pageContent.includes('n8n-skills') || pageContent.includes('N8n Skills');

      console.log('=== Search Results ===');
      console.log('Page has czlonkowski:', hasCzlonkowski);
      console.log('Page has n8n-skills:', hasN8nSkills);

      // Check streaming status
      const streamingIndicator = page.locator('.animate-spin');
      const isStreaming = await streamingIndicator.isVisible().catch(() => false);
      console.log('Still streaming:', isStreaming);

      // Count visible plugin items
      const pluginCards = page.locator('[class*="border"][class*="rounded"]');
      const cardCount = await pluginCards.count();
      console.log('Plugin cards count:', cardCount);

      // Switch to list view if available
      const listViewBtn = page.locator('button[title*="List"], button:has([class*="Terminal"])');
      if (await listViewBtn.first().isVisible().catch(() => false)) {
        await listViewBtn.first().click();
        await page.waitForTimeout(2000);
        await page.screenshot({ path: 'temp-ing/plugin-search-4-list-view.png', fullPage: true });
      }

      // Check text in the terminal-style list
      const terminalList = page.locator('.bg-gray-900, [class*="font-mono"]');
      if (await terminalList.isVisible().catch(() => false)) {
        const listContent = await terminalList.textContent();
        console.log('List content includes czlonkowski:', listContent?.includes('czlonkowski') || false);
      }
    } else {
      console.log('Search input NOT found!');
      // Maybe we're not on the right page
      const currentUrl = page.url();
      console.log('Current URL:', currentUrl);
    }

    // Print collected logs
    console.log('\n=== Console Logs (PluginsTab related) ===');
    consoleLogs.filter(log =>
      log.includes('PluginsTab') ||
      log.includes('stream') ||
      log.includes('error') ||
      log.includes('Error')
    ).slice(0, 20).forEach(log => console.log(log));

    console.log('\n=== SSE Requests ===');
    sseRequests.forEach(req => console.log(req));

    // Final screenshot
    await page.screenshot({ path: 'temp-ing/plugin-search-5-final.png', fullPage: true });

    // Show results
    console.log('\n=== Test Summary ===');
    console.log('SSE Requests made:', sseRequests.length);
    console.log('Console logs collected:', consoleLogs.length);
  });
});
