/**
 * Framer Appear 애니메이션 CSS 폴백 생성기
 *
 * 인라인 스크립트 데이터(__framer__appearAnimationsContent)를
 * CSS 애니메이션으로 변환하여 JS 없이도 동작하도록 합니다.
 *
 * 사용 시나리오:
 * 1. JS 실행 실패 시 자동 폴백
 * 2. prefers-reduced-motion 지원
 * 3. 성능 최적화 (CSS 애니메이션이 더 가벼움)
 */

import type { FramerAnimationData, BreakpointData } from './framer-appear-executor';

export interface CSSAnimationRule {
  selector: string;
  keyframes: string;
  animation: string;
  initialStyles: string;
}

export class FramerCSSFallback {
  /**
   * 애니메이션 데이터를 CSS로 변환
   */
  generateCSS(animationData: FramerAnimationData, breakpoints: BreakpointData[] = []): string {
    const rules: CSSAnimationRule[] = [];
    const keyframeNames = new Set<string>();

    // 각 컴포넌트별로 CSS 생성
    Object.entries(animationData).forEach(([componentId, variants]) => {
      Object.entries(variants).forEach(([variantHash, config]) => {
        const { initial, animate, transition } = config;

        // 키프레임 이름 생성
        const keyframeName = `framer-appear-${componentId}-${variantHash}`;
        keyframeNames.add(keyframeName);

        // 초기 상태에서 최종 상태로의 키프레임 생성
        const keyframes = this.generateKeyframes(initial, animate, keyframeName);

        // 애니메이션 속성 생성
        const duration = (transition?.duration ?? 0.6) * 1000;
        const delay = (transition?.delay ?? 0) * 1000;
        const easing = this.parseEasing(transition?.ease ?? 'easeOut');

        const animation = `${keyframeName} ${duration}ms ${easing} ${delay}ms both`;

        // 선택자 생성 (브레이크포인트별)
        let selector = `[data-framer-appear-id="${componentId}"]`;
        if (breakpoints.length > 0) {
          const bp = breakpoints.find((b) => b.hash === variantHash);
          if (bp) {
            selector = `@media ${bp.mediaQuery} { ${selector} }`;
          }
        }

        // 초기 스타일 생성
        const initialStyles = this.generateInitialStyles(initial);

        rules.push({
          selector,
          keyframes,
          animation,
          initialStyles,
        });
      });
    });

    // CSS 문자열 조합
    return this.combineCSS(rules, Array.from(keyframeNames));
  }

  /**
   * 키프레임 생성
   */
  private generateKeyframes(
    initial: Record<string, number | string>,
    animate: Record<string, number | string>,
    name: string
  ): string {
    const transforms: string[] = [];
    const properties: Record<string, string> = {};

    // Transform 속성 처리
    const initX = typeof initial.x === 'number' ? initial.x : 0;
    const initY = typeof initial.y === 'number' ? initial.y : 0;
    const initScale = typeof initial.scale === 'number' ? initial.scale : 1;

    const animX = typeof animate.x === 'number' ? animate.x : 0;
    const animY = typeof animate.y === 'number' ? animate.y : 0;
    const animScale = typeof animate.scale === 'number' ? animate.scale : 1;

    // 초기 transform
    const initTransform = this.buildTransform(initX, initY, initScale);
    const animTransform = this.buildTransform(animX, animY, animScale);

    // Opacity 처리
    const initOpacity = typeof initial.opacity === 'number' ? initial.opacity : 1;
    const animOpacity = typeof animate.opacity === 'number' ? animate.opacity : 1;

    // Framer 원본과 동일하게 opacity 0 → 0.001 → 1
    const opacityStart = initOpacity === 0 ? 0.001 : initOpacity;

    return `
@keyframes ${name} {
  0% {
    transform: ${initTransform};
    opacity: ${opacityStart};
  }
  100% {
    transform: ${animTransform};
    opacity: ${animOpacity};
  }
}`;
  }

  /**
   * Transform 문자열 생성
   */
  private buildTransform(x: number, y: number, scale: number): string {
    const parts: string[] = [];
    if (x !== 0) parts.push(`translateX(${x}px)`);
    if (y !== 0) parts.push(`translateY(${y}px)`);
    if (scale !== 1) parts.push(`scale(${scale})`);
    return parts.length > 0 ? parts.join(' ') : 'none';
  }

  /**
   * 초기 스타일 생성
   */
  private generateInitialStyles(initial: Record<string, number | string>): string {
    const styles: string[] = [];

    // Opacity는 0.001로 설정 (Framer 원본과 동일)
    if (initial.opacity === 0 || initial.opacity === '0') {
      styles.push('opacity: 0.001 !important');
    } else if (initial.opacity !== undefined) {
      styles.push(`opacity: ${initial.opacity} !important`);
    }

    // Transform 초기값
    const x = typeof initial.x === 'number' ? initial.x : 0;
    const y = typeof initial.y === 'number' ? initial.y : 0;
    const scale = typeof initial.scale === 'number' ? initial.scale : 1;

    const transform = this.buildTransform(x, y, scale);
    if (transform !== 'none') {
      styles.push(`transform: ${transform} !important`);
    }

    // GPU 가속 힌트
    styles.push('will-change: transform, opacity');

    return styles.join('; ');
  }

  /**
   * Easing 파싱
   */
  private parseEasing(ease: number[] | string): string {
    if (Array.isArray(ease) && ease.length === 4) {
      return `cubic-bezier(${ease.join(', ')})`;
    }

    const easingMap: Record<string, string> = {
      linear: 'linear',
      easeIn: 'ease-in',
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
      ease: 'ease',
    };

    return easingMap[ease as string] || 'ease-out';
  }

  /**
   * CSS 조합
   */
  private combineCSS(rules: CSSAnimationRule[], keyframeNames: string[]): string {
    let css = '/* Framer Appear Animation CSS Fallback */\n\n';

    // 키프레임 정의
    rules.forEach((rule) => {
      css += rule.keyframes + '\n';
    });

    css += '\n/* Animation Rules */\n';

    // 애니메이션 규칙
    rules.forEach((rule) => {
      css += `${rule.selector} {\n`;
      css += `  ${rule.initialStyles};\n`;
      css += `  animation: ${rule.animation};\n`;
      css += `}\n\n`;
    });

    // prefers-reduced-motion 지원
    css += `
/* Reduced Motion Support */
@media (prefers-reduced-motion: reduce) {
  [data-framer-appear-id] {
    animation: none !important;
    opacity: 1 !important;
    transform: none !important;
  }
}
`;

    return css;
  }

  /**
   * HTML에 CSS 주입
   */
  injectCSS(
    html: string,
    animationData: FramerAnimationData,
    breakpoints: BreakpointData[] = []
  ): string {
    const css = this.generateCSS(animationData, breakpoints);
    const styleTag = `<style id="framer-appear-css-fallback">\n${css}\n</style>`;

    // </head> 태그 앞에 삽입
    if (html.includes('</head>')) {
      return html.replace('</head>', `${styleTag}\n</head>`);
    }

    // head가 없으면 body 앞에 삽입
    if (html.includes('<body')) {
      return html.replace('<body', `${styleTag}\n<body`);
    }

    return html;
  }
}
