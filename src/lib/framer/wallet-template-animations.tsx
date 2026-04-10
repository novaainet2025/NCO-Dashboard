/**
 * Framer Wallet Template 애니메이션 재현 유틸리티
 *
 * wallettemplate.framer.website의 애니메이션을 로컬에서 재현하기 위한
 * 완전한 구현 코드입니다.
 */

import { motion, useScroll, useTransform, MotionValue } from 'framer-motion';
import { useRef, useEffect, useState } from 'react';

// ============================================================================
// 타입 정의
// ============================================================================

export interface ScrollAnimationConfig {
  /** 스크롤 시작 오프셋 (뷰포트 상단으로부터의 거리) */
  startOffset?: number;
  /** 스크롤 종료 오프셋 */
  endOffset?: number;
  /** 애니메이션 값 범위 */
  valueRange?: {
    from: number;
    to: number;
  };
  /** 바인딩할 속성 목록 */
  properties?: Array<'opacity' | 'x' | 'y' | 'scale' | 'rotate' | 'blur'>;
  /** 이징 함수 */
  ease?: [number, number, number, number];
  /** 값 클램핑 여부 */
  clamp?: boolean;
}

export interface TransformValues {
  opacity?: number;
  x?: number;
  y?: number;
  z?: number;
  scale?: number;
  rotate?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  blur?: number;
}

export interface AnimationConfig {
  /** 애니메이션 지속 시간 (초) */
  duration?: number;
  /** 애니메이션 지연 시간 (초) */
  delay?: number;
  /** 이징 함수 */
  ease?: [number, number, number, number];
  /** Transform 값 */
  transform?: TransformValues;
  /** 트리거 타입 */
  trigger?: 'entrance' | 'scroll' | 'hover' | 'click' | 'viewport';
  /** Intersection Observer threshold */
  threshold?: number;
  /** 스크롤 설정 */
  scroll?: ScrollAnimationConfig;
}

// ============================================================================
// 유틸리티 함수
// ============================================================================

/**
 * CSS 커스텀 속성을 사용하여 transform 업데이트
 * GPU 가속을 위한 최적화된 방식
 */
export function updateFramerTransform(element: HTMLElement, values: TransformValues): void {
  if (values.opacity !== undefined) {
    element.style.setProperty('--framer-opacity', String(values.opacity));
  }

  if (values.x !== undefined) {
    element.style.setProperty('--framer-x', `${values.x}px`);
  }

  if (values.y !== undefined) {
    element.style.setProperty('--framer-y', `${values.y}px`);
  }

  if (values.z !== undefined) {
    element.style.setProperty('--framer-z', `${values.z}px`);
  }

  if (values.scale !== undefined) {
    element.style.setProperty('--framer-scale', String(values.scale));
  }

  if (values.rotate !== undefined) {
    element.style.setProperty('--framer-rotate', `${values.rotate}deg`);
  }

  if (values.rotateX !== undefined) {
    element.style.setProperty('--framer-rotate-x', `${values.rotateX}deg`);
  }

  if (values.rotateY !== undefined) {
    element.style.setProperty('--framer-rotate-y', `${values.rotateY}deg`);
  }

  if (values.rotateZ !== undefined) {
    element.style.setProperty('--framer-rotate-z', `${values.rotateZ}deg`);
  }

  if (values.blur !== undefined) {
    element.style.setProperty('--framer-blur', `${values.blur}px`);
  }

  // 실제 transform 문자열 생성
  const transformParts: string[] = [];

  const x = values.x ?? 0;
  const y = values.y ?? 0;
  const z = values.z ?? 0;
  transformParts.push(`translate3d(${x}px, ${y}px, ${z}px)`);

  if (values.scale !== undefined && values.scale !== 1) {
    transformParts.push(`scale(${values.scale})`);
  }

  if (values.rotate !== undefined && values.rotate !== 0) {
    transformParts.push(`rotate(${values.rotate}deg)`);
  }

  if (values.rotateX !== undefined) {
    transformParts.push(`rotateX(${values.rotateX}deg)`);
  }
  if (values.rotateY !== undefined) {
    transformParts.push(`rotateY(${values.rotateY}deg)`);
  }
  if (values.rotateZ !== undefined) {
    transformParts.push(`rotateZ(${values.rotateZ}deg)`);
  }

  element.style.transform = transformParts.join(' ');

  if (values.opacity !== undefined) {
    element.style.opacity = String(values.opacity);
  }

  if (values.blur !== undefined) {
    element.style.filter = `blur(${values.blur}px)`;
  }
}

