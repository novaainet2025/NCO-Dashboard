/**
import { File, Radio, Replace, Search } from 'lucide-react';

 * NCO Web Downloader - Input Fallback Templates
 *
 * Provides fallback HTML templates for input/form components
 * when extraction fails or returns incomplete data.
 */

export interface InputTemplateOptions {
  label?: string;
  placeholder?: string;
  name?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  hint?: string;
  value?: string;
}

/**
 * Input template variants
 */
export const inputTemplates = {
  /**
   * Basic text input
   */
  text: `<div class="input-group">
  <label class="input-label" for="input-text">Label</label>
  <input type="text" id="input-text" class="input" placeholder="Enter text..." />
</div>`,

  /**
   * Input with floating label
   */
  floating: `<div class="input-floating">
  <input type="text" id="input-floating" class="input-floating-field" placeholder=" " />
  <label class="input-floating-label" for="input-floating">Label</label>
</div>`,

  /**
   * Input with icon (left)
   */
  iconLeft: `<div class="input-group">
  <label class="input-label" for="input-icon">Search</label>
  <div class="input-with-icon">
    <svg class="input-icon left" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="11" cy="11" r="8"/>
      <line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
    <input type="text" id="input-icon" class="input padded-left" placeholder="Search..." />
  </div>
</div>`,

  /**
   * Input with icon (right)
   */
  iconRight: `<div class="input-group">
  <label class="input-label" for="input-icon-right">Email</label>
  <div class="input-with-icon">
    <input type="email" id="input-icon-right" class="input padded-right" placeholder="Enter email..." />
    <svg class="input-icon right" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
      <polyline points="22,6 12,13 2,6"/>
    </svg>
  </div>
</div>`,

  /**
   * Password input with toggle
   */
  password: `<div class="input-group">
  <label class="input-label" for="input-password">Password</label>
  <div class="input-with-icon">
    <input type="password" id="input-password" class="input padded-right" placeholder="Enter password..." />
    <button type="button" class="input-toggle-password" aria-label="Toggle password visibility">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
        <circle cx="12" cy="12" r="3"/>
      </svg>
    </button>
  </div>
</div>`,

  /**
   * Textarea
   */
  textarea: `<div class="input-group">
  <label class="input-label" for="input-textarea">Message</label>
  <textarea id="input-textarea" class="input textarea" placeholder="Enter your message..." rows="4"></textarea>
</div>`,

  /**
   * Select dropdown
   */
  select: `<div class="input-group">
  <label class="input-label" for="input-select">Select Option</label>
  <div class="select-wrapper">
    <select id="input-select" class="input select">
      <option value="">Choose an option...</option>
      <option value="1">Option 1</option>
      <option value="2">Option 2</option>
      <option value="3">Option 3</option>
    </select>
    <svg class="select-arrow" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <polyline points="6 9 12 15 18 9"/>
    </svg>
  </div>
</div>`,

  /**
   * Checkbox
   */
  checkbox: `<div class="checkbox-group">
  <input type="checkbox" id="input-checkbox" class="checkbox" />
  <label class="checkbox-label" for="input-checkbox">Accept terms and conditions</label>
</div>`,

  /**
   * Radio buttons
   */
  radio: `<fieldset class="radio-group">
  <legend class="radio-legend">Select an option</legend>
  <div class="radio-option">
    <input type="radio" id="radio-1" name="radio-group" class="radio" value="1" />
    <label class="radio-label" for="radio-1">Option 1</label>
  </div>
  <div class="radio-option">
    <input type="radio" id="radio-2" name="radio-group" class="radio" value="2" />
    <label class="radio-label" for="radio-2">Option 2</label>
  </div>
  <div class="radio-option">
    <input type="radio" id="radio-3" name="radio-group" class="radio" value="3" />
    <label class="radio-label" for="radio-3">Option 3</label>
  </div>
</fieldset>`,

  /**
   * Toggle/Switch
   */
  toggle: `<div class="toggle-group">
  <input type="checkbox" id="input-toggle" class="toggle" />
  <label class="toggle-label" for="input-toggle">Enable notifications</label>
</div>`,

  /**
   * Input with error state
   */
  error: `<div class="input-group error">
  <label class="input-label" for="input-error">Email</label>
  <input type="email" id="input-error" class="input input-error" placeholder="Enter email..." value="invalid-email" />
  <span class="input-error-message">Please enter a valid email address</span>
</div>`,

  /**
   * Input with hint
   */
  hint: `<div class="input-group">
  <label class="input-label" for="input-hint">Username</label>
  <input type="text" id="input-hint" class="input" placeholder="Enter username..." />
  <span class="input-hint">Must be 3-20 characters long</span>
</div>`,

  /**
   * Input with addon (prefix)
   */
  addonPrefix: `<div class="input-group">
  <label class="input-label" for="input-addon">Website</label>
  <div class="input-addon-wrapper">
    <span class="input-addon prefix">https://</span>
    <input type="text" id="input-addon" class="input with-addon" placeholder="example.com" />
  </div>
</div>`,

  /**
   * Input with addon (suffix)
   */
  addonSuffix: `<div class="input-group">
  <label class="input-label" for="input-addon-suffix">Price</label>
  <div class="input-addon-wrapper">
    <input type="number" id="input-addon-suffix" class="input with-addon" placeholder="0.00" />
    <span class="input-addon suffix">USD</span>
  </div>
</div>`,

  /**
   * File input
   */
  file: `<div class="input-group">
  <label class="input-label">Upload File</label>
  <div class="file-input-wrapper">
    <input type="file" id="input-file" class="file-input" />
    <label for="input-file" class="file-input-label">
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
        <polyline points="17 8 12 3 7 8"/>
        <line x1="12" y1="3" x2="12" y2="15"/>
      </svg>
      <span>Choose file or drag here</span>
    </label>
  </div>
</div>`,

  /**
   * Search input with button
   */
  searchWithButton: `<div class="search-group">
  <input type="search" class="search-input" placeholder="Search..." />
  <button type="submit" class="search-button">
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="11" cy="11" r="8"/>
      <line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  </button>
</div>`,
} as const;

