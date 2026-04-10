/**
import { Replace } from 'lucide-react';

 * NCO Web Downloader - Button Fallback Templates
 *
 * Provides fallback HTML templates for button components
 * when extraction fails or returns incomplete data.
 */

export interface ButtonTemplateOptions {
  text?: string;
  iconSvg?: string;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  ariaLabel?: string;
}

/**
 * Button template variants
 */
export const buttonTemplates = {
  /**
   * Primary action button
   */
  primary: '<button class="btn-primary">Button</button>',

  /**
   * Secondary action button
   */
  secondary: '<button class="btn-secondary">Button</button>',

  /**
   * Outline/ghost button
   */
  outline: '<button class="btn-outline">Button</button>',

  /**
   * Icon-only button
   */
  icon: `<button class="btn-icon" aria-label="Action">
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <line x1="12" y1="8" x2="12" y2="16"/>
    <line x1="8" y1="12" x2="16" y2="12"/>
  </svg>
</button>`,

  /**
   * Button with left icon
   */
  iconLeft: `<button class="btn-icon-left">
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="15 18 9 12 15 6"/>
  </svg>
  <span>Button</span>
</button>`,

  /**
   * Button with right icon
   */
  iconRight: `<button class="btn-icon-right">
  <span>Button</span>
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="9 18 15 12 9 6"/>
  </svg>
</button>`,

  /**
   * Destructive/danger button
   */
  destructive: '<button class="btn-destructive">Delete</button>',

  /**
   * Link-styled button
   */
  link: '<button class="btn-link">Learn more</button>',

  /**
   * Loading state button
   */
  loading: `<button class="btn-loading" disabled>
  <svg class="animate-spin" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
    <circle cx="12" cy="12" r="10" stroke-opacity="0.25"/>
    <path d="M12 2a10 10 0 0 1 10 10" stroke-opacity="0.75"/>
  </svg>
  <span>Loading...</span>
</button>`,

  /**
   * Small button
   */
  small: '<button class="btn-sm">Small</button>',

  /**
   * Large button
   */
  large: '<button class="btn-lg">Large Button</button>',

  /**
   * Full-width button
   */
  fullWidth: '<button class="btn-full-width">Full Width</button>',

  /**
   * Button group
   */
  group: `<div class="btn-group" role="group">
  <button class="btn-group-item">Left</button>
  <button class="btn-group-item">Center</button>
  <button class="btn-group-item">Right</button>
</div>`,
} as const;

/**
 * Default CSS for button templates
 */
export const buttonDefaultCSS = `
/* Button Base Styles */
.btn-primary,
.btn-secondary,
.btn-outline,
.btn-destructive,
.btn-link,
.btn-sm,
.btn-lg,
.btn-full-width {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 1.25rem;
  border-radius: 0.375rem;
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 0.15s ease-in-out;
}

.btn-primary {
  background-color: #3b82f6;
  color: white;
}

.btn-primary:hover {
  background-color: #2563eb;
}

.btn-secondary {
  background-color: #6b7280;
  color: white;
}

.btn-secondary:hover {
  background-color: #4b5563;
}

.btn-outline {
  background-color: transparent;
  border-color: #d1d5db;
  color: #374151;
}

.btn-outline:hover {
  background-color: #f3f4f6;
}

.btn-destructive {
  background-color: #ef4444;
  color: white;
}

.btn-destructive:hover {
  background-color: #dc2626;
}

.btn-link {
  background: none;
  border: none;
  color: #3b82f6;
  padding: 0;
  text-decoration: underline;
}

.btn-link:hover {
  color: #2563eb;
}

.btn-icon,
.btn-icon-left,
.btn-icon-right {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.5rem;
  border-radius: 0.375rem;
  border: 1px solid #d1d5db;
  background-color: transparent;
  cursor: pointer;
  transition: all 0.15s ease-in-out;
}

.btn-icon:hover,
.btn-icon-left:hover,
.btn-icon-right:hover {
  background-color: #f3f4f6;
}

.btn-icon-left,
.btn-icon-right {
  padding: 0.5rem 1rem;
}

.btn-loading {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background-color: #e5e7eb;
  border: none;
  border-radius: 0.375rem;
  cursor: not-allowed;
}

.btn-sm {
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
}

.btn-lg {
  padding: 0.75rem 1.5rem;
  font-size: 1rem;
}

.btn-full-width {
  width: 100%;
}

.btn-group {
  display: inline-flex;
}

.btn-group-item {
  padding: 0.5rem 1rem;
  border: 1px solid #d1d5db;
  background-color: white;
  cursor: pointer;
}

.btn-group-item:first-child {
  border-radius: 0.375rem 0 0 0.375rem;
}

.btn-group-item:last-child {
  border-radius: 0 0.375rem 0.375rem 0;
}

.btn-group-item:not(:first-child) {
  border-left: none;
}

.btn-group-item:hover {
  background-color: #f3f4f6;
}

.animate-spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
`;

/**
 * Generate a button template with custom options
 */
export function generateButtonHTML(
  variant: keyof typeof buttonTemplates,
  options: ButtonTemplateOptions = {}
): string {
  const { text, iconSvg, disabled, type = 'button', ariaLabel } = options;
  let html: string = buttonTemplates[variant];

  // Replace default text
  if (text) {
    html = html.replace(/>Button</g, `>${text}<`);
    html = html.replace(/>Delete</g, `>${text}<`);
    html = html.replace(/>Learn more</g, `>${text}<`);
    html = html.replace(/>Loading...</g, `>${text}<`);
    html = html.replace(/>Small</g, `>${text}<`);
    html = html.replace(/>Large Button</g, `>${text}<`);
    html = html.replace(/>Full Width</g, `>${text}<`);
  }

  // Replace icon SVG
  if (iconSvg) {
    html = html.replace(/<svg[^>]*>[\s\S]*?<\/svg>/g, iconSvg);
  }

  // Add disabled attribute
  if (disabled) {
    html = html.replace(/<button/g, '<button disabled');
  }

  // Add type attribute
  html = html.replace(/<button/g, `<button type="${type}"`);

  // Add aria-label
  if (ariaLabel) {
    html = html.replace(/aria-label="[^"]*"/g, `aria-label="${ariaLabel}"`);
    if (!html.includes('aria-label')) {
      html = html.replace(/<button/g, `<button aria-label="${ariaLabel}"`);
    }
  }

  return html;
}

export type ButtonTemplateVariant = keyof typeof buttonTemplates;
