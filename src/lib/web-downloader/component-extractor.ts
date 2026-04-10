/**
import { Check, Combine, Filter, Group, Navigation, Regex } from 'lucide-react';

 * NCO Web Downloader - Component Extractor
 *
 * Automatically extracts reusable React components from downloaded HTML:
 * - Semantic section analysis (hero, features, footer, nav)
 * - Repetitive pattern detection (cards, lists, grids)
 * - DOM structure hashing for duplicate identification
 * - Automatic props extraction (text, images, links)
 * - Style separation (CSS Module generation)
 * - React component code generation
 */

import * as cheerio from 'cheerio';
import type { Element as CheerioElement } from 'domhandler';
import { createHash } from 'crypto';

export interface ExtractedComponent {
  id: string;
  name: string;
  category: ComponentCategory;
  tags: string[];
  html: string;
  css: string;
  reactCode: string;
  props: ComponentProps;
  metadata: ComponentMetadata;
  structureHash: string;
}

export type ComponentCategory =
  | 'hero'
  | 'navigation'
  | 'footer'
  | 'features'
  | 'testimonials'
  | 'pricing'
  | 'cta'
  | 'card'
  | 'list'
  | 'form'
  | 'button'
  | 'input'
  | 'gallery'
  | 'layout'
  | 'utility'
  | 'unknown';

export interface ComponentProps {
  variables: PropVariable[];
  structure: PropStructure;
}

export interface PropVariable {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'image' | 'link' | 'array';
  defaultValue: any;
  path: string; // XPath or selector to element
  description?: string;
}

export interface PropStructure {
  isRepeating: boolean;
  repeatCount?: number;
  children?: PropStructure[];
}

export interface ComponentMetadata {
  selector: string;
  xpath: string;
  dimensions: {
    width: number;
    height: number;
  };
  complexity: number; // 1-10 score
  dependencies: string[]; // CSS classes, fonts, etc.
  accessibility: {
    hasAltTexts: boolean;
    hasAriaLabels: boolean;
    hasSemanticHTML: boolean;
  };
}

export interface ExtractionOptions {
  minComplexity?: number;
  maxComplexity?: number;
  includeCategories?: ComponentCategory[];
  excludeCategories?: ComponentCategory[];
  detectPatterns?: boolean;
  minPatternCount?: number;
  extractElements?: boolean;
}

export interface ExtractionResult {
  components: ExtractedComponent[];
  patterns: DetectedPattern[];
  statistics: {
    totalComponents: number;
    byCategory: Record<ComponentCategory, number>;
    duplicates: number;
    averageComplexity: number;
  };
}

export interface DetectedPattern {
  type: 'grid' | 'list' | 'carousel' | 'accordion' | 'tabs';
  selector: string;
  itemCount: number;
  itemSelector: string;
  variance: number; // 0-1, how similar items are
}

/**
 * Main component extractor class
 */
export class ComponentExtractor {
  private $: cheerio.CheerioAPI;
  private css: string;
  private extractedComponents: Map<string, ExtractedComponent> = new Map();
  private structureHashes: Map<string, string[]> = new Map();

  constructor(html: string, css: string = '') {
    this.$ = cheerio.load(html);
    this.css = css;
  }

  /**
   * Extract components from HTML
   */
  extract(options: ExtractionOptions = {}): ExtractionResult {
    const {
      minComplexity = 1,
      maxComplexity = 10,
      includeCategories,
      excludeCategories,
      detectPatterns = true,
      minPatternCount = 2,
      extractElements = true,
    } = options;

    // 1. Detect semantic sections
    const semanticComponents = this.detectSemanticSections();

    // 2. Detect repetitive patterns
    const patternComponents = detectPatterns ? this.detectRepetitivePatterns(minPatternCount) : [];

    // 2.5 Detect common UI elements (buttons, lists, galleries, inputs)
    const elementComponents = extractElements ? this.detectUIElements() : [];

    // 3. Combine and deduplicate
    const allComponents = [...semanticComponents, ...patternComponents, ...elementComponents];
    const deduplicated = this.deduplicateComponents(allComponents);

    // 3.5 Remove nested components (children of already detected components)
    const filtered2 = this.removeNestedComponents(deduplicated);

    // 4. Filter by complexity and category
    const filtered = filtered2.filter((comp) => {
      const complexityOk =
        comp.metadata.complexity >= minComplexity && comp.metadata.complexity <= maxComplexity;

      const categoryOk =
        (!includeCategories || includeCategories.includes(comp.category)) &&
        (!excludeCategories || !excludeCategories.includes(comp.category));

      return complexityOk && categoryOk;
    });

    // 5. Detect patterns in the components
    const patterns = detectPatterns ? this.detectPatterns(filtered, minPatternCount) : [];

    // 6. Generate statistics
    const statistics = this.generateStatistics(filtered);

    return {
      components: filtered,
      patterns,
      statistics,
    };
  }