/**
 * Default CSS for input templates
 */
export const inputDefaultCSS = `
/* Input Base Styles */
.input-group {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.input-label {
  font-size: 0.875rem;
  font-weight: 500;
  color: #374151;
}

.input {
  padding: 0.5rem 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  font-size: 0.875rem;
  line-height: 1.25rem;
  transition: border-color 0.15s, box-shadow 0.15s;
  background-color: white;
}

.input:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.input::placeholder {
  color: #9ca3af;
}

/* Floating Label */
.input-floating {
  position: relative;
}

.input-floating-field {
  padding: 1rem 0.75rem 0.25rem;
  border: 1px solid #d1d5db;
  border-radius: 0.375rem;
  width: 100%;
  font-size: 0.875rem;
}

.input-floating-label {
  position: absolute;
  left: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  color: #9ca3af;
  transition: all 0.15s;
  pointer-events: none;
}

.input-floating-field:focus + .input-floating-label,
.input-floating-field:not(:placeholder-shown) + .input-floating-label {
  top: 0.5rem;
  transform: translateY(0);
  font-size: 0.75rem;
  color: #3b82f6;
}

/* Input with Icon */
.input-with-icon {
  position: relative;
}

.input-icon {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  color: #9ca3af;
}

.input-icon.left {
  left: 0.75rem;
}

.input-icon.right {
  right: 0.75rem;
}

.input.padded-left {
  padding-left: 2.5rem;
}

.input.padded-right {
  padding-right: 2.5rem;
}

.input-toggle-password {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  color: #6b7280;
  padding: 0;
}

/* Textarea */
.textarea {
  resize: vertical;
  min-height: 100px;
}

/* Select */
.select-wrapper {
  position: relative;
}

.select {
  appearance: none;
  padding-right: 2.5rem;
  cursor: pointer;
}

.select-arrow {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
  color: #6b7280;
}

/* Checkbox */
.checkbox-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.checkbox {
  width: 1rem;
  height: 1rem;
  accent-color: #3b82f6;
  cursor: pointer;
}

.checkbox-label {
  cursor: pointer;
}

/* Radio */
.radio-group {
  border: none;
  padding: 0;
  margin: 0;
}

.radio-legend {
  font-size: 0.875rem;
  font-weight: 500;
  margin-bottom: 0.5rem;
}

.radio-option {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.25rem;
}

.radio {
  width: 1rem;
  height: 1rem;
  accent-color: #3b82f6;
  cursor: pointer;
}

.radio-label {
  cursor: pointer;
}

/* Toggle */
.toggle-group {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.toggle {
  appearance: none;
  width: 2.75rem;
  height: 1.5rem;
  background-color: #d1d5db;
  border-radius: 9999px;
  position: relative;
  cursor: pointer;
  transition: background-color 0.2s;
}

.toggle::before {
  content: '';
  position: absolute;
  width: 1.25rem;
  height: 1.25rem;
  background-color: white;
  border-radius: 50%;
  top: 0.125rem;
  left: 0.125rem;
  transition: transform 0.2s;
}

.toggle:checked {
  background-color: #3b82f6;
}

.toggle:checked::before {
  transform: translateX(1.25rem);
}

/* Error State */
.input-group.error .input-label {
  color: #dc2626;
}

.input-error {
  border-color: #dc2626;
}

.input-error:focus {
  border-color: #dc2626;
  box-shadow: 0 0 0 3px rgba(220, 38, 38, 0.1);
}

.input-error-message {
  font-size: 0.75rem;
  color: #dc2626;
}

/* Hint */
.input-hint {
  font-size: 0.75rem;
  color: #6b7280;
}

/* Addon */
.input-addon-wrapper {
  display: flex;
}

.input-addon {
  padding: 0.5rem 0.75rem;
  background-color: #f3f4f6;
  border: 1px solid #d1d5db;
  color: #6b7280;
  font-size: 0.875rem;
}

.input-addon.prefix {
  border-right: none;
  border-radius: 0.375rem 0 0 0.375rem;
}

.input-addon.suffix {
  border-left: none;
  border-radius: 0 0.375rem 0.375rem 0;
}

.input.with-addon {
  border-radius: 0;
}

.input-addon.prefix + .input.with-addon {
  border-radius: 0 0.375rem 0.375rem 0;
}

/* File Input */
.file-input-wrapper {
  position: relative;
}

.file-input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

.file-input-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 2rem;
  border: 2px dashed #d1d5db;
  border-radius: 0.5rem;
  text-align: center;
  color: #6b7280;
  cursor: pointer;
  transition: border-color 0.15s, background-color 0.15s;
}

.file-input-label:hover {
  border-color: #3b82f6;
  background-color: #f0f9ff;
}

/* Search with Button */
.search-group {
  display: flex;
}

.search-input {
  flex: 1;
  padding: 0.5rem 0.75rem;
  border: 1px solid #d1d5db;
  border-right: none;
  border-radius: 0.375rem 0 0 0.375rem;
  font-size: 0.875rem;
}

.search-button {
  padding: 0.5rem 1rem;
  background-color: #3b82f6;
  color: white;
  border: none;
  border-radius: 0 0.375rem 0.375rem 0;
  cursor: pointer;
}

.search-button:hover {
  background-color: #2563eb;
}
`;

