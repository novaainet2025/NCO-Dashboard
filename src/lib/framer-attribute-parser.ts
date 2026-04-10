/**
import { Framer } from 'lucide-react';

 * Framer 웹사이트의 data-framer-* 속성을 파싱하는 유틸리티
 * 
 * Framer Editor가 생성한 DOM 요소의 애니메이션 설정을 추출하여
 * 로컬 환경에서 동일하게 재현하기 위한 파서
 */

export interface FramerAttributes {
  'data-framer-name'?: string;
  'data-framer-component-type'?: string;
  'data-framer-scroll'?: ScrollConfig;
  'data-framer-animation'?: AnimationConfig;
  'data-framer-variant'?: string;
  'data-framer-background'?: string;
  'data-framer-name-type'?: string;
}

export interface ScrollConfig {
  start?: string; // "top bottom"
  end?: string; // "bottom top"
  scrub?: boolean;
  markers?: boolean;
  once?: boolean;
}

export interface AnimationConfig {
  initial?: Record<string, any>;
  animate?: Record<string, any>;
  transition?: Record<string, any>;
  variants?: Record<string, any>;
}

/**
 * 요소의 모든 data-framer-* 속성을 파싱
 */
export const parseFramerAttributes = (element: HTMLElement): FramerAttributes => {
  const attrs: Partial<FramerAttributes> = {};
  
  // 모든 data-framer-* 속성 수집
  Array.from(element.attributes).forEach(attr => {
    if (attr.name.startsWith('data-framer-')) {
      const key = attr.name.replace('data-framer-', '');
      
      try {
        // JSON 파싱 시도 (실패하면 문자열로 저장)
        const parsed = JSON.parse(attr.value);
        attrs[`data-framer-${key}` as keyof FramerAttributes] = parsed;
      } catch {
        // 문자열 값 그대로 저장
        attrs[`data-framer-${key}` as keyof FramerAttributes] = attr.value as any;
      }
    }
  });
  
  return attrs as FramerAttributes;
};

/**
 * 스크롤 트리거 설정 파싱
 */
export const parseScrollConfig = (scrollAttr: string | ScrollConfig): ScrollConfig => {
  if (typeof scrollAttr === 'object') {
    return scrollAttr;
  }
  
  try {
    const config = JSON.parse(scrollAttr);
    return {
      start: config.start || 'top bottom',
      end: config.end || 'bottom top',
      scrub: config.scrub ?? true,
      markers: config.markers ?? false,
      once: config.once ?? false,
    };
  } catch {
    // 기본값 반환
    return {
      start: 'top bottom',
      end: 'bottom top',
      scrub: true,
      markers: false,
      once: false,
    };
  }
};

/**
 * 애니메이션 설정 파싱
 */
export const parseAnimationConfig = (
  animationAttr: string | AnimationConfig
): AnimationConfig => {
  if (typeof animationAttr === 'object') {
    return animationAttr;
  }
  
  try {
    return JSON.parse(animationAttr);
  } catch {
    return {};
  }
};

/**
 * DOM 트리에서 모든 Framer 요소 찾기
 */
export const findAllFramerElements = (
  root: HTMLElement | Document = document
): HTMLElement[] => {
  const elements: HTMLElement[] = [];
  const rootElement = root instanceof Document ? root.documentElement : root;
  
  const walker = document.createTreeWalker(
    rootElement,
    NodeFilter.SHOW_ELEMENT,
    {
      acceptNode: (node) => {
        const el = node as HTMLElement;
        // data-framer-* 속성이 하나라도 있으면 포함
        return Array.from(el.attributes).some(attr => 
          attr.name.startsWith('data-framer-')
        ) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      },
    }
  );
  
  let node: Node | null;
  while ((node = walker.nextNode())) {
    elements.push(node as HTMLElement);
  }
  
  return elements;
};

/**
 * 요소의 Framer 설정을 스냅샷으로 저장
 */
export const snapshotFramerElement = (element: HTMLElement) => {
  const attrs = parseFramerAttributes(element);
  const computedStyle = window.getComputedStyle(element);
  
  return {
    tagName: element.tagName,
    id: element.id,
    className: element.className,
    attributes: attrs,
    styles: {
      transform: computedStyle.transform,
      opacity: computedStyle.opacity,
      transformOrigin: computedStyle.transformOrigin,
      willChange: computedStyle.willChange,
    },
    boundingRect: element.getBoundingClientRect(),
  };
};

/**
 * 전체 페이지의 Framer 설정 스냅샷
 */
export const snapshotFramerPage = () => {
  const elements = findAllFramerElements();
  return elements.map(el => snapshotFramerElement(el));
};