  /**
   * Detect semantic sections (hero, nav, footer, etc.)
   */
  private detectSemanticSections(): ExtractedComponent[] {
    const components: ExtractedComponent[] = [];

    // Hero section detection
    const heroSelectors = [
      'section[class*="hero"]',
      'div[class*="hero"]',
      'header[class*="hero"]',
      'body > section:first-of-type',  // Only direct children of body
      '[class*="banner"]',
      '[class*="jumbotron"]',
    ];

    for (const selector of heroSelectors) {
      this.$(selector).each((i, el) => {
        const component = this.extractComponent(el as CheerioElement, 'hero');
        if (component) components.push(component);
      });
    }

    // Navigation detection
    const navSelectors = [
      'nav',
      'header nav',
      '[role="navigation"]',
      '[class*="navbar"]',
      '[class*="navigation"]',
    ];

    for (const selector of navSelectors) {
      this.$(selector).each((i, el) => {
        const component = this.extractComponent(el as CheerioElement, 'navigation');
        if (component) components.push(component);
      });
    }

    // Footer detection
    const footerSelectors = ['footer', '[class*="footer"]', '[role="contentinfo"]'];

    for (const selector of footerSelectors) {
      this.$(selector).each((i, el) => {
        const component = this.extractComponent(el as CheerioElement, 'footer');
        if (component) components.push(component);
      });
    }

    // Features section detection
    const featuresSelectors = ['[class*="features"]', '[class*="services"]', '[class*="benefits"]'];

    for (const selector of featuresSelectors) {
      this.$(selector).each((i, el) => {
        const component = this.extractComponent(el as CheerioElement, 'features');
        if (component) components.push(component);
      });
    }

    // Testimonials detection
    const testimonialsSelectors = [
      '[class*="testimonial"]',
      '[class*="review"]',
      '[class*="feedback"]',
    ];

    for (const selector of testimonialsSelectors) {
      this.$(selector).each((i, el) => {
        const component = this.extractComponent(el as CheerioElement, 'testimonials');
        if (component) components.push(component);
      });
    }

    // Pricing section detection
    const pricingSelectors = ['[class*="pricing"]', '[class*="plan"]', '[class*="package"]'];

    for (const selector of pricingSelectors) {
      this.$(selector).each((i, el) => {
        const component = this.extractComponent(el as CheerioElement, 'pricing');
        if (component) components.push(component);
      });
    }

    // CTA detection
    const ctaSelectors = ['[class*="cta"]', '[class*="call-to-action"]', '[class*="signup"]'];

    for (const selector of ctaSelectors) {
      this.$(selector).each((i, el) => {
        const component = this.extractComponent(el as CheerioElement, 'cta');
        if (component) components.push(component);
      });
    }

    // Generic component detection - body's direct children with classes
    // This catches components that don't match specific semantic selectors
    const processedHashes = new Set(components.map((c) => c.structureHash));
    const genericSelectors = ['body > div[class]', 'body > section[class]', 'body > article[class]'];

    for (const selector of genericSelectors) {
      this.$(selector).each((i, el) => {
        const element = el as CheerioElement;

        const hash = this.calculateStructureHash(element);
        // Skip if already processed
        if (processedHashes.has(hash)) return;

        // Determine category from class name
        const className = this.$(element).attr('class') || '';
        let category: ComponentCategory = 'unknown';
        if (className.includes('card')) category = 'card';
        else if (className.includes('hero')) category = 'hero';
        else if (className.includes('footer')) category = 'footer';
        else if (className.includes('nav')) category = 'navigation';

        const component = this.extractComponent(element, category);
        if (component) {
          components.push(component);
          processedHashes.add(hash);
        }
      });
    }

    return components;
  }

