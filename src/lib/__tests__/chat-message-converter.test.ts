/**
 * Chat Message Converter Tests
 *
 * Tests for bidirectional conversion between ChatMessage and UnifiedMessage.
 */

import { describe, it, expect } from 'vitest';
import {
  chatMessageToUnified,
  unifiedToChatMessage,
  areMessagesEquivalent,
  batchChatToUnified,
  batchUnifiedToChat,
} from '../chat-message-converter';
import type { ChatMessage } from '@/types/sse-events';
import type { UnifiedMessage } from '@/stores/unified-chat-store';

describe('chatMessageToUnified', () => {
  it('converts basic ChatMessage to UnifiedMessage', () => {
    const chatMsg: ChatMessage = {
      id: 'msg-1',
      workspaceId: 'workspace-1',
      role: 'user',
      content: 'Hello world',
      timestamp: 1234567890,
    };

    const unified = chatMessageToUnified(chatMsg);

    expect(unified.id).toBe('msg-1');
    expect(unified.sessionId).toBe('workspace-1');
    expect(unified.role).toBe('user');
    expect(unified.content).toBe('Hello world');
    expect(unified.timestamp).toBe(1234567890);
  });

  it('converts ChatMessage with AI provider to UnifiedMessage', () => {
    const chatMsg: ChatMessage = {
      id: 'msg-2',
      workspaceId: 'workspace-1',
      role: 'assistant',
      content: 'AI response',
      ai: 'gemini',
      timestamp: 1234567890,
    };

    const unified = chatMessageToUnified(chatMsg);

    expect(unified.aiSource).toBe('gemini');
  });

  it('converts ChatMessage with metadata to UnifiedMessage', () => {
    const chatMsg: ChatMessage = {
      id: 'msg-3',
      workspaceId: 'workspace-1',
      role: 'assistant',
      content: 'Error occurred',
      timestamp: 1234567890,
      metadata: {
        isError: true,
        mode: 'parallel',
        isSummary: true,
      },
    };

    const unified = chatMessageToUnified(chatMsg);

    expect(unified.isError).toBe(true);
    expect(unified.orchestrationMode).toBe('parallel');
    expect(unified.isConsensus).toBe(true);
  });

  it('uses provided sessionId over workspaceId', () => {
    const chatMsg: ChatMessage = {
      id: 'msg-4',
      workspaceId: 'workspace-1',
      role: 'user',
      content: 'Test',
      timestamp: 1234567890,
    };

    const unified = chatMessageToUnified(chatMsg, 'session-2');

    expect(unified.sessionId).toBe('session-2');
  });
});

describe('unifiedToChatMessage', () => {
  it('converts basic UnifiedMessage to ChatMessage', () => {
    const unifiedMsg: UnifiedMessage = {
      id: 'msg-1',
      sessionId: 'session-1',
      role: 'user',
      content: 'Hello world',
      timestamp: 1234567890,
    };

    const chatMsg = unifiedToChatMessage(unifiedMsg);

    expect(chatMsg.id).toBe('msg-1');
    expect(chatMsg.workspaceId).toBe('session-1');
    expect(chatMsg.role).toBe('user');
    expect(chatMsg.content).toBe('Hello world');
    expect(chatMsg.timestamp).toBe(1234567890);
  });

  it('converts UnifiedMessage with AI provider to ChatMessage', () => {
    const unifiedMsg: UnifiedMessage = {
      id: 'msg-2',
      sessionId: 'session-1',
      role: 'assistant',
      content: 'AI response',
      timestamp: 1234567890,
      aiSource: 'codex',
    };

    const chatMsg = unifiedToChatMessage(unifiedMsg);

    expect(chatMsg.ai).toBe('codex');
    expect(chatMsg.metadata?.ai).toBe('codex');
  });

  it('converts system role to assistant role', () => {
    const unifiedMsg: UnifiedMessage = {
      id: 'msg-3',
      sessionId: 'session-1',
      role: 'system',
      content: 'System message',
      timestamp: 1234567890,
    };

    const chatMsg = unifiedToChatMessage(unifiedMsg);

    expect(chatMsg.role).toBe('assistant');
  });

  it('converts UnifiedMessage with orchestration fields to ChatMessage metadata', () => {
    const unifiedMsg: UnifiedMessage = {
      id: 'msg-4',
      sessionId: 'session-1',
      role: 'assistant',
      content: 'Consensus result',
      timestamp: 1234567890,
      isError: true,
      orchestrationMode: 'consensus',
      isConsensus: true,
      contributingAIs: ['gemini', 'codex'],
    };

    const chatMsg = unifiedToChatMessage(unifiedMsg);

    expect(chatMsg.metadata?.isError).toBe(true);
    expect(chatMsg.metadata?.mode).toBe('consensus');
    expect(chatMsg.metadata?.isSummary).toBe(true);
    expect((chatMsg.metadata as any)?.contributingAIs).toEqual(['gemini', 'codex']);
  });

  it('uses provided workspaceId over sessionId', () => {
    const unifiedMsg: UnifiedMessage = {
      id: 'msg-5',
      sessionId: 'session-1',
      role: 'user',
      content: 'Test',
      timestamp: 1234567890,
    };

    const chatMsg = unifiedToChatMessage(unifiedMsg, 'workspace-2');

    expect(chatMsg.workspaceId).toBe('workspace-2');
  });
});

