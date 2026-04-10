/**
import { Check, Combine, Layout, Type } from 'lucide-react';

 * NCO Web Downloader - Fidelity Checker
 *
 * P2-1: Verifies how closely a rendered skill matches the original extracted skill.
 * Compares layout, style, and animation properties to calculate fidelity scores.
 */

import type {
  ExtractedSkill,
  RenderedSkill,
  FidelityScore,
  FidelityDetail,
  FidelityMismatchSummary,
  FidelityCheckConfig,
  RenderedAnimationState,
  AnimationInfo,
  BoundingBox,
  RenderedChildInfo,
} from './types';
import { DEFAULT_FIDELITY_CONFIG } from './types';

// ============================================
// Color Utility Functions
// ============================================

/**
 * Parse a color string to RGB values
 */
function parseColor(color: string): { r: number; g: number; b: number; a: number } | null {
  if (!color) return null;

  // Handle hex colors
  const hexMatch = color.match(/^#([0-9a-f]{3,8})$/i);
  if (hexMatch) {
    const hex = hexMatch[1];
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
        a: 1,
      };
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: 1,
      };
    }
    if (hex.length === 8) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: parseInt(hex.slice(6, 8), 16) / 255,
      };
    }
  }

  // Handle rgb/rgba
  const rgbMatch = color.match(/rgba?\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (rgbMatch) {
    return {
      r: parseInt(rgbMatch[1], 10),
      g: parseInt(rgbMatch[2], 10),
      b: parseInt(rgbMatch[3], 10),
      a: rgbMatch[4] ? parseFloat(rgbMatch[4]) : 1,
    };
  }

  // Handle hsl/hsla (convert to RGB)
  const hslMatch = color.match(/hsla?\s*\(\s*([\d.]+)\s*,\s*([\d.]+)%?\s*,\s*([\d.]+)%?(?:\s*,\s*([\d.]+))?\s*\)/i);
  if (hslMatch) {
    const h = parseFloat(hslMatch[1]) / 360;
    const s = parseFloat(hslMatch[2]) / 100;
    const l = parseFloat(hslMatch[3]) / 100;
    const a = hslMatch[4] ? parseFloat(hslMatch[4]) : 1;

    let r: number, g: number, b: number;
    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255),
      a,
    };
  }

  return null;
}

/**
 * Compare two colors with tolerance
 */
function colorsMatch(color1: string, color2: string, strictMatch: boolean = false): boolean {
  if (strictMatch) {
    return color1.toLowerCase().trim() === color2.toLowerCase().trim();
  }

  const c1 = parseColor(color1);
  const c2 = parseColor(color2);

  if (!c1 || !c2) {
    // Fallback to string comparison
    return color1.toLowerCase().trim() === color2.toLowerCase().trim();
  }

  // Allow small tolerance for color values (5 units per channel)
  const tolerance = 5;
  return (
    Math.abs(c1.r - c2.r) <= tolerance &&
    Math.abs(c1.g - c2.g) <= tolerance &&
    Math.abs(c1.b - c2.b) <= tolerance &&
    Math.abs(c1.a - c2.a) <= 0.05
  );
}

// ============================================
// Numeric Value Utility Functions
// ============================================

/**
 * Extract numeric value from CSS string (e.g., "16px" -> 16)
 */
function extractNumericValue(value: string): number | null {
  if (!value) return null;
  const match = value.match(/^(-?[\d.]+)/);
  return match ? parseFloat(match[1]) : null;
}

/**
 * Compare numeric values with percentage tolerance
 */
function numericValuesMatch(
  value1: string,
  value2: string,
  tolerancePercent: number = 5
): boolean {
  const num1 = extractNumericValue(value1);
  const num2 = extractNumericValue(value2);

  if (num1 === null || num2 === null) {
    // Fallback to string comparison
    return value1.trim() === value2.trim();
  }

  if (num1 === 0 && num2 === 0) return true;

  const maxVal = Math.max(Math.abs(num1), Math.abs(num2));
  const tolerance = maxVal * (tolerancePercent / 100);

  return Math.abs(num1 - num2) <= tolerance;
}

/**
 * Check if a property is a color property
 */
function isColorProperty(property: string): boolean {
  const colorProperties = [
    'color',
    'background-color',
    'border-color',
    'border-top-color',
    'border-right-color',
    'border-bottom-color',
    'border-left-color',
    'outline-color',
    'text-decoration-color',
    'fill',
    'stroke',
  ];
  return colorProperties.includes(property.toLowerCase());
}

/**
 * Check if a property is a numeric property
 */
