/**
 * Session Memory Module
 *
 * Redis-backed session memory with enhanced features.
 */

// Enhanced Memory
export {
  EnhancedSessionMemory,
  createEnhancedMemory,
  DEFAULT_ENHANCED_CONFIG,
  type EnhancedMemoryConfig,
  type EnhancedMessage,
  type SessionSummary,
  type EnhancedSessionState,
} from './enhanced-memory';

// Re-export from parent for backwards compatibility
export * from '../session-memory';
