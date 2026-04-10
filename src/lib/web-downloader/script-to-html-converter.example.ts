/**
import { Bot, File, Replace, Save } from 'lucide-react';

 * Script to HTML Converter - Usage Examples
 *
 * PHP/ASP/JSP 등 동적 서버사이드 스크립트를 Playwright로 렌더링하여 정적 HTML로 변환하는 예제
 */

import { chromium, type Browser } from 'playwright';
import {
  ScriptToHtmlConverter,
  createScriptToHtmlConverter,
  renderScriptUrl,
  renderScriptUrls,
  isServerSideScript,
  generateRenderStats,
  type RenderOptions,
  type ScriptRenderResult,
  type BatchRenderResult,
} from './script-to-html-converter';
import { ServerSideConverter } from './server-side-converter';
import * as fs from 'fs/promises';
import * as path from 'path';

import { systemLogger } from '../logger';
/**
 * Example 1: 단일 URL 렌더링 (기본 사용법)
 */
async function example1_basicUsage() {
  systemLogger.info('\n=== Example 1: Basic Usage ===\n');

  const browser = await chromium.launch({ headless: true });

  try {
    const url = 'https://example.com/contact.php';
    const result = await renderScriptUrl(url, browser);

    systemLogger.info(`Original URL: ${result.originalUrl}`);
    systemLogger.info(`Static URL: ${result.staticUrl}`);
    systemLogger.info(`Local Path: ${result.localPath}`);
    systemLogger.info(`Render Time: ${result.renderTime}ms`);
    systemLogger.info(`Has Dynamic Content: ${result.hasDynamicContent}`);
    systemLogger.info(`HTML Length: ${result.renderedHtml.length} characters`);

    if (result.warnings.length > 0) {
      systemLogger.info(`Warnings: ${result.warnings.join(', ')}`);
    }
  } finally {
    await browser.close();
  }
}

/**
 * Example 2: 여러 URL 배치 렌더링
 */
async function example2_batchRendering() {
  systemLogger.info('\n=== Example 2: Batch Rendering ===\n');

  const browser = await chromium.launch({ headless: true });

  try {
    const urls = [
      'https://example.com/about.php',
      'https://example.com/products.php?category=electronics',
      'https://example.com/search.php?q=laptop',
      'https://example.com/api/data.php?format=json',
    ];

    const batchResult = await renderScriptUrls(urls, browser, undefined, 2);

    systemLogger.info(`Total URLs: ${batchResult.stats.total}`);
    systemLogger.info(`Successful: ${batchResult.stats.successful}`);
    systemLogger.info(`Failed: ${batchResult.stats.failed}`);
    systemLogger.info(`With Dynamic Content: ${batchResult.stats.withDynamicContent}`);
    systemLogger.info(`Total Time: ${batchResult.totalTime}ms`);
    systemLogger.info(`Average Render Time: ${batchResult.averageRenderTime.toFixed(2)}ms`);

    // 실패한 URL 출력
    if (batchResult.failed.length > 0) {
      systemLogger.info('\nFailed URLs:');
      batchResult.failed.forEach(({ url, error }) => {
        systemLogger.info(`  - ${url}: ${error}`);
      });
    }

    // 성공한 URL의 통계
    const stats = generateRenderStats(batchResult.successful);
    systemLogger.info('\nExtension Statistics:');
    Object.entries(stats.byExtension).forEach(([ext, count]) => {
      systemLogger.info(`  ${ext}: ${count}`);
    });
  } finally {
    await browser.close();
  }
}

/**
 * Example 3: 커스텀 옵션 사용
 */
async function example3_customOptions() {
  systemLogger.info('\n=== Example 3: Custom Options ===\n');

  const browser = await chromium.launch({ headless: true });

  try {
    const options: RenderOptions = {
      timeout: 60000, // 60초
      enableJavaScript: true,
      loadImages: false, // 이미지 로딩 비활성화 (성능 향상)
      waitUntil: 'networkidle',
      additionalWaitTime: 2000, // 2초 추가 대기
      userAgent: 'Custom Bot 1.0',
      viewport: {
        width: 1280,
        height: 720,
      },
      cookies: [
        {
          name: 'sessionId',
          value: 'abc123',
          domain: 'example.com',
          path: '/',
        },
      ],
      headers: {
        'X-Custom-Header': 'value',
      },
    };

    const url = 'https://example.com/protected.php';
    const result = await renderScriptUrl(url, browser, options);

    systemLogger.info(`Rendered: ${result.staticUrl}`);
    systemLogger.info(`Render Time: ${result.renderTime}ms`);
  } finally {
    await browser.close();
  }
}

