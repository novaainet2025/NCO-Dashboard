import { logger } from './logger';
/**
 * Framer Appear 애니메이션 실행 엔진
 * 
 * __framer__appearAnimationsContent 인라인 스크립트를 파싱하고
 * 원본 Framer 런타임과 동일하게 애니메이션을 실행합니다.
 * 
 * 핵심 기능:
 * 1. 인라인 스크립트 데이터 파싱 및 검증
 * 2. IntersectionObserver 기반 appear 트리거
 * 3. WAAPI (Web Animations API)로 GPU 가속 애니메이션
 * 4. 원본과 동일한 타이밍 및 easing 재현
 */

export interface FramerAnimationData {
  [componentId: string]: {
    [variantHash: string]: {
      initial: Record<string, number | string>;
      animate: Record<string, number | string>;
      transition?: {
        delay?: number;
        duration?: number;
        ease?: number[] | string;
        type?: 'tween' | 'spring';
      };
    };
  };
}

export interface BreakpointData {
  hash: string;
  mediaQuery: string;
}

export class FramerAppearExecutor {
  private animationData: FramerAnimationData | null = null;
  private breakpoints: BreakpointData[] = [];
  private activeAnimations: Map<string, Animation> = new Map();
  private observer: IntersectionObserver | null = null;
  private initialized = false;

  /**
   * 인라인 스크립트에서 애니메이션 데이터 로드
   */
  loadAnimationData(): boolean {
    try {
      // __framer__appearAnimationsContent 스크립트 찾기
      const contentScript = document.getElementById('__framer__appearAnimationsContent');
      if (!contentScript || !contentScript.textContent) {
        logger.warn('[FramerExecutor] Animation content script not found');
        return false;
      }

      // JSON 파싱
      const content = JSON.parse(contentScript.textContent.trim());
      this.animationData = content as FramerAnimationData;
      logger.info('[FramerExecutor] Loaded animation data:', Object.keys(this.animationData).length, 'components');

      // 브레이크포인트 로드
      const breakpointsScript = document.getElementById('__framer__breakpoints');
      if (breakpointsScript?.textContent) {
        try {
          this.breakpoints = JSON.parse(breakpointsScript.textContent.trim());
          logger.info('[FramerExecutor] Loaded breakpoints:', this.breakpoints.length);
        } catch (e) {
          logger.warn('[FramerExecutor] Failed to parse breakpoints:', e);
        }
      }

      return true;
    } catch (error) {
      logger.error('[FramerExecutor] Failed to load animation data:', error);
      return false;
    }
  }

  /**
   * 현재 브레이크포인트에 맞는 variant hash 반환
   */
  private getActiveVariantHash(): string | null {
    for (const bp of this.breakpoints) {
      if (window.matchMedia(bp.mediaQuery).matches) {
        return bp.hash;
      }
    }
    return null;
  }

  /**
   * Easing 함수를 CSS cubic-bezier로 변환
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
   * 속성을 GPU 가속 transform으로 변환
   */
  private optimizeForGPU(
    initial: Record<string, number | string>,
    animate: Record<string, number | string>
  ): { transform: string[]; opacity: number[] } {
    const transforms: string[] = [];
    const opacities: number[] = [];

    // 초기 상태
    const initX = typeof initial.x === 'number' ? initial.x : 0;
    const initY = typeof initial.y === 'number' ? initial.y : 0;
    const initScale = typeof initial.scale === 'number' ? initial.scale : 1;
    const initOpacity = typeof initial.opacity === 'number' ? initial.opacity : 1;

    // 애니메이션 상태
    const animX = typeof animate.x === 'number' ? animate.x : 0;
    const animY = typeof animate.y === 'number' ? animate.y : 0;
    const animScale = typeof animate.scale === 'number' ? animate.scale : 1;
    const animOpacity = typeof animate.opacity === 'number' ? animate.opacity : 1;

    // Transform 문자열 생성
    const buildTransform = (x: number, y: number, scale: number): string => {
      const parts: string[] = [];
      if (x !== 0) parts.push(`translateX(${x}px)`);
      if (y !== 0) parts.push(`translateY(${y}px)`);
      if (scale !== 1) parts.push(`scale(${scale})`);
      return parts.length > 0 ? parts.join(' ') : 'none';
    };

    transforms.push(buildTransform(initX, initY, initScale));
    transforms.push(buildTransform(animX, animY, animScale));

    opacities.push(initOpacity);
    opacities.push(animOpacity);

    return { transform: transforms, opacity: opacities };
  }

