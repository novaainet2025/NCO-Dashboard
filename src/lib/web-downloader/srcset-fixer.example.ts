/**
import { Building, Download, Save } from 'lucide-react';

 * Examples and usage guide for srcset-fixer module
 *
 * This module provides utilities for handling responsive image srcset attributes
 * when downloading HTML pages. It allows you to replace external URLs with local paths
 * while preserving image descriptors (1x, 2x, 480w, 1200w, etc.)
 */

import {
  fixSrcsetUrls,
  parseSrcset,
  buildSrcset,
  extractSrcsetUrls,
  validateSrcset,
  resolveSrcsetUrls,
  filterSrcset,
} from './srcset-fixer';

import { systemLogger } from '../logger';
/**
 * Example 1: Basic URL replacement
 *
 * Scenario: You've downloaded a website and need to update all srcset URLs
 * to point to local copies
 */
export function example1_basicUrlReplacement() {
  const html = `
    <img
      src="thumbnail.jpg"
      srcset="https://example.com/images/small.jpg 480w, https://example.com/images/large.jpg 1200w"
      alt="Example image"
    >
  `;

  // Create a map of original URLs to local paths
  const urlMap = new Map<string, string>([
    ['https://example.com/images/small.jpg', '/downloads/images/small.jpg'],
    ['https://example.com/images/large.jpg', '/downloads/images/large.jpg'],
  ]);

  // Fix all srcset attributes
  const fixedHtml = fixSrcsetUrls(html, urlMap);

  systemLogger.info('Original:', html);
  systemLogger.info('Fixed:', fixedHtml);

  // Result:
  // srcset="/downloads/images/small.jpg 480w, /downloads/images/large.jpg 1200w"
}

/**
 * Example 2: Parsing and analyzing srcset
 *
 * Scenario: You want to understand what images are referenced in a srcset
 */
export function example2_parsingSrcset() {
  const srcset = 'image-small.jpg 480w, image-medium.jpg 768w, image-large.jpg 1200w';

  // Parse the srcset into individual images
  const images = parseSrcset(srcset);

  images.forEach((img) => {
    systemLogger.info(`URL: ${img.url}, Descriptor: ${img.descriptor || 'none'}`);
  });

  // Output:
  // URL: image-small.jpg, Descriptor: 480w
  // URL: image-medium.jpg, Descriptor: 768w
  // URL: image-large.jpg, Descriptor: 1200w

  // You could now download each image
  // for (const image of images) {
  //   await downloadFile(image.url);
  // }
}

/**
 * Example 3: Extracting all URLs from HTML for downloading
 *
 * Scenario: You're building a web crawler and need to find all srcset images
 */
export function example3_extractingUrls() {
  const html = `
    <picture>
      <source media="(max-width: 768px)"
              srcset="https://cdn.example.com/mobile-1x.jpg 1x, https://cdn.example.com/mobile-2x.jpg 2x">
      <source media="(min-width: 769px)"
              srcset="https://cdn.example.com/desktop-1x.jpg 1x, https://cdn.example.com/desktop-2x.jpg 2x">
      <img src="https://cdn.example.com/fallback.jpg" alt="Example">
    </picture>
  `;

  // Extract all unique URLs from srcset attributes
  const urls = extractSrcsetUrls(html);

  systemLogger.info('Found image URLs:', Array.from(urls));

  // Now you know which images need to be downloaded:
  // [
  //   'https://cdn.example.com/mobile-1x.jpg',
  //   'https://cdn.example.com/mobile-2x.jpg',
  //   'https://cdn.example.com/desktop-1x.jpg',
  //   'https://cdn.example.com/desktop-2x.jpg'
  // ]

  // Download each URL and update your URL map
  const urlMap = new Map<string, string>();
  for (const url of urls) {
    const filename = url.split('/').pop() || 'image.jpg';
    urlMap.set(url, `/downloads/images/${filename}`);
  }

  // Apply the fixes
  const fixedHtml = fixSrcsetUrls(html, urlMap);
  systemLogger.info('Fixed HTML:', fixedHtml);
}

/**
 * Example 4: Validating srcset attributes
 *
 * Scenario: You want to ensure srcset attributes are valid before processing
 */
