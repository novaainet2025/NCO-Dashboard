/**
 * Daemon Name Utilities
 *
 * Centralized utility functions for daemon name parsing and provider ID extraction.
 * Use these functions to ensure consistent daemon name handling across the codebase.
 *
 * IMPORTS CENTRALIZED DEFINITIONS from @/types/ai-provider.ts
 *
 * @module lib/daemon-utils
 */

import {
  type AIProvider,
  ALL_AI_PROVIDERS,
  AI_PROVIDER_DISPLAY_NAMES,
  AI_PROVIDER_SHORT_NAMES,
} from '../types/ai-provider';

/**
 * Mapping from daemon base names to provider IDs
 * This is necessary because PM2 process names don't match provider IDs:
 * - nco-claude-worker → claude-code (not claude)
 * - nco-cursor-worker → cursor-agent (not cursor)
 */
const DAEMON_TO_PROVIDER_MAP: Record<string, string> = {
  'claude': 'claude-code',
  'cursor': 'cursor-agent',
};

/**
 * List of valid AI provider IDs (9개 - OpenCode 포함)
 * RE-EXPORTED from ai-provider.ts for backwards compatibility
 */
export const AI_PROVIDER_IDS = ALL_AI_PROVIDERS;

export type AIProviderId = AIProvider;

/**
 * Extract provider ID from daemon name
 *
 * Converts daemon names to provider IDs:
 * - "nco-gemini-worker" → "gemini"
 * - "nco-claude-worker" → "claude-code"
 * - "nco-cursor-worker" → "cursor-agent"
 * - "ai-daemon-codex" → "codex"
 *
 * @param daemonName - The daemon name (e.g., "nco-gemini-worker")
 * @returns The provider ID (e.g., "gemini", "claude-code")
 */
export function extractProviderId(daemonName: string): string {
  const baseName = daemonName
    .replace('nco-', '')
    .replace('-worker', '')
    .replace('ai-daemon-', '')
    .replace('-daemon', '')
    .toLowerCase();

  return DAEMON_TO_PROVIDER_MAP[baseName] || baseName;
}

/**
 * Check if a daemon name corresponds to an AI worker
 *
 * @param daemonName - The daemon name to check
 * @returns true if the daemon is an AI worker, false otherwise
 */
export function isAIWorkerDaemon(daemonName: string): boolean {
  const providerId = extractProviderId(daemonName);
  return AI_PROVIDER_IDS.includes(providerId as AIProviderId);
}

/**
 * Format daemon name for display
 *
 * Converts daemon names to human-readable format:
 * - "nco-gemini-worker" → "Gemini"
 * - "nco-claude-worker" → "Claude Code"
 * - "nco-cursor-worker" → "Cursor Agent"
 *
 * USES CENTRALIZED AI_PROVIDER_DISPLAY_NAMES from ai-provider.ts
 *
 * @param daemonName - The daemon name or provider ID
 * @returns Formatted display name
 */
export function formatDaemonDisplayName(daemonName: string): string {
  const providerId = extractProviderId(daemonName) as AIProvider;

  // Use centralized display names
  return AI_PROVIDER_DISPLAY_NAMES[providerId] || providerId
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Get short display name (3 chars) for compact views
 *
 * USES CENTRALIZED AI_PROVIDER_SHORT_NAMES from ai-provider.ts
 * Matches CLI statusline format exactly (mixed case: Gem, Cla, etc.)
 *
 * @param daemonName - The daemon name or provider ID
 * @returns Short display name (e.g., "Gem", "Cla", "Cur")
 */
export function getShortDisplayName(daemonName: string): string {
  const providerId = extractProviderId(daemonName) as AIProvider;

  // Use centralized short names (matches CLI statusline)
  return AI_PROVIDER_SHORT_NAMES[providerId] || providerId.substring(0, 3);
}

/**
 * Convert provider ID back to daemon name
 *
 * @param providerId - The provider ID (e.g., "claude-code")
 * @returns The daemon name (e.g., "nco-claude-worker")
 */
export function providerIdToDaemonName(providerId: string): string {
  const reverseMap: Record<string, string> = {
    'claude-code': 'claude',
    'cursor-agent': 'cursor',
  };

  const baseName = reverseMap[providerId] || providerId;
  return `nco-${baseName}-worker`;
}