/**
 * 진행도(0-1)를 실제 값으로 매핑
 */
export function mapScrollProgress(
  progress: number,
  from: number,
  to: number,
  clamp: boolean = true
): number {
  let value = from + (to - from) * progress;

  if (clamp) {
    const min = Math.min(from, to);
    const max = Math.max(from, to);
    value = Math.max(min, Math.min(max, value));
  }

  return value;
}

/**
 * 이징 함수 적용
 */
export function applyEasing(progress: number, ease: [number, number, number, number]): number {
  // Cubic Bezier 이징 (Framer 기본: [0.4, 0, 0.2, 1])
  const [x1, y1, x2, y2] = ease;

  // 간단한 선형 보간 (정확한 Bezier 계산은 복잡하므로 근사치 사용)
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;

  // Framer의 기본 이징에 대한 근사치
  return progress * progress * (3 - 2 * progress);
}

// ============================================================================
// React Hooks
// ============================================================================

/**
 * 스크롤 애니메이션을 위한 커스텀 훅
 */
export function useFramerScrollAnimation(config: ScrollAnimationConfig) {
  const ref = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: [`start ${config.startOffset ?? 0}px`, `end ${config.endOffset ?? 0}px`],
  });

  // [NCO Fix] Call all useTransform hooks unconditionally to follow React hooks rules
  // Hooks must be called in the same order every render
  const opacityValue = useTransform(
    scrollYProgress,
    [0, 1],
    [config.valueRange?.from ?? 0, config.valueRange?.to ?? 1],
    { clamp: config.clamp ?? true }
  );

  const yValue = useTransform(
    scrollYProgress,
    [0, 1],
    [config.valueRange?.from ?? 100, config.valueRange?.to ?? 0],
    { clamp: config.clamp ?? true }
  );

  const xValue = useTransform(
    scrollYProgress,
    [0, 1],
    [config.valueRange?.from ?? -100, config.valueRange?.to ?? 0],
    { clamp: config.clamp ?? true }
  );

  const scaleValue = useTransform(
    scrollYProgress,
    [0, 1],
    [config.valueRange?.from ?? 0.8, config.valueRange?.to ?? 1],
    { clamp: config.clamp ?? true }
  );

  const blurValue = useTransform(
    scrollYProgress,
    [0, 1],
    [config.valueRange?.from ?? 10, config.valueRange?.to ?? 0],
    { clamp: config.clamp ?? true }
  );

  // Only include requested properties in return value
  const values: Record<string, MotionValue<number>> = {};
  if (config.properties?.includes('opacity')) values.opacity = opacityValue;
  if (config.properties?.includes('y')) values.y = yValue;
  if (config.properties?.includes('x')) values.x = xValue;
  if (config.properties?.includes('scale')) values.scale = scaleValue;
  if (config.properties?.includes('blur')) values.blur = blurValue;

  return { ref, ...values };
}

/**
 * 초기 로드 애니메이션을 위한 훅
 */