  /**
   * 단일 요소에 애니메이션 적용
   */
  private animateElement(
    element: HTMLElement,
    componentId: string,
    variantHash: string,
    config: {
      initial: Record<string, number | string>;
      animate: Record<string, number | string>;
      transition?: {
        delay?: number;
        duration?: number;
        ease?: number[] | string;
        type?: 'tween' | 'spring';
      };
    }
  ): void {
    // 이미 애니메이션이 실행 중이면 스킵
    const animationKey = `${componentId}-${variantHash}`;
    if (this.activeAnimations.has(animationKey)) {
      return;
    }

    const { initial, animate, transition } = config;

    // 초기 상태 적용 (중요: opacity 0.001 → 1 애니메이션을 위해)
    // Framer 원본은 초기 상태를 JS로 설정하므로, 여기서도 동일하게 적용
    Object.entries(initial).forEach(([key, value]) => {
      if (key === 'opacity') {
        // opacity는 0.001로 설정 (Framer 원본과 동일)
        element.style.opacity = String(value === 0 ? 0.001 : value);
      } else if (key === 'x' || key === 'y' || key === 'scale') {
        // transform은 나중에 애니메이션으로 처리
      } else {
        (element.style as any)[key] = String(value);
      }
    });

    // GPU 최적화된 키프레임 생성
    const { transform, opacity } = this.optimizeForGPU(initial, animate);

    // WAAPI로 애니메이션 실행
    const keyframes: PropertyIndexedKeyframes = {
      transform,
      opacity,
    };

    const options: KeyframeAnimationOptions = {
      duration: (transition?.duration ?? 0.6) * 1000, // 초 → 밀리초
      delay: (transition?.delay ?? 0) * 1000,
      easing: this.parseEasing(transition?.ease ?? 'easeOut'),
      fill: 'both',
    };

    // GPU 가속 힌트
    element.style.willChange = 'transform, opacity';

    const animation = element.animate(keyframes, options);
    this.activeAnimations.set(animationKey, animation);

    // 완료 시 정리
    animation.addEventListener('finish', () => {
      this.activeAnimations.delete(animationKey);
      element.style.willChange = 'auto';
      // 최종 상태 유지
      element.style.opacity = String(animate.opacity ?? 1);
    });

    animation.addEventListener('cancel', () => {
      this.activeAnimations.delete(animationKey);
      element.style.willChange = 'auto';
    });
  }

  /**
   * 모든 appear 애니메이션 초기화 및 실행
   */
  initialize(): boolean {
    if (this.initialized) {
      return true;
    }

    if (!this.loadAnimationData()) {
      return false;
    }

    if (!this.animationData) {
      return false;
    }

    // IntersectionObserver로 appear 트리거
    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          const element = entry.target as HTMLElement;
          const appearId = element.getAttribute('data-framer-appear-id');
          if (!appearId) return;

          // 해당 컴포넌트의 애니메이션 찾기
          const componentAnimations = this.animationData![appearId];
          if (!componentAnimations) return;

          // 현재 브레이크포인트에 맞는 variant 찾기
          const activeHash = this.getActiveVariantHash();
          const variantHash = activeHash || Object.keys(componentAnimations)[0];
          const config = componentAnimations[variantHash];

          if (config) {
            this.animateElement(element, appearId, variantHash, config);
            // 한 번만 실행되도록 unobserve
            this.observer?.unobserve(element);
          }
        });
      },
      {
        threshold: 0.1, // 10% 보이면 트리거
        rootMargin: '50px', // 뷰포트보다 50px 앞서 트리거
      }
    );

    // 모든 appear 요소 찾아서 observe
    const appearElements = document.querySelectorAll<HTMLElement>('[data-framer-appear-id]');
    appearElements.forEach((el) => {
      // 초기 상태 강제 설정 (opacity 0.001)
      const appearId = el.getAttribute('data-framer-appear-id');
      if (appearId && this.animationData![appearId]) {
        const componentAnimations = this.animationData![appearId];
        const activeHash = this.getActiveVariantHash();
        const variantHash = activeHash || Object.keys(componentAnimations)[0];
        const config = componentAnimations[variantHash];

        if (config?.initial) {
          // 초기 opacity를 0.001로 강제 설정 (Framer 원본과 동일)
          if (config.initial.opacity === 0 || config.initial.opacity === '0') {
            el.style.opacity = '0.001';
          }
        }
      }

      this.observer?.observe(el);
    });

    logger.info(`[FramerExecutor] Initialized with ${appearElements.length} appear elements`);
    this.initialized = true;

    return true;
  }

  /**
   * 모든 애니메이션 취소 및 정리
   */
  destroy(): void {
    this.activeAnimations.forEach((animation) => {
      animation.cancel();
    });
    this.activeAnimations.clear();

    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    this.initialized = false;
  }

  /**
   * 리사이즈 시 브레이크포인트 재계산 및 애니메이션 재실행
   */
  refresh(): void {
    // 현재 활성 애니메이션 취소
    this.activeAnimations.forEach((animation) => {
      animation.cancel();
    });
    this.activeAnimations.clear();

    // 다시 초기화
    this.initialized = false;
    this.initialize();
  }
}

// 싱글톤 인스턴스
let executorInstance: FramerAppearExecutor | null = null;

/**
 * FramerAppearExecutor 싱글톤 인스턴스 가져오기
 */
export const getFramerAppearExecutor = (): FramerAppearExecutor => {
  if (!executorInstance) {
    executorInstance = new FramerAppearExecutor();
  }
  return executorInstance;
};
