/**
 * Vibe Editor Bridge Script
 *
 * Injected into WebContainer iframe for element selection and visual editing.
 * Enables click-to-select elements and live CSS/text modification.
 *
 * Based on: src/components/web-downloader/nextjs-editor/editor-bridge.ts
 */

import type { VibeElementInfo, VibeComputedStyles } from '@/stores/vibe-store';
import { vibeLogger } from '../logger';
import { VIBE_DOM_MAPPER_LOGIC } from './vibe-dom-mapper';

export const VIBE_EDITOR_BRIDGE_SCRIPT = `
(function() {
  // Prevent multiple injections
  if (window.__VIBE_EDITOR_BRIDGE__) return;
  window.__VIBE_EDITOR_BRIDGE__ = true;

  ${VIBE_DOM_MAPPER_LOGIC}

  let isEditMode = false;
  let selectedElement = null;
  let lastSelectedSelector = null; // For re-selection after HMR
  let highlightOverlay = null;
  let hoverOverlay = null;
  let labelOverlay = null;

  // Create overlay elements
  function createOverlays() {
    // Selection highlight overlay (blue)
    highlightOverlay = document.createElement('div');
    highlightOverlay.id = '__vibe-highlight-overlay__';
    highlightOverlay.style.cssText = \`
      position: fixed;
      pointer-events: none;
      border: 2px solid #3b82f6;
      background: rgba(59, 130, 246, 0.1);
      z-index: 999999;
      display: none;
      transition: all 0.15s ease;
      box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.3);
    \`;
    document.body.appendChild(highlightOverlay);

    // Hover overlay (gray dashed)
    hoverOverlay = document.createElement('div');
    hoverOverlay.id = '__vibe-hover-overlay__';
    hoverOverlay.style.cssText = \`
      position: fixed;
      pointer-events: none;
      border: 1px dashed #94a3b8;
      background: rgba(148, 163, 184, 0.05);
      z-index: 999998;
      display: none;
      transition: all 0.1s ease;
    \`;
    document.body.appendChild(hoverOverlay);

    // Element label overlay
    labelOverlay = document.createElement('div');
    labelOverlay.id = '__vibe-label-overlay__';
    labelOverlay.style.cssText = \`
      position: fixed;
      pointer-events: none;
      background: #3b82f6;
      color: white;
      font-size: 11px;
      font-family: ui-monospace, monospace;
      padding: 2px 6px;
      border-radius: 2px;
      z-index: 1000000;
      display: none;
      white-space: nowrap;
    \`;
    document.body.appendChild(labelOverlay);
  }

  // Get CSS selector for element
  function getSelector(el) {
    if (!el || el === document.body || el === document.documentElement) {
      return 'body';
    }

    const path = [];
    let current = el;

    while (current && current !== document.body) {
      let selector = current.tagName.toLowerCase();

      if (current.id && !current.id.startsWith('__vibe')) {
        selector += '#' + CSS.escape(current.id);
        path.unshift(selector);
        break;
      }

      if (current.className && typeof current.className === 'string') {
        const classes = current.className.trim().split(/\\s+/)
          .filter(c => c && !c.startsWith('__vibe'));
        if (classes.length > 0) {
          selector += '.' + classes.slice(0, 2).map(c => CSS.escape(c)).join('.');
        }
      }

      const siblings = current.parentNode
        ? Array.from(current.parentNode.children).filter(c => c.tagName === current.tagName)
        : [];
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += ':nth-of-type(' + index + ')';
      }

      path.unshift(selector);
      current = current.parentNode;
    }

    return path.join(' > ') || 'body';
  }

  // Get computed styles object
  function getComputedStylesObject(el) {
    const computed = window.getComputedStyle(el);
    const styles = {};
    const props = [
      // Layout
      'display', 'position', 'width', 'height',
      'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
      'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
      // Typography
      'color', 'fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'textAlign', 'letterSpacing',
      // Visual
      'backgroundColor', 'background', 'border', 'borderWidth', 'borderColor', 'borderStyle',
      'borderRadius', 'boxShadow', 'opacity',
      // Flex/Grid
      'flexDirection', 'justifyContent', 'alignItems', 'gap',
      // Transform
      'transform', 'transition',
      // Other
      'cursor', 'overflow', 'zIndex'
    ];

    props.forEach(prop => {
      const value = computed.getPropertyValue(prop.replace(/([A-Z])/g, '-$1').toLowerCase());
      if (value && value !== 'none' && value !== 'normal' && value !== 'auto') {
        styles[prop] = value;
      }
    });

    return styles;
  }

  // Get element info
  function getElementInfo(el) {
    if (!el) return null;

    const rect = el.getBoundingClientRect();
    const selector = getSelector(el);

    // Try to detect React/Vue component name
    let componentName = null;
    if (el._reactRootContainer || el.__reactFiber$) {
      const fiber = el.__reactFiber$ || Object.keys(el).find(k => k.startsWith('__reactFiber'))?.slice(0);
      if (fiber && el[fiber]?.type?.name) {
        componentName = el[fiber].type.name;
      }
    }

    // Read source location from data-vibe-source attribute
    let sourceLocation = null;
    const vibeSource = el.getAttribute('data-vibe-source');
    if (vibeSource) {
      const lastColon = vibeSource.lastIndexOf(':');
      const rest = vibeSource.substring(0, lastColon);
      const secondLastColon = rest.lastIndexOf(':');
      if (lastColon !== -1 && secondLastColon !== -1) {
        sourceLocation = {
          file: rest.substring(0, secondLastColon),
          line: parseInt(rest.substring(secondLastColon + 1), 10),
          column: parseInt(vibeSource.substring(lastColon + 1), 10)
        };
      }
    }
    // Walk up to find source if element itself doesn't have it
    if (!sourceLocation) {
      let parent = el.parentElement;
      let depth = 0;
      while (parent && depth < 5) {
        const parentSource = parent.getAttribute('data-vibe-source');
        if (parentSource) {
          const lc = parentSource.lastIndexOf(':');
          const r = parentSource.substring(0, lc);
          const slc = r.lastIndexOf(':');
          if (lc !== -1 && slc !== -1) {
            sourceLocation = {
              file: r.substring(0, slc),
              line: parseInt(r.substring(slc + 1), 10),
              column: parseInt(parentSource.substring(lc + 1), 10)
            };
          }
          break;
        }
        parent = parent.parentElement;
        depth++;
      }
    }

    return {
      selector: selector,
      tagName: el.tagName.toLowerCase(),
      className: typeof el.className === 'string' ? el.className : '',
      id: el.id || '',
      text: (el.textContent || '').slice(0, 100).trim(),
      innerHTML: (el.innerHTML || '').slice(0, 500),
      outerHTML: (el.outerHTML || '').slice(0, 1000),
      styles: getComputedStylesObject(el),
      rect: {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height
      },
      path: selector.split(' > '),
      componentName: componentName,
      sourceLocation: sourceLocation,
      boxModel: getBoxModel(el),
      props: extractReactProps(el),
      tailwindClasses: (function() {
        var cls = typeof el.className === 'string' ? el.className : '';
        var classes = cls.split(/\\s+/).filter(Boolean);
        var categories = { layout: [], spacing: [], typography: [], colors: [], effects: [], responsive: [], other: [] };
        classes.forEach(function(c) {
          if (/^(flex|grid|block|inline|hidden|relative|absolute|fixed|sticky)/.test(c) || /^(items-|justify-|self-|place-|order-)/.test(c)) categories.layout.push(c);
          else if (/^(p[xytblr]?-|m[xytblr]?-|gap-|space-)/.test(c)) categories.spacing.push(c);
          else if (/^(text-|font-|leading-|tracking-|line-|truncate|uppercase|lowercase|capitalize|italic|underline)/.test(c)) categories.typography.push(c);
          else if (/^(bg-|text-|border-|ring-|from-|to-|via-)/.test(c) && !/^(text-(xs|sm|base|lg|xl|[2-9]))/.test(c)) categories.colors.push(c);
          else if (/^(shadow|rounded|opacity-|blur|backdrop|transition|duration|ease|animate|transform|scale|rotate|translate|hover:|focus:|active:)/.test(c)) categories.effects.push(c);
          else if (/^(sm:|md:|lg:|xl:|2xl:)/.test(c)) categories.responsive.push(c);
          else categories.other.push(c);
        });
        return categories;
      })()
    };
  }

  // Extract React component props from Fiber
  function extractReactProps(el) {
    try {
      const fiberKey = Object.keys(el).find(function(k) { return k.startsWith('__reactFiber$'); });
      if (!fiberKey) return [];
      var fiber = el[fiberKey];
      var memoizedProps = fiber && fiber.memoizedProps;
      if (!memoizedProps || typeof memoizedProps !== 'object') return [];
      var props = [];
      var keys = Object.keys(memoizedProps);
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (key === 'children' || key.startsWith('__')) continue;
        var val = memoizedProps[key];
        var type = typeof val;
        var propType = type === 'string' ? 'string' : type === 'number' ? 'number' : type === 'boolean' ? 'boolean' : 'unknown';
        props.push({
          name: key,
          value: String(val),
          type: propType,
          isEditable: type === 'string' || type === 'number' || type === 'boolean'
        });
      }
      return props;
    } catch (e) {
      return [];
    }
  }

  // Get box model info for an element
  function getBoxModel(el) {
    const cs = getComputedStyle(el);
    return {
      margin: {
        top: parseFloat(cs.marginTop) || 0,
        right: parseFloat(cs.marginRight) || 0,
        bottom: parseFloat(cs.marginBottom) || 0,
        left: parseFloat(cs.marginLeft) || 0,
      },
      padding: {
        top: parseFloat(cs.paddingTop) || 0,
        right: parseFloat(cs.paddingRight) || 0,
        bottom: parseFloat(cs.paddingBottom) || 0,
        left: parseFloat(cs.paddingLeft) || 0,
      },
      border: {
        top: parseFloat(cs.borderTopWidth) || 0,
        right: parseFloat(cs.borderRightWidth) || 0,
        bottom: parseFloat(cs.borderBottomWidth) || 0,
        left: parseFloat(cs.borderLeftWidth) || 0,
      },
      content: {
        width: el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0),
        height: el.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0),
      }
    };
  }

  // ============================================================
  // Drag & Drop Support
  // ============================================================
  let dragState = null;
  let dragOverlay = null;
  let dropIndicator = null;

  function initDragOverlays() {
    if (!dragOverlay) {
      dragOverlay = document.createElement('div');
      dragOverlay.id = '__vibe-drag-overlay__';
      dragOverlay.style.cssText = 'position:fixed;pointer-events:none;border:2px dashed #8b5cf6;background:rgba(139,92,246,0.08);z-index:99998;display:none;';
      document.body.appendChild(dragOverlay);
    }
    if (!dropIndicator) {
      dropIndicator = document.createElement('div');
      dropIndicator.id = '__vibe-drop-indicator__';
      dropIndicator.style.cssText = 'position:fixed;pointer-events:none;background:#8b5cf6;z-index:99999;display:none;';
      document.body.appendChild(dropIndicator);
    }
  }

  function detectMoveMode(el) {
    const cs = getComputedStyle(el);
    return (cs.position === 'absolute' || cs.position === 'fixed') ? 'absolute' : 'layout';
  }

  function findDropTarget(x, y, draggedEl) {
    const elements = document.elementsFromPoint(x, y);
    for (const el of elements) {
      if (el === draggedEl || el.id?.startsWith('__vibe-') || el === dragOverlay || el === dropIndicator) continue;
      if (el.tagName === 'HTML' || el.tagName === 'BODY') continue;
      const rect = el.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      return {
        element: el,
        selector: getSelector(el),
        position: y < midY ? 'before' : 'after',
        rect: rect,
        sourceLocation: (() => {
          const src = el.getAttribute('data-vibe-source');
          if (!src) return null;
          const lc = src.lastIndexOf(':');
          const r = src.substring(0, lc);
          const slc = r.lastIndexOf(':');
          if (lc === -1 || slc === -1) return null;
          return { file: r.substring(0, slc), line: parseInt(r.substring(slc + 1), 10), column: parseInt(src.substring(lc + 1), 10) };
        })()
      };
    }
    return null;
  }

  function handleDragStart(e) {
    if (!isEditMode || !selectedElement) return;
    e.preventDefault();
    initDragOverlays();
    const rect = selectedElement.getBoundingClientRect();
    dragState = {
      element: selectedElement,
      startX: e.clientX,
      startY: e.clientY,
      originalRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
      mode: detectMoveMode(selectedElement),
      isDragging: false,
    };
    document.addEventListener('mousemove', handleDragMove);
    document.addEventListener('mouseup', handleDragEnd);
  }

  function handleDragMove(e) {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;

    // Require min 5px movement to start drag
    if (!dragState.isDragging && Math.abs(dx) + Math.abs(dy) < 5) return;
    dragState.isDragging = true;

    // Show drag overlay at new position
    dragOverlay.style.display = 'block';
    dragOverlay.style.left = (dragState.originalRect.x + dx) + 'px';
    dragOverlay.style.top = (dragState.originalRect.y + dy) + 'px';
    dragOverlay.style.width = dragState.originalRect.width + 'px';
    dragOverlay.style.height = dragState.originalRect.height + 'px';

    if (dragState.mode === 'layout') {
      // Show drop indicator
      const target = findDropTarget(e.clientX, e.clientY, dragState.element);
      if (target) {
        dropIndicator.style.display = 'block';
        dropIndicator.style.left = target.rect.left + 'px';
        dropIndicator.style.width = target.rect.width + 'px';
        dropIndicator.style.height = '2px';
        dropIndicator.style.top = (target.position === 'before' ? target.rect.top : target.rect.bottom) + 'px';
      } else {
        dropIndicator.style.display = 'none';
      }
    }

    // Notify parent of drag state
    window.parent.postMessage({
      type: 'vibe-drag-move',
      deltaX: dx,
      deltaY: dy,
      mode: dragState.mode,
    }, '*');
  }

  function handleDragEnd(e) {
    document.removeEventListener('mousemove', handleDragMove);
    document.removeEventListener('mouseup', handleDragEnd);

    if (dragOverlay) dragOverlay.style.display = 'none';
    if (dropIndicator) dropIndicator.style.display = 'none';

    if (!dragState || !dragState.isDragging) {
      dragState = null;
      return;
    }

    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const srcInfo = getElementInfo(dragState.element);

    if (dragState.mode === 'layout') {
      const target = findDropTarget(e.clientX, e.clientY, dragState.element);
      if (target && target.sourceLocation && srcInfo?.sourceLocation) {
        window.parent.postMessage({
          type: 'vibe-element-moved',
          source: srcInfo.sourceLocation,
          target: target.sourceLocation,
          position: target.position,
          targetSelector: target.selector,
          sourceFile: srcInfo.sourceLocation.file,
          sourceLine: srcInfo.sourceLocation.line,
          sourceColumn: srcInfo.sourceLocation.column || 0,
          targetFile: target.sourceLocation.file,
          targetLine: target.sourceLocation.line,
          targetColumn: target.sourceLocation.column || 0,
        }, '*');
      }
    } else {
      // Absolute positioning
      if (srcInfo?.sourceLocation) {
        window.parent.postMessage({
          type: 'vibe-element-positioned',
          source: srcInfo.sourceLocation,
          top: Math.round(dragState.originalRect.y + dy),
          left: Math.round(dragState.originalRect.x + dx),
          deltaX: dx,
          deltaY: dy,
        }, '*');
      }
    }

    dragState = null;
  }

  // Update overlay position
  function updateOverlay(overlay, el, showLabel = false) {
    if (!el || !overlay) {
      if (overlay) overlay.style.display = 'none';
      if (labelOverlay && showLabel) labelOverlay.style.display = 'none';
      return;
    }

    const rect = el.getBoundingClientRect();
    overlay.style.display = 'block';
    overlay.style.left = rect.left + 'px';
    overlay.style.top = rect.top + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';

    // Show label for selection
    if (showLabel && labelOverlay) {
      const tagName = el.tagName.toLowerCase();
      const className = el.className && typeof el.className === 'string'
        ? '.' + el.className.split(' ').filter(c => c && !c.startsWith('__vibe')).slice(0, 1).join('.')
        : '';
      labelOverlay.textContent = tagName + className;
      labelOverlay.style.display = 'block';
      labelOverlay.style.left = rect.left + 'px';
      labelOverlay.style.top = Math.max(0, rect.top - 20) + 'px';
    }
  }

  // Handle click in edit mode
  function handleClick(e) {
    if (!isEditMode) return;

    // Ignore clicks on overlay elements
    if (e.target.id?.startsWith('__vibe')) return;

    e.preventDefault();
    e.stopPropagation();

    selectedElement = e.target;
    lastSelectedSelector = getSelector(selectedElement);
    updateOverlay(highlightOverlay, selectedElement, true);

    // Send selected element info to parent
    const info = getElementInfo(selectedElement);
    if (e.shiftKey) {
      // Shift+Click: multi-select toggle
      window.parent.postMessage({
        type: 'vibe-element-shift-click',
        element: info
      }, '*');
    } else {
      window.parent.postMessage({
        type: 'vibe-element-selected',
        element: info
      }, '*');
    }
  }

  // Handle hover in edit mode
  function handleMouseMove(e) {
    if (!isEditMode) return;
    if (e.target.id?.startsWith('__vibe')) return;
    if (e.target === selectedElement) {
      hoverOverlay.style.display = 'none';
      return;
    }

    updateOverlay(hoverOverlay, e.target);

    // Send hover info to parent (throttled)
    if (!handleMouseMove._lastSend || Date.now() - handleMouseMove._lastSend > 50) {
      handleMouseMove._lastSend = Date.now();
      window.parent.postMessage({
        type: 'vibe-element-hovered',
        element: getElementInfo(e.target)
      }, '*');
    }
  }

  // Handle mouse leave
  function handleMouseLeave() {
    if (hoverOverlay) hoverOverlay.style.display = 'none';
    window.parent.postMessage({ type: 'vibe-element-unhovered' }, '*');
  }

  // Update element style (live preview)
  function updateStyle(selector, property, value) {
    const el = document.querySelector(selector);
    if (!el) return { success: false, error: 'Element not found: ' + selector };

    const cssProperty = property.replace(/([A-Z])/g, '-$1').toLowerCase();
    const previousValue = el.style.getPropertyValue(cssProperty) ||
                          window.getComputedStyle(el).getPropertyValue(cssProperty);

    el.style.setProperty(cssProperty, value);

    // Update overlay if this is selected element
    if (selectedElement === el) {
      updateOverlay(highlightOverlay, el, true);
    }

    return {
      success: true,
      previousValue,
      element: getElementInfo(el)
    };
  }

  // Update element text
  function updateText(selector, newText) {
    const el = document.querySelector(selector);
    if (!el) return { success: false, error: 'Element not found: ' + selector };

    const previousText = el.textContent;

    // If element has only text content (no child elements), update directly
    if (el.children.length === 0) {
      el.textContent = newText;
    } else {
      // Find first text node
      const textNode = Array.from(el.childNodes).find(n => n.nodeType === Node.TEXT_NODE);
      if (textNode) {
        textNode.textContent = newText;
      } else {
        el.prepend(document.createTextNode(newText));
      }
    }

    return {
      success: true,
      previousText,
      element: getElementInfo(el)
    };
  }

  // Build React component tree from Fiber
  function buildComponentTree() {
    try {
      var rootEl = document.getElementById('root') || document.getElementById('__next') || document.getElementById('app');
      if (!rootEl) return [];

      // Find React fiber root
      var fiberKey = Object.keys(rootEl).find(function(k) {
        return k.startsWith('__reactFiber') || k.startsWith('__reactInternalInstance');
      });
      if (!fiberKey) return [];

      var rootFiber = rootEl[fiberKey];
      if (!rootFiber) return [];

      function traverseFiber(fiber, depth) {
        if (!fiber || depth > 20) return [];
        var nodes = [];
        var current = fiber;

        while (current) {
          if (typeof current.type === 'function' && current.type.name) {
            var sourceFile = null;
            var sourceLine = null;
            // Try React dev tools debug source
            if (current._debugSource) {
              sourceFile = current._debugSource.fileName;
              sourceLine = current._debugSource.lineNumber;
            }
            // Try data-vibe-source on the DOM node
            if (!sourceFile && current.stateNode && current.stateNode.getAttribute) {
              var vs = current.stateNode.getAttribute('data-vibe-source');
              if (vs) {
                var parts = vs.split(':');
                if (parts.length >= 3) {
                  sourceFile = parts.slice(0, -2).join(':');
                  sourceLine = parseInt(parts[parts.length - 2]);
                }
              }
            }

            var childNodes = current.child ? traverseFiber(current.child, depth + 1) : [];

            // Count DOM elements
            var domCount = 0;
            var countFiber = current.child;
            while (countFiber) {
              if (typeof countFiber.type === 'string') domCount++;
              countFiber = countFiber.sibling;
            }

            nodes.push({
              name: current.type.displayName || current.type.name,
              file: sourceFile || null,
              line: sourceLine || null,
              props: current.memoizedProps ? Object.keys(current.memoizedProps).filter(function(k) { return k !== 'children'; }) : [],
              children: childNodes,
              domElements: domCount,
              isSelected: false
            });
          } else if (current.child) {
            // Non-component fiber (host elements) - traverse children
            var innerNodes = traverseFiber(current.child, depth + 1);
            nodes = nodes.concat(innerNodes);
          }
          current = current.sibling;
        }
        return nodes;
      }

      return traverseFiber(rootFiber.child || rootFiber, 0);
    } catch (e) {
      vibeLogger.warn('[Vibe Editor Bridge] buildComponentTree error:', e);
      return [];
    }
  }

  // Re-select element after HMR update
  function reselectElement() {
    if (lastSelectedSelector && isEditMode) {
      const el = document.querySelector(lastSelectedSelector);
      if (el) {
        selectedElement = el;
        updateOverlay(highlightOverlay, el, true);
        window.parent.postMessage({
          type: 'vibe-element-selected',
          element: getElementInfo(el)
        }, '*');
      }
    }
  }

  // Message handler
  function handleMessage(event) {
    const data = event.data;
    if (!data || !data.type || !data.type.startsWith('vibe-')) return;

    let result;

    switch (data.type) {
      case 'vibe-enable-edit-mode':
        isEditMode = true;
        document.body.style.cursor = 'crosshair';
        reselectElement();
        result = { success: true, mode: 'edit' };
        break;

      case 'vibe-disable-edit-mode':
        isEditMode = false;
        document.body.style.cursor = '';
        selectedElement = null;
        if (highlightOverlay) highlightOverlay.style.display = 'none';
        if (hoverOverlay) hoverOverlay.style.display = 'none';
        if (labelOverlay) labelOverlay.style.display = 'none';
        result = { success: true, mode: 'view' };
        break;

      case 'vibe-update-style':
        result = updateStyle(data.selector, data.property, data.value);
        break;

      case 'vibe-update-text':
        result = updateText(data.selector, data.newText);
        break;

      case 'vibe-get-element':
        const el = document.querySelector(data.selector);
        result = el
          ? { success: true, element: getElementInfo(el) }
          : { success: false, error: 'Element not found' };
        break;

      case 'vibe-select-element':
        const targetEl = document.querySelector(data.selector);
        if (targetEl) {
          selectedElement = targetEl;
          lastSelectedSelector = data.selector;
          updateOverlay(highlightOverlay, targetEl, true);
          result = { success: true, element: getElementInfo(targetEl) };
        } else {
          result = { success: false, error: 'Element not found' };
        }
        break;

      case 'vibe-clear-selection':
        selectedElement = null;
        lastSelectedSelector = null;
        if (highlightOverlay) highlightOverlay.style.display = 'none';
        if (labelOverlay) labelOverlay.style.display = 'none';
        result = { success: true };
        break;

      case 'vibe-get-html':
        result = { success: true, html: document.documentElement.outerHTML };
        break;

      case 'vibe-hmr-update':
        // HMR update notification - try to re-select element
        setTimeout(reselectElement, 100);
        result = { success: true };
        break;

      case 'vibe-get-component-tree':
        // Build robust layer tree using VibeDOMMapper
        result = { success: true, tree: VibeDOMMapper.buildLayerTree() };
        break;

      case 'vibe-highlight-component': {
        // Highlight all DOM elements belonging to a React component
        const compName = data.componentName;
        const elements = document.querySelectorAll('[data-vibe-source]');
        let found = false;
        for (const el of elements) {
          const src = el.getAttribute('data-vibe-source') || '';
          if (src.includes(compName)) {
            updateOverlay(hoverOverlay, el, false);
            found = true;
            break;
          }
        }
        if (!found && hoverOverlay) hoverOverlay.style.display = 'none';
        result = { success: found };
        break;
      }

      case 'vibe-get-boxmodel': {
        // Return box model data for a specific element
        const bmEl = data.selector ? document.querySelector(data.selector) : selectedElement;
        result = bmEl ? { success: true, boxModel: getBoxModel(bmEl) } : { success: false, error: 'No element' };
        break;
      }

      default:
        return;
    }

    // Send response
    if (result) {
      window.parent.postMessage({
        type: data.type + '-response',
        requestId: data.requestId,
        ...result
      }, '*');
    }
  }

  // Mousedown handler for drag initiation (only on already-selected elements)
  function handleMouseDown(e) {
    if (!isEditMode || !selectedElement) return;
    // Check if mousedown is on the selected element
    if (selectedElement.contains(e.target) || selectedElement === e.target) {
      handleDragStart(e);
    }
  }

  // Setup event listeners
  function setupListeners() {
    document.addEventListener('click', handleClick, true);
    document.addEventListener('mousedown', handleMouseDown, true);
    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('mouseleave', handleMouseLeave, true);
    window.addEventListener('message', handleMessage);

    // Listen for Vite HMR updates
    if (window.__vite_plugin_react_preamble_installed__) {
      const originalHMR = window.__vite_plugin_react_preamble_installed__;
      // Vite will trigger full reload or update, we just need to re-select
    }
  }

  // Initialize
  function init() {
    createOverlays();
    setupListeners();

    // Notify parent that bridge is ready
    window.parent.postMessage({ type: 'vibe-editor-bridge-ready' }, '*');
    vibeLogger.info('[Vibe Editor Bridge] Initialized');

    // Extract and send layer tree after initial render
    setTimeout(function extractAndSendLayerTree() {
      try {
        const tree = VibeDOMMapper.buildLayerTree();
        if (tree && tree.length > 0) {
          window.parent.postMessage({ type: 'vibe-component-tree', tree: tree }, '*');
        }
      } catch (e) {
        vibeLogger.warn('[Vibe Editor Bridge] Layer tree extraction failed:', e);
      }
    }, 2000);
  }

  // Wait for DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
`;

