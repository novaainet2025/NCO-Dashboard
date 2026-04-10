/**
import { Container, Group, Layout, Map } from 'lucide-react';

 * NCO Web Downloader - Style Extractor
 *
 * Extracts CSS styles: colors, typography, spacing, shadows, borders
 */

import type {
  ExtractedSkill,
  ColorPalette,
  ColorInfo,
  ColorUsage,
  TypographySystem,
  FontFamily,
  FontSizeScale,
  SpacingSystem,
  SpacingValue,
  ShadowSystem,
  ShadowValue,
  BorderSystem,
  BorderRadius,
  CSSRuleInfo,
  ParsedStylesheet,
  SkillMetadata,
  LayoutContext,
  ParentStyleContext,
  MediaQueryInfo,
  FontFaceInfo,
} from './types';

// Color regex patterns
const COLOR_PATTERNS = {
  hex: /#([0-9a-fA-F]{3,8})\b/g,
  rgb: /rgba?\s*\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([\d.]+))?\s*\)/g,
  hsl: /hsla?\s*\(\s*([\d.]+)\s*,\s*([\d.]+)%?\s*,\s*([\d.]+)%?(?:\s*,\s*([\d.]+))?\s*\)/g,
  named: /\b(transparent|currentColor|inherit)\b/gi,
};

// Common CSS properties by category
const PROPERTY_CATEGORIES = {
  color: ['color', 'background-color', 'border-color', 'fill', 'stroke', 'outline-color'],
  typography: [
    'font-family',
    'font-size',
    'font-weight',
    'line-height',
    'letter-spacing',
    'text-transform',
  ],
  spacing: ['margin', 'padding', 'gap', 'row-gap', 'column-gap'],
  shadow: ['box-shadow', 'text-shadow', 'filter'],
  border: ['border', 'border-radius', 'border-width', 'border-style', 'outline'],
};

import { parseCSS, parseProperties } from './css-parser';

export class StyleExtractor {
  private css: string;
  private html: string;
  private parsedRules: CSSRuleInfo[] = [];
  private colorMap: Map<string, ColorInfo> = new Map();
  private fontMap: Map<string, FontFamily> = new Map();
  private cssVariables: Map<string, string> = new Map();
  private parsedStylesheet: ParsedStylesheet | null = null;

  constructor(html: string, css: string) {
    this.html = html;
    this.css = css;
  }

  /**
   * Parse CSS content into structured rules
   */
  parseCSS(): ParsedStylesheet {
    const parsed = parseCSS(this.css);
    this.parsedRules = parsed.rules;
    this.parsedStylesheet = parsed;

    // Extract CSS variables from :root and html selectors
    this.extractCSSVariables();

    return parsed;
  }

  /**
   * Extract CSS variables from all selectors
   * Populates the cssVariables map with global scope priority
   */
  private extractCSSVariables(): void {
    // First pass: Global variables (highest priority for resolution)
    for (const rule of this.parsedRules) {
      const selector = rule.selector.toLowerCase();
      // :root, html, body vary in specificity but are generally global
      if (selector === ':root' || selector === 'html' || selector === 'body') {
        for (const [prop, value] of Object.entries(rule.properties)) {
          if (prop.startsWith('--')) {
            this.cssVariables.set(prop, value);
          }
        }
      }
    }

    // Second pass: Any other variables found (fallback)
    // We collect these because sometimes variables are scoped to a container but we want to resolve them if possible
    for (const rule of this.parsedRules) {
      for (const [prop, value] of Object.entries(rule.properties)) {
        if (prop.startsWith('--') && !this.cssVariables.has(prop)) {
          this.cssVariables.set(prop, value);
        }
      }
    }
  }

  private extractMinWidth(query: string): number | undefined {
    const match = /min-width:\s*([\d.]+)(px|em|rem)?/i.exec(query);
    return match ? parseFloat(match[1]) : undefined;
  }

  private extractMaxWidth(query: string): number | undefined {
    const match = /max-width:\s*([\d.]+)(px|em|rem)?/i.exec(query);
    return match ? parseFloat(match[1]) : undefined;
  }

