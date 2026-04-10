import { systemLogger } from '../../logger';
/**
 * NCO Webflow Interactions 2.0 (IX2) Engine
 * Webflow 인터랙션을 GSAP 기반으로 구현
 */

/**
 * IX2 이벤트 타입
 */
export const IX2_EVENTS = {
  MOUSE_CLICK: 'MOUSE_CLICK',
  MOUSE_HOVER: 'MOUSE_HOVER',
  MOUSE_OVER: 'MOUSE_OVER',
  MOUSE_OUT: 'MOUSE_OUT',
  SCROLL_INTO_VIEW: 'SCROLL_INTO_VIEW',
  SCROLL_OUT_OF_VIEW: 'SCROLL_OUT_OF_VIEW',
  SCROLLING_IN_VIEW: 'SCROLLING_IN_VIEW',
  PAGE_START: 'PAGE_START',
  PAGE_FINISH: 'PAGE_FINISH',
  PAGE_SCROLL_UP: 'PAGE_SCROLL_UP',
  PAGE_SCROLL_DOWN: 'PAGE_SCROLL_DOWN',
  TAB_ACTIVE: 'TAB_ACTIVE',
  TAB_INACTIVE: 'TAB_INACTIVE',
  NAVBAR_OPEN: 'NAVBAR_OPEN',
  NAVBAR_CLOSE: 'NAVBAR_CLOSE',
  SLIDER_ACTIVE: 'SLIDER_ACTIVE',
  DROPDOWN_OPEN: 'DROPDOWN_OPEN',
  DROPDOWN_CLOSE: 'DROPDOWN_CLOSE',
} as const;

/**
 * IX2 액션 타입
 */
export const IX2_ACTIONS = {
  TRANSFORM_MOVE: 'TRANSFORM_MOVE',
  TRANSFORM_SCALE: 'TRANSFORM_SCALE',
  TRANSFORM_ROTATE: 'TRANSFORM_ROTATE',
  TRANSFORM_SKEW: 'TRANSFORM_SKEW',
  STYLE_OPACITY: 'STYLE_OPACITY',
  STYLE_SIZE: 'STYLE_SIZE',
  STYLE_FILTER: 'STYLE_FILTER',
  STYLE_BACKGROUND_COLOR: 'STYLE_BACKGROUND_COLOR',
  STYLE_BORDER: 'STYLE_BORDER',
  STYLE_TEXT_COLOR: 'STYLE_TEXT_COLOR',
  GENERAL_DISPLAY: 'GENERAL_DISPLAY',
  GENERAL_START_ACTION: 'GENERAL_START_ACTION',
  GENERAL_STOP_ACTION: 'GENERAL_STOP_ACTION',
  GENERAL_LOOP: 'GENERAL_LOOP',
} as const;

/**
 * Webflow IX2 Engine 스크립트 생성
 */
