/**
 * Framer 스타일의 초기 페이지 로딩 애니메이션 시퀀스 (개선 버전)
 * 
 * 페이지 로드 상태와 동기화된 정확한 타이밍의 애니메이션 구현
 */

import { motion, useAnimation, Variants, useReducedMotion } from 'framer-motion';
import { useEffect, useState, ReactNode } from 'react';

const pageLoadVariants: Variants = {
  initial: {
    opacity: 0.001, // Framer는 0.001 사용 (visibility 최적화)
    y: -40,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 1,
      ease: [0.12, 0.23, 0.17, 0.99], // Framer의 기본 easing (커스텀 베지어)
      type: 'tween',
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

export interface FramerPageLoadSequenceProps {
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
  
  /**
   * 커스텀 variants 사용
   */
  variants?: Variants;
}

/**
 * Framer 스타일 페이지 로드 시퀀스 컨테이너
 * 
 * 페이지 로드 상태와 동기화하여 정확한 타이밍으로 요소들을 순차적으로 나타나게 함
 * 
 * @example
 * ```tsx
 * <FramerPageLoadSequence>
 *   <StaggerItem>First</StaggerItem>
 *   <StaggerItem>Second</StaggerItem>
 *   <StaggerItem>Third</StaggerItem>
 * </FramerPageLoadSequence>
 * ```
 */
export const FramerPageLoadSequence = ({
  children,
  initialDelay = 100,
  staggerDelay = 0.1,
  delayChildren = 0.2,
  variants,
}: FramerPageLoadSequenceProps) => {
  const controls = useAnimation();
  const shouldReduceMotion = useReducedMotion();
  const [isReady, setIsReady] = useState(false);
  
  // 페이지 로드 상태 확인
  useEffect(() => {
    const checkReady = () => {
      if (document.readyState === 'complete') {
        setIsReady(true);
        return true;
      }
      return false;
    };
    
    // 이미 로드 완료된 경우
    if (checkReady()) {
      return;
    }
    
    // 로드 완료 대기
    const handleLoad = () => {
      setIsReady(true);
    };
    
    window.addEventListener('load', handleLoad);
    
    // 폴백: 100ms 후 강제 시작 (FOUC 방지)
    const fallbackTimer = setTimeout(() => {
      if (!isReady) {
        setIsReady(true);
      }
    }, 100);
    
    return () => {
      window.removeEventListener('load', handleLoad);
      clearTimeout(fallbackTimer);
    };
  }, [isReady]);
  
  // 애니메이션 시작
  useEffect(() => {
    // 접근성: prefers-reduced-motion이 설정되어 있으면 애니메이션 건너뛰기
    if (shouldReduceMotion) {
      controls.set('animate');
      return;
    }
    
    // 페이지 로드 완료 후 애니메이션 시작
    if (isReady) {
      // Framer와 동일한 타이밍: 100ms 지연 후 시작
      const timer = setTimeout(() => {
        controls.start('animate');
      }, initialDelay);
      
      return () => clearTimeout(timer);
    }
  }, [controls, initialDelay, shouldReduceMotion, isReady]);
  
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
  
  const containerVariants = variants || customStaggerContainer;
  
  return (
    <motion.div
      variants={containerVariants}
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
 * FramerPageLoadSequence 내부에서 사용하는 개별 요소 래퍼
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