export function useFramerEntranceAnimation(
  config: {
    delay?: number;
    duration?: number;
    initial?: TransformValues;
    animate?: TransformValues;
  } = {}
) {
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 초기 상태 설정
    if (ref.current && config.initial) {
      updateFramerTransform(ref.current, config.initial);
    }

    // 하이드레이션 완료 대기
    const timer = setTimeout(() => {
      setIsVisible(true);

      // 다음 프레임에서 애니메이션 시작
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (ref.current && config.animate) {
            ref.current.style.transition = `all ${config.duration ?? 0.6}s cubic-bezier(0.4, 0, 0.2, 1)`;
            updateFramerTransform(ref.current, config.animate);
          }
        });
      });
    }, config.delay ?? 0);

    return () => clearTimeout(timer);
  }, [config.delay, config.duration]);

  return { ref, isVisible };
}

// ============================================================================
// React 컴포넌트
// ============================================================================

/**
 * 스크롤 애니메이션이 적용된 섹션 컴포넌트
 */
export function FramerScrollSection({
  children,
  config,
  className,
}: {
  children: React.ReactNode;
  config: ScrollAnimationConfig;
  className?: string;
}) {
  const result = useFramerScrollAnimation(config);
  const { ref } = result;
  const values = result as Record<
    string,
    MotionValue<number> | React.RefObject<HTMLDivElement | null>
  >;

  const style: Record<string, MotionValue<number> | string | undefined> = {};

  if (values.opacity && values.opacity !== ref) {
    style.opacity = values.opacity as MotionValue<number>;
  }
  if (values.y && values.y !== ref) {
    style.y = values.y as MotionValue<number>;
  }
  if (values.x && values.x !== ref) {
    style.x = values.x as MotionValue<number>;
  }
  if (values.scale && values.scale !== ref) {
    style.scale = values.scale as MotionValue<number>;
  }
  if (values.blur && values.blur !== ref) {
    const blurValue = values.blur as MotionValue<number>;
    // Note: blur would need to be handled differently for motion.div
    style.filter = `blur(${blurValue.get()}px)`;
  }

  return (
    <motion.div ref={ref} style={style as React.CSSProperties} className={className}>
      {children}
    </motion.div>
  );
}

/**
 * 초기 로드 애니메이션이 적용된 컴포넌트
 */
export function FramerEntranceElement({
  children,
  config,
  className,
}: {
  children: React.ReactNode;
  config: {
    delay?: number;
    duration?: number;
    initial?: TransformValues;
    animate?: TransformValues;
  };
  className?: string;
}) {
  const { ref } = useFramerEntranceAnimation(config);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/**
 * Stagger 애니메이션 (순차적 등장)
 */
export function FramerStaggerContainer({
  children,
  staggerDelay = 0.1,
  className,
}: {
  children: React.ReactNode[];
  staggerDelay?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {children.map((child, index) => (
        <motion.div
          key={index}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            delay: index * staggerDelay,
            duration: 0.6,
            ease: [0.4, 0, 0.2, 1],
          }}
        >
          {child}
        </motion.div>
      ))}
    </div>
  );
}

// ============================================================================
// 순수 JavaScript 구현 (Framer Motion 없이)
// ============================================================================

/**
 * 순수 JavaScript로 구현한 스크롤 애니메이션 클래스
 */
export class PureScrollAnimator {
  private elements = new Map<HTMLElement, ScrollAnimationConfig>();
  private rafId: number | null = null;
  private observer: IntersectionObserver;