export function example4_validatingSrcset() {
  const examples = [
    { srcset: 'image-small.jpg 480w, image-large.jpg 1200w', expected: true },
    { srcset: 'image-1x.jpg 1x, image-2x.jpg 2x', expected: true },
    { srcset: 'image1.jpg, image2.jpg', expected: true },
    { srcset: '', expected: false },
    { srcset: '@#$%^&*()', expected: false },
  ];

  for (const { srcset, expected } of examples) {
    const isValid = validateSrcset(srcset);
    systemLogger.info(`"${srcset}" is ${isValid ? 'valid' : 'invalid'} (expected: ${expected})`);
  }
}

/**
 * Example 5: Resolving relative URLs in srcset
 *
 * Scenario: HTML has relative URLs that need to be absolute before downloading
 */
export function example5_resolvingRelativeUrls() {
  const srcset = 'images/small.jpg 480w, images/large.jpg 1200w';
  const baseUrl = 'https://example.com/blog/article/';

  const resolved = resolveSrcsetUrls(srcset, baseUrl);

  systemLogger.info('Original:', srcset);
  systemLogger.info('Resolved:', resolved);

  // Output:
  // Resolved: https://example.com/blog/article/images/small.jpg 480w, https://example.com/blog/article/images/large.jpg 1200w
}

/**
 * Example 6: Filtering srcset for specific descriptor types
 *
 * Scenario: You only want responsive width descriptors, not pixel density
 */
export function example6_filteringSrcset() {
  const srcset = 'image-1x.jpg 1x, image-2x.jpg 2x, image-small.jpg 480w, image-large.jpg 1200w';

  // Keep only width descriptors (480w, 1200w)
  const widthOnly = filterSrcset(srcset, (img) => img.descriptor?.endsWith('w') || false);

  systemLogger.info('Original:', srcset);
  systemLogger.info('Width only:', widthOnly);

  // Output:
  // Width only: image-small.jpg 480w, image-large.jpg 1200w

  // Or keep only high-quality images (2x or higher)
  const highQuality = filterSrcset(srcset, (img) => {
    if (!img.descriptor?.endsWith('x')) return false;
    const density = parseFloat(img.descriptor);
    return density >= 2;
  });

  systemLogger.info('High quality:', highQuality);
  // Output:
  // High quality: image-2x.jpg 2x
}

/**
 * Example 7: Complete workflow for web downloader
 *
 * Scenario: Full integration in a web downloader application
 */
export async function example7_completeWorkflow() {
  // Step 1: Fetch the HTML
  const response = await fetch('https://example.com/page');
  const html = await response.text();

  // Step 2: Extract all srcset URLs
  const srcsetUrls = extractSrcsetUrls(html);
  systemLogger.info(`Found ${srcsetUrls.size} srcset images`);

  // Step 3: Download each URL and build a URL map
  const urlMap = new Map<string, string>();

  for (const url of srcsetUrls) {
    try {
      const imageResponse = await fetch(url);
      const buffer = await imageResponse.arrayBuffer();

      // Save to local file (pseudo-code, actual implementation would write to disk)
      const filename = url.split('/').pop() || 'image.jpg';
      const localPath = `/downloads/images/${filename}`;

      // In real implementation: await writeFile(localPath, buffer);

      urlMap.set(url, localPath);
      systemLogger.info(`Downloaded: ${url} -> ${localPath}`);
    } catch (error) {
      systemLogger.error(`Failed to download: ${url}`, error);
    }
  }

  // Step 4: Fix all srcset URLs in the HTML
  const fixedHtml = fixSrcsetUrls(html, urlMap);

  // Step 5: Validate and save the modified HTML
  systemLogger.info('HTML successfully updated with local image paths');

  return fixedHtml;
}

/**
 * Example 8: Building new srcset from scratch
 *
 * Scenario: You have a list of images and want to create a valid srcset attribute
 */
export function example8_buildingSrcset() {
  const images = [
    { url: '/images/thumbnail.jpg', descriptor: '480w' },
    { url: '/images/medium.jpg', descriptor: '768w' },
    { url: '/images/full.jpg', descriptor: '1200w' },
  ];

  const srcset = buildSrcset(images);

  systemLogger.info('Built srcset:', srcset);
  // Output:
  // Built srcset: /images/thumbnail.jpg 480w, /images/medium.jpg 768w, /images/full.jpg 1200w

  // Use in HTML:
  const html = `<img src="/images/medium.jpg" srcset="${srcset}" alt="Responsive image">`;
  systemLogger.info('HTML:', html);
}

/**
 * Example 9: Advanced filtering for performance optimization
 *
 * Scenario: Reduce bandwidth by keeping only specific image sizes
 */
