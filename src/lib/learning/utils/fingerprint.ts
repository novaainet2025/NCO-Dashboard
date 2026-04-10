/**
import { Check, Hash, Network, Replace } from 'lucide-react';

 * Error Fingerprinting Utilities
 *
 * Generates unique fingerprints for errors to identify similar errors
 * across occurrences.
 *
 * @module learning/utils/fingerprint
 */

import type { AIProvider, ErrorCategory } from '../types';

/**
 * Error input for fingerprinting
 */
interface ErrorInput {
  type?: string;
  code?: string;
  message: string;
  provider: AIProvider;
}

/**
 * Prompt input for fingerprinting
 */
interface PromptInput {
  prompt: string;
  taskType: string;
}

/**
 * Simple hash function (FNV-1a variant)
 * Used for generating consistent fingerprints
 */
function fnv1aHash(str: string): string {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash * 16777619) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/**
 * Normalize error message by removing variable parts
 */
function normalizeErrorMessage(message: string): string {
  return message
    // Replace numbers with placeholder
    .replace(/\d+/g, 'N')
    // Replace hex strings (8+ chars)
    .replace(/[a-f0-9]{8,}/gi, 'H')
    // Replace quoted strings
    .replace(/['"][^'"]*['"]/g, 'S')
    // Replace UUIDs
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, 'UUID')
    // Replace URLs
    .replace(/https?:\/\/[^\s]+/gi, 'URL')
    // Replace file paths
    .replace(/\/[\w\-./]+/g, 'PATH')
    // Replace timestamps
    .replace(/\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}/g, 'TIMESTAMP')
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    // Lowercase
    .toLowerCase()
    // Trim
    .trim();
}

/**
 * Generate fingerprint for an error
 *
 * Used to identify similar errors across occurrences
 */
export function generateErrorFingerprint(error: ErrorInput): string {
  // Normalize message
  const normalizedMessage = normalizeErrorMessage(error.message);

  // Create fingerprint components
  const components = [
    error.type || 'unknown-type',
    error.code || 'no-code',
    normalizedMessage.slice(0, 100),
    error.provider,
  ];

  // Hash components
  const combined = components.join('|');
  return `err_${fnv1aHash(combined)}`;
}

/**
 * Generate fingerprint for a prompt
 *
 * Used to identify similar prompts
 */
export function generatePromptFingerprint(input: PromptInput): string {
  // Normalize prompt
  const normalizedPrompt = input.prompt
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim()
    .slice(0, 200);

  const components = [
    input.taskType,
    normalizedPrompt,
  ];

  const combined = components.join('|');
  return `prm_${fnv1aHash(combined)}`;
}

/**
 * Generate unique ID with prefix
 */