  /**
   * Extract color palette from CSS
   */
  extractColors(): ColorPalette {
    const allColors: Map<string, { count: number; usages: ColorUsage[] }> = new Map();

    // Extract colors from all rules
    for (const rule of this.parsedRules) {
      for (const [prop, value] of Object.entries(rule.properties)) {
        const usage = this.getColorUsage(prop);
        const colors = this.extractColorsFromValue(value);

        for (const color of colors) {
          const normalized = this.normalizeColor(color);
          if (normalized) {
            const existing = allColors.get(normalized);
            if (existing) {
              existing.count++;
              if (!existing.usages.includes(usage)) {
                existing.usages.push(usage);
              }
            } else {
              allColors.set(normalized, { count: 1, usages: [usage] });
            }
          }
        }
      }
    }

    // Categorize colors
    const sortedColors = Array.from(allColors.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .map(([value, info]) => ({
        value,
        format: this.getColorFormat(value),
        usage: info.usages,
      })) as ColorInfo[];

    return this.categorizeColors(sortedColors);
  }

  private extractColorsFromValue(value: string): string[] {
    const colors: string[] = [];

    // Hex colors
    let match;
    const hexRegex = /#([0-9a-fA-F]{3,8})\b/g;
    while ((match = hexRegex.exec(value)) !== null) {
      colors.push(match[0]);
    }

    // RGB/RGBA colors
    const rgbRegex =
      /rgba?\s*\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*[\d.]+)?\s*\)/g;
    while ((match = rgbRegex.exec(value)) !== null) {
      colors.push(match[0]);
    }

    // HSL/HSLA colors
    const hslRegex =
      /hsla?\s*\(\s*[\d.]+\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?(?:\s*,\s*[\d.]+)?\s*\)/g;
    while ((match = hslRegex.exec(value)) !== null) {
      colors.push(match[0]);
    }

