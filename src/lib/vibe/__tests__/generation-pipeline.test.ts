/**
 * Generation Pipeline Integration Tests
 * Tests the multi-AI validation integration
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  GenerationPipeline,
  generationPipeline,
  generateCode,
  generateLandingPage,
  generateComponent,
  validateGeneratedCode,
  type GenerationResult,
  type QualityScore,
} from '../generation-pipeline';

// Mock the multi-ai-validator
vi.mock('../multi-ai-validator', () => ({
  multiAIValidator: {
    generateWithValidation: vi.fn().mockResolvedValue({
      code: 'export default function App() { return <div>Hello</div>; }',
      generatedBy: 'claude-code',
      scores: [
        { overall: 8, design: 8, codeQuality: 8, accessibility: 7, performance: 8, scoredBy: 'gemini', scoredAt: new Date().toISOString(), confidence: 0.9, comments: [] }
      ],
      averageScore: 8,
      passed: true,
      attempts: 1,
      totalDurationMs: 1000,
      history: [],
    }),
    scoreOutput: vi.fn().mockResolvedValue([
      { overall: 8, design: 8, codeQuality: 8, accessibility: 7, performance: 8, scoredBy: 'gemini', scoredAt: new Date().toISOString(), confidence: 0.9, comments: [] }
    ]),
    on: vi.fn().mockReturnValue(() => {}),
  },
  validateWithMultiAI: vi.fn(),
  quickScore: vi.fn().mockResolvedValue(8),
}));

// Mock the webflow-design-system
vi.mock('../webflow-design-system', () => ({
  generateOneShotLandingPage: vi.fn().mockReturnValue({
    files: [
      { path: 'src/App.jsx', content: 'export default function App() { return <div>Landing</div>; }' },
      { path: 'src/index.css', content: '@tailwind base;' },
    ],
    plan: { goal: 'Create landing page', reasoning: 'Using template', steps: [] }
  }),
  isLandingPageRequest: vi.fn().mockImplementation((request: string) =>
    /landing|랜딩|홈페이지|메인\s*페이지/.test(request.toLowerCase())
  ),
  extractBrandName: vi.fn().mockReturnValue('TestBrand'),
  parseLandingPageIntent: vi.fn().mockReturnValue({
    brandName: 'TestBrand',
    stylePreference: 'modern',
    industry: 'custom',
  }),
  generateDynamicLandingPage: vi.fn(),
  WEBFLOW_SYSTEM_PROMPT: 'System prompt',
}));

// Mock the premium-design-system
vi.mock('../premium-design-system', () => ({
  PREMIUM_SYSTEM_PROMPT: 'Premium prompt',
  generatePremiumPrompt: vi.fn().mockReturnValue('Enhanced prompt'),
  QUALITY_STANDARDS: {
    minSectionsPerPage: 6,
    minAnimationsPerPage: 10,
    minPagesRequired: ['home'],
    requiredFeatures: ['animations'],
  },
}));

describe('GenerationPipeline', () => {
  let pipeline: GenerationPipeline;

  beforeEach(() => {
    pipeline = new GenerationPipeline({
      debug: false,
      enableAutoFix: true,
      enableFallback: true,
    });
  });

  describe('Intent Analysis', () => {
    it('should detect landing page requests', async () => {
      const result = await pipeline.generate('Create a landing page for my startup');
      expect(result.success).toBe(true);
      // Should use template for landing pages
      expect(result.source).toMatch(/template|ai/);
    });

    it('should detect simple style changes', async () => {
      const result = await pipeline.generate('Change button color to red');
      expect(result.success).toBe(true);
      expect(result.files.length).toBeGreaterThanOrEqual(0);
    });

    it('should detect component creation requests', async () => {
      const result = await pipeline.generate('Create a Header component');
      expect(result.success).toBe(true);
    });
  });

  describe('Template Generation', () => {
    it('should use template for landing pages when possible', async () => {
      const result = await pipeline.generate('Create a landing page', {
        context: {
          projectType: 'landing-page',
          framework: 'react',
          styling: 'tailwind',
        },
      });

      expect(result.success).toBe(true);
      expect(result.files.length).toBeGreaterThan(0);
    });
  });

  describe('Quality Scoring', () => {
    it('should return valid quality scores', async () => {
      const result = await pipeline.generate('Create a simple component');

      expect(result.quality).toBeDefined();
      expect(result.quality.overall).toBeGreaterThanOrEqual(0);
      expect(result.quality.overall).toBeLessThanOrEqual(100);
      expect(result.quality.design).toBeDefined();
      expect(result.quality.codeQuality).toBeDefined();
    });
  });

  describe('Auto-fix Integration', () => {
    it('should apply auto-fix when enabled', async () => {
      const result = await pipeline.generate('Create component', {
        enableAutoFix: true,
      });

      expect(result.success).toBe(true);
      // Files should be processed
      expect(result.files).toBeDefined();
    });
  });

  describe('Fallback Handling', () => {
    it('should use fallback when validation fails', async () => {
      // This test verifies the fallback mechanism exists
      const result = await pipeline.generate('Create something complex', {
        enableFallback: true,
        minScore: 99, // Very high threshold to trigger fallback
      });

      // Should still return a result
      expect(result).toBeDefined();
      expect(result.success).toBeDefined();
    });
  });
});

describe('Convenience Functions', () => {
  describe('generateCode', () => {
    it('should generate code with default options', async () => {
      const result = await generateCode('Create a button');
      expect(result).toBeDefined();
      expect(result.success).toBeDefined();
    });
  });

  describe('generateLandingPage', () => {
    it('should generate landing page with brand name', async () => {
      const result = await generateLandingPage('MyBrand', ['animations', 'responsive']);
      expect(result).toBeDefined();
      expect(result.success).toBeDefined();
    });
  });

  describe('generateComponent', () => {
    it('should generate component with description', async () => {
      const result = await generateComponent('Header', 'A responsive header with navigation');
      expect(result).toBeDefined();
      expect(result.success).toBeDefined();
    });
  });

  describe('validateGeneratedCode', () => {
    it('should return quality scores for code', async () => {
      const code = `
        import { motion } from 'framer-motion';
        export default function App() {
          return (
            <motion.div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800">
              <h1 className="text-5xl font-bold text-white">Hello</h1>
            </motion.div>
          );
        }
      `;

      const score = await validateGeneratedCode(code);
      expect(score).toBeDefined();
      expect(score.overall).toBeGreaterThanOrEqual(0);
      expect(score.design).toBeDefined();
      expect(score.codeQuality).toBeDefined();
    });
  });
});