export function generateId(prefix: string): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${prefix}_${timestamp}${random}`;
}

/**
 * Classify error into a category
 */
export function classifyError(error: { type?: string; code?: string; message: string }): {
  category: ErrorCategory;
  severity: 'low' | 'medium' | 'high' | 'critical';
  isRecoverable: boolean;
  suggestedAction: string | null;
} {
  const message = error.message.toLowerCase();
  const code = error.code?.toLowerCase() || '';
  const type = error.type?.toLowerCase() || '';

  // Rate limit errors
  if (
    message.includes('rate limit') ||
    message.includes('quota') ||
    message.includes('too many requests') ||
    code === '429' ||
    type.includes('rate')
  ) {
    return {
      category: 'rate_limit',
      severity: 'medium',
      isRecoverable: true,
      suggestedAction: 'Wait for rate limit cooldown and retry',
    };
  }

  // Quota exceeded
  if (message.includes('quota exceeded') || message.includes('limit exceeded')) {
    return {
      category: 'quota_exceeded',
      severity: 'high',
      isRecoverable: false,
      suggestedAction: 'Check quota limits and consider upgrading plan',
    };
  }

  // Authentication errors
  if (
    message.includes('auth') ||
    message.includes('token') ||
    message.includes('api key') ||
    message.includes('unauthorized') ||
    message.includes('forbidden') ||
    code === '401' ||
    code === '403'
  ) {
    return {
      category: 'authentication',
      severity: 'critical',
      isRecoverable: false,
      suggestedAction: 'Verify API credentials and permissions',
    };
  }

  // Network errors
  if (
    message.includes('network') ||
    message.includes('connection') ||
    message.includes('econnrefused') ||
    message.includes('enotfound') ||
    message.includes('dns')
  ) {
    return {
      category: 'network',
      severity: 'high',
      isRecoverable: true,
      suggestedAction: 'Check network connectivity and retry',
    };
  }

  // Timeout errors
  if (
    message.includes('timeout') ||
    message.includes('timed out') ||
    code === 'etimedout'
  ) {
    return {
      category: 'timeout',
      severity: 'medium',
      isRecoverable: true,
      suggestedAction: 'Increase timeout or retry with smaller input',
    };
  }

  // Validation errors
  if (
    message.includes('validation') ||
    message.includes('invalid') ||
    message.includes('malformed') ||
    code === '400'
  ) {
    return {
      category: 'validation',
      severity: 'medium',
      isRecoverable: false,
      suggestedAction: 'Check input parameters and fix validation errors',
    };
  }

  // Model errors
  if (
    message.includes('model') ||
    message.includes('not found') ||
    message.includes('deprecated')
  ) {
    return {
      category: 'model_error',
      severity: 'high',
      isRecoverable: false,
      suggestedAction: 'Check model availability and use alternative model',
    };
  }

  // Context length errors
  if (
    message.includes('context') ||
    message.includes('token limit') ||
    message.includes('too long') ||
    message.includes('maximum')
  ) {
    return {
      category: 'context_length',
      severity: 'medium',
      isRecoverable: false,
      suggestedAction: 'Reduce input size or use model with larger context',
    };
  }

  // Content filter errors
  if (
    message.includes('content') ||
    message.includes('filter') ||
    message.includes('blocked') ||
    message.includes('policy')
  ) {
    return {
      category: 'content_filter',
      severity: 'medium',
      isRecoverable: false,
      suggestedAction: 'Review content and modify to comply with policies',
    };
  }

  // Service unavailable
  if (
    message.includes('unavailable') ||
    message.includes('maintenance') ||
    message.includes('overloaded') ||
    code === '503' ||
    code === '502'
  ) {
    return {
      category: 'service_unavailable',
      severity: 'high',
      isRecoverable: true,
      suggestedAction: 'Wait for service recovery and retry',
    };
  }

  // Unknown
  return {
    category: 'unknown',
    severity: 'medium',
    isRecoverable: true,
    suggestedAction: null,
  };
}

/**
 * Extract keywords from error message
 */
export function extractErrorKeywords(message: string): string[] {
  const normalized = message.toLowerCase();

  // Common error keywords
  const keywords: string[] = [];

  // Check for specific patterns
  const patterns: Array<{ regex: RegExp; keyword: string }> = [
    { regex: /rate\s*limit/i, keyword: 'rate-limit' },
    { regex: /quota/i, keyword: 'quota' },
    { regex: /timeout/i, keyword: 'timeout' },
    { regex: /auth/i, keyword: 'auth' },
    { regex: /token/i, keyword: 'token' },
    { regex: /network/i, keyword: 'network' },
    { regex: /connection/i, keyword: 'connection' },
    { regex: /model/i, keyword: 'model' },
    { regex: /context/i, keyword: 'context' },
    { regex: /invalid/i, keyword: 'invalid' },
    { regex: /failed/i, keyword: 'failed' },
    { regex: /error/i, keyword: 'error' },
    { regex: /exception/i, keyword: 'exception' },
    { regex: /unavailable/i, keyword: 'unavailable' },
    { regex: /blocked/i, keyword: 'blocked' },
    { regex: /denied/i, keyword: 'denied' },
    { regex: /permission/i, keyword: 'permission' },
  ];

  for (const { regex, keyword } of patterns) {
    if (regex.test(normalized)) {
      keywords.push(keyword);
    }
  }

  return Array.from(new Set(keywords));
}

/**
 * Calculate similarity between two fingerprints
 * Returns a value between 0 (no similarity) and 1 (identical)
 */
export function calculateFingerprintSimilarity(fp1: string, fp2: string): number {
  if (fp1 === fp2) return 1;
  if (!fp1 || !fp2) return 0;

  // Extract the hash part
  const hash1 = fp1.split('_')[1] || fp1;
  const hash2 = fp2.split('_')[1] || fp2;

  // Count matching characters
  let matches = 0;
  const len = Math.min(hash1.length, hash2.length);

  for (let i = 0; i < len; i++) {
    if (hash1[i] === hash2[i]) {
      matches++;
    }
  }

  return matches / Math.max(hash1.length, hash2.length);
}
