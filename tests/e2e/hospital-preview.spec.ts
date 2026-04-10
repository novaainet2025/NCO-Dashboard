/**
 * E2E Test: Hospital Landing Page Preview
 * Screenshots the existing hospital landing page
 */

import { test, expect } from '@playwright/test';

const DASHBOARD_URL = 'http://localhost:6260';

test.setTimeout(60000);

test.describe('Hospital Landing Page Preview', () => {
  test('should preview hospital landing page at /hospital', async ({ page }) => {
    // Go to hospital landing page
    await page.goto(`${DASHBOARD_URL}/hospital`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3000);

    // Screenshot hero section
    await page.screenshot({ path: 'temp-ing/hospital-preview-01-hero.png', fullPage: false });

    // Scroll and capture full page
    await page.screenshot({ path: 'temp-ing/hospital-preview-02-fullpage.png', fullPage: true });

    // Check key elements exist
    const heroTitle = page.locator('h1');
    await expect(heroTitle.first()).toBeVisible();

    // Scroll to services
    await page
      .locator('#services')
      .scrollIntoViewIfNeeded()
      .catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/hospital-preview-03-services.png' });

    // Scroll to doctors
    await page
      .locator('#doctors')
      .scrollIntoViewIfNeeded()
      .catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/hospital-preview-04-doctors.png' });

    // Scroll to appointment form
    await page
      .locator('#appointment')
      .scrollIntoViewIfNeeded()
      .catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'temp-ing/hospital-preview-05-appointment.png' });

    console.log('Hospital landing page preview completed!');
  });

  test('should verify hospital page is responsive', async ({ page }) => {
    // Mobile view
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${DASHBOARD_URL}/hospital`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/hospital-preview-mobile.png', fullPage: true });

    // Tablet view
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto(`${DASHBOARD_URL}/hospital`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/hospital-preview-tablet.png', fullPage: true });

    // Desktop view
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto(`${DASHBOARD_URL}/hospital`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'temp-ing/hospital-preview-desktop.png', fullPage: true });

    console.log('Responsive preview completed!');
  });
});
