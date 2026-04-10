/**
import { Copy, Variable } from 'lucide-react';

 * Percy/Chromatic Visual Testing Integration
 *
 * Integrates with Percy.io or Chromatic for automated visual regression testing
 * in CI/CD pipelines
 */

export interface PercyConfig {
  token?: string;
  projectSlug?: string;
  branch?: string;
  commit?: string;
  targetBranch?: string;
  pullRequest?: string;
  parallel?: boolean;
  parallelNonce?: string;
}

export interface ChromaticConfig {
  projectToken?: string;
  buildScriptName?: string;
  onlyChanged?: boolean;
  autoAcceptChanges?: boolean;
  exitZeroOnChanges?: boolean;
  exitOnceUploaded?: boolean;
}

export interface VisualTestResult {
  provider: 'percy' | 'chromatic';
  buildId: string;
  buildUrl: string;
  status: 'pending' | 'processing' | 'finished' | 'failed';
  totalSnapshots: number;
  approvedSnapshots: number;
  changedSnapshots: number;
  unreviewed: number;
  duration: number;
  createdAt: string;
}

export interface SnapshotConfig {
  name: string;
  url: string;
  widths?: number[];
  minHeight?: number;
  percyCSS?: string;
  enableJavaScript?: boolean;
  waitForTimeout?: number;
  waitForSelector?: string;
}

// Default breakpoint widths for visual testing
const DEFAULT_WIDTHS = [375, 768, 1280, 1920];

/**
 * Generate Percy CLI commands for CI/CD
 */
export function generatePercyCommands(
  snapshots: SnapshotConfig[],
  config: PercyConfig = {}
): string[] {
  const commands: string[] = [];

  // Install Percy CLI
  commands.push('npm install --save-dev @percy/cli @percy/playwright');

  // Set environment variables
  if (config.token) {
    commands.push(`export PERCY_TOKEN="${config.token}"`);
  }
  if (config.branch) {
    commands.push(`export PERCY_BRANCH="${config.branch}"`);
  }
  if (config.commit) {
    commands.push(`export PERCY_COMMIT="${config.commit}"`);
  }
  if (config.parallel) {
    commands.push(`export PERCY_PARALLEL_TOTAL=-1`);
    if (config.parallelNonce) {
      commands.push(`export PERCY_PARALLEL_NONCE="${config.parallelNonce}"`);
    }
  }

  // Run Percy snapshot
  commands.push('npx percy exec -- npx playwright test visual-regression.spec.ts');

  return commands;
}

/**
 * Generate Percy Playwright test file
 */
export function generatePercyPlaywrightTest(snapshots: SnapshotConfig[]): string {
  return `
import { test } from '@playwright/test';
import percySnapshot from '@percy/playwright';

test.describe('Visual Regression Tests', () => {
  ${snapshots
    .map(
      (snapshot) => `
  test('${snapshot.name}', async ({ page }) => {
    await page.goto('${snapshot.url}', { waitUntil: 'networkidle' });
    ${snapshot.waitForTimeout ? `await page.waitForTimeout(${snapshot.waitForTimeout});` : ''}
    ${snapshot.waitForSelector ? `await page.waitForSelector('${snapshot.waitForSelector}');` : ''}

    await percySnapshot(page, '${snapshot.name}', {
      widths: ${JSON.stringify(snapshot.widths || DEFAULT_WIDTHS)},
      ${snapshot.minHeight ? `minHeight: ${snapshot.minHeight},` : ''}
      ${snapshot.percyCSS ? `percyCSS: \`${snapshot.percyCSS}\`,` : ''}
      ${snapshot.enableJavaScript !== undefined ? `enableJavaScript: ${snapshot.enableJavaScript},` : ''}
    });
  });
`
    )
    .join('\n')}
});
`;
}

/**
 * Generate Chromatic configuration
 */
export function generateChromaticConfig(config: ChromaticConfig = {}): string {
  return `
// chromatic.config.js
module.exports = {
  projectToken: process.env.CHROMATIC_PROJECT_TOKEN || '${config.projectToken || ''}',
  buildScriptName: '${config.buildScriptName || 'build-storybook'}',
  onlyChanged: ${config.onlyChanged ?? true},
  autoAcceptChanges: ${config.autoAcceptChanges ?? false},
  exitZeroOnChanges: ${config.exitZeroOnChanges ?? false},
  exitOnceUploaded: ${config.exitOnceUploaded ?? false},
  externals: ['public/**'],
  storybookBuildDir: 'storybook-static',
};
`;
}

/**
 * Generate GitHub Actions workflow for Percy
 */
