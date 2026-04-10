/**
 * A/B Test Framework Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  createABTestFramework,
  AB_TEST_PRESETS,
  type ABTestConfig,
  type ABMetrics,
} from '../ab-test-framework';

describe('A/B Test Framework', () => {
  let framework: ReturnType<typeof createABTestFramework>;

  beforeEach(() => {
    framework = createABTestFramework();
  });

  describe('createTest', () => {
    it('should create a test with valid config', () => {
      const config: ABTestConfig = {
        name: 'Test Design Styles',
        variants: [
          { id: 'control', name: 'Control' },
          { id: 'treatment', name: 'Treatment' },
        ],
        traffic: [50, 50],
        minimumSampleSize: 30,
        confidenceLevel: 0.95,
        primaryMetric: 'qualityScore',
      };

      const test = framework.createTest(config);

      expect(test).toBeDefined();
      expect(test.id).toMatch(/^abtest_/);
      expect(test.config.name).toBe('Test Design Styles');
      expect(test.status).toBe('draft');
      expect(test.config.variants).toHaveLength(2);
    });

    it('should throw error for invalid traffic allocation', () => {
      const config: ABTestConfig = {
        name: 'Invalid Test',
        variants: [
          { id: 'a', name: 'A' },
          { id: 'b', name: 'B' },
        ],
        traffic: [60, 60], // Sums to 120, invalid
        minimumSampleSize: 30,
        confidenceLevel: 0.95,
        primaryMetric: 'qualityScore',
      };

      expect(() => framework.createTest(config)).toThrow('Traffic allocation must sum to 100');
    });

    it('should throw error for less than 2 variants', () => {
      const config: ABTestConfig = {
        name: 'Invalid Test',
        variants: [{ id: 'a', name: 'A' }],
        traffic: [100],
        minimumSampleSize: 30,
        confidenceLevel: 0.95,
        primaryMetric: 'qualityScore',
      };

      expect(() => framework.createTest(config)).toThrow('at least 2 variants');
    });
  });

  describe('assignVariant', () => {
    it('should assign users consistently', () => {
      const config = AB_TEST_PRESETS.designStyleComparison('Style Test');
      const test = framework.createTest(config);
      framework.startTest(test.id);

      const userId = 'user123';
      const assignment1 = framework.assignVariant(test.id, userId);
      const assignment2 = framework.assignVariant(test.id, userId);

      expect(assignment1).toBeDefined();
      expect(assignment1).toBe(assignment2); // Same user gets same variant
    });

    it('should distribute users according to traffic split', () => {
      const config: ABTestConfig = {
        name: 'Distribution Test',
        variants: [
          { id: 'a', name: 'A' },
          { id: 'b', name: 'B' },
        ],
        traffic: [50, 50],
        minimumSampleSize: 10,
        confidenceLevel: 0.95,
        primaryMetric: 'qualityScore',
      };

      const test = framework.createTest(config);
      framework.startTest(test.id);

      const assignments: Record<string, number> = { a: 0, b: 0 };

      // Assign 1000 users
      for (let i = 0; i < 1000; i++) {
        const variant = framework.assignVariant(test.id, `user_${i}`);
        if (variant) assignments[variant]++;
      }

      // Should be roughly 50/50 (within 10% tolerance)
      expect(assignments.a).toBeGreaterThan(400);
      expect(assignments.a).toBeLessThan(600);
      expect(assignments.b).toBeGreaterThan(400);
      expect(assignments.b).toBeLessThan(600);
    });

    it('should return null for non-running tests', () => {
      const config = AB_TEST_PRESETS.designStyleComparison('Test');
      const test = framework.createTest(config);

      // Test is still in draft status
      const assignment = framework.assignVariant(test.id, 'user123');
      expect(assignment).toBeNull();
    });
  });

  describe('recordResult', () => {
    it('should record conversion metrics', () => {
      const config = AB_TEST_PRESETS.designStyleComparison('Metrics Test');
      const test = framework.createTest(config);
      framework.startTest(test.id);

      const variantId = test.config.variants[0].id;
      const metrics: ABMetrics = {
        qualityScore: 85,
        userRating: 4.5,
        completionTime: 2500,
        errorCount: 0,
      };

      const success = framework.recordResult(test.id, variantId, 'user123', metrics);
      expect(success).toBe(true);

      const results = framework.getResults(test.id);
      expect(results?.totalSamples).toBe(1);
    });
  });

  describe('getResults', () => {
    it('should calculate variant statistics', () => {
      const config: ABTestConfig = {
        name: 'Stats Test',
        variants: [
          { id: 'control', name: 'Control' },
          { id: 'treatment', name: 'Treatment' },
        ],
        traffic: [50, 50],
        minimumSampleSize: 5,
        confidenceLevel: 0.95,
        primaryMetric: 'qualityScore',
      };

      const test = framework.createTest(config);
      framework.startTest(test.id);

      // Add samples for control
      for (let i = 0; i < 10; i++) {
        framework.recordResult(test.id, 'control', `ctrl_${i}`, {
          qualityScore: 70 + Math.random() * 10,
          userRating: 3.5 + Math.random(),
          completionTime: 2000 + Math.random() * 500,
          errorCount: Math.floor(Math.random() * 2),
        });
      }

      // Add samples for treatment (higher quality)
      for (let i = 0; i < 10; i++) {
        framework.recordResult(test.id, 'treatment', `treat_${i}`, {
          qualityScore: 80 + Math.random() * 10,
          userRating: 4.0 + Math.random(),
          completionTime: 1800 + Math.random() * 500,
          errorCount: Math.floor(Math.random() * 2),
        });
      }

      const results = framework.getResults(test.id);

      expect(results).toBeDefined();
      expect(results?.totalSamples).toBe(20);
      expect(results?.variantStats).toHaveLength(2);

      const controlStats = results?.variantStats.find(v => v.variantId === 'control');
      const treatmentStats = results?.variantStats.find(v => v.variantId === 'treatment');

      expect(controlStats?.isControl).toBe(true);
      expect(treatmentStats?.isControl).toBe(false);
      expect(treatmentStats?.liftVsControl).toBeDefined();
    });
  });

  describe('calculateSampleSize', () => {
    it('should calculate required sample size', () => {
      const sampleSize = framework.calculateSampleSize(
        0.5,   // 50% baseline
        0.1,   // 10% MDE
        0.05,  // 5% alpha
        0.8    // 80% power
      );

      expect(sampleSize).toBeGreaterThan(0);
      expect(sampleSize).toBeLessThan(10000); // Reasonable for these parameters
    });
  });

  describe('presets', () => {
    it('should create design style comparison test', () => {
      const config = AB_TEST_PRESETS.designStyleComparison('My Test');

      expect(config.name).toBe('My Test');
      expect(config.variants).toHaveLength(3);
      expect(config.variants[0].designStyle).toBe('glassmorphism');
      expect(config.traffic.reduce((a, b) => a + b, 0)).toBe(100);
    });

    it('should create AI provider comparison test', () => {
      const config = AB_TEST_PRESETS.aiProviderComparison('Provider Test');

      expect(config.variants).toHaveLength(3);
      expect(config.variants[0].aiProvider).toBe('claude-code');
    });

    it('should create prompt variation test', () => {
      const config = AB_TEST_PRESETS.promptVariation(
        'Prompt Test',
        'Original prompt',
        ['Variation 1', 'Variation 2']
      );

      expect(config.variants).toHaveLength(3);
      expect(config.variants[0].promptModifier).toBe('Original prompt');
    });
  });

  describe('test lifecycle', () => {
    it('should transition through statuses correctly', () => {
      const config = AB_TEST_PRESETS.designStyleComparison('Lifecycle Test');
      const test = framework.createTest(config);

      expect(test.status).toBe('draft');

      framework.startTest(test.id);
      expect(framework.getTest(test.id)?.status).toBe('running');

      framework.pauseTest(test.id);
      expect(framework.getTest(test.id)?.status).toBe('paused');

      framework.startTest(test.id); // Resume
      expect(framework.getTest(test.id)?.status).toBe('running');

      framework.stopTest(test.id);
      expect(framework.getTest(test.id)?.status).toBe('stopped');
    });
  });

  describe('export/import', () => {
    it('should export and import test data', () => {
      const config = AB_TEST_PRESETS.designStyleComparison('Export Test');
      const test = framework.createTest(config);

      const exported = framework.exportData(test.id);
      expect(exported).toBeTruthy();

      const parsed = JSON.parse(exported);
      expect(parsed.config.name).toBe('Export Test');

      const imported = framework.importData(exported);
      expect(imported).toBeDefined();
      expect(imported?.config.name).toBe('Export Test');
    });
  });
});
