import { logger } from './logger';
/**
 * Framer의 animator 런타임 재현
 * 
 * Framer 사이트의 인라인 스크립트 기반 애니메이션 시스템을
 * 로컬 환경에서 동일하게 작동시키기 위한 런타임
 */

export interface TransitionConfig {
  delay?: number;
  duration?: number;
  ease?: number[] | string;
  type?: 'tween' | 'spring';
}

export interface AnimationConfig {
  initial: Record<string, number | string>;
  animate: Record<string, number | string>;
  transition?: TransitionConfig;
}

export interface BreakpointConfig {
  hash: string;
  mediaQuery: string;
}

export class FramerAppearRuntime {
  private animations: Map<string, Record<string, AnimationConfig>> = new Map();
  private breakpoints: BreakpointConfig[] = [];
  private activeAnimations: Map<string, Animation> = new Map();
  
  /**
   * 인라인 스크립트에서 애니메이션 정의 로드
   */
  loadFromScripts() {
    const contentScript = document.getElementById('__framer__appearAnimationsContent');
    const breakpointsScript = document.getElementById('__framer__breakpoints');
    
    if (contentScript && contentScript.textContent) {
      try {
        const content = JSON.parse(contentScript.textContent);
        this.animations = new Map(Object.entries(content));
      } catch (error) {
        logger.warn('Failed to parse Framer appear animations:', error);
      }
    }
    
    if (breakpointsScript && breakpointsScript.textContent) {
      try {
        this.breakpoints = JSON.parse(breakpointsScript.textContent);
      } catch (error) {
        logger.warn('Failed to parse Framer breakpoints:', error);
      }
    }
  }
  
  /**
   * 현재 브레이크포인트에 맞는 애니메이션 해시 반환
   */
  getActiveVariantHash(): string | null {
    for (const bp of this.breakpoints) {
      if (window.matchMedia(bp.mediaQuery).matches) {
        return bp.hash;
      }
    }
    return null;
  }
  
  /**
   * 요소에 최적화된 애니메이션 시작 (WAAPI 사용)
   */
  startOptimizedAnimation(
    element: HTMLElement,
    property: string,
    keyframes: Keyframe[],
    options: KeyframeAnimationOptions
  ): Animation | null {
    if (!element) return null;
    
    // GPU 가속을 위한 transform 속성 변환
    const optimizedKeyframes = this.optimizeForGPU(keyframes, property);
    
    // WAAPI로 애니메이션 시작
    const animation = element.animate(optimizedKeyframes, {
      ...options,
      fill: 'both',
    });
    
    // 애니메이션 추적
    const key = `${element.id || element.className}-${property}`;
    this.activeAnimations.set(key, animation);
    
    // 완료 시 정리
    animation.addEventListener('finish', () => {
      this.activeAnimations.delete(key);
      // will-change 제거 (성능 최적화)
      element.style.willChange = 'auto';
    });
    
    return animation;
  }
  
  /**
   * GPU 가속 최적화: 일반 속성을 transform으로 변환
   */
  private optimizeForGPU(
    keyframes: Keyframe[],
    property: string
  ): PropertyIndexedKeyframes {
    const result: PropertyIndexedKeyframes = {};
    
    // y → translateY 변환
    if (property === 'y' || property === 'translateY') {
      const transforms: string[] = [];
      const opacities: number[] = [];
      
      keyframes.forEach((kf) => {
        const y = (kf as any).y ?? (kf as any).translateY ?? 0;
        transforms.push(`translateY(${y}px)`);
        opacities.push((kf as any).opacity ?? 1);
      });
      
      result.transform = transforms;
      result.opacity = opacities;
      
      // GPU 가속 힌트
      return result;
    }
    
    // x → translateX 변환
    if (property === 'x' || property === 'translateX') {
      const transforms: string[] = [];
      const opacities: number[] = [];
      
      keyframes.forEach((kf) => {
        const x = (kf as any).x ?? (kf as any).translateX ?? 0;
        transforms.push(`translateX(${x}px)`);
        opacities.push((kf as any).opacity ?? 1);
      });
      
      result.transform = transforms;
      result.opacity = opacities;
      return result;
    }
    
    // scale 변환
    if (property === 'scale') {
      const transforms: string[] = [];
      const opacities: number[] = [];
      
      keyframes.forEach((kf) => {
        const scale = (kf as any).scale ?? 1;
        transforms.push(`scale(${scale})`);
        opacities.push((kf as any).opacity ?? 1);
      });
      
      result.transform = transforms;
      result.opacity = opacities;
      return result;
    }
    
    // 기본: 속성 그대로 사용 - keyframes 배열에서 해당 속성 값들 추출
    const values: (string | number | null)[] = keyframes.map((kf) => {
      const value = (kf as Record<string, unknown>)[property];
      return typeof value === 'string' || typeof value === 'number' ? value : null;
    });
    return { [property]: values } as PropertyIndexedKeyframes;
  }
  