  /**
   * Detect repetitive patterns (cards, lists, grids)
   */
  private detectRepetitivePatterns(minCount: number = 2): ExtractedComponent[] {
    const components: ExtractedComponent[] = [];
    const patternSelectors = [
      '[class*="card"]',
      '[class*="item"]',
      '[class*="box"]',
      '[class*="tile"]',
      'article',
      'li',
    ];

    for (const selector of patternSelectors) {
      const elements = this.$(selector);

      if (elements.length >= minCount) {
        // Group by parent
        const groups = new Map<string, CheerioElement[]>();

        elements.each((i, el) => {
          if (!('tagName' in el)) return; // Skip non-element nodes
          const element = el as CheerioElement;
          const parent = this.$(element).parent();
          const parentSelector = this.getSelector(parent[0] as CheerioElement);

          if (!groups.has(parentSelector)) {
            groups.set(parentSelector, []);
          }
          groups.get(parentSelector)!.push(element);
        });

        // Extract components from groups with enough items
        for (const [parentSelector, items] of groups) {
          if (items.length >= minCount) {
            // Calculate variance to check if items are similar
            const variance = this.calculateStructuralVariance(items);

            if (variance < 0.3) {
              // Less than 30% difference
              // Extract first item as template
              const component = this.extractComponent(items[0], 'card');
              if (component) {
                component.props.structure.isRepeating = true;
                component.props.structure.repeatCount = items.length;
                component.tags.push('repeating', `count-${items.length}`);
                components.push(component);
              }
            }
          }
        }
      }
    }

    return components;
  }

  /**
   * Extract a single component from an element
   */
  private extractComponent(
    element: CheerioElement,
    suggestedCategory?: ComponentCategory
  ): ExtractedComponent | null {
    const $el = this.$(element);

    // Get HTML and structure hash
    const html = this.$.html(element) || $el.html() || '';
    const structureHash = this.calculateStructureHash(element);

    // Calculate complexity
    const complexity = this.calculateComplexity(element);

    // Extract props
    const props = this.extractProps(element);

    // Extract styles
    const css = this.extractStyles(element);

    // Determine category
    const category = suggestedCategory || this.categorizeComponent(element);

    // Generate metadata
    const metadata = this.generateMetadata(element);

    // Generate React code
    const name = this.generateComponentName(category, structureHash);
    const reactCode = this.generateReactCode(html, css, props, name);

    // Generate tags
    const tags = this.generateTags(element, category, props);

    const component: ExtractedComponent = {
      id: structureHash,
      name,
      category,
      tags,
      html,
      css,
      reactCode,
      props,
      metadata,
      structureHash,
    };

    return component;
  }

  /**
   * Calculate structure hash for duplicate detection
   */
  private calculateStructureHash(element: CheerioElement): string {
    const structure = this.getStructureSignature(element);
    return createHash('md5').update(structure).digest('hex');
  }

  /**
   * Get structural signature (ignoring content)
   */
  private getStructureSignature(element: CheerioElement): string {
    const $el = this.$(element);

    // Get tag name
    const tag = element.name;

    // Get classes (normalized)
    const classes = ($el.attr('class') || '')
      .split(' ')
      .filter((c) => c.trim())
      .sort()
      .join(' ');

    // Get child structure recursively
    const children = $el
      .children()
      .toArray()
      .map((child) => {
        return this.getStructureSignature(child);
      })
      .join('|');

    return `${tag}[${classes}]{${children}}`;
  }

