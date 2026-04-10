import { systemLogger } from '../logger';
/**
 * Complete CSS Extractor
 *
 * 완벽한 CSS 추출 시스템 - CSSOM API 활용
 * - :hover, :focus, :active 등 모든 pseudo-class 추출
 * - @keyframes 애니메이션 완전 추출
 * - CSS transitions 추출
 * - 미디어 쿼리 추출
 * - CSS 변수 및 커스텀 속성 추출
 * - 부모/자식 관련 스타일 추출
 *
 * @description iframe 내에서 실행되어 선택된 요소의 모든 CSS를 추출
 */

// ============================================
// Type Definitions
// ============================================

export interface ExtractedCSS {
  // Base styles
  baseStyles: string;

  // Pseudo-class styles
  hoverStyles: string;
  focusStyles: string;
  activeStyles: string;
  focusVisibleStyles: string;
  focusWithinStyles: string;

  // Pseudo-elements
  beforeStyles: string;
  afterStyles: string;

  // Animations
  keyframes: KeyframeData[];
  transitions: TransitionData[];

  // CSS Variables
  cssVariables: string;

  // Media queries
  mediaQueries: MediaQueryData[];

  // Dependencies
  fonts: FontData[];
  externalUrls: string[];

  // Complete CSS (combined)
  fullCSS: string;

  // Metadata
  metadata: {
    selector: string;
    matchedRules: number;
    extractedAt: number;
  };
}

export interface KeyframeData {
  name: string;
  css: string;
  frames: Array<{
    offset: string;
    styles: Record<string, string>;
  }>;
}

export interface TransitionData {
  property: string;
  duration: string;
  timing: string;
  delay: string;
}

export interface MediaQueryData {
  query: string;
  css: string;
}

export interface FontData {
  family: string;
  src?: string;
  css?: string;
}

// ============================================
// CSSOM-based CSS Rule Extractor
// ============================================

/**
 * Get all CSS rules that match an element (including pseudo-classes)
 */
function getMatchingCSSRules(
  element: Element,
  pseudoClass?: string
): CSSStyleRule[] {
  const matchingRules: CSSStyleRule[] = [];

  try {
    // Iterate through all stylesheets
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = (sheet as CSSStyleSheet).cssRules || (sheet as CSSStyleSheet).rules;
        if (!rules) continue;

        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSStyleRule) {
            const selector = rule.selectorText;

            // Check if rule matches element
            if (pseudoClass) {
              // Check for pseudo-class in selector
              if (selector.includes(`:${pseudoClass}`)) {
                // Try to match base selector
                const baseSelector = selector.replace(new RegExp(`:${pseudoClass}(?![\\w-])`, 'g'), '');
                try {
                  if (element.matches(baseSelector) || document.querySelector(baseSelector) === element) {
                    matchingRules.push(rule);
                  }
                } catch { /* Invalid selector */ }
              }
            } else {
              // Match base selector
              try {
                if (element.matches(selector)) {
                  matchingRules.push(rule);
                }
              } catch { /* Invalid selector */ }
            }
          } else if (rule instanceof CSSMediaRule) {
            // Check rules inside media queries
            for (const mediaRule of Array.from(rule.cssRules)) {
              if (mediaRule instanceof CSSStyleRule) {
                try {
                  if (element.matches(mediaRule.selectorText)) {
                    matchingRules.push(mediaRule);
                  }
                } catch { /* Invalid selector */ }
              }
            }
          }
        }
      } catch (e) {
        // CORS restriction on external stylesheet
        systemLogger.warn('[CompleteCSSExtractor] Cannot access stylesheet:', e);
      }
    }
  } catch (e) {
    systemLogger.error('[CompleteCSSExtractor] Error accessing stylesheets:', e);
  }

  return matchingRules;
}

/**
 * Extract all @keyframes animations
 */
function extractKeyframes(animationNames: string[]): KeyframeData[] {
  const keyframes: KeyframeData[] = [];

  if (!animationNames.length) return keyframes;

  try {
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = (sheet as CSSStyleSheet).cssRules;
        if (!rules) continue;

        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSKeyframesRule) {
            if (animationNames.includes(rule.name)) {
              const frames: KeyframeData['frames'] = [];

              for (const keyframe of Array.from(rule.cssRules)) {
                if (keyframe instanceof CSSKeyframeRule) {
                  const styles: Record<string, string> = {};
                  for (let i = 0; i < keyframe.style.length; i++) {
                    const prop = keyframe.style[i];
                    styles[prop] = keyframe.style.getPropertyValue(prop);
                  }
                  frames.push({
                    offset: keyframe.keyText,
                    styles
                  });
                }
              }

              keyframes.push({
                name: rule.name,
                css: rule.cssText,
                frames
              });
            }
          }
        }
      } catch { /* CORS */ }
    }
  } catch (e) {
    systemLogger.error('[CompleteCSSExtractor] Error extracting keyframes:', e);
  }

  return keyframes;
}

/**
 * Extract @font-face rules
 */
