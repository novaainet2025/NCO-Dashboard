/**
import { Download, Hash, Link } from 'lucide-react';

 * Link Rewriter Usage Examples
 *
 * This file demonstrates practical usage of the Link Rewriter Engine
 */

import {
  LinkRewriter,
  rewriteHtmlLinks,
  rewriteCssLinks,
  rewriteJsLinks,
  type LinkRewriteOptions,
} from '../link-rewriter';

// ============================================================================
// Example 1: Basic HTML Link Rewriting
// ============================================================================

export function example1_BasicHtmlRewriting() {
  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <link rel="stylesheet" href="https://example.com/styles/main.css">
        <script src="https://example.com/js/app.js"></script>
      </head>
      <body>
        <img src="https://example.com/images/logo.png" alt="Logo">
        <a href="https://example.com/about.html">About</a>
        <a href="https://external.com/page.html">External</a>
      </body>
    </html>
  `;

  const result = rewriteHtmlLinks(html, {
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
    skipExternal: true, // Keep external links unchanged
  });

  console.log('Original HTML length:', html.length);
  console.log('Rewritten HTML length:', result.length);
  console.log('Links to example.com rewritten to relative paths');
  console.log('Links to external.com preserved');

  return result;
}

// ============================================================================
// Example 2: CSS URL Rewriting
// ============================================================================

export function example2_CssRewriting() {
  const css = `
    @import "https://example.com/fonts/roboto.css";

    .header {
      background: url(https://example.com/images/header-bg.png);
    }

    .card {
      background-image: url("https://example.com/images/card-bg.jpg");
    }

    @font-face {
      font-family: 'Custom';
      src: url(https://example.com/fonts/custom.woff2);
    }
  `;

  const result = rewriteCssLinks(css, {
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
  });

  console.log('CSS URLs rewritten to relative paths');
  console.log('Result includes ./fonts/ and ./images/ paths');

  return result;
}

// ============================================================================
// Example 3: JavaScript Module Rewriting
// ============================================================================

export function example3_JavaScriptRewriting() {
  const js = `
    import { utils } from "https://example.com/lib/utils.js";
    import config from "https://example.com/config.js";

    async function loadModule() {
      const module = await import("https://example.com/modules/feature.js");
      return module.default;
    }

    fetch("https://example.com/api/data.json")
      .then(res => res.json())
      .then(data => console.log(data));

    const xhr = new XMLHttpRequest();
    xhr.open("GET", "https://example.com/api/users.json");
    xhr.send();
  `;

  const result = rewriteJsLinks(js, {
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
  });

  console.log('JavaScript imports and fetch URLs rewritten');
  console.log('Static and dynamic imports converted to relative paths');

  return result;
}

// ============================================================================
// Example 4: Advanced Options - Custom Path Mappings
// ============================================================================

export function example4_CustomMappings() {
  const html = `
    <a href="https://example.com/old-page.html">Old Page</a>
    <a href="https://example.com/legacy/contact.html">Contact</a>
    <img src="https://example.com/v1/images/logo.png" alt="Logo">
  `;

  const result = rewriteHtmlLinks(html, {
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
    pathMappings: {
      'https://example.com/old-page.html': './new-page.html',
      'https://example.com/legacy/contact.html': './contact.html',
      'https://example.com/v1/images/logo.png': './assets/logo.png',
    },
  });

  console.log('URLs mapped to custom paths:');
  console.log('  old-page.html → new-page.html');
  console.log('  legacy/contact.html → contact.html');
  console.log('  v1/images/logo.png → assets/logo.png');

  return result;
}

// ============================================================================
// Example 5: Preserve Query Strings and Hash Fragments
// ============================================================================

export function example5_PreserveUrlParts() {
  const html = `
    <a href="https://example.com/page.html?id=123&lang=en">Page with params</a>
    <a href="https://example.com/docs.html#section-2">Docs anchor</a>
    <a href="https://example.com/search.html?q=test#results">Search results</a>
  `;

  const result = rewriteHtmlLinks(html, {
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
    preserveQueryString: true,
    preserveHash: true,
  });

  console.log('URLs with query strings and hashes preserved:');
  console.log('  page.html?id=123&lang=en → ./page.html?id=123&lang=en');
  console.log('  docs.html#section-2 → ./docs.html#section-2');

  return result;
}

// ============================================================================
// Example 6: Class-Based API with Detailed Results
// ============================================================================

export function example6_DetailedResults() {
  const html = `
    <a href="https://example.com/page1.html">Page 1</a>
    <a href="https://example.com/page2.html">Page 2</a>
    <img src="https://example.com/image.png">
    <a href="https://invalid-url::://">Broken URL</a>
  `;

  const rewriter = new LinkRewriter({
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
  });

  const result = rewriter.rewriteHtml(html);

  console.log('=== Rewrite Results ===');
  console.log('Links rewritten:', result.linksRewritten);
  console.log('\nRewrites:');
  result.rewrittenUrls.forEach(({ original, rewritten }) => {
    console.log(`  ${original} → ${rewritten}`);
  });

  if (result.errors.length > 0) {
    console.log('\nErrors:');
    result.errors.forEach(({ url, error }) => {
      console.log(`  ${url}: ${error}`);
    });
  }

  return result;
}

// ============================================================================
// Example 7: Batch File Processing
// ============================================================================

export async function example7_BatchProcessing() {
  const files = [
    {
      path: 'index.html',
      content: '<a href="https://example.com/about.html">About</a>',
      type: 'html' as const,
    },
    {
      path: 'styles/main.css',
      content: '.bg { background: url(https://example.com/bg.png); }',
      type: 'css' as const,
    },
    {
      path: 'js/app.js',
      content: 'fetch("https://example.com/data.json")',
      type: 'js' as const,
    },
  ];

  const options: LinkRewriteOptions = {
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
  };

  const results = await LinkRewriter.batchRewrite(files, options);

  console.log('=== Batch Processing Results ===');
  console.log('Files processed:', results.size);

  results.forEach((result, filePath) => {
    console.log(`\n${filePath}:`);
    console.log(`  Links rewritten: ${result.linksRewritten}`);
    if (result.errors.length > 0) {
      console.log(`  Errors: ${result.errors.length}`);
    }
  });

  // Generate comprehensive report
  const report = LinkRewriter.generateReport(results);
  console.log('\n' + report);

  return results;
}

// ============================================================================
// Example 8: Real-World Scenario - Complete Website Download
// ============================================================================

export async function example8_CompleteWebsiteRewrite() {
  // Simulated downloaded website structure
  const downloadedSite = {
    'index.html': `
      <!DOCTYPE html>
      <html>
        <head>
          <link rel="stylesheet" href="https://example.com/css/main.css">
          <script src="https://example.com/js/app.js"></script>
        </head>
        <body>
          <img src="https://example.com/images/hero.jpg">
          <a href="https://example.com/about.html">About</a>
        </body>
      </html>
    `,
    'about.html': `
      <!DOCTYPE html>
      <html>
        <head>
          <link rel="stylesheet" href="https://example.com/css/main.css">
        </head>
        <body>
          <a href="https://example.com/index.html">Home</a>
          <img src="https://example.com/images/team.jpg">
        </body>
      </html>
    `,
    'css/main.css': `
      @import "https://example.com/css/reset.css";
      body { background: url(https://example.com/images/bg.png); }
    `,
    'js/app.js': `
      import { api } from "https://example.com/js/api.js";
      fetch("https://example.com/data/config.json");
    `,
  };

  const files = Object.entries(downloadedSite).map(([path, content]) => ({
    path,
    content,
    type: (path.endsWith('.html') ? 'html' : path.endsWith('.css') ? 'css' : 'js') as
      | 'html'
      | 'css'
      | 'js',
  }));

  const results = await LinkRewriter.batchRewrite(files, {
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
    preserveHash: true,
    skipExternal: true,
  });

  console.log('=== Complete Website Rewrite ===');
  console.log('Total files:', results.size);

  let totalLinks = 0;
  results.forEach((result) => {
    totalLinks += result.linksRewritten;
  });

  console.log('Total links rewritten:', totalLinks);
  console.log('\nAll internal links converted to relative paths');
  console.log('Website ready for local preview!');

  return results;
}

// ============================================================================
// Example 9: Handling Complex srcset Attributes
// ============================================================================

export function example9_ResponsiveImages() {
  const html = `
    <picture>
      <source
        srcset="https://example.com/images/hero-desktop.jpg 1920w,
                https://example.com/images/hero-tablet.jpg 1024w,
                https://example.com/images/hero-mobile.jpg 640w"
        sizes="(min-width: 1200px) 1920px, (min-width: 768px) 1024px, 640px">
      <img
        srcset="https://example.com/images/hero.jpg 1x,
                https://example.com/images/hero@2x.jpg 2x,
                https://example.com/images/hero@3x.jpg 3x"
        src="https://example.com/images/hero.jpg"
        alt="Hero">
    </picture>
  `;

  const result = rewriteHtmlLinks(html, {
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
  });

  console.log('Responsive image srcset attributes rewritten');
  console.log('All image variants converted to relative paths');
  console.log('Descriptors (1x, 2x, 640w, etc.) preserved');

  return result;
}

// ============================================================================
// Example 10: Data Attributes and Lazy Loading
// ============================================================================

export function example10_LazyLoadingImages() {
  const html = `
    <img
      src="https://example.com/images/placeholder.svg"
      data-src="https://example.com/images/actual.jpg"
      data-srcset="https://example.com/images/actual-1x.jpg 1x,
                   https://example.com/images/actual-2x.jpg 2x"
      data-background="https://example.com/images/bg.jpg"
      class="lazy">

    <div
      data-url="https://example.com/api/content"
      data-image="https://example.com/images/cover.jpg">
    </div>
  `;

  const result = rewriteHtmlLinks(html, {
    baseUrl: 'https://example.com',
    outputDir: './downloads/example',
  });

  console.log('Lazy loading data attributes rewritten:');
  console.log('  data-src');
  console.log('  data-srcset');
  console.log('  data-background');
  console.log('  data-url');
  console.log('  data-image');

  return result;
}

// ============================================================================
// Run all examples
// ============================================================================

export function runAllExamples() {
  console.log('\n========================================');
  console.log('Link Rewriter Examples');
  console.log('========================================\n');

  console.log('--- Example 1: Basic HTML Rewriting ---');
  example1_BasicHtmlRewriting();

  console.log('\n--- Example 2: CSS Rewriting ---');
  example2_CssRewriting();

  console.log('\n--- Example 3: JavaScript Rewriting ---');
  example3_JavaScriptRewriting();

  console.log('\n--- Example 4: Custom Mappings ---');
  example4_CustomMappings();

  console.log('\n--- Example 5: Preserve URL Parts ---');
  example5_PreserveUrlParts();

  console.log('\n--- Example 6: Detailed Results ---');
  example6_DetailedResults();

  console.log('\n--- Example 7: Batch Processing ---');
  example7_BatchProcessing();

  console.log('\n--- Example 8: Complete Website ---');
  example8_CompleteWebsiteRewrite();

  console.log('\n--- Example 9: Responsive Images ---');
  example9_ResponsiveImages();

  console.log('\n--- Example 10: Lazy Loading ---');
  example10_LazyLoadingImages();

  console.log('\n========================================');
  console.log('All examples completed!');
  console.log('========================================\n');
}

// Uncomment to run examples
// runAllExamples();
