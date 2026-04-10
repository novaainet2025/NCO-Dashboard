/**
import { Framer, Users } from 'lucide-react';

 * Framer 스타일의 스크롤 트리거 훅
 *
 * Intersection Observer + Framer Motion useScroll을 결합하여
 * 성능 최적화된 스크롤 애니메이션 구현
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { useScroll, useTransform, MotionValue } from 'framer-motion';
import type { ScrollConfig } from '@/lib/framer-attribute-parser';

export interface UseFramerScrollOptions extends ScrollConfig {
  /**
   * 스크롤 진행도 변경 시 호출되는 콜백
   */
  onProgressChange?: (progress: number) => void;

  /**
   * 뷰포트 진입 시 호출되는 콜백
   */
  onEnter?: () => void;

  /**
   * 뷰포트 이탈 시 호출되는 콜백
   */
  onLeave?: () => void;

  /**
   * 성능 최적화: 뷰포트 밖에서 애니메이션 중지
   */
  pauseWhenOutOfView?: boolean;
}

export interface UseFramerScrollReturn {
  /**
   * 애니메이션 대상 요소에 연결할 ref
   */
  ref: React.RefObject<HTMLElement>;

  /**
   * 스크롤 진행도 (0-1)
   */
  progress: MotionValue<number>;

  /**
   * 현재 뷰포트 내에 있는지 여부
   */
  isInView: boolean;

  // [NCO Fix] transform removed - use useTransform(progress, inputRange, outputRange) directly
}

/**
 * Framer 스타일 스크롤 트리거 훅
 *
 * @example
 * ```tsx
 * const { ref, progress, transform } = useFramerScroll({
 *   start: 'top bottom',
 *   end: 'bottom top',
 *   scrub: true,
 * });
 *
 * const opacity = transform([0, 1], [0, 1]);
 * const y = transform([0, 1], [50, 0]);
 *
 * return (
 *   <motion.div ref={ref} style={{ opacity, y }}>
 *     Content
 *   </motion.div>
 * );
 * ```
 */
export const useFramerScroll = (options: UseFramerScrollOptions = {}): UseFramerScrollReturn => {
  const {
    start = 'top bottom',
    end = 'bottom top',
    scrub = true,
    once = false,
    onProgressChange,
    onEnter,
    onLeave,
    pauseWhenOutOfView = true,
  } = options;

  const ref = useRef<HTMLElement>(null) as React.RefObject<HTMLElement>;
  const [isInView, setIsInView] = useState(false);
  const hasEnteredRef = useRef(false);

  // Framer Motion의 useScroll 사용 (이미 최적화됨)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: [start, end] as ['start end', 'end start'],
  });

  // Intersection Observer로 뷰포트 진입 감지 (성능 최적화)
  useEffect(() => {
    if (!ref.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const wasInView = isInView;
        const nowInView = entry.isIntersecting;

        setIsInView(nowInView);

        // 진입 콜백
        if (!wasInView && nowInView) {
          if (!hasEnteredRef.current) {
            hasEnteredRef.current = true;
            onEnter?.();
          }
        }

        // 이탈 콜백
        if (wasInView && !nowInView && !once) {
          onLeave?.();
        }

        // once 모드: 한 번만 실행하고 관찰 중지
        if (nowInView && once && hasEnteredRef.current) {
          observer.disconnect();
        }
      },
      {
        rootMargin: '50px', // 미리 로드 (성능 최적화)
        threshold: 0,
      }
    );

    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [once, onEnter, onLeave, isInView]);

  // 스크롤 진행도 변환 (clamp 적용)
  const progress = useTransform(scrollYProgress, [0, 1], [0, 1], {
    clamp: true,
  });

  // 콜백 실행 (throttle 적용)
  useEffect(() => {
    if (!isInView && pauseWhenOutOfView) return;

    const unsubscribe = progress.on('change', (latest) => {
      if (scrub) {
        onProgressChange?.(latest);
      }
    });

    return unsubscribe;
  }, [progress, isInView, scrub, pauseWhenOutOfView, onProgressChange]);

  // [NCO Fix] Removed transform callback that was calling useTransform inside callback
  // Users should call useTransform directly with the progress value:
  // const opacity = useTransform(progress, [0, 1], [0, 1]);

  return {
    ref,
    progress,
    isInView,
    // transform helper removed - use useTransform(progress, inputRange, outputRange) directly
  };
};