function extractFontFaces(): FontData[] {
  const fonts: FontData[] = [];
  const seenFamilies = new Set<string>();

  try {
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = (sheet as CSSStyleSheet).cssRules;
        if (!rules) continue;

        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSFontFaceRule) {
            const family = rule.style.getPropertyValue('font-family').replace(/["']/g, '');
            if (!seenFamilies.has(family)) {
              seenFamilies.add(family);
              fonts.push({
                family,
                src: rule.style.getPropertyValue('src'),
                css: rule.cssText
              });
            }
          }
        }
      } catch { /* CORS */ }
    }
  } catch (e) {
    systemLogger.error('[CompleteCSSExtractor] Error extracting fonts:', e);
  }

  return fonts;
}

/**
 * Extract CSS variables from :root and related selectors
 */
function extractCSSVariables(): string {
  let cssVariables = '';

  try {
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = (sheet as CSSStyleSheet).cssRules;
        if (!rules) continue;

        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSStyleRule) {
            const selector = rule.selectorText;
            if (selector === ':root' || selector === 'html' || selector === 'body') {
              // Check if has CSS variables
              let hasVariables = false;
              const varLines: string[] = [];

              for (let i = 0; i < rule.style.length; i++) {
                const prop = rule.style[i];
                if (prop.startsWith('--')) {
                  hasVariables = true;
                  varLines.push(`  ${prop}: ${rule.style.getPropertyValue(prop)};`);
                }
              }

              if (hasVariables) {
                cssVariables += `${selector} {\n${varLines.join('\n')}\n}\n\n`;
              }
            }
          }
        }
      } catch { /* CORS */ }
    }
  } catch (e) {
    systemLogger.error('[CompleteCSSExtractor] Error extracting CSS variables:', e);
  }

  return cssVariables;
}

/**
 * Extract media queries containing element's classes
 */
function extractMediaQueries(element: Element): MediaQueryData[] {
  const mediaQueries: MediaQueryData[] = [];
  const seenQueries = new Set<string>();

  try {
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = (sheet as CSSStyleSheet).cssRules;
        if (!rules) continue;

        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSMediaRule) {
            let hasMatchingRule = false;
            let matchingCSS = '';

            for (const innerRule of Array.from(rule.cssRules)) {
              if (innerRule instanceof CSSStyleRule) {
                try {
                  if (element.matches(innerRule.selectorText)) {
                    hasMatchingRule = true;
                    matchingCSS += `  ${innerRule.cssText}\n`;
                  }
                } catch { /* Invalid selector */ }
              }
            }

            if (hasMatchingRule) {
              const query = rule.conditionText || rule.media.mediaText;
              const key = `${query}:${matchingCSS}`;

              if (!seenQueries.has(key)) {
                seenQueries.add(key);
                mediaQueries.push({
                  query,
                  css: `@media ${query} {\n${matchingCSS}}`
                });
              }
            }
          }
        }
      } catch { /* CORS */ }
    }
  } catch (e) {
    systemLogger.error('[CompleteCSSExtractor] Error extracting media queries:', e);
  }

  return mediaQueries;
}

/**
 * Convert CSSStyleRule to CSS text with proper formatting
 */
function ruleToCSS(rule: CSSStyleRule): string {
  return rule.cssText;
}

/**
 * Get unique selector for element
 */
function getElementSelector(element: Element): string {
  if (element.id) return `#${element.id}`;

  const className = element.className;
  if (typeof className === 'string' && className) {
    const firstClass = className.split(' ').filter(c => c && !c.startsWith('ai-skill'))[0];
    if (firstClass) return `${element.tagName.toLowerCase()}.${firstClass}`;
  }

  return element.tagName.toLowerCase();
}

// ============================================
// Main Extraction Function
// ============================================

/**
 * Extract complete CSS for an element including all states and animations
 */
