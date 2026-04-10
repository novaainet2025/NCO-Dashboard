#!/usr/bin/env node
/**
 * Bundle Size Analysis Script
 * TASK-P6-004: Performance Optimization
 *
 * Analyzes the production build to generate:
 * - Bundle size report
 * - Chunk breakdown
 * - Comparison with baseline
 * - Performance recommendations
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FileInfo {
  name: string;
  size: number;
  gzipSize?: number;
}

interface BundleAnalysis {
  totalSize: number;
  totalGzipSize: number;
  chunks: FileInfo[];
  assets: FileInfo[];
  recommendations: string[];
}

// Baseline targets (in bytes)
const BASELINE = {
  TOTAL_SIZE: 5 * 1024 * 1024, // 5MB
  JS_CHUNK_WARNING: 500 * 1024, // 500KB
  JS_CHUNK_CRITICAL: 1024 * 1024, // 1MB
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getFileSize(filePath: string): number {
  try {
    const stats = fs.statSync(filePath);
    return stats.size;
  } catch (error) {
    return 0;
  }
}

function analyzeDirectory(dirPath: string): FileInfo[] {
  const files: FileInfo[] = [];

  if (!fs.existsSync(dirPath)) {
    console.error(`Directory not found: ${dirPath}`);
    return files;
  }

  const items = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const item of items) {
    const fullPath = path.join(dirPath, item.name);

    if (item.isFile()) {
      files.push({
        name: item.name,
        size: getFileSize(fullPath),
      });
    } else if (item.isDirectory()) {
      // Recursively analyze subdirectories
      const subFiles = analyzeDirectory(fullPath);
      files.push(...subFiles.map(f => ({
        ...f,
        name: path.join(item.name, f.name),
      })));
    }
  }

  return files;
}

function analyzeBuild(): BundleAnalysis {
  const distPath = path.join(__dirname, '..', 'dist');
  const assetsPath = path.join(distPath, 'assets');

  console.log('Analyzing build output...\n');

  // Get all files
  const allFiles = analyzeDirectory(distPath);

  // Separate JS chunks and other assets
  const chunks = allFiles.filter(f => f.name.endsWith('.js'));
  const assets = allFiles.filter(f => !f.name.endsWith('.js'));

  // Calculate totals
  const totalSize = allFiles.reduce((sum, file) => sum + file.size, 0);
  const totalGzipSize = Math.floor(totalSize * 0.3); // Estimate ~30% compression

  const recommendations: string[] = [];

  // Analyze and provide recommendations
  if (totalSize > BASELINE.TOTAL_SIZE) {
    recommendations.push(
      `Total bundle size (${formatBytes(totalSize)}) exceeds target (${formatBytes(BASELINE.TOTAL_SIZE)})`
    );
  }

  chunks.forEach(chunk => {
    if (chunk.size > BASELINE.JS_CHUNK_CRITICAL) {
      recommendations.push(
        `CRITICAL: Chunk "${chunk.name}" is ${formatBytes(chunk.size)} (> ${formatBytes(BASELINE.JS_CHUNK_CRITICAL)}). Consider further code splitting.`
      );
    } else if (chunk.size > BASELINE.JS_CHUNK_WARNING) {
      recommendations.push(
        `WARNING: Chunk "${chunk.name}" is ${formatBytes(chunk.size)} (> ${formatBytes(BASELINE.JS_CHUNK_WARNING)}). Monitor this chunk.`
      );
    }
  });

  return {
    totalSize,
    totalGzipSize,
    chunks: chunks.sort((a, b) => b.size - a.size),
    assets: assets.sort((a, b) => b.size - a.size),
    recommendations,
  };
}

function generateReport(analysis: BundleAnalysis): void {
  console.log('='.repeat(80));
  console.log('BUNDLE SIZE ANALYSIS REPORT');
  console.log('='.repeat(80));
  console.log();

  // Summary
  console.log('SUMMARY');
  console.log('-'.repeat(80));
  console.log(`Total Bundle Size:     ${formatBytes(analysis.totalSize)}`);
  console.log(`Estimated Gzip Size:   ${formatBytes(analysis.totalGzipSize)}`);
  console.log(`Target Size:           ${formatBytes(BASELINE.TOTAL_SIZE)}`);
  console.log(`Status:                ${analysis.totalSize <= BASELINE.TOTAL_SIZE ? 'PASS' : 'FAIL'}`);
  console.log();

  // JavaScript Chunks
  console.log('JAVASCRIPT CHUNKS');
  console.log('-'.repeat(80));
  console.log(
    `${'Chunk Name'.padEnd(50)} ${'Size'.padStart(15)} ${'% of Total'.padStart(12)}`
  );
  console.log('-'.repeat(80));

  analysis.chunks.forEach(chunk => {
    const percentage = ((chunk.size / analysis.totalSize) * 100).toFixed(1);
    console.log(
      `${chunk.name.padEnd(50)} ${formatBytes(chunk.size).padStart(15)} ${(percentage + '%').padStart(12)}`
    );
  });
  console.log();

  // Assets (CSS, images, etc.)
  if (analysis.assets.length > 0) {
    console.log('OTHER ASSETS');
    console.log('-'.repeat(80));
    console.log(
      `${'Asset Name'.padEnd(50)} ${'Size'.padStart(15)} ${'% of Total'.padStart(12)}`
    );
    console.log('-'.repeat(80));

    analysis.assets.slice(0, 10).forEach(asset => {
      const percentage = ((asset.size / analysis.totalSize) * 100).toFixed(1);
      console.log(
        `${asset.name.padEnd(50)} ${formatBytes(asset.size).padStart(15)} ${(percentage + '%').padStart(12)}`
      );
    });

    if (analysis.assets.length > 10) {
      console.log(`... and ${analysis.assets.length - 10} more assets`);
    }
    console.log();
  }

  // Recommendations
  if (analysis.recommendations.length > 0) {
    console.log('RECOMMENDATIONS');
    console.log('-'.repeat(80));
    analysis.recommendations.forEach((rec, i) => {
      console.log(`${i + 1}. ${rec}`);
    });
    console.log();
  } else {
    console.log('RECOMMENDATIONS');
    console.log('-'.repeat(80));
    console.log('All chunks are within acceptable size limits!');
    console.log();
  }

  // Performance Targets
  console.log('PERFORMANCE TARGETS');
  console.log('-'.repeat(80));
  console.log(`Initial Load Time Target:    < 3s`);
  console.log(`First Contentful Paint:      < 1.5s`);
  console.log(`Largest Contentful Paint:    < 2.5s`);
  console.log(`Time to Interactive:         < 3.5s`);
  console.log();

  // Save report to file
  const reportPath = path.join(__dirname, '..', 'bundle-analysis-report.txt');
  const reportContent = generateTextReport(analysis);
  fs.writeFileSync(reportPath, reportContent);
  console.log(`Report saved to: ${reportPath}`);
  console.log('='.repeat(80));
}

function generateTextReport(analysis: BundleAnalysis): string {
  const lines: string[] = [];

  lines.push('='.repeat(80));
  lines.push('BUNDLE SIZE ANALYSIS REPORT');
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('='.repeat(80));
  lines.push('');

  lines.push('SUMMARY');
  lines.push('-'.repeat(80));
  lines.push(`Total Bundle Size:     ${formatBytes(analysis.totalSize)}`);
  lines.push(`Estimated Gzip Size:   ${formatBytes(analysis.totalGzipSize)}`);
  lines.push(`Target Size:           ${formatBytes(BASELINE.TOTAL_SIZE)}`);
  lines.push(`Status:                ${analysis.totalSize <= BASELINE.TOTAL_SIZE ? 'PASS' : 'FAIL'}`);
  lines.push('');

  lines.push('JAVASCRIPT CHUNKS');
  lines.push('-'.repeat(80));
  analysis.chunks.forEach(chunk => {
    const percentage = ((chunk.size / analysis.totalSize) * 100).toFixed(1);
    lines.push(`${chunk.name}: ${formatBytes(chunk.size)} (${percentage}%)`);
  });
  lines.push('');

  if (analysis.recommendations.length > 0) {
    lines.push('RECOMMENDATIONS');
    lines.push('-'.repeat(80));
    analysis.recommendations.forEach((rec, i) => {
      lines.push(`${i + 1}. ${rec}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

function compareWithBaseline(): void {
  const baselinePath = path.join(__dirname, '..', 'baseline-bundle-size.json');

  if (!fs.existsSync(baselinePath)) {
    console.log('\nNo baseline found. Creating baseline from current build...');
    const analysis = analyzeBuild();
    const baseline = {
      date: new Date().toISOString(),
      totalSize: analysis.totalSize,
      chunks: analysis.chunks.map(c => ({ name: c.name, size: c.size })),
    };
    fs.writeFileSync(baselinePath, JSON.stringify(baseline, null, 2));
    console.log(`Baseline saved to: ${baselinePath}\n`);
    return;
  }

  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf-8'));
  const current = analyzeBuild();

  console.log('\nCOMPARISON WITH BASELINE');
  console.log('-'.repeat(80));
  console.log(`Baseline Date:    ${new Date(baseline.date).toLocaleString()}`);
  console.log(`Baseline Size:    ${formatBytes(baseline.totalSize)}`);
  console.log(`Current Size:     ${formatBytes(current.totalSize)}`);

  const diff = current.totalSize - baseline.totalSize;
  const diffPercent = ((diff / baseline.totalSize) * 100).toFixed(1);

  if (diff > 0) {
    console.log(`Difference:       +${formatBytes(diff)} (+${diffPercent}%)`);
  } else if (diff < 0) {
    console.log(`Difference:       ${formatBytes(diff)} (${diffPercent}%)`);
  } else {
    console.log(`Difference:       No change`);
  }
  console.log();
}

// Main execution
function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log('Bundle Size Analyzer');
    console.log('');
    console.log('Usage: npm run analyze:bundle [options]');
    console.log('');
    console.log('Options:');
    console.log('  --compare    Compare with baseline');
    console.log('  --help, -h   Show this help message');
    process.exit(0);
  }

  if (args.includes('--compare')) {
    compareWithBaseline();
  } else {
    const analysis = analyzeBuild();
    generateReport(analysis);
  }
}

main();
