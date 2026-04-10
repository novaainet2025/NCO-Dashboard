/**
 * NCO Web Downloader - Library Detector Usage Examples
 */

import {
  detectLibraries,
  generateDetectionReport,
  injectCDNScripts,
  type LibraryDetectionResult,
} from './library-detector';

/**
 * Example 1: Basic Detection from HTML
 */
export function example1_BasicDetection() {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Example Site</title>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js"></script>
        <script src="https://code.jquery.com/jquery-3.7.1.min.js"></script>
      </head>
      <body>
        <h1>Hello World</h1>
      </body>
    </html>
  `;

  const result = detectLibraries({ html });

  console.log('=== Example 1: Basic Detection ===');
  console.log('Detected libraries:', result.detected.length);
  result.detected.forEach((lib) => {
    console.log(`  - ${lib.name} (v${lib.version || 'unknown'})`);
  });

  return result;
}

/**
 * Example 2: Detection with Inline Code Analysis
 */
export function example2_InlineCodeDetection() {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Animation Site</title>
      </head>
      <body>
        <div class="box"></div>
      </body>
    </html>
  `;

  const js = `
    // GSAP animation without CDN script tag
    gsap.to('.box', {
      x: 100,
      duration: 1,
      scrollTrigger: {
        trigger: '.box',
        start: 'top center',
        end: 'bottom center',
        scrub: true
      }
    });

    // Lottie animation
    const animation = lottie.loadAnimation({
      container: document.getElementById('lottie'),
      path: 'animation.json',
      autoplay: true
    });
  `;

  const result = detectLibraries({ html, js });

  console.log('\n=== Example 2: Inline Code Detection ===');
  console.log('Detected from code analysis:', result.detected.length);
  result.detected.forEach((lib) => {
    console.log(`  - ${lib.name} [${lib.detectionMethod}]`);
  });

  return result;
}

/**
 * Example 3: Complete Detection with Window Objects
 */
export function example3_CompleteDetection() {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <script src="https://unpkg.com/framer-motion@latest"></script>
      </head>
      <body>
        <div id="app"></div>
      </body>
    </html>
  `;

  const js = `
    import { motion } from 'framer-motion';
    import React from 'react';
  `;

  // Simulated window objects (from browser runtime)
  const windowObjects = ['React', 'ReactDOM', 'motion'];

  const result = detectLibraries({ html, js, windowObjects });

  console.log('\n=== Example 3: Complete Detection ===');
  console.log(generateDetectionReport(result));

  return result;
}

/**
 * Example 4: Automatic CDN Script Injection
 */
export function example4_AutoInjectCDN() {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Site Without Libraries</title>
      </head>
      <body>
        <div class="animated"></div>
      </body>
    </html>
  `;

  const js = `
    // Code using GSAP but no script tag
    gsap.to('.animated', { x: 100 });
  `;

  const result = detectLibraries({ html, js });

  console.log('\n=== Example 4: Auto-Inject CDN ===');
  console.log('CDN scripts to add:', result.cdnScriptTags.length);

  if (result.cdnScriptTags.length > 0) {
    const updatedHtml = injectCDNScripts(html, result.cdnScriptTags);
    console.log('\nUpdated HTML with CDN scripts:');
    console.log(updatedHtml);
    return updatedHtml;
  }

  return html;
}

/**
 * Example 5: Version Conflict Detection
 */
