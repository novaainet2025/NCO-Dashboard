/**
import { Badge, Combine, Import, Layout, List, Navigation, Type } from 'lucide-react';

 * NCO Web Downloader - Fallback HTML Templates
 *
 * Provides fallback HTML templates for various UI components
 * when extraction fails or returns incomplete data.
 *
 * @module templates
 */

import type { SkillType, SkillCategory } from '../types';

// Export all templates
export {
  buttonTemplates,
  buttonDefaultCSS,
  generateButtonHTML,
  type ButtonTemplateOptions,
  type ButtonTemplateVariant,
} from './button-template';

export {
  cardTemplates,
  cardDefaultCSS,
  generateCardHTML,
  type CardTemplateOptions,
  type CardTemplateVariant,
} from './card-template';

export {
  inputTemplates,
  inputDefaultCSS,
  generateInputHTML,
  type InputTemplateOptions,
  type InputTemplateVariant,
} from './input-template';

export {
  layoutTemplates,
  layoutDefaultCSS,
  generateLayoutHTML,
  type LayoutTemplateOptions,
  type LayoutTemplateVariant,
} from './layout-template';

// Import for internal use
import { buttonTemplates, buttonDefaultCSS } from './button-template';
import { cardTemplates, cardDefaultCSS } from './card-template';
import { inputTemplates, inputDefaultCSS } from './input-template';
import { layoutTemplates, layoutDefaultCSS } from './layout-template';

/**
 * Template selection result
 */
export interface TemplateSelection {
  /** Generated HTML template */
  html: string;
  /** Associated CSS styles */
  css: string;
  /** Template variant used */
  variant: string;
  /** Source template category */
  source: 'button' | 'card' | 'input' | 'layout' | 'generic';
}

/**
 * Generic fallback template
 */
const genericTemplate = {
  html: `<div class="generic-element">
  <span class="generic-content">Content</span>
</div>`,
  css: `
.generic-element {
  padding: 1rem;
  background-color: #f3f4f6;
  border-radius: 0.375rem;
  border: 1px solid #e5e7eb;
}

.generic-content {
  color: #374151;
}
`,
};

/**
 * Category to template mapping
 */
