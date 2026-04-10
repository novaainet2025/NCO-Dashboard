/**
 * Framer 스타일의 초기 페이지 로딩 애니메이션 시퀀스
 * 
 * 페이지 로드 시 요소들이 순차적으로 나타나는 효과 구현
 */

import { motion, useAnimation, Variants, useReducedMotion } from 'framer-motion';
import { useEffect, ReactNode } from 'react';

const pageLoadVariants: Variants = {
  initial: {
    opacity: 0,
    y: 20,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1], // Framer의 기본 easing (easeOutCubic)
    },
  },
};

const staggerContainer: Variants = {
  animate: {
    transition: {
      staggerChildren: 0.1, // 100ms 간격
      delayChildren: 0.2, // 첫 요소 200ms 지연
    },
  },
};

export interface PageLoadSequenceProps {
  /**
   * 애니메이션할 자식 요소들
   */
  children: ReactNode;
  
  /**
   * 초기 지연 시간 (ms)
   * @default 100
   */
  initialDelay?: number;
  
  /**
   * 각 요소 간 간격 (초)
   * @default 0.1
   */
  staggerDelay?: number;
  
  /**
   * 첫 요소 지연 시간 (초)
   * @default 0.2
   */
  delayChildren?: number;
}

/**
 * 페이지 로드 시퀀스 컨테이너
 * 
 * 자식 요소들을 순차적으로 나타나게 함
 * 
 * @example
 * ```tsx
 * <PageLoadSequence>
 *   <StaggerItem>First</StaggerItem>
 *   <StaggerItem>Second</StaggerItem>
 *   <StaggerItem>Third</StaggerItem>
 * </PageLoadSequence>
 * ```
 */
export const PageLoadSequence = ({
  children,
  initialDelay = 100,
  staggerDelay = 0.1,
  delayChildren = 0.2,
}: PageLoadSequenceProps) => {
  const controls = useAnimation();
  const shouldReduceMotion = useReducedMotion();
  
  useEffect(() => {
    // 접근성: prefers-reduced-motion이 설정되어 있으면 애니메이션 건너뛰기
    if (shouldReduceMotion) {
      controls.set('animate');
      return;
    }
    
    // 페이지 로드 완료 후 애니메이션 시작
    const timer = setTimeout(() => {
      controls.start('animate');
    }, initialDelay);
    
    return () => clearTimeout(timer);
  }, [controls, initialDelay, shouldReduceMotion]);
  
  const customStaggerContainer: Variants = {
    ...staggerContainer,
    animate: {
      ...staggerContainer.animate,
      transition: {
        staggerChildren: staggerDelay,
        delayChildren,
      },
    },
  };
  
  return (
    <motion.div
      variants={customStaggerContainer}
      initial="initial"
      animate={controls}
    >
      {children}
    </motion.div>
  );
};

/**
 * 개별 스태거 아이템
 * 
 * PageLoadSequence 내부에서 사용하는 개별 요소 래퍼
 */
export const StaggerItem = ({ children }: { children: ReactNode }) => {
  return (
    <motion.div variants={pageLoadVariants}>
      {children}
    </motion.div>
  );
};

/**
 * 커스텀 변형을 사용하는 스태거 아이템
 */
export const CustomStaggerItem = ({
  children,
  variants,
}: {
  children: ReactNode;
  variants?: Variants;
}) => {
  return (
    <motion.div variants={variants || pageLoadVariants}>
      {children}
    </motion.div>
  );
};
