/**
 * Design Token Extractor
 *
 * Analyzes AIComponentNode arrays to extract design system tokens:
 * - Colors: Background/text color histogram with semantic categorization
 * - Typography: Font-family, size, weight grouped by semantic role
 * - Spacing: Common margin/padding multiples
 * - Shadows, border radius, breakpoints
 */

import type { AIComponentNode } from '../types/ai-snapshot.schema';

interface ColorUsage {
  value: string;
  usageCount: number;
  contexts: ('background' | 'text' | 'border' | 'accent')[];
}

interface TypographyGroup {
  fontFamily: string;
  fontSize: string;
  fontWeight: number;
  lineHeight: string;
  usageCount: number;
}

interface SpacingValue {
  value: number;
  usageCount: number;
}

export class DesignTokenExtractor {
  private nodes: AIComponentNode[];
  private colorHistogram: Map<string, ColorUsage>;
  private typographyGroups: Map<string, TypographyGroup>;
  private spacingValues: SpacingValue[];
  private shadows: Set<string>;
  private borderRadiuses: Set<string>;
  private breakpoints: Set<number>;

  constructor(nodes: AIComponentNode[]) {
    this.nodes = nodes;
    this.colorHistogram = new Map();
    this.typographyGroups = new Map();
    this.spacingValues = [];
    this.shadows = new Set();
    this.borderRadiuses = new Set();
    this.breakpoints = new Set();
  }

  /**
   * Extract all design tokens from component nodes
   */
  extract() {
    // Analyze all nodes
    for (const node of this.nodes) {
      this.analyzeColors(node);
      this.analyzeTypography(node);
      this.analyzeSpacing(node);
      this.analyzeShadows(node);
      this.analyzeBorderRadius(node);
      this.analyzeBreakpoints(node);
    }

    // Generate design tokens
    return {
      colors: this.categorizeColors(),
      typography: this.categorizeTypography(),
      spacing: this.generateSpacingScale(),
      shadows: this.extractShadows(),
      borderRadius: this.extractBorderRadius(),
      breakpoints: this.extractBreakpoints(),
    };
  }

  /**
   * Analyze colors from computed styles
   */
  private analyzeColors(node: AIComponentNode) {
    const styles = node.styles.computed;

    // Background colors
    for (const prop of Object.keys(styles)) {
      if (
        prop.includes('background') &&
        !prop.includes('image') &&
        !prop.includes('position')
      ) {
        const value = styles[prop];
        if (this.isValidColor(value)) {
          this.recordColor(value, 'background');
        }
      }

      // Text colors
      if (prop === 'color') {
        const value = styles[prop];
        if (this.isValidColor(value)) {
          this.recordColor(value, 'text');
        }
      }

      // Border colors
      if (prop.includes('border') && prop.includes('color')) {
        const value = styles[prop];
        if (this.isValidColor(value)) {
          this.recordColor(value, 'border');
        }
      }

      // Accent colors (box-shadow often uses accent colors)
      if (prop === 'box-shadow' || prop === 'text-shadow') {
        const value = styles[prop];
        const colorMatch = value.match(/rgba?\([^)]+\)|#[a-fA-F0-9]{3,8}/);
        if (colorMatch && this.isValidColor(colorMatch[0])) {
          this.recordColor(colorMatch[0], 'accent');
        }
      }
    }
  }

  /**
   * Record color usage in histogram
   */
  private recordColor(value: string, context: ColorUsage['contexts'][number]) {
    const normalized = this.normalizeColor(value);
    if (!normalized) return;

    const existing = this.colorHistogram.get(normalized);
    if (existing) {
      existing.usageCount++;
      if (!existing.contexts.includes(context)) {
        existing.contexts.push(context);
      }
    } else {
      this.colorHistogram.set(normalized, {
        value: normalized,
        usageCount: 1,
        contexts: [context],
      });
    }
  }

