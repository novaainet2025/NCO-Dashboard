/**
 * Rate Limit Error Parser
 *
 * Parses various rate limit error messages to extract retry/cooldown times
 * Supports multiple formats from different AI providers
 */

export interface ParsedRateLimit {
  isRateLimit: boolean;
  retryAfterMs: number;
  originalMessage: string;
  parsedTime?: string;
}

// Legacy compatibility types/functions
export type RateLimitInfo = ParsedRateLimit;

export function extractRetryAfter(errorMessage: string): number {
  return parseRateLimitError(errorMessage).retryAfterMs;
}

export function parseRateLimitFromResponse(response: { response?: string; error?: string }): ParsedRateLimit {
  const message = response.error || response.response || '';
  if (!message) {
    return { isRateLimit: false, retryAfterMs: 0, originalMessage: '' };
  }
  return parseRateLimitError(message);
}

/**
 * Parse rate limit error messages and extract retry time
 * OPTIMIZED: Priority-ordered patterns with boundary conditions
 *
 * Supports formats:
 * - "Your quota will reset after 5m57s"
 * - "Your quota will reset after 1h51m33s"
 * - "Rate limit exceeded. Retry after 60 seconds"
 * - "Too many requests. Wait 5 minutes"
 */
export function parseRateLimitError(errorMessage: string): ParsedRateLimit {
  const errorLower = errorMessage.toLowerCase();

  // Rate limit detection patterns
  const rateLimitPatterns = [
    'quota_exceeded',
    'quota exceeded',
    'exhausted your capacity',
    'rate limit',
    'rate_limit',
    'ratelimit',
    'too many requests',
    '429',
    'exceeded your limit',
    'no quota',
    'limit reached',
    'resource_exhausted',
    'quota will reset'
  ];

  const isRateLimit = rateLimitPatterns.some(pattern =>
    errorLower.includes(pattern)
  );

  if (!isRateLimit) {
    return {
      isRateLimit: false,
      retryAfterMs: 0,
      originalMessage: errorMessage
    };
  }

  // Default: 5 minutes
  let retryAfterMs = 5 * 60 * 1000;
  let parsedTime: string | undefined;
  let matched = false;

  // =========================================
  // PRIORITY-ORDERED PATTERNS (most specific first)
  // =========================================

  // Pattern 1 (HIGHEST PRIORITY): Full time format "reset after 1h51m33s"
  // Uses word boundary \b to prevent matching stray numbers
  const fullTimeMatch = errorMessage.match(/reset\s+after\s+(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i);
  if (fullTimeMatch && (fullTimeMatch[1] || fullTimeMatch[2] || fullTimeMatch[3])) {
    const hours = fullTimeMatch[1] ? parseInt(fullTimeMatch[1]) : 0;
    const minutes = fullTimeMatch[2] ? parseInt(fullTimeMatch[2]) : 0;
    const seconds = fullTimeMatch[3] ? parseInt(fullTimeMatch[3]) : 0;
    if (hours > 0 || minutes > 0 || seconds > 0) {
      retryAfterMs = (hours * 3600 + minutes * 60 + seconds) * 1000;
      parsedTime = [
        hours > 0 ? `${hours}h` : '',
        minutes > 0 ? `${minutes}m` : '',
        seconds > 0 ? `${seconds}s` : ''
      ].filter(Boolean).join(' ');
      matched = true;
    }
  }

  // Pattern 2: "retry after N seconds/minutes/hours" with word boundaries
  if (!matched) {
    const retryAfterMatch = errorMessage.match(/retry\s+after\s+(\d+)\s*(second|minute|hour)s?\b/i);
    if (retryAfterMatch) {
      const value = parseInt(retryAfterMatch[1]);
      const unit = retryAfterMatch[2].toLowerCase();
      if (value > 0 && value < 86400) { // Sanity check: less than 24 hours
        if (unit === 'second') {
          retryAfterMs = value * 1000;
          parsedTime = `${value}s`;
        } else if (unit === 'minute') {
          retryAfterMs = value * 60 * 1000;
          parsedTime = `${value}m`;
        } else if (unit === 'hour') {
          retryAfterMs = value * 3600 * 1000;
          parsedTime = `${value}h`;
        }
        matched = true;
      }
    }
  }

  // Pattern 3: "wait N seconds/minutes/hours" with word boundaries
  if (!matched) {
    const waitMatch = errorMessage.match(/wait\s+(\d+)\s*(second|minute|hour)s?\b/i);
    if (waitMatch) {
      const value = parseInt(waitMatch[1]);
      const unit = waitMatch[2].toLowerCase();
      if (value > 0 && value < 86400) { // Sanity check
        if (unit === 'second') {
          retryAfterMs = value * 1000;
          parsedTime = `${value}s`;
        } else if (unit === 'minute') {
          retryAfterMs = value * 60 * 1000;
          parsedTime = `${value}m`;
        } else if (unit === 'hour') {
          retryAfterMs = value * 3600 * 1000;
          parsedTime = `${value}h`;
        }
        matched = true;
      }
    }
  }

  // Pattern 4: "in N seconds/minutes" (alternative format)
  if (!matched) {
    const inTimeMatch = errorMessage.match(/\bin\s+(\d+)\s*(second|minute|hour)s?\b/i);
    if (inTimeMatch) {
      const value = parseInt(inTimeMatch[1]);
      const unit = inTimeMatch[2].toLowerCase();
      if (value > 0 && value < 86400) {
        if (unit === 'second') {
          retryAfterMs = value * 1000;
          parsedTime = `${value}s`;
        } else if (unit === 'minute') {
          retryAfterMs = value * 60 * 1000;
          parsedTime = `${value}m`;
        } else if (unit === 'hour') {
          retryAfterMs = value * 3600 * 1000;
          parsedTime = `${value}h`;
        }
        matched = true;
      }
    }
  }

  // Pattern 5 (LOWEST PRIORITY): Standalone time format "5m57s"
  // Only match if preceded by whitespace or start, and not just random numbers
  if (!matched) {
    const standaloneMatch = errorMessage.match(/(?:^|\s)((\d{1,2})h)?\s*((\d{1,2})m)?\s*((\d{1,2})s)(?:\s|$|[.,])/i);
    if (standaloneMatch) {
      const hours = standaloneMatch[2] ? parseInt(standaloneMatch[2]) : 0;
      const minutes = standaloneMatch[4] ? parseInt(standaloneMatch[4]) : 0;
      const seconds = standaloneMatch[6] ? parseInt(standaloneMatch[6]) : 0;
      if ((hours > 0 || minutes > 0 || seconds > 0) && hours < 24 && minutes < 60 && seconds < 60) {
        retryAfterMs = (hours * 3600 + minutes * 60 + seconds) * 1000;
        parsedTime = [
          hours > 0 ? `${hours}h` : '',
          minutes > 0 ? `${minutes}m` : '',
          seconds > 0 ? `${seconds}s` : ''
        ].filter(Boolean).join(' ');
        matched = true;
      }
    }
  }

  return {
    isRateLimit: true,
    retryAfterMs,
    originalMessage: errorMessage,
    parsedTime
  };
}

/**
 * Format milliseconds to human-readable time
 */
export function formatRetryTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    const remainingMinutes = minutes % 60;
    const remainingSeconds = seconds % 60;
    return `${hours}h ${remainingMinutes}m ${remainingSeconds}s`;
  } else if (minutes > 0) {
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  } else {
    return `${seconds}s`;
  }
}

/**
 * Format retry time for display (short format)
 */
export function formatRetryTimeShort(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  } else if (minutes > 0) {
    return `${minutes}m`;
  } else {
    return `${seconds}s`;
  }
}
