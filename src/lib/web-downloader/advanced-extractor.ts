/**
import { Check, Component, Factory } from 'lucide-react';

 * NCO Web Downloader - Advanced Component Extractor
 *
 * Enhanced extraction features:
 * - Responsive breakpoint detection
 * - Hover/click state style extraction
 * - Component variant detection (size, color, state)
 * - Enhanced props extraction with array support
 */

import * as cheerio from 'cheerio';
import type { Element as CheerioElement } from 'domhandler';
import type { ComponentProps, PropVariable, ExtractedComponent } from './component-extractor';

export interface ResponsiveBreakpoint {
  name: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  minWidth: number;
  maxWidth?: number;
  selectors: string[];
}

export interface StateStyle {
  state: 'default' | 'hover' | 'active' | 'focus' | 'disabled' | 'visited';
  selector: string;
  properties: Record<string, string>;
}

export interface ComponentVariant {
  type: 'size' | 'color' | 'state' | 'style';
  name: string;
  selector: string;
  properties: Record<string, string>;
  examples: string[];
}

export interface EnhancedComponentData {
  responsiveBreakpoints: ResponsiveBreakpoint[];
  stateStyles: StateStyle[];
  variants: ComponentVariant[];
  enhancedProps: EnhancedProp[];
}

export interface EnhancedProp extends PropVariable {
  isArray?: boolean;
  arrayItems?: EnhancedProp[];
  validators?: string[];
  transformers?: string[];
}

/**
 * Advanced Extractor for enhanced component analysis
 */
export class AdvancedExtractor {
  private css: string;
  private html: string;
  private $: cheerio.CheerioAPI;
  private parsedCSS: CSSRule[] = [];

  constructor(html: string, css: string) {
    this.html = html;
    this.css = css;
    this.$ = cheerio.load(html);
    this.parseCSS();
  }

  /**
   * Parse CSS into structured rules
   */
  private parseCSS(): void {
    // Simple CSS parser - extracts rules with selectors and properties
    const ruleRegex =
      /([^{]+)\s*\{([^}]*)\}/g;
    let match;

    while ((match = ruleRegex.exec(this.css)) !== null) {
      const selector = match[1].trim();
      const body = match[2].trim();

      // Skip empty rules or media queries (handled separately)
      if (!body || selector.startsWith('@')) continue;

      const properties: Record<string, string> = {};
      const propRegex = /([a-z-]+)\s*:\s*([^;]+)/gi;
      let propMatch;

      while ((propMatch = propRegex.exec(body)) !== null) {
        properties[propMatch[1].trim()] = propMatch[2].trim();
      }

      this.parsedCSS.push({
        selector,
        properties,
        isMediaQuery: false,
      });
    }

    // Parse media queries
    const mediaRegex = /@media\s*([^{]+)\s*\{([\s\S]*?)\}\s*\}/g;
    let mediaMatch;

    while ((mediaMatch = mediaRegex.exec(this.css)) !== null) {
      const condition = mediaMatch[1].trim();
      const rules = mediaMatch[2];

      // Extract min-width/max-width
      const minWidthMatch = condition.match(/min-width\s*:\s*(\d+)/);
      const maxWidthMatch = condition.match(/max-width\s*:\s*(\d+)/);

      // Parse inner rules
      const innerRuleRegex = /([^{]+)\s*\{([^}]*)\}/g;
      let innerMatch;

      while ((innerMatch = innerRuleRegex.exec(rules)) !== null) {
        const selector = innerMatch[1].trim();
        const body = innerMatch[2].trim();

        const properties: Record<string, string> = {};
        const propRegex = /([a-z-]+)\s*:\s*([^;]+)/gi;
        let propMatch;

        while ((propMatch = propRegex.exec(body)) !== null) {
          properties[propMatch[1].trim()] = propMatch[2].trim();
        }

        this.parsedCSS.push({
          selector,
          properties,
          isMediaQuery: true,
          mediaCondition: condition,
          minWidth: minWidthMatch ? parseInt(minWidthMatch[1]) : undefined,
          maxWidth: maxWidthMatch ? parseInt(maxWidthMatch[1]) : undefined,
        });
      }
    }
  }

