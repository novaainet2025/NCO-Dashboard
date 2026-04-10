/**
import { Factory, Filter, Layout } from 'lucide-react';

 * NCO Web Downloader - Unified Skill Extractor
 *
 * Combines all extraction modules into a single API
 */

import { StyleExtractor } from './style-extractor';
import { AnimationExtractor } from './animation-extractor';
import { LayoutExtractor } from './layout-extractor';
import { UIPatternExtractor } from './ui-pattern-extractor';
import type {
  ExtractedSkill,
  ExtractionOptions,
  ExtractionResult,
  ExtractionStatistics,
  ColorPalette,
  TypographySystem,
  SpacingSystem,
  ShadowSystem,
  BorderSystem,
  AnimationInfo,
  LayoutPattern,
  UIPattern,
  SkillType,
  SkillCategory,
  LayoutContext,
  ParentStyleContext,
  SelectorMapping,
} from './types';

// Re-export types
export * from './types';

// Re-export individual extractors
export { StyleExtractor } from './style-extractor';
export { AnimationExtractor } from './animation-extractor';
export { LayoutExtractor } from './layout-extractor';
export { UIPatternExtractor } from './ui-pattern-extractor';

// P2-1: Re-export fidelity checker
export {
  calculateFidelity,
  checkFidelityPass,
  getMismatches,
  compareCSSFidelity,
  isFidelityAcceptable,
} from './fidelity-checker';

/**
 * Unified Skill Extractor
 *
 * Main entry point for extracting all skills from a downloaded webpage
 */
export class SkillExtractor {
  private html: string;
  private css: string;
  private js: string;
  private styleExtractor!: StyleExtractor;
  private animationExtractor!: AnimationExtractor;
  private layoutExtractor!: LayoutExtractor;
  private uiPatternExtractor!: UIPatternExtractor;
  private extractorsInitialized: boolean = false;

  constructor(html: string, css: string = '', js: string = '') {
    this.html = html;
    this.css = css;
    this.js = js;

    // Initialize extractors
    this.initializeExtractors();
  }

  /**
   * Initialize or reinitialize extractors with current CSS
   */
  private initializeExtractors(): void {
    this.styleExtractor = new StyleExtractor(this.html, this.css);
    this.animationExtractor = new AnimationExtractor(this.html, this.css, this.js);
    this.layoutExtractor = new LayoutExtractor(this.html, this.css);
    this.uiPatternExtractor = new UIPatternExtractor(this.html, this.css);
    this.extractorsInitialized = true;
  }

  /**
   * Set CSS after construction and reinitialize extractors
   * This is useful when CSS is collected separately from HTML
   */
  setCSS(css: string): void {
    this.css = css;
    this.initializeExtractors();
  }

  /**
   * Append additional CSS and reinitialize extractors
   */
  appendCSS(css: string): void {
    this.css += '\n' + css;
    this.initializeExtractors();
  }

  /**
   * Set JavaScript after construction
   */
  setJS(js: string): void {
    this.js = js;
    this.initializeExtractors();
  }

