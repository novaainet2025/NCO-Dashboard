import { Check, Copy } from 'lucide-react';

import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AIName } from '../types/app';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Decode Base64 encoded task content
 */
export function decodeTaskContent(content: string): string {
  if (!content) return '';

  try {
    // Check if content is Base64 encoded
    const base64Regex = /^[A-Za-z0-9+/]*={0,2}$/;
    if (base64Regex.test(content)) {
      return atob(content);
    }
    return content;
  } catch (error) {
    // If decoding fails, return original content
    // [REMOVED] console.warn('Failed to decode content:', error);
    return content;
  }
}

/**
 * Copy text to clipboard
 */
export async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    // Fallback for older browsers
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}

/**
 * Format bytes to human-readable string
 */
export function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

/**
 * Truncate string with ellipsis
 */
export function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return `${str.substring(0, length)}...`;
}

/**
 * Debounce function
 * 
 * @template T - ?? ??
 * @param func - ????? ??
 * @param wait - ?? ?? (???)
 * @returns ????? ??
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return function executedFunction(...args: Parameters<T>) {
    const later = () => {
      timeout = null;
      func(...args);
    };

    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(later, wait);
  };
}

/**
 * Format duration in milliseconds to human-readable string
 */
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
  return `${(ms / 3600000).toFixed(1)}h`;
}

/**
 * Generate random ID
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Sleep/delay function
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Check if object is empty
 * 
 * @param obj - ??? ??
 * @returns ??? ????? true, ??? false
 */
export function isEmpty<T extends Record<string, unknown>>(
  obj: T | null | undefined
): boolean {
  if (!obj) return true;
  return Object.keys(obj).length === 0;
}

/**
 * Deep clone object
 */
export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

const LEGACY_AI_ALIASES: Record<string, AIName> = {
  // No legacy aliases - all AIs use standard names
};

const LEGACY_DISPLAY_OVERRIDES: Record<string, string> = {
  // No legacy display overrides
};

const VALID_AI_NAMES: AIName[] = [
  'gemini',
  'gemini-api',
  'codex',
  'ollama',
  'cursor-agent',
  'claude-code',
  'copilot',
  'aider',
  'message-monitor',
];

/**
 * Normalize an AI identifier to a supported AIName value.
 */
export function normalizeAIName(aiName: string): AIName {
  if (!aiName) return 'cursor-agent';

  const key = aiName.toLowerCase();

  if (LEGACY_AI_ALIASES[key]) {
    return LEGACY_AI_ALIASES[key];
  }

  if (VALID_AI_NAMES.includes(key as AIName)) {
    return key as AIName;
  }

  return 'cursor-agent';
}

/**
 * Return the display name for a given AI identifier.
 */
export function getAIDisplayName(aiName: string): string {
  if (!aiName) return aiName;
  const key = aiName.toLowerCase();
  if (LEGACY_DISPLAY_OVERRIDES[key]) {
    return LEGACY_DISPLAY_OVERRIDES[key];
  }
  return normalizeAIName(key);
}

const AI_DATA_ALIAS_MAP: Record<AIName, string[]> = {
  gemini: ['gemini'],
  'gemini-api': ['gemini-api'],
  codex: ['codex'],
  ollama: ['ollama'],
  'cursor-agent': ['cursor-agent'],
  'claude-code': ['claude-code'],
  copilot: ['copilot'],
  aider: ['aider'],
  'message-monitor': ['message-monitor'],
  'task-master': ['task-master'],
  opencode: ['opencode'],
};

/**
 * Safely read AI-keyed data from a record.
 */
export function getAIDataValue<T>(
  data: Record<string, T> | undefined,
  aiName: AIName
): T | undefined {
  if (!data) return undefined;

  const candidates = AI_DATA_ALIAS_MAP[aiName] ?? [aiName];

  for (const key of candidates) {
    if (key in data && data[key] !== undefined) {
      return data[key];
    }
  }

  return undefined;
}
