/**
 * Animation Libraries Detection & Preservation
 *
 * 웹사이트 다운로드 시 애니메이션 라이브러리(GSAP, Lenis, ScrollTrigger 등)를
 * 자동으로 감지하고 로컬 파일로 다운로드하여 보존합니다.
 *
 * VIBE 원칙 적용:
 * - Verify: 라이브러리 버전 및 CDN URL 검증
 * - Isolate: 각 라이브러리별 독립적인 다운로드 로직
 * - Benchmark: 효율적인 정규식 기반 패턴 매칭
 * - Eliminate: 중복 다운로드 방지
 */

import * as fsPromises from 'fs/promises';
import * as fs from 'fs';
import * as path from 'path';
import * as https from 'https';
import * as http from 'http';

import { systemLogger } from '../logger';
// ============================================
// Types & Interfaces
// ============================================

export interface AnimationLibrary {
  name: string;
  cdnPatterns: RegExp[];
  localPath: string;
  version?: string;
  dependencies?: string[];
}

export interface LibraryDetectionResult {
  library: AnimationLibrary;
  cdnUrl: string;
  localPath: string;
  downloaded: boolean;
}

export interface AnimationSuiteResult {
  html: string;
  detectedLibraries: LibraryDetectionResult[];
  errors: string[];
}

// ============================================
// Animation Library Definitions
// ============================================

const ANIMATION_LIBRARIES: AnimationLibrary[] = [
  {
    name: 'gsap',
    cdnPatterns: [
      /https:\/\/cdn\.jsdelivr\.net\/npm\/gsap@([\d.]+)\/gsap\.min\.js/,
      /https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/gsap\/([\d.]+)\/gsap\.min\.js/,
      /https:\/\/unpkg\.com\/gsap@([\d.]+)\/dist\/gsap\.min\.js/,
    ],
    localPath: '/libs/gsap/gsap.min.js',
  },
  {
    name: 'gsap-scrolltrigger',
    cdnPatterns: [
      /https:\/\/cdn\.jsdelivr\.net\/npm\/gsap@[\d.]+\/ScrollTrigger\.min\.js/,
      /https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/gsap\/[\d.]+\/ScrollTrigger\.min\.js/,
      /https:\/\/unpkg\.com\/gsap@[\d.]+\/dist\/ScrollTrigger\.min\.js/,
    ],
    localPath: '/libs/gsap/ScrollTrigger.min.js',
    dependencies: ['gsap'],
  },
  {
    name: 'lenis',
    cdnPatterns: [
      /https:\/\/cdn\.jsdelivr\.net\/npm\/@studio-freight\/lenis@([\d.]+)\/dist\/lenis\.min\.js/,
      /https:\/\/unpkg\.com\/@studio-freight\/lenis@([\d.]+)\/dist\/lenis\.min\.js/,
    ],
    localPath: '/libs/lenis/lenis.min.js',
  },
  {
    name: 'framer-motion',
    cdnPatterns: [
      /https:\/\/cdn\.jsdelivr\.net\/npm\/framer-motion@([\d.]+)/,
      /https:\/\/unpkg\.com\/framer-motion@([\d.]+)/,
    ],
    localPath: '/libs/framer-motion/framer-motion.min.js',
  },
  {
    name: 'lottie',
    cdnPatterns: [
      /https:\/\/cdn\.jsdelivr\.net\/npm\/lottie-web@([\d.]+)\/build\/player\/lottie\.min\.js/,
      /https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/lottie\.js\/([\d.]+)\/lottie\.min\.js/,
    ],
    localPath: '/libs/lottie/lottie.min.js',
  },
  {
    name: 'animejs',
    cdnPatterns: [
      /https:\/\/cdn\.jsdelivr\.net\/npm\/animejs@([\d.]+)\/lib\/anime\.min\.js/,
      /https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/animejs\/([\d.]+)\/anime\.min\.js/,
    ],
    localPath: '/libs/animejs/anime.min.js',
  },
];

// ============================================
// Utility Functions
// ============================================

/**
 * HTTP/HTTPS 파일 다운로드
 */
async function downloadFile(url: string, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;
    const file = fs.createWriteStream(outputPath);

    protocol
      .get(url, (response) => {
        if (response.statusCode === 301 || response.statusCode === 302) {
          // 리다이렉트 처리
          return downloadFile(response.headers.location || url, outputPath)
            .then(resolve)
            .catch(reject);
        }

        if (response.statusCode !== 200) {
          file.close();
          fsPromises.unlink(outputPath).catch(() => {});
          reject(new Error(`Failed to download ${url}: ${response.statusCode}`));
          return;
        }

        response.pipe(file);

        file.on('finish', () => {
          file.close();
          resolve();
        });
      })
      .on('error', (err) => {
        file.close();
        fsPromises.unlink(outputPath).catch(() => {});
        reject(err);
      });
  });
}

/**
 * 디렉토리 생성 (재귀적)
 */
async function ensureDirectory(dirPath: string): Promise<void> {
  try {
    await fsPromises.mkdir(dirPath, { recursive: true });
  } catch (error) {
    // 디렉토리가 이미 존재하는 경우 무시
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') {
      throw error;
    }
  }
}

// ============================================
// Main Functions
// ============================================

/**
 * HTML에서 애니메이션 라이브러리 CDN URL 감지
 */
