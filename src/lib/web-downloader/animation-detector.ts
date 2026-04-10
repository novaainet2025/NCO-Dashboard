/**
import { Framer } from 'lucide-react';

 * Animation Detector & Converter
 *
 * 자동으로 JavaScript/CSS 파일에서 GSAP, Lottie, ScrollTrigger 등의 애니메이션을 감지하고
 * Framer Motion으로 변환 가능한 형태로 분석합니다.
 *
 * VIBE 원칙 적용:
 * - Verify: 타입 안전성 및 패턴 검증
 * - Isolate: 모듈화된 단일 책임 함수들
 * - Benchmark: 효율적인 정규식 기반 파싱
 * - Eliminate: 불필요한 복잡성 제거
 */

/**
 * 감지된 애니메이션 라이브러리 타입
 */
export type AnimationLibrary =
  | 'gsap'
  | 'lottie'
  | 'scrolltrigger'
  | 'css-keyframes'
  | 'css-transition';

/**
 * GSAP 애니메이션 패턴
 */
export interface GSAPAnimation {
  type: 'gsap';
  method: 'to' | 'from' | 'fromTo' | 'timeline' | 'set';
  target: string;
  properties: Record<string, unknown>;
  duration?: number;
  ease?: string;
  delay?: number;
  onComplete?: string;
  line: number;
  code: string;
}

/**
 * Lottie 애니메이션 패턴
 */
export interface LottieAnimation {
  type: 'lottie';
  method: 'loadAnimation' | 'play' | 'stop' | 'setSpeed' | 'setDirection';
  container?: string;
  path?: string;
  autoplay?: boolean;
  loop?: boolean;
  line: number;
  code: string;
}

/**
 * ScrollTrigger 애니메이션 패턴
 */
export interface ScrollTriggerAnimation {
  type: 'scrolltrigger';
  trigger: string;
  start?: string;
  end?: string;
  scrub?: boolean;
  pin?: boolean;
  animation?: GSAPAnimation;
  line: number;
  code: string;
}

/**
 * CSS Keyframes 애니메이션
 */
export interface CSSKeyframeAnimation {
  type: 'css-keyframes';
  name: string;
  keyframes: Array<{
    offset: string;
    properties: Record<string, string>;
  }>;
  duration?: string;
  timingFunction?: string;
  delay?: string;
  iterationCount?: string;
  direction?: string;
  fillMode?: string;
  line: number;
}

/**
 * CSS Transition 애니메이션
 */
export interface CSSTransitionAnimation {
  type: 'css-transition';
  property: string;
  duration: string;
  timingFunction?: string;
  delay?: string;
  line: number;
}

/**
 * Framer Motion Variants 변환 제안
 */
export interface FramerMotionVariant {
  name: string;
  variants: {
    initial?: Record<string, unknown>;
    animate?: Record<string, unknown>;
    exit?: Record<string, unknown>;
    hover?: Record<string, unknown>;
    tap?: Record<string, unknown>;
  };
  transition?: {
    duration?: number;
    ease?: string | number[];
    delay?: number;
    type?: 'tween' | 'spring' | 'inertia' | 'keyframes';
  };
}

/**
 * Legacy Island 패턴 제안 (변환 불가능한 경우)
 */
export interface LegacyIslandPattern {
  componentName: string;
  reason: string;
  originalLibrary: AnimationLibrary;
  suggestedImplementation: string;
  dependencies: string[];
}

/**
 * 애니메이션 감지 결과
 */
export interface AnimationDetectionResult {
  filePath: string;
  library: AnimationLibrary;
  animations: Array<
    | GSAPAnimation
    | LottieAnimation
    | ScrollTriggerAnimation
    | CSSKeyframeAnimation
    | CSSTransitionAnimation
  >;
  framerMotionSuggestions: FramerMotionVariant[];
  legacyIslandSuggestions: LegacyIslandPattern[];
  canConvert: boolean;
  conversionComplexity: 'low' | 'medium' | 'high' | 'impossible';
}