describe('areMessagesEquivalent', () => {
  it('returns true for messages with same ID and content', () => {
    const msg1: ChatMessage = {
      id: 'msg-1',
      workspaceId: 'workspace-1',
      role: 'user',
      content: 'Hello',
      timestamp: 1234567890,
    };

    const msg2: UnifiedMessage = {
      id: 'msg-1',
      sessionId: 'session-1',
      role: 'user',
      content: 'Hello',
      timestamp: 1234567890,
    };

    expect(areMessagesEquivalent(msg1, msg2)).toBe(true);
  });

  it('returns false for messages with different IDs', () => {
    const msg1: ChatMessage = {
      id: 'msg-1',
      workspaceId: 'workspace-1',
      role: 'user',
      content: 'Hello',
      timestamp: 1234567890,
    };

    const msg2: UnifiedMessage = {
      id: 'msg-2',
      sessionId: 'session-1',
      role: 'user',
      content: 'Hello',
      timestamp: 1234567890,
    };

    expect(areMessagesEquivalent(msg1, msg2)).toBe(false);
  });

  it('returns false for messages with different content', () => {
    const msg1: ChatMessage = {
      id: 'msg-1',
      workspaceId: 'workspace-1',
      role: 'user',
      content: 'Hello',
      timestamp: 1234567890,
    };

    const msg2: UnifiedMessage = {
      id: 'msg-1',
      sessionId: 'session-1',
      role: 'user',
      content: 'Goodbye',
      timestamp: 1234567890,
    };

    expect(areMessagesEquivalent(msg1, msg2)).toBe(false);
  });
});

describe('batch conversions', () => {
  it('converts array of ChatMessages to UnifiedMessages', () => {
    const chatMessages: ChatMessage[] = [
      {
        id: 'msg-1',
        workspaceId: 'workspace-1',
        role: 'user',
        content: 'First',
        timestamp: 1234567890,
      },
      {
        id: 'msg-2',
        workspaceId: 'workspace-1',
        role: 'assistant',
        content: 'Second',
        ai: 'gemini',
        timestamp: 1234567891,
      },
    ];

    const unified = batchChatToUnified(chatMessages, 'session-1');

    expect(unified).toHaveLength(2);
    expect(unified[0].sessionId).toBe('session-1');
    expect(unified[1].aiSource).toBe('gemini');
  });

  it('converts array of UnifiedMessages to ChatMessages', () => {
    const unifiedMessages: UnifiedMessage[] = [
      {
        id: 'msg-1',
        sessionId: 'session-1',
        role: 'user',
        content: 'First',
        timestamp: 1234567890,
      },
      {
        id: 'msg-2',
        sessionId: 'session-1',
        role: 'assistant',
        content: 'Second',
        timestamp: 1234567891,
        aiSource: 'codex',
      },
    ];

    const chatMessages = batchUnifiedToChat(unifiedMessages, 'workspace-1');

    expect(chatMessages).toHaveLength(2);
    expect(chatMessages[0].workspaceId).toBe('workspace-1');
    expect(chatMessages[1].ai).toBe('codex');
  });
});

describe('round-trip conversions', () => {
  it('preserves basic message data through round-trip conversion', () => {
    const original: ChatMessage = {
      id: 'msg-1',
      workspaceId: 'workspace-1',
      role: 'user',
      content: 'Test message',
      timestamp: 1234567890,
    };

    const unified = chatMessageToUnified(original);
    const converted = unifiedToChatMessage(unified, 'workspace-1');

    expect(converted.id).toBe(original.id);
    expect(converted.content).toBe(original.content);
    expect(converted.role).toBe(original.role);
    expect(converted.timestamp).toBe(original.timestamp);
  });

  it('preserves AI provider through round-trip conversion', () => {
    const original: ChatMessage = {
      id: 'msg-1',
      workspaceId: 'workspace-1',
      role: 'assistant',
      content: 'AI response',
      ai: 'gemini',
      timestamp: 1234567890,
    };

    const unified = chatMessageToUnified(original);
    const converted = unifiedToChatMessage(unified, 'workspace-1');

    expect(converted.ai).toBe(original.ai);
  });

  it('preserves error state through round-trip conversion', () => {
    const original: ChatMessage = {
      id: 'msg-1',
      workspaceId: 'workspace-1',
      role: 'assistant',
      content: 'Error message',
      timestamp: 1234567890,
      metadata: {
        isError: true,
        mode: 'parallel',
      },
    };

    const unified = chatMessageToUnified(original);
    const converted = unifiedToChatMessage(unified, 'workspace-1');

    expect(converted.metadata?.isError).toBe(true);
    expect(converted.metadata?.mode).toBe('parallel');
  });
});
