import { describe, it, expect } from 'vitest';
import { DesignTokenExtractor, extractDesignTokens } from '../design-token-extractor';
import type { AIComponentNode } from '../../types/ai-snapshot.schema';

describe('DesignTokenExtractor', () => {
  const createMockNode = (overrides: Partial<AIComponentNode> = {}): AIComponentNode => ({
    id: 'test-1',
    type: 'generic',
    parentId: null,
    childrenIds: [],
    styles: {
      computed: {},
      boxModel: {
        x: 0,
        y: 0,
        width: 100,
        height: 100,
        margin: { top: 8, right: 16, bottom: 8, left: 16 },
        padding: { top: 4, right: 8, bottom: 4, left: 8 },
      },
      layout: {
        display: 'block',
      },
    },
    props: {
      tagName: 'div',
      text: 'Test',
      attributes: {},
      classes: [],
    },
    states: {
      default: {},
    },
    animations: [],
    ...overrides,
  });

  describe('Color Extraction', () => {
    it('should extract background colors', () => {
      const nodes = [
        createMockNode({
          styles: {
            computed: {
              'background-color': '#3b82f6',
              'background': '#ffffff',
            },
            boxModel: { x: 0, y: 0, width: 100, height: 100, margin: { top: 0, right: 0, bottom: 0, left: 0 }, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
            layout: { display: 'block' },
          },
        }),
      ];

      const extractor = new DesignTokenExtractor(nodes);
      const result = extractor.extract();

      expect(result.colors).toBeDefined();
      expect(Object.keys(result.colors)).toContain('primary');
    });

    it('should extract text colors', () => {
      const nodes = [
        createMockNode({
          styles: {
            computed: {
              color: '#1e293b',
              'background-color': '#ffffff',
            },
            boxModel: { x: 0, y: 0, width: 100, height: 100, margin: { top: 0, right: 0, bottom: 0, left: 0 }, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
            layout: { display: 'block' },
          },
        }),
      ];

      const extractor = new DesignTokenExtractor(nodes);
      const result = extractor.extract();

      expect(result.colors).toBeDefined();
      expect(Object.keys(result.colors)).toContain('text');
    });

    it('should normalize RGB colors to HEX', () => {
      const nodes = [
        createMockNode({
          styles: {
            computed: {
              'background-color': 'rgb(59, 130, 246)',
            },
            boxModel: { x: 0, y: 0, width: 100, height: 100, margin: { top: 0, right: 0, bottom: 0, left: 0 }, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
            layout: { display: 'block' },
          },
        }),
      ];

      const extractor = new DesignTokenExtractor(nodes);
      const result = extractor.extract();

      expect(result.colors.primary?.value).toBe('#3b82f6');
    });
  });

  describe('Typography Extraction', () => {
    it('should categorize heading tags', () => {
      const nodes = [
        createMockNode({
          styles: {
            computed: {
              'font-family': 'Inter, sans-serif',
              'font-size': '32px',
              'font-weight': '700',
              'line-height': '1.2',
            },
            boxModel: { x: 0, y: 0, width: 100, height: 100, margin: { top: 0, right: 0, bottom: 0, left: 0 }, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
            layout: { display: 'block' },
          },
          props: {
            tagName: 'h1',
            text: 'Heading',
            attributes: {},
            classes: [],
          },
        }),
      ];

      const extractor = new DesignTokenExtractor(nodes);
      const result = extractor.extract();

      expect(result.typography).toBeDefined();
      expect(Object.keys(result.typography)).toContain('heading');
      expect(result.typography.heading?.fontSize).toBe('32px');
      expect(result.typography.heading?.fontWeight).toBe(700);
    });

    it('should categorize body text', () => {
      const nodes = [
        createMockNode({
          styles: {
            computed: {
              'font-family': 'Inter, sans-serif',
              'font-size': '16px',
              'font-weight': '400',
              'line-height': '1.5',
            },
            boxModel: { x: 0, y: 0, width: 100, height: 100, margin: { top: 0, right: 0, bottom: 0, left: 0 }, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
            layout: { display: 'block' },
          },
          props: {
            tagName: 'p',
            text: 'Body text',
            attributes: {},
            classes: [],
          },
        }),
      ];

      const extractor = new DesignTokenExtractor(nodes);
      const result = extractor.extract();

      expect(result.typography).toBeDefined();
      expect(Object.keys(result.typography)).toContain('body');
      expect(result.typography.body?.fontSize).toBe('16px');
      expect(result.typography.body?.fontWeight).toBe(400);
    });

    it('should categorize labels', () => {
      const nodes = [
        createMockNode({
          styles: {
            computed: {
              'font-family': 'Inter, sans-serif',
              'font-size': '12px',
              'font-weight': '500',
              'line-height': '1.4',
            },
            boxModel: { x: 0, y: 0, width: 100, height: 100, margin: { top: 0, right: 0, bottom: 0, left: 0 }, padding: { top: 0, right: 0, bottom: 0, left: 0 } },
            layout: { display: 'block' },
          },
          props: {
            tagName: 'label',
            text: 'Label',
            attributes: {},
            classes: [],
          },
        }),
      ];

      const extractor = new DesignTokenExtractor(nodes);
      const result = extractor.extract();

      expect(result.typography).toBeDefined();
      expect(Object.keys(result.typography)).toContain('label');
      expect(result.typography.label?.fontSize).toBe('12px');
    });
  });

  describe('Spacing Extraction', () => {
    it('should extract spacing scale from margins and padding', () => {
      const nodes = [
        createMockNode({
          styles: {
            computed: {},
            boxModel: {
              x: 0,
              y: 0,
              width: 100,
              height: 100,
              margin: { top: 8, right: 16, bottom: 8, left: 16 },
              padding: { top: 4, right: 8, bottom: 4, left: 8 },
            },
            layout: { display: 'block' },
          },
        }),
      ];

      const extractor = new DesignTokenExtractor(nodes);
      const result = extractor.extract();

      expect(result.spacing).toBeDefined();
      expect(Array.isArray(result.spacing)).toBe(true);
      expect(result.spacing).toContain(4);
      expect(result.spacing).toContain(8);
      expect(result.spacing).toContain(16);
    });

    it('should generate spacing scale based on base unit', () => {
      const nodes = [
        createMockNode({
          styles: {
            computed: {},
            boxModel: {
              x: 0,
              y: 0,
              width: 100,
              height: 100,
              margin: { top:4, right: 4, bottom: 4, left: 4 },
              padding: { top: 4, right: 4, bottom: 4, left: 4 },
            },
            layout: { display: 'block' },
          },
        }),
      ];

      const extractor = new DesignTokenExtractor(nodes);
      const result = extractor.extract();

      expect(result.spacing).toBeDefined();
      expect(result.spacing).toContain(4);
      expect(result.spacing).toContain(8);
      expect(result.spacing).toContain(16);
    });
  });

  describe('Factory Function', () => {
    it('should extract design tokens using factory function', () => {
      const nodes = [
        createMockNode({
          styles: {
            computed: {
              'background-color': '#3b82f6',
              color: '#ffffff',
              'font-size': '16px',
            },
            boxModel: { x: 0, y: 0, width: 100, height: 100, margin: { top: 8, right: 8, bottom: 8, left: 8 }, padding: { top: 4, right: 4, bottom: 4, left: 4 } },
            layout: { display: 'block' },
          },
        }),
      ];

      const result = extractDesignTokens(nodes);

      expect(result).toBeDefined();
      expect(result.colors).toBeDefined();
      expect(result.typography).toBeDefined();
      expect(result.spacing).toBeDefined();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty nodes array', () => {
      const extractor = new DesignTokenExtractor([]);
      const result = extractor.extract();

      expect(result).toBeDefined();
      expect(result.colors).toBeDefined();
      expect(result.typography).toBeDefined();
      expect(result.spacing).toBeDefined();
      expect(Array.isArray(result.spacing)).toBe(true);
    });
  });
});
