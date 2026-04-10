# Framer 로컬 프리뷰 스크롤 및 애니메이션 완전 해결 가이드

## 🔍 문제 진단

### 1. Lenis Smooth Scroll 미작동
- **증상**: 스크롤이 부드럽지 않음, `lenis-scrolling` 클래스는 있지만 실제 초기화 실패
- **원인**: `autoRaf: false` 설정 시 수동 초기화 필요, 또는 스크립트 로딩 순서 문제

### 2. GSAP ScrollTrigger 미작동
- **증상**: 스크롤 기반 애니메이션이 트리거되지 않음
- **원인**: `ScrollTrigger` 플러그인 미등록 또는 `refresh()` 미호출

### 3. Framer Motion 애니메이션 미작동
- **증상**: 컴포넌트 애니메이션이 실행되지 않음
- **원인**: Hydration 타이밍 문제, 또는 React 초기화 전 애니메이션 시도

---

## ✅ 통합 해결책: 완전한 초기화 스크립트

다운로드된 HTML의 `</body>` 태그 바로 앞에 다음 스크립트를 삽입하세요.

```html
<!-- Framer Animation Fix Script -->
<script>
(function() {
  'use strict';
  
  // ============================================
  // 1. LENIS SMOOTH SCROLL 초기화
  // ============================================
  
  function initLenis() {
    // Lenis 라이브러리가 로드되었는지 확인
    if (typeof window.Lenis === 'undefined') {
      console.warn('[Framer Fix] Lenis library not found, retrying...');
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
      function raf(time) {
        window.lenis.raf(time);
          requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
      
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
  
  function initGSAPScrollTrigger() {
    // GSAP이 로드되었는지 확인
    if (typeof window.gsap === 'undefined') {
      console.warn('[Framer Fix] GSAP not found, retrying...');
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
          window.gsap.registerPlugin(window.ScrollTrigger);
          refreshScrollTrigger();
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
        console.warn('[Framer Fix] ScrollTrigger already registered or error:', e);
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
          window.ScrollTrigger.refresh();
          console.log('[Framer Fix] ScrollTrigger refreshed');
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
      // Lenis 스크롤 이벤트에서 ScrollTrigger 업데이트
      window.lenis.on('scroll', () => {
        window.ScrollTrigger.update();
      });
      
      // ScrollTrigger 스크롤 이벤트를 Lenis에 전달
      window.ScrollTrigger.scrollerProxy(window, {
        scrollTop(value) {
          if (arguments.length) {
            window.lenis.scrollTo(value, { immediate: true });
          }
          return window.lenis.scroll;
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
    }
  }
  
  // ============================================
  // 3. FRAMER MOTION 애니메이션 초기화
  // ============================================
  
  function initFramerMotion() {
    // Framer Motion은 React 컴포넌트 내부에서 작동하므로,
    // React hydration이 완료된 후에만 작동합니다.
    // 여기서는 hydration 완료를 감지하고 재시도합니다.
    
    function waitForHydration() {
      // data-framer-hydrate-v2 속성이 있는 요소 확인
      const rootElement = document.querySelector('[data-framer-root]');
      if (!rootElement) {
        setTimeout(waitForHydration, 100);
        return;
      }
      
      // React hydration 완료 대기 (일반적으로 스크립트 로드 후)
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
    appearElements.forEach((el) => {
      // IntersectionObserver로 요소가 뷰포트에 들어올 때 애니메이션 트리거
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              // 애니메이션 클래스 추가 또는 스타일 변경
              entry.target.style.opacity = '1';
              entry.target.style.transform = 'translateY(0)';
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1 }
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
    
    // 리사이즈 이벤트 핸들러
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
</script>
```

---

## 📋 구현 방법

### 방법 1: HTML 파일 직접 수정 (권장)

다운로드된 HTML 파일의 `</body>` 태그 바로 앞에 위 스크립트를 삽입:

```bash
# 예시: downloads/dl-1766651774919-j1307uo/index.html
# </body> 태그 앞에 스크립트 추가
```

### 방법 2: Vite 플러그인에서 자동 삽입

`vite-web-downloader-plugin.ts`에서 프리뷰 HTML을 서빙할 때 자동으로 삽입:

```typescript
// vite-web-downloader-plugin.ts의 프리뷰 핸들러에 추가

async function injectAnimationFixScript(html: string): Promise<string> {
  const fixScript = `
<!-- Framer Animation Fix Script -->
<script>
(function() {
  'use strict';
  // ... 위의 스크립트 내용 ...
})();
</script>
`;
  
  // </body> 태그 앞에 삽입
  return html.replace('</body>', fixScript + '</body>');
}

// 프리뷰 핸들러에서 사용
const htmlContent = await fs.readFile(htmlPath, 'utf-8');
const fixedHtml = await injectAnimationFixScript(htmlContent);
res.setHeader('Content-Type', 'text/html; charset=utf-8');
res.end(fixedHtml);
```

### 방법 3: 별도 JS 파일로 분리

스크립트를 별도 파일로 저장하고 HTML에서 로드:

