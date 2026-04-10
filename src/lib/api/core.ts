/**
import { Check } from 'lucide-react';

 * API Core Utilities
 *
 * 중앙화된 API 요청 처리 및 에러 핸들링
 * @module api/core
 */

import type { Result } from '../types/result';
import { APIError } from '../types/result';
import { API_TIMEOUTS, API_RETRY_CONFIG } from '../constants';

// ============================================================================
// Constants
// ============================================================================

export const API_BASE = '/api';

// ============================================================================
// Types
// ============================================================================

export interface FetchOptions extends RequestInit {
  timeout?: number;
  retries?: number;
  retryDelay?: number;
}

export interface APIResponse<T> {
  data?: T;
  error?: string;
  message?: string;
  success?: boolean;
}

// ============================================================================
// Core Fetch Function
// ============================================================================

/**
 * Unified API fetch function with Result pattern
 */
export async function fetchAPI<T>(
  endpoint: string,
  options?: FetchOptions
): Promise<Result<T, APIError>> {
  const {
    timeout = API_TIMEOUTS.default,
    retries = 0,
    retryDelay = API_RETRY_CONFIG.baseDelay,
    ...fetchOptions
  } = options || {};

  let lastError: APIError | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      // Create abort controller for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(`${API_BASE}${endpoint}`, {
        headers: {
          'Content-Type': 'application/json',
          ...fetchOptions?.headers,
        },
        signal: controller.signal,
        ...fetchOptions,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorMessage = `API error: ${response.statusText}`;
        let errorData: unknown;

        try {
          errorData = await response.json();
          if (errorData && typeof errorData === 'object' && 'error' in errorData) {
            errorMessage = String(errorData.error);
          }
        } catch {
          // JSON parse failed - use default error message
        }

        lastError = new APIError(errorMessage, response.status, errorData);

        // Don't retry on 4xx errors (client errors)
        if (response.status >= 400 && response.status < 500) {
          break;
        }

        // Retry on 5xx errors
        if (attempt < retries) {
          await sleep(retryDelay * Math.pow(API_RETRY_CONFIG.backoffMultiplier, attempt));
          continue;
        }

        return {
          success: false,
          error: lastError,
          statusCode: response.status,
        };
      }

      const data: T = await response.json();
      return { success: true, data };

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        lastError = new APIError('Request timeout', 408);
      } else if (error instanceof TypeError && error.message === 'Failed to fetch') {
        lastError = new APIError('Network error: Unable to connect to server', 0);
      } else {
        lastError = error instanceof Error
          ? new APIError(error.message, 500, error)
          : new APIError(String(error), 500);
      }

      if (attempt < retries) {
        await sleep(retryDelay * Math.pow(API_RETRY_CONFIG.backoffMultiplier, attempt));
        continue;
      }
    }
  }

  return {
    success: false,
    error: lastError || new APIError('Unknown error', 500),
  };
}

/**
 * Simple fetch without Result pattern (for backward compatibility)
 */
export async function simpleFetch<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }

  return response.json();
}

// ============================================================================
// Query Params Builder
// ============================================================================

/**
 * Build URLSearchParams from object
 */
export function buildQueryParams(
  filters: Record<string, string | number | boolean | undefined | null>
): URLSearchParams {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  });
  return params;
}

/**
 * Build query string from object
 */
export function buildQueryString(
  filters: Record<string, string | number | boolean | undefined | null>
): string {
  const params = buildQueryParams(filters);
  const str = params.toString();
  return str ? `?${str}` : '';
}

// ============================================================================
// HTTP Method Helpers
// ============================================================================

export function get<T>(endpoint: string, options?: FetchOptions): Promise<Result<T, APIError>> {
  return fetchAPI<T>(endpoint, { ...options, method: 'GET' });
}

export function post<T>(
  endpoint: string,
  body?: unknown,
  options?: FetchOptions
): Promise<Result<T, APIError>> {
  return fetchAPI<T>(endpoint, {
    ...options,
    method: 'POST',
    body: body ? JSON.stringify(body) : undefined,
  });
}

export function put<T>(
  endpoint: string,
  body?: unknown,
  options?: FetchOptions
): Promise<Result<T, APIError>> {
  return fetchAPI<T>(endpoint, {
    ...options,
    method: 'PUT',
    body: body ? JSON.stringify(body) : undefined,
  });
}

export function patch<T>(
  endpoint: string,
  body?: unknown,
  options?: FetchOptions
): Promise<Result<T, APIError>> {
  return fetchAPI<T>(endpoint, {
    ...options,
    method: 'PATCH',
    body: body ? JSON.stringify(body) : undefined,
  });
}

export function del<T>(endpoint: string, options?: FetchOptions): Promise<Result<T, APIError>> {
  return fetchAPI<T>(endpoint, { ...options, method: 'DELETE' });
}

// ============================================================================
// Utilities
// ============================================================================

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Check if error is a rate limit error
 */
export function isRateLimitError(error: unknown): boolean {
  if (error instanceof APIError) {
    return error.statusCode === 429;
  }
  return false;
}

/**
 * Check if error is a network error
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof APIError) {
    return error.statusCode === 0;
  }
  return false;
}

/**
 * Check if error is a timeout error
 */
export function isTimeoutError(error: unknown): boolean {
  if (error instanceof APIError) {
    return error.statusCode === 408;
  }
  return false;
}

export default {
  API_BASE,
  fetchAPI,
  simpleFetch,
  buildQueryParams,
  buildQueryString,
  get,
  post,
  put,
  patch,
  del,
  isRateLimitError,
  isNetworkError,
  isTimeoutError,
};
