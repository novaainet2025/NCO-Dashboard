/**
 * UnifiedChatView - Claude Code / Cursor style unified chat interface
 * Phase 3: Mode Unification - Consistent UX across all 6 modes
 *
 * Features:
 * - Unified AI selector for all modes
 * - Consistent message rendering
 * - Mode-specific behavior with shared state
 * - Real-time streaming support
 * - Rate limit visualization
 */

import React, { memo, useCallback, useRef, useEffect, useState, useMemo } from 'react';
import {
  Send,
  Loader2,
  XCircle,
  AlertCircle,
  Bot,
  User,
  Zap,
  MessageSquare,
  Target,
  GitBranch,
  Users,
  RefreshCw,
  Check,
} from 'lucide-react';
import { useModeController, ChatMode, MODE_CONFIGS, AIHealthStatus } from '@/hooks/useModeController';
import { UnifiedAISelector } from './shared/UnifiedAISelector';
import StreamingCodeBlock from './StreamingCodeBlock';
import type { AIProvider } from '@/lib/nco-client';
import type { AIInfo, ChatMessage } from '@/types/chat';

// ============================================================================
// Types
// ============================================================================

export interface UnifiedChatViewProps {
  initialMode?: ChatMode;
  availableAIs: AIInfo[];
  onModeChange?: (mode: ChatMode) => void;
  onClose?: () => void;
  className?: string;
}

interface ParsedMessage {
  type: 'text' | 'code';
  content: string;
  language?: string;
}

// ============================================================================
// Mode Icon Mapping
// ============================================================================

const MODE_ICONS: Record<ChatMode, React.ReactNode> = {
  individual: <User className="h-4 w-4" />,
  parallel: <Zap className="h-4 w-4" />,
  discussion: <MessageSquare className="h-4 w-4" />,
  consensus: <Target className="h-4 w-4" />,
  delegation: <GitBranch className="h-4 w-4" />,
  agent: <Bot className="h-4 w-4" />,
  unified: <Users className="h-4 w-4" />,
};

const MODE_COLORS: Record<ChatMode, string> = {
  individual: 'text-blue-500',
  parallel: 'text-purple-500',
  discussion: 'text-green-500',
  consensus: 'text-amber-500',
  delegation: 'text-cyan-500',
  agent: 'text-rose-500',
  unified: 'text-purple-500',
};

// ============================================================================
// Message Parser (extract code blocks)
// ============================================================================

function parseMessageContent(content: string): ParsedMessage[] {
  const parts: ParsedMessage[] = [];
  const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    // Add text before code block
    if (match.index > lastIndex) {
      const text = content.slice(lastIndex, match.index).trim();
      if (text) {
        parts.push({ type: 'text', content: text });
      }
    }

    // Add code block
    parts.push({
      type: 'code',
      language: match[1] || 'plaintext',
      content: match[2].trim(),
    });

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (lastIndex < content.length) {
    const text = content.slice(lastIndex).trim();
    if (text) {
      parts.push({ type: 'text', content: text });
    }
  }

  // If no parts found, return entire content as text
  if (parts.length === 0) {
    parts.push({ type: 'text', content });
  }

  return parts;
}

// ============================================================================
// Message Bubble Component
// ============================================================================

