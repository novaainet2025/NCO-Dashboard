import { test, expect } from '@playwright/test';

test.describe('Plan to Kanban Task Creation', () => {
  test('should create tasks in Kanban from Plan', async ({ page, request }) => {
    // 1. Create a plan via API
    const planTitle = 'Repro Test Plan ' + Date.now();
    const response = await request.post('http://localhost:6260/api/plans', {
      data: {
        title: planTitle,
        workspace: 'NCO-Dashboard',
        spec: 'Repro Test Spec',
        taskPlan: `## Task Plan
- [ ] P0: Repro Task 1 (gemini)
- [ ] P1: Repro Task 2 (claude-code)
`,
        status: 'pending'
      }
    });
    expect(response.ok()).toBeTruthy();
    const planData = await response.json();
    const planId = planData.plan.id;
    console.log(`Created plan via API: ${planId}`);

    // 2. Go to Plan page
    console.log('Navigating to plans page...');
    await page.goto('http://localhost:6260/plans');
    await page.waitForLoadState('domcontentloaded');
    console.log('Page loaded');

    // 3. Find the plan card
    const planCard = page.locator('.rounded-lg').filter({ hasText: planTitle }).first();
    await expect(planCard).toBeVisible({ timeout: 10000 });
    
    // 4. Open "To Kanban" modal
    await planCard.getByRole('button', { name: 'To Kanban' }).click();
    
    // 4. Register Tasks
    const modal = page.locator('.fixed'); // Modal container
    await expect(modal).toBeVisible();
    
    // Wait for tasks to be parsed and displayed
    await page.waitForTimeout(1000);
    
    // Click Register
    await modal.getByRole('button', { name: 'Register to Kanban' }).click();
    
    // 5. Verify redirection or success
    // Usually it stays on page or closes modal.
    await expect(modal).not.toBeVisible();
    
    // 6. Go to Kanban Board
    await page.goto('http://localhost:6260/kanban');
    await page.waitForLoadState('domcontentloaded');
    
    // 7. Check for tasks
    await expect(page.getByText('Repro Task 1')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('Repro Task 2')).toBeVisible();
  });
});
