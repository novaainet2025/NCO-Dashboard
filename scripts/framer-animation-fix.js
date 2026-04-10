/**
 * Framer 로컬 프리뷰 스크롤 및 애니메이션 완전 해결 스크립트
 * 
 * 이 스크립트는 다음 문제를 해결합니다:
 * 1. Lenis smooth scroll 초기화 실패
 * 2. GSAP ScrollTrigger 애니메이션 미작동
 * 3. Framer Motion 애니메이션 미작동
 * 
 * 사용법: HTML의 </body> 태그 바로 앞에 삽입
 */

(function() {
  'use strict';
  
  // ============================================
  // 1. LENIS SMOOTH SCROLL 초기화
  // ============================================
  
  let lenisRetryCount = 0;
  const MAX_RETRIES = 10;

  function initLenis() {
    // Lenis 라이브러리가 로드되었는지 확인
    if (typeof window.Lenis === 'undefined') {
      lenisRetryCount++;
      if (lenisRetryCount >= MAX_RETRIES) {
        console.warn('[Framer Fix] Lenis library not found after ' + MAX_RETRIES + ' retries, giving up');
        return;
      }
      console.warn('[Framer Fix] Lenis library not found, retrying... (' + lenisRetryCount + '/' + MAX_RETRIES + ')');
      setTimeout(initLenis, 100);
      return;
    }
    
    // 기존 인스턴스가 있으면 제거
    if (window.lenis) {
      try {
        window.lenis.destroy();
      } catch (e) {
        console.warn('[Framer Fix] Error destroying existing Lenis:', e);
      }
    }
    
    // Lenis 초기화 (autoRaf: false로 수동 제어)
    try {
      window.lenis = new window.Lenis({
        duration: 1.2,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        direction: 'vertical',
        gestureDirection: 'vertical',
        smooth: true,
        smoothTouch: false,
        touchMultiplier: 2,
        autoRaf: false, // 수동 RAF 제어
      });
      
      // 수동 RAF 루프 설정
      let rafId;
      function raf(time) {
        if (window.lenis) {
          window.lenis.raf(time);
          rafId = requestAnimationFrame(raf);
        }
      }
      rafId = requestAnimationFrame(raf);
      
      // 페이지 숨김 시 RAF 중지 (성능 최적화)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          cancelAnimationFrame(rafId);
        } else if (window.lenis) {
          rafId = requestAnimationFrame(raf);
        }
      });
      
      // 스크롤 이벤트 연결
      window.lenis.on('scroll', ({ scroll, limit, velocity, direction, progress }) => {
        // ScrollTrigger와 동기화
        if (window.ScrollTrigger) {
          window.ScrollTrigger.update();
        }
      });
      
      console.log('[Framer Fix] Lenis initialized successfully');
    } catch (e) {
      console.error('[Framer Fix] Lenis initialization failed:', e);
    }
  }
  
  // ============================================
  // 2. GSAP ScrollTrigger 초기화
  // ============================================
  
  let gsapRetryCount = 0;

  function initGSAPScrollTrigger() {
    // GSAP이 로드되었는지 확인
    if (typeof window.gsap === 'undefined') {
      gsapRetryCount++;
      if (gsapRetryCount >= MAX_RETRIES) {
        console.warn('[Framer Fix] GSAP not found after ' + MAX_RETRIES + ' retries, giving up');
        return;
      }
      console.warn('[Framer Fix] GSAP not found, retrying... (' + gsapRetryCount + '/' + MAX_RETRIES + ')');
      setTimeout(initGSAPScrollTrigger, 100);
      return;
    }
    
    // ScrollTrigger 플러그인 등록 확인
    if (typeof window.ScrollTrigger === 'undefined') {
      console.warn('[Framer Fix] ScrollTrigger plugin not found');
      
      // CDN에서 동적 로드 시도 (필요한 경우)
      if (!window.gsap.plugins || !window.gsap.plugins.ScrollTrigger) {
        console.warn('[Framer Fix] Attempting to load ScrollTrigger from CDN...');
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js';
        script.onload = () => {
          if (window.gsap && window.ScrollTrigger) {
            window.gsap.registerPlugin(window.ScrollTrigger);
            refreshScrollTrigger();
          }
        };
        script.onerror = () => {
          console.error('[Framer Fix] Failed to load ScrollTrigger from CDN');
        };
        document.head.appendChild(script);
        return;
      }
    }
    
    // ScrollTrigger 플러그인 등록
    if (window.gsap && window.gsap.registerPlugin && window.ScrollTrigger) {
      try {
        window.gsap.registerPlugin(window.ScrollTrigger);
        console.log('[Framer Fix] ScrollTrigger plugin registered');
      } catch (e) {
        // 이미 등록된 경우 무시
        if (!e.message || !e.message.includes('already registered')) {
          console.warn('[Framer Fix] ScrollTrigger registration warning:', e);
        }
      }
    }
    
    // ScrollTrigger 새로고침
    refreshScrollTrigger();
  }
  
  function refreshScrollTrigger() {
    if (window.ScrollTrigger) {
      try {
        // DOM이 완전히 로드된 후 새로고침
        if (document.readyState === 'complete') {
          setTimeout(() => {
            window.ScrollTrigger.refresh();
            console.log('[Framer Fix] ScrollTrigger refreshed');
          }, 100);
        } else {
          window.addEventListener('load', () => {
            setTimeout(() => {
              window.ScrollTrigger.refresh();
              console.log('[Framer Fix] ScrollTrigger refreshed after load');
            }, 100);
          });
        }
      } catch (e) {
        console.error('[Framer Fix] ScrollTrigger refresh failed:', e);
      }
    }
  }
  
  // Lenis와 ScrollTrigger 동기화
  function syncLenisWithScrollTrigger() {
    if (window.lenis && window.ScrollTrigger) {
      try {
        // Lenis 스크롤 이벤트에서 ScrollTrigger 업데이트
        window.lenis.on('scroll', () => {
          if (window.ScrollTrigger) {
            window.ScrollTrigger.update();
          }
        });
        
        // ScrollTrigger 스크롤 이벤트를 Lenis에 전달
        window.ScrollTrigger.scrollerProxy(window, {
          scrollTop(value) {
            if (arguments.length && window.lenis) {
              window.lenis.scrollTo(value, { immediate: true });
            }
            return window.lenis ? window.lenis.scroll : 0;
          },
          getBoundingClientRect() {
            return {
              top: 0,
              left: 0,
              width: window.innerWidth,
              height: window.innerHeight,
            };
          },
          pinType: window.transform ? 'transform' : 'fixed',
        });
        
        console.log('[Framer Fix] Lenis and ScrollTrigger synchronized');
      } catch (e) {
        console.error('[Framer Fix] Synchronization failed:', e);
      }
    }
  }
  
  // ============================================
  // 3. FRAMER MOTION 애니메이션 초기화
  // ============================================
  
  function initFramerMotion() {
    // Framer Motion은 React 컴포넌트 내부에서 작동하므로,
    // React hydration이 완료된 후에만 작동합니다.
    
    function waitForHydration() {
      // data-framer-root 속성이 있는 요소 확인
      const rootElement = document.querySelector('[data-framer-root]');
      if (!rootElement) {
        setTimeout(waitForHydration, 100);
        return;
      }
      
      // React hydration 완료 대기
      const checkHydration = () => {
        // Framer의 hydration 마커 확인
        const hydrateMarker = document.querySelector('[data-framer-hydrate-v2]');
        
        if (hydrateMarker && hydrateMarker.hasAttribute('data-framer-hydrated')) {
          console.log('[Framer Fix] Framer Motion hydration detected');
          triggerFramerMotionAnimations();
        } else {
          // MutationObserver로 hydration 감지
          const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
              if (mutation.type === 'attributes' && 
                  mutation.attributeName === 'data-framer-hydrated') {
                console.log('[Framer Fix] Framer Motion hydration detected via observer');
                observer.disconnect();
                triggerFramerMotionAnimations();
              }
            });
          });
          
          if (hydrateMarker) {
            observer.observe(hydrateMarker, { attributes: true });
          }
          
          // 타임아웃으로 강제 실행 (5초 후)
          setTimeout(() => {
            observer.disconnect();
            console.log('[Framer Fix] Framer Motion animations triggered (timeout)');
            triggerFramerMotionAnimations();
          }, 5000);
        }
      };
      
      // DOMContentLoaded 후 확인
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', checkHydration);
      } else {
        setTimeout(checkHydration, 500);
      }
    }
    
    waitForHydration();
  }
  
  function triggerFramerMotionAnimations() {
    // data-framer-appear-id 속성을 가진 요소들 찾기
    const appearElements = document.querySelectorAll('[data-framer-appear-id]');
    
    if (appearElements.length === 0) {
      console.log('[Framer Fix] No Framer Motion elements found');
      return;
    }
    
    appearElements.forEach((el) => {
      // IntersectionObserver로 요소가 뷰포트에 들어올 때 애니메이션 트리거
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              // 애니메이션 클래스 추가 또는 스타일 변경
              const style = window.getComputedStyle(entry.target);
              const currentOpacity = parseFloat(style.opacity);
              const currentTransform = style.transform;
              
              // 이미 보이는 경우 스킵
              if (currentOpacity < 1) {
                entry.target.style.transition = 'opacity 0.6s ease-out, transform 0.6s ease-out';
                entry.target.style.opacity = '1';
                
                // transform이 있는 경우 초기화
                if (currentTransform && currentTransform !== 'none') {
                  entry.target.style.transform = 'translateY(0) scale(1)';
                }
              }
              
              observer.unobserve(entry.target);
            }
          });
        },
        { 
          threshold: 0.1,
          rootMargin: '50px' // 뷰포트보다 50px 앞서 트리거
        }
      );
      
      observer.observe(el);
    });
    
    console.log(`[Framer Fix] Monitoring ${appearElements.length} Framer Motion elements`);
  }
  
  // ============================================
  // 4. 통합 초기화 함수
  // ============================================
  
  function initAll() {
    console.log('[Framer Fix] Starting initialization...');
    
    // 초기화 순서 중요:
    // 1. GSAP/ScrollTrigger 먼저 (Lenis가 의존)
    // 2. Lenis 초기화
    // 3. 동기화 설정
    // 4. Framer Motion 감지
    
    // GSAP ScrollTrigger 초기화
    initGSAPScrollTrigger();
    
    // Lenis 초기화
    initLenis();
    
    // 동기화 (약간의 지연 후)
    setTimeout(() => {
      syncLenisWithScrollTrigger();
    }, 200);
    
    // Framer Motion 초기화
    initFramerMotion();
    
    // 리사이즈 이벤트 핸들러 (디바운싱)
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.ScrollTrigger) {
          window.ScrollTrigger.refresh();
        }
        if (window.lenis) {
          window.lenis.resize();
        }
        console.log('[Framer Fix] Resize handled');
      }, 250);
    });
  }
  
  // DOM 로드 상태에 따라 초기화
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    // 이미 로드된 경우 약간의 지연 후 초기화 (스크립트 로딩 대기)
    setTimeout(initAll, 100);
  }
  
  // 전역으로 노출 (디버깅용)
  window.framerFix = {
    initLenis,
    initGSAPScrollTrigger,
    refreshScrollTrigger,
    syncLenisWithScrollTrigger,
    initFramerMotion,
    initAll,
  };
  
})();
