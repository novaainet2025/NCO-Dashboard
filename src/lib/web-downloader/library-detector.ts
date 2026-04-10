/**
import { Framer, Library } from 'lucide-react';

 * NCO Web Downloader - Library Detection System
 * Phase 1.2: 웹페이지에서 사용 중인 JS 라이브러리 자동 감지 및 설치
 *
 * 기능:
 * - 웹페이지에서 사용 중인 JS 라이브러리 감지 (GSAP, Lenis, Framer Motion, jQuery, React, Vue 등)
 * - 감지된 라이브러리와 NCO Animation Library Suite 매핑
 * - 누락 라이브러리 자동 CDN 스크립트 생성
 * - 버전 호환성 체크
 */

import { parseCDNUrl, detectCDN, type CDNUrl } from './cdn-registry';
import {
  JQUERY,
  GSAP_PLUGINS,
  LOTTIE,
  WEBFLOW_JQUERY,
  WEBFLOW_JS,
  type CdnLibrary,
} from './animation-libraries/cdn-scripts';

/**
 * 감지 가능한 라이브러리 타입
 */
export type LibraryType =
  | 'gsap'
  | 'gsap-scrolltrigger'
  | 'gsap-draggable'
  | 'gsap-flip'
  | 'gsap-motionpath'
  | 'gsap-text'
  | 'lenis'
  | 'lottie'
  | 'jquery'
  | 'webflow'
  | 'framer-motion'
  | 'react'
  | 'vue'
  | 'angular'
  | 'svelte'
  | 'three'
  | 'anime'
  | 'velocity'
  | 'aos'
  | 'scrollmagic'
  | 'swiper'
  | 'locomotive-scroll'
  | 'barba'
  | 'unknown';

/**
 * 감지된 라이브러리 정보
 */
export interface DetectedLibrary {
  /** 라이브러리 타입 */
  type: LibraryType;
  /** 라이브러리 이름 */
  name: string;
  /** 감지된 버전 (가능한 경우) */
  version?: string;
  /** CDN URL */
  cdnUrl?: string;
  /** 로컬 경로 */
  localPath?: string;
  /** 감지 방법 */
  detectionMethod: 'script-tag' | 'inline-code' | 'window-object' | 'npm-package';
  /** 신뢰도 (0-1) */
  confidence: number;
  /** 추가 메타데이터 */
  metadata?: Record<string, unknown>;
}

/**
 * NCO Animation Library Suite 매핑
 */
export interface LibraryMapping {
  /** 원본 라이브러리 */
  detected: DetectedLibrary;
  /** NCO Suite에서 제공하는 대체 라이브러리 */
  ncoLibrary?: CdnLibrary;
  /** 호환성 상태 */
  compatibility: 'compatible' | 'partial' | 'incompatible' | 'unknown';
  /** 필요한 조치 */
  action: 'use-existing' | 'add-cdn' | 'upgrade-version' | 'manual-install' | 'not-supported';
  /** 권장사항 */
  recommendation?: string;
}

/**
 * 라이브러리 감지 결과
 */
export interface LibraryDetectionResult {
  /** 감지된 라이브러리 목록 */
  detected: DetectedLibrary[];
  /** NCO Suite 매핑 */
  mappings: LibraryMapping[];
  /** 누락된 라이브러리 (NCO Suite에서 제공하지만 페이지에 없음) */
  missing: CdnLibrary[];
  /** 생성할 CDN 스크립트 태그 */
  cdnScriptTags: string[];
  /** 버전 충돌 경고 */
  versionConflicts: Array<{
    library: string;
    detectedVersion: string;
    recommendedVersion: string;
    severity: 'warning' | 'error';
  }>;
  /** 요약 통계 */
  summary: {
    totalDetected: number;
    compatible: number;
    needsAddition: number;
    incompatible: number;
  };
}

/**
 * 라이브러리 감지 패턴
 */
const LIBRARY_PATTERNS: Record<
  LibraryType,
  {
    scriptPatterns: RegExp[];
    windowObjectPatterns: string[];
    codePatterns: RegExp[];
    npmPackages: string[];
  }
