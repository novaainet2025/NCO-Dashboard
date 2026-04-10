/**
 * Framer Scroll Parallax Runtime - 스크롤 기반 패럴랙스 효과
 *
 * Framer 사이트의 스크롤 기반 opacity/transform 효과를 재현합니다.
 * - 히어로 섹션 텍스트가 스크롤 시 축소/페이드아웃
 * - 요소들이 스크롤 위치에 따라 서서히 나타나거나 사라짐
 */

(function() {
  'use strict';

  // ============================================
  // 설정
  // ============================================

  const CONFIG = {
    // 히어로 섹션 패럴랙스 설정
    heroParallax: {
      startOffset: 0,        // 효과 시작 스크롤 위치
      endOffset: 600,        // 효과 완료 스크롤 위치
      minOpacity: 0.01,      // 최소 투명도
      minScale: 0.75,        // 최소 스케일
      translateYFactor: 0.4, // 스크롤 대비 translateY 비율
    },
    debug: false, // 프로덕션에서는 비활성화
    rafThrottle: true,
  };

  let currentScrollY = window.scrollY;
  let ticking = false;
  let heroElements = [];

  // ============================================
  // 히어로 섹션 요소 탐지 (Framer 구조에 최적화)
  // ============================================

  function findHeroElements() {
    const candidates = [];

    // Framer 메인 콘텐츠 영역 찾기
    const mainContent = document.getElementById('main') || document.querySelector('[data-framer-root]');
    if (!mainContent) {
      if (CONFIG.debug) console.log('[Scroll Parallax] No main content found');
      return [];
    }

    // 방법 1: [data-framer-component-type="Text"] 요소 중 상단에 있는 것
    const textElements = mainContent.querySelectorAll('[data-framer-component-type="Text"]');
    if (CONFIG.debug) console.log('[Scroll Parallax] Found text elements:', textElements.length);

    textElements.forEach((el, i) => {
      const rect = el.getBoundingClientRect();
      // 화면 상단 600px 이내 + 충분한 크기의 텍스트
      if (rect.top < 600 && rect.top >= 0 && rect.height > 30) {
        const style = getComputedStyle(el);
        const fontSize = parseFloat(style.fontSize) || 16;

        // 큰 텍스트만 선택 (32px 이상)
        if (fontSize >= 32 || el.querySelector('h1, h2')) {
          candidates.push({
            element: el,
            type: 'hero-text',
            initialTop: rect.top + window.scrollY,
            initialOpacity: parseFloat(style.opacity) || 1,
            fontSize: fontSize
          });
          if (CONFIG.debug) console.log(`[Scroll Parallax] Hero text ${i}:`, fontSize + 'px', rect.top.toFixed(0) + 'px from top');
        }
      }
    });

    // 방법 2: 첫 번째 주요 섹션의 직계 자식 중 텍스트 포함 요소
    if (candidates.length === 0) {
      const firstSection = mainContent.querySelector('[class*="framer-"]:not([class*="nav"])');
      if (firstSection) {
        const directChildren = firstSection.querySelectorAll(':scope > [class*="framer-"]');
        directChildren.forEach((el, i) => {
          const rect = el.getBoundingClientRect();
          if (rect.top < 500 && rect.height > 40) {
            const hasText = el.textContent && el.textContent.trim().length > 10;
            if (hasText) {
              candidates.push({
                element: el,
                type: 'section-child',
                initialTop: rect.top + window.scrollY,
                initialOpacity: parseFloat(getComputedStyle(el).opacity) || 1,
              });
              if (CONFIG.debug) console.log(`[Scroll Parallax] Section child ${i}:`, rect.top.toFixed(0) + 'px');
            }
          }
        });
      }
    }

    // 방법 3: h1, h2 직접 찾기
    if (candidates.length === 0) {
      const headings = mainContent.querySelectorAll('h1, h2');
      headings.forEach((el, i) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < 600 && rect.top >= 0) {
          candidates.push({
            element: el,
            type: 'heading',
            initialTop: rect.top + window.scrollY,
            initialOpacity: parseFloat(getComputedStyle(el).opacity) || 1,
          });
          if (CONFIG.debug) console.log(`[Scroll Parallax] Heading ${i}:`, el.tagName, rect.top.toFixed(0) + 'px');
        }
      });
    }

    if (CONFIG.debug) console.log('[Scroll Parallax] Total candidates:', candidates.length);
    return candidates;
  }

  // ============================================
  // 스크롤 기반 패럴랙스 적용
  // ============================================

  function applyHeroParallax() {
    const { startOffset, endOffset, minOpacity, minScale, translateYFactor } = CONFIG.heroParallax;

    heroElements.forEach((item, index) => {
      const { element, initialOpacity, type } = item;

      // 스크롤 진행도 계산 (0 ~ 1)
      const scrollProgress = Math.min(1, Math.max(0, (currentScrollY - startOffset) / (endOffset - startOffset)));

      // opacity 계산: initialOpacity -> minOpacity
      const opacityRange = initialOpacity - minOpacity;
      const newOpacity = Math.max(minOpacity, initialOpacity - (scrollProgress * opacityRange));

      // transform 계산 (hero-text 타입에만 적용)
      let transform = '';
      if (type === 'hero-text' || type === 'heading') {
        const newScale = 1 - scrollProgress * (1 - minScale);
        const translateY = currentScrollY * translateYFactor * (index === 0 ? 1 : 0.7);
        transform = `scale(${newScale.toFixed(4)}) translateY(${translateY.toFixed(1)}px)`;
      }

      // 스타일 적용 (CSS 오버라이드 방지를 위해 setProperty + important 사용)
      element.style.setProperty('opacity', newOpacity.toFixed(4), 'important');
      if (transform) {
        element.style.setProperty('transform', transform, 'important');
        element.style.setProperty('transform-origin', 'center top', 'important');
      }
    });
  }

  // ============================================
  // 스크롤 이벤트 핸들러
  // ============================================

  function onScroll() {
    currentScrollY = window.scrollY;

    if (CONFIG.rafThrottle) {
      if (!ticking) {
        requestAnimationFrame(() => {
          applyHeroParallax();
          ticking = false;
        });
        ticking = true;
      }
    } else {
      applyHeroParallax();
    }
  }

  // ============================================
  // 초기화
  // ============================================

  function initialize() {
    if (CONFIG.debug) console.log('[Scroll Parallax] Initializing...');

    // 히어로 요소 찾기
    heroElements = findHeroElements();

    if (heroElements.length === 0) {
      if (CONFIG.debug) console.log('[Scroll Parallax] No hero elements found, retrying in 500ms...');
      // 500ms 후 재시도 (React 렌더링 대기)
      setTimeout(() => {
        heroElements = findHeroElements();
        if (heroElements.length > 0) {
          setupScrollHandler();
        }
      }, 500);
      return;
    }

    setupScrollHandler();
  }

  function setupScrollHandler() {
    // 스크롤 이벤트 리스너
    window.addEventListener('scroll', onScroll, { passive: true });

    // 초기 상태 적용
    onScroll();

    // 전역 노출 (디버깅용)
    window.framerScrollParallax = {
      heroElements,
      config: CONFIG,
      refresh: () => {
        heroElements = findHeroElements();
        onScroll();
      },
      destroy: () => {
        window.removeEventListener('scroll', onScroll);
        heroElements.forEach(item => {
          item.element.style.opacity = '';
          item.element.style.transform = '';
        });
      }
    };

    if (CONFIG.debug) {
      console.log('[Scroll Parallax] Initialized with', heroElements.length, 'elements');
    }
  }

  // ============================================
  // 실행
  // ============================================

  function run() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        // DOMContentLoaded 후 약간 대기 (Framer 런타임 초기화 대기)
        setTimeout(initialize, 200);
      });
    } else {
      // 이미 로드됨 - 약간 대기
      setTimeout(initialize, 200);
    }
  }

  run();

  if (CONFIG.debug) console.log('[Scroll Parallax] Script loaded');
})();