/**
 * Injects the Vibe editor bridge script into an iframe
 */
export function injectVibeEditorBridge(iframe: HTMLIFrameElement): boolean {
  try {
    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) {
      vibeLogger.warn('[Vibe Editor Bridge] Cannot access iframe document');
      return false;
    }

    // Check if already injected
    if (iframeDoc.getElementById('__vibe-editor-bridge-script__')) {
      return true;
    }

    const script = iframeDoc.createElement('script');
    script.id = '__vibe-editor-bridge-script__';
    script.textContent = VIBE_EDITOR_BRIDGE_SCRIPT;

    // Append to body or head
    const target = iframeDoc.body || iframeDoc.head || iframeDoc.documentElement;
    target.appendChild(script);

    vibeLogger.debug('[Vibe Editor Bridge] Script injected successfully');
    return true;
  } catch (e) {
    vibeLogger.warn('[Vibe Editor Bridge] Cannot inject directly (cross-origin):', e);
    return false;
  }
}

/**
 * Send message to iframe editor bridge
 */
export function sendToVibeEditorBridge(
  iframe: HTMLIFrameElement,
  message: {
    type: string;
    selector?: string;
    property?: string;
    value?: string;
    newText?: string;
    requestId?: string;
    componentName?: string;
  }
): void {
  try {
    const iframeWindow = iframe.contentWindow;
    if (iframeWindow) {
      iframeWindow.postMessage(message, '*');
    }
  } catch (e) {
    vibeLogger.error('[Vibe Editor Bridge] Failed to send message:', e);
  }
}

/**
 * Parse CSS property to camelCase
 */
export function cssToCamelCase(property: string): string {
  return property.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * Parse camelCase to CSS property
 */
export function camelCaseToCss(property: string): string {
  return property.replace(/([A-Z])/g, '-$1').toLowerCase();
}

export type { VibeElementInfo, VibeComputedStyles };