const categoryTemplateMap: Record<SkillCategory, () => TemplateSelection> = {
  // Button category
  button: () => ({
    html: buttonTemplates.primary,
    css: buttonDefaultCSS,
    variant: 'primary',
    source: 'button',
  }),

  // Card-like categories
  card: () => ({
    html: cardTemplates.basic,
    css: cardDefaultCSS,
    variant: 'basic',
    source: 'card',
  }),
  modal: () => ({
    html: cardTemplates.basic,
    css: cardDefaultCSS,
    variant: 'basic',
    source: 'card',
  }),
  alert: () => ({
    html: cardTemplates.notification,
    css: cardDefaultCSS,
    variant: 'notification',
    source: 'card',
  }),
  tooltip: () => ({
    html: cardTemplates.basic,
    css: cardDefaultCSS,
    variant: 'basic',
    source: 'card',
  }),

  // Input-like categories
  input: () => ({
    html: inputTemplates.text,
    css: inputDefaultCSS,
    variant: 'text',
    source: 'input',
  }),
  form: () => ({
    html: inputTemplates.text,
    css: inputDefaultCSS,
    variant: 'text',
    source: 'input',
  }),
  dropdown: () => ({
    html: inputTemplates.select,
    css: inputDefaultCSS,
    variant: 'select',
    source: 'input',
  }),

  // Layout categories
  flexbox: () => ({
    html: layoutTemplates.flexRow,
    css: layoutDefaultCSS,
    variant: 'flexRow',
    source: 'layout',
  }),
  grid: () => ({
    html: layoutTemplates.grid3Col,
    css: layoutDefaultCSS,
    variant: 'grid3Col',
    source: 'layout',
  }),
  container: () => ({
    html: layoutTemplates.container,
    css: layoutDefaultCSS,
    variant: 'container',
    source: 'layout',
  }),
  responsive: () => ({
    html: layoutTemplates.gridAutoFit,
    css: layoutDefaultCSS,
    variant: 'gridAutoFit',
    source: 'layout',
  }),
  section: () => ({
    html: layoutTemplates.section,
    css: layoutDefaultCSS,
    variant: 'section',
    source: 'layout',
  }),

  // Navigation categories
  navigation: () => ({
    html: `<nav class="nav">
  <a href="#" class="nav-link">Home</a>
  <a href="#" class="nav-link">About</a>
  <a href="#" class="nav-link">Contact</a>
</nav>`,
    css: `
.nav {
  display: flex;
  gap: 1rem;
  padding: 1rem;
  background-color: #f9fafb;
  border-radius: 0.375rem;
}

.nav-link {
  color: #374151;
  text-decoration: none;
  padding: 0.5rem 1rem;
  border-radius: 0.25rem;
  transition: background-color 0.15s;
}

.nav-link:hover {
  background-color: #e5e7eb;
}
`,
    variant: 'horizontal',
    source: 'generic',
  }),

  footer: () => ({
    html: `<footer class="footer">
  <div class="footer-content">
    <p class="footer-text">&copy; 2024 Company. All rights reserved.</p>
  </div>
</footer>`,
    css: `
.footer {
  padding: 2rem 1rem;
  background-color: #1f2937;
  color: white;
}

.footer-content {
  max-width: 1200px;
  margin: 0 auto;
  text-align: center;
}

.footer-text {
  margin: 0;
  color: #9ca3af;
}
`,
    variant: 'simple',
    source: 'generic',
  }),

  hero: () => ({
    html: layoutTemplates.hero,
    css: layoutDefaultCSS,
    variant: 'hero',
    source: 'layout',
  }),

  // List and gallery
  list: () => ({
    html: `<ul class="list">
  <li class="list-item">Item 1</li>
  <li class="list-item">Item 2</li>
  <li class="list-item">Item 3</li>
</ul>`,
    css: `
.list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.list-item {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #e5e7eb;
}

.list-item:last-child {
  border-bottom: none;
}
`,
    variant: 'basic',
    source: 'generic',
  }),

  gallery: () => ({
    html: layoutTemplates.cardGrid,
    css: layoutDefaultCSS,
    variant: 'cardGrid',
    source: 'layout',
  }),

  // Interactive components
  accordion: () => ({
    html: `<div class="accordion">
  <div class="accordion-item">
    <button class="accordion-header">Section 1</button>
    <div class="accordion-content">Content for section 1</div>
  </div>
  <div class="accordion-item">
    <button class="accordion-header">Section 2</button>
    <div class="accordion-content">Content for section 2</div>
  </div>
</div>`,
    css: `
.accordion {
  border: 1px solid #e5e7eb;
  border-radius: 0.375rem;
  overflow: hidden;
}

.accordion-item {
  border-bottom: 1px solid #e5e7eb;
}

.accordion-item:last-child {
  border-bottom: none;
}

.accordion-header {
  width: 100%;
  padding: 1rem;
  text-align: left;
  background-color: #f9fafb;
  border: none;
  cursor: pointer;
  font-weight: 500;
}

.accordion-content {
  padding: 1rem;
  background-color: white;
}
`,
    variant: 'basic',
    source: 'generic',
  }),

  tabs: () => ({
    html: `<div class="tabs">
  <div class="tabs-list">
    <button class="tab active">Tab 1</button>
    <button class="tab">Tab 2</button>
    <button class="tab">Tab 3</button>
  </div>
  <div class="tabs-panel">Tab 1 content</div>
</div>`,
    css: `
.tabs {
  border: 1px solid #e5e7eb;
  border-radius: 0.375rem;
  overflow: hidden;
}

.tabs-list {
  display: flex;
  background-color: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
}

.tab {
  padding: 0.75rem 1rem;
  border: none;
  background: none;
  cursor: pointer;
  font-weight: 500;
  color: #6b7280;
}

.tab.active {
  color: #3b82f6;
  border-bottom: 2px solid #3b82f6;
  margin-bottom: -1px;
}

.tabs-panel {
  padding: 1rem;
}
`,
    variant: 'basic',
    source: 'generic',
  }),

  // Badge and avatar
  badge: () => ({
    html: `<span class="badge">Badge</span>`,
    css: `
.badge {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 500;
  border-radius: 9999px;
  background-color: #dbeafe;
  color: #1d4ed8;
}
`,
    variant: 'default',
    source: 'generic',
  }),

  avatar: () => ({
    html: `<div class="avatar">
  <img src="https://via.placeholder.com/40x40" alt="Avatar" class="avatar-image" />
</div>`,
    css: `
.avatar {
  display: inline-block;
}

.avatar-image {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
}
`,
    variant: 'default',
    source: 'generic',
  }),

  // Progress and skeleton
  progress: () => ({
    html: `<div class="progress">
  <div class="progress-bar" style="width: 60%"></div>
</div>`,
    css: `
.progress {
  width: 100%;
  height: 0.5rem;
  background-color: #e5e7eb;
  border-radius: 9999px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background-color: #3b82f6;
  transition: width 0.3s ease;
}
`,
    variant: 'default',
    source: 'generic',
  }),

  skeleton: () => ({
    html: `<div class="skeleton">
  <div class="skeleton-line"></div>
  <div class="skeleton-line short"></div>
</div>`,
    css: `
.skeleton {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.skeleton-line {
  height: 1rem;
  background: linear-gradient(90deg, #e5e7eb 25%, #f3f4f6 50%, #e5e7eb 75%);
  background-size: 200% 100%;
  animation: skeleton-shimmer 1.5s infinite;
  border-radius: 0.25rem;
}

.skeleton-line.short {
  width: 60%;
}

@keyframes skeleton-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
`,
    variant: 'default',
    source: 'generic',
  }),

  // Style categories (return empty templates)
  'color-palette': () => ({
    html: genericTemplate.html,
    css: genericTemplate.css,
    variant: 'generic',
    source: 'generic',
  }),
  typography: () => ({
    html: genericTemplate.html,
    css: genericTemplate.css,
    variant: 'generic',
    source: 'generic',
  }),
  spacing: () => ({
    html: genericTemplate.html,
    css: genericTemplate.css,
    variant: 'generic',
    source: 'generic',
  }),
  shadow: () => ({
    html: genericTemplate.html,
    css: genericTemplate.css,
    variant: 'generic',
    source: 'generic',
  }),
  border: () => ({
    html: genericTemplate.html,
    css: genericTemplate.css,
    variant: 'generic',
    source: 'generic',
  }),
  gradient: () => ({
    html: genericTemplate.html,
    css: genericTemplate.css,
    variant: 'generic',
    source: 'generic',
  }),

  // Animation categories
  transition: () => ({
    html: buttonTemplates.primary,
    css: buttonDefaultCSS,
    variant: 'primary',
    source: 'button',
  }),
  keyframes: () => ({
    html: buttonTemplates.loading,
    css: buttonDefaultCSS,
    variant: 'loading',
    source: 'button',
  }),
  'hover-effect': () => ({
    html: cardTemplates.interactive,
    css: cardDefaultCSS,
    variant: 'interactive',
    source: 'card',
  }),
  'scroll-animation': () => ({
    html: layoutTemplates.section,
    css: layoutDefaultCSS,
    variant: 'section',
    source: 'layout',
  }),
  entrance: () => ({
    html: cardTemplates.basic,
    css: cardDefaultCSS,
    variant: 'basic',
    source: 'card',
  }),
  exit: () => ({
    html: cardTemplates.basic,
    css: cardDefaultCSS,
    variant: 'basic',
    source: 'card',
  }),
  attention: () => ({
    html: buttonTemplates.primary,
    css: buttonDefaultCSS,
    variant: 'primary',
    source: 'button',
  }),

  // Fallback
  other: () => ({
    html: genericTemplate.html,
    css: genericTemplate.css,
    variant: 'generic',
    source: 'generic',
  }),
};

