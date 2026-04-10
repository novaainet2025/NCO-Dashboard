/**
import { Import } from 'lucide-react';

 * Chat Types - SSE-based Real-time Chat
 *
 * SSEEvent types are now centralized in sse-events.ts
 */

// Re-export SSE types from centralized location
export type {
  ChatSSEEvent as SSEEvent,
  ChatSSEEventType,
  ChatMessage,
} from './sse-events';

// Import for local use
import type { ChatMessage as ImportedChatMessage } from './sse-events';

// Re-export ChatMessage interface for backwards compatibility
export interface ChatMessageLocal {
  id: string;
  workspaceId: string;
  role: 'user' | 'assistant';
  content: string;
  ai?: string | null;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface RateLimitInfo {
  // API format (snake_case from backend)
  limited_at?: number;
  retry_at?: number;
  error_code?: string;
  // Legacy format (for backwards compatibility)
  resetTime?: number;
  remaining?: number;
  limit?: number;
  resetIn?: number; // seconds
}

export interface AIInfo {
  id: string;
  name: string;
  status: string;
  isRunning: boolean;
  pid: string | null;
  queueSize: number;
  lastHeartbeat: number;
  isRateLimited: boolean;
  rateLimitInfo?: RateLimitInfo | null;
  color: string;
}

export interface ChatStats {
  totalMessages: number;
  userMessages: number;
  assistantMessages: number;
  aiCounts: Record<string, number>;
  lastMessageTime: number | null;
}

// SSEEvent is now re-exported from sse-events.ts (line 9)
// Local definition removed to prevent conflicts

export interface SendMessageRequest {
  workspace?: string;
  content: string;
  ai?: string;
}

export interface SendMessageResponse {
  success: boolean;
  message?: ImportedChatMessage;
  taskId?: string;
  ai?: string;
  error?: string;
}
