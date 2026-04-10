/**
import { Framer, Users } from 'lucide-react';

 * 고급 Framer 스타일 스크롤 트리거 훅
 *
 * 레이아웃 시프트와 뷰포트 변화를 고려한 정확한 스크롤 진행도 계산
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { useScroll, useTransform, MotionValue, useMotionValueEvent } from 'framer-motion';
import type { ScrollConfig } from '@/lib/framer-attribute-parser';

export interface UseFramerScrollAdvancedOptions extends ScrollConfig {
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

  /**
   * 레이아웃 변화 감지 (ResizeObserver 사용)
   */
  observeLayoutChanges?: boolean;
}

export interface UseFramerScrollAdvancedReturn {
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
 * 고급 Framer 스타일 스크롤 트리거 훅
 *
 * @example
 * ```tsx
 * const { ref, progress, transform } = useFramerScrollAdvanced({
 *   start: 'top bottom',
 *   end: 'bottom top',
 *   scrub: true,
 *   observeLayoutChanges: true,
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
export const useFramerScrollAdvanced = (
  options: UseFramerScrollAdvancedOptions = {}
): UseFramerScrollAdvancedReturn => {
  const {
    start = 'top bottom',
    end = 'bottom top',
    scrub = true,
    once = false,
    onProgressChange,
    onEnter,
    onLeave,
    pauseWhenOutOfView = true,
    observeLayoutChanges = true,
  } = options;

  const ref = useRef<HTMLElement>(null) as React.RefObject<HTMLElement>;
  const [isInView, setIsInView] = useState(false);
  const hasEnteredRef = useRef(false);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);

  // Framer Motion의 useScroll 사용 (이미 최적화됨)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: [start, end] as ['start end', 'end start'],
  });

  // ResizeObserver로 레이아웃 변화 감지
  useEffect(() => {
    if (!observeLayoutChanges || !ref.current) return;

    resizeObserverRef.current = new ResizeObserver(() => {
      // 레이아웃 변화 시 Framer Motion이 자동으로 재계산하지만,
      // 명시적으로 업데이트가 필요한 경우 여기서 처리 가능
      // 실제로는 useScroll이 자동으로 처리하므로 특별한 작업 불필요
    });

    resizeObserverRef.current.observe(ref.current);

    return () => {
      resizeObserverRef.current?.disconnect();
    };
  }, [observeLayoutChanges]);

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

  // 진행도 업데이트 감지 (useMotionValueEvent 사용)
  useMotionValueEvent(progress, 'change', (latest) => {
    // 뷰포트 밖에서 일시 중지
    if (!isInView && pauseWhenOutOfView) {
      return;
    }

    // 진행도 기반 뷰포트 진입/이탈 감지
    if (latest > 0 && latest < 1 && !isInView) {
      setIsInView(true);
    } else if ((latest >= 1 || latest <= 0) && isInView && !once) {
      setIsInView(false);
    }

    // 콜백 실행
    if (scrub) {
      onProgressChange?.(latest);
    }
  });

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
