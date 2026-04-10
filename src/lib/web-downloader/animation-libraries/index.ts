/**
import { Framer, Layout, Library } from 'lucide-react';

 * NCO Animation Library Suite
 * 모든 애니메이션 라이브러리 통합 모듈
 *
 * 지원 라이브러리:
 * - jQuery 3.7.1
 * - GSAP 3.12.5 + 모든 공개 플러그인
 * - Lottie 5.12.2
 * - Webflow.js (Interactions 1.0 & 2.0)
 * - Framer Motion Polyfill
 * - IX2 Engine
 * - Layout Animations
 * - Spring Physics
 */

export * from './cdn-scripts';
export * from './framer-motion-polyfill';
export * from './webflow-ix2';
export * from './layout-animations';
export * from './spring-physics';
export * from './gsap-init';

import { generateCdnScriptTags } from './cdn-scripts';
import { generateFramerMotionPolyfill } from './framer-motion-polyfill';
import { generateWebflowIX2Engine } from './webflow-ix2';
import { generateLayoutAnimations } from './layout-animations';
import { generateSpringPhysics } from './spring-physics';
import { generateGSAPInit } from './gsap-init';

/**
 * Animation Suite 설정
 */
export interface AnimationSuiteOptions {
  enableJQuery?: boolean;
  enableGSAP?: boolean;
  enableLottie?: boolean;
  enableWebflow?: boolean;
  enableFramerMotion?: boolean;
  enableIX2?: boolean;
  enableLayoutAnimations?: boolean;
  enableSpringPhysics?: boolean;
}

/**
 * 기본 설정 (모든 라이브러리 활성화)
 */
export const DEFAULT_ANIMATION_OPTIONS: AnimationSuiteOptions = {
  enableJQuery: true,
  enableGSAP: true,
  enableLottie: true,
  enableWebflow: true,
  enableFramerMotion: true,
  enableIX2: true,
  enableLayoutAnimations: true,
  enableSpringPhysics: true,
};

/**
 * NCO Animation Library Suite HTML 생성
 * HTML <head>에 삽입할 전체 스크립트 태그 생성
 */
export function generateAnimationSuite(
  options: AnimationSuiteOptions = DEFAULT_ANIMATION_OPTIONS
): string {
  const parts: string[] = [];

  // Header comment
  parts.push(`<!-- ═══════════════════════════════════════════════════════════════════════ -->`);
  parts.push(`<!-- NCO ANIMATION LIBRARY SUITE v1.0                                         -->`);
  parts.push(`<!-- Framer Motion + Webflow + GSAP + Layout Animations 완전 지원             -->`);
  parts.push(`<!-- ═══════════════════════════════════════════════════════════════════════ -->`);
  parts.push('');

  // CDN Scripts (jQuery, GSAP, Lottie, Webflow)
  if (options.enableJQuery || options.enableGSAP || options.enableLottie || options.enableWebflow) {
    parts.push(generateCdnScriptTags());
    parts.push('');
  }

  // Framer Motion Polyfill
  if (options.enableFramerMotion) {
    parts.push(`<!-- 5. NCO Framer Motion 완전 폴리필 -->`);
    parts.push(generateFramerMotionPolyfill());
    parts.push('');
  }

  // Webflow IX2 Engine
  if (options.enableIX2) {
    parts.push(`<!-- 6. NCO Webflow Interactions 2.0 엔진 -->`);
    parts.push(generateWebflowIX2Engine());
    parts.push('');
  }

  // Layout Animations
  if (options.enableLayoutAnimations) {
    parts.push(`<!-- 7. NCO Layout Animations (FLIP 기반) -->`);
    parts.push(generateLayoutAnimations());
    parts.push('');
  }

  // GSAP Init
  if (options.enableGSAP) {
    parts.push(`<!-- 8. GSAP 플러그인 등록 및 초기화 -->`);
    parts.push(generateGSAPInit());
    parts.push('');
  }

  // Spring Physics
  if (options.enableSpringPhysics) {
    parts.push(`<!-- 9. NCO Spring Physics (Framer Motion 스프링 호환) -->`);
    parts.push(generateSpringPhysics());
  }

  return parts.join('\n');
}

/**
 * 최소 구성 (GSAP + ScrollTrigger만)
 */
export function generateMinimalSuite(): string {
  return generateAnimationSuite({
    enableJQuery: false,
    enableGSAP: true,
    enableLottie: false,
    enableWebflow: false,
    enableFramerMotion: false,
    enableIX2: false,
    enableLayoutAnimations: false,
    enableSpringPhysics: false,
  });
}

/**
 * Framer 사이트용 구성
 */
export function generateFramerSuite(): string {
  return generateAnimationSuite({
    enableJQuery: true,
    enableGSAP: true,
    enableLottie: true,
    enableWebflow: false,
    enableFramerMotion: true,
    enableIX2: false,
    enableLayoutAnimations: true,
    enableSpringPhysics: true,
  });
}

/**
 * Webflow 사이트용 구성
 */
export function generateWebflowSuite(): string {
  return generateAnimationSuite({
    enableJQuery: true,
    enableGSAP: true,
    enableLottie: true,
    enableWebflow: true,
    enableFramerMotion: false,
    enableIX2: true,
    enableLayoutAnimations: true,
    enableSpringPhysics: false,
  });
}

/**
 * Library Info
 */
export const LIBRARY_INFO = {
  name: 'NCO Animation Library Suite',
  version: '1.0.0',
  libraries: [
    { name: 'jQuery', version: '3.7.1', purpose: 'Webflow 의존성' },
    { name: 'GSAP Core', version: '3.12.5', purpose: '애니메이션 엔진' },
    {
      name: 'ScrollTrigger',
      version: '3.12.5',
      purpose: '스크롤 기반 애니메이션',
    },
    { name: 'ScrollToPlugin', version: '3.12.5', purpose: '스크롤 이동' },
    { name: 'Flip', version: '3.12.5', purpose: 'FLIP 레이아웃 애니메이션' },
    { name: 'Observer', version: '3.12.5', purpose: '이벤트 관찰' },
    { name: 'Draggable', version: '3.12.5', purpose: '드래그 기능' },
    { name: 'MotionPathPlugin', version: '3.12.5', purpose: '경로 애니메이션' },
    { name: 'TextPlugin', version: '3.12.5', purpose: '텍스트 애니메이션' },
    { name: 'CustomEase', version: '3.12.5', purpose: '커스텀 이징' },
    { name: 'EasePack', version: '3.12.5', purpose: '이징 모음' },
    { name: 'Lottie', version: '5.12.2', purpose: '벡터 애니메이션' },
    { name: 'Webflow.js', version: 'Latest', purpose: 'Webflow Interactions' },
    {
      name: 'Framer Motion Polyfill',
      version: '1.0',
      purpose: 'Framer Motion API',
    },
    { name: 'IX2 Engine', version: '1.0', purpose: 'Webflow Interactions 2.0' },
    {
      name: 'Layout Animations',
      version: '1.0',
      purpose: 'FLIP 기반 레이아웃',
    },
    { name: 'NCO Spring Physics', version: '1.0', purpose: '스프링 물리' },
  ],
} as const;
