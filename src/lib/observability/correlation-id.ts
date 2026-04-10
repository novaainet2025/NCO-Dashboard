/**
 * Correlation ID Management
 * 
 * Generates and manages correlation IDs for request tracing across the application.
 * Correlation IDs help track requests through multiple services and components.
 */

const CORRELATION_ID_KEY = 'x-correlation-id';
const CORRELATION_ID_STORAGE_KEY = 'nco-correlation-id';

/**
 * Generate a unique correlation ID
 */
export function generateCorrelationId(): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 15);
  return `nco-${timestamp}-${random}`;
}

/**
 * Get current correlation ID from session storage or generate a new one
 */
export function getCorrelationId(): string {
  if (typeof window === 'undefined') {
    return generateCorrelationId();
  }

  try {
    const stored = sessionStorage.getItem(CORRELATION_ID_STORAGE_KEY);
    if (stored) {
      return stored;
    }

    const newId = generateCorrelationId();
    sessionStorage.setItem(CORRELATION_ID_STORAGE_KEY, newId);
    return newId;
  } catch {
    // Fallback if sessionStorage is unavailable
    return generateCorrelationId();
  }
}

/**
 * Set a correlation ID (useful for restoring from server response)
 */
export function setCorrelationId(id: string): void {
  if (typeof window === 'undefined') return;

  try {
    sessionStorage.setItem(CORRELATION_ID_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Get correlation ID header name
 */
export function getCorrelationIdHeader(): string {
  return CORRELATION_ID_KEY;
}

/**
 * Extract correlation ID from headers
 */
export function extractCorrelationId(headers: Headers | Record<string, string>): string | null {
  if (headers instanceof Headers) {
    return headers.get(CORRELATION_ID_KEY) || headers.get(CORRELATION_ID_KEY.toLowerCase());
  }
  return headers[CORRELATION_ID_KEY] || headers[CORRELATION_ID_KEY.toLowerCase()] || null;
}
