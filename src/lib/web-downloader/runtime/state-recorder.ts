/**
 * State Recorder
 *
 * Captures interactive states (hover, focus) and animations for components.
 * Uses Playwright's ElementHandle to trigger states and compare computed styles.
 *
 * Key Features:
 * - Hover state detection via style comparison
 * - Focus state detection
 * - CSS transition/animation detection
 * - Keyframe extraction from styleSheets
 */

import type { Page, ElementHandle } from 'playwright';
import type { AIComponentNode, AIAnimation } from '../types/ai-snapshot.schema';

import { systemLogger } from '../../logger';
// ============================================
// Type Definitions
// ============================================

/**
 * Interactive state data for a component
 */
export interface ComponentStates {
  hover?: {
    hasChanges: boolean;
    changes: Record<string, string>;
    screenshot?: string;
  };
  focus?: {
    hasChanges: boolean;
    changes: Record<string, string>;
  };
  active?: {
    hasChanges: boolean;
    changes: Record<string, string>;
  };
  animations: AIAnimation[];
}

/**
 * State recording options
 */
export interface StateRecorderOptions {
  captureHover?: boolean;
  captureFocus?: boolean;
  captureActive?: boolean;
  captureAnimations?: boolean;
  captureScreenshots?: boolean;
  hoverDelay?: number;
  focusDelay?: number;
  interactiveTags?: string[];
}

// ============================================
// Default Options
// ============================================

const DEFAULT_OPTIONS: Required<StateRecorderOptions> = {
  captureHover: true,
  captureFocus: true,
  captureActive: false,
  captureAnimations: true,
  captureScreenshots: false,
  hoverDelay: 300,
  focusDelay: 100,
  interactiveTags: ['button', 'a', 'input', 'select', 'textarea'],
};

// ============================================
// Interactive Element Detection
// ============================================

/**
 * Check if element is interactive (can have hover/focus states)
 */
async function isInteractiveElement(element: ElementHandle, options: StateRecorderOptions): Promise<boolean> {
  // Check via tagName
  return element.evaluate(el => {
    const element = el as Element;
    const interactiveTags = ['button', 'a', 'input', 'select', 'textarea', 'button', 'summary', 'details'];
    const tagName = element.tagName.toLowerCase();
    
    if (interactiveTags.includes(tagName)) return true;
    
    // Check for interactive attributes
    if (element.hasAttribute('role')) {
      const role = element.getAttribute('role');
      if (['button', 'link', 'textbox', 'combobox', 'checkbox', 'radio'].includes(role || '')) {
        return true;
      }
    }
    
    // Check for tabindex
    if (element.hasAttribute('tabindex') && element.getAttribute('tabindex') !== '-1') {
      return true;
    }
    
    // Check for click handlers (indicates interactivity)
    const onclick = (element as any).onclick;
    if (onclick) return true;
    
    return false;
  });
}

// ============================================
// Style Comparison
// ============================================

/**
 * Get computed styles for element
 */
async function getComputedStyles(
  element: ElementHandle,
  pseudoElement?: string
): Promise<Record<string, string>> {
  return element.evaluate((el, pseudo) => {
    const element = el as Element;
    const computed = window.getComputedStyle(element, pseudo || null);
    const styles: Record<string, string> = {};
    
    // Properties that typically change on hover/focus
    const watchedProperties = [
      'background-color',
      'color',
      'border-color',
      'box-shadow',
      'transform',
      'opacity',
      'filter',
      'outline',
      'text-decoration',
      'cursor',
      'font-weight',
      'font-size',
      'padding',
      'margin',
      'width',
      'height',
      'top',
      'left',
      'right',
      'bottom',
    ];
    
    for (const prop of watchedProperties) {
      styles[prop] = computed.getPropertyValue(prop);
    }
    
    return styles;
  }, pseudoElement);
}

/**
 * Compare two style objects and return changed properties
 */
function compareStyles(
  before: Record<string, string>,
  after: Record<string, string>
): Record<string, string> {
  const changes: Record<string, string> = {};
  
  for (const key of Object.keys(after)) {
    if (before[key] !== after[key]) {
      changes[key] = after[key];
    }
  }
  
  return changes;
}

// ============================================
// Hover State Capture
// ============================================

/**
 * Capture hover state for an element
 */
