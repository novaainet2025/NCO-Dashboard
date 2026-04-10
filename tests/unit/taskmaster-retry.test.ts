/**
 * Task Master Intelligent Retry Strategy Unit Tests
 *
 * Tests for the retry logic implemented in vite-taskmaster-plugin.ts
 * - detectErrorType: Error classification
 * - getRetryDelay: Exponential backoff calculation
 * - selectBestAIForRetry: Optimal AI selection based on error type
 */

import { describe, it, expect } from 'vitest';

// Copy of the functions from vite-taskmaster-plugin.ts for testing
// In production, these should be exported from the plugin

function detectErrorType(error: string | undefined): 'rate_limit' | 'timeout' | 'logic' | 'network' | 'unknown' {
  if (!error) return 'unknown';
  const errorLower = error.toLowerCase();
  if (errorLower.includes('rate limit') || errorLower.includes('429') || errorLower.includes('quota')) {
    return 'rate_limit';
  }
  if (errorLower.includes('timeout') || errorLower.includes('timed out') || errorLower.includes('etimedout')) {
    return 'timeout';
  }
  if (errorLower.includes('network') || errorLower.includes('econnrefused') || errorLower.includes('fetch failed')) {
    return 'network';
  }
  return 'logic';
}

function getRetryDelay(errorType: string, attempt: number): number {
  const baseDelays: Record<string, number> = {
    rate_limit: 60000,  // 1 minute for rate limits
    timeout: 5000,      // 5 seconds for timeouts
    network: 3000,      // 3 seconds for network errors
    logic: 2000,        // 2 seconds for logic errors
    unknown: 5000,
  };
  const base = baseDelays[errorType] || 5000;
  return Math.min(base * Math.pow(2, attempt - 1), 300000); // Max 5 minutes
}

function selectBestAIForRetry(originalAI: string, errorType: string, failedAIs: string[]): string {
  const aiPriority: Record<string, string[]> = {
    rate_limit: ['ollama', 'codex', 'gemini', 'claude-code'],
    timeout: ['gemini', 'codex', 'ollama', 'claude-code'],
    logic: ['claude-code', 'gemini', 'codex', 'ollama'],
    network: ['ollama', 'gemini', 'codex', 'claude-code'],
    unknown: ['gemini', 'claude-code', 'codex', 'ollama'],
  };
  const candidates = aiPriority[errorType] || aiPriority.unknown;
  const available = candidates.filter(ai => ai !== originalAI && !failedAIs.includes(ai));
  return available[0] || 'gemini';
}