  /**
   * Calculate component complexity (1-10)
   */
  private calculateComplexity(element: CheerioElement): number {
    const $el = this.$(element);

    let score = 1;

    // Count descendants
    const descendants = $el.find('*').length;
    score += Math.min(descendants / 10, 3);

    // Count unique tags
    const uniqueTags = new Set<string>();
    $el.find('*').each((i, el) => {
      if ('tagName' in el) uniqueTags.add((el as CheerioElement).tagName);
    });
    score += Math.min(uniqueTags.size / 5, 2);

    // Check for interactive elements
    const interactive = $el.find('button, a, input, select, textarea').length;
    score += Math.min(interactive / 3, 2);

    // Check for media
    const media = $el.find('img, video, audio, iframe').length;
    score += Math.min(media / 2, 1);

    // Check for SVG
    const svg = $el.find('svg').length;
    score += Math.min(svg / 2, 1);

    // Check for custom data attributes
    let customAttrs = 0;
    $el.find('*').each((i, el) => {
      const attrs = this.$(el).attr();
      if (attrs) {
        for (const key of Object.keys(attrs)) {
          if (key.startsWith('data-')) {
            customAttrs++;
            break; // Count each element only once
          }
        }
      }
    });
    score += Math.min(customAttrs / 5, 1);

    return Math.min(Math.round(score), 10);
  }

  /**
   * Extract props from component
   */
  private extractProps(element: CheerioElement): ComponentProps {
    const $el = this.$(element);
    const variables: PropVariable[] = [];

    // Extract text content
    $el.find('h1, h2, h3, h4, h5, h6, p, span, a, button').each((i, textEl) => {
      const text = this.$(textEl).text().trim();
      if (text && text.length > 0 && text.length < 200) {
        const selector = this.getSelector(textEl);
        variables.push({
          name: this.camelCase(`text_${textEl.name}_${i}`),
          type: 'string',
          defaultValue: text,
          path: selector,
          description: `Text content for ${textEl.name}`,
        });
      }
    });

    // Extract images
    $el.find('img').each((i, img) => {
      const src = this.$(img).attr('src');
      const alt = this.$(img).attr('alt');
      if (src) {
        variables.push({
          name: this.camelCase(`image_${i}`),
          type: 'image',
          defaultValue: { src, alt },
          path: this.getSelector(img),
          description: alt || `Image ${i + 1}`,
        });
      }
    });

    // Extract links
    $el.find('a[href]').each((i, link) => {
      const href = this.$(link).attr('href');
      const text = this.$(link).text().trim();
      if (href) {
        variables.push({
          name: this.camelCase(`link_${i}`),
          type: 'link',
          defaultValue: { href, text },
          path: this.getSelector(link),
          description: text || `Link ${i + 1}`,
        });
      }
    });

    // Detect repeating structure
    const structure: PropStructure = {
      isRepeating: false,
    };

    return { variables, structure };
  }

