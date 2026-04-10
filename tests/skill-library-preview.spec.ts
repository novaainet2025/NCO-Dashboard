
import { test, expect } from '@playwright/test';

// Mock data and functions based on the implementation in SkillLibrary.tsx
// In a real test environment, we might import these from the actual source files.

interface ExtractedSkill {
  id: string;
  name: string;
  type: string;
  category: string;
  tags: string[];
  css?: string;
  html?: string;
  js?: string;
  sourceSelector?: string;
  dependencies?: string[];
  variants?: any[];
  usageCount?: number;
  description?: string;
  metadata?: any;
  confidence?: number;
  createdAt?: number;
}

const isValidPreviewSelector = (selector?: string): boolean => {
  if (!selector) return false;
  const trimmed = selector.trim();
  if (!trimmed) return false;
  if (/^#([0-9a-fA-F]{3,8})$/.test(trimmed)) {
    return false;
  }
  if (/[>:,\[\]\s]/.test(trimmed)) {
    return false;
  }
  return /^(#|\.)?[a-zA-Z][\w-]*$/.test(trimmed) || /^[a-zA-Z]+$/.test(trimmed);
};

test.describe('Skill Library Preview Logic', () => {

  test.describe('isValidPreviewSelector', () => {
    test('should return true for valid selectors', () => {
      expect(isValidPreviewSelector('.valid-class')).toBe(true);
      expect(isValidPreviewSelector('#valid-id')).toBe(true);
      expect(isValidPreviewSelector('tag-name')).toBe(true);
    });

    test('should return false for invalid color values', () => {
      expect(isValidPreviewSelector('#fff')).toBe(false);
      expect(isValidPreviewSelector('#ffffff')).toBe(false);
      expect(isValidPreviewSelector('#ffffff80')).toBe(false);
    });

    test('should return false for complex selectors', () => {
      expect(isValidPreviewSelector('[data-test="value"]')).toBe(false);
      expect(isValidPreviewSelector('.parent > .child')).toBe(false);
      expect(isValidPreviewSelector('div:hover')).toBe(false);
      expect(isValidPreviewSelector('.a, .b')).toBe(false);
      expect(isValidPreviewSelector('.a .b')).toBe(false);
    });

    test('should return false for empty or null selectors', () => {
      expect(isValidPreviewSelector('')).toBe(false);
      expect(isValidPreviewSelector('  ')).toBe(false);
      expect(isValidPreviewSelector(undefined)).toBe(false);
    });
  });

  // We can't directly test the React component's state,
  // but we can simulate the logic that determines the renderMode.
  test.describe('Preview Mode Determination Logic', () => {

    test('should be "isolated" for skill with original HTML', () => {
      const skill: ExtractedSkill = { id: '1', name: 'Test', type: 'component', category: 'card', tags: [], html: '<div>Original HTML</div>' };
      const hasOriginalHtml = skill.html && skill.html.trim() !== '';
      const isSelectorValid = isValidPreviewSelector(skill.sourceSelector);
      const renderMode = (hasOriginalHtml || isSelectorValid) ? 'isolated' : 'scoped';
      expect(renderMode).toBe('isolated');
    });

    test('should be "isolated" for CSS-only skill with a valid sourceSelector', () => {
      const skill: ExtractedSkill = { id: '1', name: 'Test', type: 'style', category: 'button', tags: [], css: '.a {}', sourceSelector: '.a-button' };
      const hasOriginalHtml = skill.html && skill.html.trim() !== '';
      const isSelectorValid = isValidPreviewSelector(skill.sourceSelector);
      const renderMode = (hasOriginalHtml || isSelectorValid) ? 'isolated' : 'scoped';
      expect(renderMode).toBe('isolated');
    });

    test('should be "scoped" for CSS-only skill with an invalid (complex) sourceSelector', () => {
      const skill: ExtractedSkill = { id: '1', name: 'Test', type: 'style', category: 'button', tags: [], css: '.a > .b {}', sourceSelector: '.a > .b' };
      const hasOriginalHtml = skill.html && skill.html.trim() !== '';
      const isSelectorValid = isValidPreviewSelector(skill.sourceSelector);
      const renderMode = (hasOriginalHtml || isSelectorValid) ? 'isolated' : 'scoped';
      expect(renderMode).toBe('scoped');
    });

    test('should be "scoped" for CSS-only skill with no sourceSelector', () => {
      const skill: ExtractedSkill = { id: '1', name: 'Test', type: 'style', category: 'color', tags: [], css: ':root { --color: red; }' };
      const hasOriginalHtml = skill.html && skill.html.trim() !== '';
      const isSelectorValid = isValidPreviewSelector(skill.sourceSelector);
      const renderMode = (hasOriginalHtml || isSelectorValid) ? 'isolated' : 'scoped';
      expect(renderMode).toBe('scoped');
    });
  });

  // This is a conceptual test as we cannot import the function directly here
  test.describe('ensurePreviewHtml Logic', () => {
    // Mocking the dependent functions for this test
    const buildPreviewHtml = (kind: string) => `<div class="synthetic-${kind}"></div>`;

    const ensurePreviewHtml = (skill: ExtractedSkill): Partial<ExtractedSkill> => {
      if (skill.html?.trim()) return skill;
      if (!skill.css) return skill;
      if (isValidPreviewSelector(skill.sourceSelector)) return skill;
      const kind = 'generic'; // Simplified for test
      const html = buildPreviewHtml(kind);
      return { ...skill, html, previewHtmlSynthetic: true };
    };

    test('should NOT generate synthetic HTML if original HTML exists', () => {
      const skill: ExtractedSkill = { id: '1', name: 'Test', type: 'component', category: 'card', tags: [], html: '<div>Original</div>', css: '.a {}' };
      const result = ensurePreviewHtml(skill);
      expect(result.html).toBe('<div>Original</div>');
      expect((result as any).previewHtmlSynthetic).toBeUndefined();
    });

    test('should NOT generate synthetic HTML if a valid sourceSelector exists', () => {
      const skill: ExtractedSkill = { id: '1', name: 'Test', type: 'style', category: 'button', tags: [], css: '.a {}', sourceSelector: '.my-button' };
      const result = ensurePreviewHtml(skill);
      expect(result.html).toBeUndefined();
      expect((result as any).previewHtmlSynthetic).toBeUndefined();
    });

    test('should generate synthetic HTML for CSS-only skill with no sourceSelector', () => {
      const skill: ExtractedSkill = { id: '1', name: 'Test', type: 'style', category: 'color', tags: [], css: '.a {}' };
      const result = ensurePreviewHtml(skill);
      expect(result.html).toBe('<div class="synthetic-generic"></div>');
      expect((result as any).previewHtmlSynthetic).toBe(true);
    });

    test('should generate synthetic HTML for CSS-only skill with an invalid sourceSelector', () => {
      const skill: ExtractedSkill = { id: '1', name: 'Test', type: 'style', category: 'button', tags: [], css: '.a > .b {}', sourceSelector: '.a > .b' };
      const result = ensurePreviewHtml(skill);
      expect(result.html).toBe('<div class="synthetic-generic"></div>');
      expect((result as any).previewHtmlSynthetic).toBe(true);
    });
  });

});
