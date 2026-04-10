
import { test, expect } from '@playwright/test';

test.describe('Plugin Marketplace UI Verification', () => {
  test('should display the generic NCO Plugin Marketplace UI', async ({ page }) => {
    // Navigate to the plugins tab
    await page.goto('http://localhost:6260/settings?tab=plugins');

    // Check for the main header
    const header = page.locator('h2:has-text("NCO Plugin Marketplace")');
    await expect(header).toBeVisible();

    // Check for the descriptive sub-header
    const subHeader = page.locator('p:has-text("Browse and manage plugins. All installed plugins are available to every NCO AI provider.")');
    await expect(subHeader).toBeVisible();

    // Check the search input placeholder
    const searchInput = page.locator('input[placeholder="Search plugins from GitHub, NPM, and community marketplaces..."]');
    await expect(searchInput).toBeVisible();

    // Check the "About" section
    const aboutHeader = page.locator('p:has-text("About NCO Plugins")');
    await expect(aboutHeader).toBeVisible();

    // Ensure old "Claude" text is not present
    const oldHeaderText = page.locator('h2:has-text("Claude Code Plugin Management")');
    await expect(oldHeaderText).not.toBeVisible();

    const oldSubHeaderText = page.locator('p:has-text("Browse, install, and manage Claude Code plugins.")');
    await expect(oldSubHeaderText).not.toBeVisible();
  });
});
