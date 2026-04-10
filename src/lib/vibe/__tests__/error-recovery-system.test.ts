/**
 * Error Recovery System Tests
 *
 * Tests the bulletproof error recovery system for Vibe Coding
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  ErrorRecoveryEngine,
  selfHealingGenerate,
  generateBulletproofLandingPage,
  parseIntent,
  validateGeneratedCode,
  detectErrorType,
  getErrorSeverity,
  getErrorRecoveryEngine,
  resetErrorRecoveryEngine,
  type ErrorType,
  type ParsedIntent,
  type RecoveryContext,
} from '../error-recovery-system';

describe('Error Recovery System', () => {
  beforeEach(() => {
    resetErrorRecoveryEngine();
  });

  describe('detectErrorType', () => {
    it('should detect JSON parse errors', () => {
      const context: RecoveryContext = {
        originalRequest: 'test',
        attempt: 1,
        maxAttempts: 5,
      };

      expect(detectErrorType('JSON.parse: unexpected character', context)).toBe('json_parse_error');
      expect(detectErrorType('Unexpected token in JSON', context)).toBe('json_parse_error');
    });

    it('should detect rate limit errors', () => {
      const context: RecoveryContext = {
        originalRequest: 'test',
        rawResponse: 'some content', // Provide rawResponse to avoid empty_response detection
        attempt: 1,
        maxAttempts: 5,
      };

      expect(detectErrorType('Rate limit exceeded', context)).toBe('rate_limit');
      expect(detectErrorType('Error 429: Too many requests', context)).toBe('rate_limit');
    });

    it('should detect network errors', () => {
      const context: RecoveryContext = {
        originalRequest: 'test',
        rawResponse: 'some content', // Provide rawResponse to avoid empty_response detection
        attempt: 1,
        maxAttempts: 5,
      };

      expect(detectErrorType('Network error occurred', context)).toBe('network_error');
      expect(detectErrorType('ECONNREFUSED', context)).toBe('network_error');
    });

    it('should detect timeout errors', () => {
      const context: RecoveryContext = {
        originalRequest: 'test',
        rawResponse: 'some content', // Provide rawResponse to avoid empty_response detection
        attempt: 1,
        maxAttempts: 5,
      };

      expect(detectErrorType('Request timeout', context)).toBe('timeout');
      expect(detectErrorType('Operation timed out', context)).toBe('timeout');
    });

    it('should detect empty response errors', () => {
      const context: RecoveryContext = {
        originalRequest: 'test',
        rawResponse: '',
        attempt: 1,
        maxAttempts: 5,
      };

      expect(detectErrorType('Empty response', context)).toBe('empty_response');
    });
  });

  describe('getErrorSeverity', () => {
    it('should return correct severity levels', () => {
      expect(getErrorSeverity('json_parse_error')).toBe('medium');
      expect(getErrorSeverity('rate_limit')).toBe('high');
      expect(getErrorSeverity('provider_error')).toBe('critical');
      expect(getErrorSeverity('missing_sections')).toBe('low');
    });
  });

  describe('parseIntent', () => {
    it('should detect landing page intent', () => {
      const intent = parseIntent('Create a landing page for my company');
      expect(intent.type).toBe('landing_page');
    });

    it('should detect full site intent', () => {
      const intent = parseIntent('Build a complete e-commerce website');
      expect(intent.type).toBe('full_site');
    });

    it('should extract brand name', () => {
      const intent = parseIntent('Create a landing page for "Acme Corp"');
      expect(intent.brandName).toBe('Acme Corp');
    });

    it('should detect industry', () => {
      const intent = parseIntent('Build a medical clinic website');
      expect(intent.industry).toBe('medical');
    });

    it('should extract features', () => {
      const intent = parseIntent('Create a responsive landing page with animations and contact form');
      expect(intent.features).toContain('responsive');
      expect(intent.features).toContain('animations');
      expect(intent.features).toContain('contact-form');
    });

    it('should extract sections', () => {
      const intent = parseIntent('Create a page with hero, features, pricing, and footer');
      expect(intent.sections).toContain('Hero');
      expect(intent.sections).toContain('Features');
      expect(intent.sections).toContain('Pricing');
      expect(intent.sections).toContain('Footer');
    });
  });

  describe('validateGeneratedCode', () => {
    it('should reject empty content', () => {
      const result = validateGeneratedCode('');
      expect(result.isValid).toBe(false);
      expect(result.score).toBe(0);
      expect(result.errors).toContain('Content is empty');
    });

    it('should accept valid React code', () => {
      const validCode = `
import React from 'react';

function App() {
  return (
    <div className="min-h-screen">
      <h1>Hello World</h1>
    </div>
  );
}

export default App;
      `;
      const result = validateGeneratedCode(validCode);
      expect(result.score).toBeGreaterThan(50);
    });

    it('should warn about short code', () => {
      const shortCode = 'const x = 1;';
      const result = validateGeneratedCode(shortCode);
      expect(result.warnings.some(w => w.includes('short'))).toBe(true);
    });
  });

  describe('generateBulletproofLandingPage', () => {
    it('should always generate valid code', () => {
      const intent: ParsedIntent = {
        type: 'landing_page',
        brandName: 'TestBrand',
        industry: 'technology',
        features: ['animations', 'responsive'],
        sections: ['Hero', 'Features', 'Footer'],
      };

      const result = generateBulletproofLandingPage(intent);

      expect(result.isComplete).toBe(true);
      expect(result.files.length).toBeGreaterThan(0);
      expect(result.qualityScore).toBeGreaterThan(70);

      // Should have App.jsx
      const appFile = result.files.find(f => f.path === 'App.jsx');
      expect(appFile).toBeDefined();
      expect(appFile?.content).toContain('TestBrand');
      expect(appFile?.content).toContain('motion');
      expect(appFile?.content).toContain('framer-motion');
    });

    it('should generate with default values when intent is minimal', () => {
      const intent: ParsedIntent = {
        type: 'landing_page',
      };

      const result = generateBulletproofLandingPage(intent);

      expect(result.isComplete).toBe(true);
      expect(result.files.length).toBeGreaterThan(0);
    });
  });

  describe('ErrorRecoveryEngine', () => {
    it('should create singleton instance', () => {
      const engine1 = getErrorRecoveryEngine();
      const engine2 = getErrorRecoveryEngine();
      expect(engine1).toBe(engine2);
    });

    it('should detect errors correctly', () => {
      const engine = new ErrorRecoveryEngine();
      const context: RecoveryContext = {
        originalRequest: 'test',
        attempt: 1,
        maxAttempts: 5,
      };

      const errorType = engine.detect('JSON parse error', context);
      expect(errorType).toBe('json_parse_error');
    });

    it('should always return fallback', async () => {
      const engine = new ErrorRecoveryEngine();
      const context: RecoveryContext = {
        originalRequest: 'Create a landing page for Acme Corp',
        attempt: 5,
        maxAttempts: 5,
      };

      const fallback = await engine.fallback(context);
      expect(fallback.success).toBe(true);
      expect(fallback.result).toBeDefined();
      expect(fallback.result.files.length).toBeGreaterThan(0);
    });
  });

  describe('selfHealingGenerate', () => {
    it('should handle successful generation', async () => {
      const mockGenerateFn = vi.fn().mockResolvedValue(`
\`\`\`jsx
import React from 'react';
import { motion } from 'framer-motion';

function App() {
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <motion.h1 initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
        Hello World
      </motion.h1>
    </div>
  );
}

export default App;
\`\`\`
      `);

      const result = await selfHealingGenerate(
        'Create a simple landing page',
        mockGenerateFn,
        { maxAttempts: 3, debug: false }
      );

      expect(result.isComplete).toBe(true);
      expect(result.files.length).toBeGreaterThan(0);
    });

    it('should fall back when all providers fail', async () => {
      const mockGenerateFn = vi.fn().mockRejectedValue(new Error('All providers failed'));

      const result = await selfHealingGenerate(
        'Create a landing page for Acme Corp',
        mockGenerateFn,
        { maxAttempts: 2, debug: false }
      );

      // Should still return valid code from fallback
      expect(result.isComplete).toBe(true);
      expect(result.files.length).toBeGreaterThan(0);
      expect(result.warnings.some(w => w.includes('fallback'))).toBe(true);
    });

    it('should handle empty responses', async () => {
      const mockGenerateFn = vi.fn().mockResolvedValue('');

      const result = await selfHealingGenerate(
        'Create a landing page',
        mockGenerateFn,
        { maxAttempts: 2, debug: false }
      );

      // Should still return valid code from fallback
      expect(result.isComplete).toBe(true);
      expect(result.files.length).toBeGreaterThan(0);
    });

    it('should recover from JSON parse errors', async () => {
      const mockGenerateFn = vi.fn()
        .mockResolvedValueOnce('invalid json {{{') // First call fails
        .mockResolvedValue(`
\`\`\`jsx
import React from 'react';

function App() {
  return <div className="min-h-screen">Hello</div>;
}

export default App;
\`\`\`
        `);

      const result = await selfHealingGenerate(
        'Create a landing page',
        mockGenerateFn,
        { maxAttempts: 3, minQualityScore: 30, debug: false }
      );

      expect(result.isComplete).toBe(true);
    });
  });
});