  /**
   * Detect responsive breakpoints used in CSS
   */
  detectResponsiveBreakpoints(): ResponsiveBreakpoint[] {
    const breakpoints: Map<number, ResponsiveBreakpoint> = new Map();
    const standardBreakpoints: Record<string, { min: number; max?: number }> = {
      xs: { min: 0, max: 575 },
      sm: { min: 576, max: 767 },
      md: { min: 768, max: 991 },
      lg: { min: 992, max: 1199 },
      xl: { min: 1200, max: 1399 },
      '2xl': { min: 1400 },
    };

    // Find all media query rules
    const mediaRules = this.parsedCSS.filter((r) => r.isMediaQuery && r.minWidth);

    for (const rule of mediaRules) {
      const minWidth = rule.minWidth!;

      // Find matching standard breakpoint
      let breakpointName: ResponsiveBreakpoint['name'] = 'md';
      for (const [name, range] of Object.entries(standardBreakpoints)) {
        if (minWidth >= range.min && (!range.max || minWidth <= range.max)) {
          breakpointName = name as ResponsiveBreakpoint['name'];
          break;
        }
      }

      if (!breakpoints.has(minWidth)) {
        breakpoints.set(minWidth, {
          name: breakpointName,
          minWidth,
          maxWidth: rule.maxWidth,
          selectors: [],
        });
      }

      breakpoints.get(minWidth)!.selectors.push(rule.selector);
    }

    return Array.from(breakpoints.values()).sort((a, b) => a.minWidth - b.minWidth);
  }

  /**
   * Extract hover and other state styles
   */
  extractStateStyles(): StateStyle[] {
    const stateStyles: StateStyle[] = [];
    const statePatterns: Record<StateStyle['state'], RegExp> = {
      hover: /:hover/,
      active: /:active/,
      focus: /:focus(-visible)?/,
      disabled: /:disabled|\[disabled\]|\.disabled/,
      visited: /:visited/,
      default: /^(?!.*:(hover|active|focus|disabled|visited))/, // No state pseudo-class
    };

    for (const rule of this.parsedCSS) {
      if (rule.isMediaQuery) continue;

      for (const [state, pattern] of Object.entries(statePatterns)) {
        if (pattern.test(rule.selector) && Object.keys(rule.properties).length > 0) {
          stateStyles.push({
            state: state as StateStyle['state'],
            selector: rule.selector,
            properties: rule.properties,
          });
          break;
        }
      }
    }

    return stateStyles;
  }

