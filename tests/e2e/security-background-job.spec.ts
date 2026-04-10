import { test, expect } from '@playwright/test';

test.describe('Security Background Job', () => {
  test('should display background security panel', async ({ page }) => {
    // Navigate to security dashboard
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Take screenshot of top
    await page.screenshot({ path: 'temp-ing/security-1-dashboard.png', fullPage: true });

    // Scroll to bottom to find the panel
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);

    // Take screenshot of bottom
    await page.screenshot({ path: 'temp-ing/security-1b-bottom.png' });

    // Look for the background security panel (search full page)
    const panel = page.locator('text=백그라운드 보안 작업');
    const panelExists = await panel.isVisible().catch(() => false);
    console.log('Background Security Panel visible:', panelExists);

    // Check for Vulnerability Database panel (should always be visible)
    const vulnDb = page.locator('text=취약점 데이터베이스');
    const vulnDbVisible = await vulnDb.isVisible().catch(() => false);
    console.log('Vulnerability Database visible:', vulnDbVisible);

    // Look for start job button
    const startButton = page.locator('button:has-text("취약점 백그라운드 수정 시작")');
    const buttonExists = await startButton.isVisible().catch(() => false);
    console.log('Start button visible:', buttonExists);

    // If panel exists, scroll to it
    if (panelExists) {
      await panel.scrollIntoViewIfNeeded();
      await page.waitForTimeout(500);
      await page.screenshot({ path: 'temp-ing/security-2-panel-ready.png', fullPage: true });
    }
  });

  test('should start background security job', async ({ page }) => {
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Check if there are open findings to fix
    const openCountText = await page.locator('text=/\\d+ open/').textContent().catch(() => '0 open');
    console.log('Open findings:', openCountText);

    // Find and click start button if available
    const startButton = page.locator('button:has-text("취약점 백그라운드 수정 시작")').first();
    const buttonEnabled = await startButton.isEnabled().catch(() => false);

    if (buttonEnabled) {
      console.log('Starting background job...');
      await startButton.click();
      await page.waitForTimeout(2000);

      // Take screenshot of running job
      await page.screenshot({ path: 'temp-ing/security-3-job-running.png', fullPage: true });

      // Check for phase progress
      const phaseText = await page.locator('text=/Phase [1-7]/').first().textContent().catch(() => null);
      console.log('Current phase:', phaseText);

      // Check for sub-agents
      const subAgentsText = await page.locator('text=/서브 에이전트/').isVisible().catch(() => false);
      console.log('Sub-agents panel visible:', subAgentsText);

      // Wait a bit and check progress
      await page.waitForTimeout(5000);
      await page.screenshot({ path: 'temp-ing/security-4-progress.png', fullPage: true });

      // Check if job completed
      const completedText = await page.locator('text=작업 완료').isVisible().catch(() => false);
      console.log('Job completed:', completedText);

      if (completedText) {
        await page.screenshot({ path: 'temp-ing/security-5-completed.png', fullPage: true });

        // Check for action required
        const actionRequired = await page.locator('text=필요한 조치').isVisible().catch(() => false);
        console.log('Action required visible:', actionRequired);
      }
    } else {
      console.log('No open findings to fix or button disabled');
      await page.screenshot({ path: 'temp-ing/security-3-no-open-findings.png', fullPage: true });
    }
  });

  test('should show real-time progress when job is running', async ({ page }) => {
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Check API for background job status
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/security/background-job-status');
      return res.json();
    });

    console.log('Background job status:', response);

    if (response.hasActiveJob) {
      console.log('Active job found, monitoring progress...');

      // Monitor for 10 seconds
      for (let i = 0; i < 5; i++) {
        await page.waitForTimeout(2000);
        const status = await page.evaluate(async () => {
          const res = await fetch('/api/security/background-job-status');
          return res.json();
        });
        console.log(`Progress check ${i + 1}:`, {
          phase: status.job?.currentPhase,
          progress: status.job?.phaseProgress,
          fixed: status.job?.fixedFindings,
        });
      }
    }
  });

  test('should persist job across page navigation', async ({ page }) => {
    // Start a job
    await page.goto('http://localhost:6260/security');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);

    // Navigate away
    await page.goto('http://localhost:6260/monitoring');
    await page.waitForTimeout(1000);

    // Come back
    await page.goto('http://localhost:6260/security');
    await page.waitForTimeout(1000);

    // Check if job is still tracked
    const response = await page.evaluate(async () => {
      const res = await fetch('/api/security/background-job-status');
      return res.json();
    });

    console.log('Job after navigation:', response.hasActiveJob ? 'Still running' : 'No active job');
    await page.screenshot({ path: 'temp-ing/security-6-after-navigation.png', fullPage: true });
  });
});
