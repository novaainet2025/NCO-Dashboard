/**
 * Auto-Fix System - Phase 2.3 Usage Examples
 * Demonstrates integration with 3-layer validation engine
 */

import { AutoFixSystem, AnimationFixResult } from './auto-fix-system';
import { AnimationComparisonEngine, runComparison } from './animation-comparison-engine';

// ============================================
// Example 1: Basic Auto-Fix Usage
// ============================================

async function example1_BasicAutoFix() {
  console.log('=== Example 1: Basic Auto-Fix ===');

  const downloadDir = './downloads/dl-1766588237846-43s9tav';
  const autoFix = new AutoFixSystem();

  // Run comparison
  const result = await runComparison(
    'https://awakeagency.webflow.io/',
    'http://localhost:8000/dl-1766588237846-43s9tav/'
  );

  console.log(`Initial Score: ${result.summary.score}%`);
  console.log(`Status: ${result.summary.status}`);

  // Apply fixes
  const fixes = await autoFix.fixAnimationIssues(result, downloadDir);

  console.log('\nFixes Applied:');
  for (const fix of fixes) {
    console.log(
      `- ${fix.type}: ${fix.issuesFixed} issues fixed in ${fix.filesModified.length} files`
    );
    fix.details.forEach((d) => console.log(`  ${d}`));
  }
}

// ============================================
// Example 2: Auto-Fix with Re-Verification Loop
// ============================================

async function example2_AutoFixAndVerify() {
  console.log('=== Example 2: Auto-Fix with Re-Verification ===');

  const downloadDir = './downloads/dl-1766588237846-43s9tav';
  const autoFix = new AutoFixSystem();

  const result = await autoFix.autoFixAndVerify(
    'https://awakeagency.webflow.io/',
    'http://localhost:8000/dl-1766588237846-43s9tav/',
    downloadDir,
    async () => {
      return await runComparison(
        'https://awakeagency.webflow.io/',
        'http://localhost:8000/dl-1766588237846-43s9tav/'
      );
    },
    3 // max attempts
  );

  console.log('\n=== Final Results ===');
  console.log(`Attempts: ${result.attempts}`);
  console.log(`Success: ${result.success}`);
  console.log(`Final Score: ${result.finalResult.summary.score}%`);
  console.log(`Total Fixes: ${result.fixesApplied.length}`);

  console.log('\nAll Fixes Applied:');
  for (const fix of result.fixesApplied) {
    console.log(`\n${fix.type.toUpperCase()}: ${fix.success ? 'SUCCESS' : 'FAILED'}`);
    console.log(`  Issues Fixed: ${fix.issuesFixed}`);
    console.log(`  Files Modified: ${fix.filesModified.length}`);
    fix.details.forEach((d) => console.log(`  - ${d}`));
  }
}

// ============================================
// Example 3: Individual Fix Methods
// ============================================

async function example3_IndividualFixes() {
  console.log('=== Example 3: Individual Fix Methods ===');

  const downloadDir = './downloads/dl-1766588237846-43s9tav';
  const autoFix = new AutoFixSystem();

  // Fix 1: Remove Lenis duplicates
  console.log('\n--- Lenis Duplicate Removal ---');
  const result = await runComparison(
    'https://awakeagency.webflow.io/',
    'http://localhost:8000/dl-1766588237846-43s9tav/'
  );

  // Access private method through reflection for demo
  const lenisFix = await (autoFix as any).fixLenisDuplicates(downloadDir);
  console.log(`Result: ${lenisFix.success}`);
  console.log(`Issues Fixed: ${lenisFix.issuesFixed}`);
  console.log(`Files Modified: ${lenisFix.filesModified.length}`);
  lenisFix.details.forEach((d: string) => console.log(`  ${d}`));

  // Fix 2: GSAP Plugin Registration
  console.log('\n--- GSAP Plugin Registration ---');
  const gsapFix = await (autoFix as any).fixGSAPPlugins(downloadDir);
  console.log(`Result: ${gsapFix.success}`);
  console.log(`Issues Fixed: ${gsapFix.issuesFixed}`);
  console.log(`Files Modified: ${gsapFix.filesModified.length}`);
  gsapFix.details.forEach((d: string) => console.log(`  ${d}`));

  // Fix 3: CSS Variable Fallbacks
  console.log('\n--- CSS Variable Fallbacks ---');
  const cssVarFix = await (autoFix as any).fixCSSVariables(downloadDir);
  console.log(`Result: ${cssVarFix.success}`);
  console.log(`Issues Fixed: ${cssVarFix.issuesFixed}`);
  console.log(`Files Modified: ${cssVarFix.filesModified.length}`);
  cssVarFix.details.forEach((d: string) => console.log(`  ${d}`));

  // Fix 4: ScrollTrigger Initialization
  console.log('\n--- ScrollTrigger Initialization ---');
  const scrollTriggerFix = await (autoFix as any).fixScrollTriggerInit(downloadDir);
  console.log(`Result: ${scrollTriggerFix.success}`);
  console.log(`Issues Fixed: ${scrollTriggerFix.issuesFixed}`);
  console.log(`Files Modified: ${scrollTriggerFix.filesModified.length}`);
  scrollTriggerFix.details.forEach((d: string) => console.log(`  ${d}`));
}

