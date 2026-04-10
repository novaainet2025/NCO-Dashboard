/**
 * Shared Hooks Library
 *
 * Phase 3: Common reusable React hooks for NCO Dashboard
 * Location: /mnt/d/NCO-Dashboard/src/hooks/shared/
 */

// Polling hook
export {
  usePollingData,
  type UsePollingDataOptions,
  type UsePollingDataReturn,
} from './usePollingData';

// SSE streaming hook
export {
  useSSEStream,
  type UseSSEStreamOptions,
  type UseSSEStreamReturn,
} from './useSSEStream';

// Filtering and searching hook
export {
  useFilteredData,
  type FilterConfig,
  type UseFilteredDataOptions,
  type UseFilteredDataReturn,
} from './useFilteredData';

// Task status monitoring hook
export {
  useTaskStatus,
  type UseTaskStatusOptions,
  type UseTaskStatusReturn,
} from './useTaskStatus';
