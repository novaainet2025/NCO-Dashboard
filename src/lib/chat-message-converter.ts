/**
import { Check, Map, Store } from 'lucide-react';

 * Chat Message Converter
 *
 * Bidirectional conversion between ChatMessage (legacy) and UnifiedMessage (new).
 * Enables synchronization between chat-store and unified-chat-store.
 */

import type { ChatMessage, ChatMessageMetadata } from '../types/sse-events';
import type { UnifiedMessage, AIProvider } from '@/stores/unified-chat-store';

/**
 * Convert ChatMessage (legacy) to UnifiedMessage (new)
 *
 * Maps legacy format to new unified format with orchestration support.
 */
export function chatMessageToUnified(msg: ChatMessage, sessionId?: string): UnifiedMessage {
  // Extract metadata fields
  const metadata = msg.metadata || {};

  // Map ai field to AIProvider type
  const aiSource = msg.ai
    ? (msg.ai as AIProvider)
    : metadata.ai
    ? (metadata.ai as AIProvider)
    : undefined;

  // Build unified message
  const unified: UnifiedMessage = {
    id: msg.id,
    sessionId: sessionId || msg.workspaceId, // Use provided sessionId or fall back to workspaceId
    role: msg.role,
    content: msg.content,
    timestamp: msg.timestamp,
    aiSource,
  };

  // Map metadata fields to structured fields
  if (metadata.isError) {
    unified.isError = true;
    unified.errorMessage = msg.content;
  }

  if (metadata.mode) {
    // Map mode string to orchestration mode
    const modeMap: Record<string, UnifiedMessage['orchestrationMode']> = {
      'individual': 'individual',
      'parallel': 'parallel',
      'discussion': 'discussion',
      'consensus': 'consensus',
    };
    unified.orchestrationMode = modeMap[metadata.mode];
  }

  if (metadata.isSummary) {
    unified.isConsensus = true;
  }

  // Store original metadata for fields we don't explicitly map
  if (Object.keys(metadata).length > 0) {
    // Create a copy of metadata to avoid mutation
    const remainingMetadata = { ...metadata };

    // Remove fields we've already mapped
    delete remainingMetadata.ai;
    delete remainingMetadata.isError;
    delete remainingMetadata.mode;
    delete remainingMetadata.isSummary;

    // If there are remaining fields, store them in a comment or lose them
    // (UnifiedMessage doesn't have a generic metadata field)
  }

  return unified;
}

/**
 * Convert UnifiedMessage (new) to ChatMessage (legacy)
 *
 * Maps unified format back to legacy format for backwards compatibility.
 */
export function unifiedToChatMessage(msg: UnifiedMessage, workspaceId?: string): ChatMessage {
  // Build metadata from structured fields
  const metadata: ChatMessageMetadata = {};

  if (msg.aiSource) {
    metadata.ai = msg.aiSource;
  }

  if (msg.isError) {
    metadata.isError = true;
  }

  if (msg.orchestrationMode) {
    metadata.mode = msg.orchestrationMode;
  }

  if (msg.isConsensus) {
    metadata.isSummary = true;
  }

  if (msg.orchestrationPhase) {
    // Store as custom metadata field
    (metadata as any).orchestrationPhase = msg.orchestrationPhase;
  }

  if (msg.isGroupMessage) {
    (metadata as any).isGroupMessage = true;
    (metadata as any).groupId = msg.groupId;
    (metadata as any).groupType = msg.groupType;
  }

  if (msg.contributingAIs && msg.contributingAIs.length > 0) {
    (metadata as any).contributingAIs = msg.contributingAIs;
  }

  // Map role - filter out 'system' role as ChatMessage doesn't support it
  const role = msg.role === 'system' ? 'assistant' : msg.role;

  // Build chat message
  const chatMessage: ChatMessage = {
    id: msg.id,
    workspaceId: workspaceId || msg.sessionId, // Use provided workspaceId or fall back to sessionId
    role,
    content: msg.content,
    ai: msg.aiSource || null,
    timestamp: msg.timestamp,
    metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
  };

  return chatMessage;
}

/**
 * Check if two messages are equivalent (same ID and content)
 * Useful for deduplication during sync.
 */
export function areMessagesEquivalent(msg1: ChatMessage | UnifiedMessage, msg2: ChatMessage | UnifiedMessage): boolean {
  return msg1.id === msg2.id && msg1.content === msg2.content;
}

/**
 * Batch convert ChatMessages to UnifiedMessages
 */
export function batchChatToUnified(messages: ChatMessage[], sessionId?: string): UnifiedMessage[] {
  return messages.map(msg => chatMessageToUnified(msg, sessionId));
}

/**
 * Batch convert UnifiedMessages to ChatMessages
 */
export function batchUnifiedToChat(messages: UnifiedMessage[], workspaceId?: string): ChatMessage[] {
  return messages.map(msg => unifiedToChatMessage(msg, workspaceId));
}
