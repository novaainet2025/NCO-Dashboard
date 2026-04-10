/**
import { Check, Focus, Group, List, Map, Signal, Table } from 'lucide-react';

 * NCO Web Downloader - UI Pattern Extractor
 *
 * Extracts UI patterns: buttons, inputs, cards, modals, navigation, forms
 */

import * as cheerio from 'cheerio';
import type { AnyNode, Element } from 'domhandler';
import type {
  ExtractedSkill,
  UIPattern,
  UIPatternType,
  UIPatternVariant,
  UIState,
  PropDefinition,
  SkillMetadata,
  SkillVariant,
  SkillCategory,
} from './types';

// ============================================
// P1-4: Semantic Classification Constants
// ============================================

/**
 * ARIA role to UIPatternType mapping
 */
const ARIA_ROLE_MAPPING: Record<string, UIPatternType> = {
  // Interactive roles
  button: 'button',
  link: 'navigation',
  textbox: 'input',
  searchbox: 'input',
  combobox: 'dropdown',
  listbox: 'dropdown',
  option: 'list',
  checkbox: 'input',
  radio: 'input',
  switch: 'input',
  slider: 'progress',
  spinbutton: 'input',
  // Structure roles
  article: 'card',
  main: 'section',
  navigation: 'navigation',
  banner: 'navigation',
  complementary: 'card',
  contentinfo: 'footer',
  form: 'form',
  search: 'form',
  region: 'section',
  // Widget roles
  dialog: 'modal',
  alertdialog: 'modal',
  alert: 'alert',
  status: 'alert',
  progressbar: 'progress',
  tablist: 'tabs',
  tab: 'tabs',
  tabpanel: 'tabs',
  menu: 'navigation',
  menubar: 'navigation',
  menuitem: 'list',
  toolbar: 'navigation',
  tooltip: 'tooltip',
  grid: 'gallery',
  gridcell: 'card',
  treegrid: 'list',
  tree: 'list',
  treeitem: 'list',
  listitem: 'list',
  img: 'card',
  figure: 'card',
};

/**
 * Semantic HTML tags to UIPatternType mapping
 */
const SEMANTIC_TAG_MAPPING: Record<string, UIPatternType> = {
  // Interactive elements
  button: 'button',
  a: 'navigation',
  input: 'input',
  textarea: 'input',
  select: 'dropdown',
  // Structure elements
  article: 'card',
  section: 'section',
  aside: 'card',
  nav: 'navigation',
  header: 'navigation',
  footer: 'footer',
  main: 'section',
  form: 'form',
  // List elements
  ul: 'list',
  ol: 'list',
  li: 'list',
  dl: 'list',
  dt: 'list',
  dd: 'list',
  // Media elements
  figure: 'card',
  figcaption: 'card',
  picture: 'card',
  // Table elements
  table: 'gallery',
  // Other semantic elements
  details: 'accordion',
  summary: 'accordion',
  dialog: 'modal',
  progress: 'progress',
  meter: 'progress',
  output: 'alert',
  mark: 'badge',
  time: 'badge',
};

/**
 * Class name patterns for UI type detection (priority order)
 */
const CLASS_PATTERN_PRIORITIES: Array<{ pattern: RegExp; type: UIPatternType; priority: number }> = [
  // High priority - explicit naming
  { pattern: /^btn$|^button$/i, type: 'button', priority: 100 },
  { pattern: /^btn-|^button-/i, type: 'button', priority: 95 },
  { pattern: /modal|dialog/i, type: 'modal', priority: 90 },
  { pattern: /^nav$|^navbar$/i, type: 'navigation', priority: 90 },
  { pattern: /^card$/i, type: 'card', priority: 90 },
  { pattern: /^form$/i, type: 'form', priority: 90 },
  { pattern: /^input$|^field$/i, type: 'input', priority: 90 },
  { pattern: /dropdown|select/i, type: 'dropdown', priority: 85 },
  { pattern: /accordion|collapse|expand/i, type: 'accordion', priority: 85 },
  { pattern: /tabs?-?(list|panel|content)?$/i, type: 'tabs', priority: 85 },
  { pattern: /alert|notification|toast/i, type: 'alert', priority: 85 },
  { pattern: /badge|tag|chip|label/i, type: 'badge', priority: 85 },
  { pattern: /tooltip|popover/i, type: 'tooltip', priority: 85 },
  { pattern: /avatar|profile-image/i, type: 'avatar', priority: 85 },
  { pattern: /progress|loading/i, type: 'progress', priority: 85 },
  { pattern: /skeleton|placeholder/i, type: 'skeleton', priority: 85 },
  // Medium priority - contextual naming
  { pattern: /hero|banner|jumbotron/i, type: 'hero', priority: 70 },
  { pattern: /footer/i, type: 'footer', priority: 70 },
  { pattern: /gallery|grid-item/i, type: 'gallery', priority: 70 },
  { pattern: /list-item|item/i, type: 'list', priority: 60 },
  { pattern: /card-|tile-|article-/i, type: 'card', priority: 60 },
  { pattern: /nav-|menu-|header-/i, type: 'navigation', priority: 60 },
  { pattern: /form-|input-|field-/i, type: 'input', priority: 50 },
];

/**
 * Composite pattern definitions
 */
interface CompositePatternDef {
  parentType: UIPatternType;
  childTypes: UIPatternType[];
  name: string;
}

const COMPOSITE_PATTERN_DEFS: CompositePatternDef[] = [
  { parentType: 'card', childTypes: ['button'], name: 'card-with-action' },
  { parentType: 'card', childTypes: ['input'], name: 'card-with-form' },
  { parentType: 'form', childTypes: ['input', 'button'], name: 'complete-form' },
  { parentType: 'navigation', childTypes: ['button'], name: 'nav-with-cta' },
  { parentType: 'navigation', childTypes: ['dropdown'], name: 'nav-with-dropdown' },
  { parentType: 'hero', childTypes: ['button'], name: 'hero-with-cta' },
  { parentType: 'hero', childTypes: ['form'], name: 'hero-with-form' },
  { parentType: 'modal', childTypes: ['form'], name: 'modal-form' },
  { parentType: 'modal', childTypes: ['button'], name: 'modal-dialog' },
  { parentType: 'accordion', childTypes: ['card'], name: 'accordion-cards' },
  { parentType: 'tabs', childTypes: ['card'], name: 'tabbed-cards' },
  { parentType: 'gallery', childTypes: ['card'], name: 'card-gallery' },
];

