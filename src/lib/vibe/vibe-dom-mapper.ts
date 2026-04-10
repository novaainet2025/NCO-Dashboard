/**
 * Vibe DOM Mapper
 * 
 * 정교한 DOM 분석 및 코드 매핑 기능을 제공합니다.
 * Onlook의 LayerNode 아키텍처를 벤치마킹하여 구현되었습니다.
 */

import type { VibeElementInfo } from '@/stores/vibe-store';

export interface VibeLayerNode {
  id: string;             // DOM ID 또는 생성된 고유 ID
  selector: string;
  tagName: string;
  componentName: string | null;
  textContent: string;
  isVisible: boolean;
  rect: { x: number; y: number; width: number; height: number };
  children: string[];     // 자식 노드 ID 목록
  parent: string | null;  // 부모 노드 ID
  sourceLocation?: {
    file: string;
    line: number;
    column: number;
  };
}

/**
 * DOM 요소를 VibeLayerNode로 변환합니다.
 * (이 코드는 브라우저/iframe 내부에서 실행될 것을 상정하여 순수 JS 로직으로 작성됩니다)
 */
export const VIBE_DOM_MAPPER_LOGIC = `
  const VibeDOMMapper = {
    // 필터링할 태그 목록 (Onlook 벤치마킹)
    IGNORE_TAGS: ['next-route-announcer', 'nextjs-portal', 'script', 'style', 'noscript'],
    
    // 유효한 요소인지 확인
    isValidElement(el) {
      if (!el || el.nodeType !== 1) return false;
      const tagName = el.tagName.toLowerCase();
      if (this.IGNORE_TAGS.includes(tagName)) return false;
      if (el.id?.startsWith('__vibe')) return false;
      if (el.parentElement?.tagName.toLowerCase() === 'svg' && tagName !== 'svg') return false;
      return true;
    },

    // 고유 ID 추출 또는 할당
    getOrAssignId(el) {
      let id = el.getAttribute('data-vibe-id');
      if (!id) {
        id = 'vnode-' + Math.random().toString(36).slice(2, 9);
        el.setAttribute('data-vibe-id', id);
      }
      return id;
    },

    // 소스 위치 추출
    getSourceLocation(el) {
      const vibeSource = el.getAttribute('data-vibe-source');
      if (!vibeSource) return null;
      
      const parts = vibeSource.split(':');
      if (parts.length < 3) return null;
      
      return {
        file: parts.slice(0, -2).join(':'),
        line: parseInt(parts[parts.length - 2], 10),
        column: parseInt(parts[parts.length - 1], 10)
      };
    },

    // 컴포넌트 이름 추출
    getComponentName(el) {
      // 1. data 속성 확인
      const attr = el.getAttribute('data-vibe-component');
      if (attr) return attr;
      
      // 2. React Fiber 확인
      try {
        const key = Object.keys(el).find(k => k.startsWith('__reactFiber$'));
        let fiber = el[key];
        while (fiber) {
          if (typeof fiber.type === 'function' && fiber.type.name) {
            return fiber.type.name;
          }
          fiber = fiber.return;
        }
      } catch (e) {}
      
      return null;
    },

    // 단일 노드 프로세싱
    processNode(el) {
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      
      return {
        id: this.getOrAssignId(el),
        tagName: el.tagName.toLowerCase(),
        componentName: this.getComponentName(el),
        textContent: el.children.length === 0 ? el.textContent.trim().slice(0, 100) : '',
        isVisible: style.visibility !== 'hidden' && style.display !== 'none' && rect.width > 0,
        rect: {
          x: rect.x + window.scrollX,
          y: rect.y + window.scrollY,
          width: rect.width,
          height: rect.height
        },
        sourceLocation: this.getSourceLocation(el),
        children: []
      };
    },

    // 전체 레이어 트리 빌드
    buildLayerTree(root = document.body) {
      const layerMap = new Map();
      const treeWalker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_ELEMENT,
        {
          acceptNode: (node) => {
            return this.isValidElement(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          }
        }
      );

      // 루트 처리
      const rootNode = this.processNode(root);
      layerMap.set(rootNode.id, rootNode);

      let currentNode = treeWalker.nextNode();
      while (currentNode) {
        const node = this.processNode(currentNode);
        const parentId = this.getOrAssignId(currentNode.parentElement);
        
        node.parent = parentId;
        const parentNode = layerMap.get(parentId);
        if (parentNode) {
          parentNode.children.push(node.id);
        }
        
        layerMap.set(node.id, node);
        currentNode = treeWalker.nextNode();
      }

      return Array.from(layerMap.values());
    }
  };
`;
