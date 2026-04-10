/**
import { Check } from 'lucide-react';

 * NCO Core - Centralized Dependency Management
 *
 * Single source of truth for all NCO functionality.
 * Consolidates exports, configurations, and core utilities.
 *
 * Usage:
 *   import { ncoClient, commander, log, AI_PROVIDERS } from './nco-core';
 */

import { logger as coreLogger } from './logger';
import { ALL_AI_PROVIDERS } from '../types/ai-provider';
import type { AIProvider } from '../types/ai-provider';
import {
  AI_DISPLAY_NAMES as DISPLAY_NAMES_FROM_CONSTANTS,
  AI_ICONS,
  RATE_LIMIT_COOLDOWNS as COOLDOWNS_FROM_CONSTANTS,
} from './constants';

// ============================================================================
// Re-export Core Modules
// ============================================================================

// Client & API
export { ncoClient, type TaskResult, type TaskStatus } from './nco-client';
export type { AIProvider } from '../types/ai-provider';

// Commander System
export {
  getNCOCommander,
  initializeCommander,
  type CommanderConfig,
  type CollaborationResult,
  type ExecutionContext,
  type HealthStatus,
  type RecoveryEvent,
  type VerificationResult,
  type SystemHealth,
} from './nco-commander';

// Orchestrator
export {
  getAIOrchestrator,
  type AIAgent,
  type OrchestratorTask,
  type CollaborationMode,
  type OrchestratorRole,
  type Tool,
  type ToolCall,
  type ToolResult,
  AVAILABLE_TOOLS,
} from './ai-orchestrator';

// Logging System
export {
  logger,
  log,
  createLogger,
  type LogLevel,
  type LogEntry,
  type LoggerConfig,
} from './logger';

// Shutdown Handler
export {
  shutdownManager,
  registerCleanup,
  unregisterCleanup,
  gracefulShutdown,
  type CleanupFunction,
  type ShutdownConfig,
} from './shutdown-handler';

// Rate Limiting
export {
  parseRateLimitFromResponse,
  extractRetryAfter,
  type RateLimitInfo,
} from './rate-limit-parser';
export { rateLimitStorage, type RateLimitRecord } from './rate-limit-storage';

// Issue Logging
export { issueLogger, type IssueEntry } from './issue-logger';

// ============================================================================
// Constants (Re-exported from centralized sources)
// ============================================================================

/**
 * All available AI providers
 * @see src/types/ai-provider.ts - Single source of truth
 */
export const AI_PROVIDERS = ALL_AI_PROVIDERS;

/**
 * AI provider display names
 * @see src/lib/constants.ts - Centralized constants
 */
export const AI_DISPLAY_NAMES = DISPLAY_NAMES_FROM_CONSTANTS;

/** AI provider abbreviations */
export const AI_ABBREVIATIONS: Record<AIProvider, string> = {
  'gemini': 'Gem',
  'gemini-api': 'GemAPI',
  'codex': 'Cdx',
  'ollama': 'Oll',
  'claude-code': 'Cla',
  'copilot': 'Cop',
  'cursor-agent': 'Cur',
  'aider': 'Aid',
  'opencode': 'Opn',
};

/** NCO API endpoints */
export const NCO_ENDPOINTS = {
  API_BASE: 'http://localhost:6200',
  WS_BASE: 'ws://localhost:6201',
  HEALTH: '/health',
  TASKS: '/api/tasks',
  CHAT: '/api/chat',
  CHAT_STREAM: '/api/chat/stream',
  DAEMONS: '/api/daemons',
  RATE_LIMITS: '/api/rate-limits',
  PROVIDERS: '/api/providers',
} as const;

/** Default timeouts (ms) */
export const TIMEOUTS = {
  API_REQUEST: 30000,
  TASK_EXECUTION: 120000,
  HEALTH_CHECK: 5000,
  WEBSOCKET_CONNECT: 10000,
  STREAMING: 60000,
} as const;

/**
 * Rate limit cooldowns (ms)
 * @see src/lib/constants.ts - Centralized constants
 */
export const RATE_LIMIT_COOLDOWNS = COOLDOWNS_FROM_CONSTANTS;

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if NCO API is available
 */
export async function checkNCOHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${NCO_ENDPOINTS.API_BASE}${NCO_ENDPOINTS.HEALTH}`, {
      signal: AbortSignal.timeout(TIMEOUTS.HEALTH_CHECK),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Get provider by abbreviation
 */
export function getProviderByAbbreviation(abbr: string): string | undefined {
  const entries = Object.entries(AI_ABBREVIATIONS);
  const found = entries.find(([, v]) => v.toLowerCase() === abbr.toLowerCase());
  return found?.[0];
}

/**
 * Format AI provider name for display
 */
export function formatProviderName(provider: string): string {
  return AI_DISPLAY_NAMES[provider] || provider;
}

/**
 * Check if provider is valid
 */
export function isValidProvider(provider: string): provider is (typeof AI_PROVIDERS)[number] {
  return AI_PROVIDERS.includes(provider as (typeof AI_PROVIDERS)[number]);
}

/**
 * Generate unique ID
 */
export function generateId(prefix = 'nco'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Safe JSON parse with fallback
 */
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}

/**
 * Delay utility
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelay = 1000
): Promise<T> {
  let lastError: Error | undefined;

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (i < maxRetries - 1) {
        await delay(baseDelay * Math.pow(2, i));
      }
    }
  }

  throw lastError || new Error('Max retries exceeded');
}

/**
 * Format duration for display
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

/**
 * Truncate text with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

// ============================================================================
// Initialization Helper
// ============================================================================

let _initialized = false;

/**
 * Initialize NCO Core systems
 */
export async function initializeNCO(
  options: {
    enableAutoRecovery?: boolean;
    enableVerification?: boolean;
    logLevel?: 'debug' | 'info' | 'warn' | 'error';
  } = {}
): Promise<void> {
  if (_initialized) {
    coreLogger.warn('NCO Core already initialized');
    return;
  }

  coreLogger.info('Initializing NCO Core systems');

  // Initialize Commander
  const { initializeCommander } = await import('./nco-commander');
  await initializeCommander({
    enableAutoRecovery: options.enableAutoRecovery ?? true,
    enableVerification: options.enableVerification ?? true,
    logLevel: options.logLevel ?? 'info',
  });

  // Check NCO API health
  const healthy = await checkNCOHealth();
  if (!healthy) {
    coreLogger.warn('NCO API not available - some features may not work');
  }

  _initialized = true;
  coreLogger.info('NCO Core initialization complete');
}

/**
 * Check if NCO is initialized
 */
export function isNCOInitialized(): boolean {
  return _initialized;
}

// ============================================================================
// Default Export
// ============================================================================

export default {
  // Core modules
  ncoClient: () => import('./nco-client').then((m) => m.ncoClient),
  commander: () => import('./nco-commander').then((m) => m.getNCOCommander()),
  orchestrator: () => import('./ai-orchestrator').then((m) => m.getAIOrchestrator()),

  // Constants
  AI_PROVIDERS,
  AI_DISPLAY_NAMES,
  NCO_ENDPOINTS,
  TIMEOUTS,

  // Utilities
  checkNCOHealth,
  formatProviderName,
  generateId,
  delay,
  retryWithBackoff,

  // Initialization
  initialize: initializeNCO,
  isInitialized: isNCOInitialized,
};