async function captureHoverState(
  page: Page,
  element: ElementHandle,
  options: Required<StateRecorderOptions>
): Promise<ComponentStates['hover']> {
  try {
    // Get base styles before hover
    const beforeStyles = await getComputedStyles(element);
    
    // Perform hover
    await element.hover({ force: true, timeout: 2000 });
    
    // Wait for transition/animation to complete
    await page.waitForTimeout(options.hoverDelay);
    
    // Get styles after hover
    const afterStyles = await getComputedStyles(element);
    
    // Get pseudo-element styles (:hover)
    const hoverStyles = await getComputedStyles(element, ':hover');
    
    // Compare to find changes
    const changes = compareStyles(beforeStyles, afterStyles);
    
    // Also include any hover-specific properties
    for (const [key, value] of Object.entries(hoverStyles)) {
      if (value && value !== 'none' && value !== 'normal') {
        changes[`hover:${key}`] = value;
      }
    }
    
    // Capture screenshot if requested
    let screenshot: string | undefined;
    if (options.captureScreenshots) {
      const buffer = await element.screenshot({ type: 'png' });
      screenshot = `data:image/png;base64,${buffer.toString('base64')}`;
    }
    
    return {
      hasChanges: Object.keys(changes).length > 0,
      changes,
      screenshot,
    };
  } catch (error) {
    systemLogger.warn(`Failed to capture hover state:`, error);
    return undefined;
  }
}

// ============================================
// Focus State Capture
// ============================================

/**
 * Capture focus state for an element
 */
async function captureFocusState(
  page: Page,
  element: ElementHandle,
  options: Required<StateRecorderOptions>
): Promise<ComponentStates['focus']> {
  try {
    // Get base styles before focus
    const beforeStyles = await getComputedStyles(element);
    
    // Perform focus
    await element.focus();
    
    // Wait for transition to complete
    await page.waitForTimeout(options.focusDelay);
    
    // Get styles after focus
    const afterStyles = await getComputedStyles(element);
    
    // Get pseudo-element styles (:focus, :focus-visible)
    const focusStyles = await getComputedStyles(element, ':focus');
    
    // Compare to find changes
    const changes = compareStyles(beforeStyles, afterStyles);
    
    // Also include any focus-specific properties
    for (const [key, value] of Object.entries(focusStyles)) {
      if (value && value !== 'none' && value !== 'normal') {
        changes[`focus:${key}`] = value;
      }
    }
    
    return {
      hasChanges: Object.keys(changes).length > 0,
      changes,
    };
  } catch (error) {
    systemLogger.warn(`Failed to capture focus state:`, error);
    return undefined;
  }
}

// ============================================
// Animation Detection
// ============================================

/**
 * Parse CSS duration string to milliseconds
 */
function parseDuration(durationStr: string): number {
  if (!durationStr || durationStr === 'none' || durationStr === '0s') return 0;
  
  const match = durationStr.match(/^([\d.]+)(s|ms)$/);
  if (!match) return 0;
  
  const value = parseFloat(match[1]);
  const unit = match[2];
  
  return unit === 's' ? value * 1000 : value;
}

/**
 * Detect CSS animations on element
 */