export function example5_VersionConflicts() {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <script src="https://code.jquery.com/jquery-2.0.0.min.js"></script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/2.0.0/TweenMax.min.js"></script>
      </head>
      <body></body>
    </html>
  `;

  const result = detectLibraries({ html });

  console.log('\n=== Example 5: Version Conflicts ===');
  if (result.versionConflicts.length > 0) {
    console.log('⚠️  Found version conflicts:');
    result.versionConflicts.forEach((conflict) => {
      console.log(`  ${conflict.library}:`);
      console.log(`    Current: v${conflict.detectedVersion}`);
      console.log(`    Recommended: v${conflict.recommendedVersion}`);
      console.log(`    Severity: ${conflict.severity}`);
    });
  } else {
    console.log('✅ No version conflicts detected');
  }

  return result;
}

/**
 * Example 6: Framework Detection
 */
export function example6_FrameworkDetection() {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <script src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
        <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
      </head>
      <body>
        <div id="root"></div>
      </body>
    </html>
  `;

  const result = detectLibraries({ html });

  console.log('\n=== Example 6: Framework Detection ===');
  const incompatible = result.mappings.filter((m) => m.compatibility === 'incompatible');

  if (incompatible.length > 0) {
    console.log('⚠️  Detected incompatible frameworks:');
    incompatible.forEach((mapping) => {
      console.log(`  ${mapping.detected.name}:`);
      console.log(`    Action: ${mapping.action}`);
      console.log(`    Note: ${mapping.recommendation}`);
    });
  }

  return result;
}

/**
 * Example 7: Real-World Webflow Site
 */
export function example7_WebflowSite() {
  const html = `
    <!DOCTYPE html>
    <html data-wf-domain="example.webflow.io">
      <head>
        <meta charset="utf-8">
        <title>Webflow Site</title>
        <script src="https://d3e54v103j8qbb.cloudfront.net/js/jquery-3.5.1.min.dc5e7f18c8.js"></script>
        <script src="https://cdn.prod.website-files.com/js/webflow.js"></script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js"></script>
      </head>
      <body></body>
    </html>
  `;

  const result = detectLibraries({ html });

  console.log('\n=== Example 7: Webflow Site Analysis ===');
  console.log('📊 Summary:');
  console.log(`  Total detected: ${result.summary.totalDetected}`);
  console.log(`  Compatible: ${result.summary.compatible}`);
  console.log(`  Needs addition: ${result.summary.needsAddition}`);
  console.log(`  Incompatible: ${result.summary.incompatible}`);

  console.log('\n🔧 Recommendations:');
  result.mappings.forEach((mapping) => {
    if (mapping.recommendation) {
      console.log(`  ${mapping.detected.name}: ${mapping.recommendation}`);
    }
  });

  return result;
}

/**
 * Example 8: Integration with Web Downloader
 */
export async function example8_WebDownloaderIntegration(
  downloadedHtml: string,
  downloadedJs: string
): Promise<{ updatedHtml: string; report: string }> {
  console.log('\n=== Example 8: Web Downloader Integration ===');

  // 1. Detect libraries
  const result = detectLibraries({
    html: downloadedHtml,
    js: downloadedJs,
  });

  console.log('Step 1: Library detection complete');
  console.log(`  Found ${result.detected.length} libraries`);

  // 2. Generate report
  const report = generateDetectionReport(result);
  console.log('\nStep 2: Generated detection report');

  // 3. Auto-inject missing CDN scripts
  let updatedHtml = downloadedHtml;
  if (result.cdnScriptTags.length > 0) {
    updatedHtml = injectCDNScripts(downloadedHtml, result.cdnScriptTags);
    console.log(`\nStep 3: Injected ${result.cdnScriptTags.length} CDN scripts`);
  } else {
    console.log('\nStep 3: No CDN scripts needed');
  }

  // 4. Check for issues
  if (result.versionConflicts.length > 0) {
    console.log(`\n⚠️  Warning: ${result.versionConflicts.length} version conflicts detected`);
  }

  if (result.summary.incompatible > 0) {
    console.log(`\n❌ Error: ${result.summary.incompatible} incompatible libraries detected`);
  }

  return {
    updatedHtml,
    report,
  };
}

/**
 * Run all examples
 */
export function runAllExamples() {
  console.log('🚀 NCO Library Detector - Examples\n');
  console.log('='.repeat(60));

  example1_BasicDetection();
  example2_InlineCodeDetection();
  example3_CompleteDetection();
  example4_AutoInjectCDN();
  example5_VersionConflicts();
  example6_FrameworkDetection();
  example7_WebflowSite();

  console.log('\n' + '='.repeat(60));
  console.log('✅ All examples completed');
}

// Uncomment to run examples
// runAllExamples();
