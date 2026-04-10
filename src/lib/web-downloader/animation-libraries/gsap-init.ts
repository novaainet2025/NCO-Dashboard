import { systemLogger } from '../../logger';
/**
 * NCO GSAP Initialization
 * GSAP 플러그인 등록 및 초기화
 */

/**
 * GSAP 플러그인 이름 목록
 */
export const GSAP_PLUGIN_NAMES = [
  'ScrollTrigger',
  'ScrollToPlugin',
  'Flip',
  'Observer',
  'Draggable',
  'MotionPathPlugin',
  'TextPlugin',
  'CustomEase',
  'EasePack',
] as const;

/**
 * GSAP Initialization 스크립트 생성
 */
export function generateGSAPInit(): string {
  return `<script id="nco-gsap-init">
(function() {
  'use strict';

  function initGSAP() {
    if (typeof gsap === 'undefined') {
      setTimeout(initGSAP, 100);
      return;
    }

    // 모든 플러그인 등록
    var plugins = [
      'ScrollTrigger', 'ScrollToPlugin', 'Flip', 'Observer',
      'Draggable', 'MotionPathPlugin', 'TextPlugin', 'CustomEase', 'EasePack'
    ];

    plugins.forEach(function(name) {
      if (window[name]) {
        gsap.registerPlugin(window[name]);
      }
    });

    // 기본 설정
    gsap.config({
      nullTargetWarn: false,
      trialWarn: false
    });

    // ScrollTrigger 기본 설정
    if (window.ScrollTrigger) {
      ScrollTrigger.config({
        ignoreMobileResize: true
      });

      // Smooth scroll 비활성화 사이트에서도 동작하도록
      ScrollTrigger.normalizeScroll(true);
    }

    // CustomEase 등록
    if (window.CustomEase) {
      CustomEase.create('nco-smooth', '0.25, 0.1, 0.25, 1');
      CustomEase.create('nco-spring', '0.175, 0.885, 0.32, 1.275');
      CustomEase.create('nco-bounce', '0.68, -0.55, 0.265, 1.55');
    }

    systemLogger.info('[NCO] GSAP initialized with', plugins.filter(function(p) { return window[p]; }).length, 'plugins');
  }

  // 초기화 시작
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGSAP);
  } else {
    initGSAP();
  }
})();
</script>`;
}

/**
 * GSAP 플러그인 감지 스크립트 생성
 */
export function generateGSAPDetection(): string {
  return `<script id="nco-gsap-detection">
(function() {
  'use strict';

  window.NCOGSAPStatus = {
    plugins: {},
    ready: false,

    check: function() {
      if (typeof gsap === 'undefined') return false;

      var plugins = [
        'ScrollTrigger', 'ScrollToPlugin', 'Flip', 'Observer',
        'Draggable', 'MotionPathPlugin', 'TextPlugin', 'CustomEase', 'EasePack'
      ];

      plugins.forEach(function(name) {
        this.plugins[name] = !!window[name];
      }.bind(this));

      this.ready = true;
      return true;
    },

    getStatus: function() {
      return {
        gsapVersion: typeof gsap !== 'undefined' ? gsap.version : null,
        plugins: this.plugins,
        ready: this.ready
      };
    }
  };
})();
</script>`;
}
