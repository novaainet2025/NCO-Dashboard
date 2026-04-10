/**
import { Check, Diff, Save } from 'lucide-react';

 * Pixel Diff Engine
 *
 * Uses pixelmatch for pixel-level comparison between
 * original and migrated site screenshots
 */

import * as fs from 'fs/promises';
import * as path from 'path';

// Note: In production, install pixelmatch and pngjs:
// npm install pixelmatch pngjs @types/pngjs

export interface PixelDiffOptions {
  threshold?: number; // 0-1, default 0.1 (10% tolerance)
  includeAA?: boolean; // Include anti-aliasing differences
  alpha?: number; // Blending factor of unchanged pixels (0-1)
  diffColor?: [number, number, number]; // RGB for diff pixels
  diffColorAlt?: [number, number, number]; // Alternative diff color
  aaColor?: [number, number, number]; // Anti-aliasing diff color
}

export interface PixelDiffResult {
  width: number;
  height: number;
  diffPixelCount: number;
  diffPercentage: number;
  isMatch: boolean;
  matchThreshold: number;
  diffImagePath?: string;
  executionTime: number;
  error?: string;
}

export interface ComparisonReport {
  siteName: string;
  originalPath: string;
  localPath: string;
  breakpoint: string;
  result: PixelDiffResult;
  timestamp: string;
}

const DEFAULT_OPTIONS: Required<PixelDiffOptions> = {
  threshold: 0.1,
  includeAA: false,
  alpha: 0.1,
  diffColor: [255, 0, 0], // Red for differences
  diffColorAlt: [255, 255, 0], // Yellow for anti-aliasing
  aaColor: [255, 165, 0], // Orange for anti-aliasing
};

/**
 * Compare two PNG images using pixelmatch algorithm
 */
export async function compareImages(
  img1Path: string,
  img2Path: string,
  diffOutputPath?: string,
  options: PixelDiffOptions = {}
): Promise<PixelDiffResult> {
  const startTime = Date.now();
  const opts = { ...DEFAULT_OPTIONS, ...options };

  try {
    // Dynamic import for pixelmatch (ESM module)
    const [{ default: pixelmatch }, { PNG }] = await Promise.all([
      import('pixelmatch'),
      import('pngjs'),
    ]);

    // Read images
    const [img1Buffer, img2Buffer] = await Promise.all([
      fs.readFile(img1Path),
      fs.readFile(img2Path),
    ]);

    // Parse PNGs
    const img1 = PNG.sync.read(img1Buffer);
    const img2 = PNG.sync.read(img2Buffer);

    // Validate dimensions
    if (img1.width !== img2.width || img1.height !== img2.height) {
      return {
        width: img1.width,
        height: img1.height,
        diffPixelCount: -1,
        diffPercentage: 100,
        isMatch: false,
        matchThreshold: opts.threshold,
        executionTime: Date.now() - startTime,
        error: `Dimension mismatch: ${img1.width}x${img1.height} vs ${img2.width}x${img2.height}`,
      };
    }

    const { width, height } = img1;
    const diff = new PNG({ width, height });

    // Run pixelmatch comparison
    const diffPixelCount = pixelmatch(img1.data, img2.data, diff.data, width, height, {
      threshold: opts.threshold,
      includeAA: opts.includeAA,
      alpha: opts.alpha,
      diffColor: opts.diffColor,
      diffColorAlt: opts.diffColorAlt,
      aaColor: opts.aaColor,
    });

    const totalPixels = width * height;
    const diffPercentage = (diffPixelCount / totalPixels) * 100;
    const isMatch = diffPercentage <= opts.threshold * 100;

    // Save diff image if path provided
    let savedDiffPath: string | undefined;
    if (diffOutputPath) {
      const diffBuffer = PNG.sync.write(diff);
      await fs.writeFile(diffOutputPath, diffBuffer);
      savedDiffPath = diffOutputPath;
    }

    return {
      width,
      height,
      diffPixelCount,
      diffPercentage,
      isMatch,
      matchThreshold: opts.threshold,
      diffImagePath: savedDiffPath,
      executionTime: Date.now() - startTime,
    };
  } catch (error) {
    return {
      width: 0,
      height: 0,
      diffPixelCount: -1,
      diffPercentage: 100,
      isMatch: false,
      matchThreshold: opts.threshold,
      executionTime: Date.now() - startTime,
      error: (error as Error).message,
    };
  }
}

/**
 * Compare multiple breakpoints for a site
 */
export async function compareSiteBreakpoints(
  siteName: string,
  originalDir: string,
  localDir: string,
  outputDir: string,
  breakpoints: string[] = ['mobile', 'tablet', 'desktop', 'wide']
): Promise<ComparisonReport[]> {
  await fs.mkdir(outputDir, { recursive: true });

  const reports: ComparisonReport[] = [];

  for (const bp of breakpoints) {
    const originalPath = path.join(originalDir, `${bp}.png`);
    const localPath = path.join(localDir, `${bp}.png`);
    const diffPath = path.join(outputDir, `${siteName}-${bp}-diff.png`);

    // Check if files exist
    const [origExists, localExists] = await Promise.all([
      fs
        .access(originalPath)
        .then(() => true)
        .catch(() => false),
      fs
        .access(localPath)
        .then(() => true)
        .catch(() => false),
    ]);

    if (!origExists || !localExists) {
      reports.push({
        siteName,
        originalPath,
        localPath,
        breakpoint: bp,
        result: {
          width: 0,
          height: 0,
          diffPixelCount: -1,
          diffPercentage: 100,
          isMatch: false,
          matchThreshold: 0.1,
          executionTime: 0,
          error: `Missing files: original=${origExists}, local=${localExists}`,
        },
        timestamp: new Date().toISOString(),
      });
      continue;
    }

    const result = await compareImages(originalPath, localPath, diffPath);

    reports.push({
      siteName,
      originalPath,
      localPath,
      breakpoint: bp,
      result,
      timestamp: new Date().toISOString(),
    });
  }

  return reports;
}

