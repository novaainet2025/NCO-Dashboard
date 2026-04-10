/**
 * Performance Optimization Utilities
 *
 * Central export for all optimization utilities
 *
 * @module lib/optimization
 */

// Debounce and throttle utilities
export {
  debounce,
  throttle,
  useDebounce,
  useThrottle,
  useDebouncedValue,
} from './debounce';

// Shallow equality utilities
export {
  shallowEqual,
  shallowEqualArray,
  deepEqual,
  createPropsComparer,
  sameMembers,
} from './shallow-equal';

// Re-export optimized hooks
export {
  useOptimizedWebSocket,
  useDaemonStatusWebSocket,
  useTaskProgressWebSocket,
  useRateLimitWebSocket,
  type UseOptimizedWebSocketOptions,
  type UseOptimizedWebSocketReturn,
} from '../../hooks/useOptimizedWebSocket';