  /**
   * Extract all skills based on options
   */
  extractAll(options: ExtractionOptions = {}): ExtractionResult {
    const startTime = Date.now();
    const allSkills: ExtractedSkill[] = [];
    const errors: string[] = [];

    const {
      extractStyles = true,
      extractAnimations = true,
      extractLayouts = true,
      extractUIPatterns = true,
      includeCategories,
      excludeCategories,
      minComplexity = 1,
      maxComplexity = 10,
      detectVariants = true,
      limit,
    } = options;

    // Style extraction
    let styles:
      | {
          colors: ColorPalette;
          typography: TypographySystem;
          spacing: SpacingSystem;
          shadows: ShadowSystem;
          borders: BorderSystem;
        }
      | undefined;

    if (extractStyles) {
      try {
        this.styleExtractor.parseCSS();
        const styleSkills = this.styleExtractor.toSkills();
        allSkills.push(...styleSkills);

        styles = {
          colors: this.styleExtractor.extractColors(),
          typography: this.styleExtractor.extractTypography(),
          spacing: this.styleExtractor.extractSpacing(),
          shadows: this.styleExtractor.extractShadows(),
          borders: this.styleExtractor.extractBorders(),
        };
      } catch (error) {
        errors.push(`Style extraction failed: ${error}`);
      }
    }

    // Animation extraction
    let animations: AnimationInfo[] | undefined;

    if (extractAnimations) {
      try {
        const animationSkills = this.animationExtractor.toSkills();
        allSkills.push(...animationSkills);

        animations = this.animationExtractor.extractAnimationUsage();
      } catch (error) {
        errors.push(`Animation extraction failed: ${error}`);
      }
    }

    // Layout extraction
    let layouts: LayoutPattern[] | undefined;

    if (extractLayouts) {
      try {
        const layoutSkills = this.layoutExtractor.toSkills();
        allSkills.push(...layoutSkills);

        layouts = [
          ...this.layoutExtractor.extractFlexLayouts(),
          ...this.layoutExtractor.extractGridLayouts(),
          ...this.layoutExtractor.extractContainers(),
        ];
      } catch (error) {
        errors.push(`Layout extraction failed: ${error}`);
      }
    }

    // UI Pattern extraction
    let uiPatterns: UIPattern[] | undefined;

    if (extractUIPatterns) {
      try {
        const uiSkills = this.uiPatternExtractor.toSkills();
        allSkills.push(...uiSkills);
      } catch (error) {
        errors.push(`UI pattern extraction failed: ${error}`);
      }
    }

    // Filter skills
    let filteredSkills = allSkills.filter((skill) => {
      // Basic integrity check
      if (!this.isValidSkill(skill)) {
        return false;
      }

      // Complexity filter
      const complexity = skill.metadata?.complexity || 5;
      if (complexity < minComplexity || complexity > maxComplexity) {
        return false;
      }

      // Category filter
      if (includeCategories && !includeCategories.includes(skill.category)) {
        return false;
      }

      if (excludeCategories && excludeCategories.includes(skill.category)) {
        return false;
      }

      return true;
    });

    // Apply limit
    if (limit && limit > 0) {
      filteredSkills = filteredSkills.slice(0, limit);
    }

    // Generate statistics
    const statistics = this.generateStatistics(filteredSkills, Date.now() - startTime, errors);

    return {
      skills: filteredSkills,
      styles,
      animations,
      layouts,
      uiPatterns,
      statistics,
    };
  }

  /**
   * Validate skill integrity
   * Rejects skills that are empty, broken, or have no meaningful content
   */
  private isValidSkill(skill: ExtractedSkill): boolean {
    if (!skill.name || !skill.id) return false;

    if (skill.type === 'style' || skill.type === 'animation') {
      if (!skill.css && !skill.js) return false;
      if (skill.css && !skill.css.includes(':')) return false;
    }

    if (skill.type === 'component' || skill.type === 'layout') {
      if (!skill.html && !skill.css) return false;
    }

    if (skill.css && skill.css.includes('* {') && skill.css.length < 50) return false;

    if (skill.category === 'color-palette' && skill.css && !skill.css.includes('--')) return false;

    if (skill.type === 'animation' && skill.category === 'keyframes') {
      if (!skill.css || !skill.css.includes('@keyframes')) return false;
    }

    return true;
  }

  /**
   * Extract only style skills
   */
  extractStyles(): ExtractedSkill[] {
    this.styleExtractor.parseCSS();
    return this.styleExtractor.toSkills();
  }

  /**
   * Extract only animation skills
   */
  extractAnimations(): ExtractedSkill[] {
    return this.animationExtractor.toSkills();
  }

  /**
   * Extract only layout skills
   */
  extractLayouts(): ExtractedSkill[] {
    return this.layoutExtractor.toSkills();
  }

  /**
   * Extract only UI pattern skills
   */
  extractUIPatterns(): ExtractedSkill[] {
    return this.uiPatternExtractor.toSkills();
  }

  /**
   * Get color palette
   */
  getColorPalette(): ColorPalette {
    this.styleExtractor.parseCSS();
    return this.styleExtractor.extractColors();
  }

  /**
   * Get typography system
   */
  getTypography(): TypographySystem {
    this.styleExtractor.parseCSS();
    return this.styleExtractor.extractTypography();
  }

  /**
   * Get spacing system
   */
  getSpacing(): SpacingSystem {
    this.styleExtractor.parseCSS();
    return this.styleExtractor.extractSpacing();
  }

  /**
   * Quick skill summary
   */
  getSummary(): {
    totalStyles: number;
    totalAnimations: number;
    totalLayouts: number;
    totalUIPatterns: number;
    colorCount: number;
    fontCount: number;
    keyframeCount: number;
  } {
    this.styleExtractor.parseCSS();

    const colors = this.styleExtractor.extractColors();
    const typography = this.styleExtractor.extractTypography();
    const keyframes = this.animationExtractor.extractKeyframes();

    return {
      totalStyles: this.styleExtractor.toSkills().length,
      totalAnimations: this.animationExtractor.toSkills().length,
      totalLayouts: this.layoutExtractor.toSkills().length,
      totalUIPatterns: this.uiPatternExtractor.toSkills().length,
      colorCount:
        colors.primary.length +
        colors.secondary.length +
        colors.accent.length +
        colors.neutral.length,
      fontCount: typography.fontFamilies.length,
      keyframeCount: keyframes.size,
    };
  }