/**
 * Type to default template mapping
 */
const typeTemplateMap: Record<SkillType, () => TemplateSelection> = {
  style: () => ({
    html: genericTemplate.html,
    css: genericTemplate.css,
    variant: 'generic',
    source: 'generic',
  }),
  animation: () => ({
    html: buttonTemplates.loading,
    css: buttonDefaultCSS,
    variant: 'loading',
    source: 'button',
  }),
  component: () => ({
    html: cardTemplates.basic,
    css: cardDefaultCSS,
    variant: 'basic',
    source: 'card',
  }),
  layout: () => ({
    html: layoutTemplates.flexRow,
    css: layoutDefaultCSS,
    variant: 'flexRow',
    source: 'layout',
  }),
};

/**
 * Select an appropriate fallback template based on skill type and category
 *
 * @param type - The skill type ('style' | 'animation' | 'component' | 'layout')
 * @param category - The skill category
 * @returns Template selection with HTML, CSS, variant name, and source
 *
 * @example
 * ```typescript
 * const template = selectTemplate('component', 'button');
 * // Returns: { html: '<button...>', css: '...', variant: 'primary', source: 'button' }
 *
 * const cardTemplate = selectTemplate('component', 'card');
 * // Returns: { html: '<div class="card"...>', css: '...', variant: 'basic', source: 'card' }
 * ```
 */