// UI element selectors
const UI_SELECTORS = {
  button: [
    'button',
    '.btn',
    '[class*="button"]',
    '[class*="btn-"]',
    'a[class*="btn"]',
    '[role="button"]',
  ],
  input: [
    'input[type="text"]',
    'input[type="email"]',
    'input[type="password"]',
    'input[type="number"]',
    'input[type="tel"]',
    'input[type="url"]',
    'input[type="search"]',
    'textarea',
    'select',
    '.input',
    '[class*="input"]',
    '[class*="form-control"]',
  ],
  card: [
    '.card',
    '[class*="card"]',
    'article',
    '[class*="article"]',
    '.item',
    '[class*="item"]',
    '.tile',
    '[class*="tile"]',
  ],
  modal: [
    '.modal',
    '[class*="modal"]',
    '.dialog',
    '[class*="dialog"]',
    '[role="dialog"]',
    '.popup',
    '[class*="popup"]',
    '.overlay',
  ],
  navigation: [
    'nav',
    '.nav',
    '[class*="nav"]',
    '.navbar',
    '[class*="navbar"]',
    '.menu',
    '[class*="menu"]',
    'header',
  ],
  footer: [
    'footer',
    '.footer',
    '[class*="footer"]',
  ],
  hero: [
    '.hero',
    '[class*="hero"]',
    '.banner',
    '[class*="banner"]',
    '.jumbotron',
    '[class*="jumbotron"]',
  ],
  form: [
    'form',
    '.form',
    '[class*="form"]',
  ],
  list: [
    'ul',
    'ol',
    '.list',
    '[class*="list"]',
  ],
  gallery: [
    '.gallery',
    '[class*="gallery"]',
    '.grid',
    '[class*="grid"]',
  ],
  accordion: [
    '.accordion',
    '[class*="accordion"]',
    '.collapse',
    '[class*="collapse"]',
    '[class*="faq"]',
  ],
  tabs: [
    '.tabs',
    '[class*="tabs"]',
    '[role="tablist"]',
    '.tab-content',
  ],
  dropdown: [
    '.dropdown',
    '[class*="dropdown"]',
    '.select',
    '[class*="select"]',
  ],
  tooltip: [
    '.tooltip',
    '[class*="tooltip"]',
    '[data-tooltip]',
    '[title]',
  ],
  badge: [
    '.badge',
    '[class*="badge"]',
    '.tag',
    '[class*="tag"]',
    '.chip',
    '[class*="chip"]',
    '.label',
  ],
  alert: [
    '.alert',
    '[class*="alert"]',
    '.notification',
    '[class*="notification"]',
    '.message',
    '[role="alert"]',
  ],
  avatar: [
    '.avatar',
    '[class*="avatar"]',
    '.profile-image',
    '[class*="profile"]',
  ],
  progress: [
    '.progress',
    '[class*="progress"]',
    'progress',
    '[role="progressbar"]',
  ],
  skeleton: [
    '.skeleton',
    '[class*="skeleton"]',
    '.placeholder',
    '[class*="placeholder"]',
    '.loading',
  ],
};

export class UIPatternExtractor {
  private $: cheerio.CheerioAPI;
  private css: string;
  private parsedRules: Map<string, Record<string, string>> = new Map();
  private hoverRules: Map<string, Record<string, string>> = new Map();
  private focusRules: Map<string, Record<string, string>> = new Map();
  private activeRules: Map<string, Record<string, string>> = new Map();
  private disabledRules: Map<string, Record<string, string>> = new Map();

  constructor(html: string, css: string) {
    this.$ = cheerio.load(html);
    this.css = css;
    this.parseCSS();
  }