function isNumericProperty(property: string): boolean {
  const numericProperties = [
    'width',
    'height',
    'min-width',
    'max-width',
    'min-height',
    'max-height',
    'margin',
    'margin-top',
    'margin-right',
    'margin-bottom',
    'margin-left',
    'padding',
    'padding-top',
    'padding-right',
    'padding-bottom',
    'padding-left',
    'font-size',
    'line-height',
    'letter-spacing',
    'border-width',
    'border-radius',
    'gap',
    'row-gap',
    'column-gap',
    'top',
    'right',
    'bottom',
    'left',
  ];
  return numericProperties.includes(property.toLowerCase());
}

// ============================================
// CSS Property Comparison
// ============================================

/**
 * Compare CSS properties between original and rendered styles
 */
function compareStyleProperties(
  originalCSS: string | undefined,
  renderedStyles: Record<string, string>,
  config: FidelityCheckConfig
): { score: number; details: FidelityDetail[] } {
  const details: FidelityDetail[] = [];
  const ignoreSet = new Set(config.ignoreProperties || []);

  // Parse original CSS to extract properties
  const originalProperties = parseCSSToProperties(originalCSS || '');

  // Combine all properties to compare
  const allProperties = new Set([
    ...Object.keys(originalProperties),
    ...Object.keys(renderedStyles),
  ]);

  let matchCount = 0;
  let totalCount = 0;

  for (const property of allProperties) {
    if (ignoreSet.has(property)) continue;

    const expected = originalProperties[property] || '';
    const actual = renderedStyles[property] || '';

    if (!expected && !actual) continue;

    totalCount++;

    let match = false;

    if (isColorProperty(property)) {
      match = colorsMatch(expected, actual, config.strictColorMatch);
    } else if (isNumericProperty(property)) {
      match = numericValuesMatch(expected, actual, config.defaultTolerance);
    } else {
      // String comparison for other properties
      match = normalizeValue(expected) === normalizeValue(actual);
    }

    if (match) {
      matchCount++;
    }

    details.push({
      property,
      expected,
      actual,
      match,
      tolerance: isNumericProperty(property) ? config.defaultTolerance : undefined,
      category: 'style',
    });
  }

  const score = totalCount > 0 ? (matchCount / totalCount) * 100 : 100;
  return { score, details };
}

/**
 * Parse CSS string to property map
 */