  /**
   * Detect component variants (size, color, style)
   */
  detectVariants(): ComponentVariant[] {
    const variants: ComponentVariant[] = [];

    // Size variants detection
    const sizePatterns = [
      { pattern: /\b(sm|small)\b/i, name: 'small' },
      { pattern: /\b(md|medium|default)\b/i, name: 'medium' },
      { pattern: /\b(lg|large)\b/i, name: 'large' },
      { pattern: /\b(xl|extra-?large)\b/i, name: 'extra-large' },
      { pattern: /\b(xs|extra-?small)\b/i, name: 'extra-small' },
    ];

    // Color variants detection
    const colorPatterns = [
      { pattern: /\b(primary)\b/i, name: 'primary' },
      { pattern: /\b(secondary)\b/i, name: 'secondary' },
      { pattern: /\b(success|green)\b/i, name: 'success' },
      { pattern: /\b(danger|error|red)\b/i, name: 'danger' },
      { pattern: /\b(warning|yellow|orange)\b/i, name: 'warning' },
      { pattern: /\b(info|blue)\b/i, name: 'info' },
      { pattern: /\b(dark)\b/i, name: 'dark' },
      { pattern: /\b(light)\b/i, name: 'light' },
    ];

    // Style variants detection
    const stylePatterns = [
      { pattern: /\b(outline|outlined)\b/i, name: 'outline' },
      { pattern: /\b(solid|filled)\b/i, name: 'solid' },
      { pattern: /\b(ghost|text)\b/i, name: 'ghost' },
      { pattern: /\b(link)\b/i, name: 'link' },
      { pattern: /\b(rounded|pill)\b/i, name: 'rounded' },
      { pattern: /\b(square)\b/i, name: 'square' },
    ];

    // Find buttons with variants
    const buttonSelectors = this.parsedCSS
      .filter((r) => r.selector.includes('btn') || r.selector.includes('button'))
      .map((r) => r.selector);

    for (const selector of buttonSelectors) {
      // Check size variants
      for (const { pattern, name } of sizePatterns) {
        if (pattern.test(selector)) {
          const rule = this.parsedCSS.find((r) => r.selector === selector);
          if (rule) {
            variants.push({
              type: 'size',
              name,
              selector,
              properties: rule.properties,
              examples: this.findExamples(selector),
            });
          }
        }
      }

      // Check color variants
      for (const { pattern, name } of colorPatterns) {
        if (pattern.test(selector)) {
          const rule = this.parsedCSS.find((r) => r.selector === selector);
          if (rule) {
            variants.push({
              type: 'color',
              name,
              selector,
              properties: rule.properties,
              examples: this.findExamples(selector),
            });
          }
        }
      }

      // Check style variants
      for (const { pattern, name } of stylePatterns) {
        if (pattern.test(selector)) {
          const rule = this.parsedCSS.find((r) => r.selector === selector);
          if (rule) {
            variants.push({
              type: 'style',
              name,
              selector,
              properties: rule.properties,
              examples: this.findExamples(selector),
            });
          }
        }
      }
    }

    // Extract state variants from hover/focus rules
    const stateStyles = this.extractStateStyles();
    for (const style of stateStyles) {
      if (style.state !== 'default') {
        variants.push({
          type: 'state',
          name: style.state,
          selector: style.selector,
          properties: style.properties,
          examples: [],
        });
      }
    }

    return variants;
  }

  /**
   * Find example elements matching selector
   */
  private findExamples(selector: string): string[] {
    const examples: string[] = [];
    try {
      // Clean selector for cheerio
      const cleanSelector = selector
        .replace(/:hover|:active|:focus|:disabled|:visited/g, '')
        .trim();

      this.$(cleanSelector)
        .slice(0, 3)
        .each((_, el) => {
          const html = this.$(el).prop('outerHTML');
          if (html && html.length < 500) {
            examples.push(html);
          }
        });
    } catch {
      // Invalid selector, skip
    }
    return examples;
  }