const MessageBubble = memo(function MessageBubble({
  message,
  isStreaming = false,
}: {
  message: ChatMessage;
  isStreaming?: boolean;
}) {
  const isUser = message.role === 'user';
  const parsedContent = parseMessageContent(message.content);

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted border border-border/50'
        }`}
      >
        {/* AI indicator for assistant messages */}
        {!isUser && message.ai && (
          <div className="flex items-center gap-2 mb-2 text-xs text-muted-foreground">
            <Bot className="h-3 w-3" />
            <span className="font-medium">{message.ai}</span>
            {isStreaming && (
              <span className="flex items-center gap-1 text-primary">
                <Loader2 className="h-3 w-3 animate-spin" />
                Streaming...
              </span>
            )}
          </div>
        )}

        {/* Message content */}
        <div className="space-y-3">
          {parsedContent.map((part, index) => (
            <div key={index}>
              {part.type === 'text' ? (
                <p className="text-sm whitespace-pre-wrap leading-relaxed">
                  {part.content}
                </p>
              ) : (
                <StreamingCodeBlock
                  code={part.content}
                  language={part.language || 'plaintext'}
                  isStreaming={isStreaming}
                />
              )}
            </div>
          ))}
        </div>

        {/* Timestamp */}
        <div className="mt-2 text-[10px] opacity-60">
          {new Date(message.timestamp).toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
});

// ============================================================================
// Mode Selector Tabs
// ============================================================================

const ModeSelector = memo(function ModeSelector({
  currentMode,
  onModeChange,
  disabled = false,
}: {
  currentMode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
  disabled?: boolean;
}) {
  const modes: ChatMode[] = ['individual', 'parallel', 'discussion', 'consensus', 'delegation', 'agent'];

  return (
    <div className="flex gap-1 p-1 bg-muted/50 rounded-lg">
      {modes.map((mode) => {
        const config = MODE_CONFIGS[mode];
        const isActive = currentMode === mode;

        return (
          <button
            key={mode}
            onClick={() => !disabled && onModeChange(mode)}
            disabled={disabled}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
              isActive
                ? `bg-background shadow-sm ${MODE_COLORS[mode]}`
                : 'text-muted-foreground hover:text-foreground hover:bg-background/50'
            } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
            title={config.description}
          >
            {MODE_ICONS[mode]}
            <span className="hidden sm:inline">{config.name.split(' ')[0]}</span>
          </button>
        );
      })}
    </div>
  );
});

// ============================================================================
// Main Component
// ============================================================================

export const UnifiedChatView = memo(function UnifiedChatView({
  initialMode = 'individual',
  availableAIs,
  onModeChange,
  onClose,
  className = '',
}: UnifiedChatViewProps) {
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Transform AIInfo[] to AIHealthStatus[]
  const transformedAIs = useMemo((): AIHealthStatus[] => {
    return availableAIs
      .filter(ai => ai.id !== 'auto')
      .map(ai => ({
        id: ai.id as AIProvider,
        name: ai.name,
        isHealthy: ai.isRunning && !ai.isRateLimited,
        isRateLimited: ai.isRateLimited || false,
        queueSize: ai.queueSize || 0,
        cooldownRemaining: ai.rateLimitInfo?.resetIn,
      }));
  }, [availableAIs]);

  // Use mode controller
  const [state, actions] = useModeController({
    initialMode,
    availableAIs: transformedAIs,
    onModeChange,
  });

  // Extract message state from controller state
  const messages = state.messageState.messages;
  const streamingContent = state.messageState.streamingContent;
  const isStreaming = state.messageState.isStreaming;
  const error = state.messageState.error;

  // Compute derived states
  const canSend = useMemo(() => {
    const config = MODE_CONFIGS[state.mode];
    return state.selectedAIs.length >= config.minAIs &&
           state.selectedAIs.length <= config.maxAIs &&
           state.healthyAIs.length >= config.minAIs;
  }, [state.mode, state.selectedAIs, state.healthyAIs]);

  const validationMessage = useMemo(() => {
    const config = MODE_CONFIGS[state.mode];
    if (state.selectedAIs.length < config.minAIs) {
      return `Select at least ${config.minAIs} AI(s) for ${config.name}`;
    }
    if (state.healthyAIs.length < config.minAIs) {
      return `Need at least ${config.minAIs} available AI(s)`;
    }
    return null;
  }, [state.mode, state.selectedAIs, state.healthyAIs]);

  const currentAI = state.processingAI || (state.selectedAIs.length > 0 ? state.selectedAIs[0] : null);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  // Focus input when ready
  useEffect(() => {
    if (!state.isProcessing) {
      inputRef.current?.focus();
    }
  }, [state.isProcessing, state.mode]);

  // Handle send
  const handleSend = useCallback(async () => {
    if (!inputValue.trim() || state.isProcessing) return;
    if (!canSend) return;

    const content = inputValue.trim();
    setInputValue('');
    await actions.sendMessage(content);
  }, [inputValue, state.isProcessing, canSend, actions]);

  // Handle key press
  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }, [handleSend]);

  // Get current mode config
  const modeConfig = MODE_CONFIGS[state.mode];

  return (
    <div className={`flex flex-col h-full bg-background ${className}`}>
      {/* Header */}
      <div className="flex-shrink-0 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        {/* Mode Selector */}
        <div className="p-3 border-b border-border/50">
          <ModeSelector
            currentMode={state.mode}
            onModeChange={actions.changeMode}
            disabled={state.isProcessing}
          />
        </div>

        {/* AI Selector */}
        <div className="p-3">
          <UnifiedAISelector
            mode={modeConfig.minAIs === 1 && modeConfig.maxAIs === 1 ? 'single' : 'multi'}
            minSelection={modeConfig.minAIs}
            maxSelection={modeConfig.maxAIs}
            selected={state.selectedAIs}
            healthyAIs={state.healthyAIs}
            rateLimitedAIs={state.rateLimitedAIs}
            isLoading={state.isProcessing}
            disabled={state.isProcessing}
            onSelect={actions.selectAIs}
            compact
          />
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Empty State */}
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className={`p-4 rounded-full bg-muted/50 mb-4 ${MODE_COLORS[state.mode]}`}>
              {MODE_ICONS[state.mode]}
            </div>
            <h3 className="text-lg font-semibold mb-2">{modeConfig.name}</h3>
            <p className="text-sm text-muted-foreground max-w-sm">
              {modeConfig.description}
            </p>
            {modeConfig.minAIs > 1 && (
              <p className="text-xs text-muted-foreground mt-2">
                Requires {modeConfig.minAIs}+ AIs selected
              </p>
            )}
          </div>
        )}

        {/* Messages */}
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}

        {/* Streaming Response */}
        {state.isProcessing && streamingContent && (
          <MessageBubble
            message={{
              id: 'streaming',
              workspaceId: 'default',
              role: 'assistant',
              content: streamingContent,
              timestamp: Date.now(),
              ai: currentAI || undefined,
            }}
            isStreaming
          />
        )}

        {/* Loading State (no streaming content yet) */}
        {state.isProcessing && !streamingContent && (
          <div className="flex justify-start">
            <div className="max-w-[85%] rounded-2xl px-4 py-3 bg-muted border border-border/50">
              <div className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                <span className="text-sm text-muted-foreground">
                  {state.selectedAIs.length > 1
                    ? `${state.selectedAIs.length} AIs processing...`
                    : `${currentAI || state.selectedAIs[0]} is thinking...`
                  }
                </span>
              </div>
              {state.progress > 0 && (
                <div className="mt-2 h-1 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{ width: `${state.progress}%` }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="flex justify-center">
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-destructive/10 text-destructive text-sm">
              <AlertCircle className="h-4 w-4" />
              <span>{error}</span>
              <button
                onClick={actions.reset}
                className="ml-2 p-1 hover:bg-destructive/20 rounded"
                title="Clear error"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="flex-shrink-0 border-t bg-muted/30 p-4">
        {/* Validation Warning */}
        {!canSend && validationMessage && (
          <div className="mb-3 flex items-center gap-2 text-xs text-amber-500">
            <AlertCircle className="h-3 w-3" />
            <span>{validationMessage}</span>
          </div>
        )}

        {/* Input Row */}
        <div className="flex gap-2 items-end">
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                !canSend
                  ? validationMessage || 'Select AI(s) to start'
                  : modeConfig.minAIs > 1
                    ? `Message ${state.selectedAIs.length} AIs...`
                    : `Message ${state.selectedAIs[0] || 'AI'}...`
              }
              disabled={state.isProcessing || !canSend}
              rows={1}
              className="w-full px-4 py-3 pr-12 rounded-xl border bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 disabled:cursor-not-allowed min-h-[48px] max-h-[200px]"
              style={{
                height: 'auto',
                minHeight: '48px',
              }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = Math.min(target.scrollHeight, 200) + 'px';
              }}
            />
          </div>

          {/* Send/Cancel Button */}
          {state.isProcessing ? (
            <button
              onClick={actions.cancel}
              className="flex-shrink-0 p-3 rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90 transition-colors"
              title="Cancel"
            >
              <XCircle className="h-5 w-5" />
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!inputValue.trim() || !canSend}
              className="flex-shrink-0 p-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              title="Send (Enter)"
            >
              <Send className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Keyboard Hints */}
        <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>Enter to send</span>
            <span>Shift+Enter for newline</span>
          </div>
          <div className="flex items-center gap-2">
            {state.selectedAIs.length > 0 && (
              <span className="flex items-center gap-1">
                <Check className="h-2.5 w-2.5 text-green-500" />
                {state.selectedAIs.length} AI{state.selectedAIs.length > 1 ? 's' : ''} selected
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export default UnifiedChatView;