/**
 * Generate an input template with custom options
 */
export function generateInputHTML(
  variant: keyof typeof inputTemplates,
  options: InputTemplateOptions = {}
): string {
  const { label, placeholder, name, id, required, disabled, error, hint, value } = options;
  let html: string = inputTemplates[variant];

  // Replace label
  if (label) {
    html = html.replace(/>Label</g, `>${label}<`);
    html = html.replace(/>Search</g, `>${label}<`);
    html = html.replace(/>Email</g, `>${label}<`);
    html = html.replace(/>Password</g, `>${label}<`);
    html = html.replace(/>Message</g, `>${label}<`);
    html = html.replace(/>Select Option</g, `>${label}<`);
    html = html.replace(/>Username</g, `>${label}<`);
    html = html.replace(/>Website</g, `>${label}<`);
    html = html.replace(/>Price</g, `>${label}<`);
    html = html.replace(/>Upload File</g, `>${label}<`);
  }

  // Replace placeholder
  if (placeholder) {
    html = html.replace(/placeholder="[^"]*"/g, `placeholder="${placeholder}"`);
  }

  // Replace name
  if (name) {
    html = html.replace(/name="[^"]*"/g, `name="${name}"`);
  }

  // Replace id
  if (id) {
    html = html.replace(/id="input-[^"]*"/g, `id="${id}"`);
    html = html.replace(/for="input-[^"]*"/g, `for="${id}"`);
  }

  // Add required attribute
  if (required) {
    html = html.replace(/<input/g, '<input required');
    html = html.replace(/<textarea/g, '<textarea required');
    html = html.replace(/<select/g, '<select required');
  }

  // Add disabled attribute
  if (disabled) {
    html = html.replace(/<input/g, '<input disabled');
    html = html.replace(/<textarea/g, '<textarea disabled');
    html = html.replace(/<select/g, '<select disabled');
  }

  // Replace error message
  if (error) {
    html = html.replace(
      /Please enter a valid email address/g,
      error
    );
  }

  // Replace hint
  if (hint) {
    html = html.replace(
      /Must be 3-20 characters long/g,
      hint
    );
  }

  // Add value
  if (value) {
    html = html.replace(/value="[^"]*"/g, `value="${value}"`);
  }

  return html;
}

export type InputTemplateVariant = keyof typeof inputTemplates;