// ============================================
// Example 4: Integration with Coverage Engine
// ============================================

async function example4_WithCoverageEngine() {
  console.log('=== Example 4: Integration with Coverage Engine ===');

  const downloadDir = './downloads/dl-1766588237846-43s9tav';
  const autoFix = new AutoFixSystem();

  // Assume coverage report is generated
  const mockCoverageReport = {
    downloadDir,
    images: { issues: [], total: 100, passed: 100 },
    css: { issues: [], total: 10, passed: 10 },
    links: { issues: [], total: 50, passed: 50 },
    fonts: { issues: [], total: 5, passed: 5 },
    animations: {
      issues: [
        {
          resource: 'js/lenis.min.js',
          reason: 'Duplicate Lenis definition detected',
          fixable: true,
        },
        {
          resource: 'js/gsap-animations.js',
          reason: 'ScrollTrigger used but not registered',
          fixable: true,
        },
      ],
      total: 20,
      passed: 18,
    },
  };

  // Apply fixes from coverage report
  const fixes = await autoFix.fixWithProgress(
    mockCoverageReport as any,
    'https://awakeagency.webflow.io/',
    (current, total) => {
      console.log(`Progress: ${current}/${total}`);
    }
  );

  console.log('\nFix Results:');
  for (const fix of fixes) {
    console.log(`- ${fix.resource}: ${fix.strategy} - ${fix.success ? 'SUCCESS' : 'FAILED'}`);
    if (fix.details) console.log(`  ${fix.details}`);
  }
}

// ============================================
// Example 5: Custom Fix Configuration
// ============================================

async function example5_CustomConfiguration() {
  console.log('=== Example 5: Custom Configuration ===');

  const downloadDir = './downloads/dl-1766588237846-43s9tav';

  // Custom configuration
  const autoFix = new AutoFixSystem({
    maxRetries: 5,
    timeoutMs: 15000,
    enableFallbacks: true,
    fallbackImage:
      'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect fill="%23f3f4f6" width="200" height="200"/><text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="%239ca3af" font-family="sans-serif">Image</text></svg>',
  });

  // Set custom download function
  autoFix.setDownloadFunction(async (url: string, savePath: string) => {
    console.log(`Custom download: ${url} -> ${savePath}`);
    // Implement custom download logic here
    return true;
  });

  const result = await runComparison(
    'https://awakeagency.webflow.io/',
    'http://localhost:8000/dl-1766588237846-43s9tav/'
  );

  const fixes = await autoFix.fixAnimationIssues(result, downloadDir);

  console.log('\nCustom Fixes Applied:');
  for (const fix of fixes) {
    console.log(`- ${fix.type}: ${fix.issuesFixed} issues fixed`);
  }
}

// ============================================
// Example 6: Error Handling
// ============================================