  /**
   * Normalize color to standard format
   */
  private normalizeColor(color: string): string | null {
    if (!color || color === 'transparent' || color === 'none' || color === 'inherit') {
      return null;
    }

    // Convert rgb/rgba to hex for consistency
    const rgbMatch = color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/i);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]);
      const g = parseInt(rgbMatch[2]);
      const b = parseInt(rgbMatch[3]);
      const a = rgbMatch[4] ? parseFloat(rgbMatch[4]) : 1;
      
      if (a < 1) {
        return color; // Keep rgba for transparency
      }
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }

    // Normalize hex format
    const hexMatch = color.match(/^#?([a-fA-F0-9]{3,8})$/);
    if (hexMatch) {
      let hex = hexMatch[1];
      if (hex.length === 3) {
        hex = hex.split('').map(c => c + c).join('');
      }
      if (hex.length === 6) {
        return `#${hex.toLowerCase()}`;
      }
    }

    return color;
  }

  /**
   * Check if value is a valid color
   */
  private isValidColor(value: string): boolean {
    if (!value) return false;
    const normalized = this.normalizeColor(value);
    return normalized !== null && 
           !['none', 'transparent', 'inherit', 'currentColor', 'auto'].includes(value);
  }

  /**
   * Categorize colors into semantic tokens
   */
  private categorizeColors() {
    const colors: Record<string, { value: string; usageCount: number; cssVariable?: string }> = {};

    // Sort by usage count
    const sortedColors = Array.from(this.colorHistogram.entries())
      .sort((a, b) => b[1].usageCount - a[1].usageCount);

    // Categorize by usage context
    const backgroundColors = sortedColors.filter(([, c]) => c.contexts.includes('background'));
    const textColors = sortedColors.filter(([, c]) => c.contexts.includes('text'));

    // Primary color: most used background or accent color
    if (backgroundColors.length > 0) {
      colors['primary'] = {
        value: backgroundColors[0][1].value,
        usageCount: backgroundColors[0][1].usageCount,
        cssVariable: this.guessCssVariable('primary'),
      };
    } else if (sortedColors.length > 0) {
      colors['primary'] = {
        value: sortedColors[0][1].value,
        usageCount: sortedColors[0][1].usageCount,
        cssVariable: this.guessCssVariable('primary'),
      };
    }

    // Secondary color: second most used
    if (backgroundColors.length > 1) {
      colors['secondary'] = {
        value: backgroundColors[1][1].value,
        usageCount: backgroundColors[1][1].usageCount,
        cssVariable: this.guessCssVariable('secondary'),
      };
    } else if (sortedColors.length > 1) {
      colors['secondary'] = {
        value: sortedColors[1][1].value,
        usageCount: sortedColors[1][1].usageCount,
        cssVariable: this.guessCssVariable('secondary'),
      };
    }

    // Background colors
    const backgrounds = backgroundColors.slice(0, 5);
    backgrounds.forEach(([, color], i) => {
      const id = i === 0 ? 'background' : `background-${i + 1}`;
      colors[id] = {
        value: color.value,
        usageCount: color.usageCount,
        cssVariable: this.guessCssVariable(id),
      };
    });

    // Text colors
    const text = textColors.slice(0, 5);
    text.forEach(([, color], i) => {
      const id = i === 0 ? 'text' : `text-${i + 1}`;
      colors[id] = {
        value: color.value,
        usageCount: color.usageCount,
        cssVariable: this.guessCssVariable(id),
      };
    });

    // Accent colors (from shadows, borders)
    const accentColors = sortedColors.filter(([, c]) => c.contexts.includes('accent'));
    accentColors.slice(0, 3).forEach(([, color], i) => {
      colors[`accent-${i + 1}`] = {
        value: color.value,
        usageCount: color.usageCount,
        cssVariable: this.guessCssVariable(`accent-${i + 1}`),
      };
    });

    return colors;
  }

  /**
   * Guess CSS variable name from semantic id
   */
  private guessCssVariable(id: string): string {
    const map: Record<string, string> = {
      primary: '--color-primary',
      secondary: '--color-secondary',
      background: '--color-background',
      text: '--color-text',
    };
    return map[id] || `--color-${id}`;
  }

  /**
   * Analyze typography from nodes
   */
  private analyzeTypography(node: AIComponentNode) {
    const styles = node.styles.computed;
    const props = node.props;

    // Extract font properties
    const fontFamily = styles['font-family'] || 'sans-serif';
    const fontSize = styles['font-size'] || '16px';
    const fontWeight = parseInt(styles['font-weight'] || '400', 10) || 400;
    const lineHeight = styles['line-height'] || '1.5';

    // Determine semantic category based on tag name and font properties
    const category = this.determineTypographyCategory(props.tagName, fontSize, fontWeight);

    // Record in group
    const key = `${category}_${fontFamily}_${fontSize}_${fontWeight}`;
    const existing = this.typographyGroups.get(key);

    if (existing) {
      existing.usageCount++;
    } else {
      this.typographyGroups.set(key, {
        fontFamily,
        fontSize,
        fontWeight,
        lineHeight,
        usageCount: 1,
      });
    }
  }

  /**
   * Determine typography category based on tag and font properties
   */
  private determineTypographyCategory(tag: string, fontSize: string, fontWeight: number): string {
    const sizeNum = this.parseSize(fontSize);
    const tagName = tag.toLowerCase();

    // Headings
    if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tagName)) {
      return 'heading';
    }

    // Large text
    if (sizeNum >= 24) {
      return 'heading';
    }

    // Medium text
    if (sizeNum >= 18) {
      return 'subheading';
    }

    // Small text
    if (sizeNum <= 12) {
      return 'label';
    }

    // Labels, captions
    if (['label', 'small', 'span', 'cite', 'figcaption'].includes(tagName)) {
      return 'label';
    }

    // Body text
    if (['p', 'div', 'article', 'section'].includes(tagName)) {
      return 'body';
    }

    // Default
    return 'body';
  }

  /**
   * Parse size string to number
   */
  private parseSize(size: string): number {
    if (!size) return 16;

    const match = size.match(/^(\d+(?:\.\d+)?)(px|rem|em|pt)?$/);
    if (!match) return 16;

    const value = parseFloat(match[1]);
    const unit = match[2] || 'px';

    if (unit === 'em' || unit === 'rem') {
      return value * 16; // Assume base size of 16px
    }
    if (unit === 'pt') {
      return value * (96 / 72);
    }

    return value;
  }

  /**
   * Categorize typography into semantic groups
   */
  private categorizeTypography() {
    const typography: Record<string, { fontFamily: string; fontSize: string; fontWeight: number; lineHeight: string; usageCount: number }> = {};

    // Group by category
    const byCategory: Record<string, Array<[string, TypographyGroup]>> = {
      heading: [],
      subheading: [],
      body: [],
      label: [],
    };

    const groupsArray = Array.from(this.typographyGroups.entries());
    
    for (const [key, data] of groupsArray) {
      const category = this.determineTypographyCategory('', data.fontSize, data.fontWeight);
      if (!byCategory[category]) {
        byCategory[category] = [];
      }
      byCategory[category].push([key, data]);
    }

    // Extract most used from each category
    const categories = ['heading', 'subheading', 'body', 'label'];
    categories.forEach((cat) => {
      const group = byCategory[cat];
      if (!group || group.length === 0) return;

      // Sort by usage and pick top variant
      const sorted = group
        .sort((a, b) => b[1].usageCount - a[1].usageCount)
        .slice(0, 3);

      sorted.forEach(([, data], i) => {
        const id = i === 0 ? cat : `${cat}-${i + 1}`;
        typography[id] = {
          fontFamily: data.fontFamily,
          fontSize: data.fontSize,
          fontWeight: data.fontWeight,
          lineHeight: data.lineHeight,
          usageCount: data.usageCount,
        };
      });
    });

    // Fallback: if no typography found, use defaults
    if (Object.keys(typography).length === 0) {
      typography['body'] = {
        fontFamily: 'sans-serif',
        fontSize: '16px',
        fontWeight: 400,
        lineHeight: '1.5',
        usageCount: 1,
      };
    }

    return typography;
  }

  /**
   * Analyze spacing from box model
   */
  private analyzeSpacing(node: AIComponentNode) {
    const boxModel = node.styles.boxModel;
    const computed = node.styles.computed;

    // Margin values
    const margins = [
      boxModel.margin.top,
      boxModel.margin.right,
      boxModel.margin.bottom,
      boxModel.margin.left,
    ];

    // Padding values
    const paddings = [
      boxModel.padding.top,
      boxModel.padding.right,
      boxModel.padding.bottom,
      boxModel.padding.left,
    ];

    // Gap values (for flex/grid)
    if (computed.gap) {
      const gapMatch = computed.gap.match(/^(\d+(?:\.\d+)?)(px|rem|em)?$/);
      if (gapMatch) {
        const value = this.parseSize(gapMatch[0]);
        this.recordSpacing(value);
      }
    }

    // Record all spacing values
    [...margins, ...paddings].forEach((value) => {
      if (value > 0 && value < 200) { // Filter out extreme values
        this.recordSpacing(value);
      }
    });
  }

  /**
   * Record spacing value
   */
  private recordSpacing(value: number) {
    const existing = this.spacingValues.find((s) => Math.abs(s.value - value) < 0.5);
    if (existing) {
      existing.usageCount++;
    } else {
      this.spacingValues.push({ value, usageCount: 1 });
    }
  }

  /**
   * Generate spacing scale from common multiples
   */
  private generateSpacingScale(): number[] {
    if (this.spacingValues.length === 0) {
      return [0, 4, 8, 12, 16, 24, 32, 48, 64];
    }

    // Find base unit (most common small value <= 8)
    const smallValues = this.spacingValues
      .filter((s) => s.value <= 8)
      .sort((a, b) => b.usageCount - a.usageCount);
    
    const baseUnit = smallValues.length > 0 ? smallValues[0].value : 4;

    // Generate scale: 0, 1x, 2x, 3x, 4x, 6x, 8x, 12x, 16x
    const scale = [0, baseUnit, baseUnit * 2, baseUnit * 3, baseUnit * 4, baseUnit * 6, baseUnit * 8, baseUnit * 12, baseUnit * 16];

    // Round to nearest integer
    const rounded = scale.map((v) => Math.round(v));

    // Merge with frequently used values
    const frequentValues = this.spacingValues
      .filter((s) => s.usageCount >= 5)
      .map((s) => Math.round(s.value))
      .sort((a, b) => a - b);

    // Combine and deduplicate
    const combinedSet = new Set([...rounded, ...frequentValues]);
    const combined = Array.from(combinedSet).sort((a, b) => a - b);

    // Limit to reasonable range
    return combined.filter((v: number) => v >= 0 && v <= 128).slice(0, 12);
  }

  /**
   * Analyze box shadows
   */
  private analyzeShadows(node: AIComponentNode) {
    const styles = node.styles.computed;
    const shadow = styles['box-shadow'];

    if (shadow && shadow !== 'none' && shadow !== 'inherit') {
      this.shadows.add(shadow);
    }
  }

  /**
   * Extract unique shadows
   */
  private extractShadows(): string[] {
    return Array.from(this.shadows).slice(0, 10);
  }

  /**
   * Analyze border radius
   */
  private analyzeBorderRadius(node: AIComponentNode) {
    const styles = node.styles.computed;

    for (const prop of Object.keys(styles)) {
      if (prop.includes('border-radius')) {
        const value = styles[prop];
        if (value && value !== '0' && value !== 'none') {
          this.borderRadiuses.add(value);
        }
      }
    }
  }

  /**
   * Extract unique border radius values
   */
  private extractBorderRadius(): string[] {
    return Array.from(this.borderRadiuses).slice(0, 8);
  }

  /**
   * Analyze breakpoints from layout styles
   */
  private analyzeBreakpoints(node: AIComponentNode) {
    const styles = node.styles.computed;

    // Look for max-width values that might indicate breakpoints
    const maxWidth = styles['max-width'];
    if (maxWidth) {
      const match = maxWidth.match(/^(\d+(?:\.\d+)?)(px|rem|em)?$/);
      if (match) {
        const value = this.parseSize(maxWidth);
        // Common breakpoint ranges
        if (value >= 576 && value <= 1400) {
          this.breakpoints.add(value);
        }
      }
    }
  }

  /**
   * Extract breakpoints
   */
  private extractBreakpoints(): number[] {
    const breakpointsArray = Array.from(this.breakpoints).sort((a, b) => a - b);

    // Fallback to common breakpoints if none found
    if (breakpointsArray.length === 0) {
      return [576, 768, 992, 1200, 1400];
    }

    return breakpointsArray.slice(0, 10);
  }
}

/**
 * Factory function to extract design tokens
 */
export function extractDesignTokens(nodes: AIComponentNode[]) {
  const extractor = new DesignTokenExtractor(nodes);
  return extractor.extract();
}

export default DesignTokenExtractor;