function parseCSSToProperties(css: string): Record<string, string> {
  const properties: Record<string, string> = {};

  // Remove comments
  const cleanCSS = css.replace(/\/\*[\s\S]*?\*\//g, '');

  // Extract properties from the CSS (assuming it's a rule body or inline styles)
  const propertyRegex = /([\w-]+)\s*:\s*([^;]+);?/g;
  let match;

  while ((match = propertyRegex.exec(cleanCSS)) !== null) {
    const property = match[1].trim().toLowerCase();
    const value = match[2].trim();
    properties[property] = value;
  }

  return properties;
}

/**
 * Normalize CSS value for comparison
 */
function normalizeValue(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/"/g, "'");
}

// ============================================
// Layout Structure Comparison
// ============================================

/**
 * Compare layout structure between original and rendered
 */
function compareLayoutStructure(
  originalHTML: string | undefined,
  renderedHTML: string,
  originalStyles: Record<string, string>,
  renderedStyles: Record<string, string>,
  children?: RenderedChildInfo[],
  config?: FidelityCheckConfig
): { score: number; details: FidelityDetail[] } {
  const details: FidelityDetail[] = [];

  // Layout-critical properties
  const layoutProperties = [
    'display',
    'position',
    'flex-direction',
    'flex-wrap',
    'justify-content',
    'align-items',
    'grid-template-columns',
    'grid-template-rows',
    'gap',
  ];

  let matchCount = 0;
  let totalCount = 0;

  // Compare layout-critical CSS properties
  for (const prop of layoutProperties) {
    const expected = originalStyles[prop] || '';
    const actual = renderedStyles[prop] || '';

    if (!expected && !actual) continue;

    totalCount++;
    const match = normalizeValue(expected) === normalizeValue(actual);

    if (match) {
      matchCount++;
    }

    details.push({
      property: prop,
      expected,
      actual,
      match,
      category: 'layout',
    });
  }

  // Compare HTML structure (basic element count comparison)
  if (originalHTML && renderedHTML) {
    const originalElementCount = countElements(originalHTML);
    const renderedElementCount = countElements(renderedHTML);

    totalCount++;
    const structureMatch =
      Math.abs(originalElementCount - renderedElementCount) <= 2;

    if (structureMatch) {
      matchCount++;
    }

    details.push({
      property: 'element-count',
      expected: originalElementCount.toString(),
      actual: renderedElementCount.toString(),
      match: structureMatch,
      category: 'layout',
    });
  }

  // Compare children layout if available
  if (children && children.length > 0) {
    // Check if children have proper display properties
    const childDisplayMatch = children.every(
      (child) => child.display !== 'none' && child.display !== ''
    );

    totalCount++;
    if (childDisplayMatch) {
      matchCount++;
    }

    details.push({
      property: 'children-visibility',
      expected: 'visible',
      actual: childDisplayMatch ? 'visible' : 'hidden/missing',
      match: childDisplayMatch,
      category: 'layout',
    });
  }

  const score = totalCount > 0 ? (matchCount / totalCount) * 100 : 100;
  return { score, details };
}

/**
 * Count HTML elements (basic)
 */
function countElements(html: string): number {
  const tagMatches = html.match(/<[a-z][a-z0-9]*[^>]*>/gi);
  return tagMatches ? tagMatches.length : 0;
}

// ============================================
// Animation Timing Comparison
// ============================================

/**
 * Parse animation timing from CSS
 */
function parseAnimationFromCSS(css: string): Partial<RenderedAnimationState> {
  const result: Partial<RenderedAnimationState> = {};

  // Parse animation-duration
  const durationMatch = css.match(/animation-duration\s*:\s*([^;]+)/i);
  if (durationMatch) {
    const value = durationMatch[1].trim();
    result.duration = parseFloat(value) * (value.includes('ms') ? 1 : 1000);
  }

  // Parse animation-timing-function
  const timingMatch = css.match(/animation-timing-function\s*:\s*([^;]+)/i);
  if (timingMatch) {
    result.timingFunction = timingMatch[1].trim();
  }

  // Parse animation-delay
  const delayMatch = css.match(/animation-delay\s*:\s*([^;]+)/i);
  if (delayMatch) {
    const value = delayMatch[1].trim();
    result.delay = parseFloat(value) * (value.includes('ms') ? 1 : 1000);
  }

  // Parse animation-name
  const nameMatch = css.match(/animation-name\s*:\s*([^;]+)/i);
  if (nameMatch) {
    result.animationName = nameMatch[1].trim();
  }

  // Parse animation-iteration-count
  const iterationMatch = css.match(/animation-iteration-count\s*:\s*([^;]+)/i);
  if (iterationMatch) {
    result.iterationCount = iterationMatch[1].trim();
  }

  // Parse animation-direction
  const directionMatch = css.match(/animation-direction\s*:\s*([^;]+)/i);
  if (directionMatch) {
    result.direction = directionMatch[1].trim();
  }

  // Parse animation-fill-mode
  const fillModeMatch = css.match(/animation-fill-mode\s*:\s*([^;]+)/i);
  if (fillModeMatch) {
    result.fillMode = fillModeMatch[1].trim();
  }

  // Parse shorthand animation property
  const shorthandMatch = css.match(/animation\s*:\s*([^;]+)/i);
  if (shorthandMatch && !result.duration) {
    const parts = shorthandMatch[1].trim().split(/\s+/);
    // Basic parsing of shorthand (name duration timing-function delay...)
    if (parts.length >= 2) {
      result.animationName = parts[0];
      const durationStr = parts[1];
      result.duration =
        parseFloat(durationStr) * (durationStr.includes('ms') ? 1 : 1000);
    }
  }

  return result;
}

/**
 * Compare animation timing between original and rendered
 */
function compareAnimationTiming(
  originalCSS: string | undefined,
  renderedAnimation: RenderedAnimationState | undefined,
  originalAnimationInfo?: AnimationInfo,
  config?: FidelityCheckConfig
): { score: number; details: FidelityDetail[] } {
  const details: FidelityDetail[] = [];

  // If no animations to compare
  if (!originalCSS && !renderedAnimation && !originalAnimationInfo) {
    return { score: 100, details: [] };
  }

  // Parse original animation from CSS
  const originalAnimation = parseAnimationFromCSS(originalCSS || '');

  // Use AnimationInfo if available
  if (originalAnimationInfo) {
    originalAnimation.animationName = originalAnimationInfo.name;
    if (originalAnimationInfo.duration) {
      const dur = originalAnimationInfo.duration;
      originalAnimation.duration =
        parseFloat(dur) * (dur.includes('ms') ? 1 : 1000);
    }
    if (originalAnimationInfo.timingFunction) {
      originalAnimation.timingFunction = originalAnimationInfo.timingFunction;
    }
    if (originalAnimationInfo.delay) {
      const del = originalAnimationInfo.delay;
      originalAnimation.delay =
        parseFloat(del) * (del.includes('ms') ? 1 : 1000);
    }
  }

  // If no original animation data
  if (Object.keys(originalAnimation).length === 0) {
    if (!renderedAnimation) {
      return { score: 100, details: [] };
    }
    // Rendered has animation but original doesn't
    return {
      score: 0,
      details: [
        {
          property: 'animation-presence',
          expected: 'none',
          actual: 'present',
          match: false,
          category: 'animation',
        },
      ],
    };
  }

  // If original has animation but rendered doesn't
  if (!renderedAnimation) {
    return {
      score: 0,
      details: [
        {
          property: 'animation-presence',
          expected: 'present',
          actual: 'none',
          match: false,
          category: 'animation',
        },
      ],
    };
  }

  let matchCount = 0;
  let totalCount = 0;

  // Compare animation name
  if (originalAnimation.animationName) {
    totalCount++;
    const nameMatch =
      normalizeValue(originalAnimation.animationName) ===
      normalizeValue(renderedAnimation.animationName);
    if (nameMatch) matchCount++;

    details.push({
      property: 'animation-name',
      expected: originalAnimation.animationName,
      actual: renderedAnimation.animationName,
      match: nameMatch,
      category: 'animation',
    });
  }

  // Compare duration with tolerance
  if (originalAnimation.duration !== undefined) {
    totalCount++;
    const toleranceMs = originalAnimation.duration * 0.1; // 10% tolerance
    const durationMatch =
      Math.abs(originalAnimation.duration - renderedAnimation.duration) <=
      toleranceMs;
    if (durationMatch) matchCount++;

    details.push({
      property: 'animation-duration',
      expected: `${originalAnimation.duration}ms`,
      actual: `${renderedAnimation.duration}ms`,
      match: durationMatch,
      tolerance: 10,
      category: 'animation',
    });
  }

  // Compare timing function
  if (originalAnimation.timingFunction) {
    totalCount++;
    const timingMatch =
      normalizeValue(originalAnimation.timingFunction) ===
      normalizeValue(renderedAnimation.timingFunction);
    if (timingMatch) matchCount++;

    details.push({
      property: 'animation-timing-function',
      expected: originalAnimation.timingFunction,
      actual: renderedAnimation.timingFunction,
      match: timingMatch,
      category: 'animation',
    });
  }

  // Compare delay
  if (originalAnimation.delay !== undefined) {
    totalCount++;
    const toleranceMs = Math.max(50, originalAnimation.delay * 0.1);
    const delayMatch =
      Math.abs(originalAnimation.delay - renderedAnimation.delay) <= toleranceMs;
    if (delayMatch) matchCount++;

    details.push({
      property: 'animation-delay',
      expected: `${originalAnimation.delay}ms`,
      actual: `${renderedAnimation.delay}ms`,
      match: delayMatch,
      tolerance: 10,
      category: 'animation',
    });
  }

  // Compare iteration count
  if (originalAnimation.iterationCount) {
    totalCount++;
    const iterationMatch =
      normalizeValue(originalAnimation.iterationCount) ===
      normalizeValue(renderedAnimation.iterationCount);
    if (iterationMatch) matchCount++;

    details.push({
      property: 'animation-iteration-count',
      expected: originalAnimation.iterationCount,
      actual: renderedAnimation.iterationCount,
      match: iterationMatch,
      category: 'animation',
    });
  }

  // Compare direction
  if (originalAnimation.direction) {
    totalCount++;
    const directionMatch =
      normalizeValue(originalAnimation.direction) ===
      normalizeValue(renderedAnimation.direction);
    if (directionMatch) matchCount++;

    details.push({
      property: 'animation-direction',
      expected: originalAnimation.direction,
      actual: renderedAnimation.direction,
      match: directionMatch,
      category: 'animation',
    });
  }

  const score = totalCount > 0 ? (matchCount / totalCount) * 100 : 100;
  return { score, details };
}

// ============================================
// Main Fidelity Calculation Function
// ============================================

/**
 * Calculate fidelity score between original extracted skill and rendered output
 *
 * @param original - The original ExtractedSkill
 * @param rendered - The RenderedSkill from actual rendering
 * @param config - Optional configuration for fidelity checking
 * @returns FidelityScore with detailed comparison results
 */
export function calculateFidelity(
  original: ExtractedSkill,
  rendered: RenderedSkill,
  config: Partial<FidelityCheckConfig> = {}
): FidelityScore {
  const fullConfig: FidelityCheckConfig = {
    ...DEFAULT_FIDELITY_CONFIG,
    ...config,
  };

  // Parse original CSS to properties for layout comparison
  const originalStyleProperties = parseCSSToProperties(original.css || '');

  // Compare style properties
  const styleResult = compareStyleProperties(
    original.css,
    rendered.computedStyles,
    fullConfig
  );

  // Compare layout structure
  const layoutResult = compareLayoutStructure(
    original.html,
    rendered.renderedHtml,
    originalStyleProperties,
    rendered.computedStyles,
    rendered.children,
    fullConfig
  );

  // Compare animation timing
  const animationResult = compareAnimationTiming(
    original.css,
    rendered.animationState,
    undefined, // Could be enhanced to pass AnimationInfo if available
    fullConfig
  );

  // Combine all details
  const allDetails = [
    ...styleResult.details,
    ...layoutResult.details,
    ...animationResult.details,
  ];

  // Calculate weighted overall score
  const overall =
    styleResult.score * fullConfig.styleWeight +
    layoutResult.score * fullConfig.layoutWeight +
    animationResult.score * fullConfig.animationWeight;

  // Generate mismatch summary
  const mismatchSummary = generateMismatchSummary(allDetails, fullConfig);

  return {
    layoutMatch: Math.round(layoutResult.score * 100) / 100,
    styleMatch: Math.round(styleResult.score * 100) / 100,
    animationMatch: Math.round(animationResult.score * 100) / 100,
    overall: Math.round(overall * 100) / 100,
    details: allDetails,
    verifiedAt: Date.now(),
    mismatchSummary,
  };
}

/**
 * Generate mismatch summary from details
 */
function generateMismatchSummary(
  details: FidelityDetail[],
  config: FidelityCheckConfig
): FidelityMismatchSummary {
  const criticalSet = new Set(config.criticalProperties || []);

  const criticalMismatches: string[] = [];
  const minorMismatches: string[] = [];

  for (const detail of details) {
    if (!detail.match) {
      const summary = `${detail.property}: expected "${detail.expected}" but got "${detail.actual}"`;
      if (criticalSet.has(detail.property)) {
        criticalMismatches.push(summary);
      } else {
        minorMismatches.push(summary);
      }
    }
  }

  const matchedCount = details.filter((d) => d.match).length;

  return {
    totalProperties: details.length,
    matchedProperties: matchedCount,
    mismatchedProperties: details.length - matchedCount,
    criticalMismatches,
    minorMismatches,
  };
}

// ============================================
// Convenience Functions
// ============================================

/**
 * Quick fidelity check with pass/fail threshold
 *
 * @param original - Original ExtractedSkill
 * @param rendered - Rendered skill data
 * @param threshold - Minimum overall score to pass (default: 80)
 * @returns Object with pass status and score
 */
export function checkFidelityPass(
  original: ExtractedSkill,
  rendered: RenderedSkill,
  threshold: number = 80
): { pass: boolean; score: FidelityScore } {
  const score = calculateFidelity(original, rendered);
  return {
    pass: score.overall >= threshold,
    score,
  };
}

/**
 * Get only mismatched properties from fidelity check
 *
 * @param original - Original ExtractedSkill
 * @param rendered - Rendered skill data
 * @returns Array of mismatched FidelityDetail entries
 */
export function getMismatches(
  original: ExtractedSkill,
  rendered: RenderedSkill
): FidelityDetail[] {
  const score = calculateFidelity(original, rendered);
  return score.details.filter((d) => !d.match);
}

/**
 * Compare two CSS strings directly for fidelity
 * Useful for quick CSS-only comparison
 *
 * @param originalCSS - Original CSS string
 * @param renderedCSS - Rendered CSS string
 * @param config - Optional configuration
 * @returns Style match score (0-100)
 */
export function compareCSSFidelity(
  originalCSS: string,
  renderedCSS: string,
  config: Partial<FidelityCheckConfig> = {}
): { score: number; details: FidelityDetail[] } {
  const fullConfig = { ...DEFAULT_FIDELITY_CONFIG, ...config };
  const renderedProperties = parseCSSToProperties(renderedCSS);
  return compareStyleProperties(originalCSS, renderedProperties, fullConfig);
}

/**
 * Type guard to check if fidelity score is acceptable
 *
 * @param score - FidelityScore to check
 * @param minOverall - Minimum overall score (default: 70)
 * @param minLayout - Minimum layout score (default: 60)
 * @param minStyle - Minimum style score (default: 70)
 * @returns True if all thresholds met
 */
export function isFidelityAcceptable(
  score: FidelityScore,
  minOverall: number = 70,
  minLayout: number = 60,
  minStyle: number = 70
): boolean {
  return (
    score.overall >= minOverall &&
    score.layoutMatch >= minLayout &&
    score.styleMatch >= minStyle
  );
}
