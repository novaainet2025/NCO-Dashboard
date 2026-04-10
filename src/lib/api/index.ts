/**
 * NCO Dashboard API Module
 *
 * 중앙화된 API 클라이언트 진입점
 * @module api
 */

// Core utilities
export {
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
  type FetchOptions,
  type APIResponse,
} from './core';

// Re-export main API from legacy location for backward compatibility
export { api } from '../api';

// Re-export types
export type { Result } from '../types/result';
export { APIError } from '../types/result';
