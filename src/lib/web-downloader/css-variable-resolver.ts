/**
 * CSS Variable Resolver - Framer/Webflow CSS Variable Inlining
 *
 * Framer와 Webflow의 CSS 변수를 실제 값으로 대체하여
 * 외부 런타임 없이도 스타일이 올바르게 적용되도록 함
 */

// ============================================
// Types
// ============================================

export interface CSSResolverResult {
  css: string;
  resolvedCount: number;
  unresolvedVariables: string[];
}

export interface StyleResolverResult {
  style: string;
  resolvedCount: number;
}

// ============================================
// Common Framer CSS Variables (fallback values)
// ============================================

const FRAMER_DEFAULT_TOKENS: Record<string, string> = {
  // Colors - from viral-sma.framer.website
  '--token-7a8e3831-2440-464c-b922-6d6537eab7d0': 'rgb(239, 235, 229)', // Background beige
  '--token-2007957d-a074-4c0c-8a33-8d85ed1ba0fd': 'rgb(0, 0, 0)', // Black
  '--token-ffffff': 'rgb(255, 255, 255)', // White

  // Typography
  '--framer-font-family': 'Inter, sans-serif',
  '--framer-font-size': '16px',
  '--framer-line-height': '1.5',
  '--framer-letter-spacing': '0',

  // Links
  '--framer-link-text-color': 'rgb(0, 153, 255)',
  '--framer-link-text-decoration': 'underline',
  '--framer-link-hover-text-color': 'rgb(0, 102, 204)',
  '--framer-link-hover-text-decoration': 'underline',

  // Spacing
  '--framer-paragraph-spacing': '0',
};

// ============================================
// CSS Variable Resolution Functions
// ============================================

/**
 * CSS var() 함수를 fallback 값으로 대체
 * var(--token-xxx, fallback) → fallback
 * var(--token-xxx) → stored fallback or original
 */
export function resolveCSS(css: string): CSSResolverResult {
  let resolvedCount = 0;
  const unresolvedVariables: string[] = [];

  // Pattern: var(--variable-name, fallback-value)
  // Also handles nested var() and complex fallbacks
  let result = css;

  // First pass: resolve var() with explicit fallbacks
  result = result.replace(
    /var\(\s*(--[a-zA-Z0-9_-]+)\s*,\s*([^)]+)\)/g,
    (match, varName, fallback) => {
      resolvedCount++;
      // Clean up the fallback value
      return fallback.trim();
    }
  );

  // Second pass: resolve var() without fallbacks using known tokens
  result = result.replace(
    /var\(\s*(--[a-zA-Z0-9_-]+)\s*\)/g,
    (match, varName) => {
      const knownValue = FRAMER_DEFAULT_TOKENS[varName];
      if (knownValue) {
        resolvedCount++;
        return knownValue;
      }
      unresolvedVariables.push(varName);
      return match; // Keep original if unknown
    }
  );

  return {
    css: result,
    resolvedCount,
    unresolvedVariables: [...new Set(unresolvedVariables)],
  };
}

/**
 * Inline style 문자열의 CSS 변수를 해결
 */
export function resolveInlineStyle(style: string): StyleResolverResult {
  const result = resolveCSS(style);
  return {
    style: result.css,
    resolvedCount: result.resolvedCount,
  };
}

/**
 * HTML의 모든 style 속성과 <style> 태그 내 CSS 변수를 해결
 */
export function resolveHTMLStyles(html: string): string {
  let result = html;

  // 1. Resolve inline style attributes
  result = result.replace(
    /style="([^"]+)"/g,
    (match, styleContent) => {
      const resolved = resolveInlineStyle(styleContent);
      return `style="${resolved.style}"`;
    }
  );

  // 2. Resolve <style> tag contents
  result = result.replace(
    /<style([^>]*)>([\s\S]*?)<\/style>/gi,
    (match, attrs, cssContent) => {
      const resolved = resolveCSS(cssContent);
      return `<style${attrs}>${resolved.css}</style>`;
    }
  );

  return result;
}

/**
 * Framer data attributes에서 컴포넌트 정보 추출
 */
export function extractFramerComponentInfo(html: string): Map<string, Record<string, unknown>> {
  const components = new Map<string, Record<string, unknown>>();

  // data-framer-name 속성에서 컴포넌트 이름 추출
  const namePattern = /data-framer-name="([^"]+)"/g;
  let nameMatch;
  while ((nameMatch = namePattern.exec(html)) !== null) {
    components.set(nameMatch[1], { type: 'named-component' });
  }

  // data-framer-component-type 속성에서 타입 추출
  const typePattern = /data-framer-component-type="([^"]+)"/g;
  let typeMatch;
  while ((typeMatch = typePattern.exec(html)) !== null) {
    const existing = components.get(typeMatch[1]) || {};
    components.set(typeMatch[1], { ...existing, componentType: typeMatch[1] });
  }

  return components;
}

/**
 * Extract and convert Framer layout styles to standard CSS
 */
export function convertFramerLayoutToCSS(html: string): string {
  let result = html;

  // Convert Framer-specific layout attributes to standard CSS
  const layoutConversions = [
    // Framer flex layout
    { pattern: /data-framer-portal-id/g, replacement: '' },
    { pattern: /data-framer-page-optimized-at/g, replacement: '' },
    { pattern: /data-framer-generated-page/g, replacement: '' },

    // Add display flex to common Framer container patterns
    {
      pattern: /class="framer-([a-z0-9]+)"\s+style="([^"]*)"/g,
      replacement: (match: string, id: string, style: string) => {
        // Add display: flex if it looks like a container
        if (!style.includes('display:') && !style.includes('display :')) {
          return `class="framer-${id}" style="display: flex; flex-direction: column; ${style}"`;
        }
        return match;
      }
    },
  ];

  for (const conversion of layoutConversions) {
    if (typeof conversion.replacement === 'string') {
      result = result.replace(conversion.pattern, conversion.replacement);
    } else {
      result = result.replace(conversion.pattern, conversion.replacement as (substring: string, ...args: unknown[]) => string);
    }
  }

  return result;
}

/**
 * Generate essential CSS reset and layout rules for Framer sites
 */
export function generateFramerCSSReset(): string {
  return `
/* NCO Framer Migration - Essential CSS Reset */
*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  min-height: 100vh;
}

/* Framer Container Reset */
[class^="framer-"] {
  box-sizing: border-box;
}

/* Navigation Layout Fix */
nav, [role="navigation"] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

/* Hero Section Layout */
[data-framer-name="Hero"], .framer-hero {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  min-height: 80vh;
  padding: 2rem;
}

/* Grid Layouts */
[data-framer-name*="Grid"], .framer-grid {
  display: grid;
  gap: 1rem;
}

/* Card Layouts */
[data-framer-name*="Card"], .framer-card {
  display: flex;
  flex-direction: column;
  padding: 1rem;
  border-radius: 8px;
}

/* Hide Framer-specific elements that shouldn't be visible */
[data-framer-portal-id],
[data-framer-cursor],
.framer-embed-overlay {
  display: none !important;
}

/* Responsive */
@media (max-width: 809px) {
  [data-framer-name="Hero"], .framer-hero {
    flex-direction: column;
    text-align: center;
  }

  nav, [role="navigation"] {
    flex-direction: column;
    gap: 1rem;
  }
}
`;
}

// ============================================
// Export
// ============================================

export default {
  resolveCSS,
  resolveInlineStyle,
  resolveHTMLStyles,
  extractFramerComponentInfo,
  convertFramerLayoutToCSS,
  generateFramerCSSReset,
};