async function detectCSSAnimations(element: ElementHandle): Promise<AIAnimation[]> {
  const animations: AIAnimation[] = [];
  
  const animationData = await element.evaluate(el => {
    const element = el as Element;
    const computed = window.getComputedStyle(element);
    const animation = computed.animation;
    const animationName = computed.animationName;
    const animationDuration = computed.animationDuration;
    const animationDelay = computed.animationDelay;
    const animationTimingFunction = computed.animationTimingFunction;
    const animationIterationCount = computed.animationIterationCount;
    const animationDirection = computed.animationDirection;
    const animationFillMode = computed.animationFillMode;
    
    return {
      animation,
      animationName,
      animationDuration,
      animationDelay,
      animationTimingFunction,
      animationIterationCount,
      animationDirection,
      animationFillMode,
      transition: computed.transition,
      transitionProperty: computed.transitionProperty,
      transitionDuration: computed.transitionDuration,
      transitionDelay: computed.transitionDelay,
      transitionTimingFunction: computed.transitionTimingFunction,
    };
  });
  
  // CSS Animations
  if (animationData.animationName && animationData.animationName !== 'none') {
    const durations = animationData.animationDuration.split(',').map(d => parseDuration(d));
    const delays = animationData.animationDelay.split(',').map(d => parseDuration(d));
    const timingFunctions = animationData.animationTimingFunction.split(',');
    const iterationCounts = animationData.animationIterationCount.split(',');
    
    // Create animation entries for each named animation
    const names = animationData.animationName.split(',').map(n => n.trim());
    
    names.forEach((name, index) => {
      animations.push({
        trigger: 'load',
        type: 'css-animation',
        properties: ['transform', 'opacity'], // Common animation properties
        duration: durations[index] || 0,
        delay: delays[index] || 0,
        easing: timingFunctions[index] || 'ease',
        iterationCount: iterationCounts[index] || '1',
      });
    });
  }
  
  // CSS Transitions
  if (animationData.transitionProperty && animationData.transitionProperty !== 'none') {
    const properties = animationData.transitionProperty.split(',').map(p => p.trim());
    const durations = animationData.transitionDuration.split(',').map(d => parseDuration(d));
    const delays = animationData.transitionDelay.split(',').map(d => parseDuration(d));
    const timingFunctions = animationData.transitionTimingFunction.split(',');
    
    properties.forEach((prop, index) => {
      if (prop === 'all') {
        // Transition on all properties - generic hover transition
        animations.push({
          trigger: 'hover',
          type: 'css-transition',
          properties: ['all'],
          duration: durations[index] || 0,
          delay: delays[index] || 0,
          easing: timingFunctions[index] || 'ease',
        });
      } else if (prop && prop !== 'none') {
        animations.push({
          trigger: 'hover',
          type: 'css-transition',
          properties: [prop],
          duration: durations[index] || 0,
          delay: delays[index] || 0,
          easing: timingFunctions[index] || 'ease',
        });
      }
    });
  }
  
  return animations;
}

/**
 * Extract keyframes from document styleSheets
 */
async function extractKeyframes(page: Page, element: ElementHandle): Promise<AIAnimation[]> {
  const keyframeAnimations: AIAnimation[] = [];
  
  try {
    const keyframeData = await page.evaluate(el => {
      const element = el as Element;
      const computed = window.getComputedStyle(element);
      const animationNames = computed.animationName.split(',').map(n => n.trim()).filter(n => n !== 'none');
      
      const keyframes: Array<{ name: string; keyframes: Array<{ percent: number; styles: Record<string, string> }> }> = [];
      
      // Search through all styleSheets for keyframes
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          if ((sheet as CSSStyleSheet).cssRules) {
            for (const rule of Array.from((sheet as CSSStyleSheet).cssRules)) {
              if (rule instanceof CSSKeyframesRule) {
                const name = rule.name;
                
                if (animationNames.includes(name)) {
                  const frames: Array<{ percent: number; styles: Record<string, string> }> = [];
                  
                  for (const keyframe of Array.from(rule.cssRules)) {
                    if (keyframe instanceof CSSKeyframeRule) {
                      const offsetText = keyframe.keyText;
                      let percent: number;
                      
                      if (offsetText === 'from') {
                        percent = 0;
                      } else if (offsetText === 'to') {
                        percent = 100;
                      } else {
                        percent = parseFloat(offsetText.replace('%', ''));
                      }
                      
                      const styles: Record<string, string> = {};
                      for (let i = 0; i < keyframe.style.length; i++) {
                        const prop = keyframe.style[i];
                        styles[prop] = keyframe.style.getPropertyValue(prop);
                      }
                      
                      frames.push({ percent, styles });
                    }
                  }
                  
                  keyframes.push({ name, keyframes: frames.sort((a, b) => a.percent - b.percent) });
                }
              }
            }
          }
        } catch (e) {
          // CORS or other restrictions on accessing styleSheets
          systemLogger.warn('Could not access stylesheet:', e);
        }
      }
      
      return { keyframes, animationNames };
    }, element);
    
    // Convert to AIAnimation format
    for (const kf of keyframeData.keyframes) {
      keyframeAnimations.push({
        trigger: 'load',
        type: 'css-animation',
        keyframes: kf.keyframes.map(k => ({
          percent: k.percent,
          styles: k.styles,
        })),
      });
    }
  } catch (error) {
    systemLogger.warn('Failed to extract keyframes:', error);
  }
  
  return keyframeAnimations;
}

// ============================================
// Main Function
// ============================================