/**
 * Generate HTML comparison report
 */
export async function generateComparisonReport(
  reports: ComparisonReport[],
  outputPath: string
): Promise<string> {
  const totalComparisons = reports.length;
  const passedComparisons = reports.filter((r) => r.result.isMatch).length;
  const failedComparisons = totalComparisons - passedComparisons;
  const avgDiffPercentage =
    reports.reduce((sum, r) => sum + r.result.diffPercentage, 0) / totalComparisons;

  const html = `
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>Visual Comparison Report</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 20px; background: #f5f5f5; }
    .container { max-width: 1400px; margin: 0 auto; }
    h1 { color: #1a1a1a; margin-bottom: 8px; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin: 24px 0; }
    .stat { background: white; padding: 20px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    .stat-value { font-size: 32px; font-weight: bold; }
    .stat-label { color: #666; margin-top: 4px; }
    .stat.pass .stat-value { color: #22c55e; }
    .stat.fail .stat-value { color: #ef4444; }
    .comparison { background: white; border-radius: 12px; margin: 16px 0; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    .comparison.pass { border-left: 4px solid #22c55e; }
    .comparison.fail { border-left: 4px solid #ef4444; }
    .comparison-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
    .comparison-title { font-size: 18px; font-weight: 600; }
    .comparison-badge { padding: 4px 12px; border-radius: 20px; font-size: 14px; font-weight: 500; }
    .comparison-badge.pass { background: #dcfce7; color: #166534; }
    .comparison-badge.fail { background: #fee2e2; color: #991b1b; }
    .images { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .image-box { text-align: center; }
    .image-box img { max-width: 100%; border: 1px solid #e5e5e5; border-radius: 8px; }
    .image-label { margin-top: 8px; font-size: 14px; color: #666; }
    .metrics { display: flex; gap: 24px; margin-top: 16px; padding-top: 16px; border-top: 1px solid #e5e5e5; }
    .metric { font-size: 14px; }
    .metric-value { font-weight: 600; }
    .error { color: #ef4444; font-size: 14px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🔍 Visual Comparison Report</h1>
    <p style="color: #666;">Generated: ${new Date().toISOString()}</p>

    <div class="summary">
      <div class="stat">
        <div class="stat-value">${totalComparisons}</div>
        <div class="stat-label">Total Comparisons</div>
      </div>
      <div class="stat pass">
        <div class="stat-value">${passedComparisons}</div>
        <div class="stat-label">Passed</div>
      </div>
      <div class="stat fail">
        <div class="stat-value">${failedComparisons}</div>
        <div class="stat-label">Failed</div>
      </div>
      <div class="stat">
        <div class="stat-value">${avgDiffPercentage.toFixed(2)}%</div>
        <div class="stat-label">Avg Difference</div>
      </div>
    </div>

    ${reports
      .map(
        (r) => `
    <div class="comparison ${r.result.isMatch ? 'pass' : 'fail'}">
      <div class="comparison-header">
        <div class="comparison-title">${r.siteName} - ${r.breakpoint}</div>
        <div class="comparison-badge ${r.result.isMatch ? 'pass' : 'fail'}">
          ${r.result.isMatch ? '✓ Match' : '✗ Mismatch'}
        </div>
      </div>

      ${
        r.result.error
          ? `<div class="error">Error: ${r.result.error}</div>`
          : `
      <div class="images">
        <div class="image-box">
          <img src="file://${r.originalPath}" alt="Original">
          <div class="image-label">Original</div>
        </div>
        <div class="image-box">
          <img src="file://${r.localPath}" alt="Local">
          <div class="image-label">Local</div>
        </div>
        ${
          r.result.diffImagePath
            ? `
        <div class="image-box">
          <img src="file://${r.result.diffImagePath}" alt="Diff">
          <div class="image-label">Difference</div>
        </div>
        `
            : ''
        }
      </div>

      <div class="metrics">
        <div class="metric">
          Size: <span class="metric-value">${r.result.width}×${r.result.height}</span>
        </div>
        <div class="metric">
          Diff Pixels: <span class="metric-value">${r.result.diffPixelCount.toLocaleString()}</span>
        </div>
        <div class="metric">
          Diff %: <span class="metric-value">${r.result.diffPercentage.toFixed(4)}%</span>
        </div>
        <div class="metric">
          Time: <span class="metric-value">${r.result.executionTime}ms</span>
        </div>
      </div>
      `
      }
    </div>
    `
      )
      .join('')}
  </div>
</body>
</html>
  `;

  await fs.writeFile(outputPath, html);
  return outputPath;
}

/**
 * Quick check if two images match within threshold
 */
export async function imagesMatch(
  img1Path: string,
  img2Path: string,
  threshold: number = 0.1
): Promise<boolean> {
  const result = await compareImages(img1Path, img2Path, undefined, {
    threshold,
  });
  return result.isMatch;
}

export default {
  compareImages,
  compareSiteBreakpoints,
  generateComparisonReport,
  imagesMatch,
};
