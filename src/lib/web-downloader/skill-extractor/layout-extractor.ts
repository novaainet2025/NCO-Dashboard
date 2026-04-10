/**
import { Check, Container, Grid, Section } from 'lucide-react';

 * NCO Web Downloader - Layout Extractor
 *
 * Extracts layout patterns: Flexbox, Grid, responsive breakpoints, containers
 */

import * as cheerio from 'cheerio';
import type { AnyNode } from 'domhandler';
import type {
  ExtractedSkill,
  LayoutPattern,
  LayoutType,
  LayoutProperties,
  ResponsivePattern,
  LayoutChange,
  Breakpoint,
  SkillMetadata,
  SkillVariant,
  NestedLayoutInfo,
} from './types';

// Common breakpoints
const COMMON_BREAKPOINTS = [
  { name: 'sm', minWidth: 640 },
  { name: 'md', minWidth: 768 },
  { name: 'lg', minWidth: 1024 },
  { name: 'xl', minWidth: 1280 },
  { name: '2xl', minWidth: 1536 },
];

// Layout detection patterns
const LAYOUT_SELECTORS = {
  container: ['.container', '[class*="container"]', '.wrapper', '[class*="wrapper"]', '.content', 'main'],
  row: ['.row', '[class*="row"]', '[class*="flex-row"]'],
  column: ['.column', '.col', '[class*="col-"]', '[class*="column"]'],
  grid: ['.grid', '[class*="grid"]'],
  section: ['section', '.section', '[class*="section"]', 'header', 'footer', 'aside', 'nav'],
};

export class LayoutExtractor {
  private $: cheerio.CheerioAPI;
  private css: string;
  private parsedRules: Map<string, Record<string, string>> = new Map();
  private mediaQueries: Map<string, Map<string, Record<string, string>>> = new Map();

  constructor(html: string, css: string) {
    this.$ = cheerio.load(html);
    this.css = css;
    this.parseCSS();
  }

  /**
   * Parse CSS into structured rules
   */
  private parseCSS(): void {
    // Remove comments
    const cleanCSS = this.css.replace(/\/\*[\s\S]*?\*\//g, '');

    // Extract media queries first
    const mediaRegex = /@media\s*([^{]+)\{([\s\S]*?)(?=@media|\s*$)/g;
    let mediaMatch;

    while ((mediaMatch = mediaRegex.exec(cleanCSS)) !== null) {
      const query = mediaMatch[1].trim();
      const content = mediaMatch[2];
      const rules = this.parseRuleBlock(content);

      this.mediaQueries.set(query, rules);
    }

    // Parse main rules (outside media queries)
    const mainCSS = cleanCSS.replace(/@media\s*[^{]+\{[\s\S]*?(?=@media|\s*$)/g, '');
    const mainRules = this.parseRuleBlock(mainCSS);

    for (const [selector, props] of mainRules) {
      this.parsedRules.set(selector, props);
    }
  }

  private parseRuleBlock(css: string): Map<string, Record<string, string>> {
    const rules = new Map<string, Record<string, string>>();
    const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
    let match;

    while ((match = ruleRegex.exec(css)) !== null) {
      const selectors = match[1]
        .trim()
        .split(',')
        .map((s) => s.trim());
      const properties = this.parseProperties(match[2]);

      for (const selector of selectors) {
        if (selector) {
          const existing = rules.get(selector) || {};
          rules.set(selector, { ...existing, ...properties });
        }
      }
    }

    return rules;
  }

  private parseProperties(block: string): Record<string, string> {
    const props: Record<string, string> = {};
    const lines = block.split(';');

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx > 0) {
        const prop = line.slice(0, colonIdx).trim();
        const value = line.slice(colonIdx + 1).trim();
        if (prop && value) {
          props[prop] = value;
        }
      }
    }

    return props;
  }

  /**
   * Extract Flexbox layouts with complete property capture
   *
   * Captures all flexbox container and item properties:
   * - Container: display, flex-direction, flex-wrap, flex-flow, justify-content,
   *   align-items, align-content, gap, row-gap, column-gap
   * - Item: flex, flex-grow, flex-shrink, flex-basis, align-self, order
   */
  extractFlexLayouts(): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];

    for (const [selector, props] of this.parsedRules) {
      if (props['display'] === 'flex' || props['display'] === 'inline-flex') {
        const layoutType = this.classifyFlexLayout(props);
        const layoutProps = this.extractFlexProperties(props);
        const confidence = this.calculateFlexConfidence(props);

        patterns.push({
          type: layoutType,
          selector,
          css: this.generateFlexCSS(selector, props),
          properties: layoutProps,
        });

        // Note: Flex item rules are extracted separately if needed
      }
    }

    return patterns;
  }

  /**
   * Extract container patterns
   * Detects containers via class names or centering styles
   */
  extractContainers(): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];