  constructor() {
    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const element = entry.target as HTMLElement;

          if (entry.isIntersecting) {
            this.startAnimation(element);
          } else {
            this.stopAnimation(element);
          }
        });
      },
      {
        root: null,
        rootMargin: '50%',
        threshold: [0, 0.1, 0.5, 0.9, 1],
      }
    );
  }

  /**
   * 요소 등록
   */
  register(element: HTMLElement, config: ScrollAnimationConfig): void {
    this.elements.set(element, config);
    this.observer.observe(element);
    this.start();
  }

  /**
   * 요소 제거
   */
  unregister(element: HTMLElement): void {
    this.elements.delete(element);
    this.observer.unobserve(element);
    this.stopAnimation(element);

    if (this.elements.size === 0) {
      this.stop();
    }
  }

  /**
   * 애니메이션 루프 시작
   */
  private start(): void {
    if (this.rafId !== null) return;

    const update = () => {
      this.elements.forEach((config, element) => {
        const progress = this.calculateProgress(element, config);
        this.applyAnimation(element, progress, config);
      });

      this.rafId = requestAnimationFrame(update);
    };

    this.rafId = requestAnimationFrame(update);
  }

  /**
   * 애니메이션 루프 중지
   */
  private stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /**
   * 개별 요소 애니메이션 시작
   */
  private startAnimation(element: HTMLElement): void {
    element.style.willChange = 'transform, opacity';
  }

  /**
   * 개별 요소 애니메이션 중지
   */
  private stopAnimation(element: HTMLElement): void {
    element.style.willChange = 'auto';
  }

  /**
   * 스크롤 진행도 계산
   */
  private calculateProgress(element: HTMLElement, config: ScrollAnimationConfig): number {
    const rect = element.getBoundingClientRect();
    const viewportHeight = window.innerHeight;

    const startPoint = viewportHeight - (config.startOffset ?? 0);
    const endPoint = -(config.endOffset ?? 0);

    if (rect.top > startPoint) return 0;
    if (rect.bottom < endPoint) return 1;

    const totalDistance = startPoint - endPoint;
    const currentDistance = rect.top - endPoint;
    let progress = Math.max(0, Math.min(1, currentDistance / totalDistance));

    // 이징 적용
    if (config.ease) {
      progress = applyEasing(progress, config.ease);
    }

    return progress;
  }

  /**
   * 애니메이션 적용
   */
  private applyAnimation(
    element: HTMLElement,
    progress: number,
    config: ScrollAnimationConfig
  ): void {
    const values: TransformValues = {};

    config.properties?.forEach((prop) => {
      const from = config.valueRange?.from ?? 0;
      const to = config.valueRange?.to ?? 1;

      switch (prop) {
        case 'opacity':
          values.opacity = mapScrollProgress(progress, from, to, config.clamp);
          break;
        case 'y':
          values.y = mapScrollProgress(progress, from, to, config.clamp);
          break;
        case 'x':
          values.x = mapScrollProgress(progress, from, to, config.clamp);
          break;
        case 'scale':
          values.scale = mapScrollProgress(progress, from, to, config.clamp);
          break;
        case 'blur':
          values.blur = mapScrollProgress(progress, from, to, config.clamp);
          break;
      }
    });

    updateFramerTransform(element, values);
  }

  /**
   * 모든 애니메이션 정리
   */
  destroy(): void {
    this.elements.forEach((_, element) => {
      this.observer.unobserve(element);
    });
    this.elements.clear();
    this.stop();
  }
}

// ============================================================================
// 초기화 유틸리티
// ============================================================================

/**
 * 페이지 로드 시 Framer 애니메이션 초기화
 */
export function initializeFramerAnimations(): void {
  // 전역 스타일 주입
  const style = document.createElement('style');
  style.id = 'framer-animations-global';
  style.textContent = `
    [data-framer-animated] {
      will-change: transform, opacity;
    }
    
    [data-framer-animated] {
      opacity: var(--framer-opacity, 1);
      transform: translate3d(
        var(--framer-x, 0px),
        var(--framer-y, 0px),
        var(--framer-z, 0px)
      ) scale(var(--framer-scale, 1))
      rotate(var(--framer-rotate, 0deg));
    }
    
    [data-framer-blur] {
      filter: blur(var(--framer-blur, 0px));
    }
  `;

  if (!document.getElementById('framer-animations-global')) {
    document.head.appendChild(style);
  }

  // 전역 객체 설정
  (window as any).__FRAMER_ANIMATIONS__ = {
    initialized: true,
    version: '1.0.0',
  };
}

// 자동 초기화 (브라우저 환경에서만)
if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeFramerAnimations);
  } else {
    initializeFramerAnimations();
  }
}