  // ============================================
  // P0-6 & P0-7: Parent Context Methods
  // ============================================

  /**
   * P0-6: Get layout context for a selector
   * Returns parent flex/grid container properties
   */
  getLayoutContext(selector: string, depth: number = 2): LayoutContext[] {
    this.styleExtractor.parseCSS();
    return this.styleExtractor.extractLayoutContext(selector, depth);
  }

  /**
   * P0-7: Get parent styles for a selector
   * Returns CSS properties from ancestor elements
   */
  getParentStyles(selector: string, depth: number = 2): ParentStyleContext[] {
    this.styleExtractor.parseCSS();
    return this.styleExtractor.extractParentStyles(selector, depth);
  }

  /**
   * Generate CSS for preserving parent context in preview
   */
  generateParentContextCSS(selector: string): string {
    this.styleExtractor.parseCSS();
    const contexts = this.styleExtractor.extractLayoutContext(selector, 2);
    const parentStyles = this.styleExtractor.extractParentStyles(selector, 2);
    return this.styleExtractor.generateParentContextCSS(contexts, parentStyles);
  }

  /**
   * Create a selector mapping with parent context
   * P0-4 helper: Maps selector to generated HTML with layout context
   */
  createSelectorMapping(
    selector: string,
    context: SelectorMapping['context'] = 'generic'
  ): SelectorMapping {
    this.styleExtractor.parseCSS();

    const layoutContext = this.styleExtractor.extractLayoutContext(selector, 2);
    const parentStyles = this.styleExtractor.extractParentStyles(selector, 2);

    // Generate basic HTML based on context type
    const generatedHtml = this.generateContextHTML(selector, context, layoutContext);

    return {
      selector,
      generatedHtml,
      context,
      layoutContext: layoutContext[0],
      parentStyles,
    };
  }

  /**
   * Generate HTML with parent context wrappers
   */
  private generateContextHTML(
    selector: string,
    context: SelectorMapping['context'],
    layoutContexts: LayoutContext[]
  ): string {
    // Base content based on context type
    let content = '';
    switch (context) {
      case 'button':
        content = '<button class="extracted-button">Button</button>';
        break;
      case 'card':
        content = '<div class="extracted-card"><h3>Card Title</h3><p>Card content</p></div>';
        break;
      case 'input':
        content = '<input type="text" class="extracted-input" placeholder="Input" />';
        break;
      case 'navigation':
        content = '<nav class="extracted-nav"><a href="#">Link 1</a><a href="#">Link 2</a></nav>';
        break;
      case 'layout':
        content = '<div class="extracted-layout"><div>Item 1</div><div>Item 2</div><div>Item 3</div></div>';
        break;
      default:
        content = `<div class="extracted-element">${selector}</div>`;
    }

    // Wrap with parent context if available
    if (layoutContexts.length > 0) {
      let wrapped = content;
      layoutContexts.reverse().forEach((ctx, i) => {
        wrapped = `<div class="skill-preview-wrapper-${i + 1}">${wrapped}</div>`;
      });
      return wrapped;
    }

    return content;
  }

  private generateStatistics(
    skills: ExtractedSkill[],
    extractionTime: number,
    errors: string[]
  ): ExtractionStatistics {
    const byType: Record<SkillType, number> = {
      style: 0,
      animation: 0,
      component: 0,
      layout: 0,
    };

    const byCategory: Partial<Record<SkillCategory, number>> = {};

    for (const skill of skills) {
      byType[skill.type]++;
      byCategory[skill.category] = (byCategory[skill.category] || 0) + 1;
    }

    return {
      totalSkills: skills.length,
      byType,
      byCategory,
      extractionTime,
      errors: errors.length > 0 ? errors : undefined,
    };
  }
}

/**
 * Factory function for creating a skill extractor
 */
export function createSkillExtractor(
  html: string,
  css: string,
  js: string = ''
): SkillExtractor {
  return new SkillExtractor(html, css, js);
}

/**
 * Extract all skills from content (convenience function)
 */
export function extractAllSkills(
  html: string,
  css: string,
  js: string = '',
  options: ExtractionOptions = {}
): ExtractionResult {
  const extractor = new SkillExtractor(html, css, js);
  return extractor.extractAll(options);
}

/**
 * Quick extraction summary (convenience function)
 */
export function getExtractionSummary(
  html: string,
  css: string,
  js: string = ''
): ReturnType<SkillExtractor['getSummary']> {
  const extractor = new SkillExtractor(html, css, js);
  return extractor.getSummary();
}