/**
 * GSAP 패턴 감지
 */
const detectGSAPPatterns = (code: string): GSAPAnimation[] => {
  const animations: GSAPAnimation[] = [];

  // gsap.to(selector, { properties }) - 멀티라인 지원
  const gsapToPattern =
    /gsap\.(to|from|fromTo)\s*\(\s*['"`]([^'"`]+)['"`]\s*,\s*\{([\s\S]*?)\}\s*\)/g;
  // gsap.timeline() 감지
  const timelinePattern = /gsap\.timeline\s*\(/g;
  // 체이닝 패턴 .to/.from/.fromTo
  const chainPattern = /\.(to|from|fromTo)\s*\(\s*['"`]([^'"`]+)['"`]\s*,\s*\{([\s\S]*?)\}\s*\)/g;

  // gsap.to/from/fromTo 감지
  let match;
  while ((match = gsapToPattern.exec(code)) !== null) {
    const method = match[1] as 'to' | 'from' | 'fromTo';
    const target = match[2];
    const propertiesStr = match[3] || '';

    const properties: Record<string, unknown> = {};

    // 속성 파싱 (줄바꿈 처리)
    const propLines = propertiesStr.split(/,\s*(?=\w+:)/);
    propLines.forEach((prop) => {
      const colonIdx = prop.indexOf(':');
      if (colonIdx > 0) {
        const key = prop.substring(0, colonIdx).trim();
        const value = prop.substring(colonIdx + 1).trim();
        if (key && value) {
          properties[key] = parseValue(value);
        }
      }
    });

    const lineNumber = code.substring(0, match.index).split('\n').length;

    animations.push({
      type: 'gsap',
      method,
      target,
      properties,
      duration: properties.duration as number | undefined,
      ease: properties.ease as string | undefined,
      delay: properties.delay as number | undefined,
      onComplete: properties.onComplete as string | undefined,
      line: lineNumber,
      code: match[0].trim(),
    });
  }

  // gsap.timeline() 감지
  while ((match = timelinePattern.exec(code)) !== null) {
    const lineNumber = code.substring(0, match.index).split('\n').length;
    animations.push({
      type: 'gsap',
      method: 'timeline',
      target: '',
      properties: {},
      line: lineNumber,
      code: match[0].trim(),
    });
  }

  // 체이닝 패턴 감지 (timeline 이후의 .to/.from 등)
  while ((match = chainPattern.exec(code)) !== null) {
    const method = match[1] as 'to' | 'from' | 'fromTo';
    const target = match[2];
    const propertiesStr = match[3] || '';

    const properties: Record<string, unknown> = {};
    const propLines = propertiesStr.split(/,\s*(?=\w+:)/);
    propLines.forEach((prop) => {
      const colonIdx = prop.indexOf(':');
      if (colonIdx > 0) {
        const key = prop.substring(0, colonIdx).trim();
        const value = prop.substring(colonIdx + 1).trim();
        if (key && value) {
          properties[key] = parseValue(value);
        }
      }
    });

    const lineNumber = code.substring(0, match.index).split('\n').length;

    // 중복 방지: gsap.to로 이미 감지된 경우 건너뛰기
    const isDuplicate = animations.some(
      (anim) => anim.line === lineNumber && anim.target === target && anim.method === method
    );

    if (!isDuplicate) {
      animations.push({
        type: 'gsap',
        method,
        target,
        properties,
        line: lineNumber,
        code: match[0].trim(),
      });
    }
  }

  return animations;
};

/**
 * Lottie 패턴 감지
 */
const detectLottiePatterns = (code: string): LottieAnimation[] => {
  const animations: LottieAnimation[] = [];

  // lottie.loadAnimation() 패턴 - 멀티라인 지원
  const loadAnimationPattern = /lottie\.loadAnimation\s*\(\s*\{([\s\S]*?)\}\s*\)/g;
  // lottie.play(), lottie.stop() 등 메서드 호출
  const methodPattern = /(\w+)\.(play|stop|setSpeed|setDirection)\s*\(/g;

  // loadAnimation 감지
  let match;
  while ((match = loadAnimationPattern.exec(code)) !== null) {
    const configStr = match[1];
    const config: Record<string, unknown> = {};

    const propLines = configStr.split(/,\s*(?=\w+:)/);
    propLines.forEach((prop) => {
      const colonIdx = prop.indexOf(':');
      if (colonIdx > 0) {
        const key = prop.substring(0, colonIdx).trim();
        const value = prop.substring(colonIdx + 1).trim();
        if (key && value) {
          config[key] = parseValue(value);
        }
      }
    });

    const lineNumber = code.substring(0, match.index).split('\n').length;

    animations.push({
      type: 'lottie',
      method: 'loadAnimation',
      container: config.container as string | undefined,
      path: config.path as string | undefined,
      autoplay: config.autoplay as boolean | undefined,
      loop: config.loop as boolean | undefined,
      line: lineNumber,
      code: match[0].trim(),
    });
  }

  // 메서드 호출 감지
  while ((match = methodPattern.exec(code)) !== null) {
    const method = match[2] as 'play' | 'stop' | 'setSpeed' | 'setDirection';
    const lineNumber = code.substring(0, match.index).split('\n').length;

    animations.push({
      type: 'lottie',
      method,
      line: lineNumber,
      code: match[0].trim(),
    });
  }

  return animations;
};

/**
 * ScrollTrigger 패턴 감지
 */
const detectScrollTriggerPatterns = (code: string): ScrollTriggerAnimation[] => {
  const animations: ScrollTriggerAnimation[] = [];

  // ScrollTrigger.create() 패턴 - 멀티라인 지원
  const scrollTriggerPattern = /ScrollTrigger\.create\s*\(\s*\{([\s\S]*?)\}\s*\)/g;
  // gsap.to() with scrollTrigger 옵션 - 멀티라인 지원
  const gsapWithScrollTriggerPattern =
    /gsap\.(to|from|fromTo)\s*\([\s\S]*?scrollTrigger:\s*\{([\s\S]*?)\}/g;

  // ScrollTrigger.create() 감지
  let match;
  while ((match = scrollTriggerPattern.exec(code)) !== null) {
    const configStr = match[1];
    const config: Record<string, unknown> = {};

    const propLines = configStr.split(/,\s*(?=\w+:)/);
    propLines.forEach((prop) => {
      const colonIdx = prop.indexOf(':');
      if (colonIdx > 0) {
        const key = prop.substring(0, colonIdx).trim();
        const value = prop.substring(colonIdx + 1).trim();
        if (key && value) {
          config[key] = parseValue(value);
        }
      }
    });

    const lineNumber = code.substring(0, match.index).split('\n').length;

    animations.push({
      type: 'scrolltrigger',
      trigger: (config.trigger as string) || '',
      start: config.start as string | undefined,
      end: config.end as string | undefined,
      scrub: config.scrub as boolean | undefined,
      pin: config.pin as boolean | undefined,
      line: lineNumber,
      code: match[0].trim(),
    });
  }

  // gsap with scrollTrigger 옵션 감지
  while ((match = gsapWithScrollTriggerPattern.exec(code)) !== null) {
    const scrollTriggerConfigStr = match[2];
    const scrollTriggerConfig: Record<string, unknown> = {};

    const propLines = scrollTriggerConfigStr.split(/,\s*(?=\w+:)/);
    propLines.forEach((prop) => {
      const colonIdx = prop.indexOf(':');
      if (colonIdx > 0) {
        const key = prop.substring(0, colonIdx).trim();
        const value = prop.substring(colonIdx + 1).trim();
        if (key && value) {
          scrollTriggerConfig[key] = parseValue(value);
        }
      }
    });

    const lineNumber = code.substring(0, match.index).split('\n').length;

    animations.push({
      type: 'scrolltrigger',
      trigger: (scrollTriggerConfig.trigger as string) || '',
      start: scrollTriggerConfig.start as string | undefined,
      end: scrollTriggerConfig.end as string | undefined,
      scrub: scrollTriggerConfig.scrub as boolean | undefined,
      pin: scrollTriggerConfig.pin as boolean | undefined,
      line: lineNumber,
      code: match[0].trim(),
    });
  }

  return animations;
};

/**
 * CSS Keyframes 감지
 */
const detectCSSKeyframes = (css: string): CSSKeyframeAnimation[] => {
  const animations: CSSKeyframeAnimation[] = [];

  // @keyframes name { ... } - 중첩된 중괄호 처리를 위해 별도 로직 사용
  const keyframesStartPattern = /@keyframes\s+(\w+)\s*\{/g;
  // animation: name duration timing-function delay iteration-count direction fill-mode;
  const animationPropertyPattern =
    /animation:\s*(\w+)\s+([^\s;]+)\s+([^\s;]+)?\s+([^\s;]+)?\s+([^\s;]+)?\s+([^\s;]+)?\s+([^\s;]+)?/g;

  let match;
  while ((match = keyframesStartPattern.exec(css)) !== null) {
    const name = match[1];
    const startIndex = match.index + match[0].length;

    // 중괄호 깊이 추적하여 keyframes 블록 끝 찾기
    let depth = 1;
    let endIndex = startIndex;
    for (let i = startIndex; i < css.length && depth > 0; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}') depth--;
      endIndex = i;
    }

    const keyframesContent = css.substring(startIndex, endIndex);
    const keyframes: Array<{
      offset: string;
      properties: Record<string, string>;
    }> = [];

    // keyframe 단계 파싱 (0%, 50%, 100%, from, to 등)
    const keyframeStepPattern = /(\d+%|from|to)\s*\{([^}]*)\}/g;
    let stepMatch;
    while ((stepMatch = keyframeStepPattern.exec(keyframesContent)) !== null) {
      const offset = stepMatch[1] === 'from' ? '0%' : stepMatch[1] === 'to' ? '100%' : stepMatch[1];
      const propertiesStr = stepMatch[2];
      const properties: Record<string, string> = {};

      propertiesStr.split(';').forEach((prop) => {
        const colonIdx = prop.indexOf(':');
        if (colonIdx > 0) {
          const key = prop.substring(0, colonIdx).trim();
          const value = prop.substring(colonIdx + 1).trim();
          if (key && value) {
            properties[key] = value;
          }
        }
      });

      keyframes.push({ offset, properties });
    }

    // animation 속성에서 duration 등 추출
    const animationMatches = Array.from(css.matchAll(animationPropertyPattern));
    let duration: string | undefined;
    let timingFunction: string | undefined;
    let delay: string | undefined;
    let iterationCount: string | undefined;
    let direction: string | undefined;
    let fillMode: string | undefined;

    animationMatches.forEach((animMatch) => {
      if (animMatch[1] === name) {
        duration = animMatch[2];
        timingFunction = animMatch[3];
        delay = animMatch[4];
        iterationCount = animMatch[5];
        direction = animMatch[6];
        fillMode = animMatch[7];
      }
    });

    const lineNumber = css.substring(0, match.index).split('\n').length;

    animations.push({
      type: 'css-keyframes',
      name,
      keyframes,
      duration,
      timingFunction,
      delay,
      iterationCount,
      direction,
      fillMode,
      line: lineNumber,
    });
  }

  return animations;
};

/**
 * CSS Transition 감지
 */
const detectCSSTransitions = (css: string): CSSTransitionAnimation[] => {
  const animations: CSSTransitionAnimation[] = [];
  const lines = css.split('\n');

  // transition 속성 파싱 - cubic-bezier() 같은 함수를 처리하기 위해 세밀하게 파싱
  // 형식: property duration [timing-function] [delay]
  // cubic-bezier(0.4, 0, 0.2, 1) 같은 함수를 처리해야 함
  const transitionPattern = /transition:\s*([^;]+);/g;

  lines.forEach((line, index) => {
    const transitionMatches = Array.from(line.matchAll(transitionPattern));
    transitionMatches.forEach((match) => {
      const fullValue = match[1].trim();

      // 간단한 파싱: property, duration, timing-function, delay 추출
      // cubic-bezier()가 있으면 그것을 timing-function으로 처리
      const parts: string[] = [];
      let current = '';
      let parenDepth = 0;

      for (const char of fullValue) {
        if (char === '(') {
          parenDepth++;
          current += char;
        } else if (char === ')') {
          parenDepth--;
          current += char;
        } else if (char === ' ' && parenDepth === 0) {
          if (current.trim()) {
            parts.push(current.trim());
          }
          current = '';
        } else {
          current += char;
        }
      }
      if (current.trim()) {
        parts.push(current.trim());
      }

      // parts[0] = property, parts[1] = duration, parts[2] = timing-function (optional), parts[3] = delay (optional)
      if (parts.length >= 2) {
        animations.push({
          type: 'css-transition',
          property: parts[0],
          duration: parts[1],
          timingFunction: parts[2],
          delay: parts[3],
          line: index + 1,
        });
      }
    });
  });

  return animations;
};

/**
 * 값 파싱 헬퍼 (문자열, 숫자, 불린 등)
 */
const parseValue = (value: string): unknown => {
  const trimmed = value.trim().replace(/['"`]/g, '');

  // 숫자
  if (/^-?\d+\.?\d*$/.test(trimmed)) {
    return trimmed.includes('.') ? parseFloat(trimmed) : parseInt(trimmed, 10);
  }

  // 불린
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;

  // null/undefined
  if (trimmed === 'null') return null;
  if (trimmed === 'undefined') return undefined;

  // 배열/객체는 간단히 문자열로 반환 (복잡한 파싱은 생략)
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    return trimmed;
  }

  return trimmed;
};

/**
 * GSAP 애니메이션을 Framer Motion variants로 변환
 */
const convertGSAPToFramerMotion = (gsapAnim: GSAPAnimation): FramerMotionVariant => {
  const variant: FramerMotionVariant = {
    name: `${gsapAnim.method}_${gsapAnim.target.replace(/[^a-zA-Z0-9]/g, '_')}`,
    variants: {},
  };

  // GSAP의 to/from/fromTo를 initial/animate로 매핑
  if (gsapAnim.method === 'to') {
    variant.variants.initial = {};
    variant.variants.animate = gsapAnim.properties;
  } else if (gsapAnim.method === 'from') {
    variant.variants.initial = gsapAnim.properties;
    variant.variants.animate = {};
  } else if (gsapAnim.method === 'fromTo') {
    // fromTo는 두 번째 객체가 animate가 됨
    variant.variants.initial = {};
    variant.variants.animate = gsapAnim.properties;
  }

  // transition 설정
  if (gsapAnim.duration || gsapAnim.ease || gsapAnim.delay) {
    variant.transition = {
      duration: gsapAnim.duration ? gsapAnim.duration / 1000 : undefined, // GSAP은 초 단위
      ease: convertEase(gsapAnim.ease),
      delay: gsapAnim.delay ? gsapAnim.delay / 1000 : undefined,
    };
  }

  return variant;
};

/**
 * CSS Keyframes를 Framer Motion variants로 변환
 */
const convertCSSKeyframesToFramerMotion = (cssAnim: CSSKeyframeAnimation): FramerMotionVariant => {
  const variant: FramerMotionVariant = {
    name: cssAnim.name,
    variants: {
      animate: {},
    },
  };

  // keyframes를 Framer Motion의 keyframes 형식으로 변환
  const keyframes: Record<string, unknown> = {};
  cssAnim.keyframes.forEach((keyframe) => {
    const offset = parseFloat(keyframe.offset.replace('%', '')) / 100;
    Object.assign(keyframes, keyframe.properties);
  });

  variant.variants.animate = keyframes;

  // transition 설정
  if (cssAnim.duration || cssAnim.timingFunction) {
    variant.transition = {
      duration: parseDuration(cssAnim.duration),
      ease: convertTimingFunction(cssAnim.timingFunction),
      delay: parseDuration(cssAnim.delay),
    };
  }

  return variant;
};

/**
 * CSS Transition을 Framer Motion variants로 변환
 */
const convertCSSTransitionToFramerMotion = (
  cssTrans: CSSTransitionAnimation
): FramerMotionVariant => {
  const variant: FramerMotionVariant = {
    name: `transition_${cssTrans.property.replace(/[^a-zA-Z0-9]/g, '_')}`,
    variants: {
      animate: {
        [cssTrans.property]: undefined, // 실제 값은 컴포넌트에서 설정
      },
    },
    transition: {
      duration: parseDuration(cssTrans.duration),
      ease: convertTimingFunction(cssTrans.timingFunction),
      delay: parseDuration(cssTrans.delay),
    },
  };

  return variant;
};

/**
 * Ease 함수 변환 (GSAP → Framer Motion)
 */
const convertEase = (ease?: string): string | number[] | undefined => {
  if (!ease) return undefined;

  const easeMap: Record<string, string> = {
    'power1.in': 'easeIn',
    'power1.out': 'easeOut',
    'power1.inOut': 'easeInOut',
    'power2.in': 'easeIn',
    'power2.out': 'easeOut',
    'power2.inOut': 'easeInOut',
    'power3.in': 'easeIn',
    'power3.out': 'easeOut',
    'power3.inOut': 'easeInOut',
    'back.in': 'easeIn',
    'back.out': 'easeOut',
    'back.inOut': 'easeInOut',
    'elastic.in': 'easeIn',
    'elastic.out': 'easeOut',
    'elastic.inOut': 'easeInOut',
    'bounce.in': 'easeIn',
    'bounce.out': 'easeOut',
    'bounce.inOut': 'easeInOut',
    'sine.in': 'easeIn',
    'sine.out': 'easeOut',
    'sine.inOut': 'easeInOut',
    'expo.in': 'easeIn',
    'expo.out': 'easeOut',
    'expo.inOut': 'easeInOut',
    'circ.in': 'easeIn',
    'circ.out': 'easeOut',
    'circ.inOut': 'easeInOut',
  };

  return easeMap[ease] || ease;
};

/**
 * CSS timing function 변환
 */
const convertTimingFunction = (timingFunction?: string): string | undefined => {
  if (!timingFunction) return undefined;

  const timingMap: Record<string, string> = {
    linear: 'linear',
    ease: 'ease',
    'ease-in': 'easeIn',
    'ease-out': 'easeOut',
    'ease-in-out': 'easeInOut',
  };

  return timingMap[timingFunction] || timingFunction;
};

/**
 * CSS duration 파싱 (예: "1s" → 1, "500ms" → 0.5)
 */
const parseDuration = (duration?: string): number | undefined => {
  if (!duration) return undefined;

  if (duration.endsWith('ms')) {
    return parseFloat(duration) / 1000;
  }
  if (duration.endsWith('s')) {
    return parseFloat(duration);
  }

  return parseFloat(duration);
};

/**
 * 변환 가능성 평가
 */
const evaluateConversionComplexity = (
  animations: Array<
    | GSAPAnimation
    | LottieAnimation
    | ScrollTriggerAnimation
    | CSSKeyframeAnimation
    | CSSTransitionAnimation
  >
): 'low' | 'medium' | 'high' | 'impossible' => {
  // Lottie는 변환 불가능
  if (animations.some((anim) => anim.type === 'lottie')) {
    return 'impossible';
  }

  // ScrollTrigger는 복잡도 높음
  if (animations.some((anim) => anim.type === 'scrolltrigger')) {
    return 'high';
  }

  // 복잡한 GSAP timeline은 중간 복잡도
  const gsapAnimations = animations.filter((anim) => anim.type === 'gsap') as GSAPAnimation[];
  if (gsapAnimations.some((anim) => anim.method === 'timeline')) {
    return 'medium';
  }

  // CSS 애니메이션은 낮은 복잡도
  if (animations.every((anim) => anim.type === 'css-keyframes' || anim.type === 'css-transition')) {
    return 'low';
  }

  // 기본 GSAP 애니메이션은 중간 복잡도
  return 'medium';
};

/**
 * Legacy Island 패턴 생성 (Lottie 등 변환 불가능한 경우)
 */
const generateLegacyIslandPattern = (
  animations: Array<
    | GSAPAnimation
    | LottieAnimation
    | ScrollTriggerAnimation
    | CSSKeyframeAnimation
    | CSSTransitionAnimation
  >
): LegacyIslandPattern[] => {
  const patterns: LegacyIslandPattern[] = [];

  // Lottie 애니메이션
  const lottieAnims = animations.filter((anim) => anim.type === 'lottie') as LottieAnimation[];
  if (lottieAnims.length > 0) {
    patterns.push({
      componentName: 'LottieAnimationIsland',
      reason:
        'Lottie 애니메이션은 Framer Motion으로 변환할 수 없습니다. Lottie React 라이브러리를 사용해야 합니다.',
      originalLibrary: 'lottie',
      suggestedImplementation: `
import Lottie from 'lottie-react';
import animationData from './animation.json';

export function LottieAnimationIsland() {
  return (
    <Lottie
      animationData={animationData}
      loop={true}
      autoplay={true}
      style={{ width: 300, height: 300 }}
    />
  );
}
      `.trim(),
      dependencies: ['lottie-react'],
    });
  }

  // 복잡한 ScrollTrigger 애니메이션
  const scrollTriggerAnims = animations.filter(
    (anim) => anim.type === 'scrolltrigger'
  ) as ScrollTriggerAnimation[];
  if (scrollTriggerAnims.length > 0) {
    patterns.push({
      componentName: 'ScrollTriggerIsland',
      reason:
        'ScrollTrigger는 스크롤 기반 애니메이션이므로 Framer Motion의 useScroll 훅으로 대체하거나 별도 컴포넌트로 분리해야 합니다.',
      originalLibrary: 'scrolltrigger',
      suggestedImplementation: `
import { motion, useScroll, useTransform } from 'framer-motion';
import { useRef } from 'react';

export function ScrollTriggerIsland() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end end'],
  });

  const opacity = useTransform(scrollYProgress, [0, 1], [0, 1]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.8, 1]);

  return (
    <motion.div ref={ref} style={{ opacity, scale }}>
      {/* Content */}
    </motion.div>
  );
}
      `.trim(),
      dependencies: ['framer-motion'],
    });
  }

  return patterns;
};

/**
 * JavaScript 파일에서 애니메이션 감지
 */
export const detectJavaScriptAnimations = (
  filePath: string,
  code: string
): AnimationDetectionResult => {
  const animations: Array<
    | GSAPAnimation
    | LottieAnimation
    | ScrollTriggerAnimation
    | CSSKeyframeAnimation
    | CSSTransitionAnimation
  > = [];

  // GSAP 감지
  if (code.includes('gsap.') || code.includes('GSAP')) {
    const gsapAnims = detectGSAPPatterns(code);
    animations.push(...gsapAnims);
  }

  // Lottie 감지
  if (code.includes('lottie.') || code.includes('Lottie')) {
    const lottieAnims = detectLottiePatterns(code);
    animations.push(...lottieAnims);
  }

  // ScrollTrigger 감지
  if (code.includes('ScrollTrigger') || code.includes('scrollTrigger')) {
    const scrollTriggerAnims = detectScrollTriggerPatterns(code);
    animations.push(...scrollTriggerAnims);
  }

  const complexity = evaluateConversionComplexity(animations);
  const canConvert = complexity !== 'impossible';

  // Framer Motion 변환 제안 생성
  const framerMotionSuggestions: FramerMotionVariant[] = [];
  animations.forEach((anim) => {
    if (anim.type === 'gsap') {
      framerMotionSuggestions.push(convertGSAPToFramerMotion(anim as GSAPAnimation));
    }
  });

  // Legacy Island 패턴 생성
  const legacyIslandSuggestions = generateLegacyIslandPattern(animations);

  // 라이브러리 타입 결정
  let library: AnimationLibrary = 'gsap';
  if (animations.some((anim) => anim.type === 'lottie')) {
    library = 'lottie';
  } else if (animations.some((anim) => anim.type === 'scrolltrigger')) {
    library = 'scrolltrigger';
  }

  return {
    filePath,
    library,
    animations,
    framerMotionSuggestions,
    legacyIslandSuggestions,
    canConvert,
    conversionComplexity: complexity,
  };
};

/**
 * CSS 파일에서 애니메이션 감지
 */
export const detectCSSAnimations = (filePath: string, css: string): AnimationDetectionResult => {
  const animations: Array<CSSKeyframeAnimation | CSSTransitionAnimation> = [];

  // Keyframes 감지
  const keyframeAnims = detectCSSKeyframes(css);
  animations.push(...keyframeAnims);

  // Transition 감지
  const transitionAnims = detectCSSTransitions(css);
  animations.push(...transitionAnims);

  const complexity = evaluateConversionComplexity(animations);
  const canConvert = true; // CSS 애니메이션은 항상 변환 가능

  // Framer Motion 변환 제안 생성
  const framerMotionSuggestions: FramerMotionVariant[] = [];
  animations.forEach((anim) => {
    if (anim.type === 'css-keyframes') {
      framerMotionSuggestions.push(convertCSSKeyframesToFramerMotion(anim as CSSKeyframeAnimation));
    } else if (anim.type === 'css-transition') {
      framerMotionSuggestions.push(
        convertCSSTransitionToFramerMotion(anim as CSSTransitionAnimation)
      );
    }
  });

  // 라이브러리 타입 결정
  const library: AnimationLibrary = keyframeAnims.length > 0 ? 'css-keyframes' : 'css-transition';

  return {
    filePath,
    library,
    animations,
    framerMotionSuggestions,
    legacyIslandSuggestions: [],
    canConvert,
    conversionComplexity: complexity,
  };
};

/**
 * 파일 경로 기반 자동 감지 (JS/CSS)
 */
export const detectAnimations = (filePath: string, content: string): AnimationDetectionResult => {
  const extension = filePath.split('.').pop()?.toLowerCase();

  if (extension === 'js' || extension === 'jsx' || extension === 'ts' || extension === 'tsx') {
    return detectJavaScriptAnimations(filePath, content);
  }

  if (extension === 'css' || extension === 'scss' || extension === 'sass') {
    return detectCSSAnimations(filePath, content);
  }

  // 기본값 반환
  return {
    filePath,
    library: 'css-keyframes',
    animations: [],
    framerMotionSuggestions: [],
    legacyIslandSuggestions: [],
    canConvert: false,
    conversionComplexity: 'impossible',
  };
};

/**
 * Framer Motion variants를 React 컴포넌트 코드로 변환
 */
export const generateFramerMotionComponent = (
  variant: FramerMotionVariant,
  componentName: string = 'AnimatedComponent'
): string => {
  const variantsCode = JSON.stringify(variant.variants, null, 2);
  const transitionCode = variant.transition ? JSON.stringify(variant.transition, null, 2) : '{}';

  return `
import { motion } from 'framer-motion';

const ${variant.name}Variants = ${variantsCode};

const ${variant.name}Transition = ${transitionCode};

export function ${componentName}() {
  return (
    <motion.div
      initial="initial"
      animate="animate"
      exit="exit"
      variants={${variant.name}Variants}
      transition={${variant.name}Transition}
    >
      {/* Your content here */}
    </motion.div>
  );
}
  `.trim();
};