async function example6_ErrorHandling() {
  console.log('=== Example 6: Error Handling ===');

  const downloadDir = './non-existent-dir';
  const autoFix = new AutoFixSystem();

  try {
    const result = await runComparison(
      'https://awakeagency.webflow.io/',
      'http://localhost:8000/dl-1766588237846-43s9tav/'
    );

    const fixes = await autoFix.fixAnimationIssues(result, downloadDir);

    for (const fix of fixes) {
      if (!fix.success) {
        console.log(`Fix ${fix.type} FAILED:`);
        fix.details.forEach((d) => console.log(`  ${d}`));
      }
    }
  } catch (error) {
    console.error('Error during auto-fix:', error);
  }
}

// ============================================
// Example 7: Before/After Comparison
// ============================================

async function example7_BeforeAfterComparison() {
  console.log('=== Example 7: Before/After Comparison ===');

  const downloadDir = './downloads/dl-1766588237846-43s9tav';
  const autoFix = new AutoFixSystem();

  // Before
  const beforeResult = await runComparison(
    'https://awakeagency.webflow.io/',
    'http://localhost:8000/dl-1766588237846-43s9tav/'
  );

  console.log('BEFORE:');
  console.log(`  Score: ${beforeResult.summary.score}%`);
  console.log(`  Passed: ${beforeResult.summary.passed}/${beforeResult.summary.totalTests}`);
  console.log(`  Layer 1 (Static): ${beforeResult.layers.static.jsMatch ? 'PASS' : 'FAIL'}`);
  console.log(`  Layer 2 (Dynamic): ${beforeResult.layers.dynamic.passed ? 'PASS' : 'FAIL'}`);
  console.log(`  Layer 3 (Visual): ${beforeResult.layers.visual.passed ? 'PASS' : 'FAIL'}`);

  // Apply fixes
  const fixes = await autoFix.fixAnimationIssues(beforeResult, downloadDir);

  // After
  const afterResult = await runComparison(
    'https://awakeagency.webflow.io/',
    'http://localhost:8000/dl-1766588237846-43s9tav/'
  );

  console.log('\nAFTER:');
  console.log(`  Score: ${afterResult.summary.score}%`);
  console.log(`  Passed: ${afterResult.summary.passed}/${afterResult.summary.totalTests}`);
  console.log(`  Layer 1 (Static): ${afterResult.layers.static.jsMatch ? 'PASS' : 'FAIL'}`);
  console.log(`  Layer 2 (Dynamic): ${afterResult.layers.dynamic.passed ? 'PASS' : 'FAIL'}`);
  console.log(`  Layer 3 (Visual): ${afterResult.layers.visual.passed ? 'PASS' : 'FAIL'}`);

  console.log('\nIMPROVEMENT:');
  console.log(`  Score: +${afterResult.summary.score - beforeResult.summary.score}%`);
  console.log(`  Issues Fixed: ${fixes.reduce((sum, f) => sum + f.issuesFixed, 0)}`);
  console.log(`  Files Modified: ${[...new Set(fixes.flatMap((f) => f.filesModified))].length}`);
}

// ============================================
// Run Examples
// ============================================

async function runAllExamples() {
  console.log('NCO Web Downloader - Auto-Fix System Examples\n');

  try {
    await example1_BasicAutoFix();
    console.log('\n' + '='.repeat(60) + '\n');

    await example2_AutoFixAndVerify();
    console.log('\n' + '='.repeat(60) + '\n');

    await example3_IndividualFixes();
    console.log('\n' + '='.repeat(60) + '\n');

    await example4_WithCoverageEngine();
    console.log('\n' + '='.repeat(60) + '\n');

    await example5_CustomConfiguration();
    console.log('\n' + '='.repeat(60) + '\n');

    await example6_ErrorHandling();
    console.log('\n' + '='.repeat(60) + '\n');

    await example7_BeforeAfterComparison();
    console.log('\n' + '='.repeat(60) + '\n');

    console.log('\nAll examples completed successfully!');
  } catch (error) {
    console.error('Example execution failed:', error);
    process.exit(1);
  }
}

// CLI execution
if (typeof require !== 'undefined' && require.main === module) {
  runAllExamples();
}

export {
  example1_BasicAutoFix,
  example2_AutoFixAndVerify,
  example3_IndividualFixes,
  example4_WithCoverageEngine,
  example5_CustomConfiguration,
  example6_ErrorHandling,
  example7_BeforeAfterComparison,
};