  /**
   * 애니메이션 효과 적용 (Framer의 animateAppearEffects 재현)
   */
  animateAppearEffects(
    animations: Record<string, Record<string, AnimationConfig>>,
    callback: (
      selector: string,
      keyframes: PropertyIndexedKeyframes,
      options: KeyframeAnimationOptions
    ) => void,
    attributeName: string = 'data-framer-appear-id',
    transformAttribute: string = '__Appear_Animation_Transform__',
    reduceMotion: boolean = false
  ) {
    // 접근성: prefers-reduced-motion이 설정되어 있으면 건너뛰기
    if (reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    
    const activeHash = this.getActiveVariantHash();
    
    // 모든 애니메이션 정의 순회
    Object.entries(animations).forEach(([componentId, variants]) => {
      Object.entries(variants).forEach(([variantHash, config]) => {
        // 현재 브레이크포인트와 일치하는지 확인
        if (activeHash && variantHash !== activeHash) {
          return;
        }
        
        // 요소 선택
        const selector = `[${attributeName}="${componentId}"]`;
        const elements = document.querySelectorAll<HTMLElement>(selector);
        
        elements.forEach((element) => {
          const { initial, animate, transition } = config;

          // 키프레임 생성 (Record를 Keyframe으로 캐스팅)
          const keyframes: Keyframe[] = [
            initial as unknown as Keyframe,
            animate as unknown as Keyframe,
          ];
          
          // 옵션 생성
          const options: KeyframeAnimationOptions = {
            duration: (transition?.duration ?? 1) * 1000, // 초 → 밀리초
            delay: (transition?.delay ?? 0) * 1000,
            easing: this.parseEasing(transition?.ease ?? 'easeOut'),
            fill: 'both',
          };
          
          // 콜백 실행
          callback(selector, this.optimizeForGPU(keyframes, 'y'), options);
        });
      });
    });
  }
  
  /**
   * Easing 함수 파싱 (Framer의 커스텀 베지어 지원)
   */
  private parseEasing(ease: number[] | string): string {
    if (Array.isArray(ease) && ease.length === 4) {
      return `cubic-bezier(${ease.join(', ')})`;
    }
    
    // 기본 easing 매핑
    const easingMap: Record<string, string> = {
      linear: 'linear',
      easeIn: 'ease-in',
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
    };
    
    return easingMap[ease as string] || 'ease-out';
  }
  
  /**
   * 모든 활성 애니메이션 취소
   */
  cancelAllAnimations() {
    this.activeAnimations.forEach((animation) => {
      animation.cancel();
    });
    this.activeAnimations.clear();
  }
}

// 싱글톤 인스턴스
let runtimeInstance: FramerAppearRuntime | null = null;

/**
 * FramerAppearRuntime 싱글톤 인스턴스 가져오기
 */
export const getFramerAppearRuntime = (): FramerAppearRuntime => {
  if (!runtimeInstance) {
    runtimeInstance = new FramerAppearRuntime();
    runtimeInstance.loadFromScripts();
  }
  return runtimeInstance;
};