export function generatePercyGitHubAction(config: PercyConfig = {}): string {
  return `
name: Visual Regression Testing

on:
  push:
    branches: [main, master]
  pull_request:
    branches: [main, master]

jobs:
  visual-tests:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Install Playwright browsers
        run: npx playwright install --with-deps chromium

      - name: Build application
        run: npm run build

      - name: Start server
        run: npm run preview &
        env:
          PORT: 4173

      - name: Wait for server
        run: npx wait-on http://localhost:4173 --timeout 60000

      - name: Run Percy visual tests
        run: npx percy exec -- npx playwright test visual-regression.spec.ts
        env:
          PERCY_TOKEN: \${{ secrets.PERCY_TOKEN }}
          PERCY_BRANCH: \${{ github.ref_name }}
          PERCY_COMMIT: \${{ github.sha }}
          ${config.parallel ? 'PERCY_PARALLEL_TOTAL: -1' : ''}
`;
}

/**
 * Generate GitHub Actions workflow for Chromatic
 */
export function generateChromaticGitHubAction(): string {
  return `
name: Chromatic Visual Testing

on:
  push:
    branches: [main, master]
  pull_request:
    branches: [main, master]

jobs:
  chromatic:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run Chromatic
        uses: chromaui/action@latest
        with:
          projectToken: \${{ secrets.CHROMATIC_PROJECT_TOKEN }}
          onlyChanged: true
          autoAcceptChanges: "main"
          exitZeroOnChanges: true
`;
}

/**
 * Generate package.json scripts for visual testing
 */
export function generatePackageScripts(): Record<string, string> {
  return {
    'test:visual': 'npx percy exec -- npx playwright test visual-regression.spec.ts',
    'test:visual:local': 'npx playwright test visual-regression.spec.ts',
    chromatic: 'npx chromatic',
    'chromatic:ci': 'npx chromatic --exit-zero-on-changes',
    'storybook:build': 'storybook build -o storybook-static',
  };
}

/**
 * Generate migration visual test snapshots from downloaded sites
 */
export function generateMigrationSnapshots(
  sites: Array<{
    name: string;
    originalUrl: string;
    localPreviewUrl: string;
    migratedUrl?: string;
  }>
): SnapshotConfig[] {
  const snapshots: SnapshotConfig[] = [];

  sites.forEach((site) => {
    // Original site snapshot
    snapshots.push({
      name: `${site.name} - Original`,
      url: site.originalUrl,
      widths: DEFAULT_WIDTHS,
      waitForTimeout: 2000,
    });

    // Local preview snapshot
    snapshots.push({
      name: `${site.name} - Local Preview`,
      url: site.localPreviewUrl,
      widths: DEFAULT_WIDTHS,
      waitForTimeout: 2000,
    });

    // Migrated Next.js snapshot (if available)
    if (site.migratedUrl) {
      snapshots.push({
        name: `${site.name} - Next.js Migration`,
        url: site.migratedUrl,
        widths: DEFAULT_WIDTHS,
        waitForTimeout: 2000,
      });
    }
  });

  return snapshots;
}

/**
 * Generate complete CI/CD setup instructions
 */
export function generateSetupInstructions(provider: 'percy' | 'chromatic'): string {
  if (provider === 'percy') {
    return `
# Percy Visual Testing Setup

## 1. Install Dependencies
\`\`\`bash
npm install --save-dev @percy/cli @percy/playwright
\`\`\`

## 2. Get Percy Token
1. Go to https://percy.io
2. Create a new project or use existing
3. Copy the project token

## 3. Set Environment Variable
\`\`\`bash
export PERCY_TOKEN="your-percy-token"
\`\`\`

## 4. Run Visual Tests
\`\`\`bash
npm run test:visual
\`\`\`

## 5. GitHub Actions Setup
1. Add PERCY_TOKEN to repository secrets
2. Copy the provided workflow file to .github/workflows/visual-tests.yml
3. Push to trigger the workflow

## 6. Review Snapshots
1. Go to percy.io dashboard
2. Review new/changed snapshots
3. Approve or request changes
`;
  }

  return `
# Chromatic Visual Testing Setup

## 1. Install Dependencies
\`\`\`bash
npm install --save-dev chromatic @storybook/react-vite
\`\`\`

## 2. Get Chromatic Token
1. Go to https://chromatic.com
2. Create a new project or use existing
3. Copy the project token

## 3. Run Chromatic
\`\`\`bash
npx chromatic --project-token=your-token
\`\`\`

## 4. GitHub Actions Setup
1. Add CHROMATIC_PROJECT_TOKEN to repository secrets
2. Copy the provided workflow file to .github/workflows/chromatic.yml
3. Push to trigger the workflow

## 5. Review in Chromatic
1. Go to chromatic.com dashboard
2. Review visual changes
3. Approve or deny changes
`;
}

export default {
  generatePercyCommands,
  generatePercyPlaywrightTest,
  generateChromaticConfig,
  generatePercyGitHubAction,
  generateChromaticGitHubAction,
  generatePackageScripts,
  generateMigrationSnapshots,
  generateSetupInstructions,
};
