import { test } from '@playwright/test';

test.describe('Collaboration & Checkpoints Feature Check', () => {
  test('capture collaboration and checkpoints pages', async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width: 1920, height: 1080 });

    // Collaboration page
    console.log('=== Checking Collaboration Page ===');
    await page.goto('/collaboration');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/collab-01-overview.png', fullPage: true });
    console.log('✅ Collaboration page captured');

    // Check tabs in collaboration
    const tabs = await page
      .locator('button[role="tab"], [data-tab], .tab-button')
      .allTextContents();
    console.log('Collaboration tabs:', tabs);

    // Checkpoints page
    console.log('\n=== Checking Checkpoints Page ===');
    await page.goto('/checkpoints');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'temp-ing/checkpoints-01-overview.png', fullPage: true });
    console.log('✅ Checkpoints page captured');

    // Check checkpoint list
    const checkpointCount = await page.locator('[class*="checkpoint"], [data-checkpoint]').count();
    console.log(`Found ${checkpointCount} checkpoints displayed`);

    // Check settings section if visible
    const settingsBtn = page
      .locator('button:has-text("설정"), button:has-text("Settings"), button:has-text("⚙")')
      .first();
    if (await settingsBtn.isVisible()) {
      await settingsBtn.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'temp-ing/checkpoints-02-settings.png' });
      console.log('✅ Checkpoints settings captured');
    }

    // Check API endpoints
    console.log('\n=== Testing API Endpoints ===');

    // Test collaboration API
    const collabResponse = await page.request.get('/api/collaboration/sessions');
    console.log('Collaboration API:', collabResponse.status());

    // Test checkpoints API
    const checkpointsResponse = await page.request.get('/api/checkpoints');
    console.log('Checkpoints API:', checkpointsResponse.status());

    // Test checkpoint settings
    const settingsResponse = await page.request.get('/api/checkpoints/settings');
    const settings = await settingsResponse.json();
    console.log('Checkpoint Settings:', JSON.stringify(settings, null, 2));
  });
});
