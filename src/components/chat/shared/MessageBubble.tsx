/**
 * MessageBubble - Reusable Message Display Component
 * Performance optimized with React.memo
 */

import React, { useState, useCallback, memo } from 'react';
import { Bot, User, Copy, Check, ThumbsUp, ThumbsDown } from 'lucide-react';
import type { ChatMessage } from '@/types/chat';
import type { MessageFeedback } from '@/types/sse-events';

interface MessageBubbleProps {
  message: ChatMessage;
  showAvatar?: boolean;
  showTimestamp?: boolean;
  variant?: 'default' | 'compact';
  onFeedback?: (messageId: string, feedback: MessageFeedback) => void;
}

const MessageBubbleComponent: React.FC<MessageBubbleProps> = ({
  message,
  showAvatar = true,
  showTimestamp = true,
  variant = 'default',
  onFeedback,
}) => {
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<MessageFeedback>(
    (message.metadata?.feedback as MessageFeedback) || null
  );

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy:', error);
    }
  }, [message.content]);

  const handleFeedback = useCallback((newFeedback: MessageFeedback) => {
    setFeedback(prev => {
      const finalFeedback = prev === newFeedback ? null : newFeedback;
      onFeedback?.(message.id, finalFeedback);
      // Also send to API
      fetch('/api/chat/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messageId: message.id, feedback: finalFeedback }),
      }).catch(() => { /* error ignored */ });
      return finalFeedback;
    });
  }, [message.id, onFeedback]);

  const formatTime = useCallback((timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return date.toLocaleDateString();
  }, []);

  return (
    <div
      className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'} ${
        variant === 'compact' ? 'my-1' : 'my-3'
      }`}
      data-testid={`message-${message.role}`}
      data-message-id={message.id}
    >
      {message.role === 'assistant' && showAvatar && (
        <div className="flex-shrink-0">
          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Bot className="h-4 w-4 text-primary" />
          </div>
        </div>
      )}

      <div
        className={`flex flex-col max-w-[75%] ${
          message.role === 'user' ? 'items-end' : 'items-start'
        }`}
      >
        <div
          className={`rounded-2xl px-4 py-2 ${
            message.role === 'user'
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted'
          }`}
        >
          <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
        </div>

        {showTimestamp && (
          <div className="flex items-center gap-2 mt-1 px-2">
            {message.ai && (
              <span className="text-xs text-muted-foreground capitalize">{message.ai}</span>
            )}
            <span className="text-xs text-muted-foreground">{formatTime(message.timestamp)}</span>
            {/* Copy button */}
            <button
              onClick={handleCopy}
              className="p-1 hover:bg-muted rounded transition-colors"
              title="Copy message"
            >
              {copied ? (
                <Check className="h-3 w-3 text-green-500" />
              ) : (
                <Copy className="h-3 w-3 text-muted-foreground" />
              )}
            </button>
            {/* Like/Dislike buttons - only for AI messages */}
            {message.role === 'assistant' && (
              <>
                <button
                  onClick={() => handleFeedback('like')}
                  className={`p-1 rounded transition-colors ${
                    feedback === 'like'
                      ? 'bg-green-100 dark:bg-green-900/30 text-green-600'
                      : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                  title="Like"
                >
                  <ThumbsUp className="h-3 w-3" />
                </button>
                <button
                  onClick={() => handleFeedback('dislike')}
                  className={`p-1 rounded transition-colors ${
                    feedback === 'dislike'
                      ? 'bg-red-100 dark:bg-red-900/30 text-red-600'
                      : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                  title="Dislike"
                >
                  <ThumbsDown className="h-3 w-3" />
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {message.role === 'user' && showAvatar && (
        <div className="flex-shrink-0">
          <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center">
            <User className="h-4 w-4 text-primary-foreground" />
          </div>
        </div>
      )}
    </div>
  );
};

// React.memo with custom comparison for performance optimization
// Only re-render if message content, id, or metadata changes
export const MessageBubble = memo(MessageBubbleComponent, (prevProps, nextProps) => {
  return (
    prevProps.message.id === nextProps.message.id &&
    prevProps.message.content === nextProps.message.content &&
    prevProps.message.timestamp === nextProps.message.timestamp &&
    prevProps.showAvatar === nextProps.showAvatar &&
    prevProps.showTimestamp === nextProps.showTimestamp &&
    prevProps.variant === nextProps.variant
  );
});
