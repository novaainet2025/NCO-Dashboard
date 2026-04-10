/**
import { Framer } from 'lucide-react';

 * GPU 가속을 위한 유틸리티
 * 
 * Transform 애니메이션의 성능을 최적화하기 위한 헬퍼 함수들
 */

/**
 * 요소에 GPU 가속 적용
 * 
 * will-change 속성을 사용하여 브라우저에 최적화 힌트 제공
 * 애니메이션 종료 후 자동으로 정리하여 메모리 누수 방지
 */
export const applyGPUAcceleration = (
  element: HTMLElement,
  properties: string[] = ['transform', 'opacity']
): () => void => {
  // 이미 will-change가 설정되어 있으면 병합
  const existing = element.style.willChange;
  const merged = existing 
    ? [...new Set([...existing.split(','), ...properties])].join(', ')
    : properties.join(', ');
  
  element.style.willChange = merged;
  
  // 정리 함수 반환
  const cleanup = () => {
    if (element.style.willChange === merged) {
      element.style.willChange = 'auto';
    }
    
    // 이벤트 리스너 제거
    element.removeEventListener('animationend', cleanup);
    element.removeEventListener('transitionend', cleanup);
    element.removeEventListener('animationcancel', cleanup);
    element.removeEventListener('transitioncancel', cleanup);
  };
  
  // 애니메이션/트랜지션 종료 시 자동 정리
  element.addEventListener('animationend', cleanup, { once: true });
  element.addEventListener('transitionend', cleanup, { once: true });
  element.addEventListener('animationcancel', cleanup, { once: true });
  element.addEventListener('transitioncancel', cleanup, { once: true });
  
  return cleanup;
};

/**
 * CSS 커스텀 속성을 안전하게 업데이트
 * 
 * Transform 관련 속성은 translate3d로 최적화
 */
export const updateCSSVariable = (
  element: HTMLElement,
  varName: string,
  value: string | number
): void => {
  element.style.setProperty(`--${varName}`, String(value));
  
  // Transform 최적화: translate3d 사용 (GPU 가속)
  if (varName.includes('translate')) {
    const x = element.style.getPropertyValue('--translate-x') || '0px';
    const y = element.style.getPropertyValue('--translate-y') || '0px';
    const z = element.style.getPropertyValue('--translate-z') || '0px';
    
    // 숫자만 추출 (px, em 등 단위 제거)
    const xNum = parseFloat(x) || 0;
    const yNum = parseFloat(y) || 0;
    const zNum = parseFloat(z) || 0;
    
    element.style.transform = `translate3d(${xNum}px, ${yNum}px, ${zNum}px)`;
    
    // GPU 가속 적용
    applyGPUAcceleration(element, ['transform']);
  }
};

/**
 * 요소가 Transform 애니메이션을 사용하는지 확인
 */
export const hasTransformAnimation = (element: HTMLElement): boolean => {
  const style = window.getComputedStyle(element);
  
  return (
    style.transform !== 'none' ||
    style.opacity !== '1' ||
    element.getAttribute('data-framer-animation')?.includes('transform') === true ||
    element.getAttribute('style')?.includes('transform') === true
  );
};

/**
 * 여러 요소에 일괄 GPU 가속 적용
 */
export const applyGPUAccelerationToElements = (
  elements: HTMLElement[],
  properties: string[] = ['transform', 'opacity']
): Array<() => void> => {
  return elements
    .filter(el => hasTransformAnimation(el))
    .map(el => applyGPUAcceleration(el, properties));
};

/**
 * 페이지 로드 시 모든 Framer 요소에 GPU 가속 적용
 */
export const optimizeFramerElements = (): Array<() => void> => {
  const elements = Array.from(
    document.querySelectorAll('[data-framer-animation], [data-framer-scroll]')
  ) as HTMLElement[];
  
  return applyGPUAccelerationToElements(elements);
};