  /**
   * Extract enhanced props with array support
   */
  extractEnhancedProps(element: CheerioElement): EnhancedProp[] {
    const $el = this.$(element);
    const props: EnhancedProp[] = [];

    // Extract text content
    $el.find('h1, h2, h3, h4, h5, h6, p, span, a, button, label').each((i, textEl) => {
      const $textEl = this.$(textEl);
      const text = $textEl.clone().children().remove().end().text().trim();
      if (text && text.length > 0 && text.length < 500) {
        props.push({
          name: this.generatePropName(textEl.name, i),
          type: 'string',
          defaultValue: text,
          path: this.getSelector(textEl),
          description: `Text content for ${textEl.name}`,
          validators: ['minLength(1)', 'maxLength(500)'],
        });
      }
    });

    // Extract images with enhanced metadata
    $el.find('img').each((i, img) => {
      const $img = this.$(img);
      const src = $img.attr('src') || '';
      const alt = $img.attr('alt') || '';
      const width = $img.attr('width');
      const height = $img.attr('height');
      const loading = $img.attr('loading');

      props.push({
        name: `image${i > 0 ? i + 1 : ''}`,
        type: 'image',
        defaultValue: {
          src,
          alt,
          width: width ? parseInt(width) : undefined,
          height: height ? parseInt(height) : undefined,
          loading,
        },
        path: this.getSelector(img),
        description: alt || `Image ${i + 1}`,
        validators: ['isUrl(src)', 'hasAltText'],
      });
    });

    // Extract links with enhanced metadata
    $el.find('a[href]').each((i, link) => {
      const $link = this.$(link);
      const href = $link.attr('href') || '';
      const text = $link.text().trim();
      const target = $link.attr('target');
      const rel = $link.attr('rel');

      props.push({
        name: `link${i > 0 ? i + 1 : ''}`,
        type: 'link',
        defaultValue: {
          href,
          text,
          target,
          rel,
          isExternal: href.startsWith('http') || target === '_blank',
        },
        path: this.getSelector(link),
        description: text || `Link ${i + 1}`,
        validators: ['isUrl(href)'],
      });
    });

    // Detect repeating elements (array props)
    const repeatingContainers = $el.find('[class*="list"], [class*="grid"], ul, ol');
    repeatingContainers.each((_, container) => {
      const $container = this.$(container);
      const children = $container.children();

      if (children.length >= 2) {
        // Check if children are similar
        const firstChildHtml = this.getStructure(children.first()[0] as CheerioElement);
        let allSimilar = true;

        children.each((_, child) => {
          const structure = this.getStructure(child);
          if (structure !== firstChildHtml) {
            allSimilar = false;
            return false; // break
          }
          return undefined;
        });

        if (allSimilar) {
          const itemProps = this.extractEnhancedProps(children.first()[0] as CheerioElement);

          props.push({
            name: this.generatePropName('items', 0),
            type: 'array',
            defaultValue: children.toArray().map((child) => {
              const childProps: Record<string, unknown> = {};
              const extractedChildProps = this.extractEnhancedProps(child);
              for (const prop of extractedChildProps) {
                childProps[prop.name] = prop.defaultValue;
              }
              return childProps;
            }),
            path: this.getSelector(container),
            description: `Repeating items (${children.length} found)`,
            isArray: true,
            arrayItems: itemProps,
          });
        }
      }
    });

    return props;
  }

  /**
   * Get structural signature for element
   */
  private getStructure(element: CheerioElement): string {
    const tag = element.name;
    const classes = (this.$(element).attr('class') || '')
      .split(' ')
      .filter((c) => c.trim())
      .sort()
      .join(' ');

    const childStructures = this.$(element)
      .children()
      .toArray()
      .map((child) => this.getStructure(child))
      .join(',');

    return `${tag}[${classes}]{${childStructures}}`;
  }

  /**
   * Get selector for element
   */
  private getSelector(element: CheerioElement): string {
    const $el = this.$(element);
    const tag = element.name;
    const id = $el.attr('id');
    const classes = $el.attr('class');

    if (id) return `#${id}`;
    if (classes) {
      const firstClass = classes.split(' ').filter((c) => c.trim())[0];
      if (firstClass) return `${tag}.${firstClass}`;
    }
    return tag;
  }

  /**
   * Generate prop name
   */
  private generatePropName(base: string, index: number): string {
    const cleanBase = base.replace(/[^a-zA-Z0-9]/g, '');
    return `${cleanBase}${index > 0 ? index + 1 : ''}`;
  }

  /**
   * Get full enhanced data for component
   */
  getEnhancedData(element?: CheerioElement): EnhancedComponentData {
    return {
      responsiveBreakpoints: this.detectResponsiveBreakpoints(),
      stateStyles: this.extractStateStyles(),
      variants: this.detectVariants(),
      enhancedProps: element ? this.extractEnhancedProps(element) : [],
    };
  }
}

interface CSSRule {
  selector: string;
  properties: Record<string, string>;
  isMediaQuery: boolean;
  mediaCondition?: string;
  minWidth?: number;
  maxWidth?: number;
}

/**
 * Factory function
 */
export function createAdvancedExtractor(html: string, css: string): AdvancedExtractor {
  return new AdvancedExtractor(html, css);
}

/**
 * Quick extraction
 */
export function extractAdvancedData(html: string, css: string): EnhancedComponentData {
  const extractor = new AdvancedExtractor(html, css);
  return extractor.getEnhancedData();
}