  /**
   * Extract styles for component
   */
  private extractStyles(element: CheerioElement): string {
    const $el = this.$(element);
    const classes = new Set<string>();

    $el
      .find('*')
      .addBack()
      .each((i, el) => {
        const elClasses = this.$(el).attr('class');
        if (elClasses) {
          elClasses.split(' ').forEach((c) => {
            if (c.trim()) classes.add(c.trim());
          });
        }
      });

    if (!this.css) {
      return Array.from(classes)
        .map((className) => `.${className} {\n  /* Extracted from original */\n}`)
        .join('\n\n');
    }

    const relevantRules: string[] = [];
    const processedClasses = new Set<string>();

    const sortedClasses = Array.from(classes).sort((a, b) => b.length - a.length);

    for (const cls of sortedClasses) {
      if (processedClasses.has(cls)) continue;
      
      try {
        const escapedCls = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(?:^|[\\s\\}>])\\.(${escapedCls})(?![\\w-])[^{]*\\{([^}]+)\\}`, 'g');
        
        let match;
        while ((match = regex.exec(this.css)) !== null) {
          const fullRule = match[0].trim();
          if (!relevantRules.includes(fullRule)) {
            relevantRules.push(fullRule);
          }
        }
        processedClasses.add(cls);
      } catch {
        // Regex error, skip this class
      }
    }

    const extractedCss = relevantRules.join('\n\n');
    if (extractedCss.includes('animation') || extractedCss.includes('animation-name')) {
      const keyframeRegex = /@keyframes\s+([a-zA-Z0-9_-]+)\s*\{([^}]+(?:\{[^}]*\}[^}]*)*)\}/g;
      let match;
      while ((match = keyframeRegex.exec(this.css)) !== null) {
        const name = match[1];
        if (extractedCss.includes(name) && !relevantRules.includes(match[0])) {
          relevantRules.push(match[0]);
        }
      }
    }

    return relevantRules.join('\n\n') || '/* No matching styles found in provided CSS */';
  }

  /**
   * Categorize component based on content and structure
   */
  private categorizeComponent(element: CheerioElement): ComponentCategory {
    const $el = this.$(element);
    const className = $el.attr('class')?.toLowerCase() || '';
    const tag = element.name.toLowerCase();

    // Check semantic HTML
    if (tag === 'nav') return 'navigation';
    if (tag === 'footer') return 'footer';
    if (tag === 'form') return 'form';
    if (tag === 'button') return 'button';
    if (tag === 'input' || tag === 'select' || tag === 'textarea') return 'input';

    // Check class names
    if (className.includes('hero')) return 'hero';
    if (className.includes('nav')) return 'navigation';
    if (className.includes('footer')) return 'footer';
    if (className.includes('feature')) return 'features';
    if (className.includes('testimonial') || className.includes('review')) return 'testimonials';
    if (className.includes('pricing') || className.includes('plan')) return 'pricing';
    if (className.includes('cta') || className.includes('call-to-action')) return 'cta';
    if (className.includes('card')) return 'card';
    if (className.includes('gallery') || className.includes('grid')) return 'gallery';
    if (className.includes('list')) return 'list';
    if (className.includes('btn') || className.includes('button')) return 'button';
    if (className.includes('input') || className.includes('field')) return 'input';

    // Check structure
    const hasForm = $el.find('form').length > 0;
    if (hasForm) return 'form';

    const hasButtons = $el.find('button, [role="button"], a[class*="btn"]').length > 0;
    if (hasButtons) return 'button';

    const hasInputs = $el.find('input, select, textarea').length > 0;
    if (hasInputs) return 'input';

    const hasGrid = $el.find('[class*="grid"]').length > 0;
    if (hasGrid) return 'gallery';

    return 'unknown';
  }

  /**
   * Detect common UI elements for fine-grained extraction
   */
  private detectUIElements(): ExtractedComponent[] {
    const components: ExtractedComponent[] = [];
    const selectors: Array<{ selector: string; category: ComponentCategory }> = [
      {
        selector: 'button, [role="button"], a[class*="btn"], a[role="button"]',
        category: 'button',
      },
      {
        selector: 'input, select, textarea',
        category: 'input',
      },
      {
        selector: 'ul, ol',
        category: 'list',
      },
      {
        selector: '[class*="gallery"], [data-gallery], [class*="carousel"]',
        category: 'gallery',
      },
      {
        selector: '[class*="card"]',
        category: 'card',
      },
    ];

    for (const { selector, category } of selectors) {
      this.$(selector).each((i, el) => {
        const component = this.extractComponent(el as CheerioElement, category);
        if (component) components.push(component);
      });
    }

    return components;
  }

  /**
   * Generate component metadata
   */
  private generateMetadata(element: CheerioElement): ComponentMetadata {
    const $el = this.$(element);

    return {
      selector: this.getSelector(element),
      xpath: this.getXPath(element),
      dimensions: {
        width: 0, // Would need actual rendering
        height: 0,
      },
      complexity: this.calculateComplexity(element),
      dependencies: this.extractDependencies(element),
      accessibility: {
        hasAltTexts: $el.find('img[alt]').length === $el.find('img').length,
        hasAriaLabels: $el.find('[aria-label]').length > 0,
        hasSemanticHTML: ['header', 'nav', 'main', 'section', 'article', 'footer'].some(
          (tag) => $el.find(tag).length > 0
        ),
      },
    };
  }

  /**
   * Extract dependencies (fonts, icons, etc.)
   */
  private extractDependencies(element: CheerioElement): string[] {
    const $el = this.$(element);
    const deps: string[] = [];

    // Check for icon libraries
    const iconClasses = ['fa-', 'icon-', 'lucide-', 'feather-'];
    $el.find('*').each((i, el) => {
      const className = this.$(el).attr('class') || '';
      iconClasses.forEach((prefix) => {
        if (className.includes(prefix)) {
          deps.push(`icon-library:${prefix}`);
        }
      });
    });

    // Check for SVG
    if ($el.find('svg').length > 0) {
      deps.push('svg');
    }

    return [...new Set(deps)];
  }

  /**
   * Generate React component code
   */
  private generateReactCode(
    html: string,
    css: string,
    props: ComponentProps,
    name: string
  ): string {
    const propTypes = props.variables
      .map((v) => {
        const type =
          v.type === 'image'
            ? '{ src: string; alt?: string }'
            : v.type === 'link'
              ? '{ href: string; text: string }'
              : v.type === 'array'
                ? 'any[]'
                : v.type;
        return `  ${v.name}?: ${type};`;
      })
      .join('\n');

    const defaultProps = props.variables
      .map((v) => {
        const value =
          typeof v.defaultValue === 'object'
            ? JSON.stringify(v.defaultValue)
            : `"${v.defaultValue}"`;
        return `  ${v.name}: ${value},`;
      })
      .join('\n');

    return `import React from 'react';
import styles from './${name}.module.css';

export interface ${name}Props {
${propTypes}
}

export const ${name}: React.FC<${name}Props> = ({
${defaultProps}
}) => {
  return (
    <div className={styles.container}>
      {/* Component JSX - needs manual conversion from HTML */}
      {/* Original HTML structure: */}
      {/* ${html.substring(0, 200)}... */}
    </div>
  );
};

export default ${name};
`;
  }

  /**
   * Generate component name
   */
  private generateComponentName(category: ComponentCategory, hash: string): string {
    const categoryPrefix = category.charAt(0).toUpperCase() + category.slice(1);
    const shortHash = hash.substring(0, 6);
    return `${categoryPrefix}${shortHash}`;
  }

  /**
   * Generate tags for component
   */
  private generateTags(
    element: CheerioElement,
    category: ComponentCategory,
    props: ComponentProps
  ): string[] {
    const tags: string[] = [category];
    const $el = this.$(element);

    // Add complexity tag
    const complexity = this.calculateComplexity(element);
    if (complexity <= 3) tags.push('simple');
    else if (complexity <= 6) tags.push('moderate');
    else tags.push('complex');

    // Add interaction tags
    if ($el.find('button, a').length > 0) tags.push('interactive');
    if ($el.find('form, input').length > 0) tags.push('form');
    if ($el.find('img, video').length > 0) tags.push('media');

    // Add layout tags
    if ($el.find('[class*="grid"]').length > 0) tags.push('grid');
    if ($el.find('[class*="flex"]').length > 0) tags.push('flex');

    // Add responsive tags
    if ($el.find('[class*="responsive"], [class*="mobile"]').length > 0) {
      tags.push('responsive');
    }

    return tags;
  }

  /**
   * Deduplicate components by structure hash
   */
  private deduplicateComponents(components: ExtractedComponent[]): ExtractedComponent[] {
    const unique = new Map<string, ExtractedComponent>();

    for (const component of components) {
      const existing = unique.get(component.structureHash);
      if (!existing) {
        unique.set(component.structureHash, component);
      } else if (component.props.structure.isRepeating && !existing.props.structure.isRepeating) {
        // Prefer repeating pattern version over non-repeating version
        unique.set(component.structureHash, component);
      }
    }

    return Array.from(unique.values());
  }

  /**
   * Remove nested components (children of already detected components)
   * This ensures that if we detect a parent container, we don't also
   * report its internal elements as separate components.
   * Note: Repeating pattern components are preserved even if nested.
   */
  private removeNestedComponents(components: ExtractedComponent[]): ExtractedComponent[] {
    if (components.length <= 1) return components;

    // Sort by xpath depth (shorter = higher in DOM tree)
    const sorted = [...components].sort((a, b) => {
      const depthA = (a.metadata.xpath.match(/\//g) || []).length;
      const depthB = (b.metadata.xpath.match(/\//g) || []).length;
      return depthA - depthB;
    });

    const result: ExtractedComponent[] = [];
    const excludedXPaths: string[] = [];

    for (const comp of sorted) {
      // Always keep repeating pattern components
      if (comp.props.structure.isRepeating) {
        result.push(comp);
        continue;
      }

      // Check if this component's xpath starts with any excluded xpath
      const isNested = excludedXPaths.some((excluded) => {
        // Component is nested if its xpath starts with an excluded parent's xpath
        return comp.metadata.xpath.startsWith(excluded + '/');
      });

      if (!isNested) {
        result.push(comp);
        // Add this component's xpath to excluded list to filter out its children
        excludedXPaths.push(comp.metadata.xpath);
      }
    }

    return result;
  }

  /**
   * Detect patterns in components
   */
  private detectPatterns(components: ExtractedComponent[], minCount: number): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];

    // Group by category
    const byCategory = new Map<ComponentCategory, ExtractedComponent[]>();
    for (const comp of components) {
      if (!byCategory.has(comp.category)) {
        byCategory.set(comp.category, []);
      }
      byCategory.get(comp.category)!.push(comp);
    }

    // Detect grid patterns
    for (const [, comps] of byCategory) {
      // Find repeating components and check if their repeat count meets minimum
      const repeatingComps = comps.filter((c) => c.props.structure.isRepeating);
      for (const repeatingComp of repeatingComps) {
        const repeatCount = repeatingComp.props.structure.repeatCount || 1;
        if (repeatCount >= minCount) {
          patterns.push({
            type: 'grid',
            selector: repeatingComp.category,
            itemCount: repeatCount,
            itemSelector: repeatingComp.metadata.selector,
            variance: 0.1,
          });
        }
      }
    }

    return patterns;
  }

  /**
   * Calculate structural variance between elements
   */
  private calculateStructuralVariance(elements: CheerioElement[]): number {
    if (elements.length < 2) return 0;

    const signatures = elements.map((el) => this.getStructureSignature(el));
    const first = signatures[0];

    let differences = 0;
    for (let i = 1; i < signatures.length; i++) {
      if (signatures[i] !== first) {
        differences++;
      }
    }

    return differences / (signatures.length - 1);
  }

  /**
   * Generate statistics
   */
  private generateStatistics(components: ExtractedComponent[]): ExtractionResult['statistics'] {
    const byCategory = components.reduce(
      (acc, comp) => {
        acc[comp.category] = (acc[comp.category] || 0) + 1;
        return acc;
      },
      {} as Record<ComponentCategory, number>
    );

    const avgComplexity =
      components.length > 0
        ? components.reduce((sum, c) => sum + c.metadata.complexity, 0) / components.length
        : 0;

    // Count duplicates by structure hash
    const hashes = new Set(components.map((c) => c.structureHash));
    const duplicates = components.length - hashes.size;

    return {
      totalComponents: components.length,
      byCategory,
      duplicates,
      averageComplexity: Math.round(avgComplexity * 10) / 10,
    };
  }

  /**
   * Get CSS selector for element
   */
  private getSelector(element: CheerioElement): string {
    const $el = this.$(element);
    const tag = element.name;
    const id = $el.attr('id');
    const classes = $el.attr('class');

    if (id) return `#${id}`;
    if (classes) {
      const firstClass = classes.split(' ')[0];
      return `${tag}.${firstClass}`;
    }
    return tag;
  }

  /**
   * Get XPath for element
   */
  private getXPath(element: CheerioElement): string {
    const segments: string[] = [];
    let current: CheerioElement | null = element;

    while (current && current.name !== 'html') {
      const tag = current.name;
      const $current = this.$(current);
      const siblings = $current.parent().children(tag);
      const index = siblings.index(current) + 1;

      segments.unshift(`${tag}[${index}]`);
      current = $current.parent()[0] as CheerioElement | null;
    }

    return '/' + segments.join('/');
  }

  /**
   * Extract a specific element by selector with high fidelity
   */
  async extractHighFidelity(selector: string, fullCss: string = '', options: { baseUrl?: string; taskId?: string } = {}): Promise<any> {
    const el = this.$(selector).first();
    if (!el.length) {
      throw new Error(`Element not found for selector: ${selector}`);
    }

    const cheerioEl = el[0] as CheerioElement;
    const $el = this.$(cheerioEl);

    // 1. Resolve asset paths to absolute proxy URLs
    if (options.taskId) {
      const proxyBase = `/api/downloader/preview/${options.taskId}/`;
      $el.find('img, video, audio, source').each((i, asset) => {
        const src = this.$(asset).attr('src');
        if (src && !src.startsWith('http') && !src.startsWith('data:')) {
          this.$(asset).attr('src', proxyBase + src.replace(/^\//, ''));
        }
      });
      $el.find('a[href]').each((i, link) => {
        const href = this.$(link).attr('href');
        if (href && !href.startsWith('http') && !href.startsWith('mailto:') && !href.startsWith('#')) {
          this.$(link).attr('href', proxyBase + href.replace(/^\//, ''));
        }
      });
    }

    // 2. Fidelity-Boost CSS: Match actual rules including media queries
    const originalCss = this.css;
    const workingCss = fullCss || originalCss;
    
    // Extract relevant rules using rule-matching (improved from simple regex)
    const classes = new Set<string>();
    $el.find('*').addBack().each((i, sub) => {
      const cls = this.$(sub).attr('class');
      if (cls) cls.split(' ').forEach(c => classes.add(c.trim()));
    });

    let highFidelityCss = '';
    const processedRules = new Set<string>();

    // Pattern for rules: handles nested blocks (basic level)
    const ruleRegex = /(?:^|[\s}>])\.([a-zA-Z0-9_-]+)(?![a-zA-Z0-9_-])[^{]*\{([^}]+(?:\{[^}]*\}[^}]*)*)\}/g;
    
    // Also capture @media blocks that contain relevant classes
    const mediaRegex = /@media[^{]+\{([\s\S]*?)\}(?=\s*@media|\s*$)/g;
    let mediaMatch;
    while ((mediaMatch = mediaRegex.exec(workingCss)) !== null) {
      const mediaBlock = mediaMatch[0];
      const mediaContent = mediaMatch[1];
      let hasRelevantClass = false;
      for (const cls of classes) {
        if (mediaContent.includes('.' + cls)) {
          hasRelevantClass = true;
          break;
        }
      }
      if (hasRelevantClass) {
        highFidelityCss += mediaBlock + '\n\n';
      }
    }

    // Capture standard rules
    for (const cls of classes) {
      const escapedCls = cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const classSpecificRegex = new RegExp(`(?:^|[\\s\\}>])\\.(${escapedCls})(?![\\w-])[^{]*\\{[^}]+\\}`, 'g');
      let match;
      while ((match = classSpecificRegex.exec(workingCss)) !== null) {
        const rule = match[0].trim();
        if (!processedRules.has(rule)) {
          highFidelityCss += rule + '\n\n';
          processedRules.add(rule);
        }
      }
    }

    // 3. Resolve URLs in CSS
    if (options.taskId) {
      const proxyBase = `/api/downloader/preview/${options.taskId}/`;
      highFidelityCss = highFidelityCss.replace(/url\(['"]?([^'")]+)['"]?\)/g, (match, url) => {
        if (!url.startsWith('http') && !url.startsWith('data:')) {
          return `url("${proxyBase}${url.replace(/^\//, '')}")`;
        }
        return match;
      });
    }

    const component = this.extractComponent(cheerioEl);

    if (!component) {
      return null;
    }

    return {
      ...component,
      html: $el.html() || component.html,
      css: highFidelityCss || component.css,
      selector
    };
  }

  /**
   * Convert string to camelCase
   */
  private camelCase(str: string): string {
    return str
      .replace(/[_-](.)/g, (_, char) => char.toUpperCase())
      .replace(/[^a-zA-Z0-9]/g, '')
      .replace(/^(.)/, (char) => char.toLowerCase());
  }
}

/**
 * Quick extraction function
 */
export async function extractComponents(
  html: string,
  options?: ExtractionOptions
): Promise<ExtractionResult> {
  const extractor = new ComponentExtractor(html);
  return extractor.extract(options);
}