/**
 * Example 4: ServerSideConverter와 통합
 */
async function example4_converterIntegration() {
  systemLogger.info('\n=== Example 4: Converter Integration ===\n');

  const browser = await chromium.launch({ headless: true });

  try {
    // ServerSideConverter 생성 (커스텀 설정)
    const serverSideConverter = new ServerSideConverter({
      includeQueryInFilename: true,
      paramSeparator: '-',
      maxFilenameLength: 150,
      specialCharReplacement: '_',
    });

    // ScriptToHtmlConverter 생성
    const converter = new ScriptToHtmlConverter(serverSideConverter);
    await converter.initBrowser(browser);

    // URL 렌더링
    const result = await converter.renderUrl('https://example.com/page.php?id=123&type=article');

    systemLogger.info(`Original URL: ${result.originalUrl}`);
    systemLogger.info(`Static URL: ${result.staticUrl}`);
    systemLogger.info(`Query Params:`, result.queryParams);

    // 변환 통계 확인
    const stats = serverSideConverter.getStats();
    systemLogger.info('\nConversion Stats:');
    systemLogger.info(`Total Conversions: ${stats.totalConversions}`);
    systemLogger.info('By Extension:', stats.byExtension);
    systemLogger.info('By Type:', stats.byType);
  } finally {
    await browser.close();
  }
}

/**
 * Example 5: HTML 파일로 저장
 */
async function example5_saveToFile() {
  systemLogger.info('\n=== Example 5: Save to File ===\n');

  const browser = await chromium.launch({ headless: true });
  const outputDir = path.join(process.cwd(), 'downloads', 'converted');

  try {
    // 출력 디렉토리 생성
    await fs.mkdir(outputDir, { recursive: true });

    const urls = [
      'https://example.com/index.php',
      'https://example.com/about.php',
      'https://example.com/contact.php',
    ];

    const converter = createScriptToHtmlConverter();
    await converter.initBrowser(browser);

    for (const url of urls) {
      const result = await converter.renderUrl(url);

      if (result.error) {
        systemLogger.error(`Failed to render ${url}: ${result.error}`);
        continue;
      }

      // 파일 경로 생성
      const filePath = path.join(outputDir, result.localPath);
      const fileDir = path.dirname(filePath);

      // 디렉토리 생성
      await fs.mkdir(fileDir, { recursive: true });

      // HTML 파일 저장
      await fs.writeFile(filePath, result.renderedHtml, 'utf-8');

      systemLogger.info(`Saved: ${filePath} (${result.renderedHtml.length} bytes)`);
    }

    systemLogger.info(`\nAll files saved to: ${outputDir}`);
  } finally {
    await browser.close();
  }
}

/**
 * Example 6: URL 검증 및 필터링
 */
async function example6_urlValidation() {
  systemLogger.info('\n=== Example 6: URL Validation ===\n');

  const urls = [
    'https://example.com/page.php', // ✅ Server-side
    'https://example.com/style.css', // ❌ Static file
    'https://example.com/api/data.asp', // ✅ Server-side
    'https://example.com/image.jpg', // ❌ Static file
    'https://example.com/script.js', // ❌ Static file
    'https://example.com/search.jsp?q=test', // ✅ Server-side
  ];

  // 서버사이드 URL만 필터링
  const serverSideUrls = urls.filter(isServerSideScript);

  systemLogger.info('Server-side URLs:');
  serverSideUrls.forEach((url) => {
    systemLogger.info(`  ✅ ${url}`);
  });

  systemLogger.info('\nStatic URLs (filtered out):');
  urls
    .filter((url) => !isServerSideScript(url))
    .forEach((url) => {
      systemLogger.info(`  ❌ ${url}`);
    });
}

