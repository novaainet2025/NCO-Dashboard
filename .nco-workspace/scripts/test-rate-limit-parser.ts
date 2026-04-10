#!/usr/bin/env tsx

/**
 * Rate Limit Parser Integration Test
 *
 * Tests the parser with real-world error messages from logs
 */

import { parseRateLimitError, formatRetryTime, formatRetryTimeShort } from '../../src/lib/rate-limit-parser';

const testCases = [
  // Gemini API errors from actual logs
  {
    name: "Gemini - 5m57s",
    error: "You have exhausted your capacity on this model. Your quota will reset after 5m57s.",
    expectedMs: (5 * 60 + 57) * 1000,
    expectedTime: "5m 57s"
  },
  {
    name: "Gemini - 1h51m33s",
    error: "Error when talking to Gemini API [API Error: You have exhausted your capacity on this model. Your quota will reset after 1h51m33s.]",
    expectedMs: (1 * 3600 + 51 * 60 + 33) * 1000,
    expectedTime: "1h 51m 33s"
  },
  {
    name: "Gemini - 2h31m4s",
    error: "CLI exited with code 1: Loaded cached credentials.\nError when talking to Gemini API Full report available at: /tmp/gemini-client-error-Turn.run-sendMessageStream-2025-12-01T05-48-46-969Z.json\n[API Error: You have exhausted your capacity on this model. Your quota will reset after 2h31m4s.]\nAn unexpected critical error occurred:[object Object]",
    expectedMs: (2 * 3600 + 31 * 60 + 4) * 1000,
    expectedTime: "2h 31m 4s"
  },
  {
    name: "Gemini - 6m37s",
    error: "Your quota will reset after 6m37s.",
    expectedMs: (6 * 60 + 37) * 1000,
    expectedTime: "6m 37s"
  },
  // Standard rate limit formats
  {
    name: "Standard - retry after 60 seconds",
    error: "Rate limit exceeded. Retry after 60 seconds.",
    expectedMs: 60 * 1000,
    expectedTime: "60s"
  },
  {
    name: "Standard - wait 5 minutes",
    error: "Too many requests. Please wait 5 minutes.",
    expectedMs: 5 * 60 * 1000,
    expectedTime: "5m"
  },
  {
    name: "HTTP 429",
    error: "HTTP 429: Too Many Requests",
    expectedMs: 5 * 60 * 1000, // Default
    expectedTime: undefined // Unparsed
  },
  // Non-rate-limit errors
  {
    name: "Network error (should not detect)",
    error: "Network connection failed",
    expectedMs: 0,
    expectedTime: undefined,
    shouldNotDetect: true
  },
  {
    name: "Validation error (should not detect)",
    error: "Invalid input: prompt too long",
    expectedMs: 0,
    expectedTime: undefined,
    shouldNotDetect: true
  }
];

console.log('🧪 Rate Limit Parser Integration Test\n');
console.log('=' .repeat(80) + '\n');

let passed = 0;
let failed = 0;

for (const testCase of testCases) {
  const result = parseRateLimitError(testCase.error);

  console.log(`📝 Test: ${testCase.name}`);
  console.log(`   Input: "${testCase.error.substring(0, 80)}${testCase.error.length > 80 ? '...' : ''}"`);

  if (testCase.shouldNotDetect) {
    if (!result.isRateLimit) {
      console.log(`   ✅ PASS - Correctly identified as non-rate-limit error`);
      passed++;
    } else {
      console.log(`   ❌ FAIL - Incorrectly detected as rate limit`);
      failed++;
    }
  } else {
    const errors = [];

    if (!result.isRateLimit) {
      errors.push('Not detected as rate limit');
    }

    if (result.retryAfterMs !== testCase.expectedMs) {
      errors.push(`Expected ${testCase.expectedMs}ms, got ${result.retryAfterMs}ms`);
    }

    if (testCase.expectedTime && result.parsedTime !== testCase.expectedTime) {
      errors.push(`Expected "${testCase.expectedTime}", got "${result.parsedTime}"`);
    }

    if (errors.length === 0) {
      console.log(`   ✅ PASS`);
      console.log(`      Detected: ${result.isRateLimit ? 'Yes' : 'No'}`);
      console.log(`      Retry After: ${result.retryAfterMs}ms (${formatRetryTime(result.retryAfterMs)})`);
      console.log(`      Parsed Time: ${result.parsedTime || 'N/A'}`);
      passed++;
    } else {
      console.log(`   ❌ FAIL`);
      errors.forEach(err => console.log(`      - ${err}`));
      console.log(`      Got: ${JSON.stringify(result, null, 2)}`);
      failed++;
    }
  }

  console.log('');
}

console.log('=' .repeat(80));
console.log(`\n📊 Results: ${passed} passed, ${failed} failed out of ${testCases.length} tests`);

if (failed === 0) {
  console.log('\n✅ All tests passed!');
  process.exit(0);
} else {
  console.log(`\n❌ ${failed} test(s) failed`);
  process.exit(1);
}