export function example9_advancedFiltering() {
  const srcset = 'img-sm.jpg 320w, img-md.jpg 640w, img-lg.jpg 1280w, img-xl.jpg 2560w';

  // Keep only images up to 1280px (exclude very large 2560w)
  const optimized = filterSrcset(srcset, (img) => {
    const width = parseInt(img.descriptor || '0');
    return width <= 1280;
  });

  systemLogger.info('Original:', srcset);
  systemLogger.info('Optimized:', optimized);
  // Output:
  // Optimized: img-sm.jpg 320w, img-md.jpg 640w, img-lg.jpg 1280w
}

/**
 * Example 10: Error handling and robustness
 *
 * Scenario: Handle malformed HTML or invalid srcset gracefully
 */
export function example10_errorHandling() {
  // Test cases that should not throw
  const testCases = [
    { html: '<img srcset="invalid:@#$%">', description: 'Invalid srcset' },
    { html: '<img srcset="">', description: 'Empty srcset' },
    { html: '<img />', description: 'No srcset' },
    { html: '', description: 'Empty HTML' },
    { html: null as any, description: 'Null HTML' },
  ];

  const urlMap = new Map([['https://example.com/image.jpg', '/local/image.jpg']]);

  for (const { html, description } of testCases) {
    try {
      const result = html ? fixSrcsetUrls(html, urlMap) : html;
      systemLogger.info(`✓ Handled: ${description}`);
    } catch (error) {
      systemLogger.error(`✗ Error handling: ${description}`, error);
    }
  }

  // All should succeed without throwing exceptions
}

/**
 * Example 11: Srcset with different descriptor types
 *
 * Scenario: Understanding all valid descriptor formats
 */
export function example11_descriptorTypes() {
  // Pixel density descriptors (1x, 2x, 3x, etc.)
  systemLogger.info('Pixel Density:');
  const densitySrcset = 'image-1x.jpg 1x, image-1.5x.jpg 1.5x, image-2x.jpg 2x';
  systemLogger.info(parseSrcset(densitySrcset));

  // Width descriptors (480w, 768w, 1200w, etc.)
  systemLogger.info('\nWidth Descriptors:');
  const widthSrcset = 'image-sm.jpg 480w, image-md.jpg 768w, image-lg.jpg 1200w';
  systemLogger.info(parseSrcset(widthSrcset));

  // Height descriptors (less common)
  systemLogger.info('\nHeight Descriptors:');
  const heightSrcset = 'image-sm.jpg 300h, image-lg.jpg 600h';
  systemLogger.info(parseSrcset(heightSrcset));

  // Mixed with no descriptor
  systemLogger.info('\nNo Descriptor:');
  const noDescriptorSrcset = 'image1.jpg, image2.jpg';
  systemLogger.info(parseSrcset(noDescriptorSrcset));
}

/**
 * Example 12: Real-world picture element with multiple sources
 *
 * Scenario: Handling responsive images with picture element and multiple sources
 */
export function example12_pictureElement() {
  const html = `
    <picture>
      <!-- Mobile: show these images on small screens -->
      <source media="(max-width: 768px)"
              srcset="https://cdn.example.com/mobile-sm.jpg 1x, https://cdn.example.com/mobile-2x.jpg 2x">

      <!-- Tablet: show these on tablets -->
      <source media="(max-width: 1200px)"
              srcset="https://cdn.example.com/tablet.jpg 1x, https://cdn.example.com/tablet-2x.jpg 2x">

      <!-- Desktop: show these on large screens -->
      <source media="(min-width: 1201px)"
              srcset="https://cdn.example.com/desktop-sm.jpg 1x, https://cdn.example.com/desktop-lg.jpg 2x">

      <!-- Fallback -->
      <img src="https://cdn.example.com/fallback.jpg" alt="Responsive image">
    </picture>
  `;

  // Extract all URLs
  const urls = extractSrcsetUrls(html);
  systemLogger.info(`Total images: ${urls.size}`);

  // Create URL map
  const urlMap = new Map<string, string>();
  urls.forEach((url) => {
    const filename = url.split('/').pop() || 'image.jpg';
    urlMap.set(url, `/downloads/${filename}`);
  });

  // Fix the HTML
  const fixedHtml = fixSrcsetUrls(html, urlMap);
  systemLogger.info('All external URLs replaced with local paths');
}