/**
 * Example 7: 동적 콘텐츠 감지 및 처리
 */
async function example7_dynamicContentDetection() {
  systemLogger.info('\n=== Example 7: Dynamic Content Detection ===\n');

  const browser = await chromium.launch({ headless: true });

  try {
    const converter = createScriptToHtmlConverter({
      additionalWaitTime: 3000, // 동적 콘텐츠 로딩을 위한 추가 대기
    });

    const urls = [
      'https://example.com/static.php', // 정적 콘텐츠
      'https://example.com/ajax-content.php', // AJAX 기반 동적 콘텐츠
      'https://example.com/infinite-scroll.php', // 무한 스크롤
    ];

    for (const url of urls) {
      const result = await converter.renderUrl(url, browser);

      systemLogger.info(`\n${url}:`);
      systemLogger.info(`  Has Dynamic Content: ${result.hasDynamicContent}`);
      systemLogger.info(`  Render Time: ${result.renderTime}ms`);

      if (result.warnings.length > 0) {
        systemLogger.info(`  Warnings:`);
        result.warnings.forEach((warning) => {
          systemLogger.info(`    - ${warning}`);
        });
      }
    }
  } finally {
    await browser.close();
  }
}

/**
 * Example 8: 대규모 사이트 크롤링 및 변환
 */
async function example8_largeSiteCrawling() {
  systemLogger.info('\n=== Example 8: Large Site Crawling ===\n');

  const browser = await chromium.launch({ headless: true });

  try {
    // 사이트맵에서 URL 목록 가져오기 (예시)
    const urls = [
      'https://example.com/page1.php',
      'https://example.com/page2.php',
      'https://example.com/page3.php',
      // ... 수백 개의 URL
    ];

    const options: RenderOptions = {
      timeout: 30000,
      loadImages: false, // 성능 향상
      waitUntil: 'domcontentloaded', // 빠른 로딩
      additionalWaitTime: 0,
    };

    const concurrency = 5; // 동시 실행 수

    const batchResult = await renderScriptUrls(urls, browser, options, concurrency);

    systemLogger.info('\nCrawling Results:');
    systemLogger.info(`Total: ${batchResult.stats.total}`);
    systemLogger.info(`Successful: ${batchResult.stats.successful}`);
    systemLogger.info(`Failed: ${batchResult.stats.failed}`);
    systemLogger.info(`Total Time: ${(batchResult.totalTime / 1000).toFixed(2)}s`);
    systemLogger.info(`Average: ${batchResult.averageRenderTime.toFixed(2)}ms per page`);
    systemLogger.info(
      `Throughput: ${(batchResult.stats.total / (batchResult.totalTime / 1000)).toFixed(2)} pages/sec`
    );
  } finally {
    await browser.close();
  }
}

/**
 * 모든 예제 실행
 */
async function runAllExamples() {
  systemLogger.info('Script to HTML Converter - Examples');
  systemLogger.info('====================================');

  // 주의: 실제로 실행하려면 유효한 URL로 교체하세요
  systemLogger.info('\n⚠️  Note: Replace example.com URLs with valid server-side script URLs');
  systemLogger.info('⚠️  These examples are for demonstration purposes only\n');

  // URL 검증 예제만 실행 (브라우저 불필요)
  await example6_urlValidation();

  // 다른 예제들은 주석 처리 (유효한 URL이 필요)
  // await example1_basicUsage();
  // await example2_batchRendering();
  // await example3_customOptions();
  // await example4_converterIntegration();
  // await example5_saveToFile();
  // await example7_dynamicContentDetection();
  // await example8_largeSiteCrawling();
}

// 예제 실행 (모듈로 사용될 때는 실행하지 않음)
if (require.main === module) {
  runAllExamples().catch(console.error);
}

// Export for testing
export {
  example1_basicUsage,
  example2_batchRendering,
  example3_customOptions,
  example4_converterIntegration,
  example5_saveToFile,
  example6_urlValidation,
  example7_dynamicContentDetection,
  example8_largeSiteCrawling,
};
