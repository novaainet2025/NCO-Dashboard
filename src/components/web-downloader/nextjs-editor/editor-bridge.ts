import { systemLogger } from '@/lib/logger';
/**
 * Editor Bridge Script
 * Injected into iframe for element selection and editing
 * This script enables visual editing capabilities in the preview iframe
 */

export const EDITOR_BRIDGE_SCRIPT = `
(function() {
  // Prevent multiple injections
  if (window.__NCO_EDITOR_BRIDGE__) return;
  window.__NCO_EDITOR_BRIDGE__ = true;

  let isEditMode = false;
  let selectedElement = null;
  let highlightOverlay = null;
  let hoverOverlay = null;

  // Create overlay elements
  function createOverlays() {
    // Selection highlight overlay
    highlightOverlay = document.createElement('div');
    highlightOverlay.id = '__nco-highlight-overlay__';
    highlightOverlay.style.cssText = \`
      position: fixed;
      pointer-events: none;
      border: 2px solid #3b82f6;
      background: rgba(59, 130, 246, 0.1);
      z-index: 999999;
      display: none;
      transition: all 0.1s ease;
    \`;
    document.body.appendChild(highlightOverlay);

    // Hover overlay
    hoverOverlay = document.createElement('div');
    hoverOverlay.id = '__nco-hover-overlay__';
    hoverOverlay.style.cssText = \`
      position: fixed;
      pointer-events: none;
      border: 1px dashed #94a3b8;
      background: rgba(148, 163, 184, 0.05);
      z-index: 999998;
      display: none;
    \`;
    document.body.appendChild(hoverOverlay);
  }

  // Get element selector
  function getSelector(el) {
    if (!el || el === document.body || el === document.documentElement) {
      return 'body';
    }

    const path = [];
    let current = el;

    while (current && current !== document.body) {
      let selector = current.tagName.toLowerCase();

      if (current.id) {
        selector += '#' + current.id;
        path.unshift(selector);
        break;
      }

      if (current.className && typeof current.className === 'string') {
        const classes = current.className.trim().split(/\\s+/).filter(c => c && !c.startsWith('__nco'));
        if (classes.length > 0) {
          selector += '.' + classes.slice(0, 2).join('.');
        }
      }

      const siblings = current.parentNode ? Array.from(current.parentNode.children).filter(c => c.tagName === current.tagName) : [];
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += ':nth-of-type(' + index + ')';
      }

      path.unshift(selector);
      current = current.parentNode;
    }

    return path.join(' > ') || 'body';
  }

  // Get computed styles
  function getComputedStylesObject(el) {
    const computed = window.getComputedStyle(el);
    const styles = {};
    const importantProps = [
      'width', 'height', 'margin', 'padding', 'display', 'position',
      'top', 'right', 'bottom', 'left', 'flex', 'grid', 'gap',
      'color', 'background', 'backgroundColor', 'font-size', 'fontFamily',
      'fontWeight', 'lineHeight', 'textAlign', 'border', 'borderRadius',
      'boxShadow', 'opacity', 'transform', 'transition', 'animation',
      'overflow', 'zIndex', 'cursor'
    ];
    importantProps.forEach(prop => {
      const value = computed.getPropertyValue(prop);
      if (value) styles[prop] = value;
    });
    return styles;
  }

  // Get element info
  function getElementInfo(el) {
    const rect = el.getBoundingClientRect();
    return {
      selector: getSelector(el),
      tagName: el.tagName.toLowerCase(),
      className: el.className || '',
      id: el.id || '',
      text: el.textContent?.slice(0, 100) || '',
      innerHTML: el.innerHTML?.slice(0, 500) || '',
      outerHTML: el.outerHTML?.slice(0, 1000) || '',
      styles: getComputedStylesObject(el),
      rect: {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height
      },
      path: getSelector(el).split(' > ')
    };
  }

  // Update overlay position
  function updateOverlay(overlay, el) {
    if (!el) {
      overlay.style.display = 'none';
      return;
    }
    const rect = el.getBoundingClientRect();
    overlay.style.display = 'block';
    overlay.style.left = rect.left + 'px';
    overlay.style.top = rect.top + 'px';
    overlay.style.width = rect.width + 'px';
    overlay.style.height = rect.height + 'px';
  }

  // Handle click in edit mode
  function handleClick(e) {
    if (!isEditMode) return;

    // Ignore clicks on overlay elements
    if (e.target.id?.startsWith('__nco-')) return;

    e.preventDefault();
    e.stopPropagation();

    selectedElement = e.target;
    updateOverlay(highlightOverlay, selectedElement);

    // Send selected element info to parent
    window.parent.postMessage({
      type: 'element-selected',
      element: getElementInfo(selectedElement)
    }, '*');
  }

  // Handle hover in edit mode
  function handleMouseMove(e) {
    if (!isEditMode) return;
    if (e.target.id?.startsWith('__nco-')) return;

    updateOverlay(hoverOverlay, e.target);
  }

  // Handle mouse leave
  function handleMouseLeave() {
    if (hoverOverlay) {
      hoverOverlay.style.display = 'none';
    }
  }

  // Update element style
  function updateStyle(selector, property, value) {
    const el = document.querySelector(selector);
    if (!el) return { success: false, error: 'Element not found' };

    const previousValue = el.style.getPropertyValue(property);
    el.style.setProperty(property, value);

    return {
      success: true,
      previousValue,
      element: getElementInfo(el)
    };
  }

  // Update element text
  function updateText(selector, newText) {
    const el = document.querySelector(selector);
    if (!el) return { success: false, error: 'Element not found' };

    const previousText = el.textContent;
    el.textContent = newText;

    return {
      success: true,
      previousText,
      element: getElementInfo(el)
    };
  }

  // Apply animation
  function applyAnimation(selector, animationCss, keyframes) {
    const el = document.querySelector(selector);
    if (!el) return { success: false, error: 'Element not found' };

    // Inject keyframes if not exists
    if (keyframes) {
      const styleId = '__nco-animation-keyframes__';
      let styleEl = document.getElementById(styleId);
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = styleId;
        document.head.appendChild(styleEl);
      }
      if (!styleEl.textContent.includes(keyframes)) {
        styleEl.textContent += keyframes + '\\n';
      }
    }

    const previousAnimation = el.style.animation;
    el.style.animation = animationCss;

    return {
      success: true,
      previousAnimation,
      element: getElementInfo(el)
    };
  }

  // Get current HTML
  function getHtml() {
    return document.documentElement.outerHTML;
  }

  // Restore HTML (for undo)
  function restoreHtml(html) {
    document.open();
    document.write(html);
    document.close();
    // Re-inject the bridge script
    setTimeout(() => {
      createOverlays();
      setupListeners();
    }, 100);
    return { success: true };
  }

  // Message handler
  function handleMessage(event) {
    const data = event.data;
    if (!data || !data.type) return;

    let result;

    switch (data.type) {
      case 'enable-edit-mode':
        isEditMode = true;
        document.body.style.cursor = 'crosshair';
        result = { success: true, mode: 'edit' };
        break;

      case 'disable-edit-mode':
        isEditMode = false;
        document.body.style.cursor = '';
        selectedElement = null;
        if (highlightOverlay) highlightOverlay.style.display = 'none';
        if (hoverOverlay) hoverOverlay.style.display = 'none';
        result = { success: true, mode: 'view' };
        break;

      case 'update-style':
        result = updateStyle(data.selector, data.property, data.value);
        break;

      case 'update-text':
        result = updateText(data.selector, data.newText);
        break;

      case 'apply-animation':
        result = applyAnimation(data.selector, data.animationCss, data.keyframes);
        break;

      case 'get-html':
        result = { success: true, html: getHtml() };
        break;

      case 'restore-html':
        result = restoreHtml(data.html);
        break;

      case 'get-element':
        const el = document.querySelector(data.selector);
        result = el ? { success: true, element: getElementInfo(el) } : { success: false, error: 'Element not found' };
        break;

      case 'select-element':
        const targetEl = document.querySelector(data.selector);
        if (targetEl) {
          selectedElement = targetEl;
          updateOverlay(highlightOverlay, selectedElement);
          result = { success: true, element: getElementInfo(targetEl) };
        } else {
          result = { success: false, error: 'Element not found' };
        }
        break;

      default:
        return;
    }

    // Send response
    if (result) {
      window.parent.postMessage({
        type: data.type + '-response',
        ...result
      }, '*');
    }
  }

  // Setup event listeners
  function setupListeners() {
    document.addEventListener('click', handleClick, true);
    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('mouseleave', handleMouseLeave, true);
    window.addEventListener('message', handleMessage);
  }

  // Initialize
  createOverlays();
  setupListeners();

  // Notify parent that bridge is ready
  window.parent.postMessage({ type: 'editor-bridge-ready' }, '*');

  systemLogger.info('[NCO Editor Bridge] Initialized');
})();
`;

/**
 * Injects the editor bridge script into an iframe
 */
export function injectEditorBridge(iframe: HTMLIFrameElement): boolean {
  try {
    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) return false;

    // Check if already injected
    if (iframeDoc.getElementById('__nco-editor-bridge-script__')) {
      return true;
    }

    const script = iframeDoc.createElement('script');
    script.id = '__nco-editor-bridge-script__';
    script.textContent = EDITOR_BRIDGE_SCRIPT;
    iframeDoc.body.appendChild(script);

    return true;
  } catch (e) {
    // Cross-origin iframe - use postMessage fallback
    systemLogger.warn('[NCO Editor Bridge] Cannot inject directly, using postMessage');
    return false;
  }
}