export function extractCompleteCSS(element: Element): ExtractedCSS {
  const selector = getElementSelector(element);

  // 1. Get base matching rules
  const baseRules = getMatchingCSSRules(element);
  const baseStyles = baseRules.map(ruleToCSS).join('\n');

  // 2. Get pseudo-class rules
  const hoverRules = getMatchingCSSRules(element, 'hover');
  const focusRules = getMatchingCSSRules(element, 'focus');
  const activeRules = getMatchingCSSRules(element, 'active');
  const focusVisibleRules = getMatchingCSSRules(element, 'focus-visible');
  const focusWithinRules = getMatchingCSSRules(element, 'focus-within');

  // 3. Get pseudo-element rules
  const beforeRules = getMatchingCSSRules(element, 'before');
  const afterRules = getMatchingCSSRules(element, 'after');

  // 4. Extract animation names from computed styles
  const computed = window.getComputedStyle(element);
  const animationNames = computed.animationName
    .split(',')
    .map(n => n.trim())
    .filter(n => n !== 'none');

  // 5. Extract keyframes
  const keyframes = extractKeyframes(animationNames);

  // 6. Extract transitions
  const transitions: TransitionData[] = [];
  const transitionProperty = computed.transitionProperty;
  if (transitionProperty && transitionProperty !== 'none') {
    const properties = transitionProperty.split(',').map(p => p.trim());
    const durations = computed.transitionDuration.split(',').map(d => d.trim());
    const timings = computed.transitionTimingFunction.split(',').map(t => t.trim());
    const delays = computed.transitionDelay.split(',').map(d => d.trim());

    properties.forEach((prop, i) => {
      if (prop && prop !== 'none') {
        transitions.push({
          property: prop,
          duration: durations[i] || durations[0] || '0s',
          timing: timings[i] || timings[0] || 'ease',
          delay: delays[i] || delays[0] || '0s'
        });
      }
    });
  }

  // 7. Extract CSS variables
  const cssVariables = extractCSSVariables();

  // 8. Extract media queries
  const mediaQueries = extractMediaQueries(element);

  // 9. Extract fonts
  const fonts = extractFontFaces();

  // 10. Find external URLs (images, etc.)
  const externalUrls: string[] = [];
  const urlRegex = /url\(['"]?([^'")\s]+)['"]?\)/g;
  const allCSS = baseStyles + hoverRules.map(ruleToCSS).join('\n');
  let match;
  while ((match = urlRegex.exec(allCSS)) !== null) {
    if (!externalUrls.includes(match[1])) {
      externalUrls.push(match[1]);
    }
  }

  // 11. Build complete CSS
  let fullCSS = '';

  // CSS Variables first
  if (cssVariables) {
    fullCSS += `/* CSS Variables */\n${cssVariables}\n`;
  }

  // Font faces
  if (fonts.length > 0) {
    fullCSS += `/* Font Faces */\n${fonts.map(f => f.css).join('\n')}\n\n`;
  }

  // Keyframes
  if (keyframes.length > 0) {
    fullCSS += `/* Keyframes */\n${keyframes.map(k => k.css).join('\n')}\n\n`;
  }

  // Base styles
  if (baseStyles) {
    fullCSS += `/* Base Styles */\n${baseStyles}\n\n`;
  }

  // Pseudo-class styles
  const hoverStyles = hoverRules.map(ruleToCSS).join('\n');
  const focusStyles = focusRules.map(ruleToCSS).join('\n');
  const activeStyles = activeRules.map(ruleToCSS).join('\n');
  const focusVisibleStyles = focusVisibleRules.map(ruleToCSS).join('\n');
  const focusWithinStyles = focusWithinRules.map(ruleToCSS).join('\n');

  if (hoverStyles) fullCSS += `/* Hover States */\n${hoverStyles}\n\n`;
  if (focusStyles) fullCSS += `/* Focus States */\n${focusStyles}\n\n`;
  if (activeStyles) fullCSS += `/* Active States */\n${activeStyles}\n\n`;
  if (focusVisibleStyles) fullCSS += `/* Focus-Visible States */\n${focusVisibleStyles}\n\n`;
  if (focusWithinStyles) fullCSS += `/* Focus-Within States */\n${focusWithinStyles}\n\n`;

  // Pseudo-elements
  const beforeStyles = beforeRules.map(ruleToCSS).join('\n');
  const afterStyles = afterRules.map(ruleToCSS).join('\n');

  if (beforeStyles) fullCSS += `/* ::before */\n${beforeStyles}\n\n`;
  if (afterStyles) fullCSS += `/* ::after */\n${afterStyles}\n\n`;

  // Media queries
  if (mediaQueries.length > 0) {
    fullCSS += `/* Media Queries */\n${mediaQueries.map(mq => mq.css).join('\n')}\n\n`;
  }

  return {
    baseStyles,
    hoverStyles,
    focusStyles,
    activeStyles,
    focusVisibleStyles,
    focusWithinStyles,
    beforeStyles,
    afterStyles,
    keyframes,
    transitions,
    cssVariables,
    mediaQueries,
    fonts,
    externalUrls,
    fullCSS,
    metadata: {
      selector,
      matchedRules: baseRules.length + hoverRules.length + focusRules.length + activeRules.length,
      extractedAt: Date.now()
    }
  };
}

/**
 * Serialize extraction result for postMessage
 */
export function serializeExtractedCSS(extracted: ExtractedCSS): string {
  return JSON.stringify(extracted);
}

/**
 * Generate iframe injection script
 */
export function generateIframeScript(): string {
  // This will be injected into the iframe as a self-contained script
  return `
(function() {
  // Complete CSS Extractor - Inline Version
  ${getMatchingCSSRules.toString()}
  ${extractKeyframes.toString()}
  ${extractFontFaces.toString()}
  ${extractCSSVariables.toString()}
  ${extractMediaQueries.toString()}
  ${ruleToCSS.toString()}
  ${getElementSelector.toString()}
  ${extractCompleteCSS.toString()}

  // Export to window for external access
  window.__extractCompleteCSS = extractCompleteCSS;

  systemLogger.info('[CompleteCSSExtractor] Ready');
})();
`;
}

export default {
  extractCompleteCSS,
  serializeExtractedCSS,
  generateIframeScript
};