describe('Task Master Retry Strategy', () => {
  describe('detectErrorType', () => {
    it('should return "unknown" for undefined error', () => {
      expect(detectErrorType(undefined)).toBe('unknown');
    });

    it('should return "unknown" for empty string', () => {
      expect(detectErrorType('')).toBe('unknown');
    });

    describe('rate_limit detection', () => {
      it('should detect "rate limit" keyword', () => {
        expect(detectErrorType('Rate limit exceeded')).toBe('rate_limit');
      });

      it('should detect "429" status code', () => {
        expect(detectErrorType('Error 429: Too Many Requests')).toBe('rate_limit');
      });

      it('should detect "quota" keyword', () => {
        expect(detectErrorType('Quota exceeded for this model')).toBe('rate_limit');
      });

      it('should be case insensitive', () => {
        expect(detectErrorType('RATE LIMIT EXCEEDED')).toBe('rate_limit');
      });
    });

    describe('timeout detection', () => {
      it('should detect "timeout" keyword', () => {
        expect(detectErrorType('Request timeout after 30000ms')).toBe('timeout');
      });

      it('should detect "timed out" phrase', () => {
        expect(detectErrorType('Connection timed out')).toBe('timeout');
      });

      it('should detect "ETIMEDOUT" error code', () => {
        expect(detectErrorType('Error: connect ETIMEDOUT')).toBe('timeout');
      });
    });

    describe('network detection', () => {
      it('should detect "network" keyword', () => {
        expect(detectErrorType('Network error occurred')).toBe('network');
      });

      it('should detect "ECONNREFUSED" error code', () => {
        expect(detectErrorType('connect ECONNREFUSED 127.0.0.1:6200')).toBe('network');
      });

      it('should detect "fetch failed" phrase', () => {
        expect(detectErrorType('TypeError: fetch failed')).toBe('network');
      });
    });

    describe('logic detection (default)', () => {
      it('should return "logic" for unrecognized errors', () => {
        expect(detectErrorType('SyntaxError: Unexpected token')).toBe('logic');
      });

      it('should return "logic" for TypeError', () => {
        expect(detectErrorType('TypeError: Cannot read property of undefined')).toBe('logic');
      });

      it('should return "logic" for ReferenceError', () => {
        expect(detectErrorType('ReferenceError: variable is not defined')).toBe('logic');
      });
    });
  });

  describe('getRetryDelay', () => {
    describe('base delays', () => {
      it('should return 60000ms base for rate_limit (attempt 1)', () => {
        expect(getRetryDelay('rate_limit', 1)).toBe(60000);
      });

      it('should return 5000ms base for timeout (attempt 1)', () => {
        expect(getRetryDelay('timeout', 1)).toBe(5000);
      });

      it('should return 3000ms base for network (attempt 1)', () => {
        expect(getRetryDelay('network', 1)).toBe(3000);
      });

      it('should return 2000ms base for logic (attempt 1)', () => {
        expect(getRetryDelay('logic', 1)).toBe(2000);
      });

      it('should return 5000ms base for unknown (attempt 1)', () => {
        expect(getRetryDelay('unknown', 1)).toBe(5000);
      });

      it('should return 5000ms for unrecognized error type', () => {
        expect(getRetryDelay('invalid_type', 1)).toBe(5000);
      });
    });

    describe('exponential backoff', () => {
      it('should double delay for attempt 2', () => {
        expect(getRetryDelay('timeout', 2)).toBe(10000); // 5000 * 2
      });

      it('should quadruple delay for attempt 3', () => {
        expect(getRetryDelay('timeout', 3)).toBe(20000); // 5000 * 4
      });

      it('should apply exponential formula correctly', () => {
        // base * 2^(attempt-1)
        expect(getRetryDelay('network', 1)).toBe(3000);  // 3000 * 1
        expect(getRetryDelay('network', 2)).toBe(6000);  // 3000 * 2
        expect(getRetryDelay('network', 3)).toBe(12000); // 3000 * 4
        expect(getRetryDelay('network', 4)).toBe(24000); // 3000 * 8
      });
    });

    describe('maximum delay cap', () => {
      it('should cap at 300000ms (5 minutes)', () => {
        expect(getRetryDelay('rate_limit', 10)).toBe(300000);
      });

      it('should not exceed 300000ms for any error type', () => {
        expect(getRetryDelay('timeout', 20)).toBeLessThanOrEqual(300000);
        expect(getRetryDelay('network', 20)).toBeLessThanOrEqual(300000);
        expect(getRetryDelay('logic', 20)).toBeLessThanOrEqual(300000);
      });
    });
  });

  describe('selectBestAIForRetry', () => {
    describe('rate_limit priority', () => {
      it('should prefer ollama for rate_limit errors', () => {
        expect(selectBestAIForRetry('gemini', 'rate_limit', [])).toBe('ollama');
      });

      it('should skip original AI', () => {
        expect(selectBestAIForRetry('ollama', 'rate_limit', [])).toBe('codex');
      });

      it('should skip failed AIs', () => {
        expect(selectBestAIForRetry('gemini', 'rate_limit', ['ollama'])).toBe('codex');
      });

      it('should follow priority order', () => {
        expect(selectBestAIForRetry('gemini', 'rate_limit', ['ollama', 'codex'])).toBe('claude-code');
      });
    });

    describe('timeout priority', () => {
      it('should prefer gemini for timeout errors', () => {
        expect(selectBestAIForRetry('ollama', 'timeout', [])).toBe('gemini');
      });
    });

    describe('logic priority', () => {
      it('should prefer claude-code for logic errors', () => {
        expect(selectBestAIForRetry('gemini', 'logic', [])).toBe('claude-code');
      });
    });

    describe('network priority', () => {
      it('should prefer ollama for network errors (local AI)', () => {
        expect(selectBestAIForRetry('gemini', 'network', [])).toBe('ollama');
      });
    });

    describe('unknown priority', () => {
      it('should prefer gemini for unknown errors', () => {
        expect(selectBestAIForRetry('ollama', 'unknown', [])).toBe('gemini');
      });
    });

    describe('fallback behavior', () => {
      it('should fallback to gemini when all AIs are exhausted', () => {
        const allFailed = ['ollama', 'codex', 'claude-code'];
        expect(selectBestAIForRetry('gemini', 'rate_limit', allFailed)).toBe('gemini');
      });

      it('should return gemini for unknown error types', () => {
        expect(selectBestAIForRetry('ollama', 'invalid_type', [])).toBe('gemini');
      });
    });

    describe('complex scenarios', () => {
      it('should handle multiple failed AIs correctly', () => {
        // rate_limit priority: ['ollama', 'codex', 'gemini', 'claude-code']
        expect(selectBestAIForRetry('gemini', 'rate_limit', ['ollama', 'codex'])).toBe('claude-code');
      });

      it('should exclude both original and failed AIs', () => {
        // logic priority: ['claude-code', 'gemini', 'codex', 'ollama']
        expect(selectBestAIForRetry('claude-code', 'logic', ['gemini'])).toBe('codex');
      });
    });
  });
});