export function generateWebflowIX2Engine(): string {
  return `<script id="nco-webflow-ix2-engine">
(function() {
  'use strict';

  // ═══════════════════════════════════════════════════════════════
  // Webflow Interactions 2.0 (IX2) 엔진 폴리필
  // ═══════════════════════════════════════════════════════════════

  var IX2_EVENTS = {
    MOUSE_CLICK: 'MOUSE_CLICK',
    MOUSE_HOVER: 'MOUSE_HOVER',
    MOUSE_OVER: 'MOUSE_OVER',
    MOUSE_OUT: 'MOUSE_OUT',
    SCROLL_INTO_VIEW: 'SCROLL_INTO_VIEW',
    SCROLL_OUT_OF_VIEW: 'SCROLL_OUT_OF_VIEW',
    SCROLLING_IN_VIEW: 'SCROLLING_IN_VIEW',
    PAGE_START: 'PAGE_START',
    PAGE_FINISH: 'PAGE_FINISH',
    PAGE_SCROLL_UP: 'PAGE_SCROLL_UP',
    PAGE_SCROLL_DOWN: 'PAGE_SCROLL_DOWN',
    TAB_ACTIVE: 'TAB_ACTIVE',
    TAB_INACTIVE: 'TAB_INACTIVE',
    NAVBAR_OPEN: 'NAVBAR_OPEN',
    NAVBAR_CLOSE: 'NAVBAR_CLOSE',
    SLIDER_ACTIVE: 'SLIDER_ACTIVE',
    DROPDOWN_OPEN: 'DROPDOWN_OPEN',
    DROPDOWN_CLOSE: 'DROPDOWN_CLOSE'
  };

  var IX2_ACTIONS = {
    TRANSFORM_MOVE: 'TRANSFORM_MOVE',
    TRANSFORM_SCALE: 'TRANSFORM_SCALE',
    TRANSFORM_ROTATE: 'TRANSFORM_ROTATE',
    TRANSFORM_SKEW: 'TRANSFORM_SKEW',
    STYLE_OPACITY: 'STYLE_OPACITY',
    STYLE_SIZE: 'STYLE_SIZE',
    STYLE_FILTER: 'STYLE_FILTER',
    STYLE_BACKGROUND_COLOR: 'STYLE_BACKGROUND_COLOR',
    STYLE_BORDER: 'STYLE_BORDER',
    STYLE_TEXT_COLOR: 'STYLE_TEXT_COLOR',
    GENERAL_DISPLAY: 'GENERAL_DISPLAY',
    GENERAL_START_ACTION: 'GENERAL_START_ACTION',
    GENERAL_STOP_ACTION: 'GENERAL_STOP_ACTION',
    GENERAL_LOOP: 'GENERAL_LOOP'
  };

  // IX2 런타임
  var IX2Runtime = {
    _interactions: [],
    _observers: new Map(),

    init: function() {
      this.scanInteractions();
      this.bindEvents();
      systemLogger.info('[NCO] Webflow IX2 engine initialized');
    },

    scanInteractions: function() {
      var elements = document.querySelectorAll('[data-w-id]');
      elements.forEach(function(el) {
        this._interactions.push({
          element: el,
          id: el.getAttribute('data-w-id')
        });
      }.bind(this));
    },

    bindEvents: function() {
      this.setupScrollTriggers();

      this._interactions.forEach(function(interaction) {
        var el = interaction.element;

        el.addEventListener('mouseenter', function() {
          this.triggerAction(el, 'hover_in');
        }.bind(this));

        el.addEventListener('mouseleave', function() {
          this.triggerAction(el, 'hover_out');
        }.bind(this));

        el.addEventListener('click', function() {
          this.triggerAction(el, 'click');
        }.bind(this));
      }.bind(this));
    },

    setupScrollTriggers: function() {
      if (!window.gsap || !window.ScrollTrigger) return;

      this._interactions.forEach(function(interaction) {
        var el = interaction.element;

        window.ScrollTrigger.create({
          trigger: el,
          start: 'top 80%',
          onEnter: function() {
            this.triggerAction(el, 'scroll_in');
          }.bind(this),
          onLeave: function() {
            this.triggerAction(el, 'scroll_out');
          }.bind(this),
          onEnterBack: function() {
            this.triggerAction(el, 'scroll_in');
          }.bind(this),
          onLeaveBack: function() {
            this.triggerAction(el, 'scroll_out');
          }.bind(this)
        });
      }.bind(this));
    },

    triggerAction: function(element, actionType) {
      if (!window.gsap) return;

      switch(actionType) {
        case 'hover_in':
          window.gsap.to(element, { scale: 1.02, duration: 0.3 });
          break;
        case 'hover_out':
          window.gsap.to(element, { scale: 1, duration: 0.3 });
          break;
        case 'scroll_in':
          window.gsap.fromTo(element,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' }
          );
          break;
        case 'click':
          window.gsap.to(element, { scale: 0.98, duration: 0.1, yoyo: true, repeat: 1 });
          break;
      }
    }
  };

  // Webflow 네임스페이스 확장
  window.Webflow = window.Webflow || {};
  window.Webflow.require = window.Webflow.require || function(name) {
    if (name === 'ix2') return IX2Runtime;
    return null;
  };

  // DOM 준비 시 초기화
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      IX2Runtime.init();
    });
  } else {
    IX2Runtime.init();
  }

  window.IX2Runtime = IX2Runtime;
  window.IX2_EVENTS = IX2_EVENTS;
  window.IX2_ACTIONS = IX2_ACTIONS;
})();
</script>`;
}
