/**
 * PreviewEditor - 완전한 웹사이트 미리보기 편집기
 *
 * 기능:
 * - 요소 선택 및 편집
 * - 코드 뷰/분할 뷰
 * - Undo/Redo
 * - AI 편집
 * - 스킬/컴포넌트 추출
 * - Framer 애니메이션 수정
 * - 깨진 링크 검사
 */

import React, { useState, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import DOMPurify from 'dompurify';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import {
  Download, Loader2, AlertCircle, Save, RefreshCw, Code2, Copy, X
} from 'lucide-react';

const MonacoEditor = lazy(() => import('@/components/editor/MonacoEditor'));
import type { MonacoEditorHandle } from '@/components/editor/MonacoEditor';
import { ComponentExportDialog } from './component-library/ComponentExportDialog';
import { ComponentLibrarySidebar } from './component-library/ComponentLibrarySidebar';
import { ExtractedSkillsSidebar } from './skill-library';
import { PropertyPanel } from './property-panel';
import type { AIModifyResult } from './property-panel/sections';
import type { StoredComponent } from '@/types/component-system';

import type {
  PreviewEditorProps, SelectedElement, ElementModification, HistoryEntry,
  AnimationPreset, BrokenLink, ExtractedSkill, EditMode, EditScope,
  ViewMode, CodeTab, ViewportSize, InteractionMode, ComponentDragState
} from './preview-editor/types';
import { DragOverlay } from './visual-editor/DragOverlay';
import { ANIMATION_PRESETS, VIEWPORT_WIDTHS } from './preview-editor/constants';
import { PreviewToolbar } from './preview-editor/components';
import { useSaveOperations } from './preview-editor/hooks/useSaveOperations';
import { cn } from '@/lib/utils';

import { systemLogger } from '@/lib/logger';
import { PreviewErrorBoundary } from './preview-editor/PreviewErrorBoundary';
import { sanitizeCssValue } from '@/lib/web-downloader/css-validation';
// ============================================================================
// Iframe 주입 스크립트 (요소 선택 기능)
// ============================================================================
const ELEMENT_SELECTOR_SCRIPT = `
(function() {
  if (window.__ncoEditorInjected) return;
  window.__ncoEditorInjected = true;

  let hoveredEl = null;
  let selectedEl = null;
  window.__ncoSelectEnabled = true;  // 선택 모드 토글 (기본: ON)
  window.__ncoEditMode = false;

  // 스타일 주입
  const style = document.createElement('style');
  style.id = 'nco-editor-styles';
  style.textContent = \`
    .nco-hover { outline: 2px dashed #3b82f6 !important; outline-offset: 2px !important; cursor: crosshair !important; }
    .nco-selected { outline: 2px solid #ef4444 !important; outline-offset: 2px !important; background: rgba(239,68,68,0.1) !important; }
    body.nco-select-active * { cursor: crosshair !important; }
  \`;
  document.head.appendChild(style);

  // 고유 선택자 생성
  function getUniqueSelector(el) {
    if (el.id) return '#' + el.id;
    if (el === document.body) return 'body';

    const path = [];
    while (el && el !== document.body) {
      let selector = el.tagName.toLowerCase();
      if (el.id) {
        selector = '#' + el.id;
        path.unshift(selector);
        break;
      }
      if (el.className && typeof el.className === 'string') {
        const classes = el.className.trim().split(/\\s+/).filter(c => c && !c.startsWith('nco-'));
        if (classes.length) selector += '.' + classes.slice(0, 2).join('.');
      }
      // nth-child for uniqueness
      const parent = el.parentElement;
      if (parent) {
        const siblings = Array.from(parent.children).filter(c => c.tagName === el.tagName);
        if (siblings.length > 1) {
          const idx = siblings.indexOf(el) + 1;
          selector += ':nth-of-type(' + idx + ')';
        }
      }
      path.unshift(selector);
      el = el.parentElement;
    }
    return path.join(' > ');
  }

  // 계산된 스타일 추출
  function getComputedStylesObject(el) {
    const computed = window.getComputedStyle(el);
    const important = [
      'color', 'background-color', 'background', 'background-image',
      'font-size', 'font-family', 'font-weight', 'font-style',
      'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
      'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
      'border', 'border-radius', 'border-top-left-radius', 'border-top-right-radius',
      'border-bottom-left-radius', 'border-bottom-right-radius',
      'border-width', 'border-style', 'border-color',
      'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
      'display', 'position', 'top', 'left', 'right', 'bottom', 'z-index',
      'opacity', 'transform', 'transition', 'animation',
      'box-shadow', 'text-align', 'line-height', 'letter-spacing',
      'text-decoration', 'text-transform', 'overflow',
      'flex-direction', 'justify-content', 'align-items', 'gap',
      'cursor', 'filter'
    ];
    const styles = {};
    important.forEach(prop => {
      const val = computed.getPropertyValue(prop);
      if (val && val !== 'none' && val !== 'auto' && val !== 'normal' && val !== '0px' && val !== '0') {
        // kebab-case → camelCase
        const camel = prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        styles[camel] = val;
      }
    });
    return styles;
  }

  function updateSelectClass() {
    if (window.__ncoSelectEnabled) {
      document.body.classList.add('nco-select-active');
    } else {
      document.body.classList.remove('nco-select-active');
      // 선택 해제 시 hover 표시도 제거
      if (hoveredEl) { hoveredEl.classList.remove('nco-hover'); hoveredEl = null; }
    }
  }

  // 마우스 오버
  document.addEventListener('mouseover', (e) => {
    if (!window.__ncoSelectEnabled) return;
    if (e.target === document.body || e.target === document.documentElement) return;
    if (hoveredEl) hoveredEl.classList.remove('nco-hover');
    hoveredEl = e.target;
    if (hoveredEl !== selectedEl) hoveredEl.classList.add('nco-hover');
  });

  document.addEventListener('mouseout', (e) => {
    if (hoveredEl) hoveredEl.classList.remove('nco-hover');
  });

  // 클릭 시 선택 (선택 모드가 켜져 있을 때만)
  document.addEventListener('click', (e) => {
    if (!window.__ncoSelectEnabled) return; // 브라우즈 모드면 무시

    // 선택 모드: 링크/버튼 기본 동작 방지
    e.preventDefault();
    e.stopPropagation();

    if (selectedEl) selectedEl.classList.remove('nco-selected');
    selectedEl = e.target;
    selectedEl.classList.add('nco-selected');

    const rect = selectedEl.getBoundingClientRect();
    const data = {
      type: 'element-selected',
      element: {
        selector: getUniqueSelector(selectedEl),
        tagName: selectedEl.tagName.toLowerCase(),
        className: selectedEl.className || '',
        id: selectedEl.id || '',
        text: selectedEl.textContent?.slice(0, 200) || '',
        innerHTML: selectedEl.innerHTML?.slice(0, 1000) || '',
        outerHTML: selectedEl.outerHTML?.slice(0, 2000) || '',
        styles: getComputedStylesObject(selectedEl),
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        path: getUniqueSelector(selectedEl).split(' > '),
        src: selectedEl.tagName === 'IMG' ? selectedEl.src : undefined,
      }
    };
    window.parent.postMessage(data, '*');
  }, true);

  // 부모로부터 명령 수신
  window.addEventListener('message', (e) => {
    if (!e.data || typeof e.data !== 'object') return;

    const { type, selector, property, value, html, text, attribute } = e.data;

    if (type === 'set-edit-mode') {
      window.__ncoEditMode = e.data.enabled;
    }

    if (type === 'set-select-mode') {
      window.__ncoSelectEnabled = e.data.enabled;
      updateSelectClass();
    }

    if (type === 'set-animation-mode') {
      var styleId = 'nco-disable-animations';
      var existing = document.getElementById(styleId);
      if (e.data.enabled) {
        if (existing) existing.remove();
      } else {
        if (!existing) {
          var s = document.createElement('style');
          s.id = styleId;
          s.textContent = '*, *::before, *::after { animation: none !important; animation-duration: 0s !important; animation-delay: 0s !important; transition: none !important; transition-duration: 0s !important; scroll-behavior: auto !important; }';
          document.head.appendChild(s);
        }
      }
    }

    // ★ 외부 JS 비활성화 (Framer 등의 DOM 재삽입 방지)
    if (type === 'disable-external-scripts') {
      systemLogger.info('[NCO] Disabling external scripts for safe editing');
      // 1. 모든 외부 script 태그 비활성화
      document.querySelectorAll('script[src]').forEach(function(script) {
        script.setAttribute('data-nco-disabled', 'true');
        script.setAttribute('type', 'text/nco-disabled');
      });
      // 2. 인라인 스크립트 중 DOM 조작하는 것들 비활성화
      document.querySelectorAll('script:not([src])').forEach(function(script) {
        var content = script.textContent || '';
        if (content.includes('MutationObserver') || content.includes('observe') ||
            content.includes('appendChild') || content.includes('insertBefore') ||
            content.includes('framer') || content.includes('badge')) {
          script.setAttribute('data-nco-disabled', 'true');
          script.setAttribute('type', 'text/nco-disabled');
        }
      });
      // 3. 기존 MutationObserver 해제 시도 (전역)
      if (window.__ncoOriginalObserve === undefined) {
        window.__ncoOriginalObserve = MutationObserver.prototype.observe;
        MutationObserver.prototype.observe = function() {
          systemLogger.info('[NCO] Blocked MutationObserver.observe()');
        };
      }
      window.parent.postMessage({ type: 'scripts-disabled', success: true }, '*');
    }

    // ★ 외부 JS 재활성화
    if (type === 'enable-external-scripts') {
      document.querySelectorAll('script[data-nco-disabled]').forEach(function(script) {
        script.removeAttribute('data-nco-disabled');
        script.removeAttribute('type');
      });
      if (window.__ncoOriginalObserve) {
        MutationObserver.prototype.observe = window.__ncoOriginalObserve;
        delete window.__ncoOriginalObserve;
      }
      window.parent.postMessage({ type: 'scripts-enabled', success: true }, '*');
    }

    if (type === 'update-style' && selector) {
      const el = document.querySelector(selector);
      if (el) el.style[property] = value;
    }

    if (type === 'update-text' && selector) {
      const el = document.querySelector(selector);
      if (el) el.textContent = value;
    }

    if (type === 'update-html' && selector) {
      const el = document.querySelector(selector);
      if (el) el.innerHTML = html || value;
    }

    if (type === 'update-attribute' && selector) {
      const el = document.querySelector(selector);
      if (el) el.setAttribute(attribute, value);
    }

    if (type === 'delete-element') {
      let el = null;
      if (selector) {
        try {
          el = document.querySelector(selector);
        } catch (e) { systemLogger.warn('[NCO] Invalid selector:', selector); }
      }

      // 선택자로 못 찾았거나 선택자가 없으면, 현재 선택된 요소 사용 (Fallback)
      if (!el && selectedEl) {
        systemLogger.info('[NCO] Deleting by reference fallback');
        el = selectedEl;
      }

      if (el) {
        systemLogger.info('[NCO] Deleting element:', el);
        // 선택된 요소라면 변수 및 클래스 초기화
        if (el === selectedEl) {
          selectedEl = null;
        }
        // 삭제 전 NCO 클래스 제거 (클린 삭제)
        el.classList.remove('nco-selected', 'nco-hover');

        // ★ 삭제 전: 부모 요소에서 재삽입 방지 MutationObserver 설치
        const parentEl = el.parentElement;
        const elTagName = el.tagName;
        const elTextContent = (el.textContent || '').trim().substring(0, 50);
        const elOuterHTML = el.outerHTML;

        el.remove();

        // ★ MutationObserver로 JS 프레임워크(Framer 등)의 DOM 재삽입 방지
        if (parentEl) {
          let reinsertCount = 0;
          const maxBlock = 10; // 최대 10번 재삽입 차단
          const observer = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
              for (const added of mutation.addedNodes) {
                if (added.nodeType === 1 && reinsertCount < maxBlock) {
                  const addedEl = added;
                  // 같은 태그 + 비슷한 텍스트 내용이면 재삽입으로 판단
                  if (addedEl.tagName === elTagName &&
                      (addedEl.textContent || '').trim().substring(0, 50) === elTextContent) {
                    systemLogger.info('[NCO] Blocked re-insertion of deleted element (attempt ' + (reinsertCount + 1) + ')');
                    addedEl.remove();
                    reinsertCount++;
                  }
                }
              }
            }
          });
          observer.observe(parentEl, { childList: true, subtree: true });
          // 5초 후 Observer 해제 (무한 차단 방지)
          setTimeout(() => observer.disconnect(), 5000);
        }

        // ★ CSS 기반 영구 숨기기 폴백 (selector가 있으면)
        if (selector) {
          let hideStyle = document.getElementById('nco-hide-deleted');
          if (!hideStyle) {
            hideStyle = document.createElement('style');
            hideStyle.id = 'nco-hide-deleted';
            document.head.appendChild(hideStyle);
          }
          // !important로 강제 숨기기 (JS 재생성 시에도 유효)
          hideStyle.textContent += selector + ' { display: none !important; visibility: hidden !important; height: 0 !important; overflow: hidden !important; } ';
          systemLogger.info('[NCO] Added CSS hide rule for:', selector);

          // ★ Framer badge 컨테이너 감지: 선택된 요소가 #__framer-badge-container 내부면 컨테이너 전체도 숨기기
          if (selector.includes('__framer-badge-container') || selector.includes('framer-badge')) {
            var containerEl = document.getElementById('__framer-badge-container');
            if (containerEl) containerEl.remove();
            hideStyle.textContent += '#__framer-badge-container { display: none !important; visibility: hidden !important; height: 0 !important; overflow: hidden !important; } ';
            systemLogger.info('[NCO] Also hiding entire #__framer-badge-container');
            // 부모에게 컨테이너 삭제 알림 (저장 시 반영)
            window.parent.postMessage({
              type: 'framer-badge-deleted',
              selector: '#__framer-badge-container'
            }, '*');
          }
        }

        window.parent.postMessage({ type: 'element-deleted', success: true, selector: selector }, '*');
      } else {
        systemLogger.error('[NCO] Element to delete not found. Selector:', selector);
        window.parent.postMessage({ type: 'element-deleted', success: false, selector: selector }, '*');
      }
    }

    // ★ 삭제된 요소 복원 (undo 지원)
    if (type === 'restore-element' && e.data.html && selector) {
      // 1. CSS 숨김 규칙 제거
      var hideStyle = document.getElementById('nco-hide-deleted');
      if (hideStyle) {
        // selector에 해당하는 규칙만 제거
        var rules = hideStyle.textContent || '';
        var escapedSel = selector.replace(/[.*+?^\$\{\}()|[\]\\]/g, '\\$&');
        var ruleRegex = new RegExp(escapedSel + '\\s*\\{[^}]*\\}\\s*', 'g');
        hideStyle.textContent = rules.replace(ruleRegex, '');
      }

      // 2. 삽입 위치 결정: selector의 부모 요소를 찾아 원래 위치에 복원
      var parentSelector = selector.split(' > ').slice(0, -1).join(' > ') || 'body';
      var parentEl = null;
      try { parentEl = document.querySelector(parentSelector); } catch(err) {}
      if (!parentEl) parentEl = document.body;

      // 3. HTML 파싱 및 삽입
      var tempDiv = document.createElement('div');
      tempDiv.innerHTML = e.data.html;
      var restoredNodes = [];
      while (tempDiv.firstChild) {
        var restoredNode = tempDiv.firstChild;
        parentEl.appendChild(restoredNode);
        restoredNodes.push(restoredNode);
      }

      // 4. 선택 상태 업데이트
      if (restoredNodes.length > 0 && restoredNodes[0].nodeType === 1) {
        selectedEl = restoredNodes[0];
        selectedEl.classList.add('nco-selected');
        var resRect = selectedEl.getBoundingClientRect();
        window.parent.postMessage({
          type: 'element-selected',
          element: {
            selector: getUniqueSelector(selectedEl),
            tagName: selectedEl.tagName.toLowerCase(),
            className: selectedEl.className || '',
            id: selectedEl.id || '',
            text: selectedEl.textContent?.slice(0, 200) || '',
            innerHTML: selectedEl.innerHTML?.slice(0, 1000) || '',
            outerHTML: selectedEl.outerHTML?.slice(0, 2000) || '',
            styles: getComputedStylesObject(selectedEl),
            rect: { x: resRect.x, y: resRect.y, width: resRect.width, height: resRect.height },
            path: getUniqueSelector(selectedEl).split(' > '),
          }
        }, '*');
      }

      window.parent.postMessage({ type: 'element-restored', success: true, selector: selector }, '*');
    }

    if (type === 'refresh') {
      location.reload();
    }

    if (type === 'get-html') {
      // NCO 스타일 및 주입된 스크립트 제거 후 HTML 반환
      const clone = document.documentElement.cloneNode(true);
      
      // 1. NCO 스타일 제거
      clone.querySelector('#nco-editor-styles')?.remove();
      clone.querySelector('#nco-disable-animations')?.remove();
      
      // 2. NCO 클래스 제거
      clone.querySelectorAll('.nco-hover, .nco-selected').forEach(el => {
        el.classList.remove('nco-hover', 'nco-selected');
        if (el.getAttribute('class') === '') el.removeAttribute('class');
      });
      
      // 3. Body 클래스 정리
      if (clone.tagName === 'HTML') {
        const body = clone.querySelector('body');
        if (body) {
            body.classList.remove('nco-select-active');
            if (body.getAttribute('class') === '') body.removeAttribute('class');
        }
      } else {
         // 만약 root가 body인 경우
         clone.classList.remove('nco-select-active');
         if (clone.getAttribute('class') === '') clone.removeAttribute('class');
      }

      // 4. 주입된 오버레이 제거 (혹시 clone에 포함되었다면)
      const overlayIds = ['__vibe-highlight-overlay__', '__vibe-hover-overlay__', '__vibe-label-overlay__'];
      overlayIds.forEach(id => clone.querySelector('#' + id)?.remove());

      // 5. NCO 스크립트 태그 제거 (현재 스크립트 자신)
      // 스크립트 내용으로 식별하거나 특정 ID/속성으로 식별
      const scripts = clone.querySelectorAll('script');
      scripts.forEach(script => {
        if (script.textContent && script.textContent.includes('window.__ncoEditorInjected')) {
          script.remove();
        }
      });

      window.parent.postMessage({ type: 'html-content', html: clone.outerHTML }, '*');
    }

    // 코드 뷰에서 전체 HTML 적용 (handleApplyCode)
    if (type === 'update-html-content' && e.data.html) {
      document.open();
      document.write(e.data.html);
      document.close();
      // 스크립트가 재주입되어야 하므로 플래그 리셋
      window.__ncoEditorInjected = false;
      window.parent.postMessage({ type: 'html-content-applied', success: true }, '*');
    }

    // ★ 요소 드래그 이동 활성화
    if (type === 'enable-element-drag') {
      if (!selectedEl) return;
      var dragEl = selectedEl;
      var origPos = window.getComputedStyle(dragEl).position;
      if (origPos === 'static') dragEl.style.position = 'relative';

      var startX = 0, startY = 0, origLeft = 0, origTop = 0;
      var isDrag = false;

      function onDragMouseDown(ev) {
        if (!window.__ncoSelectEnabled) return;
        ev.preventDefault();
        ev.stopPropagation();
        isDrag = true;
        startX = ev.clientX;
        startY = ev.clientY;
        var cs = window.getComputedStyle(dragEl);
        origLeft = parseInt(cs.left, 10) || 0;
        origTop = parseInt(cs.top, 10) || 0;
        document.addEventListener('mousemove', onDragMouseMove);
        document.addEventListener('mouseup', onDragMouseUp);
      }
      function onDragMouseMove(ev) {
        if (!isDrag) return;
        var dx = ev.clientX - startX;
        var dy = ev.clientY - startY;
        dragEl.style.left = (origLeft + dx) + 'px';
        dragEl.style.top = (origTop + dy) + 'px';
      }
      function onDragMouseUp(ev) {
        if (!isDrag) return;
        isDrag = false;
        document.removeEventListener('mousemove', onDragMouseMove);
        document.removeEventListener('mouseup', onDragMouseUp);
        var rect = dragEl.getBoundingClientRect();
        window.parent.postMessage({
          type: 'element-moved',
          selector: getUniqueSelector(dragEl),
          position: { left: dragEl.style.left, top: dragEl.style.top },
          rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
        }, '*');
      }
      // 기존 핸들러 제거 후 재등록
      if (dragEl.__ncoDragHandler) {
        dragEl.removeEventListener('mousedown', dragEl.__ncoDragHandler);
      }
      dragEl.__ncoDragHandler = onDragMouseDown;
      dragEl.addEventListener('mousedown', onDragMouseDown);
      dragEl.style.cursor = 'grab';
      window.parent.postMessage({ type: 'element-drag-enabled', success: true }, '*');
    }

    // ★ 요소 드래그 이동 비활성화
    if (type === 'disable-element-drag') {
      if (selectedEl && selectedEl.__ncoDragHandler) {
        selectedEl.removeEventListener('mousedown', selectedEl.__ncoDragHandler);
        delete selectedEl.__ncoDragHandler;
        selectedEl.style.cursor = '';
      }
    }

    // ★ 요소 리사이즈
    if (type === 'resize-element' && selector) {
      var resEl = document.querySelector(selector);
      if (resEl) {
        if (e.data.width) resEl.style.width = e.data.width;
        if (e.data.height) resEl.style.height = e.data.height;
        var resRect = resEl.getBoundingClientRect();
        window.parent.postMessage({
          type: 'element-resized',
          selector: selector,
          rect: { x: resRect.x, y: resRect.y, width: resRect.width, height: resRect.height }
        }, '*');
      }
    }

    // 컴포넌트 라이브러리에서 HTML 삽입
    if (type === 'insert-html' && e.data.html) {
      var target = selectedEl || document.body;
      var wrapper = document.createElement('div');
      wrapper.innerHTML = e.data.html;
      var inserted = [];
      while (wrapper.firstChild) {
        var node = wrapper.firstChild;
        if (target.parentElement) {
          target.parentElement.insertBefore(node, target.nextSibling);
        } else {
          document.body.appendChild(node);
        }
        inserted.push(node);
      }
      window.parent.postMessage({ type: 'html-inserted', success: true, count: inserted.length }, '*');
    }

    // iframe 내 키보드 단축키를 부모로 전달
    // (Ctrl+S, Ctrl+Z, Ctrl+E 등이 iframe 내에서도 동작하도록)
  });

  // 키보드 단축키 포워딩
  document.addEventListener('keydown', function(e) {
    if ((e.ctrlKey || e.metaKey) && ['s', 'z', 'e'].indexOf(e.key) !== -1) {
      e.preventDefault();
      window.parent.postMessage({
        type: 'keyboard-shortcut',
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey
      }, '*');
    }
  });

  // 초기 상태 적용
  updateSelectClass();
  systemLogger.info('[NCO Editor] Element selector injected (with select/browse toggle)');
})();
`;

// ============================================================================
// 수정사항 중복 제거 유틸리티
// ============================================================================
function deduplicateModifications(mods: ElementModification[]) {
  const converted = mods.map(m => ({
    ...m,
    // CSS property camelCase → kebab-case 변환
    property: m.type === 'style' && m.property
      ? m.property.replace(/([A-Z])/g, '-$1').toLowerCase()
      : m.property,
  }));
  // 역순으로 탐색하여 각 selector+type+property의 마지막 인덱스를 기록
  const seen = new Map<string, number>();
  for (let i = converted.length - 1; i >= 0; i--) {
    const m = converted[i];
    const key = `${m.selector}::${m.type}::${m.property || ''}`;
    if (!seen.has(key)) {
      seen.set(key, i);
    }
  }
  // 마지막 인덱스의 수정만 유지 (순서 보존)
  return converted.filter((_, i) => {
    const m = converted[i];
    const key = `${m.selector}::${m.type}::${m.property || ''}`;
    return seen.get(key) === i;
  });
}

// ============================================================================
// Main Component
// ============================================================================
export default function PreviewEditor(props: PreviewEditorProps) {
  return (
    <PreviewErrorBoundary onReset={() => window.location.reload()}>
      <PreviewEditorInner {...props} />
    </PreviewErrorBoundary>
  );
}

function PreviewEditorInner({
  taskId,
  htmlFiles,
  onClose,
  onSkillRegister,
}: PreviewEditorProps) {
  // --- State ---
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const monacoRef = useRef<MonacoEditorHandle>(null);
  const htmlResolverRef = useRef<((html: string) => void) | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(true);

  // 파일 선택
  const [selectedFile, setSelectedFile] = useState<string>(htmlFiles[0]?.name || 'index.html');
  const [iframeLoaded, setIframeLoaded] = useState(false);

  // 편집 모드
  const [editMode, setEditMode] = useState<EditMode>('select');
  const [editScope, setEditScope] = useState<EditScope>('current');
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
  const [selectModeEnabled, setSelectModeEnabled] = useState(true); // 선택/브라우즈 토글
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('edit'); // 편집/미리보기 모드
  const [showCodePanel, setShowCodePanel] = useState(true); // 선택 요소 코드 패널

  // 수정 히스토리
  const [modifications, setModifications] = useState<ElementModification[]>([]);
  const modificationsRef = useRef<ElementModification[]>([]);
  modificationsRef.current = modifications; // auto-save 클로저에서 최신 값 참조용
  const [undoHistory, setUndoHistory] = useState<HistoryEntry[]>([]);
  const [redoHistory, setRedoHistory] = useState<HistoryEntry[]>([]);
  const pendingEditRestoreRef = useRef(false); // 저장 후 edit mode 복원 대기 플래그

  // 뷰 모드
  const [viewMode, setViewMode] = useState<ViewMode>('preview');
  const [viewportSize, setViewportSize] = useState<ViewportSize>('desktop');
  const [codeTab, setCodeTab] = useState<CodeTab>('html');

  // 코드 내용
  const [htmlCode, setHtmlCode] = useState<string>('');
  const [cssCode, setCssCode] = useState<string>('');

  // 패널 상태
  const [showLeftSidebar, setShowLeftSidebar] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(false);
  const [showComponentLibrary, setShowComponentLibrary] = useState(false);
  const [showSkillsSidebar, setShowSkillsSidebar] = useState(false);
  const [showBrokenLinksPanel, setShowBrokenLinksPanel] = useState(false);
  const [showExportDialog, setShowExportDialog] = useState(false);

  // 로딩/처리 상태
  const [isSaving, setIsSaving] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [isRepairingLinks, setIsRepairingLinks] = useState(false);

  // 데이터
  const [brokenLinks, setBrokenLinks] = useState<BrokenLink[]>([]);
  const [extractedSkills, setExtractedSkills] = useState<ExtractedSkill[]>([]);

  // 알림
  const [notification, setNotification] = useState<{ type: string; message: string } | null>(null);
  const [saveRetryCount, setSaveRetryCount] = useState(0);

  // 드래그 & 리사이즈
  const [componentDrag, setComponentDrag] = useState<ComponentDragState>({ isDragging: false, component: null });
  const [isDragMode, setIsDragMode] = useState(false); // iframe 내 요소 드래그 모드
  const [resizeOverlayRect, setResizeOverlayRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const iframeWrapperRef = useRef<HTMLDivElement>(null);

  // [PDCA #4] 성능: sendCommand throttle
  const throttlePendingRef = useRef<{ command: Record<string, unknown>; timer: number } | null>(null);
  const rafRef = useRef<number>(0);

  // --- Helper Functions ---
  const showNotification = useCallback((type: string, message: string) => {
    setNotification({ type, message });
    // 에러 알림은 자동 닫지 않음
    if (type !== 'error') {
      setTimeout(() => setNotification(null), 3000);
    }
  }, []);

  // --- Save Operations (retry + auto-save) ---
  const { saveWithRetry, startAutoSave, stopAutoSave, isSavingRef } = useSaveOperations({
    onNotification: showNotification,
    setSaveRetryCount,
  });

  const sendCommand = useCallback((command: { type: string; [key: string]: unknown }) => {
    // Sanitize HTML content before sending to iframe to prevent XSS
    const sanitized = command.html
      ? { ...command, html: DOMPurify.sanitize(command.html as string) }
      : command;

    // [PDCA #4] Throttle 드래그/리사이즈 명령 (16ms ≈ 60fps)
    const THROTTLED_TYPES = new Set(['update-style', 'resize-element']);
    if (THROTTLED_TYPES.has(command.type)) {
      if (throttlePendingRef.current) {
        cancelAnimationFrame(throttlePendingRef.current.timer);
      }
      throttlePendingRef.current = {
        command: sanitized,
        timer: requestAnimationFrame(() => {
          iframeRef.current?.contentWindow?.postMessage(sanitized, '*');
          throttlePendingRef.current = null;
        }),
      };
      return;
    }

    iframeRef.current?.contentWindow?.postMessage(sanitized, '*');
  }, []);

  // --- 선택 요소 코드 헬퍼 ---
  const formatHtml = useCallback((html: string) => {
    if (!html) return '';
    try {
      return html.replace(/></g, '>\n<').replace(/\s{2,}/g, '  ');
    } catch {
      return html;
    }
  }, []);

  const copyElementCode = useCallback(() => {
    if (selectedElement?.outerHTML) {
      navigator.clipboard.writeText(selectedElement.outerHTML);
      showNotification('success', 'HTML 코드가 복사되었습니다');
    }
  }, [selectedElement, showNotification]);

  // --- 파일 변경 핸들러 ---
  const handleFileChange = useCallback((newFile: string) => {
    setSelectedFile(newFile);
    setIframeLoaded(false);
    setSelectedElement(null);

    if (iframeRef.current) {
      const encodedPath = newFile.split('/').map(p => encodeURIComponent(p)).join('/');
      iframeRef.current.src = `/api/downloader/preview/${taskId}/${encodedPath}`;
    }
  }, [taskId]);

  // --- iframe 로드 시 스크립트 주입 ---
  const handleIframeLoad = useCallback(() => {
    setIframeLoaded(true);

    try {
      const iframe = iframeRef.current;
      if (iframe?.contentWindow) {
        // 스크립트 주입
        const script = iframe.contentDocument?.createElement('script');
        if (script) {
          script.textContent = ELEMENT_SELECTOR_SCRIPT;
          iframe.contentDocument?.body.appendChild(script);
        }

        // 편집 모드 설정
        sendCommand({ type: 'set-edit-mode', enabled: editMode !== 'select' });
        // 편집 모드에서는 애니메이션 비활성화
        sendCommand({ type: 'set-animation-mode', enabled: interactionMode === 'preview' });

        // 저장 후 edit mode 복원이 대기 중이면 완전한 edit context 복원
        if (pendingEditRestoreRef.current) {
          pendingEditRestoreRef.current = false;
          if (interactionMode === 'edit') {
            sendCommand({ type: 'set-select-mode', enabled: true });
            sendCommand({ type: 'disable-external-scripts' });
          }
        }

        // HTML 코드 가져오기
        const doc = iframe.contentDocument;
        if (doc) {
          setHtmlCode(doc.documentElement.outerHTML);
          // CSS 추출
          const styles = Array.from(doc.querySelectorAll('style'))
            .map(s => s.textContent)
            .join('\n\n');
          setCssCode(styles);
        }
      }
    } catch (e) {
      systemLogger.warn('[PreviewEditor] Cross-origin iframe, limited access');
    }
  }, [editMode, interactionMode, sendCommand]);

  // --- iframe 메시지 리스너 ---
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (!e.data || typeof e.data !== 'object') return;

      if (e.data.type === 'element-selected' && e.data.element) {
        setSelectedElement(e.data.element);
        setShowRightPanel(true);
        setShowCodePanel(true);
      }

      if (e.data.type === 'html-content' && e.data.html) {
        setHtmlCode(e.data.html);
        // handleSave가 대기 중이면 Promise 해결
        if (htmlResolverRef.current) {
          htmlResolverRef.current(e.data.html);
          htmlResolverRef.current = null;
        }
      }

      if (e.data.type === 'element-deleted') {
        if (e.data.success) {
          // 삭제 성공 시 선택 상태 확실히 클리어
          setSelectedElement(null);
          setShowRightPanel(false);
        } else {
          showNotification('error', '요소를 찾을 수 없습니다: ' + (e.data.selector || ''));
        }
      }

      // ★ 요소 드래그 이동 완료
      if (e.data.type === 'element-moved' && e.data.selector) {
        addModification('style', 'left', '', e.data.position?.left || '');
        addModification('style', 'top', '', e.data.position?.top || '');
        // 선택 요소의 rect 업데이트
        if (selectedElement && e.data.rect) {
          setSelectedElement(prev => prev ? { ...prev, rect: e.data.rect } : null);
        }
      }

      // ★ 요소 리사이즈 완료
      if (e.data.type === 'element-resized' && e.data.rect) {
        if (selectedElement) {
          setSelectedElement(prev => prev ? { ...prev, rect: e.data.rect } : null);
        }
      }

      // ★ 삭제된 요소 복원 완료
      if (e.data.type === 'element-restored') {
        if (e.data.success) {
          setShowRightPanel(true);
        }
      }

      // ★ Framer badge 컨테이너 전체 삭제 알림 → 저장 시 반영할 modification 추가
      if (e.data.type === 'framer-badge-deleted') {
        const containerSelector = e.data.selector || '#__framer-badge-container';
        setModifications(prev => {
          // 중복 방지
          if (prev.some(m => m.selector === containerSelector && m.type === 'delete')) return prev;
          return [...prev, {
            id: `mod-framer-badge-${Date.now()}`,
            selector: containerSelector,
            type: 'delete' as const,
            property: '',
            oldValue: '',
            newValue: 'removed',
            scope: 'current' as const,
            timestamp: Date.now()
          }];
        });
      }

      // 코드 뷰에서 HTML 적용 완료
      if (e.data.type === 'html-content-applied') {
        if (e.data.success) {
          // 적용 후 selector script 재주입이 필요하므로 iframe reload
          const iframe = iframeRef.current;
          if (iframe) {
            const currentSrc = iframe.src;
            iframe.src = '';
            setTimeout(() => { iframe.src = currentSrc; }, 50);
          }
        }
      }

      // iframe 키보드 단축키 포워딩 처리
      if (e.data.type === 'keyboard-shortcut') {
        const { key, shiftKey } = e.data;
        // Dispatch synthetic keyboard event so the existing window keydown handler catches it
        window.dispatchEvent(new KeyboardEvent('keydown', {
          key,
          ctrlKey: true,
          metaKey: false,
          shiftKey: !!shiftKey,
          bubbles: true,
        }));
      }

      // HTML 삽입 완료
      if (e.data.type === 'html-inserted') {
        if (e.data.success) {
          showNotification('success', `${e.data.count || 1}개 요소가 삽입되었습니다`);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [showNotification]);

  // --- 편집 모드 변경 시 iframe에 알림 ---
  useEffect(() => {
    sendCommand({ type: 'set-edit-mode', enabled: editMode !== 'select' });
  }, [editMode, sendCommand]);

  // --- 선택 모드 토글 시 iframe에 알림 ---
  useEffect(() => {
    sendCommand({ type: 'set-select-mode', enabled: selectModeEnabled });
  }, [selectModeEnabled, sendCommand]);

  // --- 편집/미리보기 모드 전환 시 애니메이션 및 선택 동기화 ---
  useEffect(() => {
    if (interactionMode === 'preview') {
      sendCommand({ type: 'set-animation-mode', enabled: true });
      sendCommand({ type: 'set-select-mode', enabled: false });
      sendCommand({ type: 'enable-external-scripts' }); // 미리보기 모드에서는 JS 복원
      setSelectModeEnabled(false);
      // Clear stale selection state when switching to preview mode
      setSelectedElement(null);
      setShowRightPanel(false);
    } else {
      sendCommand({ type: 'set-animation-mode', enabled: false });
      sendCommand({ type: 'set-select-mode', enabled: true });
      sendCommand({ type: 'disable-external-scripts' }); // ★ 편집 모드에서는 외부 JS 비활성화 (Framer 등의 DOM 재삽입 방지)
      setSelectModeEnabled(true);
    }
  }, [interactionMode, sendCommand]);

  // --- 코드 뷰 전환 시 현재 iframe HTML 동기화 ---
  useEffect(() => {
    if (viewMode === 'code' || viewMode === 'split') {
      // Fetch current HTML from iframe to sync with code editor
      sendCommand({ type: 'get-html' });
    }
  }, [viewMode, sendCommand]);

  // --- 미저장 변경 경고 ---
  useEffect(() => {
    if (modifications.length === 0) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [modifications.length]);

  // --- 초기 로드 ---
  useEffect(() => {
    if (iframeRef.current && !iframeRef.current.src) {
      handleFileChange(selectedFile);
    }
  }, []);

  // --- 수정 추가 ---
  const addModification = useCallback((
    type: ElementModification['type'],
    property: string | undefined,
    oldValue: string,
    newValue: string
  ) => {
    if (!selectedElement) return;

    const mod: ElementModification = {
      id: `mod-${Date.now()}`,
      selector: selectedElement.selector,
      type,
      property,
      oldValue,
      newValue,
      scope: editScope,
      affectedFiles: editScope === 'all' ? htmlFiles.map(f => f.name) : [selectedFile],
      timestamp: Date.now(),
    };

    // Undo 히스토리에 추가
    setUndoHistory(prev => [...prev.slice(-49), {
      id: `history-${Date.now()}`,
      modification: mod,
      canUndo: true,
    }]);

    setModifications(prev => [...prev, mod]);
    setRedoHistory([]);
  }, [selectedElement, editScope, htmlFiles, selectedFile]);

  // --- 드래그 모드 토글 ---
  const toggleDragMode = useCallback(() => {
    const newMode = !isDragMode;
    setIsDragMode(newMode);
    if (newMode) {
      sendCommand({ type: 'enable-element-drag' });
      sendCommand({ type: 'set-select-mode', enabled: false });
    } else {
      sendCommand({ type: 'disable-element-drag' });
      sendCommand({ type: 'set-select-mode', enabled: selectModeEnabled });
    }
  }, [isDragMode, selectModeEnabled, sendCommand]);

  // --- 컴포넌트 드래그 시작 (사이드바 → iframe) ---
  const handleComponentDragStart = useCallback((component: StoredComponent) => {
    setComponentDrag({ isDragging: true, component });
  }, []);

  // --- iframe 위 드래그 오버/드롭 핸들러 ---
  const handleIframeDragOver = useCallback((e: React.DragEvent) => {
    if (!componentDrag.isDragging) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, [componentDrag.isDragging]);

  const handleIframeDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (!componentDrag.component?.code) {
      setComponentDrag({ isDragging: false, component: null });
      return;
    }
    const codeStr = typeof componentDrag.component.code === 'string' ? componentDrag.component.code : componentDrag.component.code.tsx;
    sendCommand({ type: 'insert-html', html: codeStr });
    addModification('html', undefined, '', codeStr);
    showNotification('success', `컴포넌트 "${componentDrag.component.name}" 삽입됨`);
    setComponentDrag({ isDragging: false, component: null });
  }, [componentDrag, sendCommand, addModification, showNotification]);

  // --- 리사이즈 오버레이 핸들러 ---
  const handleOverlayMove = useCallback((deltaX: number, deltaY: number) => {
    if (!selectedElement) return;
    // 오버레이 rect 즉시 업데이트 (시각적 피드백)
    setResizeOverlayRect(prev => prev ? {
      ...prev,
      x: prev.x + deltaX,
      y: prev.y + deltaY,
    } : null);
    // iframe 내 요소의 position 변경
    const currentLeft = parseInt(selectedElement.styles.left || '0', 10) || 0;
    const currentTop = parseInt(selectedElement.styles.top || '0', 10) || 0;
    const newLeft = (currentLeft + deltaX) + 'px';
    const newTop = (currentTop + deltaY) + 'px';
    sendCommand({ type: 'update-style', selector: selectedElement.selector, property: 'position', value: 'relative' });
    sendCommand({ type: 'update-style', selector: selectedElement.selector, property: 'left', value: newLeft });
    sendCommand({ type: 'update-style', selector: selectedElement.selector, property: 'top', value: newTop });
    // 선택 요소 스타일 업데이트 (다음 이동을 위한 누적)
    setSelectedElement(prev => prev ? {
      ...prev,
      styles: { ...prev.styles, left: newLeft, top: newTop, position: 'relative' },
    } : null);
  }, [selectedElement, sendCommand]);

  const handleOverlayResize = useCallback((width: number, height: number) => {
    if (!selectedElement) return;
    const newW = Math.max(20, width) + 'px';
    const newH = Math.max(20, height) + 'px';
    sendCommand({ type: 'resize-element', selector: selectedElement.selector, width: newW, height: newH });
    addModification('style', 'width', selectedElement.styles.width || '', newW);
    addModification('style', 'height', selectedElement.styles.height || '', newH);
  }, [selectedElement, sendCommand, addModification]);

  const handleOverlayDelete = useCallback(() => {
    // 기존 삭제 핸들러 재사용
    if (selectedElement) {
      sendCommand({ type: 'delete-element', selector: selectedElement.selector });
    }
  }, [selectedElement, sendCommand]);

  // --- 선택 요소 변경 시 리사이즈 오버레이 rect 업데이트 (rAF) ---
  useEffect(() => {
    if (selectedElement?.rect && interactionMode === 'edit') {
      // [PDCA #4] rAF로 부드러운 시각 업데이트
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const iframeEl = iframeRef.current;
        const wrapperEl = iframeWrapperRef.current;
        if (iframeEl && wrapperEl) {
          const iframeRect = iframeEl.getBoundingClientRect();
          const wrapperRect = wrapperEl.getBoundingClientRect();
          setResizeOverlayRect({
            x: selectedElement.rect.x + (iframeRect.left - wrapperRect.left),
            y: selectedElement.rect.y + (iframeRect.top - wrapperRect.top),
            width: selectedElement.rect.width,
            height: selectedElement.rect.height,
          });
        }
      });
    } else {
      setResizeOverlayRect(null);
    }
    return () => cancelAnimationFrame(rafRef.current);
  }, [selectedElement, interactionMode]);

  // --- Undo ---
  const handleUndo = useCallback(() => {
    if (undoHistory.length === 0) {
      showNotification('info', '되돌릴 변경사항이 없습니다');
      return;
    }

    const lastEntry = undoHistory[undoHistory.length - 1];
    const mod = lastEntry.modification;

    setRedoHistory(prev => [...prev, lastEntry]);
    setUndoHistory(prev => prev.slice(0, -1));
    setModifications(prev => prev.slice(0, -1));

    // 수정 유형별 역연산 적용
    if (mod.selector && mod.oldValue !== undefined) {
      switch (mod.type) {
        case 'text':
          sendCommand({ type: 'update-text', selector: mod.selector, value: mod.oldValue });
          break;
        case 'style':
          sendCommand({ type: 'update-style', selector: mod.selector, property: mod.property, value: mod.oldValue });
          break;
        case 'html':
          sendCommand({ type: 'update-html', selector: mod.selector, html: mod.oldValue });
          break;
        case 'attribute':
          sendCommand({ type: 'update-attribute', selector: mod.selector, attribute: mod.property, value: mod.oldValue });
          break;
        case 'delete':
          // ★ 삭제된 요소 복원 (outerHTML이 oldValue에 저장되어 있음)
          if (mod.oldValue) {
            sendCommand({ type: 'restore-element', selector: mod.selector, html: mod.oldValue });
          } else {
            sendCommand({ type: 'refresh' });
          }
          break;
        default:
          sendCommand({ type: 'refresh' });
          break;
      }
    } else {
      sendCommand({ type: 'refresh' });
    }

    if (mod.scope === 'all') {
      showNotification('warning', '현재 페이지만 복원됨. 다른 페이지는 "전체 초기화"를 사용하세요');
    } else {
      showNotification('success', '변경이 취소되었습니다');
    }
  }, [undoHistory, sendCommand, showNotification]);

  // --- Redo ---
  const handleRedo = useCallback(() => {
    if (redoHistory.length === 0) {
      showNotification('info', '다시 적용할 변경사항이 없습니다');
      return;
    }

    const lastRedo = redoHistory[redoHistory.length - 1];
    const mod = lastRedo.modification;

    setRedoHistory(prev => prev.slice(0, -1));
    setUndoHistory(prev => [...prev, lastRedo]);
    setModifications(prev => [...prev, mod]);

    // 수정 재적용
    if (mod.selector) {
      switch (mod.type) {
        case 'text':
          sendCommand({ type: 'update-text', selector: mod.selector, value: mod.newValue });
          break;
        case 'style':
          sendCommand({ type: 'update-style', selector: mod.selector, property: mod.property, value: mod.newValue });
          break;
        case 'html':
          sendCommand({ type: 'update-html', selector: mod.selector, html: mod.newValue });
          break;
        case 'delete':
          // ★ Redo: 다시 삭제
          sendCommand({ type: 'delete-element', selector: mod.selector });
          setSelectedElement(null);
          setShowRightPanel(false);
          break;
      }
    }

    showNotification('success', '변경이 다시 적용되었습니다');
  }, [redoHistory, sendCommand, showNotification]);

  // --- 스타일 변경 핸들러 (CSS 검증 포함) ---
  const handleStyleChange = useCallback((property: string, value: string) => {
    if (!selectedElement) return;

    // CSS 값 검증 및 정제
    const result = sanitizeCssValue(property, value);
    if (!result.valid) {
      console.warn(`[CSS Validation] 차단됨: ${property}: ${value} - ${result.warning}`);
      showNotification('error', result.warning || 'CSS 값이 차단되었습니다');
      return;
    }
    if (result.warning) {
      console.warn(`[CSS Validation] 경고: ${result.warning}`);
    }

    const sanitizedValue = result.sanitized;
    const oldValue = selectedElement.styles[property] || '';
    addModification('style', property, oldValue, sanitizedValue);
    sendCommand({ type: 'update-style', selector: selectedElement.selector, property, value: sanitizedValue });
  }, [selectedElement, addModification, sendCommand, showNotification]);

  // --- 저장 ---
  const handleSave = useCallback(async () => {
    if (modifications.length === 0) {
      showNotification('info', '저장할 변경사항이 없습니다');
      return;
    }

    // 변경사항 요약 확인
    const summary = modifications.map(m =>
      `- [${m.type}] ${m.selector || 'Unknown'} (${m.property || 'content'})`
    ).join('\n');

    if (!window.confirm(`다음 변경사항을 저장하시겠습니까?\n\n${summary}`)) {
      return;
    }

    // 수동 저장 시작 전 자동 저장 중지 (레이스 컨디션 방지)
    stopAutoSave();
    setIsSaving(true);

    try {
      const dedupedMods = deduplicateModifications(modifications);

      const { success, error } = await saveWithRetry(
        async () => {
          const res = await fetch(`/api/downloader/tasks/${taskId}/save-modifications`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              file: selectedFile.split('?')[0],
              modifications: dedupedMods,
            }),
          });

          if (!res.ok) {
            const errorData = await res.json().catch(() => ({}));
            throw new Error(errorData.error || `HTTP ${res.status}: ${res.statusText}`);
          }

          return res.json();
        },
        '변경사항 저장'
      );

      if (success) {
        showNotification('success', `${dedupedMods.length}개 변경사항 저장 완료`);
        setModifications([]);
        setUndoHistory([]);
        setRedoHistory([]);
        // iframe onLoad 시 edit mode context를 복원하도록 플래그 설정
        pendingEditRestoreRef.current = true;
        handleFileChange(selectedFile);
      } else {
        showNotification('error', `저장 실패: ${error}`);
      }
    } catch (e) {
      systemLogger.error('Save error:', e);
      showNotification('error', `저장 중 오류: ${e instanceof Error ? e.message : '알 수 없는 오류'}`);
    } finally {
      setIsSaving(false);
    }
  }, [taskId, selectedFile, modifications, showNotification, handleFileChange, saveWithRetry, stopAutoSave]);

  // --- Auto-save (30초 간격) ---
  // modificationsRef를 사용하여 stale closure 방지, 수정 유무가 바뀔 때만 interval 재등록
  const hasModifications = modifications.length > 0;
  useEffect(() => {
    if (hasModifications) {
      startAutoSave(async () => {
        // 수동 저장 진행 중이면 스킵 (isSavingRef는 useSaveOperations 내부에서도 체크)
        if (isSavingRef.current) return;
        // ref에서 최신 modifications를 읽어 stale closure 방지
        const currentMods = modificationsRef.current;
        if (currentMods.length === 0) return;
        const dedupedMods = deduplicateModifications(currentMods);
        const res = await fetch(`/api/downloader/tasks/${taskId}/save-modifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            file: selectedFile.split('?')[0],
            modifications: dedupedMods,
          }),
        });
        if (!res.ok) throw new Error('Auto-save failed');
      }, 30000);
    } else {
      stopAutoSave();
    }
    return () => stopAutoSave();
  }, [hasModifications, taskId, selectedFile, startAutoSave, stopAutoSave]);

  // --- ZIP 다운로드 ---
  const handleDownloadZip = useCallback(async () => {
    try {
      const res = await fetch(`/api/downloader/tasks/${taskId}/download-zip`);
      if (!res.ok) throw new Error('Download failed');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `project-${taskId}-modified.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      showNotification('success', 'ZIP 다운로드 완료');
    } catch (e) {
      systemLogger.error(String(e));
      showNotification('error', 'ZIP 다운로드 실패');
    }
  }, [taskId, showNotification]);

  // --- 스킬 추출 (종합 추출) ---
  const handleExtractSkills = useCallback(async () => {
    setIsExtracting(true);
    showNotification('info', '스킬 종합 추출 중...');

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s timeout

      const res = await fetch(`/api/downloader/tasks/${taskId}/extract-all-skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({ file: selectedFile }),
      });

      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const skills = data.skills || data.allSkills || [];
        setExtractedSkills(skills);
        setShowSkillsSidebar(true);
        showNotification('success', `${skills.length}개 스킬 추출 완료`);
      } else {
        // Fallback to basic extract-skills
        const fallbackRes = await fetch(`/api/downloader/tasks/${taskId}/extract-skills`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ file: selectedFile }),
        });
        if (fallbackRes.ok) {
          const data = await fallbackRes.json();
          setExtractedSkills(data.skills || []);
          setShowSkillsSidebar(true);
          showNotification('success', `${data.skills?.length || 0}개 스킬 추출 완료 (기본)`);
        } else {
          throw new Error('Extract failed');
        }
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        showNotification('error', '스킬 추출 타임아웃 (60초 초과)');
      } else {
        systemLogger.error(String(e));
        showNotification('error', '스킬 추출 실패');
      }
    } finally {
      setIsExtracting(false);
    }
  }, [taskId, selectedFile, showNotification]);

  // --- 컴포넌트 내보내기 ---
  const handleExportComponent = useCallback(() => {
    if (!selectedElement) {
      showNotification('error', '내보낼 요소를 선택하세요');
      return;
    }
    setShowExportDialog(true);
  }, [selectedElement, showNotification]);

  // --- Framer 애니메이션 수정 ---
  const handleFixFramerAnimations = useCallback(async () => {
    setIsApplying(true);
    showNotification('info', 'Framer 애니메이션 수정 중...');

    try {
      const res = await fetch(`/api/downloader/tasks/${taskId}/fix-framer-animations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (res.ok) {
        const data = await res.json();
        showNotification('success', `${data.fixedCount || 0}개 애니메이션 수정 완료`);
        sendCommand({ type: 'refresh' });
      } else {
        throw new Error('Fix failed');
      }
    } catch (e) {
      systemLogger.error(String(e));
      showNotification('error', 'Framer 수정 실패');
    } finally {
      setIsApplying(false);
    }
  }, [taskId, sendCommand, showNotification]);

  // --- 깨진 링크 스캔 ---
  const handleScanBrokenLinks = useCallback(async () => {
    setIsScanning(true);
    showNotification('info', '깨진 링크 스캔 중...');

    try {
      const res = await fetch(`/api/downloader/tasks/${taskId}/scan-broken-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file: selectedFile })
      });

      if (res.ok) {
        const data = await res.json();
        setBrokenLinks(data.brokenLinks || []);
        setShowBrokenLinksPanel(true);

        if (data.total === 0) {
          showNotification('success', '깨진 링크가 없습니다!');
        } else {
          showNotification('warning', `${data.total}개 깨진 링크 발견`);
        }
      } else {
        throw new Error('Scan failed');
      }
    } catch (e) {
      systemLogger.error(String(e));
      showNotification('error', '링크 스캔 실패');
    } finally {
      setIsScanning(false);
    }
  }, [taskId, selectedFile, showNotification]);

  // --- 깨진 링크 자동 수리 ---
  const handleRepairLinks = useCallback(async () => {
    if (brokenLinks.length === 0) {
      showNotification('info', '수리할 깨진 링크가 없습니다');
      return;
    }

    setIsRepairingLinks(true);
    showNotification('info', '깨진 링크 수리 중...');

    try {
      const res = await fetch(`/api/downloader/tasks/${taskId}/fix-internal-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file: selectedFile }),
      });

      if (res.ok) {
        const data = await res.json();
        showNotification('success', `${data.fixedCount || 0}개 링크 수리 완료`);
        // 수리 후 다시 스캔
        handleScanBrokenLinks();
        // iframe 리프레시
        handleFileChange(selectedFile);
      } else {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Repair failed');
      }
    } catch (e) {
      systemLogger.error(String(e));
      showNotification('error', `링크 수리 실패: ${e instanceof Error ? e.message : '알 수 없는 오류'}`);
    } finally {
      setIsRepairingLinks(false);
    }
  }, [taskId, selectedFile, brokenLinks.length, showNotification, handleScanBrokenLinks, handleFileChange]);

  // --- AI 수정 결과 핸들러 ---
  const handleAIModifyResult = useCallback((result: AIModifyResult) => {
    if (result.success && result.changes) {
      result.changes.forEach(change => {
        if (change.type === 'style' && change.property) {
          handleStyleChange(change.property, change.value);
        } else if (change.type === 'text' && selectedElement) {
          sendCommand({ type: 'update-text', selector: selectedElement.selector, value: change.value });
          addModification('text', undefined, change.oldValue || '', change.value);
        } else if (change.type === 'html' && selectedElement) {
          sendCommand({ type: 'update-html', selector: selectedElement.selector, html: change.value });
          addModification('html', undefined, change.oldValue || '', change.value);
        } else if (change.type === 'attribute' && change.property && selectedElement) {
          sendCommand({
            type: 'update-attribute',
            selector: selectedElement.selector,
            attribute: change.property,
            value: change.value
          });
          addModification('attribute', change.property, change.oldValue || '', change.value);
        } else if ((change.type as string) === 'delete' && selectedElement) {
          // ★ AI가 요소 삭제를 제안한 경우 → handleDeleteElement와 동일 로직
          sendCommand({ type: 'delete-element', selector: selectedElement.selector });
          const deleteMod: ElementModification = {
            id: `mod-${Date.now()}`,
            selector: selectedElement.selector,
            type: 'delete',
            property: undefined,
            oldValue: selectedElement.outerHTML || '',
            newValue: '',
            scope: editScope,
            affectedFiles: editScope === 'all' ? htmlFiles.map(f => f.name) : [selectedFile],
            timestamp: Date.now(),
          };
          setModifications(prev => [...prev, deleteMod]);
        }
      });
      showNotification('success', 'AI 수정 적용됨');
    } else if (!result.success && result.explanation) {
      showNotification('warning', result.explanation);
    }
  }, [selectedElement, handleStyleChange, sendCommand, addModification, showNotification, editScope, htmlFiles, selectedFile]);

  // --- 코드 에디터 변경 ---
  const handleCodeChange = useCallback((value: string | undefined) => {
    if (!value) return;

    if (codeTab === 'html') {
      setHtmlCode(value);
      // Don't add modification per keystroke - only track on Apply
    } else {
      setCssCode(value);
    }
  }, [codeTab]);

  // --- 코드 적용 ---
  const handleApplyCode = useCallback(async () => {
    if (codeTab === 'html') {
      sendCommand({ type: 'update-html-content', html: htmlCode });
      // 코드뷰 전체 적용은 원본 파일에 직접 HTML 저장 (Cheerio 패치 불가)
      try {
        const res = await fetch(`/api/downloader/tasks/${taskId}/save-modifications`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            file: selectedFile.split('?')[0],
            html: htmlCode,
          }),
        });
        if (res.ok) {
          setModifications([]);
          setUndoHistory([]);
          setRedoHistory([]);
        }
      } catch (e) {
        systemLogger.error('Code view save error:', e);
      }
    }
    showNotification('success', '코드가 적용되었습니다');
  }, [codeTab, htmlCode, taskId, selectedFile, sendCommand, showNotification]);

  // --- 리셋 ---
  const handleResetAllChanges = useCallback(() => {
    setModifications([]);
    setUndoHistory([]);
    setRedoHistory([]);
    sendCommand({ type: 'refresh' });
    showNotification('info', '모든 변경사항이 초기화되었습니다');
  }, [sendCommand, showNotification]);

  // --- 텍스트 변경 핸들러 ---
  const handleTextChange = useCallback((newText: string) => {
    if (!selectedElement) return;

    const oldValue = selectedElement.text || '';
    addModification('text', undefined, oldValue, newText);
    sendCommand({ type: 'update-text', selector: selectedElement.selector, value: newText });
    showNotification('success', '텍스트가 변경되었습니다');
  }, [selectedElement, addModification, sendCommand, showNotification]);

  // --- HTML 변경 핸들러 ---
  const handleHtmlChange = useCallback((newHtml: string) => {
    if (!selectedElement) return;

    const oldValue = selectedElement.innerHTML || '';
    addModification('html', undefined, oldValue, newHtml);
    sendCommand({ type: 'update-html', selector: selectedElement.selector, html: newHtml });
    showNotification('success', 'HTML이 변경되었습니다');
  }, [selectedElement, addModification, sendCommand, showNotification]);

  // --- 요소 삭제 핸들러 ---
  const handleDeleteElement = useCallback(() => {
    if (!selectedElement) {
      showNotification('error', '삭제할 요소를 선택하세요');
      return;
    }

    const confirmed = window.confirm(`"${selectedElement.tagName}" 요소를 삭제하시겠습니까?\n\nCtrl+Z로 복원할 수 있습니다.`);
    if (!confirmed) return;

    // Undo 히스토리에 삭제 전 상태 저장
    const deleteMod: ElementModification = {
      id: `mod-${Date.now()}`,
      selector: selectedElement.selector,
      type: 'delete',
      property: undefined,
      oldValue: selectedElement.outerHTML || '',
      newValue: '',
      scope: editScope,
      affectedFiles: editScope === 'all' ? htmlFiles.map(f => f.name) : [selectedFile],
      timestamp: Date.now(),
    };

    setUndoHistory(prev => [...prev.slice(-49), {
      id: `history-${Date.now()}`,
      modification: deleteMod,
      canUndo: true,
    }]);
    setModifications(prev => [...prev, deleteMod]);
    setRedoHistory([]);

    // iframe에 삭제 명령 전송
    sendCommand({ type: 'delete-element', selector: selectedElement.selector });

    // 선택 해제
    setSelectedElement(null);
    setShowRightPanel(false);

    showNotification('success', `"${selectedElement.tagName}" 요소가 삭제되었습니다`);
  }, [selectedElement, editScope, htmlFiles, selectedFile, sendCommand, showNotification]);

  // --- 속성 변경 핸들러 ---
  const handleAttributeChange = useCallback((attr: string, value: string) => {
    if (!selectedElement) return;

    addModification('attribute', attr, '', value);
    sendCommand({ type: 'update-attribute', selector: selectedElement.selector, attribute: attr, value });
    showNotification('success', `${attr} 속성이 변경되었습니다`);
  }, [selectedElement, addModification, sendCommand, showNotification]);

  // --- Keyboard Shortcuts ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }
      // Ctrl+E: 편집/미리보기 모드 토글
      if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        setInteractionMode(prev => prev === 'edit' ? 'preview' : 'edit');
      }
      // [PDCA #5] Escape: 선택 해제 + 패널 닫기
      if (e.key === 'Escape') {
        if (selectedElement) {
          setSelectedElement(null);
          setShowRightPanel(false);
          setResizeOverlayRect(null);
        } else if (showComponentLibrary) {
          setShowComponentLibrary(false);
        } else if (showSkillsSidebar) {
          setShowSkillsSidebar(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave, handleUndo, handleRedo, selectedElement, showComponentLibrary, showSkillsSidebar]);

  // --- Render ---
  return (
    <div
      role="application"
      aria-label="웹 편집기"
      className={cn(
        "flex flex-col h-screen bg-[#1e1e1e] text-white",
        isFullscreen ? "fixed inset-0 z-50" : "relative"
      )}
    >
      {/* [PDCA #5] Notification with aria-live */}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {notification?.message}
      </div>
      {notification && (
        <div className={cn(
          "absolute top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 text-sm text-white",
          notification.type === 'success' && "bg-green-600",
          notification.type === 'error' && "bg-red-600",
          notification.type === 'info' && "bg-blue-600",
          notification.type === 'warning' && "bg-amber-600"
        )} role="alert">
          {notification.message}
          {notification.type === 'error' && (
            <button
              onClick={() => setNotification(null)}
              className="ml-2 p-0.5 hover:bg-white/20 rounded"
              aria-label="알림 닫기"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Toolbar */}
      <PreviewToolbar
        htmlFiles={htmlFiles}
        selectedFile={selectedFile}
        onFileChange={handleFileChange}
        iframeLoaded={iframeLoaded}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        editMode={editMode}
        onEditModeChange={setEditMode}
        viewportSize={viewportSize}
        onViewportSizeChange={setViewportSize}
        onSave={handleSave}
        isSaving={isSaving}
        hasUnsavedChanges={modifications.length > 0}
        modificationsCount={modifications.length}
        onClose={onClose}
        editScope={editScope}
        onEditScopeChange={setEditScope}
        undoHistory={undoHistory}
        redoHistory={redoHistory}
        onUndo={handleUndo}
        onRedo={handleRedo}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen(!isFullscreen)}
        showSidebar={showLeftSidebar}
        onToggleSidebar={() => setShowLeftSidebar(!showLeftSidebar)}
        previewUrl={`/api/downloader/preview/${taskId}/${selectedFile}`}
        isExtracting={isExtracting}
        onExtractSkills={handleExtractSkills}
        selectedElement={selectedElement}
        onExportComponent={handleExportComponent}
        showComponentLibrary={showComponentLibrary}
        onToggleComponentLibrary={() => setShowComponentLibrary(!showComponentLibrary)}
        showSkillsSidebar={showSkillsSidebar}
        onToggleSkillsSidebar={() => setShowSkillsSidebar(!showSkillsSidebar)}
        isApplying={isApplying}
        onFixFramerAnimations={handleFixFramerAnimations}
        isScanning={isScanning}
        onScanBrokenLinks={handleScanBrokenLinks}
        brokenLinks={brokenLinks}
        showBrokenLinksPanel={showBrokenLinksPanel}
        onToggleBrokenLinksPanel={() => setShowBrokenLinksPanel(!showBrokenLinksPanel)}
        onRepairLinks={handleRepairLinks}
        isRepairingLinks={isRepairingLinks}
        onResetAllChanges={handleResetAllChanges}
        onDeleteElement={handleDeleteElement}
        selectModeEnabled={selectModeEnabled}
        onToggleSelectMode={() => setSelectModeEnabled(prev => !prev)}
        interactionMode={interactionMode}
        onInteractionModeChange={setInteractionMode}
      />

      {/* Main Layout */}
      <div className="flex-1 overflow-hidden relative">
        <PanelGroup direction="horizontal">
          {/* Left Sidebar - File Explorer */}
          {showLeftSidebar && (
            <>
              <Panel defaultSize={15} minSize={10} maxSize={25} className="bg-[#252526] border-r border-[#3e3e42]">
                <div className="p-3 h-full overflow-auto">
                  <h3 className="text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wider">Files</h3>
                  <div className="space-y-0.5">
                    {htmlFiles.map(f => (
                      <div
                        key={f.name}
                        onClick={() => handleFileChange(f.name)}
                        className={cn(
                          "cursor-pointer px-2 py-1.5 text-xs rounded transition-colors",
                          selectedFile === f.name
                            ? "bg-[#37373d] text-blue-400"
                            : "text-gray-300 hover:bg-[#2a2d2e]"
                        )}
                      >
                        {f.name}
                      </div>
                    ))}
                  </div>
                </div>
              </Panel>
              <PanelResizeHandle className="w-1 bg-[#3e3e42] hover:bg-blue-500 transition-colors" />
            </>
          )}

          {/* Center - Preview/Code */}
          <Panel className="bg-[#1e1e1e] flex flex-col">
            {viewMode === 'code' ? (
              // Code Only View
              <div className="flex-1 flex flex-col">
                <div className="flex items-center gap-2 px-3 py-2 bg-[#252526] border-b border-[#3e3e42]">
                  <button
                    onClick={() => setCodeTab('html')}
                    className={cn("px-3 py-1 text-xs rounded", codeTab === 'html' ? "bg-blue-600" : "bg-[#3e3e42]")}
                  >
                    HTML
                  </button>
                  <button
                    onClick={() => setCodeTab('css')}
                    className={cn("px-3 py-1 text-xs rounded", codeTab === 'css' ? "bg-blue-600" : "bg-[#3e3e42]")}
                  >
                    CSS
                  </button>
                  <div className="flex-1" />
                  <button
                    onClick={handleApplyCode}
                    className="px-3 py-1 text-xs bg-green-600 hover:bg-green-700 rounded flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Apply
                  </button>
                </div>
                <div className="flex-1">
                  <Suspense fallback={<div className="p-4">Loading editor...</div>}>
                    <MonacoEditor
                      ref={monacoRef}
                      value={codeTab === 'html' ? htmlCode : cssCode}
                      language={codeTab}
                      onChange={handleCodeChange}
                      minimap={false}
                      wordWrap="on"
                    />
                  </Suspense>
                </div>
              </div>
            ) : viewMode === 'split' ? (
              // Split View
              <PanelGroup direction="horizontal">
                <Panel defaultSize={50}>
                  <div className="h-full flex flex-col">
                    <div className="flex items-center gap-2 px-3 py-2 bg-[#252526] border-b border-[#3e3e42]">
                      <span className="text-xs text-gray-400">Code</span>
                    </div>
                    <div className="flex-1">
                      <Suspense fallback={<div className="p-4">Loading...</div>}>
                        <MonacoEditor
                          ref={monacoRef}
                          value={htmlCode}
                          language="html"
                          onChange={handleCodeChange}
                          minimap={false}
                        />
                      </Suspense>
                    </div>
                  </div>
                </Panel>
                <PanelResizeHandle className="w-1 bg-[#3e3e42] hover:bg-blue-500" />
                <Panel defaultSize={50}>
                  <div className="h-full flex justify-center bg-[#1e1e1e] overflow-auto p-4"
                    style={{ backgroundImage: 'radial-gradient(#333 1px, transparent 1px)', backgroundSize: '16px 16px' }}
                  >
                    <div className="bg-white shadow-xl" style={{ width: VIEWPORT_WIDTHS[viewportSize], minHeight: '100%' }}>
                      <iframe
                        ref={iframeRef}
                        data-preview
                        className="w-full h-full border-none"
                        title="웹페이지 미리보기"
                        onLoad={handleIframeLoad}
                      />
                    </div>
                  </div>
                </Panel>
              </PanelGroup>
            ) : (
              // Preview Only + Code Panel
              <div className="flex-1 flex flex-col">
                <div className="flex-1 flex justify-center bg-[#1e1e1e] overflow-auto p-6"
                  style={{ backgroundImage: 'radial-gradient(#333 1px, transparent 1px)', backgroundSize: '20px 20px' }}
                >
                  <div
                    ref={iframeWrapperRef}
                    className={cn(
                      "bg-white shadow-2xl transition-all duration-300 relative",
                      componentDrag.isDragging && "ring-2 ring-purple-500 ring-offset-2 ring-offset-gray-900"
                    )}
                    style={{
                      width: VIEWPORT_WIDTHS[viewportSize],
                      minHeight: viewportSize === 'desktop' ? '100%' : 'auto',
                      height: viewportSize === 'desktop' ? '100%' : 'auto'
                    }}
                    onDragOver={handleIframeDragOver}
                    onDrop={handleIframeDrop}
                    onDragLeave={() => setComponentDrag(prev => ({ ...prev, isDragging: prev.isDragging }))}
                  >
                    {!iframeLoaded && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
                        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                      </div>
                    )}
                    <iframe
                      ref={iframeRef}
                      data-preview
                      className="w-full h-full border-none bg-white"
                      title="웹페이지 미리보기"
                      onLoad={handleIframeLoad}
                    />
                    {/* 드래그 드롭 안내 오버레이 */}
                    {componentDrag.isDragging && (
                      <div className="absolute inset-0 flex items-center justify-center bg-purple-500/10 pointer-events-none z-20">
                        <div className="px-6 py-4 bg-purple-600 text-white rounded-lg shadow-lg text-center">
                          <Download className="w-8 h-8 mx-auto mb-2" />
                          <p className="text-sm font-medium">여기에 컴포넌트를 놓으세요</p>
                          <p className="text-xs text-purple-200 mt-1">{componentDrag.component?.name}</p>
                        </div>
                      </div>
                    )}
                    {/* 리사이즈 오버레이 */}
                    {resizeOverlayRect && selectedElement && interactionMode === 'edit' && (
                      <DragOverlay
                        targetRect={resizeOverlayRect}
                        onMove={handleOverlayMove}
                        onResize={handleOverlayResize}
                        onDelete={handleOverlayDelete}
                        onDuplicate={() => {}}
                        onReset={() => {
                          if (!selectedElement) return;
                          sendCommand({ type: 'update-style', selector: selectedElement.selector, property: 'width', value: '' });
                          sendCommand({ type: 'update-style', selector: selectedElement.selector, property: 'height', value: '' });
                          showNotification('success', '크기가 초기화되었습니다');
                        }}
                        isVisible={true}
                      />
                    )}
                  </div>
                </div>

                {/* 선택된 요소 코드 패널 */}
                {selectedElement && interactionMode === 'edit' && showCodePanel && (
                  <div className="h-48 border-t border-[#3e3e42] bg-[#1e1e1e] flex flex-col flex-shrink-0">
                    <div className="flex items-center px-3 py-1.5 bg-[#252526] border-b border-[#3e3e42]">
                      <Code2 className="w-3.5 h-3.5 text-blue-400 mr-2" />
                      <span className="text-xs text-gray-300">
                        &lt;{selectedElement.tagName}&gt; HTML
                      </span>
                      <span className="ml-2 text-[10px] text-gray-500 truncate max-w-[300px]">
                        {selectedElement.selector}
                      </span>
                      <div className="flex-1" />
                      <button
                        onClick={copyElementCode}
                        className="p-1 hover:bg-[#3e3e42] rounded transition"
                        title="코드 복사"
                      >
                        <Copy className="w-3 h-3 text-gray-400" />
                      </button>
                      <button
                        onClick={() => setShowCodePanel(false)}
                        className="p-1 hover:bg-[#3e3e42] rounded transition ml-1"
                        title="코드 패널 닫기"
                      >
                        <X className="w-3 h-3 text-gray-400" />
                      </button>
                    </div>
                    <pre className="flex-1 overflow-auto p-3 text-xs text-green-300 font-mono whitespace-pre-wrap">
                      {formatHtml(selectedElement.outerHTML)}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </Panel>

          {/* Right Panel - Property Editor (편집 모드에서만 표시) */}
          {interactionMode === 'edit' && showRightPanel && selectedElement && (
            <>
              <PanelResizeHandle className="w-1 bg-[#3e3e42] hover:bg-blue-500 transition-colors" />
              <Panel defaultSize={28} minSize={20} maxSize={50} className="bg-[#252526] overflow-hidden">
                <PropertyPanel
                  styles={selectedElement.styles}
                  onStyleChange={handleStyleChange}
                  onAIModify={handleAIModifyResult}
                  elementInfo={{
                    tagName: selectedElement.tagName,
                    className: selectedElement.className,
                    id: selectedElement.id,
                    selector: selectedElement.selector,
                    text: selectedElement.text,
                    outerHTML: selectedElement.outerHTML,
                    innerHTML: selectedElement.innerHTML
                  }}
                  onClose={() => {
                    setSelectedElement(null);
                    setShowRightPanel(false);
                  }}
                  onTextChange={handleTextChange}
                  onHtmlChange={handleHtmlChange}
                  onDeleteElement={handleDeleteElement}
                  onAttributeChange={handleAttributeChange}
                />
              </Panel>
            </>
          )}

          {/* Component Library Sidebar */}
          {showComponentLibrary && (
            <>
              <PanelResizeHandle className="w-1 bg-[#3e3e42] hover:bg-blue-500" />
              <Panel defaultSize={20} minSize={15} maxSize={30} className="bg-[#252526]">
                <ComponentLibrarySidebar
                  isOpen={showComponentLibrary}
                  onClose={() => setShowComponentLibrary(false)}
                  onDragStart={handleComponentDragStart}
                  onComponentSelect={(component: StoredComponent) => {
                    // 컴포넌트 선택 시 HTML 삽입
                    if (component.code) {
                      sendCommand({ type: 'insert-html', html: component.code });
                      showNotification('success', '컴포넌트 삽입됨');
                    }
                  }}
                  onEditComponent={() => {}}
                  taskId={taskId}
                />
              </Panel>
            </>
          )}

          {/* Skills Sidebar */}
          {showSkillsSidebar && (
            <>
              <PanelResizeHandle className="w-1 bg-[#3e3e42] hover:bg-blue-500" />
              <Panel defaultSize={20} minSize={15} maxSize={30} className="bg-[#252526]">
                <ExtractedSkillsSidebar
                  isOpen={showSkillsSidebar}
                  onClose={() => setShowSkillsSidebar(false)}
                  skills={extractedSkills}
                  onRegisterSkill={async (skill) => {
                    if (onSkillRegister) {
                      onSkillRegister(skill);
                    }
                    showNotification('success', '스킬 등록됨');
                  }}
                  onPreviewSkill={(skill) => {
                    if (skill.css && selectedElement) {
                      // CSS 적용 미리보기
                      const styles = skill.css.split(';').filter(s => s.trim());
                      styles.forEach(style => {
                        const [prop, val] = style.split(':').map(s => s.trim());
                        if (prop && val) {
                          handleStyleChange(prop, val);
                        }
                      });
                      showNotification('success', '스킬 미리보기 적용');
                    }
                  }}
                />
              </Panel>
            </>
          )}
        </PanelGroup>
      </div>

      {/* Footer Status Bar */}
      <div className="h-7 bg-[#007acc] text-white flex items-center px-4 text-xs justify-between">
        <div className="flex items-center gap-4">
          <span>{iframeLoaded ? 'Ready' : 'Loading...'}</span>
          {modifications.length > 0 && (
            <span className="text-yellow-200">{modifications.length} unsaved changes</span>
          )}
          {isSaving && <span className="flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> {saveRetryCount > 0 ? `Retrying (${saveRetryCount}/3)...` : 'Saving...'}</span>}
        </div>
        <div className="flex items-center gap-4">
          <span className="text-blue-200">{selectedFile}</span>
          <button onClick={handleDownloadZip} className="hover:underline flex items-center gap-1">
            <Download className="w-3 h-3" /> Download ZIP
          </button>
        </div>
      </div>

      {/* Export Dialog */}
      {showExportDialog && selectedElement && (
        <ComponentExportDialog
          isOpen={showExportDialog}
          onClose={() => setShowExportDialog(false)}
          html={selectedElement.outerHTML}
          css=""
          taskId={taskId}
          elementInfo={{
            tagName: selectedElement.tagName,
            className: selectedElement.className || '',
            id: selectedElement.id
          }}
          onSave={(result) => {
            showNotification('success', `컴포넌트 "${result.name}" 저장됨`);
            setShowExportDialog(false);
          }}
        />
      )}
    </div>
  );
}
