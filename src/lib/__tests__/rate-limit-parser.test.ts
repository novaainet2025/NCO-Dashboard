/**
 * Rate Limit Parser Tests
 *
 * Tests the rate limit error message parser with real-world examples
 */

import { describe, it, expect } from 'vitest';
import { parseRateLimitError, formatRetryTime, formatRetryTimeShort } from '../rate-limit-parser';

describe('parseRateLimitError', () => {
  describe('Gemini API errors', () => {
    it('should parse "reset after 5m57s"', () => {
      const error =
        'You have exhausted your capacity on this model. Your quota will reset after 5m57s.';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(true);
      expect(result.retryAfterMs).toBe((5 * 60 + 57) * 1000); // 357 seconds
      expect(result.parsedTime).toBe('5m 57s');
    });

    it('should parse "reset after 1h51m33s"', () => {
      const error = 'Your quota will reset after 1h51m33s.';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(true);
      expect(result.retryAfterMs).toBe((1 * 3600 + 51 * 60 + 33) * 1000); // 6693 seconds
      expect(result.parsedTime).toBe('1h 51m 33s');
    });

    it('should parse "reset after 2h20m25s"', () => {
      const error =
        'Error when talking to Gemini API [API Error: You have exhausted your capacity on this model. Your quota will reset after 2h20m25s.]';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(true);
      expect(result.retryAfterMs).toBe((2 * 3600 + 20 * 60 + 25) * 1000);
      expect(result.parsedTime).toBe('2h 20m 25s');
    });

    it('should parse "reset after 6m37s"', () => {
      const error =
        'Loaded cached credentials.\nError when talking to Gemini API Full report available at: /tmp/gemini-client-error-Turn.run-sendMessageStream-2025-12-01T08-13-14-089Z.json\n[API Error: You have exhausted your capacity on this model. Your quota will reset after 6m37s.]\nAn unexpected critical error occurred:[object Object]';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(true);
      expect(result.retryAfterMs).toBe((6 * 60 + 37) * 1000);
      expect(result.parsedTime).toBe('6m 37s');
    });
  });

  describe('Standard rate limit errors', () => {
    it('should parse "retry after 60 seconds"', () => {
      const error = 'Rate limit exceeded. Retry after 60 seconds.';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(true);
      expect(result.retryAfterMs).toBe(60 * 1000);
      expect(result.parsedTime).toBe('60s');
    });

    it('should parse "wait 5 minutes"', () => {
      const error = 'Too many requests. Please wait 5 minutes.';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(true);
      expect(result.retryAfterMs).toBe(5 * 60 * 1000);
      expect(result.parsedTime).toBe('5m');
    });

    it('should parse "429 Too Many Requests"', () => {
      const error = 'HTTP 429: Too Many Requests';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(true);
      expect(result.retryAfterMs).toBeGreaterThan(0); // Default fallback
    });

    it('should parse "quota_exceeded"', () => {
      const error = 'quota_exceeded: API quota exceeded for this hour';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(true);
      expect(result.retryAfterMs).toBeGreaterThan(0);
    });

    it('should parse "resource_exhausted"', () => {
      const error = 'resource_exhausted: Resource has been exhausted';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(true);
      expect(result.retryAfterMs).toBeGreaterThan(0);
    });
  });

  describe('Non-rate-limit errors', () => {
    it('should not detect regular errors', () => {
      const error = 'Network connection failed';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(false);
      expect(result.retryAfterMs).toBe(0);
    });

    it('should not detect validation errors', () => {
      const error = 'Invalid input: prompt too long';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(false);
      expect(result.retryAfterMs).toBe(0);
    });

    it('should not detect authentication errors', () => {
      const error = 'Authentication failed: invalid API key';
      const result = parseRateLimitError(error);

      expect(result.isRateLimit).toBe(false);
      expect(result.retryAfterMs).toBe(0);
    });
  });
});

describe('formatRetryTime', () => {
  it('should format seconds', () => {
    expect(formatRetryTime(45 * 1000)).toBe('45s');
  });

  it('should format minutes and seconds', () => {
    expect(formatRetryTime((5 * 60 + 57) * 1000)).toBe('5m 57s');
  });

  it('should format hours, minutes, and seconds', () => {
    expect(formatRetryTime((1 * 3600 + 51 * 60 + 33) * 1000)).toBe('1h 51m 33s');
  });

  it('should handle zero', () => {
    expect(formatRetryTime(0)).toBe('0s');
  });
});

describe('formatRetryTimeShort', () => {
  it('should format seconds only', () => {
    expect(formatRetryTimeShort(45 * 1000)).toBe('45s');
  });

  it('should format minutes only', () => {
    expect(formatRetryTimeShort((5 * 60 + 57) * 1000)).toBe('5m');
  });

  it('should format hours and minutes', () => {
    expect(formatRetryTimeShort((1 * 3600 + 51 * 60 + 33) * 1000)).toBe('1h 51m');
  });

  it('should handle zero', () => {
    expect(formatRetryTimeShort(0)).toBe('0s');
  });
});