    for (const [selector, props] of this.parsedRules) {
      // 1. Name-based detection
      const isNamedContainer =
        selector.includes('container') ||
        selector.includes('wrapper') ||
        selector.includes('content') ||
        selector.includes('layout');

      // 2. Style-based detection (centering)
      // margin: 0 auto; OR margin-left: auto; margin-right: auto;
      // PLUS width/max-width constraint
      const hasMarginAuto =
        (props['margin'] && props['margin'].includes('auto')) ||
        (props['margin-left'] === 'auto' && props['margin-right'] === 'auto');
      
      const hasWidthConstraint = props['max-width'] || props['width'];

      const isStyleContainer = hasMarginAuto && hasWidthConstraint;

      if (isNamedContainer || isStyleContainer) {
        // Skip common non-container elements that might have auto margin (e.g. images, buttons)
        if (selector.includes('img') || selector.includes('button') || selector.includes('input')) {
          continue;
        }

        patterns.push({
          type: 'container',
          selector,
          css: this.generateContainerCSS(selector, props),
          properties: {
            maxWidth: props['max-width'],
            width: props['width'],
            padding: props['padding'],
            margin: props['margin'],
          },
        });
      }
    }

    return patterns;
  }

  /**
   * Generate CSS for flex item properties
   */
  private generateFlexItemCSS(selector: string, props: Record<string, string>): string {
    const flexItemProps = ['flex', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-self', 'order'];
    const lines = [`${selector} {`];

    for (const prop of flexItemProps) {
      if (props[prop]) {
        lines.push(`  ${prop}: ${props[prop]};`);
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Generate CSS for container element
   */
  private generateContainerCSS(selector: string, props: Record<string, string>): string {
    const containerProps = ['max-width', 'width', 'margin', 'padding'];
    const lines = [`${selector} {`];

    for (const prop of containerProps) {
      if (props[prop]) {
        lines.push(`  ${prop}: ${props[prop]};`);
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Calculate confidence score for flex extraction based on property completeness
   */
  private calculateFlexConfidence(props: Record<string, string>): number {
    let score = 0.5; // Base score for having display: flex

    // Core flexbox properties increase confidence
    if (props['flex-direction']) score += 0.1;
    if (props['justify-content']) score += 0.1;
    if (props['align-items']) score += 0.1;
    if (props['gap'] || props['row-gap'] || props['column-gap']) score += 0.1;
    if (props['flex-wrap']) score += 0.05;
    if (props['align-content']) score += 0.05;

    return Math.min(score, 1.0);
  }

  private classifyFlexLayout(props: Record<string, string>): LayoutType {
    const direction = props['flex-direction'] || 'row';
    const wrap = props['flex-wrap'];

    if (direction === 'column' || direction === 'column-reverse') {
      return 'flex-column';
    }

    if (wrap === 'wrap' || wrap === 'wrap-reverse') {
      return 'flex-wrap';
    }

    return 'flex-row';
  }

  /**
   * Extract all flexbox properties (container + item)
   */
  private extractFlexProperties(props: Record<string, string>): LayoutProperties {
    return {
      // Display
      display: props['display'],
      position: props['position'],

      // Flex container properties
      flexDirection: props['flex-direction'],
      flexWrap: props['flex-wrap'],
      flexFlow: props['flex-flow'],
      justifyContent: props['justify-content'],
      alignItems: props['align-items'],
      alignContent: props['align-content'],

      // Gap properties
      gap: props['gap'] || props['grid-gap'],
      rowGap: props['row-gap'],
      columnGap: props['column-gap'],

      // Flex item properties (if present on same selector)
      flex: props['flex'],
      flexGrow: props['flex-grow'],
      flexShrink: props['flex-shrink'],
      flexBasis: props['flex-basis'],
      alignSelf: props['align-self'],
      order: props['order'],
    };
  }

  /**
   * Generate complete CSS for flexbox container
   */
  private generateFlexCSS(selector: string, props: Record<string, string>): string {
    const flexProps = [
      // Container properties
      'display',
      'flex-direction',
      'flex-wrap',
      'flex-flow',
      'justify-content',
      'align-items',
      'align-content',
      // Gap properties
      'gap',
      'row-gap',
      'column-gap',
      // Item properties (if present)
      'flex',
      'flex-grow',
      'flex-shrink',
      'flex-basis',
      'align-self',
      'order',
    ];

    const lines = [`${selector} {`];

    for (const prop of flexProps) {
      if (props[prop]) {
        lines.push(`  ${prop}: ${props[prop]};`);
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Extract Grid layouts with complete property capture
   *
   * Captures all grid container and item properties:
   * - Container: display, grid-template-*, grid-auto-*, gap, place-*, justify-*, align-*
   * - Item: grid-column, grid-row, grid-area, place-self, justify-self, align-self
   * - Named grid areas support
   */
  extractGridLayouts(): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];

    for (const [selector, props] of this.parsedRules) {
      if (props['display'] === 'grid' || props['display'] === 'inline-grid') {
        const layoutType = this.classifyGridLayout(props);
        const layoutProps = this.extractGridProperties(props);
        const namedAreas = this.parseGridTemplateAreas(props['grid-template-areas']);

        patterns.push({
          type: layoutType,
          selector,
          css: this.generateGridCSS(selector, props),
          properties: layoutProps,
        });

        // Extract grid item rules for this container
        const childItemPatterns = this.extractGridItemRules(selector, namedAreas);
        patterns.push(...childItemPatterns);
      }
    }

    return patterns;
  }

  /**
   * Parse grid-template-areas to extract named area names
   */
  private parseGridTemplateAreas(areas: string | undefined): string[] {
    if (!areas) return [];

    // Extract quoted strings and find unique area names
    const areaNames = new Set<string>();
    const matches = areas.matchAll(/"([^"]+)"/g);

    for (const match of matches) {
      const rowAreas = match[1].trim().split(/\s+/);
      for (const name of rowAreas) {
        if (name !== '.') {
          areaNames.add(name);
        }
      }
    }

    return Array.from(areaNames);
  }

  /**
   * Extract grid item rules that apply to children of a grid container
   */
  private extractGridItemRules(containerSelector: string, namedAreas: string[]): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];
    const gridItemProps = [
      'grid-column',
      'grid-column-start',
      'grid-column-end',
      'grid-row',
      'grid-row-start',
      'grid-row-end',
      'grid-area',
      'justify-self',
      'align-self',
      'place-self',
    ];

    for (const [selector, props] of this.parsedRules) {
      // Check if this could be a child of the container or uses named area
      const isChildSelector = selector.startsWith(containerSelector) && selector !== containerSelector;
      const usesNamedArea = props['grid-area'] && namedAreas.includes(props['grid-area']);

      if (isChildSelector || usesNamedArea) {
        const hasGridItemProps = gridItemProps.some((prop) => props[prop] !== undefined);

        if (hasGridItemProps) {
          patterns.push({
            type: 'grid-template', // Grid items are part of grid layout
            selector,
            css: this.generateGridItemCSS(selector, props),
            properties: {
              gridColumn: props['grid-column'],
              gridColumnStart: props['grid-column-start'],
              gridColumnEnd: props['grid-column-end'],
              gridRow: props['grid-row'],
              gridRowStart: props['grid-row-start'],
              gridRowEnd: props['grid-row-end'],
              gridArea: props['grid-area'],
              justifySelf: props['justify-self'],
              alignSelf: props['align-self'],
              placeSelf: props['place-self'],
            },
          });
        }
      }
    }

    return patterns;
  }

  /**
   * Generate CSS for grid item properties
   */
  private generateGridItemCSS(selector: string, props: Record<string, string>): string {
    const gridItemProps = [
      'grid-column',
      'grid-column-start',
      'grid-column-end',
      'grid-row',
      'grid-row-start',
      'grid-row-end',
      'grid-area',
      'justify-self',
      'align-self',
      'place-self',
    ];

    const lines = [`${selector} {`];

    for (const prop of gridItemProps) {
      if (props[prop]) {
        lines.push(`  ${prop}: ${props[prop]};`);
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Calculate confidence score for grid extraction based on property completeness
   */
  private calculateGridConfidence(props: Record<string, string>): number {
    let score = 0.5; // Base score for having display: grid

    // Core grid properties increase confidence
    if (props['grid-template-columns']) score += 0.15;
    if (props['grid-template-rows']) score += 0.1;
    if (props['grid-template-areas']) score += 0.1;
    if (props['gap'] || props['grid-gap'] || props['row-gap'] || props['column-gap']) score += 0.1;
    if (props['grid-auto-flow']) score += 0.05;

    return Math.min(score, 1.0);
  }

  private classifyGridLayout(props: Record<string, string>): LayoutType {
    // Named grid areas have highest specificity
    if (props['grid-template-areas']) {
      return 'grid-template';
    }

    if (props['grid-template-columns'] || props['grid-template-rows']) {
      return 'grid-template';
    }

    if (props['grid-auto-flow']) {
      return 'grid-auto';
    }

    return 'grid-fixed';
  }

  /**
   * Extract all grid properties (container + item)
   */
  private extractGridProperties(props: Record<string, string>): LayoutProperties {
    return {
      // Display
      display: props['display'],
      position: props['position'],

      // Grid template properties
      gridTemplateColumns: props['grid-template-columns'],
      gridTemplateRows: props['grid-template-rows'],
      gridTemplateAreas: props['grid-template-areas'],
      gridTemplate: props['grid-template'],

      // Grid auto properties
      gridAutoColumns: props['grid-auto-columns'],
      gridAutoRows: props['grid-auto-rows'],
      gridAutoFlow: props['grid-auto-flow'],
      grid: props['grid'],

      // Gap properties
      gap: props['gap'] || props['grid-gap'],
      rowGap: props['row-gap'],
      columnGap: props['column-gap'],

      // Alignment properties
      justifyItems: props['justify-items'],
      alignItems: props['align-items'],
      justifyContent: props['justify-content'],
      alignContent: props['align-content'],
      placeContent: props['place-content'],
      placeItems: props['place-items'],

      // Grid item properties (if present on same selector)
      gridColumn: props['grid-column'],
      gridColumnStart: props['grid-column-start'],
      gridColumnEnd: props['grid-column-end'],
      gridRow: props['grid-row'],
      gridRowStart: props['grid-row-start'],
      gridRowEnd: props['grid-row-end'],
      gridArea: props['grid-area'],
      justifySelf: props['justify-self'],
      placeSelf: props['place-self'],
    };
  }

  /**
   * Generate complete CSS for grid container
   */
  private generateGridCSS(selector: string, props: Record<string, string>): string {
    const gridProps = [
      // Container properties
      'display',
      'grid-template-columns',
      'grid-template-rows',
      'grid-template-areas',
      'grid-template',
      'grid-auto-columns',
      'grid-auto-rows',
      'grid-auto-flow',
      'grid',
      // Gap properties
      'gap',
      'row-gap',
      'column-gap',
      // Alignment properties
      'justify-items',
      'align-items',
      'justify-content',
      'align-content',
      'place-content',
      'place-items',
      // Item properties (if present)
      'grid-column',
      'grid-column-start',
      'grid-column-end',
      'grid-row',
      'grid-row-start',
      'grid-row-end',
      'grid-area',
      'justify-self',
      'align-self',
      'place-self',
    ];

    const lines = [`${selector} {`];

    for (const prop of gridProps) {
      if (props[prop]) {
        lines.push(`  ${prop}: ${props[prop]};`);
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Extract section patterns from HTML
   */
  extractSectionPatterns(): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];
    const seenStructures = new Set<string>();

    // Find main structural sections
    this.$('section, [class*="section"], header, footer, main, aside').each((_, el) => {
      const $el = this.$(el);
      const classes = $el.attr('class') || '';
      const tagName = el.tagName?.toLowerCase() || '';

      // Create a structure signature
      const childTags = $el.children().map((_, child) => child.tagName?.toLowerCase()).get().join(',');
      const signature = `${tagName}-${childTags}`;

      if (!seenStructures.has(signature)) {
        seenStructures.add(signature);

        const selector = this.generateSelector($el, tagName, classes);
        const cssProps = this.getComputedStyles(selector);

        patterns.push({
          type: 'section',
          selector,
          css: this.generateSectionCSS(selector, cssProps),
          properties: {
            display: cssProps['display'],
            padding: cssProps['padding'],
            margin: cssProps['margin'],
            maxWidth: cssProps['max-width'],
          },
        });
      }
    });

    return patterns;
  }

  private generateSelector(
    $el: cheerio.Cheerio<AnyNode>,
    tagName: string,
    classes: string
  ): string {
    if (classes) {
      const firstClass = classes.split(/\s+/)[0];
      return `.${firstClass}`;
    }
    return tagName;
  }

  private getComputedStyles(selector: string): Record<string, string> {
    return this.parsedRules.get(selector) || {};
  }

  private generateSectionCSS(selector: string, props: Record<string, string>): string {
    const layoutProps = [
      'display',
      'flex-direction',
      'grid-template-columns',
      'gap',
      'padding',
      'margin',
      'max-width',
      'width',
      'min-height',
      'background-color',
      'background',
    ];

    const lines = [`${selector} {`];

    for (const prop of layoutProps) {
      if (props[prop]) {
        lines.push(`  ${prop}: ${props[prop]};`);
      }
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Extract responsive breakpoints
   */
  extractResponsivePatterns(): ResponsivePattern[] {
    const patterns: ResponsivePattern[] = [];

    for (const [query, rules] of this.mediaQueries) {
      const minWidth = this.extractMinWidth(query);
      const maxWidth = this.extractMaxWidth(query);

      if (minWidth !== undefined || maxWidth !== undefined) {
        const changes: LayoutChange[] = [];

        // Find layout changes compared to base styles
        for (const [selector, props] of rules) {
          const baseProps = this.parsedRules.get(selector) || {};

          for (const [prop, value] of Object.entries(props)) {
            if (this.isLayoutProperty(prop) && baseProps[prop] !== value) {
              changes.push({
                property: `${selector} { ${prop} }`,
                fromValue: baseProps[prop],
                toValue: value,
              });
            }
          }
        }

        if (changes.length > 0) {
          const css = this.generateMediaQueryCSS(query, rules);
          const breakpointName = this.getBreakpointName(minWidth || 0);

          patterns.push({
            breakpoint: breakpointName,
            minWidth: minWidth || 0,
            css,
            layoutChanges: changes,
          });
        }
      }
    }

    return patterns.sort((a, b) => a.minWidth - b.minWidth);
  }

  private extractMinWidth(query: string): number | undefined {
    const match = /min-width:\s*([\d.]+)(px|em|rem)?/i.exec(query);
    if (match) {
      const value = parseFloat(match[1]);
      const unit = match[2] || 'px';
      return unit === 'em' || unit === 'rem' ? value * 16 : value;
    }
    return undefined;
  }

  private extractMaxWidth(query: string): number | undefined {
    const match = /max-width:\s*([\d.]+)(px|em|rem)?/i.exec(query);
    if (match) {
      const value = parseFloat(match[1]);
      const unit = match[2] || 'px';
      return unit === 'em' || unit === 'rem' ? value * 16 : value;
    }
    return undefined;
  }

  private isLayoutProperty(prop: string): boolean {
    const layoutProps = [
      'display',
      'flex-direction',
      'flex-wrap',
      'grid-template-columns',
      'grid-template-rows',
      'gap',
      'width',
      'max-width',
      'padding',
      'margin',
    ];
    return layoutProps.includes(prop);
  }

  private getBreakpointName(minWidth: number): string {
    for (const bp of COMMON_BREAKPOINTS) {
      if (Math.abs(bp.minWidth - minWidth) < 50) {
        return bp.name;
      }
    }
    return `${minWidth}px`;
  }

  private generateMediaQueryCSS(
    query: string,
    rules: Map<string, Record<string, string>>
  ): string {
    const lines = [`@media ${query} {`];

    for (const [selector, props] of rules) {
      lines.push(`  ${selector} {`);
      for (const [prop, value] of Object.entries(props)) {
        lines.push(`    ${prop}: ${value};`);
      }
      lines.push('  }');
    }

    lines.push('}');
    return lines.join('\n');
  }

  /**
   * Detect common layout patterns from HTML structure
   */
  detectLayoutPatterns(): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];

    // Detect sidebar layouts
    const sidebarPatterns = this.detectSidebarLayout();
    patterns.push(...sidebarPatterns);

    // Detect holy grail layouts
    const holyGrailPatterns = this.detectHolyGrailLayout();
    patterns.push(...holyGrailPatterns);

    // Detect stack layouts
    const stackPatterns = this.detectStackLayout();
    patterns.push(...stackPatterns);

    return patterns;
  }

  private detectSidebarLayout(): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];

    // Look for common sidebar patterns
    this.$('body, main, .main, [class*="layout"]').each((_, el) => {
      const $el = this.$(el);
      const children = $el.children();

      if (children.length === 2) {
        const first = children.first();
        const last = children.last();

        const firstClasses = first.attr('class') || '';
        const lastClasses = last.attr('class') || '';

        const hasSidebar =
          firstClasses.includes('sidebar') ||
          firstClasses.includes('aside') ||
          lastClasses.includes('sidebar') ||
          lastClasses.includes('aside');

        if (hasSidebar) {
          patterns.push({
            type: 'sidebar',
            selector: this.generateSelector($el, el.tagName?.toLowerCase() || 'div', $el.attr('class') || ''),
            css: this.generateSidebarCSS(),
            properties: {
              display: 'grid',
              gridTemplateColumns: '250px 1fr',
              gap: '2rem',
            },
          });
        }
      }
    });

    return patterns;
  }

  private generateSidebarCSS(): string {
    return `.sidebar-layout {
  display: grid;
  grid-template-columns: 250px 1fr;
  gap: 2rem;
  min-height: 100vh;
}

@media (max-width: 768px) {
  .sidebar-layout {
    grid-template-columns: 1fr;
  }
}`;
  }

  private detectHolyGrailLayout(): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];

    // Look for header + main + footer structure
    const hasHeader = this.$('header').length > 0;
    const hasMain = this.$('main').length > 0;
    const hasFooter = this.$('footer').length > 0;

    if (hasHeader && hasMain && hasFooter) {
      patterns.push({
        type: 'holy-grail',
        selector: 'body',
        css: this.generateHolyGrailCSS(),
        properties: {
          display: 'grid',
          gridTemplateRows: 'auto 1fr auto',
        },
      });
    }

    return patterns;
  }

  private generateHolyGrailCSS(): string {
    return `body {
  display: grid;
  grid-template-rows: auto 1fr auto;
  min-height: 100vh;
}

header {
  /* Header styles */
}

main {
  /* Main content styles */
}

footer {
  /* Footer styles */
}`;
  }

  private detectStackLayout(): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];

    // Look for vertical stacks (flex-column with gaps)
    for (const [selector, props] of this.parsedRules) {
      if (
        props['display'] === 'flex' &&
        props['flex-direction'] === 'column' &&
        props['gap']
      ) {
        patterns.push({
          type: 'stack',
          selector,
          css: this.generateStackCSS(selector, props),
          properties: {
            display: 'flex',
            flexDirection: 'column',
            gap: props['gap'],
          },
        });
      }
    }

    return patterns;
  }

  private generateStackCSS(selector: string, props: Record<string, string>): string {
    return `${selector} {
  display: flex;
  flex-direction: column;
  gap: ${props['gap'] || '1rem'};
}`;
  }

  /**
   * Extract nested layout relationships from HTML structure
   *
   * Tracks parent-child layout relationships, context inheritance,
   * and composite layout patterns for complete layout reconstruction.
   */
  extractNestedLayouts(): LayoutPattern[] {
    const patterns: LayoutPattern[] = [];
    const processedSelectors = new Set<string>();

    // Build a map of layout containers (flex or grid)
    const layoutContainers = this.findLayoutContainers();

    // Process each layout container and its children
    for (const container of layoutContainers) {
      if (processedSelectors.has(container.selector)) continue;
      processedSelectors.add(container.selector);

      const nestedPattern = this.buildNestedLayoutPattern(container, layoutContainers, 0);
      if (nestedPattern) {
        patterns.push(nestedPattern);
      }
    }

    return patterns;
  }

  /**
   * Find all layout containers (flex or grid) in the CSS
   */
  private findLayoutContainers(): Array<{
    selector: string;
    props: Record<string, string>;
    layoutType: LayoutType;
  }> {
    const containers: Array<{
      selector: string;
      props: Record<string, string>;
      layoutType: LayoutType;
    }> = [];

    for (const [selector, props] of this.parsedRules) {
      const display = props['display'];

      if (display === 'flex' || display === 'inline-flex') {
        containers.push({
          selector,
          props,
          layoutType: this.classifyFlexLayout(props),
        });
      } else if (display === 'grid' || display === 'inline-grid') {
        containers.push({
          selector,
          props,
          layoutType: this.classifyGridLayout(props),
        });
      }
    }

    return containers;
  }

  /**
   * Build a nested layout pattern with parent-child relationships
   */
  private buildNestedLayoutPattern(
    container: { selector: string; props: Record<string, string>; layoutType: LayoutType },
    allContainers: Array<{ selector: string; props: Record<string, string>; layoutType: LayoutType }>,
    depth: number
  ): LayoutPattern | null {
    const maxDepth = 5; // Prevent infinite recursion
    if (depth > maxDepth) return null;

    // Extract properties based on layout type
    const properties =
      container.layoutType.startsWith('flex')
        ? this.extractFlexProperties(container.props)
        : this.extractGridProperties(container.props);

    // Find child layouts (selectors that start with this selector)
    const childContainers = allContainers.filter(
      (c) => c.selector !== container.selector && this.isChildSelector(container.selector, c.selector)
    );

    // Build child layout info
    const childLayouts: NestedLayoutInfo[] = childContainers.map((child) => ({
      selector: child.selector,
      layoutType: child.layoutType,
      properties: child.layoutType.startsWith('flex')
        ? this.extractFlexProperties(child.props)
        : this.extractGridProperties(child.props),
      depth: depth + 1,
    }));

    // Find parent layout info
    const parentContainer = allContainers.find(
      (c) => c.selector !== container.selector && this.isChildSelector(c.selector, container.selector)
    );

    const parentLayout: NestedLayoutInfo | undefined = parentContainer
      ? {
          selector: parentContainer.selector,
          layoutType: parentContainer.layoutType,
          properties: parentContainer.layoutType.startsWith('flex')
            ? this.extractFlexProperties(parentContainer.props)
            : this.extractGridProperties(parentContainer.props),
          depth: depth - 1,
        }
      : undefined;

    // Add nested layout info to properties
    properties.parentLayout = parentLayout;
    properties.childLayouts = childLayouts.length > 0 ? childLayouts : undefined;

    // Build children patterns recursively
    const childPatterns: LayoutPattern[] = [];
    for (const child of childContainers) {
      const childPattern = this.buildNestedLayoutPattern(child, allContainers, depth + 1);
      if (childPattern) {
        childPatterns.push(childPattern);
      }
    }

    // Generate CSS that includes nested context
    const css = this.generateNestedLayoutCSS(container, childLayouts, parentLayout);

    return {
      type: container.layoutType,
      selector: container.selector,
      css,
      properties,
      children: childPatterns.length > 0 ? childPatterns : undefined,
    };
  }

  /**
   * Check if childSelector is a child/descendant of parentSelector
   */
  private isChildSelector(parentSelector: string, childSelector: string): boolean {
    // Simple heuristic: child selector starts with parent selector
    // e.g., ".container .item" is child of ".container"
    // e.g., ".container > .item" is child of ".container"
    if (childSelector.startsWith(parentSelector + ' ') || childSelector.startsWith(parentSelector + '>')) {
      return true;
    }

    // Check for compound selectors
    const parentParts = parentSelector.split(/\s+/);
    const childParts = childSelector.split(/\s+/);

    if (childParts.length > parentParts.length) {
      // Check if parent parts are a prefix of child parts
      for (let i = 0; i < parentParts.length; i++) {
        if (parentParts[i] !== childParts[i]) {
          return false;
        }
      }
      return true;
    }

    return false;
  }

  /**
   * Generate CSS that captures the nested layout context
   */
  private generateNestedLayoutCSS(
    container: { selector: string; props: Record<string, string>; layoutType: LayoutType },
    childLayouts: NestedLayoutInfo[],
    parentLayout: NestedLayoutInfo | undefined
  ): string {
    const lines: string[] = [];

    // Add comment indicating nested context
    if (parentLayout) {
      lines.push(`/* Nested within: ${parentLayout.selector} (${parentLayout.layoutType}) */`);
    }

    // Generate main container CSS
    if (container.layoutType.startsWith('flex')) {
      lines.push(this.generateFlexCSS(container.selector, container.props));
    } else {
      lines.push(this.generateGridCSS(container.selector, container.props));
    }

    // Add child layout context as comments and rules
    if (childLayouts.length > 0) {
      lines.push('');
      lines.push(`/* Child layouts (${childLayouts.length}): */`);
      for (const child of childLayouts) {
        const childProps = this.parsedRules.get(child.selector) || {};
        if (child.layoutType.startsWith('flex')) {
          lines.push(this.generateFlexCSS(child.selector, childProps));
        } else {
          lines.push(this.generateGridCSS(child.selector, childProps));
        }
      }
    }

    return lines.join('\n');
  }

  /**
   * Calculate layout relationship complexity
   */
  private calculateNestedComplexity(
    childCount: number,
    hasParent: boolean,
    layoutType: LayoutType
  ): number {
    let complexity = 3; // Base complexity

    // Grid layouts are more complex
    if (layoutType.startsWith('grid')) {
      complexity += 1;
    }

    // Nested layouts increase complexity
    if (hasParent) {
      complexity += 1;
    }

    // More children means more complexity
    complexity += Math.min(childCount, 3);

    return Math.min(complexity, 10);
  }

  /**
   * Convert extracted layouts to ExtractedSkill format
   */
  toSkills(): ExtractedSkill[] {
    const skills: ExtractedSkill[] = [];
    const timestamp = Date.now();

    // Flexbox layouts
    const flexLayouts = this.extractFlexLayouts();
    for (const layout of flexLayouts.slice(0, 5)) {
      skills.push({
        id: `flex-${layout.type}-${timestamp}-${skills.length}`,
        name: `Flexbox: ${layout.type}`,
        type: 'layout',
        category: 'flexbox',
        description: `Flexbox layout: ${layout.properties.flexDirection || 'row'} with ${layout.properties.justifyContent || 'default'} alignment`,
        css: layout.css,
        tags: ['flexbox', 'layout', layout.type],
        metadata: this.createMetadata(3),
        sourceSelector: layout.selector,
        variants: this.generateFlexVariants(layout),
        confidence: 0.9,
        createdAt: timestamp,
      });
    }

    // Grid layouts
    const gridLayouts = this.extractGridLayouts();
    for (const layout of gridLayouts.slice(0, 5)) {
      skills.push({
        id: `grid-${layout.type}-${timestamp}-${skills.length}`,
        name: `Grid: ${layout.type}`,
        type: 'layout',
        category: 'grid',
        description: `Grid layout: ${layout.properties.gridTemplateColumns || 'auto'}`,
        css: layout.css,
        tags: ['grid', 'layout', layout.type],
        metadata: this.createMetadata(4),
        sourceSelector: layout.selector,
        variants: this.generateGridVariants(layout),
        confidence: 0.9,
        createdAt: timestamp,
      });
    }

    // Container layouts
    const containers = this.extractContainers();
    for (const container of containers.slice(0, 3)) {
      skills.push({
        id: `container-${timestamp}-${skills.length}`,
        name: 'Container',
        type: 'layout',
        category: 'container',
        description: `Container with max-width: ${container.properties.maxWidth || 'auto'}`,
        css: container.css,
        tags: ['container', 'layout', 'responsive'],
        metadata: this.createMetadata(2),
        sourceSelector: container.selector,
        confidence: 0.85,
        createdAt: timestamp,
      });
    }

    // Section patterns
    const sections = this.extractSectionPatterns();
    for (const section of sections.slice(0, 5)) {
      skills.push({
        id: `section-${timestamp}-${skills.length}`,
        name: `Section: ${section.selector}`,
        type: 'layout',
        category: 'section',
        description: 'Section layout pattern',
        css: section.css,
        tags: ['section', 'layout', 'structure'],
        metadata: this.createMetadata(3),
        sourceSelector: section.selector,
        confidence: 0.8,
        createdAt: timestamp,
      });
    }

    // Responsive patterns
    const responsive = this.extractResponsivePatterns();
    if (responsive.length > 0) {
      const breakpoints: Breakpoint[] = responsive.map((r) => ({
        name: r.breakpoint,
        minWidth: r.minWidth,
        css: r.css,
      }));

      skills.push({
        id: `responsive-system-${timestamp}`,
        name: 'Responsive System',
        type: 'layout',
        category: 'responsive',
        description: `${responsive.length} breakpoints detected`,
        css: responsive.map((r) => r.css).join('\n\n'),
        tags: ['responsive', 'breakpoints', 'media-query'],
        metadata: {
          complexity: 5,
          breakpoints,
        },
        confidence: 0.95,
        createdAt: timestamp,
      });
    }

    // Detected layout patterns (sidebar, holy grail, stack)
    const detectedPatterns = this.detectLayoutPatterns();
    for (const pattern of detectedPatterns) {
      skills.push({
        id: `pattern-${pattern.type}-${timestamp}`,
        name: `Layout: ${pattern.type}`,
        type: 'layout',
        category: pattern.type === 'sidebar' ? 'container' : pattern.type === 'holy-grail' ? 'section' : 'flexbox',
        description: `${pattern.type} layout pattern`,
        css: pattern.css,
        tags: ['layout', 'pattern', pattern.type],
        metadata: this.createMetadata(4),
        sourceSelector: pattern.selector,
        confidence: 0.85,
        createdAt: timestamp,
      });
    }

    // Nested layout patterns (parent-child relationships)
    const nestedLayouts = this.extractNestedLayouts();
    for (const nested of nestedLayouts.slice(0, 5)) {
      const childCount = nested.properties.childLayouts?.length || 0;
      const hasParent = !!nested.properties.parentLayout;
      const complexity = this.calculateNestedComplexity(childCount, hasParent, nested.type);

      // Build description with relationship info
      let description = `Nested ${nested.type} layout`;
      if (hasParent) {
        description += ` (child of ${nested.properties.parentLayout?.selector})`;
      }
      if (childCount > 0) {
        description += ` with ${childCount} child layout(s)`;
      }

      skills.push({
        id: `nested-${nested.type}-${timestamp}-${skills.length}`,
        name: `Nested Layout: ${nested.selector}`,
        type: 'layout',
        category: nested.type.startsWith('grid') ? 'grid' : 'flexbox',
        description,
        css: nested.css,
        tags: ['nested', 'layout', nested.type, 'hierarchy'],
        metadata: this.createMetadata(complexity),
        sourceSelector: nested.selector,
        confidence: 0.92, // Higher confidence for explicitly tracked relationships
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

  private generateFlexVariants(layout: LayoutPattern): SkillVariant[] {
    const variants: SkillVariant[] = [];
    const justifyOptions = ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'];
    const alignOptions = ['flex-start', 'center', 'flex-end', 'stretch'];

    for (const justify of justifyOptions) {
      variants.push({
        id: `justify-${justify}`,
        name: `Justify: ${justify}`,
        css: `${layout.selector} { justify-content: ${justify}; }`,
      });
    }

    for (const align of alignOptions) {
      variants.push({
        id: `align-${align}`,
        name: `Align: ${align}`,
        css: `${layout.selector} { align-items: ${align}; }`,
      });
    }

    return variants;
  }

  private generateGridVariants(layout: LayoutPattern): SkillVariant[] {
    const variants: SkillVariant[] = [];
    const columnOptions = [
      'repeat(2, 1fr)',
      'repeat(3, 1fr)',
      'repeat(4, 1fr)',
      'repeat(auto-fit, minmax(250px, 1fr))',
      'repeat(auto-fill, minmax(200px, 1fr))',
    ];

    for (const cols of columnOptions) {
      variants.push({
        id: `cols-${cols.replace(/[^a-z0-9]/gi, '-')}`,
        name: cols,
        css: `${layout.selector} { grid-template-columns: ${cols}; }`,
      });
    }

    return variants;
  }
}