/**
 * Capture interactive states for a list of elements
 * 
 * @param page - Playwright Page instance
 * @param elements - Array of ElementHandle objects
 * @param options - Recording options
 * @returns Map of component ID to captured states
 */
export async function captureInteractiveStates(
  page: Page,
  elements: ElementHandle[],
  options: StateRecorderOptions = {}
): Promise<Map<string, ComponentStates>> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const statesMap = new Map<string, ComponentStates>();
  
  for (const element of elements) {
    try {
      // Get element ID or generate one
      const elementId = await element.evaluate(el => {
        const element = el as Element;
        return element.id || 
               element.getAttribute('data-testid') || 
               element.getAttribute('data-cy') ||
               element.tagName.toLowerCase();
      });
      
      // Skip non-interactive elements
      if (!(await isInteractiveElement(element, opts))) {
        continue;
      }
      
      const states: ComponentStates = {
        animations: [],
      };
      
      // Capture hover state
      if (opts.captureHover) {
        states.hover = await captureHoverState(page, element, opts);
      }
      
      // Capture focus state (only for focusable elements)
      if (opts.captureFocus) {
        const canFocus = await element.evaluate(el => {
          const element = el as Element;
          const tagName = element.tagName.toLowerCase();
          const focusableTags = ['input', 'select', 'textarea', 'button', 'a'];
          return focusableTags.includes(tagName) || element.hasAttribute('tabindex');
        });
        
        if (canFocus) {
          states.focus = await captureFocusState(page, element, opts);
        }
      }
      
      // Capture animations
      if (opts.captureAnimations) {
        const cssAnimations = await detectCSSAnimations(element);
        const keyframeData = await extractKeyframes(page, element);
        
        states.animations = [...cssAnimations, ...keyframeData];
      }
      
      statesMap.set(elementId, states);
    } catch (error) {
      systemLogger.warn(`Failed to capture states for element:`, error);
    }
  }
  
  return statesMap;
}

// ============================================
// Enrichment Functions
// ============================================

/**
 * Enrich AIComponentNode with state data
 * 
 * @param node - AIComponentNode to enrich
 * @param states - Captured states
 */
export function enrichComponentWithStates(
  node: AIComponentNode,
  states: ComponentStates
): AIComponentNode {
  return {
    ...node,
    states: {
      ...node.states,
      hover: states.hover,
      focus: states.focus,
      active: states.active,
    },
    animations: [...node.animations, ...states.animations],
  };
}

/**
 * Batch enrich multiple AIComponentNodes with state data
 * 
 * @param nodes - Array of AIComponentNode objects
 * @param statesMap - Map of element ID to captured states
 */
export function enrichComponentsWithStates(
  nodes: AIComponentNode[],
  statesMap: Map<string, ComponentStates>
): AIComponentNode[] {
  return nodes.map(node => {
    const states = statesMap.get(node.id);
    if (!states) return node;
    
    return enrichComponentWithStates(node, states);
  });
}

// ============================================
// Utility Functions
// ============================================

/**
 * Filter components with interactive states
 */
export function filterInteractiveComponents(nodes: AIComponentNode[]): AIComponentNode[] {
  return nodes.filter(node => {
    return (
      (node.states.hover && node.states.hover.hasChanges) ||
      (node.states.focus && node.states.focus.hasChanges) ||
      (node.states.active && node.states.active.hasChanges) ||
      node.animations.length > 0
    );
  });
}

/**
 * Get animation summary for component
 */
export function getAnimationSummary(node: AIComponentNode): string {
  const parts: string[] = [];
  
  if (node.animations.length > 0) {
    const cssAnimations = node.animations.filter(a => a.type === 'css-animation').length;
    const transitions = node.animations.filter(a => a.type === 'css-transition').length;
    
    if (cssAnimations > 0) parts.push(`${cssAnimations} animations`);
    if (transitions > 0) parts.push(`${transitions} transitions`);
  }
  
  if (node.states.hover?.hasChanges) parts.push('hover effects');
  if (node.states.focus?.hasChanges) parts.push('focus states');
  
  return parts.length > 0 ? parts.join(', ') : 'static';
}

// ============================================
// Export
// ============================================

export default {
  captureInteractiveStates,
  enrichComponentWithStates,
  enrichComponentsWithStates,
  filterInteractiveComponents,
  getAnimationSummary,
};