> = {
  gsap: {
    scriptPatterns: [/gsap\.min\.js/i, /greensock.*gsap/i, /cdn.*gsap/i],
    windowObjectPatterns: ['gsap', 'GSAP', 'GreenSockGlobals'],
    codePatterns: [/gsap\.(to|from|fromTo|timeline)/, /new\s+TimelineMax/, /TweenMax\./],
    npmPackages: ['gsap'],
  },
  'gsap-scrolltrigger': {
    scriptPatterns: [/ScrollTrigger\.min\.js/i],
    windowObjectPatterns: ['ScrollTrigger'],
    codePatterns: [/ScrollTrigger\.create/, /scrollTrigger:/],
    npmPackages: [],
  },
  'gsap-draggable': {
    scriptPatterns: [/Draggable\.min\.js/i],
    windowObjectPatterns: ['Draggable'],
    codePatterns: [/Draggable\.create/, /new\s+Draggable/],
    npmPackages: [],
  },
  'gsap-flip': {
    scriptPatterns: [/Flip\.min\.js/i],
    windowObjectPatterns: ['Flip'],
    codePatterns: [/Flip\.(from|to|fit)/],
    npmPackages: [],
  },
  'gsap-motionpath': {
    scriptPatterns: [/MotionPathPlugin\.min\.js/i],
    windowObjectPatterns: ['MotionPathPlugin'],
    codePatterns: [/motionPath:/],
    npmPackages: [],
  },
  'gsap-text': {
    scriptPatterns: [/TextPlugin\.min\.js/i],
    windowObjectPatterns: ['TextPlugin'],
    codePatterns: [/text:/],
    npmPackages: [],
  },
  lenis: {
    scriptPatterns: [/lenis.*\.js/i],
    windowObjectPatterns: ['Lenis'],
    codePatterns: [/new\s+Lenis/, /Lenis\(/],
    npmPackages: ['@studio-freight/lenis', 'lenis'],
  },
  lottie: {
    scriptPatterns: [/lottie.*\.js/i, /bodymovin/i],
    windowObjectPatterns: ['lottie', 'bodymovin'],
    codePatterns: [/lottie\.loadAnimation/, /bodymovin\.loadAnimation/],
    npmPackages: ['lottie-web', 'lottie-react'],
  },
  jquery: {
    scriptPatterns: [/jquery.*\.js/i],
    windowObjectPatterns: ['jQuery', '$'],
    codePatterns: [/\$\(/, /jQuery\(/],
    npmPackages: ['jquery'],
  },
  webflow: {
    scriptPatterns: [/webflow.*\.js/i],
    windowObjectPatterns: ['Webflow'],
    codePatterns: [/Webflow\./],
    npmPackages: [],
  },
  'framer-motion': {
    scriptPatterns: [/framer-motion.*\.js/i],
    windowObjectPatterns: ['motion'],
    codePatterns: [/from\s+['"]framer-motion['"]/, /motion\./],
    npmPackages: ['framer-motion'],
  },
  react: {
    scriptPatterns: [/react\..*\.js/i, /react-dom/i],
    windowObjectPatterns: ['React', 'ReactDOM'],
    codePatterns: [/from\s+['"]react['"]/, /React\.createElement/],
    npmPackages: ['react', 'react-dom'],
  },
  vue: {
    scriptPatterns: [/vue\..*\.js/i],
    windowObjectPatterns: ['Vue'],
    codePatterns: [/from\s+['"]vue['"]/, /new\s+Vue/, /createApp\(/],
    npmPackages: ['vue'],
  },
  angular: {
    scriptPatterns: [/angular\..*\.js/i],
    windowObjectPatterns: ['angular', 'ng'],
    codePatterns: [/from\s+['"]@angular/, /angular\.module/],
    npmPackages: ['@angular/core'],
  },
  svelte: {
    scriptPatterns: [/svelte.*\.js/i],
    windowObjectPatterns: [],
    codePatterns: [/from\s+['"]svelte['"]/, /\.svelte/],
    npmPackages: ['svelte'],
  },
  three: {
    scriptPatterns: [/three\..*\.js/i],
    windowObjectPatterns: ['THREE'],
    codePatterns: [/from\s+['"]three['"]/, /new\s+THREE\./],
    npmPackages: ['three'],
  },
  anime: {
    scriptPatterns: [/anime\..*\.js/i],
    windowObjectPatterns: ['anime'],
    codePatterns: [/anime\(\{/, /anime\.timeline/],
    npmPackages: ['animejs'],
  },
  velocity: {
    scriptPatterns: [/velocity\..*\.js/i],
    windowObjectPatterns: ['Velocity'],
    codePatterns: [/\.velocity\(/, /Velocity\(/],
    npmPackages: ['velocity-animate'],
  },
  aos: {
    scriptPatterns: [/aos\..*\.js/i],
    windowObjectPatterns: ['AOS'],
    codePatterns: [/AOS\.init/, /data-aos=/],
    npmPackages: ['aos'],
  },
  scrollmagic: {
    scriptPatterns: [/ScrollMagic\..*\.js/i],
    windowObjectPatterns: ['ScrollMagic'],
    codePatterns: [/new\s+ScrollMagic/],
    npmPackages: ['scrollmagic'],
  },
  swiper: {
    scriptPatterns: [/swiper.*\.js/i],
    windowObjectPatterns: ['Swiper'],
    codePatterns: [/new\s+Swiper/, /from\s+['"]swiper['"]/],
    npmPackages: ['swiper'],
  },
  'locomotive-scroll': {
    scriptPatterns: [/locomotive-scroll.*\.js/i],
    windowObjectPatterns: ['LocomotiveScroll'],
    codePatterns: [/new\s+LocomotiveScroll/],
    npmPackages: ['locomotive-scroll'],
  },
  barba: {
    scriptPatterns: [/barba.*\.js/i],
    windowObjectPatterns: ['barba'],
    codePatterns: [/barba\.init/, /from\s+['"]@barba/],
    npmPackages: ['@barba/core'],
  },
  unknown: {
    scriptPatterns: [],
    windowObjectPatterns: [],
    codePatterns: [],
    npmPackages: [],
  },
};

/**
 * HTML에서 script 태그 분석
 */
function detectFromScriptTags(html: string): DetectedLibrary[] {
  const detected: DetectedLibrary[] = [];
  const scriptTagRegex = /<script[^>]*src=["']([^"']+)["'][^>]*>/gi;
  const matches = Array.from(html.matchAll(scriptTagRegex));

  for (const match of matches) {
    const src = match[1];

    // 각 라이브러리 패턴 검사
    for (const [libraryType, patterns] of Object.entries(LIBRARY_PATTERNS)) {
      if (libraryType === 'unknown') continue;

      const isMatch = patterns.scriptPatterns.some((pattern) => pattern.test(src));
      if (isMatch) {
        // CDN URL 파싱하여 버전 추출
        const cdnInfo = parseCDNUrl(src);

        detected.push({
          type: libraryType as LibraryType,
          name: getLibraryDisplayName(libraryType as LibraryType),
          version: cdnInfo.version,
          cdnUrl: src,
          detectionMethod: 'script-tag',
          confidence: 0.95,
          metadata: {
            cdn: cdnInfo.cdnName,
            packageName: cdnInfo.packageName,
            minified: cdnInfo.isMinified,
          },
        });
      }
    }
  }

  return detected;
}

/**
 * 인라인 스크립트에서 라이브러리 사용 감지
 */
function detectFromInlineCode(html: string, js: string): DetectedLibrary[] {
  const detected: DetectedLibrary[] = [];
  const combinedCode = html + '\n' + js;

  for (const [libraryType, patterns] of Object.entries(LIBRARY_PATTERNS)) {
    if (libraryType === 'unknown') continue;

    const codeMatches = patterns.codePatterns.some((pattern) => pattern.test(combinedCode));
    if (codeMatches) {
      detected.push({
        type: libraryType as LibraryType,
        name: getLibraryDisplayName(libraryType as LibraryType),
        detectionMethod: 'inline-code',
        confidence: 0.75,
      });
    }
  }

  return detected;
}

/**
 * Window 객체 체크 (클라이언트 사이드 감지용)
 */
function detectFromWindowObjects(availableObjects: string[]): DetectedLibrary[] {
  const detected: DetectedLibrary[] = [];

  for (const [libraryType, patterns] of Object.entries(LIBRARY_PATTERNS)) {
    if (libraryType === 'unknown') continue;

    const objectMatch = patterns.windowObjectPatterns.some((obj) => availableObjects.includes(obj));

    if (objectMatch) {
      detected.push({
        type: libraryType as LibraryType,
        name: getLibraryDisplayName(libraryType as LibraryType),
        detectionMethod: 'window-object',
        confidence: 0.9,
      });
    }
  }

  return detected;
}

/**
 * 라이브러리 표시 이름 가져오기
 */
function getLibraryDisplayName(type: LibraryType): string {
  const names: Record<LibraryType, string> = {
    gsap: 'GSAP (GreenSock Animation Platform)',
    'gsap-scrolltrigger': 'GSAP ScrollTrigger',
    'gsap-draggable': 'GSAP Draggable',
    'gsap-flip': 'GSAP Flip',
    'gsap-motionpath': 'GSAP MotionPath',
    'gsap-text': 'GSAP TextPlugin',
    lenis: 'Lenis Smooth Scroll',
    lottie: 'Lottie Animation',
    jquery: 'jQuery',
    webflow: 'Webflow',
    'framer-motion': 'Framer Motion',
    react: 'React',
    vue: 'Vue.js',
    angular: 'Angular',
    svelte: 'Svelte',
    three: 'Three.js',
    anime: 'Anime.js',
    velocity: 'Velocity.js',
    aos: 'AOS (Animate On Scroll)',
    scrollmagic: 'ScrollMagic',
    swiper: 'Swiper',
    'locomotive-scroll': 'Locomotive Scroll',
    barba: 'Barba.js',
    unknown: 'Unknown Library',
  };

  return names[type];
}

/**
 * NCO Animation Library Suite와 매핑
 */
function mapToNCOLibrary(detected: DetectedLibrary): LibraryMapping {
  const ncoLibraries: Record<string, CdnLibrary> = {
    jquery: JQUERY,
    lottie: LOTTIE,
    webflow: WEBFLOW_JS,
  };

  // GSAP 플러그인 매핑
  const gsapPluginMap: Record<string, CdnLibrary> = {};
  GSAP_PLUGINS.forEach((plugin) => {
    const key = plugin.name.toLowerCase().replace(/\s+/g, '-');
    gsapPluginMap[key] = plugin;
  });

  let ncoLibrary: CdnLibrary | undefined;
  let compatibility: 'compatible' | 'partial' | 'incompatible' | 'unknown' = 'unknown';
  let action: LibraryMapping['action'] = 'manual-install';
  let recommendation: string | undefined;

  // 라이브러리 타입별 매핑
  switch (detected.type) {
    case 'gsap':
      ncoLibrary = GSAP_PLUGINS[0]; // GSAP Core
      compatibility = 'compatible';
      action = detected.cdnUrl ? 'use-existing' : 'add-cdn';
      recommendation = detected.cdnUrl
        ? `기존 GSAP 사용 (버전: ${detected.version || 'unknown'})`
        : `NCO Suite GSAP ${ncoLibrary.version} 추가 권장`;
      break;

    case 'gsap-scrolltrigger':
      ncoLibrary = GSAP_PLUGINS.find((p) => p.name === 'ScrollTrigger');
      compatibility = 'compatible';
      action = detected.cdnUrl ? 'use-existing' : 'add-cdn';
      break;

    case 'jquery':
      ncoLibrary = JQUERY;
      compatibility = 'compatible';
      action =
        compareVersions(detected.version, JQUERY.version) >= 0 ? 'use-existing' : 'upgrade-version';
      recommendation =
        action === 'upgrade-version'
          ? `jQuery ${JQUERY.version}으로 업그레이드 권장`
          : '기존 jQuery 사용';
      break;

    case 'lottie':
      ncoLibrary = LOTTIE;
      compatibility = 'compatible';
      action = detected.cdnUrl ? 'use-existing' : 'add-cdn';
      break;

    case 'webflow':
      ncoLibrary = WEBFLOW_JS;
      compatibility = 'compatible';
      action = 'use-existing';
      recommendation = 'Webflow 네이티브 스크립트 사용';
      break;

    case 'lenis':
    case 'locomotive-scroll':
      compatibility = 'partial';
      action = 'manual-install';
      recommendation =
        'Smooth scroll 라이브러리는 수동 설치 필요. GSAP ScrollSmoother 대체 검토 가능';
      break;

    case 'framer-motion':
    case 'react':
    case 'vue':
    case 'angular':
    case 'svelte':
      compatibility = 'incompatible';
      action = 'not-supported';
      recommendation =
        'NCO Suite는 정적 사이트 변환용입니다. 프레임워크 기반 앱은 별도 마이그레이션 필요';
      break;

    default:
      compatibility = 'unknown';
      action = 'manual-install';
      recommendation = '알 수 없는 라이브러리. 수동 설치 필요';
  }

  return {
    detected,
    ncoLibrary,
    compatibility,
    action,
    recommendation,
  };
}

/**
 * 버전 비교 (간단한 semver 비교)
 */
function compareVersions(v1?: string, v2?: string): number {
  if (!v1 || !v2) return 0;

  const parts1 = v1.split('.').map(Number);
  const parts2 = v2.split('.').map(Number);

  for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
    const p1 = parts1[i] || 0;
    const p2 = parts2[i] || 0;

    if (p1 > p2) return 1;
    if (p1 < p2) return -1;
  }

  return 0;
}

/**
 * 누락된 NCO Suite 라이브러리 찾기
 */
function findMissingNCOLibraries(detected: DetectedLibrary[]): CdnLibrary[] {
  const missing: CdnLibrary[] = [];
  const detectedTypes = new Set(detected.map((d) => d.type));

  // GSAP Core가 감지되었으면 기본 플러그인 체크
  if (detectedTypes.has('gsap')) {
    const recommendedPlugins = ['ScrollTrigger', 'ScrollToPlugin'];

    recommendedPlugins.forEach((pluginName) => {
      const plugin = GSAP_PLUGINS.find((p) => p.name === pluginName);
      if (plugin && !detectedTypes.has(`gsap-${pluginName.toLowerCase()}` as LibraryType)) {
        missing.push(plugin);
      }
    });
  }

  return missing;
}

/**
 * CDN 스크립트 태그 생성
 */
function generateCDNScriptTags(mappings: LibraryMapping[]): string[] {
  const scripts: string[] = [];

  mappings.forEach((mapping) => {
    if (mapping.action === 'add-cdn' && mapping.ncoLibrary) {
      const lib = mapping.ncoLibrary;
      const attrs: string[] = [`src="${lib.url}"`];

      if (lib.integrity) {
        attrs.push(`integrity="${lib.integrity}"`);
      }
      if (lib.crossorigin) {
        attrs.push(`crossorigin="${lib.crossorigin}"`);
      }

      scripts.push(`<script ${attrs.join(' ')}></script>`);
    }
  });

  return scripts;
}

/**
 * 버전 충돌 체크
 */
function checkVersionConflicts(mappings: LibraryMapping[]): Array<{
  library: string;
  detectedVersion: string;
  recommendedVersion: string;
  severity: 'warning' | 'error';
}> {
  const conflicts: Array<{
    library: string;
    detectedVersion: string;
    recommendedVersion: string;
    severity: 'warning' | 'error';
  }> = [];

  mappings.forEach((mapping) => {
    if (mapping.ncoLibrary && mapping.detected.version) {
      const comparison = compareVersions(mapping.detected.version, mapping.ncoLibrary.version);

      if (comparison < 0) {
        // 감지된 버전이 낮음
        conflicts.push({
          library: mapping.detected.name,
          detectedVersion: mapping.detected.version,
          recommendedVersion: mapping.ncoLibrary.version,
          severity: 'warning',
        });
      } else if (comparison > 0) {
        // 감지된 버전이 높음 (호환성 문제 가능)
        const majorDiff =
          parseInt(mapping.detected.version.split('.')[0]) -
          parseInt(mapping.ncoLibrary.version.split('.')[0]);

        conflicts.push({
          library: mapping.detected.name,
          detectedVersion: mapping.detected.version,
          recommendedVersion: mapping.ncoLibrary.version,
          severity: majorDiff > 0 ? 'error' : 'warning',
        });
      }
    }
  });

  return conflicts;
}

/**
 * 메인 감지 함수
 */
export function detectLibraries(options: {
  html: string;
  js?: string;
  windowObjects?: string[];
}): LibraryDetectionResult {
  const { html, js = '', windowObjects = [] } = options;

  // 1. Script 태그에서 감지
  const fromScriptTags = detectFromScriptTags(html);

  // 2. 인라인 코드에서 감지
  const fromInlineCode = detectFromInlineCode(html, js);

  // 3. Window 객체에서 감지
  const fromWindowObjects = detectFromWindowObjects(windowObjects);

  // 중복 제거 (같은 타입의 라이브러리는 하나만)
  const detectedMap = new Map<LibraryType, DetectedLibrary>();

  [...fromScriptTags, ...fromInlineCode, ...fromWindowObjects].forEach((lib) => {
    const existing = detectedMap.get(lib.type);
    if (!existing || lib.confidence > existing.confidence) {
      detectedMap.set(lib.type, lib);
    }
  });

  const detected = Array.from(detectedMap.values());

  // 4. NCO Suite와 매핑
  const mappings = detected.map(mapToNCOLibrary);

  // 5. 누락된 라이브러리 찾기
  const missing = findMissingNCOLibraries(detected);

  // 6. CDN 스크립트 태그 생성
  const cdnScriptTags = generateCDNScriptTags(mappings);

  // 7. 버전 충돌 체크
  const versionConflicts = checkVersionConflicts(mappings);

  // 8. 요약 통계
  const summary = {
    totalDetected: detected.length,
    compatible: mappings.filter((m) => m.compatibility === 'compatible').length,
    needsAddition: mappings.filter((m) => m.action === 'add-cdn').length,
    incompatible: mappings.filter((m) => m.compatibility === 'incompatible').length,
  };

  return {
    detected,
    mappings,
    missing,
    cdnScriptTags,
    versionConflicts,
    summary,
  };
}

/**
 * 라이브러리 감지 결과를 사람이 읽을 수 있는 리포트로 변환
 */
export function generateDetectionReport(result: LibraryDetectionResult): string {
  const lines: string[] = [];

  lines.push('=== NCO Web Downloader - Library Detection Report ===\n');

  // 요약
  lines.push('📊 Summary:');
  lines.push(`  - Total libraries detected: ${result.summary.totalDetected}`);
  lines.push(`  - Compatible with NCO Suite: ${result.summary.compatible}`);
  lines.push(`  - Needs addition: ${result.summary.needsAddition}`);
  lines.push(`  - Incompatible: ${result.summary.incompatible}\n`);

  // 감지된 라이브러리
  if (result.detected.length > 0) {
    lines.push('🔍 Detected Libraries:');
    result.detected.forEach((lib) => {
      const versionStr = lib.version ? ` (v${lib.version})` : '';
      const confidenceStr = `${Math.round(lib.confidence * 100)}%`;
      lines.push(`  - ${lib.name}${versionStr} [${lib.detectionMethod}, ${confidenceStr}]`);
      if (lib.cdnUrl) {
        lines.push(`    URL: ${lib.cdnUrl}`);
      }
    });
    lines.push('');
  }

  // 매핑 및 권장사항
  if (result.mappings.length > 0) {
    lines.push('🔧 Recommendations:');
    result.mappings.forEach((mapping) => {
      lines.push(`  - ${mapping.detected.name}:`);
      lines.push(`    Action: ${mapping.action}`);
      lines.push(`    Compatibility: ${mapping.compatibility}`);
      if (mapping.recommendation) {
        lines.push(`    Note: ${mapping.recommendation}`);
      }
    });
    lines.push('');
  }

  // 누락된 라이브러리
  if (result.missing.length > 0) {
    lines.push('⚠️  Missing Recommended Libraries:');
    result.missing.forEach((lib) => {
      lines.push(`  - ${lib.name} (v${lib.version})`);
    });
    lines.push('');
  }

  // 버전 충돌
  if (result.versionConflicts.length > 0) {
    lines.push('⚡ Version Conflicts:');
    result.versionConflicts.forEach((conflict) => {
      const icon = conflict.severity === 'error' ? '❌' : '⚠️';
      lines.push(`  ${icon} ${conflict.library}:`);
      lines.push(`    Detected: v${conflict.detectedVersion}`);
      lines.push(`    Recommended: v${conflict.recommendedVersion}`);
    });
    lines.push('');
  }

  // CDN 스크립트 태그
  if (result.cdnScriptTags.length > 0) {
    lines.push('📦 Generated CDN Script Tags:');
    result.cdnScriptTags.forEach((tag) => {
      lines.push(`  ${tag}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * HTML에 CDN 스크립트 자동 삽입
 */
export function injectCDNScripts(html: string, scriptTags: string[]): string {
  if (scriptTags.length === 0) return html;

  // </head> 직전에 삽입
  const headCloseIndex = html.toLowerCase().indexOf('</head>');
  if (headCloseIndex === -1) {
    // head 태그가 없으면 body 시작 직후에 삽입
    const bodyOpenIndex = html.toLowerCase().indexOf('<body');
    if (bodyOpenIndex === -1) return html;

    const bodyTagEndIndex = html.indexOf('>', bodyOpenIndex);
    return (
      html.slice(0, bodyTagEndIndex + 1) +
      '\n' +
      scriptTags.join('\n') +
      '\n' +
      html.slice(bodyTagEndIndex + 1)
    );
  }

  return (
    html.slice(0, headCloseIndex) +
    '\n  <!-- NCO Suite - Auto-injected Libraries -->\n  ' +
    scriptTags.join('\n  ') +
    '\n' +
    html.slice(headCloseIndex)
  );
}
