/**
import { Check, Code, Library } from 'lucide-react';

 * NCO Web Downloader - Library Detector Usage Examples
 */

import {
  detectLibraries,
  generateDetectionReport,
  injectCDNScripts,
  type LibraryDetectionResult,
} from './library-detector';

import { systemLogger } from '../logger';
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

  systemLogger.info('=== Example 1: Basic Detection ===');
  systemLogger.info('Detected libraries:', result.detected.length);
  result.detected.forEach((lib) => {
    systemLogger.info(`  - ${lib.name} (v${lib.version || 'unknown'})`);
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

  systemLogger.info('\n=== Example 2: Inline Code Detection ===');
  systemLogger.info('Detected from code analysis:', result.detected.length);
  result.detected.forEach((lib) => {
    systemLogger.info(`  - ${lib.name} [${lib.detectionMethod}]`);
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

  systemLogger.info('\n=== Example 3: Complete Detection ===');
  systemLogger.info(generateDetectionReport(result));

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

  systemLogger.info('\n=== Example 4: Auto-Inject CDN ===');
  systemLogger.info('CDN scripts to add:', result.cdnScriptTags.length);

  if (result.cdnScriptTags.length > 0) {
    const updatedHtml = injectCDNScripts(html, result.cdnScriptTags);
    systemLogger.info('\nUpdated HTML with CDN scripts:');
    systemLogger.info(updatedHtml);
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

  systemLogger.info('\n=== Example 5: Version Conflicts ===');
  if (result.versionConflicts.length > 0) {
    systemLogger.info('⚠️  Found version conflicts:');
    result.versionConflicts.forEach((conflict) => {
      systemLogger.info(`  ${conflict.library}:`);
      systemLogger.info(`    Current: v${conflict.detectedVersion}`);
      systemLogger.info(`    Recommended: v${conflict.recommendedVersion}`);
      systemLogger.info(`    Severity: ${conflict.severity}`);
    });
  } else {
    systemLogger.info('✅ No version conflicts detected');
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

  systemLogger.info('\n=== Example 6: Framework Detection ===');
  const incompatible = result.mappings.filter((m) => m.compatibility === 'incompatible');

  if (incompatible.length > 0) {
    systemLogger.info('⚠️  Detected incompatible frameworks:');
    incompatible.forEach((mapping) => {
      systemLogger.info(`  ${mapping.detected.name}:`);
      systemLogger.info(`    Action: ${mapping.action}`);
      systemLogger.info(`    Note: ${mapping.recommendation}`);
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

  systemLogger.info('\n=== Example 7: Webflow Site Analysis ===');
  systemLogger.info('📊 Summary:');
  systemLogger.info(`  Total detected: ${result.summary.totalDetected}`);
  systemLogger.info(`  Compatible: ${result.summary.compatible}`);
  systemLogger.info(`  Needs addition: ${result.summary.needsAddition}`);
  systemLogger.info(`  Incompatible: ${result.summary.incompatible}`);

  systemLogger.info('\n🔧 Recommendations:');
  result.mappings.forEach((mapping) => {
    if (mapping.recommendation) {
      systemLogger.info(`  ${mapping.detected.name}: ${mapping.recommendation}`);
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
  systemLogger.info('\n=== Example 8: Web Downloader Integration ===');

  // 1. Detect libraries
  const result = detectLibraries({
    html: downloadedHtml,
    js: downloadedJs,
  });

  systemLogger.info('Step 1: Library detection complete');
  systemLogger.info(`  Found ${result.detected.length} libraries`);

  // 2. Generate report
  const report = generateDetectionReport(result);
  systemLogger.info('\nStep 2: Generated detection report');

  // 3. Auto-inject missing CDN scripts
  let updatedHtml = downloadedHtml;
  if (result.cdnScriptTags.length > 0) {
    updatedHtml = injectCDNScripts(downloadedHtml, result.cdnScriptTags);
    systemLogger.info(`\nStep 3: Injected ${result.cdnScriptTags.length} CDN scripts`);
  } else {
    systemLogger.info('\nStep 3: No CDN scripts needed');
  }

  // 4. Check for issues
  if (result.versionConflicts.length > 0) {
    systemLogger.info(`\n⚠️  Warning: ${result.versionConflicts.length} version conflicts detected`);
  }

  if (result.summary.incompatible > 0) {
    systemLogger.info(`\n❌ Error: ${result.summary.incompatible} incompatible libraries detected`);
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
  systemLogger.info('🚀 NCO Library Detector - Examples\n');
  systemLogger.info('='.repeat(60));

  example1_BasicDetection();
  example2_InlineCodeDetection();
  example3_CompleteDetection();
  example4_AutoInjectCDN();
  example5_VersionConflicts();
  example6_FrameworkDetection();
  example7_WebflowSite();

  systemLogger.info('\n' + '='.repeat(60));
  systemLogger.info('✅ All examples completed');
}

// Uncomment to run examples
// runAllExamples();