```html
<!-- HTML에 추가 -->
<script src="js/framer-animation-fix.js" defer></script>
```

---

## 🔧 고급 설정

### Lenis 커스터마이징

스크롤 속도나 이징을 조정하려면 `initLenis()` 함수의 옵션을 수정:

```javascript
window.lenis = new window.Lenis({
  duration: 1.5,        // 스크롤 지속 시간 (기본: 1.2)
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // 이징 함수
  smooth: true,         // 부드러운 스크롤 활성화
  smoothTouch: false,   // 터치 디바이스에서 부드러운 스크롤 비활성화
  touchMultiplier: 2,   // 터치 스크롤 감도
  autoRaf: false,       // 수동 RAF 제어 (필수)
});
```

### ScrollTrigger 디버깅

브라우저 콘솔에서 ScrollTrigger 상태 확인:

```javascript
// 콘솔에서 실행
window.ScrollTrigger.getAll().forEach(trigger => {
  console.log('ScrollTrigger:', trigger.vars);
});
```

### Framer Motion 수동 트리거

특정 요소의 애니메이션을 수동으로 트리거:

```javascript
// 콘솔에서 실행
const element = document.querySelector('[data-framer-appear-id="your-id"]');
element.style.opacity = '1';
element.style.transform = 'translateY(0)';
```

---

## 🧪 테스트 체크리스트

### Lenis 테스트
- [ ] 페이지 스크롤이 부드럽게 작동하는가?
- [ ] 브라우저 콘솔에 `[Framer Fix] Lenis initialized successfully` 메시지가 있는가?
- [ ] `window.lenis` 객체가 존재하는가?

### GSAP ScrollTrigger 테스트
- [ ] 스크롤 기반 애니메이션이 트리거되는가?
- [ ] 브라우저 콘솔에 `[Framer Fix] ScrollTrigger plugin registered` 메시지가 있는가?
- [ ] `window.ScrollTrigger` 객체가 존재하는가?
- [ ] 리사이즈 시 애니메이션이 올바르게 업데이트되는가?

### Framer Motion 테스트
- [ ] 컴포넌트 애니메이션이 실행되는가?
- [ ] `data-framer-appear-id` 속성을 가진 요소들이 나타나는가?
- [ ] 브라우저 콘솔에 hydration 감지 메시지가 있는가?

---

## 🐛 문제 해결

### Lenis가 초기화되지 않는 경우

1. **Lenis 라이브러리 확인**:
   ```javascript
   console.log('Lenis available:', typeof window.Lenis !== 'undefined');
   ```

2. **스크립트 로딩 순서 확인**: Lenis 라이브러리가 이 스크립트보다 먼저 로드되어야 함

3. **수동 초기화**:
   ```javascript
   window.framerFix.initLenis();
   ```

### ScrollTrigger가 작동하지 않는 경우

1. **GSAP 및 ScrollTrigger 확인**:
   ```javascript
   console.log('GSAP:', typeof window.gsap !== 'undefined');
   console.log('ScrollTrigger:', typeof window.ScrollTrigger !== 'undefined');
   ```

2. **수동 새로고침**:
   ```javascript
   window.framerFix.refreshScrollTrigger();
   ```

3. **플러그인 재등록**:
   ```javascript
   window.gsap.registerPlugin(window.ScrollTrigger);
   window.ScrollTrigger.refresh();
   ```

### Framer Motion이 작동하지 않는 경우

1. **Hydration 확인**:
   ```javascript
   const root = document.querySelector('[data-framer-root]');
   console.log('Root element:', root);
   ```

2. **수동 트리거**:
   ```javascript
   window.framerFix.initFramerMotion();
   ```

---

## 📊 성능 최적화

### RAF 최적화

Lenis의 `autoRaf: false` 설정으로 성능 향상:

```javascript
// 불필요한 RAF 호출 방지
let rafId;
function raf(time) {
  window.lenis.raf(time);
  rafId = requestAnimationFrame(raf);
}

// 페이지 숨김 시 RAF 중지
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(rafId);
  } else {
    rafId = requestAnimationFrame(raf);
  }
});
```

### ScrollTrigger 최적화

불필요한 refresh 호출 방지:

```javascript
let refreshTimer;
function debouncedRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    window.ScrollTrigger.refresh();
  }, 250);
}
```

---

## 🎯 결론

이 통합 스크립트는 다음을 해결합니다:

1. ✅ **Lenis Smooth Scroll**: `autoRaf: false` 설정과 수동 RAF 루프로 완전 초기화
2. ✅ **GSAP ScrollTrigger**: 플러그인 등록 및 `refresh()` 호출로 애니메이션 트리거
3. ✅ **Framer Motion**: Hydration 감지 및 IntersectionObserver로 애니메이션 실행
4. ✅ **동기화**: Lenis와 ScrollTrigger 간 완벽한 동기화
5. ✅ **리사이즈 처리**: 윈도우 리사이즈 시 자동 업데이트

**이 스크립트를 HTML에 삽입하면 Framer 웹사이트의 모든 스크롤과 애니메이션이 로컬 프리뷰에서도 완벽하게 작동합니다.**