    return colors;
  }

  private getColorUsage(property: string): ColorUsage {
    if (property.includes('background')) return 'background';
    if (property === 'color') return 'text';
    if (property.includes('border')) return 'border';
    if (property.includes('shadow')) return 'shadow';
    return 'accent';
  }

  /**
   * P0-2: CSS 키워드 필터링 추가
   * transparent, inherit, initial, unset, currentColor 등을 유효 색상으로 잘못 추출하는 것 방지
   */
  private static readonly CSS_COLOR_KEYWORDS = [
    'transparent',
    'inherit',
    'initial',
    'unset',
    'currentColor',
    'currentcolor',
    'none',
    'auto',
  ];

  private normalizeColor(color: string): string | null {
    // P0-2: CSS 키워드 필터링
    const trimmed = color.trim().toLowerCase();
    if (StyleExtractor.CSS_COLOR_KEYWORDS.some((kw) => kw.toLowerCase() === trimmed)) {
      return null;
    }
    return color.toLowerCase().replace(/\s+/g, '');
  }

  private getColorFormat(color: string): 'hex' | 'rgb' | 'rgba' | 'hsl' | 'hsla' {
    if (color.startsWith('#')) return 'hex';
    if (color.startsWith('rgba')) return 'rgba';
    if (color.startsWith('rgb')) return 'rgb';
    if (color.startsWith('hsla')) return 'hsla';
    if (color.startsWith('hsl')) return 'hsl';
    return 'hex';
  }

  private categorizeColors(colors: ColorInfo[]): ColorPalette {
    const primary: ColorInfo[] = [];
    const secondary: ColorInfo[] = [];
    const accent: ColorInfo[] = [];
    const neutral: ColorInfo[] = [];
    const semantic: ColorPalette['semantic'] = {};

    for (const color of colors) {
      const hex = this.toHex(color.value);
      const hsl = this.hexToHsl(hex);

      if (!hsl) continue;

      // Semantic colors detection
      if (this.isGreenish(hsl) && !semantic.success) {
        semantic.success = color;
        continue;
      }
      if (this.isReddish(hsl) && !semantic.error) {
        semantic.error = color;
        continue;
      }
      if (this.isYellowish(hsl) && !semantic.warning) {
        semantic.warning = color;
        continue;
      }
      if (this.isBluish(hsl) && hsl.s > 50 && !semantic.info) {
        semantic.info = color;
        continue;
      }

      // Neutral detection (low saturation)
      if (hsl.s < 15) {
        neutral.push(color);
        continue;
      }

      // Categorize by usage count and saturation
      if (primary.length < 3) {
        primary.push(color);
      } else if (secondary.length < 3) {
        secondary.push(color);
      } else {
        accent.push(color);
      }
    }

    return { primary, secondary, accent, neutral, semantic };
  }

  private toHex(color: string): string {
    if (color.startsWith('#')) return color;

    // Convert rgb to hex
    const rgbMatch = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color);
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]).toString(16).padStart(2, '0');
      const g = parseInt(rgbMatch[2]).toString(16).padStart(2, '0');
      const b = parseInt(rgbMatch[3]).toString(16).padStart(2, '0');
      return `#${r}${g}${b}`;
    }

    return color;
  }

  private hexToHsl(hex: string): { h: number; s: number; l: number } | null {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) return null;

    const r = parseInt(result[1], 16) / 255;
    const g = parseInt(result[2], 16) / 255;
    const b = parseInt(result[3], 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

      switch (max) {
        case r:
          h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
          break;
        case g:
          h = ((b - r) / d + 2) / 6;
          break;
        case b:
          h = ((r - g) / d + 4) / 6;
          break;
      }
    }

    return { h: h * 360, s: s * 100, l: l * 100 };
  }

  private isGreenish(hsl: { h: number; s: number; l: number }): boolean {
    return hsl.h >= 80 && hsl.h <= 170 && hsl.s > 30;
  }

  private isReddish(hsl: { h: number; s: number; l: number }): boolean {
    return (hsl.h <= 20 || hsl.h >= 340) && hsl.s > 30;
  }

  private isYellowish(hsl: { h: number; s: number; l: number }): boolean {
    return hsl.h >= 35 && hsl.h <= 65 && hsl.s > 30;
  }

  private isBluish(hsl: { h: number; s: number; l: number }): boolean {
    return hsl.h >= 190 && hsl.h <= 260;
  }

  /**
   * Extract typography system
   */
  extractTypography(): TypographySystem {
    const fontFamilies: Map<string, FontFamily> = new Map();
    const fontSizes: Set<string> = new Set();
    const fontWeights: Set<number> = new Set();
    const lineHeights: Set<string> = new Set();
    const letterSpacings: Set<string> = new Set();

    for (const rule of this.parsedRules) {
      const props = rule.properties;

      // Font families
      if (props['font-family']) {
        const families = props['font-family'].split(',').map((f) => f.trim().replace(/['"]/g, ''));
        const primary = families[0];
        const fallbacks = families.slice(1);

        if (primary && !fontFamilies.has(primary)) {
          fontFamilies.set(primary, {
            name: primary,
            fallbacks,
            category: this.categorizeFontFamily(primary, fallbacks),
          });
        }
      }

      // Font sizes
      if (props['font-size']) {
        fontSizes.add(props['font-size']);
      }

      // Font weights
      if (props['font-weight']) {
        const weight = this.normalizeFontWeight(props['font-weight']);
        if (weight) fontWeights.add(weight);
      }

      // Line heights
      if (props['line-height']) {
        lineHeights.add(props['line-height']);
      }

      // Letter spacing
      if (props['letter-spacing']) {
        letterSpacings.add(props['letter-spacing']);
      }
    }

    return {
      fontFamilies: Array.from(fontFamilies.values()),
      fontSizes: this.normalizeFontSizes(Array.from(fontSizes)),
      fontWeights: Array.from(fontWeights).sort((a, b) => a - b),
      lineHeights: Array.from(lineHeights),
      letterSpacings: Array.from(letterSpacings),
    };
  }

  private categorizeFontFamily(
    name: string,
    fallbacks: string[]
  ): FontFamily['category'] {
    const lower = name.toLowerCase();
    const all = [lower, ...fallbacks.map((f) => f.toLowerCase())].join(' ');

    if (all.includes('mono') || all.includes('courier') || all.includes('consolas')) {
      return 'monospace';
    }
    if (all.includes('serif') && !all.includes('sans')) {
      return 'serif';
    }
    if (all.includes('display') || all.includes('heading')) {
      return 'display';
    }
    if (all.includes('hand') || all.includes('cursive') || all.includes('script')) {
      return 'handwriting';
    }
    return 'sans-serif';
  }

  private normalizeFontWeight(weight: string): number | null {
    const num = parseInt(weight);
    if (!isNaN(num)) return num;

    const map: Record<string, number> = {
      thin: 100,
      hairline: 100,
      extralight: 200,
      ultralight: 200,
      light: 300,
      normal: 400,
      regular: 400,
      medium: 500,
      semibold: 600,
      demibold: 600,
      bold: 700,
      extrabold: 800,
      ultrabold: 800,
      black: 900,
      heavy: 900,
    };

    return map[weight.toLowerCase()] || null;
  }

  private normalizeFontSizes(sizes: string[]): FontSizeScale[] {
    const parsed = sizes
      .map((s) => {
        const numMatch = /^([\d.]+)(px|rem|em|%)?$/.exec(s);
        if (numMatch) {
          const value = parseFloat(numMatch[1]);
          const unit = numMatch[2] || 'px';
          let pixelValue = value;

          if (unit === 'rem' || unit === 'em') {
            pixelValue = value * 16;
          } else if (unit === '%') {
            pixelValue = (value / 100) * 16;
          }

          return { value: s, pixelValue };
        }
        return null;
      })
      .filter((x): x is { value: string; pixelValue: number } => x !== null)
      .sort((a, b) => a.pixelValue - b.pixelValue);

    const scaleNames = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl', '6xl'];

    return parsed.map((item, i) => ({
      name: scaleNames[Math.min(i, scaleNames.length - 1)],
      value: item.value,
      pixelValue: item.pixelValue,
    }));
  }

  /**
   * Extract spacing system
   */
  extractSpacing(): SpacingSystem {
    const spacingValues: Set<string> = new Set();
    const gaps: Set<string> = new Set();
    const containerWidths: Map<string, string> = new Map();

    for (const rule of this.parsedRules) {
      const props = rule.properties;

      // Margin and padding values
      for (const prop of ['margin', 'padding', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right']) {
        if (props[prop]) {
          const values = props[prop].split(/\s+/);
          for (const v of values) {
            if (v !== 'auto' && v !== '0') {
              spacingValues.add(v);
            }
          }
        }
      }

      // Gap values
      for (const prop of ['gap', 'row-gap', 'column-gap', 'grid-gap']) {
        if (props[prop]) {
          gaps.add(props[prop]);
        }
      }

      // Container max-widths
      if (props['max-width'] && rule.selector.includes('container')) {
        containerWidths.set(rule.selector, props['max-width']);
      }
    }

    return {
      scale: this.normalizeSpacingScale(Array.from(spacingValues)),
      containerMaxWidths: Array.from(containerWidths.entries()).map(([selector, maxWidth]) => ({
        breakpoint: selector,
        maxWidth,
      })),
      gaps: Array.from(gaps),
    };
  }

  private normalizeSpacingScale(values: string[]): SpacingValue[] {
    const parsed = values
      .map((v) => {
        const match = /^([\d.]+)(px|rem|em)?$/.exec(v);
        if (match) {
          const num = parseFloat(match[1]);
          const unit = match[2] || 'px';
          let pixelValue = num;

          if (unit === 'rem' || unit === 'em') {
            pixelValue = num * 16;
          }

          return { value: v, pixelValue };
        }
        return null;
      })
      .filter((x): x is { value: string; pixelValue: number } => x !== null)
      .sort((a, b) => a.pixelValue - b.pixelValue);

    // Deduplicate by pixel value
    const unique = parsed.reduce(
      (acc, item) => {
        if (!acc.some((x) => Math.abs(x.pixelValue - item.pixelValue) < 1)) {
          acc.push(item);
        }
        return acc;
      },
      [] as { value: string; pixelValue: number }[]
    );

    return unique.map((item, i) => ({
      name: String(i),
      value: item.value,
      pixelValue: item.pixelValue,
    }));
  }

  /**
   * Extract shadow system
   */
  extractShadows(): ShadowSystem {
    const shadows: Map<string, { value: string; selectors: string[] }> = new Map();

    for (const rule of this.parsedRules) {
      if (rule.properties['box-shadow']) {
        const value = rule.properties['box-shadow'];
        if (value !== 'none') {
          const existing = shadows.get(value);
          if (existing) {
            existing.selectors.push(rule.selector);
          } else {
            shadows.set(value, { value, selectors: [rule.selector] });
          }
        }
      }
    }

    const sortedShadows = Array.from(shadows.values()).sort(
      (a, b) => b.selectors.length - a.selectors.length
    );

    const sizeNames = ['sm', 'md', 'lg', 'xl', '2xl'];

    return {
      shadows: sortedShadows.slice(0, 10).map((shadow, i) => ({
        name: sizeNames[Math.min(i, sizeNames.length - 1)],
        value: shadow.value,
        usage: this.guessShadowUsage(shadow.selectors),
      })),
    };
  }

  private guessShadowUsage(selectors: string[]): ShadowValue['usage'] {
    const all = selectors.join(' ').toLowerCase();
    if (all.includes('card')) return 'card';
    if (all.includes('btn') || all.includes('button')) return 'button';
    if (all.includes('modal') || all.includes('dialog')) return 'modal';
    if (all.includes('dropdown') || all.includes('menu')) return 'dropdown';
    return 'general';
  }

  /**
   * Extract border system
   */
  extractBorders(): BorderSystem {
    const radii: Map<string, number> = new Map();
    const widths: Set<string> = new Set();
    const styles: Set<string> = new Set();
    const colors: Set<string> = new Set();

    for (const rule of this.parsedRules) {
      const props = rule.properties;

      // Border radius
      if (props['border-radius']) {
        const value = props['border-radius'];
        const match = /^([\d.]+)(px|rem|em|%)?$/.exec(value);
        if (match) {
          const num = parseFloat(match[1]);
          const unit = match[2] || 'px';
          let pixelValue = num;
          if (unit === 'rem' || unit === 'em') {
            pixelValue = num * 16;
          }
          radii.set(value, pixelValue);
        }
      }

      // Border width
      if (props['border-width']) {
        widths.add(props['border-width']);
      }
      if (props['border']) {
        const parts = props['border'].split(/\s+/);
        const widthMatch = parts.find((p) => /^\d/.test(p));
        if (widthMatch) widths.add(widthMatch);
        const styleMatch = parts.find((p) =>
          ['solid', 'dashed', 'dotted', 'double', 'none'].includes(p)
        );
        if (styleMatch) styles.add(styleMatch);
      }

      // Border style
      if (props['border-style']) {
        styles.add(props['border-style']);
      }

      // Border color
      if (props['border-color']) {
        const colorValues = this.extractColorsFromValue(props['border-color']);
        for (const c of colorValues) {
          colors.add(c);
        }
      }
    }

    const sortedRadii = Array.from(radii.entries()).sort((a, b) => a[1] - b[1]);
    const radiusNames = ['none', 'sm', 'md', 'lg', 'xl', '2xl', 'full'];

    return {
      radii: sortedRadii.map(([value, pixelValue], i) => ({
        name: radiusNames[Math.min(i, radiusNames.length - 1)],
        value,
        pixelValue,
      })),
      widths: Array.from(widths),
      styles: Array.from(styles),
      colors: Array.from(colors),
    };
  }

  /**
   * Convert extracted styles to ExtractedSkill format
   */
  toSkills(): ExtractedSkill[] {
    const skills: ExtractedSkill[] = [];
    const timestamp = Date.now();

    // Color palette skill
    const colors = this.extractColors();
    if (colors.primary.length > 0 || colors.neutral.length > 0) {
      skills.push({
        id: `color-palette-${timestamp}`,
        name: 'Color Palette',
        type: 'style',
        category: 'color-palette',
        description: `Extracted color system with ${colors.primary.length} primary, ${colors.neutral.length} neutral colors`,
        css: this.generateColorCSS(colors),
        tags: ['color', 'palette', 'design-system'],
        metadata: this.createMetadata(3),
        confidence: 0.95,
        createdAt: timestamp,
      });
    }

    // Typography skill
    const typography = this.extractTypography();
    if (typography.fontFamilies.length > 0 || typography.fontSizes.length > 0) {
      skills.push({
        id: `typography-${timestamp}`,
        name: 'Typography System',
        type: 'style',
        category: 'typography',
        description: `${typography.fontFamilies.length} font families, ${typography.fontSizes.length} sizes`,
        css: this.generateTypographyCSS(typography),
        tags: ['typography', 'fonts', 'design-system'],
        metadata: this.createMetadata(4),
        confidence: 0.9,
        createdAt: timestamp,
      });
    }

    // Spacing skill
    const spacing = this.extractSpacing();
    if (spacing.scale.length > 0) {
      skills.push({
        id: `spacing-${timestamp}`,
        name: 'Spacing System',
        type: 'style',
        category: 'spacing',
        description: `${spacing.scale.length} spacing values`,
        css: this.generateSpacingCSS(spacing),
        tags: ['spacing', 'layout', 'design-system'],
        metadata: this.createMetadata(2),
        confidence: 0.85,
        createdAt: timestamp,
      });
    }

    // Shadow skill
    const shadows = this.extractShadows();
    if (shadows.shadows.length > 0) {
      skills.push({
        id: `shadows-${timestamp}`,
        name: 'Shadow System',
        type: 'style',
        category: 'shadow',
        description: `${shadows.shadows.length} shadow styles`,
        css: this.generateShadowCSS(shadows),
        tags: ['shadow', 'elevation', 'design-system'],
        metadata: this.createMetadata(2),
        confidence: 0.9,
        createdAt: timestamp,
      });
    }

    // Border skill
    const borders = this.extractBorders();
    if (borders.radii.length > 0) {
      skills.push({
        id: `borders-${timestamp}`,
        name: 'Border System',
        type: 'style',
        category: 'border',
        description: `${borders.radii.length} radius values`,
        css: this.generateBorderCSS(borders),
        tags: ['border', 'radius', 'design-system'],
        metadata: this.createMetadata(2),
        confidence: 0.9,
        createdAt: timestamp,
      });
    }

    return skills;
  }

  private createMetadata(complexity: number): SkillMetadata {
    return {
      complexity,
      usageCount: 0,
      dependencies: [],
    };
  }

  private generateColorCSS(colors: ColorPalette): string {
    const lines = [':root {'];

    colors.primary.forEach((c, i) => {
      lines.push(`  --color-primary-${i + 1}: ${c.value};`);
    });

    colors.secondary.forEach((c, i) => {
      lines.push(`  --color-secondary-${i + 1}: ${c.value};`);
    });

    colors.accent.forEach((c, i) => {
      lines.push(`  --color-accent-${i + 1}: ${c.value};`);
    });

    colors.neutral.forEach((c, i) => {
      lines.push(`  --color-neutral-${i + 1}: ${c.value};`);
    });

    if (colors.semantic.success) {
      lines.push(`  --color-success: ${colors.semantic.success.value};`);
    }
    if (colors.semantic.warning) {
      lines.push(`  --color-warning: ${colors.semantic.warning.value};`);
    }
    if (colors.semantic.error) {
      lines.push(`  --color-error: ${colors.semantic.error.value};`);
    }
    if (colors.semantic.info) {
      lines.push(`  --color-info: ${colors.semantic.info.value};`);
    }

    lines.push('}');
    return lines.join('\n');
  }

  private generateTypographyCSS(typography: TypographySystem): string {
    const lines = [':root {'];

    typography.fontFamilies.forEach((f, i) => {
      const fallbacks = f.fallbacks.length > 0 ? `, ${f.fallbacks.join(', ')}` : '';
      lines.push(`  --font-family-${i + 1}: "${f.name}"${fallbacks};`);
    });

    typography.fontSizes.forEach((s) => {
      lines.push(`  --font-size-${s.name}: ${s.value};`);
    });

    typography.fontWeights.forEach((w) => {
      lines.push(`  --font-weight-${w}: ${w};`);
    });

    lines.push('}');
    return lines.join('\n');
  }

  private generateSpacingCSS(spacing: SpacingSystem): string {
    const lines = [':root {'];

    spacing.scale.forEach((s, i) => {
      lines.push(`  --spacing-${i}: ${s.value};`);
    });

    spacing.containerMaxWidths.forEach((c, i) => {
      lines.push(`  --container-${i}: ${c.maxWidth};`);
    });

    lines.push('}');
    return lines.join('\n');
  }

  private generateShadowCSS(shadows: ShadowSystem): string {
    const lines = [':root {'];

    shadows.shadows.forEach((s) => {
      lines.push(`  --shadow-${s.name}: ${s.value};`);
    });

    lines.push('}');
    return lines.join('\n');
  }

  private generateBorderCSS(borders: BorderSystem): string {
    const lines = [':root {'];

    borders.radii.forEach((r) => {
      lines.push(`  --radius-${r.name}: ${r.value};`);
    });

    lines.push('}');
    return lines.join('\n');
  }

  // ============================================
  // P0-6 & P0-7: Parent Context Extraction
  // ============================================

  /**
   * P0-6: Extract layout context from parent elements
   * Captures display, flex, grid properties from ancestor elements
   */
  extractLayoutContext(selector: string, depth: number = 2): LayoutContext[] {
    const contexts: LayoutContext[] = [];

    // Layout-related properties to extract
    const layoutProps = [
      'display',
      'flex-direction',
      'flex-wrap',
      'justify-content',
      'align-items',
      'align-content',
      'gap',
      'row-gap',
      'column-gap',
      'grid-template-columns',
      'grid-template-rows',
      'grid-auto-flow',
      'position',
    ];

    // Find rules that might be parent containers
    for (const rule of this.parsedRules) {
      const props = rule.properties;
      const display = props['display'];

      // Only consider flex/grid containers as relevant parents
      if (display === 'flex' || display === 'grid' || display === 'inline-flex' || display === 'inline-grid') {
        const context: LayoutContext = {
          parentDisplay: display,
          depth: 1, // Will be determined by DOM position
        };

        if (props['flex-direction']) {
          context.parentFlexDirection = props['flex-direction'];
        }
        if (props['grid-template-columns'] || props['grid-template-rows']) {
          context.parentGridTemplate =
            `columns: ${props['grid-template-columns'] || 'auto'}, rows: ${props['grid-template-rows'] || 'auto'}`;
        }
        if (props['gap'] || props['row-gap'] || props['column-gap']) {
          context.parentGap = props['gap'] || `${props['row-gap'] || '0'} ${props['column-gap'] || '0'}`;
        }
        if (props['justify-content']) {
          context.parentJustifyContent = props['justify-content'];
        }
        if (props['align-items']) {
          context.parentAlignItems = props['align-items'];
        }
        if (props['position']) {
          context.parentPosition = props['position'];
        }

        contexts.push(context);
      }
    }

    return contexts.slice(0, depth);
  }

  /**
   * P0-7: Extract CSS styles from parent elements
   * Captures relevant inheritable and layout properties
   */
  extractParentStyles(selector: string, depth: number = 2): ParentStyleContext[] {
    const parentStyles: ParentStyleContext[] = [];

    // Properties that affect child rendering
    const relevantProps = [
      // Layout
      'display', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items',
      'gap', 'row-gap', 'column-gap',
      'grid-template-columns', 'grid-template-rows', 'grid-auto-flow',
      'position', 'overflow',
      // Sizing
      'width', 'height', 'max-width', 'max-height', 'min-width', 'min-height',
      // Spacing
      'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
      // Visual context
      'background', 'background-color',
      // Typography (inheritable)
      'font-family', 'font-size', 'line-height', 'color', 'text-align',
    ];

    // Get all container-like rules (section, div, main, article, etc.)
    const containerSelectors = this.parsedRules.filter(rule => {
      const sel = rule.selector.toLowerCase();
      return (
        sel.includes('container') ||
        sel.includes('wrapper') ||
        sel.includes('section') ||
        sel.includes('main') ||
        sel.includes('article') ||
        sel.includes('content') ||
        rule.properties['display'] === 'flex' ||
        rule.properties['display'] === 'grid'
      );
    });

    for (let d = 1; d <= depth; d++) {
      for (const rule of containerSelectors) {
        const extractedStyles: Record<string, string> = {};

        for (const prop of relevantProps) {
          if (rule.properties[prop]) {
            extractedStyles[prop] = rule.properties[prop];
          }
        }

        // Only add if we found relevant styles
        if (Object.keys(extractedStyles).length > 0) {
          parentStyles.push({
            styles: extractedStyles,
            selector: rule.selector,
            depth: d,
          });
        }
      }
    }

    // Deduplicate and limit
    const seen = new Set<string>();
    return parentStyles.filter(ps => {
      const key = JSON.stringify(ps.styles);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, depth * 3);
  }

  /**
   * Generate wrapper CSS for preserving parent context in preview
   */
  generateParentContextCSS(contexts: LayoutContext[], parentStyles: ParentStyleContext[]): string {
    const lines: string[] = [];

    // Generate wrapper styles from layout contexts
    contexts.forEach((ctx, i) => {
      const wrapperClass = `.skill-preview-wrapper-${i + 1}`;
      const props: string[] = [];

      props.push(`display: ${ctx.parentDisplay}`);

      if (ctx.parentFlexDirection) {
        props.push(`flex-direction: ${ctx.parentFlexDirection}`);
      }
      if (ctx.parentGap) {
        props.push(`gap: ${ctx.parentGap}`);
      }
      if (ctx.parentJustifyContent) {
        props.push(`justify-content: ${ctx.parentJustifyContent}`);
      }
      if (ctx.parentAlignItems) {
        props.push(`align-items: ${ctx.parentAlignItems}`);
      }

      lines.push(`${wrapperClass} { ${props.join('; ')}; }`);
    });

    // Generate inherited styles
    parentStyles.forEach((ps, i) => {
      const wrapperClass = `.skill-preview-context-${i + 1}`;
      const props = Object.entries(ps.styles)
        .map(([k, v]) => `${k}: ${v}`)
        .join('; ');

      if (props) {
        lines.push(`${wrapperClass} { ${props}; }`);
      }
    });

    return lines.join('\n');
  }

  // ============================================
  // P1-2: Style Extractor Quality Improvements
  // ============================================

  /**
   * P1-2: Resolve CSS variables in a CSS string
   * Replaces var(--variable-name) with actual values from :root
   * Supports nested variable resolution up to 10 levels deep
   *
   * @param css - CSS string containing var() references
   * @returns CSS string with all var() replaced by actual values
   *
   * @example
   * // Given :root { --primary: #3b82f6; --btn-bg: var(--primary); }
   * resolveCSSVariables('background: var(--btn-bg);')
   * // Returns: 'background: #3b82f6;'
   */
  resolveCSSVariables(css: string): string {
    // Ensure CSS variables are extracted
    if (this.cssVariables.size === 0 && this.parsedRules.length === 0) {
      this.parseCSS();
    }

    let resolved = css;
    const MAX_DEPTH = 10;
    let depth = 0;

    // var() pattern: var(--name) or var(--name, fallback)
    const varPattern = /var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)/g;

    // Keep resolving until no more var() are found or max depth reached
    while (varPattern.test(resolved) && depth < MAX_DEPTH) {
      resolved = resolved.replace(varPattern, (match, varName, fallback) => {
        const value = this.cssVariables.get(varName);
        if (value !== undefined) {
          return value;
        }
        // Use fallback if provided, otherwise keep the original
        if (fallback !== undefined) {
          return fallback.trim();
        }
        return match;
      });

      // Reset regex lastIndex for next iteration
      varPattern.lastIndex = 0;
      depth++;
    }

    return resolved;
  }

  /**
   * P1-2: Extract all media queries from the parsed CSS
   * Returns structured MediaQueryInfo with breakpoint detection
   *
   * @returns Array of MediaQueryInfo with query string, min/max widths, and nested rules
   *
   * @example
   * const mediaQueries = extractor.extractMediaQueries();
   * // Returns: [{ query: '(min-width: 768px)', minWidth: 768, rules: [...] }, ...]
   */
  extractMediaQueries(): MediaQueryInfo[] {
    // Ensure CSS is parsed
    if (!this.parsedStylesheet) {
      this.parseCSS();
    }

    if (!this.parsedStylesheet) {
      return [];
    }

    // Return already parsed media queries from the stylesheet
    const mediaQueries: MediaQueryInfo[] = this.parsedStylesheet.mediaQueries.map((mq) => ({
      query: mq.query,
      minWidth: mq.minWidth,
      maxWidth: mq.maxWidth,
      rules: mq.rules.map((rule) => ({
        selector: rule.selector,
        properties: { ...rule.properties },
        mediaQuery: mq.query,
      })),
    }));

    // Sort by minWidth (smaller breakpoints first), then by maxWidth
    return mediaQueries.sort((a, b) => {
      const aMin = a.minWidth ?? 0;
      const bMin = b.minWidth ?? 0;
      if (aMin !== bMin) return aMin - bMin;
      const aMax = a.maxWidth ?? Infinity;
      const bMax = b.maxWidth ?? Infinity;
      return aMax - bMax;
    });
  }

  /**
   * P1-2: Extract all @font-face declarations from the CSS
   * Parses font family, sources, weights, and styles
   *
   * @returns Array of FontFaceInfo with normalized URLs and parsed sources
   *
   * @example
   * const fontFaces = extractor.extractFontFaces();
   * // Returns: [{ family: 'Inter', src: ['url(inter.woff2) format("woff2")'], weight: '400' }, ...]
   */
  extractFontFaces(): FontFaceInfo[] {
    // Ensure CSS is parsed
    if (!this.parsedStylesheet) {
      this.parseCSS();
    }

    if (!this.parsedStylesheet) {
      return [];
    }

    const fontFaces: FontFaceInfo[] = [];

    for (const ff of this.parsedStylesheet.fontFaces) {
      // Normalize font-face info
      const normalizedSrc = this.normalizeFontSources(ff.src || []);

      fontFaces.push({
        family: ff.family || '',
        src: normalizedSrc,
        weight: ff.weight,
        style: ff.style,
      });
    }

    // Group by family for better organization
    return fontFaces.filter((ff) => ff.family !== '');
  }

  /**
   * Normalize font source URLs
   * Handles url(), local(), and format() declarations
   */
  private normalizeFontSources(sources: string[]): string[] {
    const normalized: string[] = [];

    for (const src of sources) {
      // Extract and normalize URL sources
      const urlMatch = /url\s*\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi;
      const localMatch = /local\s*\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi;

      let processed = src;

      // Normalize URL paths (relative to absolute if needed)
      let match;
      while ((match = urlMatch.exec(src)) !== null) {
        const url = match[1];
        // Keep URL as-is, normalization happens at download time
        processed = processed.replace(match[0], `url("${url}")`);
      }

      // Preserve local() references
      while ((match = localMatch.exec(src)) !== null) {
        const fontName = match[1];
        processed = processed.replace(match[0], `local("${fontName}")`);
      }

      normalized.push(processed.trim());
    }

    return normalized;
  }

  /**
   * Get all extracted CSS variables
   * @returns Map of CSS variable names to their values
   */
  getCSSVariables(): Map<string, string> {
    if (this.cssVariables.size === 0 && this.parsedRules.length === 0) {
      this.parseCSS();
    }
    return new Map(this.cssVariables);
  }

  /**
   * Get common breakpoints from extracted media queries
   * @returns Array of breakpoint objects with name and width
   */
  getBreakpoints(): { name: string; minWidth?: number; maxWidth?: number }[] {
    const mediaQueries = this.extractMediaQueries();
    const breakpoints: { name: string; minWidth?: number; maxWidth?: number }[] = [];

    // Common breakpoint mappings
    const breakpointNames: Record<number, string> = {
      320: 'xs',
      375: 'xs',
      480: 'sm',
      640: 'sm',
      768: 'md',
      1024: 'lg',
      1280: 'xl',
      1440: '2xl',
      1536: '2xl',
      1920: '3xl',
    };

    for (const mq of mediaQueries) {
      if (mq.minWidth !== undefined) {
        const name = breakpointNames[mq.minWidth] || `${mq.minWidth}px`;
        breakpoints.push({
          name,
          minWidth: mq.minWidth,
          maxWidth: mq.maxWidth,
        });
      } else if (mq.maxWidth !== undefined) {
        const name = breakpointNames[mq.maxWidth] || `max-${mq.maxWidth}px`;
        breakpoints.push({
          name,
          maxWidth: mq.maxWidth,
        });
      }
    }

    // Deduplicate by minWidth
    const seen = new Set<number>();
    return breakpoints.filter((bp) => {
      const key = bp.minWidth ?? -(bp.maxWidth ?? 0);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}
