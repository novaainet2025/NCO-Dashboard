/**
 * Framer Appear 애니메이션 실행 스크립트 (인라인 버전)
 * 
 * 다운로드된 HTML에 직접 삽입되어 실행됩니다.
 * 
 * 실행 순서:
 * 1. DOMContentLoaded 대기
 * 2. __framer__appearAnimationsContent 스크립트 파싱
 * 3. IntersectionObserver로 appear 트리거
 * 4. WAAPI로 GPU 가속 애니메이션 실행
 * 
 * 폴백 전략:
 * - JS 실행 실패 시 CSS 애니메이션으로 자동 전환
 * - prefers-reduced-motion 지원
 */

(function() {
  'use strict';

  // ============================================
  // 1. 유틸리티 함수
  // ============================================

  function waitForElement(id, maxRetries = 50) {
    return new Promise((resolve, reject) => {
      let retries = 0;
      const check = () => {
        const element = document.getElementById(id);
        if (element) {
          resolve(element);
        } else if (retries < maxRetries) {
          retries++;
          setTimeout(check, 100);
        } else {
          reject(new Error(`Element ${id} not found after ${maxRetries} retries`));
        }
      };
      check();
    });
  }

  function parseEasing(ease) {
    if (Array.isArray(ease) && ease.length === 4) {
      return `cubic-bezier(${ease.join(', ')})`;
    }
    const easingMap = {
      linear: 'linear',
      easeIn: 'ease-in',
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
      ease: 'ease',
    };
    return easingMap[ease] || 'ease-out';
  }

  function buildTransform(x, y, scale) {
    const parts = [];
    if (x !== 0) parts.push(`translateX(${x}px)`);
    if (y !== 0) parts.push(`translateY(${y}px)`);
    if (scale !== 1) parts.push(`scale(${scale})`);
    return parts.length > 0 ? parts.join(' ') : 'none';
  }

  // ============================================
  // 2. 애니메이션 데이터 로드
  // ============================================

  let animationData = null;
  let breakpoints = [];

  async function loadAnimationData() {
    try {
      const contentScript = await waitForElement('__framer__appearAnimationsContent');
      if (!contentScript || !contentScript.textContent) {
        console.warn('[FramerExecutor] Animation content script not found');
        return false;
      }

      animationData = JSON.parse(contentScript.textContent.trim());
      console.log('[FramerExecutor] Loaded animation data:', Object.keys(animationData).length, 'components');

      // 브레이크포인트 로드
      try {
        const breakpointsScript = document.getElementById('__framer__breakpoints');
        if (breakpointsScript?.textContent) {
          breakpoints = JSON.parse(breakpointsScript.textContent.trim());
          console.log('[FramerExecutor] Loaded breakpoints:', breakpoints.length);
        }
      } catch (e) {
        console.warn('[FramerExecutor] Failed to parse breakpoints:', e);
      }

      return true;
    } catch (error) {
      console.error('[FramerExecutor] Failed to load animation data:', error);
      return false;
    }
  }

  function getActiveVariantHash() {
    for (const bp of breakpoints) {
      if (window.matchMedia(bp.mediaQuery).matches) {
        return bp.hash;
      }
    }
    return null;
  }

  // ============================================
  // 3. 애니메이션 실행
  // ============================================

  const activeAnimations = new Map();

  function animateElement(element, componentId, variantHash, config) {
    // 이미 애니메이션이 실행 중이면 스킵
    const animationKey = `${componentId}-${variantHash}`;
    if (activeAnimations.has(animationKey)) {
      return;
    }

    const { initial, animate, transition } = config;

    // 초기 상태 적용 (중요: opacity 0.001로 설정)
    Object.entries(initial).forEach(([key, value]) => {
      if (key === 'opacity') {
        // Framer 원본과 동일하게 opacity 0 → 0.001
        element.style.opacity = String(value === 0 || value === '0' ? 0.001 : value);
      } else if (key === 'x' || key === 'y' || key === 'scale') {
        // transform은 애니메이션으로 처리
      } else {
        element.style[key] = String(value);
      }
    });

    // GPU 최적화된 키프레임 생성
    const initX = typeof initial.x === 'number' ? initial.x : 0;
    const initY = typeof initial.y === 'number' ? initial.y : 0;
    const initScale = typeof initial.scale === 'number' ? initial.scale : 1;
    const initOpacity = typeof initial.opacity === 'number' ? initial.opacity : 1;

    const animX = typeof animate.x === 'number' ? animate.x : 0;
    const animY = typeof animate.y === 'number' ? animate.y : 0;
    const animScale = typeof animate.scale === 'number' ? animate.scale : 1;
    const animOpacity = typeof animate.opacity === 'number' ? animate.opacity : 1;

    const keyframes = {
      transform: [
        buildTransform(initX, initY, initScale),
        buildTransform(animX, animY, animScale),
      ],
      opacity: [
        initOpacity === 0 ? 0.001 : initOpacity, // 0 → 0.001
        animOpacity,
      ],
    };

    const options = {
      duration: (transition?.duration ?? 0.6) * 1000,
      delay: (transition?.delay ?? 0) * 1000,
      easing: parseEasing(transition?.ease ?? 'easeOut'),
      fill: 'both',
    };

    // GPU 가속 힌트
    element.style.willChange = 'transform, opacity';

    const animation = element.animate(keyframes, options);
    activeAnimations.set(animationKey, animation);

    // 완료 시 정리
    animation.addEventListener('finish', () => {
      activeAnimations.delete(animationKey);
      element.style.willChange = 'auto';
      element.style.opacity = String(animOpacity);
    });

    animation.addEventListener('cancel', () => {
      activeAnimations.delete(animationKey);
      element.style.willChange = 'auto';
    });
  }

  // ============================================
  // 4. CSS 제거 및 초기 상태 강제 설정
  // ============================================

  function removeInitialStateCSS() {
    // CSS의 !important를 제거하기 위해 스타일시트 제거 또는 덮어쓰기
    const initialStateStyle = document.getElementById('nco-framer-initial-state');
    if (initialStateStyle) {
      // CSS 규칙을 덮어쓰기 위해 더 높은 우선순위 스타일 추가
      const overrideStyle = document.createElement('style');
      overrideStyle.id = 'nco-framer-executor-override';
      overrideStyle.textContent = `
        /* Executor가 제어권을 가짐 - CSS !important 제거 */
        [data-framer-appear-id] {
          opacity: 0.001 !important;
          transition: none !important;
        }
      `;
      document.head.appendChild(overrideStyle);
      console.log('[FramerExecutor] CSS override applied');
    }
  }

  // ============================================
  // 5. IntersectionObserver 초기화
  // ============================================

  let observer = null;

  function initializeObserver() {
    if (observer) {
      observer.disconnect();
    }

    // CSS 제거 (JS가 제어권을 가짐)
    removeInitialStateCSS();

    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;

          const element = entry.target;
          const appearId = element.getAttribute('data-framer-appear-id');
          if (!appearId || !animationData) return;

          const componentAnimations = animationData[appearId];
          if (!componentAnimations) return;

          // 현재 브레이크포인트에 맞는 variant 찾기
          const activeHash = getActiveVariantHash();
          const variantHash = activeHash || Object.keys(componentAnimations)[0];
          const config = componentAnimations[variantHash];

          if (config) {
            animateElement(element, appearId, variantHash, config);
            observer.unobserve(element);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '50px',
      }
    );

    // 모든 appear 요소 찾아서 observe
    const appearElements = document.querySelectorAll('[data-framer-appear-id]');
    appearElements.forEach((el) => {
      // 초기 상태 강제 설정 (inline style로 CSS !important 덮어쓰기)
      const appearId = el.getAttribute('data-framer-appear-id');
      if (appearId && animationData[appearId]) {
        const componentAnimations = animationData[appearId];
        const activeHash = getActiveVariantHash();
        const variantHash = activeHash || Object.keys(componentAnimations)[0];
        const config = componentAnimations[variantHash];

        if (config?.initial) {
          // 초기 opacity를 0.001로 강제 설정 (inline style이 CSS보다 우선순위 높음)
          if (config.initial.opacity === 0 || config.initial.opacity === '0') {
            el.style.setProperty('opacity', '0.001', 'important');
          }
          // 다른 초기 속성도 설정
          if (config.initial.x !== undefined) {
            el.style.setProperty('transform', `translateX(${config.initial.x}px)`, 'important');
          }
          if (config.initial.y !== undefined) {
            const currentTransform = el.style.transform || '';
            el.style.setProperty('transform', `${currentTransform} translateY(${config.initial.y}px)`.trim(), 'important');
          }
          if (config.initial.scale !== undefined) {
            const currentTransform = el.style.transform || '';
            el.style.setProperty('transform', `${currentTransform} scale(${config.initial.scale})`.trim(), 'important');
          }
        }
      }

      observer.observe(el);
    });

    console.log(`[FramerExecutor] Initialized with ${appearElements.length} appear elements`);
  }

  // ============================================
  // 6. 메인 초기화 함수
  // ============================================

  async function initialize() {
    // prefers-reduced-motion 체크
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      console.log('[FramerExecutor] Reduced motion preference detected, skipping animations');
      // 모든 appear 요소를 즉시 보이게 설정
      document.querySelectorAll('[data-framer-appear-id]').forEach((el) => {
        el.style.opacity = '1';
        el.style.transform = 'none';
      });
      return;
    }

    // 애니메이션 데이터 로드
    const loaded = await loadAnimationData();
    if (!loaded || !animationData) {
      console.warn('[FramerExecutor] Failed to load animation data, using CSS fallback');
      return;
    }

    // DOM이 준비되면 Observer 초기화
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initializeObserver);
    } else {
      // 약간의 지연 후 초기화 (다른 스크립트가 실행될 시간 확보)
      setTimeout(initializeObserver, 100);
    }

    // 리사이즈 시 브레이크포인트 재계산
    let resizeTimeout;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        // 활성 애니메이션 취소 후 재초기화
        activeAnimations.forEach((animation) => {
          animation.cancel();
        });
        activeAnimations.clear();
        initializeObserver();
      }, 250);
    });
  }

  // ============================================
  // 6. 실행
  // ============================================

  // 즉시 실행 (스크립트가 body 끝에 삽입되므로 DOM은 이미 준비됨)
  initialize().catch((error) => {
    console.error('[FramerExecutor] Initialization failed:', error);
  });

  // 전역으로 노출 (디버깅용)
  window.framerAppearExecutor = {
    initialize,
    get animationData() { return animationData; },
    get breakpoints() { return breakpoints; },
  };

})();