export function selectTemplate(
  type: SkillType,
  category: SkillCategory
): TemplateSelection {
  // First try category-specific template
  const categoryMapper = categoryTemplateMap[category];
  if (categoryMapper) {
    return categoryMapper();
  }

  // Fall back to type-based template
  const typeMapper = typeTemplateMap[type];
  if (typeMapper) {
    return typeMapper();
  }

  // Ultimate fallback
  return {
    html: genericTemplate.html,
    css: genericTemplate.css,
    variant: 'generic',
    source: 'generic',
  };
}

/**
 * Get all available templates for a category
 */
export function getTemplatesForCategory(
  category: SkillCategory
): Record<string, string> {
  switch (category) {
    case 'button':
      return buttonTemplates;
    case 'card':
    case 'modal':
    case 'alert':
    case 'tooltip':
      return cardTemplates;
    case 'input':
    case 'form':
    case 'dropdown':
      return inputTemplates;
    case 'flexbox':
    case 'grid':
    case 'container':
    case 'responsive':
    case 'section':
    case 'hero':
    case 'gallery':
      return layoutTemplates;
    default:
      return {};
  }
}

/**
 * Get default CSS for a category
 */
export function getDefaultCSSForCategory(category: SkillCategory): string {
  switch (category) {
    case 'button':
      return buttonDefaultCSS;
    case 'card':
    case 'modal':
    case 'alert':
    case 'tooltip':
      return cardDefaultCSS;
    case 'input':
    case 'form':
    case 'dropdown':
      return inputDefaultCSS;
    case 'flexbox':
    case 'grid':
    case 'container':
    case 'responsive':
    case 'section':
    case 'hero':
    case 'gallery':
      return layoutDefaultCSS;
    default:
      return genericTemplate.css;
  }
}

/**
 * Combine all default CSS for preview
 */
export function getAllDefaultCSS(): string {
  return [buttonDefaultCSS, cardDefaultCSS, inputDefaultCSS, layoutDefaultCSS, genericTemplate.css].join('\n\n');
}
