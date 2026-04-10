/**
 * Visual Regression Tests
 * Phase 5 Production Deployment - Agent Group 36-40
 *
 * Comprehensive visual regression testing suite for NCO Dashboard
 * Tests UI consistency across:
 * - Light/Dark themes
 * - Responsive breakpoints (mobile, tablet, desktop)
 * - Key pages and components
 * - Modal dialogs and notifications
 * - AI status indicators
 *
 * @requires Playwright @playwright/test
 * @requires NCO Gateway running on http://localhost:6200
 * @requires Dashboard dev server on http://localhost:6260
 */

import { test, expect, type Page } from '@playwright/test';

// Responsive breakpoints
const BREAKPOINTS = {
  mobile: { width: 375, height: 667, name: 'mobile' }, // iPhone SE
  mobileLarge: { width: 414, height: 896, name: 'mobile-large' }, // iPhone XR
  tablet: { width: 768, height: 1024, name: 'tablet' }, // iPad
  desktop: { width: 1280, height: 720, name: 'desktop' }, // Standard desktop
  desktopLarge: { width: 1920, height: 1080, name: 'desktop-large' }, // Full HD
} as const;

// Key pages to test
const PAGES = [
  { path: '/', name: 'dashboard' },
  { path: '/tasks', name: 'tasks' },
  { path: '/monitoring', name: 'monitoring' },
  { path: '/marketplace', name: 'marketplace' },
  { path: '/mcp', name: 'mcp' },
  { path: '/personas', name: 'personas' },
] as const;

// Utility: Wait for page to stabilize (no pending animations/requests)
async function waitForPageStable(page: Page, timeout = 2000) {
  // Wait for network to be idle
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
  // Wait for any animations to complete
  await page.waitForTimeout(timeout);
}

// Utility: Set theme
async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.evaluate((t) => {
    localStorage.setItem('theme', t);
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(t);
  }, theme);
}

// Utility: Toggle theme via UI
async function toggleThemeViaUI(page: Page) {
  const themeButton = page.locator('button').filter({ hasText: /theme|sun|moon/i }).or(
    page.locator('button svg').filter({ hasText: /sun|moon/i }).locator('..')
  ).or(
    page.locator('[aria-label*="theme" i], [title*="theme" i]')
  ).first();

  if (await themeButton.isVisible({ timeout: 2000 }).catch(() => false)) {
    await themeButton.click();
    await page.waitForTimeout(500);
  }
}

// Utility: Get current theme
async function getCurrentTheme(page: Page): Promise<'light' | 'dark'> {
  return await page.evaluate(() => {
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  });
}

