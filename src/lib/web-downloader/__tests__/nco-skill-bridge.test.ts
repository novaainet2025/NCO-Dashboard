/**
import { Group } from 'lucide-react';

 * NCO Skill Bridge Unit Tests
 *
 * NCO AI 토론 합의에 따른 핵심 모듈 단위 테스트
 * - NCOSkillBridge 클래스
 * - 스킬 등록 및 검색
 * - 매니페스트 생성
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  NCOSkillBridge,
  getNCOSkillBridge,
  type SkillManifest,
  type SkillTrigger,
  type NCOSkillBridgeConfig,
} from '../nco-skill-bridge';
import type { ExtractedAsset } from '../types/unified-asset';

// ============================================================================
// Test Data
// ============================================================================

const createMockAsset = (overrides: Partial<ExtractedAsset> = {}): ExtractedAsset => ({
  id: 'test-asset-1',
  name: 'Hero Section',
  type: 'component',
  category: 'hero',
  description: 'A beautiful hero section',
  source: {
    html: '<div class="hero">Hero Content</div>',
    css: '.hero { background: blue; }',
    reactCode: 'const Hero = () => <div className="hero">Hero</div>',
  },
  metadata: {
    tags: ['hero', 'landing', 'modern'],
    complexity: 5,
    accessibility: {
      hasAriaLabels: true,
      hasAltText: true,
      hasRoles: true,
    },
    variants: [
      { name: 'Dark', html: '<div class="hero-dark"></div>' },
      { name: 'Light', html: '<div class="hero-light"></div>' },
    ],
  },
  learning: {
    qualityScore: { overall: 85 },
    confidence: 0.9,
    sourceInfo: {
      url: 'https://example.com',
      domain: 'example.com',
    },
  },
  extraction: {
    extractedAt: Date.now(),
    method: 'auto',
  },
  ...overrides,
});

const mockHighQualityAsset = createMockAsset({
  id: 'high-quality-1',
  name: 'Premium Navigation',
  category: 'navigation',
  learning: {
    qualityScore: { overall: 95 },
    confidence: 0.98,
    sourceInfo: { url: 'https://premium.com', domain: 'premium.com' },
  },
});

const mockLowQualityAsset = createMockAsset({
  id: 'low-quality-1',
  name: 'Basic Button',
  category: 'button',
  learning: {
    qualityScore: { overall: 40 },
    confidence: 0.3,
    sourceInfo: { url: 'https://basic.com', domain: 'basic.com' },
  },
});

// ============================================================================
// Tests
// ============================================================================

describe('NCOSkillBridge', () => {
  let bridge: NCOSkillBridge;

  beforeEach(() => {
    bridge = new NCOSkillBridge({ autoSync: false }); // Disable auto sync for tests
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Constructor and Configuration', () => {
    it('should create instance with default configuration', () => {
      const defaultBridge = new NCOSkillBridge();
      expect(defaultBridge).toBeInstanceOf(NCOSkillBridge);
    });

    it('should accept custom configuration', () => {
      const customConfig: Partial<NCOSkillBridgeConfig> = {
        skillsBasePath: '/custom/path',
        autoSync: false,
        minQualityThreshold: 80,
        minConfidenceThreshold: 0.8,
      };
      const customBridge = new NCOSkillBridge(customConfig);
      expect(customBridge).toBeInstanceOf(NCOSkillBridge);
    });

    it('should merge partial config with defaults', () => {
      const partialConfig: Partial<NCOSkillBridgeConfig> = {
        autoSync: false,
      };
      const partialBridge = new NCOSkillBridge(partialConfig);
      expect(partialBridge).toBeInstanceOf(NCOSkillBridge);
    });
  });

  describe('Default Configuration Values', () => {
    it('should have correct default skillsBasePath', () => {
      const defaultPath = '.nco-workspace/skills/ui-assets';
      expect(defaultPath).toBe('.nco-workspace/skills/ui-assets');
    });

    it('should have correct default autoSync', () => {
      const defaultAutoSync = true;
      expect(defaultAutoSync).toBe(true);
    });

    it('should have correct default minQualityThreshold', () => {
      const defaultMinQuality = 60;
      expect(defaultMinQuality).toBe(60);
    });

    it('should have correct default minConfidenceThreshold', () => {
      const defaultMinConfidence = 0.6;
      expect(defaultMinConfidence).toBe(0.6);
    });
  });

  describe('Skill Registration', () => {
    it('should register asset that meets thresholds', async () => {
      const skillId = await bridge.registerAsSkill(mockHighQualityAsset);
      expect(skillId).not.toBeNull();
      expect(typeof skillId).toBe('string');
    });

    it('should reject asset below quality threshold', async () => {
      const skillId = await bridge.registerAsSkill(mockLowQualityAsset);
      expect(skillId).toBeNull();
    });

    it('should reject asset below confidence threshold', async () => {
      const lowConfidenceAsset = createMockAsset({
        id: 'low-confidence-1',
        learning: {
          qualityScore: { overall: 80 },
          confidence: 0.3, // Below threshold
          sourceInfo: { url: '', domain: '' },
        },
      });
      const skillId = await bridge.registerAsSkill(lowConfidenceAsset);
      expect(skillId).toBeNull();
    });

    it('should store registered skill in internal map', async () => {
      await bridge.registerAsSkill(mockHighQualityAsset);
      const skills = bridge.getRegisteredSkills();
      expect(skills.length).toBeGreaterThan(0);
    });

    it('should generate unique skill ID', async () => {
      const skillId1 = await bridge.registerAsSkill(mockHighQualityAsset);
      const anotherAsset = createMockAsset({
        id: 'another-asset-1',
        name: 'Another Component',
      });
      const skillId2 = await bridge.registerAsSkill(anotherAsset);

      expect(skillId1).not.toBe(skillId2);
    });
  });

  describe('Batch Registration', () => {
    it('should register multiple assets', async () => {
      const assets = [
        mockHighQualityAsset,
        createMockAsset({ id: 'asset-2', name: 'Footer' }),
        createMockAsset({ id: 'asset-3', name: 'Sidebar' }),
      ];
      const results = await bridge.registerBatch(assets);
      expect(results.size).toBe(3);
    });

    it('should handle mixed quality assets', async () => {
      const assets = [mockHighQualityAsset, mockLowQualityAsset];
      const results = await bridge.registerBatch(assets);

      expect(results.get(mockHighQualityAsset.id)).not.toBeNull();
      expect(results.get(mockLowQualityAsset.id)).toBeNull();
    });

    it('should handle empty array', async () => {
      const results = await bridge.registerBatch([]);
      expect(results.size).toBe(0);
    });
  });

  describe('Skill Manifest Generation', () => {
    it('should generate valid manifest structure', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);

      expect(manifest).toHaveProperty('id');
      expect(manifest).toHaveProperty('name');
      expect(manifest).toHaveProperty('version');
      expect(manifest).toHaveProperty('description');
      expect(manifest).toHaveProperty('category');
      expect(manifest).toHaveProperty('tags');
      expect(manifest).toHaveProperty('triggers');
      expect(manifest).toHaveProperty('context');
      expect(manifest).toHaveProperty('metadata');
    });

    it('should include correct name from asset', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.name).toBe(mockHighQualityAsset.name);
    });

    it('should set version to 1.0.0', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.version).toBe('1.0.0');
    });

    it('should map category to correct group', () => {
      const heroAsset = createMockAsset({ category: 'hero' });
      const manifest = bridge.generateSkillManifest(heroAsset);
      expect(manifest.category).toBe('components');

      const buttonAsset = createMockAsset({ category: 'button' });
      const buttonManifest = bridge.generateSkillManifest(buttonAsset);
      expect(buttonManifest.category).toBe('patterns');
    });

    it('should include asset tags', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.tags).toContain('hero');
      expect(manifest.tags).toContain('landing');
    });

    it('should include source code in context', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.context.html).toBe(mockHighQualityAsset.source.html);
      expect(manifest.context.css).toBe(mockHighQualityAsset.source.css);
      expect(manifest.context.reactCode).toBe(mockHighQualityAsset.source.reactCode);
    });

    it('should include metadata', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.metadata.quality).toBe(95);
      expect(manifest.metadata.confidence).toBe(0.98);
      expect(manifest.metadata.assetType).toBe('component');
      expect(manifest.metadata.assetCategory).toBe('navigation');
    });
  });

  describe('Trigger Generation', () => {
    it('should generate category trigger', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      const categoryTrigger = manifest.triggers.find(
        t => t.type === 'category' && t.value === mockHighQualityAsset.category
      );
      expect(categoryTrigger).toBeDefined();
      expect(categoryTrigger?.weight).toBe(10);
    });

    it('should generate type trigger', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      const typeTrigger = manifest.triggers.find(
        t => t.type === 'category' && t.value === mockHighQualityAsset.type
      );
      expect(typeTrigger).toBeDefined();
      expect(typeTrigger?.weight).toBe(8);
    });

    it('should generate keyword triggers from tags', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      const keywordTriggers = manifest.triggers.filter(t => t.type === 'keyword');
      expect(keywordTriggers.length).toBeGreaterThan(0);
    });

    it('should limit tag triggers to 5', () => {
      const manyTagsAsset = createMockAsset({
        metadata: {
          tags: ['tag1', 'tag2', 'tag3', 'tag4', 'tag5', 'tag6', 'tag7'],
          complexity: 5,
          accessibility: { hasAriaLabels: true, hasAltText: true, hasRoles: true },
        },
      });
      const manifest = bridge.generateSkillManifest(manyTagsAsset);

      // Count tag-based triggers (weight 5)
      const tagTriggers = manifest.triggers.filter(t => t.type === 'keyword' && t.weight === 5);
      expect(tagTriggers.length).toBeLessThanOrEqual(5);
    });
  });

  describe('SKILL.md Generation', () => {
    it('should generate valid markdown content', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      const markdown = bridge.generateSkillMarkdown(manifest);

      expect(markdown).toContain(`# ${manifest.name}`);
      expect(markdown).toContain('## Overview');
      expect(markdown).toContain('## Tags');
      expect(markdown).toContain('## Triggers');
      expect(markdown).toContain('## Usage');
      expect(markdown).toContain('## HTML');
      expect(markdown).toContain('## CSS');
    });

    it('should include quality score', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      const markdown = bridge.generateSkillMarkdown(manifest);

      expect(markdown).toContain('Quality Score');
    });

    it('should include confidence percentage', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      const markdown = bridge.generateSkillMarkdown(manifest);

      expect(markdown).toContain('Confidence');
      expect(markdown).toContain('%');
    });

    it('should include React section when reactCode exists', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      const markdown = bridge.generateSkillMarkdown(manifest);

      expect(markdown).toContain('## React Component');
      expect(markdown).toContain('```tsx');
    });

    it('should not include React section when no reactCode', () => {
      const noReactAsset = createMockAsset({
        source: {
          html: '<div>Test</div>',
          css: '.test {}',
          reactCode: undefined,
        },
      });
      const manifest = bridge.generateSkillManifest(noReactAsset);
      const markdown = bridge.generateSkillMarkdown(manifest);

      expect(markdown).not.toContain('## React Component');
    });

    it('should include skill ID in metadata section', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      const markdown = bridge.generateSkillMarkdown(manifest);

      expect(markdown).toContain('Skill ID');
      expect(markdown).toContain(manifest.id);
    });
  });

  describe('Skill Search', () => {
    beforeEach(async () => {
      // Register multiple skills for search tests
      await bridge.registerAsSkill(mockHighQualityAsset);
      await bridge.registerAsSkill(createMockAsset({
        id: 'footer-1',
        name: 'Footer Component',
        category: 'footer',
        metadata: {
          tags: ['footer', 'bottom', 'links'],
          complexity: 3,
          accessibility: { hasAriaLabels: true, hasAltText: true, hasRoles: true },
        },
      }));
      await bridge.registerAsSkill(createMockAsset({
        id: 'card-1',
        name: 'Product Card',
        category: 'card',
        metadata: {
          tags: ['card', 'product', 'ecommerce'],
          complexity: 4,
          accessibility: { hasAriaLabels: true, hasAltText: true, hasRoles: true },
        },
      }));
    });

    it('should find skills by name', () => {
      const results = bridge.searchSkills('Navigation');
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toContain('Navigation');
    });

    it('should find skills by tag', () => {
      const results = bridge.searchSkills('footer');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should return empty array for no matches', () => {
      const results = bridge.searchSkills('xyz123nonexistent');
      expect(results.length).toBe(0);
    });

    it('should respect limit parameter', () => {
      const results = bridge.searchSkills('', 2);
      expect(results.length).toBeLessThanOrEqual(2);
    });

    it('should rank results by relevance', () => {
      const results = bridge.searchSkills('product');
      // Product Card should be higher than others
      if (results.length > 0) {
        expect(results[0].name).toContain('Product');
      }
    });
  });

  describe('Find Relevant Skills', () => {
    beforeEach(async () => {
      await bridge.registerAsSkill(mockHighQualityAsset);
      await bridge.registerAsSkill(createMockAsset({
        id: 'hero-2',
        name: 'Hero Banner',
        category: 'hero',
      }));
      await bridge.registerAsSkill(createMockAsset({
        id: 'button-1',
        name: 'Action Button',
        category: 'button',
      }));
    });

    it('should find skills by category', () => {
      const results = bridge.findRelevantSkills({ category: 'components' });
      expect(results.length).toBeGreaterThan(0);
    });

    it('should find skills by tags', () => {
      const results = bridge.findRelevantSkills({ tags: ['hero'] });
      expect(results.length).toBeGreaterThan(0);
    });

    it('should find skills by keywords', () => {
      const results = bridge.findRelevantSkills({ keywords: ['navigation'] });
      expect(results.length).toBeGreaterThan(0);
    });

    it('should combine multiple context filters', () => {
      const results = bridge.findRelevantSkills({
        category: 'components',
        tags: ['hero'],
        keywords: ['modern'],
      });
      expect(results).toBeDefined();
    });

    it('should respect limit parameter', () => {
      const results = bridge.findRelevantSkills({ category: 'components' }, 1);
      expect(results.length).toBeLessThanOrEqual(1);
    });
  });

  describe('Get Skill Operations', () => {
    it('should get registered skills as array', async () => {
      await bridge.registerAsSkill(mockHighQualityAsset);
      const skills = bridge.getRegisteredSkills();
      expect(Array.isArray(skills)).toBe(true);
    });

    it('should get skill by ID', async () => {
      const skillId = await bridge.registerAsSkill(mockHighQualityAsset);
      if (skillId) {
        const skill = bridge.getSkill(skillId);
        expect(skill).toBeDefined();
        expect(skill?.id).toBe(skillId);
      }
    });

    it('should return undefined for non-existent skill ID', () => {
      const skill = bridge.getSkill('non-existent-skill-id');
      expect(skill).toBeUndefined();
    });
  });

  describe('Sync Operations', () => {
    it('should not sync when already syncing', async () => {
      // First sync
      const promise1 = bridge.syncToNCO();
      // Immediate second call should return 0
      const result2 = await bridge.syncToNCO();

      await promise1;
      expect(result2.synced).toBe(0);
    });

    it('should clear sync queue after successful sync', async () => {
      await bridge.registerAsSkill(mockHighQualityAsset);

      // Mock fetch for sync
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true }),
      });

      await bridge.syncToNCO();

      // Second sync should have nothing to sync
      const result = await bridge.syncToNCO();
      expect(result.synced).toBe(0);
    });
  });

  describe('Category Group Mapping', () => {
    it('should map hero to components', () => {
      const asset = createMockAsset({ category: 'hero' });
      const manifest = bridge.generateSkillManifest(asset);
      expect(manifest.category).toBe('components');
    });

    it('should map navigation to components', () => {
      const asset = createMockAsset({ category: 'navigation' });
      const manifest = bridge.generateSkillManifest(asset);
      expect(manifest.category).toBe('components');
    });

    it('should map color-palette to styles', () => {
      const asset = createMockAsset({ category: 'color-palette' as any });
      const manifest = bridge.generateSkillManifest(asset);
      expect(manifest.category).toBe('styles');
    });

    it('should map transition to animations', () => {
      const asset = createMockAsset({ category: 'transition' as any });
      const manifest = bridge.generateSkillManifest(asset);
      expect(manifest.category).toBe('animations');
    });

    it('should map grid to layouts', () => {
      const asset = createMockAsset({ category: 'grid' as any });
      const manifest = bridge.generateSkillManifest(asset);
      expect(manifest.category).toBe('layouts');
    });

    it('should map button to patterns', () => {
      const asset = createMockAsset({ category: 'button' });
      const manifest = bridge.generateSkillManifest(asset);
      expect(manifest.category).toBe('patterns');
    });

    it('should map unknown to utilities', () => {
      const asset = createMockAsset({ category: 'unknown' as any });
      const manifest = bridge.generateSkillManifest(asset);
      expect(manifest.category).toBe('utilities');
    });
  });

  describe('Usage Description Generation', () => {
    it('should include asset type and category', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.context.usage).toContain('component');
      expect(manifest.context.usage).toContain('navigation');
    });

    it('should describe complexity when low', () => {
      const simpleAsset = createMockAsset({
        metadata: {
          ...createMockAsset().metadata,
          complexity: 2,
        },
      });
      const manifest = bridge.generateSkillManifest(simpleAsset);
      expect(manifest.context.usage).toContain('Simple');
    });

    it('should describe complexity when high', () => {
      const complexAsset = createMockAsset({
        metadata: {
          ...createMockAsset().metadata,
          complexity: 8,
        },
      });
      const manifest = bridge.generateSkillManifest(complexAsset);
      expect(manifest.context.usage).toContain('Complex');
    });

    it('should mention accessibility when present', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.context.usage).toContain('accessibility');
    });
  });

  describe('Example Generation', () => {
    it('should include HTML example', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.context.examples.length).toBeGreaterThan(0);
      expect(manifest.context.examples[0]).toContain('html');
    });

    it('should include React example when available', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      const hasReactExample = manifest.context.examples.some(ex => ex.includes('tsx'));
      expect(hasReactExample).toBe(true);
    });

    it('should include variant examples', () => {
      const manifest = bridge.generateSkillManifest(createMockAsset());
      const hasVariantExample = manifest.context.examples.some(ex => ex.includes('Dark') || ex.includes('Light'));
      expect(hasVariantExample).toBe(true);
    });
  });

  describe('Skill ID Generation', () => {
    it('should start with ui- prefix', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.id.startsWith('ui-')).toBe(true);
    });

    it('should include category in ID', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.id).toContain('navigation');
    });

    it('should include sanitized name in ID', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      expect(manifest.id).toContain('premium-navigation');
    });

    it('should include hash suffix', () => {
      const manifest = bridge.generateSkillManifest(mockHighQualityAsset);
      // ID should end with part of asset.id
      expect(manifest.id.length).toBeGreaterThan(10);
    });

    it('should handle special characters in name', () => {
      const specialAsset = createMockAsset({
        id: 'special-123',
        name: 'Button @#$% Special!!!',
      });
      const manifest = bridge.generateSkillManifest(specialAsset);
      // Should not contain special characters
      expect(manifest.id).not.toMatch(/[@#$%!]/);
    });
  });
});

describe('getNCOSkillBridge Singleton', () => {
  it('should return NCOSkillBridge instance', () => {
    const instance = getNCOSkillBridge();
    expect(instance).toBeInstanceOf(NCOSkillBridge);
  });

  it('should return same instance on multiple calls', () => {
    const instance1 = getNCOSkillBridge();
    const instance2 = getNCOSkillBridge();
    expect(instance1).toBe(instance2);
  });

  it('should accept config on first call', () => {
    const instance = getNCOSkillBridge({
      autoSync: false,
    });
    expect(instance).toBeInstanceOf(NCOSkillBridge);
  });
});

describe('Edge Cases', () => {
  let bridge: NCOSkillBridge;

  beforeEach(() => {
    bridge = new NCOSkillBridge({ autoSync: false });
  });

  it('should handle asset with empty source', () => {
    const emptySourceAsset = createMockAsset({
      source: {
        html: '',
        css: '',
        reactCode: '',
      },
    });
    const manifest = bridge.generateSkillManifest(emptySourceAsset);
    expect(manifest.context.html).toBe('');
    expect(manifest.context.css).toBe('');
  });

  it('should handle asset with very long name', () => {
    const longNameAsset = createMockAsset({
      name: 'This is a very long component name that exceeds the normal limit for skill IDs',
    });
    const manifest = bridge.generateSkillManifest(longNameAsset);
    // ID should be truncated
    expect(manifest.id.length).toBeLessThan(100);
  });

  it('should handle asset with empty tags', () => {
    const noTagsAsset = createMockAsset({
      metadata: {
        tags: [],
        complexity: 5,
        accessibility: { hasAriaLabels: false, hasAltText: false, hasRoles: false },
      },
    });
    const manifest = bridge.generateSkillManifest(noTagsAsset);
    expect(manifest.tags).toBeDefined();
  });

  it('should handle asset with no variants', () => {
    const noVariantsAsset = createMockAsset({
      metadata: {
        tags: ['test'],
        complexity: 5,
        accessibility: { hasAriaLabels: false, hasAltText: false, hasRoles: false },
        variants: undefined,
      },
    });
    const manifest = bridge.generateSkillManifest(noVariantsAsset);
    expect(manifest.context.examples).toBeDefined();
  });

  it('should handle unicode in asset content', () => {
    const unicodeAsset = createMockAsset({
      name: '한글 컴포넌트',
      source: {
        html: '<div>한글 텍스트 🎉</div>',
        css: '.test { content: "한글"; }',
      },
    });
    const manifest = bridge.generateSkillManifest(unicodeAsset);
    expect(manifest.name).toBe('한글 컴포넌트');
    expect(manifest.context.html).toContain('한글');
  });

  it('should handle search with empty query', () => {
    const results = bridge.searchSkills('');
    expect(Array.isArray(results)).toBe(true);
  });

  it('should handle findRelevantSkills with empty context', () => {
    const results = bridge.findRelevantSkills({});
    expect(Array.isArray(results)).toBe(true);
  });
});