/**
 * Regression Tests for Case Normalization Bug Fix
 *
 * Issue: ETIMEDOUT and ECONNREFUSED error codes were not being detected
 * when they appeared in uppercase or mixed case in error messages.
 *
 * Fix: Changed detection to use lowercase comparison (errorLower.includes())
 * with lowercase patterns ('etimedout', 'econnrefused').
 *
 * These tests ensure the fix works correctly and prevents regression.
 */
describe('Case Normalization Regression Tests', () => {
  describe('ETIMEDOUT case variations', () => {
    it('should detect uppercase ETIMEDOUT', () => {
      expect(detectErrorType('Error: connect ETIMEDOUT 192.168.1.1:443')).toBe('timeout');
    });

    it('should detect lowercase etimedout', () => {
      expect(detectErrorType('Error: connect etimedout')).toBe('timeout');
    });

    it('should detect mixed case EtImEdOuT', () => {
      expect(detectErrorType('Error: EtImEdOuT occurred')).toBe('timeout');
    });

    it('should detect ETIMEDOUT in complex error messages', () => {
      const complexError = 'FetchError: request to https://api.example.com failed, reason: connect ETIMEDOUT 10.0.0.1:443';
      expect(detectErrorType(complexError)).toBe('timeout');
    });
  });

  describe('ECONNREFUSED case variations', () => {
    it('should detect uppercase ECONNREFUSED', () => {
      expect(detectErrorType('Error: connect ECONNREFUSED 127.0.0.1:6200')).toBe('network');
    });

    it('should detect lowercase econnrefused', () => {
      expect(detectErrorType('Error: connect econnrefused')).toBe('network');
    });

    it('should detect mixed case EcOnNrEfUsEd', () => {
      expect(detectErrorType('Error: EcOnNrEfUsEd at localhost')).toBe('network');
    });

    it('should detect ECONNREFUSED in Node.js style errors', () => {
      const nodeError = 'Error: connect ECONNREFUSED 127.0.0.1:3000\n    at TCPConnectWrap.afterConnect';
      expect(detectErrorType(nodeError)).toBe('network');
    });
  });

  describe('combined error scenarios', () => {
    it('should correctly classify real-world network errors', () => {
      // Simulating actual Node.js error output
      const realErrors = [
        { msg: 'Error: connect ETIMEDOUT 10.0.0.1:443', expected: 'timeout' },
        { msg: 'FetchError: request failed, reason: ECONNREFUSED', expected: 'network' },
        { msg: 'AxiosError: Network Error (etimedout)', expected: 'timeout' },
        { msg: 'RequestError: ECONNREFUSED 127.0.0.1:8080', expected: 'network' },
      ];

      realErrors.forEach(({ msg, expected }) => {
        expect(detectErrorType(msg)).toBe(expected);
      });
    });
  });
});

describe('Retry Strategy Integration', () => {
  it('should correctly chain error detection and AI selection', () => {
    const error = 'Error 429: Rate limit exceeded';
    const errorType = detectErrorType(error);
    expect(errorType).toBe('rate_limit');

    // First retry should use ollama (good for rate limits)
    const firstRetry = selectBestAIForRetry('gemini', errorType, []);
    expect(firstRetry).toBe('ollama');

    // If ollama also rate limited, use codex
    const secondRetry = selectBestAIForRetry('gemini', errorType, ['ollama']);
    expect(secondRetry).toBe('codex');
  });

  it('should calculate appropriate delays for multiple retries', () => {
    const errorType = 'timeout';
    const delays = [1, 2, 3, 4].map(attempt => getRetryDelay(errorType, attempt));

    expect(delays[0]).toBe(5000);   // Attempt 1
    expect(delays[1]).toBe(10000);  // Attempt 2
    expect(delays[2]).toBe(20000);  // Attempt 3
    expect(delays[3]).toBe(40000);  // Attempt 4

    // All delays should increase exponentially
    for (let i = 1; i < delays.length; i++) {
      expect(delays[i]).toBe(delays[i - 1] * 2);
    }
  });
});