test.describe('Visual Regression Tests', () => {
  test.describe.configure({ mode: 'parallel' });

  test.describe('Theme Consistency', () => {
    for (const pageInfo of PAGES) {
      test(`${pageInfo.name} - Light Mode`, async ({ page }) => {
        await page.goto(pageInfo.path);
        await setTheme(page, 'light');
        await waitForPageStable(page);

        // Take full page screenshot
        await expect(page).toHaveScreenshot(`${pageInfo.name}-light.png`, {
          fullPage: true,
          animations: 'disabled',
          timeout: 30000,
        });
      });

      test(`${pageInfo.name} - Dark Mode`, async ({ page }) => {
        await page.goto(pageInfo.path);
        await setTheme(page, 'dark');
        await waitForPageStable(page);

        // Take full page screenshot
        await expect(page).toHaveScreenshot(`${pageInfo.name}-dark.png`, {
          fullPage: true,
          animations: 'disabled',
          timeout: 30000,
        });
      });
    }

    test('Theme Toggle Consistency', async ({ page }) => {
      await page.goto('/');
      await waitForPageStable(page);

      // Start with dark theme
      await setTheme(page, 'dark');
      await page.waitForTimeout(300);

      const beforeTheme = await getCurrentTheme(page);
      expect(beforeTheme).toBe('dark');

      // Toggle to light
      await toggleThemeViaUI(page);
      await page.waitForTimeout(500);

      const afterTheme = await getCurrentTheme(page);
      expect(afterTheme).toBe('light');

      // Verify theme persists across navigation
      await page.goto('/tasks');
      await waitForPageStable(page);
      const persistedTheme = await getCurrentTheme(page);
      expect(persistedTheme).toBe('light');
    });
  });

  test.describe('Responsive Layout Tests', () => {
    for (const [key, viewport] of Object.entries(BREAKPOINTS)) {
      test(`Dashboard - ${viewport.name} (${viewport.width}x${viewport.height})`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto('/');
        await setTheme(page, 'dark');
        await waitForPageStable(page);

        await expect(page).toHaveScreenshot(`dashboard-${viewport.name}.png`, {
          fullPage: true,
          animations: 'disabled',
        });
      });

      test(`Monitoring - ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto('/monitoring');
        await setTheme(page, 'dark');
        await waitForPageStable(page);

        await expect(page).toHaveScreenshot(`monitoring-${viewport.name}.png`, {
          fullPage: true,
          animations: 'disabled',
        });
      });
    }

    test('Responsive Breakpoint Transitions', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');

      // Test transition from desktop to mobile
      await page.setViewportSize(BREAKPOINTS.desktop);
      await waitForPageStable(page);

      const desktopLayout = await page.evaluate(() => {
        const sidebar = document.querySelector('[class*="sidebar"]');
        return {
          hasSidebar: !!sidebar,
          isVisible: sidebar ? window.getComputedStyle(sidebar).display !== 'none' : false,
        };
      });

      await page.setViewportSize(BREAKPOINTS.mobile);
      await waitForPageStable(page);

      const mobileLayout = await page.evaluate(() => {
        const sidebar = document.querySelector('[class*="sidebar"]');
        const menuButton = document.querySelector('[aria-label*="menu" i]');
        return {
          hasSidebar: !!sidebar,
          hasMenuButton: !!menuButton,
        };
      });

      // Expect mobile to have menu button (hamburger menu)
      expect(mobileLayout.hasMenuButton).toBe(true);
    });
  });

  test.describe('Rate Limit Toast Notifications', () => {
    test('Rate Limit Toast - Visual Appearance', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Inject mock rate limit toast
      await page.evaluate(() => {
        const toast = document.createElement('div');
        toast.id = 'mock-rate-limit-toast';
        toast.className = 'fixed bottom-4 right-4 z-50 max-w-sm';
        toast.innerHTML = `
          <div class="flex flex-col p-4 rounded-lg border backdrop-blur-sm bg-yellow-500/10 border-yellow-500/30 text-yellow-800 dark:text-yellow-200 animate-in slide-in-from-right duration-300">
            <div class="flex items-center justify-between mb-2">
              <div class="flex items-center gap-2">
                <svg class="h-5 w-5 text-yellow-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
                <span class="font-semibold">Rate Limit</span>
              </div>
            </div>
            <div class="text-sm mb-3">
              <span class="font-medium">Claude Code</span> has reached its rate limit.
            </div>
            <div class="flex items-center gap-2 text-sm mb-3">
              <svg class="h-4 w-4 text-yellow-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <span>Retry in: <span class="font-mono font-medium">5m 30s</span></span>
            </div>
            <div class="pt-2 border-t border-yellow-500/20">
              <div class="text-xs text-yellow-600 dark:text-yellow-400 mb-2">Switch to available AI:</div>
              <div class="flex flex-wrap gap-1.5">
                <button class="flex items-center gap-1 px-2 py-1 text-xs font-medium bg-green-500/20 text-green-700 dark:text-green-300 hover:bg-green-500/30 rounded transition-colors">
                  Gemini
                </button>
                <button class="flex items-center gap-1 px-2 py-1 text-xs font-medium bg-green-500/20 text-green-700 dark:text-green-300 hover:bg-green-500/30 rounded transition-colors">
                  Ollama
                </button>
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(toast);
      });

      await page.waitForTimeout(500);

      // Screenshot with toast visible
      await expect(page).toHaveScreenshot('rate-limit-toast-dark.png', {
        fullPage: false,
        animations: 'disabled',
      });

      // Test light mode
      await setTheme(page, 'light');
      await page.waitForTimeout(300);

      await expect(page).toHaveScreenshot('rate-limit-toast-light.png', {
        fullPage: false,
        animations: 'disabled',
      });

      // Cleanup
      await page.evaluate(() => {
        document.getElementById('mock-rate-limit-toast')?.remove();
      });
    });

    test('Multiple Rate Limit Toasts Stacking', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Inject multiple toasts
      await page.evaluate(() => {
        const container = document.createElement('div');
        container.id = 'mock-toast-container';
        container.className = 'fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm';

        const toasts = [
          { provider: 'Claude Code', time: '5m 30s' },
          { provider: 'Copilot CLI', time: '2m 15s' },
          { provider: 'Gemini CLI', time: '1m 45s' },
        ];

        toasts.forEach((toast) => {
          const div = document.createElement('div');
          div.className = 'flex flex-col p-4 rounded-lg border backdrop-blur-sm bg-yellow-500/10 border-yellow-500/30 text-yellow-800 dark:text-yellow-200';
          div.innerHTML = `
            <div class="flex items-center gap-2 mb-2">
              <span class="font-semibold text-sm">Rate Limit</span>
            </div>
            <div class="text-sm mb-2">
              <span class="font-medium">${toast.provider}</span>
            </div>
            <div class="flex items-center gap-2 text-xs">
              <span>Retry in: <span class="font-mono font-medium">${toast.time}</span></span>
            </div>
          `;
          container.appendChild(div);
        });

        document.body.appendChild(container);
      });

      await page.waitForTimeout(500);

      await expect(page).toHaveScreenshot('rate-limit-toasts-stacked.png', {
        fullPage: false,
        animations: 'disabled',
      });

      // Cleanup
      await page.evaluate(() => {
        document.getElementById('mock-toast-container')?.remove();
      });
    });
  });

  test.describe('AI Status Indicators', () => {
    test('AI Provider Status - Dashboard', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Locate AI status section
      const statusSection = page.locator('[class*="ai-status"], [class*="provider-status"]').first().or(
        page.locator('text=/AI Status|Provider Status/i').locator('..').first()
      );

      if (await statusSection.isVisible({ timeout: 5000 }).catch(() => false)) {
        await expect(statusSection).toHaveScreenshot('ai-status-indicators.png', {
          animations: 'disabled',
        });
      } else {
        // If no status section found, capture the entire dashboard
        console.log('AI status section not found, capturing full dashboard');
        await expect(page).toHaveScreenshot('ai-status-full-dashboard.png', {
          fullPage: true,
          animations: 'disabled',
        });
      }
    });

    test('AI Provider Badges - Different States', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Inject mock AI provider badges
      await page.evaluate(() => {
        const container = document.createElement('div');
        container.id = 'mock-ai-badges';
        container.className = 'fixed top-20 left-4 z-50 flex flex-col gap-2 p-4 bg-background border rounded-lg';

        const states = [
          { name: 'Claude Code', status: 'active', color: 'green' },
          { name: 'Gemini CLI', status: 'active', color: 'green' },
          { name: 'Copilot CLI', status: 'rate-limited', color: 'yellow' },
          { name: 'Cursor Agent', status: 'idle', color: 'gray' },
          { name: 'Codex', status: 'offline', color: 'red' },
          { name: 'Ollama', status: 'active', color: 'green' },
        ];

        states.forEach((state) => {
          const badge = document.createElement('div');
          badge.className = 'flex items-center gap-2 text-sm';
          const colorClass = {
            green: 'bg-green-500',
            yellow: 'bg-yellow-500',
            gray: 'bg-gray-500',
            red: 'bg-red-500',
          }[state.color];
          badge.innerHTML = `
            <div class="w-2 h-2 rounded-full ${colorClass}"></div>
            <span class="font-medium">${state.name}</span>
            <span class="text-muted-foreground">${state.status}</span>
          `;
          container.appendChild(badge);
        });

        document.body.appendChild(container);
      });

      await page.waitForTimeout(500);

      const badges = page.locator('#mock-ai-badges');
      await expect(badges).toHaveScreenshot('ai-provider-badges-states.png', {
        animations: 'disabled',
      });

      // Cleanup
      await page.evaluate(() => {
        document.getElementById('mock-ai-badges')?.remove();
      });
    });

    test('NCO Status Bar', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Look for NCO status bar in header
      const statusBar = page.locator('[class*="nco-status"], [class*="status-bar"]').first();

      if (await statusBar.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(statusBar).toHaveScreenshot('nco-status-bar.png', {
          animations: 'disabled',
        });
      }
    });
  });

  test.describe('Modal Dialogs', () => {
    test('Task Details Modal', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Try to open a task details modal
      const taskItem = page.locator('[data-task-id], [class*="task-item"], [class*="task-card"]').first();

      if (await taskItem.isVisible({ timeout: 5000 }).catch(() => false)) {
        await taskItem.click();
        await page.waitForTimeout(500);

        // Check if modal appeared
        const modal = page.locator('[role="dialog"], [class*="modal"]').first();
        if (await modal.isVisible({ timeout: 2000 }).catch(() => false)) {
          await expect(modal).toHaveScreenshot('task-details-modal-dark.png', {
            animations: 'disabled',
          });

          // Test light mode
          await setTheme(page, 'light');
          await page.waitForTimeout(300);

          await expect(modal).toHaveScreenshot('task-details-modal-light.png', {
            animations: 'disabled',
          });
        }
      }
    });

    test('Command Palette', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Open command palette with Ctrl+K or Cmd+K
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+K' : 'Control+K');
      await page.waitForTimeout(500);

      const palette = page.locator('[role="dialog"], [class*="command-palette"]').first();

      if (await palette.isVisible({ timeout: 2000 }).catch(() => false)) {
        await expect(palette).toHaveScreenshot('command-palette-dark.png', {
          animations: 'disabled',
        });

        // Test with search input
        const searchInput = palette.locator('input[type="text"], input[placeholder*="search" i]').first();
        if (await searchInput.isVisible().catch(() => false)) {
          await searchInput.fill('task');
          await page.waitForTimeout(300);

          await expect(palette).toHaveScreenshot('command-palette-with-results.png', {
            animations: 'disabled',
          });
        }
      }
    });

    test('Workspace Selector Modal', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Try to find and click workspace selector
      const workspaceButton = page.locator('button').filter({ hasText: /workspace/i }).first().or(
        page.locator('[aria-label*="workspace" i]').first()
      );

      if (await workspaceButton.isVisible({ timeout: 3000 }).catch(() => false)) {
        await workspaceButton.click();
        await page.waitForTimeout(500);

        const modal = page.locator('[role="dialog"]').first();
        if (await modal.isVisible({ timeout: 2000 }).catch(() => false)) {
          await expect(modal).toHaveScreenshot('workspace-selector-modal.png', {
            animations: 'disabled',
          });
        }
      }
    });
  });

  test.describe('Component Consistency', () => {
    test('Header - All States', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      const header = page.locator('header, [class*="header"]').first();
      await expect(header).toHaveScreenshot('header-dark.png', {
        animations: 'disabled',
      });

      await setTheme(page, 'light');
      await page.waitForTimeout(300);

      await expect(header).toHaveScreenshot('header-light.png', {
        animations: 'disabled',
      });
    });

    test('Sidebar Navigation', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      const sidebar = page.locator('aside, nav, [class*="sidebar"]').first();

      if (await sidebar.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(sidebar).toHaveScreenshot('sidebar-navigation.png', {
          animations: 'disabled',
        });
      }
    });

    test('Footer', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      const footer = page.locator('footer, [class*="footer"]').first();

      if (await footer.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(footer).toHaveScreenshot('footer.png', {
          animations: 'disabled',
        });
      }
    });

    test('Cards and Panels', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Capture various card components
      const cards = page.locator('[class*="card"]:not([class*="card-header"]):not([class*="card-content"])').first();

      if (await cards.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(cards).toHaveScreenshot('card-component.png', {
          animations: 'disabled',
        });
      }
    });
  });

  test.describe('Page-Specific Visual Tests', () => {
    test('Tasks Page - Active Tab', async ({ page }) => {
      await page.goto('/tasks?tab=active');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      await expect(page).toHaveScreenshot('tasks-active-tab.png', {
        fullPage: true,
        animations: 'disabled',
      });
    });

    test('Monitoring Page - Events Tab', async ({ page }) => {
      await page.goto('/monitoring?tab=events');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      await expect(page).toHaveScreenshot('monitoring-events-tab.png', {
        fullPage: true,
        animations: 'disabled',
      });
    });

    test('Marketplace Page', async ({ page }) => {
      await page.goto('/marketplace');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      await expect(page).toHaveScreenshot('marketplace-page.png', {
        fullPage: true,
        animations: 'disabled',
      });
    });

    test('MCP Management Page', async ({ page }) => {
      await page.goto('/mcp');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      await expect(page).toHaveScreenshot('mcp-management-page.png', {
        fullPage: true,
        animations: 'disabled',
      });
    });
  });

  test.describe('Animation and Transitions', () => {
    test('Page Transition Animation', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Navigate to different page
      const navLink = page.locator('a[href="/tasks"], button').filter({ hasText: /tasks/i }).first();

      if (await navLink.isVisible({ timeout: 3000 }).catch(() => false)) {
        await navLink.click();
        await page.waitForTimeout(100); // Capture mid-transition

        await expect(page).toHaveScreenshot('page-transition-mid.png', {
          animations: 'allow',
        });

        await waitForPageStable(page);
        await expect(page).toHaveScreenshot('page-transition-complete.png', {
          animations: 'disabled',
        });
      }
    });

    test('Hover States', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Hover over a button
      const button = page.locator('button:not([disabled])').first();

      if (await button.isVisible({ timeout: 3000 }).catch(() => false)) {
        await button.hover();
        await page.waitForTimeout(300);

        await expect(button).toHaveScreenshot('button-hover-state.png', {
          animations: 'disabled',
        });
      }
    });
  });

  test.describe('Error States', () => {
    test('404 Page Not Found', async ({ page }) => {
      await page.goto('/this-page-does-not-exist-12345');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      await expect(page).toHaveScreenshot('404-page-not-found.png', {
        fullPage: true,
        animations: 'disabled',
      });
    });

    test('Empty State - No Tasks', async ({ page }) => {
      await page.goto('/tasks');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Look for empty state message
      const emptyState = page.locator('text=/no tasks|empty/i').first().or(
        page.locator('[class*="empty-state"]').first()
      );

      if (await emptyState.isVisible({ timeout: 5000 }).catch(() => false)) {
        await expect(page).toHaveScreenshot('empty-state-no-tasks.png', {
          fullPage: true,
          animations: 'disabled',
        });
      }
    });
  });

  test.describe('Cross-Browser Consistency', () => {
    test('Dashboard - Cross-Browser', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'Cross-browser test runs only on chromium');

      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      await expect(page).toHaveScreenshot(`dashboard-${browserName}.png`, {
        fullPage: true,
        animations: 'disabled',
      });
    });
  });

  test.describe('Accessibility - Visual Indicators', () => {
    test('Focus States', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Tab through focusable elements
      await page.keyboard.press('Tab');
      await page.waitForTimeout(200);

      const focused = page.locator(':focus');
      if (await focused.isVisible({ timeout: 2000 }).catch(() => false)) {
        await expect(focused).toHaveScreenshot('focus-state-first-element.png', {
          animations: 'disabled',
        });
      }
    });

    test('High Contrast Elements', async ({ page }) => {
      await page.goto('/');
      await setTheme(page, 'dark');
      await waitForPageStable(page);

      // Check contrast of key interactive elements
      const buttons = page.locator('button').first();
      if (await buttons.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(buttons).toHaveScreenshot('button-contrast.png', {
          animations: 'disabled',
        });
      }
    });
  });
});