  /**
   * Parse CSS into structured rules including pseudo-states
   */
  private parseCSS(): void {
    const cleanCSS = this.css.replace(/\/\*[\s\S]*?\*\//g, '');
    const ruleRegex = /([^{}]+)\{([^{}]+)\}/g;
    let match;

    while ((match = ruleRegex.exec(cleanCSS)) !== null) {
      const selectors = match[1]
        .trim()
        .split(',')
        .map((s) => s.trim());
      const properties = this.parseProperties(match[2]);

      for (const selector of selectors) {
        if (!selector) continue;

        if (selector.includes(':hover')) {
          const base = selector.replace(/:hover/g, '').trim();
          this.hoverRules.set(base, properties);
        } else if (selector.includes(':focus')) {
          const base = selector.replace(/:focus/g, '').trim();
          this.focusRules.set(base, properties);
        } else if (selector.includes(':active')) {
          const base = selector.replace(/:active/g, '').trim();
          this.activeRules.set(base, properties);
        } else if (selector.includes(':disabled') || selector.includes('.disabled')) {
          const base = selector.replace(/:disabled|\.disabled/g, '').trim();
          this.disabledRules.set(base, properties);
        } else {
          this.parsedRules.set(selector, properties);
        }
      }
    }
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
   * Extract button patterns
   */
  extractButtons(): UIPattern[] {
    const patterns: UIPattern[] = [];
    const seenStyles = new Set<string>();

    for (const selector of UI_SELECTORS.button) {
      this.$(selector).each((_, el) => {
        const $el = this.$(el);
        const classes = $el.attr('class') || '';
        const cssSelector = this.generateCSSSelector(classes, 'button');

        // Skip duplicates
        const styleKey = this.computeStyleKey(cssSelector);
        if (seenStyles.has(styleKey)) return;
        seenStyles.add(styleKey);

        const css = this.getCombinedCSS(cssSelector, classes);
        const variants = this.detectButtonVariants(classes);
        const states = this.getElementStates(cssSelector, classes);

        patterns.push({
          type: 'button',
          selector: cssSelector,
          html: this.$.html(el).substring(0, 500),
          css,
          variants,
          states,
          props: this.extractButtonProps($el),
        });
      });
    }

    return patterns;
  }

  private generateCSSSelector(classes: string, fallbackTag: string): string {
    if (!classes) return fallbackTag;

    const firstClass = classes.split(/\s+/)[0];
    return `.${firstClass}`;
  }

  private computeStyleKey(selector: string): string {
    const props = this.parsedRules.get(selector) || {};
    const key = Object.entries(props)
      .filter(([k]) => ['background', 'background-color', 'color', 'border-radius', 'padding'].includes(k))
      .map(([k, v]) => `${k}:${v}`)
      .join('|');
    return key || selector;
  }

  private getCombinedCSS(selector: string, classes: string): string {
    const lines: string[] = [];
    const classNames = classes.split(/\s+/).filter(Boolean);

    // Get properties from all matching selectors
    const allProps: Record<string, string> = {};

    for (const className of classNames) {
      const classSelector = `.${className}`;
      const props = this.parsedRules.get(classSelector);
      if (props) {
        Object.assign(allProps, props);
      }
    }

    // Also try the computed selector
    const directProps = this.parsedRules.get(selector);
    if (directProps) {
      Object.assign(allProps, directProps);
    }

    if (Object.keys(allProps).length > 0) {
      lines.push(`${selector} {`);
      for (const [prop, value] of Object.entries(allProps)) {
        lines.push(`  ${prop}: ${value};`);
      }
      lines.push('}');
    }

    // Add hover state
    const hoverProps = this.getStateProps(selector, classes, this.hoverRules);
    if (Object.keys(hoverProps).length > 0) {
      lines.push('');
      lines.push(`${selector}:hover {`);
      for (const [prop, value] of Object.entries(hoverProps)) {
        lines.push(`  ${prop}: ${value};`);
      }
      lines.push('}');
    }

    return lines.join('\n');
  }

  private getStateProps(
    selector: string,
    classes: string,
    stateRules: Map<string, Record<string, string>>
  ): Record<string, string> {
    const props: Record<string, string> = {};
    const classNames = classes.split(/\s+/).filter(Boolean);

    for (const className of classNames) {
      const classSelector = `.${className}`;
      const stateProps = stateRules.get(classSelector);
      if (stateProps) {
        Object.assign(props, stateProps);
      }
    }

    const directProps = stateRules.get(selector);
    if (directProps) {
      Object.assign(props, directProps);
    }

    return props;
  }

  private detectButtonVariants(classes: string): UIPatternVariant[] {
    const variants: UIPatternVariant[] = [];
    const classNames = classes.split(/\s+/).filter(Boolean);

    // Size variants
    const sizeClasses = classNames.filter((c) =>
      /^(btn-|button-)?((xs|sm|small|md|medium|lg|large|xl))$/i.test(c)
    );

    for (const sizeClass of sizeClasses) {
      const props = this.parsedRules.get(`.${sizeClass}`) || {};
      variants.push({
        name: sizeClass,
        modifier: sizeClass,
        css: this.propsToCSS(`.${sizeClass}`, props),
        description: `Size variant: ${sizeClass}`,
      });
    }

    // Color variants
    const colorClasses = classNames.filter((c) =>
      /^(btn-|button-)?(primary|secondary|success|danger|warning|info|light|dark|outline|ghost|link)$/i.test(c)
    );

    for (const colorClass of colorClasses) {
      const props = this.parsedRules.get(`.${colorClass}`) || {};
      variants.push({
        name: colorClass,
        modifier: colorClass,
        css: this.propsToCSS(`.${colorClass}`, props),
        description: `Color variant: ${colorClass}`,
      });
    }

    return variants;
  }

  private propsToCSS(selector: string, props: Record<string, string>): string {
    if (Object.keys(props).length === 0) return '';

    const lines = [`${selector} {`];
    for (const [prop, value] of Object.entries(props)) {
      lines.push(`  ${prop}: ${value};`);
    }
    lines.push('}');
    return lines.join('\n');
  }

  private getElementStates(selector: string, classes: string): UIState[] {
    const states: UIState[] = [];

    // Hover state
    const hoverProps = this.getStateProps(selector, classes, this.hoverRules);
    if (Object.keys(hoverProps).length > 0) {
      states.push({ state: 'hover', css: this.propsToCSS(`${selector}:hover`, hoverProps) });
    }

    // Focus state
    const focusProps = this.getStateProps(selector, classes, this.focusRules);
    if (Object.keys(focusProps).length > 0) {
      states.push({ state: 'focus', css: this.propsToCSS(`${selector}:focus`, focusProps) });
    }

    // Active state
    const activeProps = this.getStateProps(selector, classes, this.activeRules);
    if (Object.keys(activeProps).length > 0) {
      states.push({ state: 'active', css: this.propsToCSS(`${selector}:active`, activeProps) });
    }

    // Disabled state
    const disabledProps = this.getStateProps(selector, classes, this.disabledRules);
    if (Object.keys(disabledProps).length > 0) {
      states.push({ state: 'disabled', css: this.propsToCSS(`${selector}:disabled`, disabledProps) });
    }

    return states;
  }

  private extractButtonProps($el: cheerio.Cheerio<AnyNode>): PropDefinition[] {
    return [
      {
        name: 'label',
        type: 'string',
        selector: '',
        defaultValue: $el.text().trim(),
        required: true,
      },
      {
        name: 'onClick',
        type: 'string',
        selector: '',
        attribute: 'onclick',
        required: false,
      },
      {
        name: 'disabled',
        type: 'boolean',
        selector: '',
        attribute: 'disabled',
        defaultValue: false,
      },
    ];
  }

  /**
   * Extract input patterns
   */
  extractInputs(): UIPattern[] {
    const patterns: UIPattern[] = [];
    const seenStyles = new Set<string>();

    for (const selector of UI_SELECTORS.input) {
      this.$(selector).each((_, el) => {
        const $el = this.$(el);
        const classes = $el.attr('class') || '';
        const type = $el.attr('type') || 'text';
        const cssSelector = this.generateCSSSelector(classes, `input[type="${type}"]`);

        const styleKey = this.computeStyleKey(cssSelector);
        if (seenStyles.has(styleKey)) return;
        seenStyles.add(styleKey);

        const css = this.getCombinedCSS(cssSelector, classes);
        const states = this.getElementStates(cssSelector, classes);

        patterns.push({
          type: 'input',
          selector: cssSelector,
          html: this.$.html(el).substring(0, 300),
          css,
          variants: this.detectInputVariants(classes),
          states,
          props: this.extractInputProps($el),
        });
      });
    }

    return patterns;
  }

  private detectInputVariants(classes: string): UIPatternVariant[] {
    const variants: UIPatternVariant[] = [];
    const classNames = classes.split(/\s+/).filter(Boolean);

    // Size variants
    const sizeClasses = classNames.filter((c) =>
      /^(input-|form-control-)?(sm|small|md|medium|lg|large)$/i.test(c)
    );

    for (const sizeClass of sizeClasses) {
      const props = this.parsedRules.get(`.${sizeClass}`) || {};
      variants.push({
        name: sizeClass,
        modifier: sizeClass,
        css: this.propsToCSS(`.${sizeClass}`, props),
      });
    }

    return variants;
  }

  private extractInputProps($el: cheerio.Cheerio<AnyNode>): PropDefinition[] {
    return [
      {
        name: 'placeholder',
        type: 'string',
        selector: '',
        attribute: 'placeholder',
        defaultValue: $el.attr('placeholder') || '',
      },
      {
        name: 'value',
        type: 'string',
        selector: '',
        attribute: 'value',
      },
      {
        name: 'name',
        type: 'string',
        selector: '',
        attribute: 'name',
        defaultValue: $el.attr('name') || '',
      },
      {
        name: 'required',
        type: 'boolean',
        selector: '',
        attribute: 'required',
        defaultValue: $el.attr('required') !== undefined,
      },
    ];
  }

  /**
   * Extract card patterns
   */
  extractCards(): UIPattern[] {
    const patterns: UIPattern[] = [];
    const seenStructures = new Set<string>();

    for (const selector of UI_SELECTORS.card) {
      this.$(selector).each((_, el) => {
        const $el = this.$(el);
        const classes = $el.attr('class') || '';
        const cssSelector = this.generateCSSSelector(classes, 'article');

        // Structure signature
        const structure = this.getElementStructure($el);
        if (seenStructures.has(structure)) return;
        seenStructures.add(structure);

        const css = this.getCombinedCSS(cssSelector, classes);
        const states = this.getElementStates(cssSelector, classes);

        patterns.push({
          type: 'card',
          selector: cssSelector,
          html: this.$.html(el).substring(0, 800),
          css,
          variants: [],
          states,
          props: this.extractCardProps($el),
        });
      });
    }

    return patterns;
  }

  private getElementStructure($el: cheerio.Cheerio<AnyNode>): string {
    const childTags = $el
      .children()
      .map((_, child) => child.tagName?.toLowerCase())
      .get()
      .join(',');
    return childTags;
  }

  private extractCardProps($el: cheerio.Cheerio<AnyNode>): PropDefinition[] {
    const props: PropDefinition[] = [];

    // Find image
    const $img = $el.find('img').first();
    if ($img.length > 0) {
      props.push({
        name: 'image',
        type: 'image',
        selector: 'img',
        attribute: 'src',
        defaultValue: $img.attr('src') || '',
      });
    }

    // Find title
    const $heading = $el.find('h1, h2, h3, h4, h5, h6, .title, [class*="title"]').first();
    if ($heading.length > 0) {
      props.push({
        name: 'title',
        type: 'string',
        selector: $heading.prop('tagName')?.toLowerCase() || 'h3',
        defaultValue: $heading.text().trim(),
      });
    }

    // Find description
    const $desc = $el.find('p, .description, [class*="description"]').first();
    if ($desc.length > 0) {
      props.push({
        name: 'description',
        type: 'string',
        selector: 'p',
        defaultValue: $desc.text().trim().substring(0, 100),
      });
    }

    // Find link
    const $link = $el.find('a').first();
    if ($link.length > 0) {
      props.push({
        name: 'link',
        type: 'link',
        selector: 'a',
        attribute: 'href',
        defaultValue: $link.attr('href') || '#',
      });
    }

    return props;
  }

  /**
   * Extract navigation patterns
   */
  extractNavigations(): UIPattern[] {
    const patterns: UIPattern[] = [];

    for (const selector of UI_SELECTORS.navigation) {
      this.$(selector).each((_, el) => {
        const $el = this.$(el);
        const classes = $el.attr('class') || '';
        const cssSelector = this.generateCSSSelector(classes, 'nav');

        const css = this.getCombinedCSS(cssSelector, classes);

        patterns.push({
          type: 'navigation',
          selector: cssSelector,
          html: this.$.html(el).substring(0, 1000),
          css,
          variants: [],
          states: [],
          props: this.extractNavProps($el),
        });
      });
    }

    return patterns;
  }

  private extractNavProps($el: cheerio.Cheerio<AnyNode>): PropDefinition[] {
    const props: PropDefinition[] = [];

    // Find logo
    const $logo = $el.find('img, .logo, [class*="logo"]').first();
    if ($logo.length > 0) {
      props.push({
        name: 'logo',
        type: 'image',
        selector: '.logo',
        defaultValue: $logo.attr('src') || '',
      });
    }

    // Find nav links
    const $links = $el.find('a');
    if ($links.length > 0) {
      props.push({
        name: 'links',
        type: 'children',
        selector: 'a',
        defaultValue: $links.map((_, a) => ({
          label: this.$(a).text().trim(),
          href: this.$(a).attr('href') || '#',
        })).get(),
      });
    }

    return props;
  }

  /**
   * Extract hero section patterns
   */
  extractHeros(): UIPattern[] {
    const patterns: UIPattern[] = [];

    for (const selector of UI_SELECTORS.hero) {
      this.$(selector).each((_, el) => {
        const $el = this.$(el);
        const classes = $el.attr('class') || '';
        const cssSelector = this.generateCSSSelector(classes, 'section');

        const css = this.getCombinedCSS(cssSelector, classes);

        patterns.push({
          type: 'hero',
          selector: cssSelector,
          html: this.$.html(el).substring(0, 1500),
          css,
          variants: [],
          states: [],
          props: this.extractHeroProps($el),
        });
      });
    }

    return patterns;
  }

  private extractHeroProps($el: cheerio.Cheerio<AnyNode>): PropDefinition[] {
    const props: PropDefinition[] = [];

    // Find headline
    const $headline = $el.find('h1').first();
    if ($headline.length > 0) {
      props.push({
        name: 'headline',
        type: 'string',
        selector: 'h1',
        defaultValue: $headline.text().trim(),
        required: true,
      });
    }

    // Find subheadline
    const $subheadline = $el.find('h2, p').first();
    if ($subheadline.length > 0) {
      props.push({
        name: 'subheadline',
        type: 'string',
        selector: $subheadline.prop('tagName')?.toLowerCase() || 'p',
        defaultValue: $subheadline.text().trim(),
      });
    }

    // Find CTA button
    const $cta = $el.find('button, .btn, [class*="button"]').first();
    if ($cta.length > 0) {
      props.push({
        name: 'ctaText',
        type: 'string',
        selector: 'button',
        defaultValue: $cta.text().trim(),
      });
    }

    // Find background image
    const style = $el.attr('style') || '';
    const bgMatch = /background(?:-image)?\s*:\s*url\(['"]?([^'")\s]+)['"]?\)/i.exec(style);
    if (bgMatch) {
      props.push({
        name: 'backgroundImage',
        type: 'image',
        selector: '',
        attribute: 'style',
        defaultValue: bgMatch[1],
      });
    }

    return props;
  }

  /**
   * Extract form patterns
   */
  extractForms(): UIPattern[] {
    const patterns: UIPattern[] = [];

    for (const selector of UI_SELECTORS.form) {
      this.$(selector).each((_, el) => {
        const $el = this.$(el);
        const classes = $el.attr('class') || '';
        const cssSelector = this.generateCSSSelector(classes, 'form');

        const css = this.getCombinedCSS(cssSelector, classes);

        patterns.push({
          type: 'form',
          selector: cssSelector,
          html: this.$.html(el).substring(0, 2000),
          css,
          variants: [],
          states: [],
          props: this.extractFormProps($el),
        });
      });
    }

    return patterns;
  }

  private extractFormProps($el: cheerio.Cheerio<AnyNode>): PropDefinition[] {
    const props: PropDefinition[] = [];

    // Find form fields
    const $inputs = $el.find('input, textarea, select');
    const fields: any[] = [];

    $inputs.each((_, input) => {
      const $input = this.$(input);
      fields.push({
        name: $input.attr('name') || '',
        type: $input.attr('type') || 'text',
        placeholder: $input.attr('placeholder') || '',
        required: $input.attr('required') !== undefined,
      });
    });

    if (fields.length > 0) {
      props.push({
        name: 'fields',
        type: 'children',
        selector: 'input, textarea, select',
        defaultValue: fields,
      });
    }

    // Find submit button
    const $submit = $el.find('button[type="submit"], input[type="submit"]').first();
    if ($submit.length > 0) {
      props.push({
        name: 'submitText',
        type: 'string',
        selector: 'button[type="submit"]',
        defaultValue: $submit.text().trim() || $submit.attr('value') || 'Submit',
      });
    }

    return props;
  }

  /**
   * Extract footer patterns
   */
  extractFooters(): UIPattern[] {
    const patterns: UIPattern[] = [];

    for (const selector of UI_SELECTORS.footer) {
      this.$(selector).each((_, el) => {
        const $el = this.$(el);
        const classes = $el.attr('class') || '';
        const cssSelector = this.generateCSSSelector(classes, 'footer');

        const css = this.getCombinedCSS(cssSelector, classes);

        patterns.push({
          type: 'footer',
          selector: cssSelector,
          html: this.$.html(el).substring(0, 2000),
          css,
          variants: [],
          states: [],
          props: [],
        });
      });
    }

    return patterns;
  }

  /**
   * Extract alert/notification patterns
   */
  extractAlerts(): UIPattern[] {
    const patterns: UIPattern[] = [];

    for (const selector of UI_SELECTORS.alert) {
      this.$(selector).each((_, el) => {
        const $el = this.$(el);
        const classes = $el.attr('class') || '';
        const cssSelector = this.generateCSSSelector(classes, '.alert');

        const css = this.getCombinedCSS(cssSelector, classes);

        patterns.push({
          type: 'alert',
          selector: cssSelector,
          html: this.$.html(el).substring(0, 500),
          css,
          variants: this.detectAlertVariants(classes),
          states: [],
          props: [
            {
              name: 'message',
              type: 'string',
              selector: '',
              defaultValue: $el.text().trim(),
            },
          ],
        });
      });
    }

    return patterns;
  }

  private detectAlertVariants(classes: string): UIPatternVariant[] {
    const variants: UIPatternVariant[] = [];
    const classNames = classes.split(/\s+/).filter(Boolean);

    const typeClasses = classNames.filter((c) =>
      /^(alert-|notification-)?(success|warning|error|danger|info|primary)$/i.test(c)
    );

    for (const typeClass of typeClasses) {
      const props = this.parsedRules.get(`.${typeClass}`) || {};
      variants.push({
        name: typeClass,
        modifier: typeClass,
        css: this.propsToCSS(`.${typeClass}`, props),
      });
    }

    return variants;
  }

  // ============================================
  // P1-4: Semantic Classification Methods
  // ============================================

  /**
   * P1-4: Classify element by semantic attributes
   * Uses a multi-signal approach: ARIA role > semantic tag > class patterns > data-* attributes
   *
   * @param element - Cheerio element to classify
   * @returns UIPatternType based on semantic analysis
   */
  classifyBySemantics(element: cheerio.Cheerio<AnyNode>): UIPatternType {
    const el = element.get(0) as Element | undefined;
    if (!el) return 'other';

    // Signal scores for weighted decision
    const signals: Array<{ type: UIPatternType; weight: number; source: string }> = [];

    // 1. ARIA role (highest priority - explicit accessibility intent)
    const ariaRole = element.attr('role');
    if (ariaRole && ARIA_ROLE_MAPPING[ariaRole]) {
      signals.push({
        type: ARIA_ROLE_MAPPING[ariaRole],
        weight: 100,
        source: `aria-role:${ariaRole}`,
      });
    }

    // 2. Semantic HTML tag
    const tagName = el.tagName?.toLowerCase();
    if (tagName && SEMANTIC_TAG_MAPPING[tagName]) {
      signals.push({
        type: SEMANTIC_TAG_MAPPING[tagName],
        weight: 80,
        source: `tag:${tagName}`,
      });
    }

    // 3. Class name patterns (with priority weighting)
    const classes = element.attr('class') || '';
    const classNames = classes.split(/\s+/).filter(Boolean);

    for (const className of classNames) {
      for (const patternDef of CLASS_PATTERN_PRIORITIES) {
        if (patternDef.pattern.test(className)) {
          signals.push({
            type: patternDef.type,
            weight: patternDef.priority,
            source: `class:${className}`,
          });
          break; // Only match first pattern per class
        }
      }
    }

    // 4. data-* attributes (explicit type hints)
    const dataType = element.attr('data-type') || element.attr('data-component');
    if (dataType) {
      const normalizedType = dataType.toLowerCase();
      // Map common data-type values to UIPatternType
      const dataTypeMapping: Record<string, UIPatternType> = {
        button: 'button',
        btn: 'button',
        card: 'card',
        input: 'input',
        form: 'form',
        modal: 'modal',
        dialog: 'modal',
        nav: 'navigation',
        navigation: 'navigation',
        menu: 'navigation',
        dropdown: 'dropdown',
        select: 'dropdown',
        tabs: 'tabs',
        accordion: 'accordion',
        alert: 'alert',
        notification: 'alert',
        badge: 'badge',
        tag: 'badge',
        tooltip: 'tooltip',
        avatar: 'avatar',
        progress: 'progress',
        skeleton: 'skeleton',
        hero: 'hero',
        footer: 'footer',
        gallery: 'gallery',
        list: 'list',
      };

      if (dataTypeMapping[normalizedType]) {
        signals.push({
          type: dataTypeMapping[normalizedType],
          weight: 90,
          source: `data-type:${dataType}`,
        });
      }
    }

    // 5. aria-* hints (aria-label, aria-describedby patterns)
    const ariaLabel = element.attr('aria-label')?.toLowerCase() || '';
    if (ariaLabel) {
      if (/close|dismiss|cancel/i.test(ariaLabel)) {
        signals.push({ type: 'button', weight: 60, source: 'aria-label:close' });
      } else if (/submit|send|save/i.test(ariaLabel)) {
        signals.push({ type: 'button', weight: 60, source: 'aria-label:submit' });
      } else if (/menu|navigation/i.test(ariaLabel)) {
        signals.push({ type: 'navigation', weight: 60, source: 'aria-label:nav' });
      } else if (/search/i.test(ariaLabel)) {
        signals.push({ type: 'input', weight: 60, source: 'aria-label:search' });
      }
    }

    // 6. Input type attribute
    const inputType = element.attr('type');
    if (tagName === 'input' && inputType) {
      if (['submit', 'button', 'reset'].includes(inputType)) {
        signals.push({ type: 'button', weight: 95, source: `input-type:${inputType}` });
      } else {
        signals.push({ type: 'input', weight: 85, source: `input-type:${inputType}` });
      }
    }

    // Calculate weighted result
    if (signals.length === 0) {
      return 'other';
    }

    // Group by type and sum weights
    const typeScores = new Map<UIPatternType, number>();
    for (const signal of signals) {
      const current = typeScores.get(signal.type) || 0;
      typeScores.set(signal.type, current + signal.weight);
    }

    // Return type with highest score
    let bestType: UIPatternType = 'other';
    let bestScore = 0;
    for (const [type, score] of typeScores) {
      if (score > bestScore) {
        bestScore = score;
        bestType = type;
      }
    }

    return bestType;
  }

  /**
   * P1-4: Detect composite patterns (nested UI structures)
   * Identifies complex patterns like cards containing buttons, forms with inputs, etc.
   *
   * @returns Array of composite UIPatterns with enhanced metadata
   */
  detectCompositePatterns(): UIPattern[] {
    const compositePatterns: UIPattern[] = [];
    const timestamp = Date.now();

    // Get all potential parent containers
    const containerSelectors = [
      ...UI_SELECTORS.card,
      ...UI_SELECTORS.form,
      ...UI_SELECTORS.navigation,
      ...UI_SELECTORS.hero,
      ...UI_SELECTORS.modal,
      ...UI_SELECTORS.accordion,
      ...UI_SELECTORS.tabs,
      ...UI_SELECTORS.gallery,
    ];

    const processedSelectors = new Set<string>();

    for (const selector of containerSelectors) {
      this.$(selector).each((_, el) => {
        const $parent = this.$(el);
        const parentClasses = $parent.attr('class') || '';
        const tagName = 'tagName' in el ? (el.tagName as string)?.toLowerCase() : 'div';
        const parentSelector = this.generateCSSSelector(parentClasses, tagName || 'div');

        // Skip if already processed
        if (processedSelectors.has(parentSelector)) return;

        // Classify parent type using semantic analysis
        const parentType = this.classifyBySemantics($parent);
        if (parentType === 'other') return;

        // Find child patterns
        const childTypes = new Map<UIPatternType, Array<cheerio.Cheerio<AnyNode>>>();

        // Check for buttons inside
        $parent.find(UI_SELECTORS.button.join(', ')).each((_, child) => {
          const $child = this.$(child);
          if (!childTypes.has('button')) childTypes.set('button', []);
          childTypes.get('button')!.push($child);
        });

        // Check for inputs inside
        $parent.find(UI_SELECTORS.input.join(', ')).each((_, child) => {
          const $child = this.$(child);
          if (!childTypes.has('input')) childTypes.set('input', []);
          childTypes.get('input')!.push($child);
        });

        // Check for dropdowns inside
        $parent.find(UI_SELECTORS.dropdown.join(', ')).each((_, child) => {
          const $child = this.$(child);
          if (!childTypes.has('dropdown')) childTypes.set('dropdown', []);
          childTypes.get('dropdown')!.push($child);
        });

        // Check for cards inside (for galleries, tabs, accordions)
        if (['gallery', 'tabs', 'accordion'].includes(parentType)) {
          $parent.find(UI_SELECTORS.card.join(', ')).each((_, child) => {
            const $child = this.$(child);
            if (!childTypes.has('card')) childTypes.set('card', []);
            childTypes.get('card')!.push($child);
          });
        }

        // Check for forms inside
        $parent.find(UI_SELECTORS.form.join(', ')).each((_, child) => {
          const $child = this.$(child);
          if (!childTypes.has('form')) childTypes.set('form', []);
          childTypes.get('form')!.push($child);
        });

        // Match against composite pattern definitions
        const foundChildTypes = Array.from(childTypes.keys());
        for (const def of COMPOSITE_PATTERN_DEFS) {
          if (def.parentType !== parentType) continue;

          // Check if all required child types are present
          const hasAllChildren = def.childTypes.every((ct) => foundChildTypes.includes(ct));
          if (!hasAllChildren) continue;

          // Create composite pattern
          const css = this.getCombinedCSS(parentSelector, parentClasses);
          const compositeName = def.name;

          // Generate tags from composite structure
          const tags: string[] = [
            parentType,
            'composite',
            compositeName,
            ...def.childTypes,
          ];

          // Create variants based on child counts
          const variants: UIPatternVariant[] = [];
          for (const [childType, children] of childTypes) {
            if (children.length > 1) {
              variants.push({
                name: `${childType}-count-${children.length}`,
                modifier: `has-${children.length}-${childType}s`,
                css: '',
                description: `Contains ${children.length} ${childType} elements`,
              });
            }
          }

          compositePatterns.push({
            type: parentType,
            selector: parentSelector,
            html: this.$.html(el).substring(0, 2000),
            css,
            variants,
            states: this.getElementStates(parentSelector, parentClasses),
            props: this.extractCompositeProps($parent, childTypes),
          });

          processedSelectors.add(parentSelector);
          break; // Only match first composite definition
        }
      });
    }

    return compositePatterns;
  }

  /**
   * Extract props for composite patterns
   */
  private extractCompositeProps(
    $parent: cheerio.Cheerio<AnyNode>,
    childTypes: Map<UIPatternType, Array<cheerio.Cheerio<AnyNode>>>
  ): PropDefinition[] {
    const props: PropDefinition[] = [];

    // Add child count props
    for (const [childType, children] of childTypes) {
      props.push({
        name: `${childType}Count`,
        type: 'number',
        selector: '',
        defaultValue: children.length,
      });
    }

    // Add common structural props
    const $title = $parent.find('h1, h2, h3, h4, h5, h6, .title, [class*="title"]').first();
    if ($title.length > 0) {
      props.push({
        name: 'title',
        type: 'string',
        selector: $title.prop('tagName')?.toLowerCase() || '.title',
        defaultValue: $title.text().trim(),
      });
    }

    const $description = $parent.find('p, .description, [class*="description"]').first();
    if ($description.length > 0) {
      props.push({
        name: 'description',
        type: 'string',
        selector: 'p',
        defaultValue: $description.text().trim().substring(0, 200),
      });
    }

    return props;
  }

  /**
   * P1-4: Analyze ARIA roles across the document
   * Returns a mapping of ARIA roles found to their element selectors
   *
   * @returns Map of ARIA role to array of selector strings
   */
  analyzeARIARoles(): Map<string, string[]> {
    const roleMap = new Map<string, string[]>();

    // Find all elements with role attribute
    this.$('[role]').each((_, el) => {
      const $el = this.$(el);
      const role = $el.attr('role');
      if (!role) return;

      // Generate selector for this element
      const classes = $el.attr('class') || '';
      const id = $el.attr('id');
      const tagName = el.tagName?.toLowerCase() || 'div';

      let selector: string;
      if (id) {
        selector = `#${id}`;
      } else if (classes) {
        const firstClass = classes.split(/\s+/)[0];
        selector = `.${firstClass}`;
      } else {
        selector = tagName;
      }

      // Add to map
      if (!roleMap.has(role)) {
        roleMap.set(role, []);
      }
      const selectors = roleMap.get(role)!;
      if (!selectors.includes(selector)) {
        selectors.push(selector);
      }
    });

    // Also analyze implicit roles from semantic HTML
    const implicitRoleMappings: Array<{ selector: string; role: string }> = [
      { selector: 'nav', role: 'navigation' },
      { selector: 'main', role: 'main' },
      { selector: 'header', role: 'banner' },
      { selector: 'footer', role: 'contentinfo' },
      { selector: 'aside', role: 'complementary' },
      { selector: 'article', role: 'article' },
      { selector: 'section[aria-labelledby], section[aria-label]', role: 'region' },
      { selector: 'form', role: 'form' },
      { selector: 'button', role: 'button' },
      { selector: 'a[href]', role: 'link' },
      { selector: 'input[type="text"]', role: 'textbox' },
      { selector: 'input[type="search"]', role: 'searchbox' },
      { selector: 'input[type="checkbox"]', role: 'checkbox' },
      { selector: 'input[type="radio"]', role: 'radio' },
      { selector: 'input[type="range"]', role: 'slider' },
      { selector: 'select', role: 'combobox' },
      { selector: 'textarea', role: 'textbox' },
      { selector: 'ul, ol', role: 'list' },
      { selector: 'li', role: 'listitem' },
      { selector: 'table', role: 'table' },
      { selector: 'img[alt]', role: 'img' },
      { selector: 'progress', role: 'progressbar' },
      { selector: 'dialog', role: 'dialog' },
      { selector: 'details', role: 'group' },
      { selector: 'summary', role: 'button' },
    ];

    for (const mapping of implicitRoleMappings) {
      const elements = this.$(mapping.selector);
      if (elements.length > 0) {
        const implicitRole = `implicit:${mapping.role}`;
        if (!roleMap.has(implicitRole)) {
          roleMap.set(implicitRole, []);
        }
        const selectors = roleMap.get(implicitRole)!;
        if (!selectors.includes(mapping.selector)) {
          selectors.push(mapping.selector);
        }
      }
    }

    return roleMap;
  }

  /**
   * P1-4: Enhanced classification using all semantic signals
   * Combines classifyBySemantics, analyzeARIARoles, and class patterns
   *
   * @param element - Element to classify
   * @returns Classification result with confidence score
   */
  getEnhancedClassification(element: cheerio.Cheerio<AnyNode>): {
    type: UIPatternType;
    confidence: number;
    signals: string[];
  } {
    const signals: string[] = [];
    let confidence = 0;

    // Get base classification
    const baseType = this.classifyBySemantics(element);

    // Check ARIA role
    const role = element.attr('role');
    if (role && ARIA_ROLE_MAPPING[role]) {
      signals.push(`aria:${role}`);
      confidence += 0.4;
    }

    // Check semantic tag
    const el = element.get(0) as Element | undefined;
    const tagName = el?.tagName?.toLowerCase();
    if (tagName && SEMANTIC_TAG_MAPPING[tagName]) {
      signals.push(`tag:${tagName}`);
      confidence += 0.3;
    }

    // Check class patterns
    const classes = element.attr('class') || '';
    const classNames = classes.split(/\s+/).filter(Boolean);
    let classMatched = false;
    for (const className of classNames) {
      for (const patternDef of CLASS_PATTERN_PRIORITIES) {
        if (patternDef.pattern.test(className)) {
          signals.push(`class:${className}`);
          confidence += 0.2;
          classMatched = true;
          break;
        }
      }
      if (classMatched) break;
    }

    // Check data attributes
    const dataType = element.attr('data-type') || element.attr('data-component');
    if (dataType) {
      signals.push(`data:${dataType}`);
      confidence += 0.1;
    }

    // Normalize confidence to 0-1 range
    confidence = Math.min(1, confidence);

    // Boost confidence if multiple signals agree
    if (signals.length >= 3) {
      confidence = Math.min(1, confidence + 0.1);
    }

    return {
      type: baseType,
      confidence,
      signals,
    };
  }

  /**
   * Convert extracted UI patterns to ExtractedSkill format
   */
  toSkills(): ExtractedSkill[] {
    const skills: ExtractedSkill[] = [];
    const timestamp = Date.now();

    // Buttons
    const buttons = this.extractButtons();
    for (const button of buttons) {
      skills.push({
        id: `button-${timestamp}-${skills.length}`,
        name: `Button: ${button.selector}`,
        type: 'component',
        category: 'button',
        description: `Button with ${button.variants.length} variants, ${button.states.length} states`,
        html: button.html,
        css: button.css,
        tags: ['button', 'ui', 'interactive', ...button.variants.map((v) => v.name)],
        metadata: this.createMetadata(3, button.variants, button.states),
        variants: button.variants.map((v) => ({
          id: v.modifier,
          name: v.name,
          description: v.description,
          css: v.css,
        })),
        sourceSelector: button.selector,
        confidence: 0.9,
        createdAt: timestamp,
      });
    }

    // Inputs
    const inputs = this.extractInputs();
    for (const input of inputs) {
      skills.push({
        id: `input-${timestamp}-${skills.length}`,
        name: `Input: ${input.selector}`,
        type: 'component',
        category: 'input',
        description: `Input field with ${input.states.length} states`,
        html: input.html,
        css: input.css,
        tags: ['input', 'form', 'ui'],
        metadata: this.createMetadata(3, input.variants, input.states),
        sourceSelector: input.selector,
        confidence: 0.85,
        createdAt: timestamp,
      });
    }

    // Cards
    const cards = this.extractCards();
    for (const card of cards) {
      skills.push({
        id: `card-${timestamp}-${skills.length}`,
        name: `Card: ${card.selector}`,
        type: 'component',
        category: 'card',
        description: `Card component with ${card.props?.length || 0} props`,
        html: card.html,
        css: card.css,
        tags: ['card', 'component', 'layout'],
        metadata: this.createMetadata(4, card.variants, card.states),
        sourceSelector: card.selector,
        confidence: 0.85,
        createdAt: timestamp,
      });
    }

    // Navigations
    const navs = this.extractNavigations();
    for (const nav of navs) {
      skills.push({
        id: `nav-${timestamp}-${skills.length}`,
        name: `Navigation: ${nav.selector}`,
        type: 'component',
        category: 'navigation',
        description: 'Navigation component',
        html: nav.html,
        css: nav.css,
        tags: ['navigation', 'header', 'layout'],
        metadata: this.createMetadata(5, nav.variants, nav.states),
        sourceSelector: nav.selector,
        confidence: 0.8,
        createdAt: timestamp,
      });
    }

    // Heroes
    const heros = this.extractHeros();
    for (const hero of heros) {
      skills.push({
        id: `hero-${timestamp}-${skills.length}`,
        name: `Hero: ${hero.selector}`,
        type: 'component',
        category: 'hero',
        description: 'Hero section component',
        html: hero.html,
        css: hero.css,
        tags: ['hero', 'section', 'landing'],
        metadata: this.createMetadata(6, hero.variants, hero.states),
        sourceSelector: hero.selector,
        confidence: 0.75,
        createdAt: timestamp,
      });
    }

    // Forms
    const forms = this.extractForms();
    for (const form of forms) {
      skills.push({
        id: `form-${timestamp}-${skills.length}`,
        name: `Form: ${form.selector}`,
        type: 'component',
        category: 'form',
        description: `Form with ${form.props?.find((p) => p.name === 'fields')?.defaultValue?.length || 0} fields`,
        html: form.html,
        css: form.css,
        tags: ['form', 'input', 'interactive'],
        metadata: this.createMetadata(5, form.variants, form.states),
        sourceSelector: form.selector,
        confidence: 0.85,
        createdAt: timestamp,
      });
    }

    // Footers
    const footers = this.extractFooters();
    for (const footer of footers) {
      skills.push({
        id: `footer-${timestamp}-${skills.length}`,
        name: `Footer: ${footer.selector}`,
        type: 'component',
        category: 'footer',
        description: 'Footer component',
        html: footer.html,
        css: footer.css,
        tags: ['footer', 'layout', 'navigation'],
        metadata: this.createMetadata(4, footer.variants, footer.states),
        sourceSelector: footer.selector,
        confidence: 0.8,
        createdAt: timestamp,
      });
    }

    // Alerts
    const alerts = this.extractAlerts();
    for (const alert of alerts) {
      skills.push({
        id: `alert-${timestamp}-${skills.length}`,
        name: `Alert: ${alert.selector}`,
        type: 'component',
        category: 'alert',
        description: `Alert with ${alert.variants.length} variants`,
        html: alert.html,
        css: alert.css,
        tags: ['alert', 'notification', 'feedback'],
        metadata: this.createMetadata(2, alert.variants, alert.states),
        variants: alert.variants.map((v) => ({
          id: v.modifier,
          name: v.name,
          css: v.css,
        })),
        sourceSelector: alert.selector,
        confidence: 0.85,
        createdAt: timestamp,
      });
    }

    // P1-4: Composite Patterns (cards with buttons, forms with inputs, etc.)
    const compositePatterns = this.detectCompositePatterns();
    for (const composite of compositePatterns) {
      // Avoid duplicates - check if we already have this selector
      const existingSkill = skills.find((s) => s.sourceSelector === composite.selector);
      if (existingSkill) {
        // Enhance existing skill with composite info
        existingSkill.tags = [...new Set([...existingSkill.tags, 'composite', ...composite.variants.map((v) => v.name)])];
        existingSkill.description += ` (Composite: ${composite.variants.map((v) => v.description).join(', ')})`;
        continue;
      }

      // Create new composite skill
      skills.push({
        id: `composite-${timestamp}-${skills.length}`,
        name: `Composite ${composite.type}: ${composite.selector}`,
        type: 'component',
        category: composite.type as SkillCategory,
        description: `Composite ${composite.type} with nested elements: ${composite.variants.map((v) => v.description).join(', ')}`,
        html: composite.html,
        css: composite.css,
        tags: [composite.type, 'composite', ...composite.variants.map((v) => v.modifier)],
        metadata: this.createMetadata(5, composite.variants, composite.states),
        variants: composite.variants.map((v) => ({
          id: v.modifier,
          name: v.name,
          description: v.description,
          css: v.css,
        })),
        sourceSelector: composite.selector,
        confidence: 0.9, // Higher confidence for detected composite patterns
        createdAt: timestamp,
      });
    }

    return skills;
  }

  private createMetadata(
    baseComplexity: number,
    variants: UIPatternVariant[],
    states: UIState[]
  ): SkillMetadata {
    return {
      complexity: Math.min(10, baseComplexity + Math.floor(variants.length / 2) + Math.floor(states.length / 2)),
      usageCount: 0,
      dependencies: [],
    };
  }

  // ============================================
  // P0-3: 합성 HTML 생성 메서드
  // HTML이 없는 스킬에 대한 기본 HTML 템플릿 생성
  // ============================================

  /**
   * P0-3: Generate synthetic HTML for skills without HTML
   */
  generateSyntheticHTML(skill: ExtractedSkill): string {
    switch (skill.type) {
      case 'animation':
        return this.generateAnimationPreview(skill);
      case 'style':
        return this.generateStylePreview(skill);
      case 'layout':
        return this.generateLayoutPreview(skill);
      case 'component':
        return this.generateComponentPreview(skill);
      default:
        return this.generateGenericPreview(skill);
    }
  }

  private generateAnimationPreview(skill: ExtractedSkill): string {
    const animationName = skill.name || 'animation';
    return `
      <div class="animation-preview-container" style="padding: 40px; display: flex; justify-content: center; align-items: center;">
        <div class="animated-element" style="${skill.css || ''}">
          <div style="width: 80px; height: 80px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 12px; display: flex; align-items: center; justify-content: center;">
            <span style="color: white; font-weight: bold;">${animationName.substring(0, 3).toUpperCase()}</span>
          </div>
        </div>
      </div>
    `;
  }

  private generateStylePreview(skill: ExtractedSkill): string {
    const category = skill.category;
    switch (category) {
      case 'color-palette':
        return this.generateColorPalettePreview(skill);
      case 'typography':
        return this.generateTypographyPreview(skill);
      case 'shadow':
        return this.generateShadowPreview(skill);
      case 'border':
        return this.generateBorderPreview(skill);
      default:
        return `<div class="style-preview" style="${skill.css || ''}">Style Preview</div>`;
    }
  }

  private generateColorPalettePreview(skill: ExtractedSkill): string {
    return `
      <div class="color-palette-preview" style="display: flex; gap: 8px; padding: 20px; flex-wrap: wrap;">
        <div style="width: 60px; height: 60px; border-radius: 8px; background: var(--primary, #3B82F6);"></div>
        <div style="width: 60px; height: 60px; border-radius: 8px; background: var(--secondary, #10B981);"></div>
        <div style="width: 60px; height: 60px; border-radius: 8px; background: var(--accent, #F59E0B);"></div>
        <div style="width: 60px; height: 60px; border-radius: 8px; background: var(--neutral, #6B7280);"></div>
      </div>
    `;
  }

  private generateTypographyPreview(skill: ExtractedSkill): string {
    return `
      <div class="typography-preview" style="padding: 20px; ${skill.css || ''}">
        <h1 style="margin: 0 0 8px 0;">Heading 1</h1>
        <h2 style="margin: 0 0 8px 0;">Heading 2</h2>
        <p style="margin: 0;">Body text sample with typography styles applied.</p>
      </div>
    `;
  }

  private generateShadowPreview(skill: ExtractedSkill): string {
    return `
      <div class="shadow-preview" style="padding: 40px; display: flex; gap: 20px; flex-wrap: wrap;">
        <div style="width: 100px; height: 100px; background: white; border-radius: 12px; ${skill.css || 'box-shadow: 0 4px 20px rgba(0,0,0,0.1);'}"></div>
      </div>
    `;
  }

  private generateBorderPreview(skill: ExtractedSkill): string {
    return `
      <div class="border-preview" style="padding: 40px; display: flex; gap: 20px; flex-wrap: wrap;">
        <div style="width: 100px; height: 100px; background: white; ${skill.css || 'border: 2px solid #E5E7EB; border-radius: 8px;'}"></div>
      </div>
    `;
  }

  private generateLayoutPreview(skill: ExtractedSkill): string {
    return `
      <div class="layout-preview" style="${skill.css || 'display: flex; gap: 16px;'}">
        <div style="flex: 1; height: 80px; background: #E5E7EB; border-radius: 8px;"></div>
        <div style="flex: 1; height: 80px; background: #D1D5DB; border-radius: 8px;"></div>
        <div style="flex: 1; height: 80px; background: #9CA3AF; border-radius: 8px;"></div>
      </div>
    `;
  }

  private generateComponentPreview(skill: ExtractedSkill): string {
    const category = skill.category;
    switch (category) {
      case 'button':
        return `<button class="preview-button" style="${skill.css || 'padding: 12px 24px; background: #3B82F6; color: white; border: none; border-radius: 8px; cursor: pointer;'}">Button</button>`;
      case 'input':
        return `<input type="text" class="preview-input" placeholder="Input field" style="${skill.css || 'padding: 12px 16px; border: 1px solid #D1D5DB; border-radius: 8px; width: 200px;'}" />`;
      case 'card':
        return `
          <div class="preview-card" style="${skill.css || 'padding: 24px; background: white; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08);'}">
            <h3 style="margin: 0 0 8px 0;">Card Title</h3>
            <p style="margin: 0; color: #6B7280;">Card description text goes here.</p>
          </div>
        `;
      default:
        return this.generateGenericPreview(skill);
    }
  }

  private generateGenericPreview(skill: ExtractedSkill): string {
    return `
      <div class="generic-preview" style="padding: 20px; border: 1px dashed #D1D5DB; border-radius: 8px; ${skill.css || ''}">
        <p style="margin: 0; color: #6B7280; text-align: center;">${skill.name || 'Preview'}</p>
      </div>
    `;
  }

  // ============================================
  // P0-4: 셀렉터-HTML 매핑 메서드
  // ============================================

  /**
   * P0-4: Infer context type from selector pattern
   */
  inferContextFromSelector(selector: string): 'button' | 'card' | 'input' | 'layout' | 'navigation' | 'generic' {
    const selectorLower = selector.toLowerCase();

    if (/btn|button/i.test(selectorLower)) return 'button';
    if (/card|article|tile|item/i.test(selectorLower)) return 'card';
    if (/input|form|field|text/i.test(selectorLower)) return 'input';
    if (/nav|menu|header/i.test(selectorLower)) return 'navigation';
    if (/grid|flex|container|row|col|layout|section/i.test(selectorLower)) return 'layout';

    return 'generic';
  }

  /**
   * P0-4: Generate contextual HTML based on selector and context type
   */
  generateContextualHTML(selector: string, context: string): string {
    switch (context) {
      case 'button':
        return `<button class="${selector.replace(/^\./, '')}">Button Text</button>`;
      case 'card':
        return `
          <div class="${selector.replace(/^\./, '')}">
            <h3>Card Title</h3>
            <p>Card description content.</p>
          </div>
        `;
      case 'input':
        return `<input type="text" class="${selector.replace(/^\./, '')}" placeholder="Enter text..." />`;
      case 'navigation':
        return `
          <nav class="${selector.replace(/^\./, '')}">
            <a href="#">Link 1</a>
            <a href="#">Link 2</a>
            <a href="#">Link 3</a>
          </nav>
        `;
      case 'layout':
        return `
          <div class="${selector.replace(/^\./, '')}">
            <div>Item 1</div>
            <div>Item 2</div>
            <div>Item 3</div>
          </div>
        `;
      default:
        return `<div class="${selector.replace(/^\./, '')}">Preview Content</div>`;
    }
  }

  /**
   * P0-4: Create selector mapping with context inference
   */
  createSelectorMapping(
    selector: string,
    context?: 'button' | 'card' | 'input' | 'layout' | 'navigation' | 'generic'
  ): { selector: string; generatedHtml: string; context: string } {
    const inferredContext = context || this.inferContextFromSelector(selector);
    const generatedHtml = this.generateContextualHTML(selector, inferredContext);

    return {
      selector,
      generatedHtml,
      context: inferredContext,
    };
  }
}