export function detectAnimationLibraries(html: string): LibraryDetectionResult[] {
  const detected: LibraryDetectionResult[] = [];
  const seenUrls = new Set<string>();

  for (const library of ANIMATION_LIBRARIES) {
    for (const pattern of library.cdnPatterns) {
      const matches = Array.from(html.matchAll(new RegExp(pattern.source, 'g')));

      for (const match of matches) {
        const cdnUrl = match[0];

        // 중복 방지
        if (seenUrls.has(cdnUrl)) continue;
        seenUrls.add(cdnUrl);

        // 버전 추출 (있는 경우)
        const version = match[1] || undefined;

        detected.push({
          library: {
            ...library,
            version,
          },
          cdnUrl,
          localPath: library.localPath,
          downloaded: false,
        });
      }
    }
  }

  return detected;
}

/**
 * 감지된 라이브러리 다운로드 및 로컬화
 */
export async function downloadAnimationLibraries(
  detected: LibraryDetectionResult[],
  outputDir: string
): Promise<LibraryDetectionResult[]> {
  const results: LibraryDetectionResult[] = [];

  for (const detection of detected) {
    try {
      const fullLocalPath = path.join(outputDir, detection.localPath);
      const libDir = path.dirname(fullLocalPath);

      // 디렉토리 생성
      await ensureDirectory(libDir);

      // 파일 다운로드
      await downloadFile(detection.cdnUrl, fullLocalPath);

      results.push({
        ...detection,
        downloaded: true,
      });

      systemLogger.info(
        `[AnimationLibraries] Downloaded ${detection.library.name} from ${detection.cdnUrl}`
      );
    } catch (error) {
      systemLogger.error(`[AnimationLibraries] Failed to download ${detection.library.name}:`, error);
      results.push({
        ...detection,
        downloaded: false,
      });
    }
  }

  return results;
}

/**
 * HTML에서 CDN URL을 로컬 경로로 교체
 */
export function replaceCDNUrlsWithLocal(html: string, detected: LibraryDetectionResult[]): string {
  let modifiedHtml = html;

  for (const detection of detected) {
    if (detection.downloaded) {
      // CDN URL을 로컬 경로로 교체
      modifiedHtml = modifiedHtml.replace(detection.cdnUrl, detection.localPath);

      // 상대 경로로 변환 (필요한 경우)
      modifiedHtml = modifiedHtml.replace(
        new RegExp(detection.cdnUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'),
        detection.localPath
      );
    }
  }

  return modifiedHtml;
}

/**
 * 애니메이션 라이브러리 폴리필 생성 (다운로드 실패 시)
 */
export function generateAnimationPolyfills(detected: LibraryDetectionResult[]): string {
  const polyfills: string[] = [];

  for (const detection of detected) {
    if (!detection.downloaded) {
      switch (detection.library.name) {
        case 'gsap':
          polyfills.push(`
            <script id="nco-gsap-polyfill">
              if (typeof window.gsap === 'undefined') {
                systemLogger.warn('[NCO] GSAP not found, using minimal polyfill');
                window.gsap = {
                  to: function(target, props, options) {
                    const el = typeof target === 'string' ? document.querySelector(target) : target;
                    if (el) {
                      Object.assign(el.style, props);
                    }
                  },
                  from: function(target, props, options) {
                    const el = typeof target === 'string' ? document.querySelector(target) : target;
                    if (el) {
                      Object.assign(el.style, props);
                    }
                  },
                  timeline: function() {
                    return {
                      to: function() { return this; },
                      from: function() { return this; },
                    };
                  },
                };
              }
            </script>
          `);
          break;

        case 'lenis':
          polyfills.push(`
            <script id="nco-lenis-polyfill">
              if (typeof window.Lenis === 'undefined') {
                systemLogger.warn('[NCO] Lenis not found, using native smooth scroll');
                window.Lenis = class {
                  constructor(options) {
                    this.options = options || {};
                  }
                  raf(time) {
                    // Native smooth scroll fallback
                  }
                  on(event, callback) {
                    // Event listener stub
                  }
                };
              }
            </script>
          `);
          break;
      }
    }
  }

  return polyfills.join('\n');
}

/**
 * 메인 함수: 애니메이션 라이브러리 감지, 다운로드, 교체
 */
export async function generateAnimationSuite(
  html: string,
  outputDir: string
): Promise<AnimationSuiteResult> {
  const errors: string[] = [];

  try {
    // 1. 라이브러리 감지
    const detected = detectAnimationLibraries(html);
    systemLogger.info(`[AnimationLibraries] Detected ${detected.length} animation libraries`);

    // 2. 라이브러리 다운로드
    const downloaded = await downloadAnimationLibraries(detected, outputDir);

    // 3. HTML에서 CDN URL을 로컬 경로로 교체
    let modifiedHtml = replaceCDNUrlsWithLocal(html, downloaded);

    // 4. 다운로드 실패한 라이브러리에 대한 폴리필 추가
    const polyfills = generateAnimationPolyfills(downloaded);
    if (polyfills) {
      modifiedHtml = modifiedHtml.replace('</body>', polyfills + '</body>');
    }

    return {
      html: modifiedHtml,
      detectedLibraries: downloaded,
      errors,
    };
  } catch (error) {
    errors.push(error instanceof Error ? error.message : String(error));
    return {
      html,
      detectedLibraries: [],
      errors,
    };
  }
}
