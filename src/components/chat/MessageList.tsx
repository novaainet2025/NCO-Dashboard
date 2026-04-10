/**
 * MessageList - Chat Message Display Component
 * Displays user and AI messages with markdown rendering, code blocks, and streaming support
 */

import React, { useEffect, useRef, useState } from 'react';
import { Bot, User, Copy, Check, AlertCircle, Lightbulb, RefreshCw, ThumbsUp, ThumbsDown, ArrowDown } from 'lucide-react';
import type { ChatMessage } from '@/types/chat';
import type { MessageFeedback } from '@/types/sse-events';
import CodeApplyButton from './CodeApplyButton';

interface MessageListProps {
  messages: ChatMessage[];
  isStreaming?: boolean;
  streamingContent?: string;
  className?: string;
  onApplyCode?: (code: string, language: string) => void;
  onFeedback?: (messageId: string, feedback: MessageFeedback) => void;
}

export default function MessageList({
  messages,
  isStreaming = false,
  streamingContent = '',
  className = '',
  onApplyCode,
  onFeedback,
}: MessageListProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedbackState, setFeedbackState] = useState<Record<string, MessageFeedback>>({});
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [showNewMessageButton, setShowNewMessageButton] = useState(false);

  // Handle scroll events
  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const isBottom = Math.abs(scrollHeight - scrollTop - clientHeight) < 100;
    setIsAtBottom(isBottom);
    if (isBottom) {
      setShowNewMessageButton(false);
    }
  };

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (isAtBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (messages.length > 0 || streamingContent) {
      setShowNewMessageButton(true);
    }
  }, [messages, streamingContent]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    setShowNewMessageButton(false);
  };

  // Format timestamp
  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return date.toLocaleDateString();
  };

  // Copy message content
  const copyMessage = async (messageId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(messageId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy:', error);
    }
  };

  // Handle feedback (like/dislike)
  const handleFeedback = (messageId: string, feedback: MessageFeedback) => {
    const currentFeedback = feedbackState[messageId];
    const newFeedback = currentFeedback === feedback ? null : feedback;
    setFeedbackState(prev => ({ ...prev, [messageId]: newFeedback }));
    onFeedback?.(messageId, newFeedback);
  };

  // Parse markdown-like content (simple implementation)
  const renderContent = (content: string, messageId: string) => {
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;

    // Match code blocks: ```language\ncode\n```
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
    let match;

    while ((match = codeBlockRegex.exec(content)) !== null) {
      // Add text before code block
      if (match.index > lastIndex) {
        const text = content.substring(lastIndex, match.index);
        parts.push(
          <span key={`text-${lastIndex}`} className="whitespace-pre-wrap break-words">
            {renderInlineMarkdown(text)}
          </span>
        );
      }

      // Add code block
      const language = match[1] || 'text';
      const code = match[2];
      parts.push(
        <CodeBlock
          key={`code-${match.index}`}
          code={code}
          language={language}
          messageId={messageId}
          onApply={onApplyCode}
        />
      );

      lastIndex = match.index + match[0].length;
    }

    // Add remaining text
    if (lastIndex < content.length) {
      const text = content.substring(lastIndex);
      parts.push(
        <span key={`text-${lastIndex}`} className="whitespace-pre-wrap break-words">
          {renderInlineMarkdown(text)}
        </span>
      );
    }

    return parts.length > 0 ? parts : renderInlineMarkdown(content);
  };

  // Render inline markdown (bold, italic, inline code)
  const renderInlineMarkdown = (text: string) => {
    const parts: React.ReactNode[] = [];
    const currentText = text;
    let key = 0;

    // Inline code: `code`
    const inlineCodeRegex = /`([^`]+)`/g;
    let lastIndex = 0;
    let match;

    while ((match = inlineCodeRegex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push(
          <span key={`text-${key++}`}>
            {text.substring(lastIndex, match.index)}
          </span>
        );
      }
      parts.push(
        <code
          key={`code-${key++}`}
          className="px-1.5 py-0.5 bg-muted rounded text-sm font-mono"
        >
          {match[1]}
        </code>
      );
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < text.length) {
      parts.push(<span key={`text-${key++}`}>{text.substring(lastIndex)}</span>);
    }

    return parts.length > 0 ? parts : text;
  };

  return (
    <div 
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className={`flex-1 overflow-y-auto p-4 space-y-4 relative ${className}`} 
      data-testid="message-list"
    >
      {messages.length === 0 && !isStreaming && (
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground" data-testid="message-list-empty">
          <Bot className="h-12 w-12 mb-2 opacity-50" />
          <p className="text-sm">No messages yet</p>
          <p className="text-xs">Start a conversation with AI</p>
        </div>
      )}

      {messages
        .filter((message, index, self) =>
          // Remove duplicates by id
          self.findIndex(m => m.id === message.id) === index
        )
        .map((message, index) => (
        <MessageBubble
          key={`${message.id}-${index}`}
          message={message}
          formatTime={formatTime}
          copyMessage={copyMessage}
          copiedId={copiedId}
          renderContent={renderContent}
          feedback={feedbackState[message.id] || message.metadata?.feedback || null}
          onFeedback={handleFeedback}
        />
      ))}

      {/* Streaming message indicator */}
      {isStreaming && streamingContent && (
        <div className="flex gap-3 justify-start animate-fade-in">
          <div className="flex-shrink-0">
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
              <Bot className="h-4 w-4 text-primary animate-pulse" />
            </div>
          </div>
          <div className="flex flex-col items-start max-w-[75%]">
            <div className="rounded-2xl px-4 py-2 bg-muted">
              <div className="text-sm whitespace-pre-wrap break-words">
                {renderContent(streamingContent, 'streaming')}
                <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse" />
              </div>
            </div>
            <div className="flex items-center gap-2 mt-1 px-2">
              <span className="text-xs text-muted-foreground">AI is typing...</span>
            </div>
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />

      {/* New Messages Button */}
      {showNewMessageButton && (
        <button
          onClick={scrollToBottom}
          className="sticky bottom-4 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground px-4 py-2 rounded-full shadow-lg flex items-center gap-2 text-sm font-medium animate-in fade-in slide-in-from-bottom-2 z-10 hover:bg-primary/90 transition-colors"
        >
          <ArrowDown className="h-4 w-4" />
          New messages
        </button>
      )}
    </div>
  );
}

interface MessageBubbleProps {
  message: ChatMessage;
  formatTime: (timestamp: number) => string;
  copyMessage: (id: string, content: string) => void;
  copiedId: string | null;
  renderContent: (content: string, messageId: string) => React.ReactNode;
  feedback: MessageFeedback;
  onFeedback: (messageId: string, feedback: MessageFeedback) => void;
}

function MessageBubble({
  message,
  formatTime,
  copyMessage,
  copiedId,
  renderContent,
  feedback,
  onFeedback,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isError = message.metadata?.error || message.metadata?.isError;
  const isSupervisor = message.metadata?.isSupervisor || message.metadata?.isSummary;
  const isRetry = message.metadata?.isRetry;

  // Determine message styling
  const getBubbleStyles = () => {
    if (isUser) return 'bg-primary text-primary-foreground';
    if (isError) return 'bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700';
    if (isSupervisor) return 'bg-yellow-100 dark:bg-yellow-900/30 border border-yellow-300 dark:border-yellow-700';
    if (isRetry) return 'bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800';
    return 'bg-muted';
  };

  // Get icon for special message types
  const getMessageIcon = () => {
    if (isError) return <AlertCircle className="h-4 w-4 text-red-500" />;
    if (isSupervisor) return <Lightbulb className="h-4 w-4 text-yellow-500" />;
    if (isRetry) return <RefreshCw className="h-4 w-4 text-orange-500" />;
    return <Bot className="h-4 w-4 text-primary" />;
  };

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="flex-shrink-0">
          <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
            isError ? 'bg-red-100 dark:bg-red-900/50' :
            isSupervisor ? 'bg-yellow-100 dark:bg-yellow-900/50' :
            isRetry ? 'bg-orange-100 dark:bg-orange-900/50' :
            'bg-primary/10'
          }`}>
            {getMessageIcon()}
          </div>
        </div>
      )}

      <div className={`flex flex-col max-w-[75%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div className={`rounded-2xl px-4 py-2 ${getBubbleStyles()}`}>
          <div className="text-sm">
            {renderContent(message.content, message.id)}
          </div>
        </div>

        <div className="flex items-center gap-2 mt-1 px-2">
          {message.ai && (
            <span className="text-xs text-muted-foreground capitalize">
              {message.ai}
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            {formatTime(message.timestamp)}
          </span>
          <button
            onClick={() => copyMessage(message.id, message.content)}
            className="p-1 hover:bg-muted rounded transition-colors"
            title="Copy message"
          >
            {copiedId === message.id ? (
              <Check className="h-3 w-3 text-green-500" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
          {/* Like/Dislike buttons - only for AI messages */}
          {!isUser && (
            <>
              <button
                onClick={() => onFeedback(message.id, 'like')}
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
                onClick={() => onFeedback(message.id, 'dislike')}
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
      </div>

      {isUser && (
        <div className="flex-shrink-0">
          <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center">
            <User className="h-4 w-4 text-primary-foreground" />
          </div>
        </div>
      )}
    </div>
  );
}

interface CodeBlockProps {
  code: string;
  language: string;
  messageId: string;
  onApply?: (code: string, language: string) => void;
}

function CodeBlock({ code, language, messageId, onApply }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy code:', error);
    }
  };

  return (
    <div className="my-3 rounded-lg overflow-hidden border border-border bg-muted/50">
      <div className="flex items-center justify-between px-4 py-2 bg-muted border-b border-border">
        <span className="text-xs font-mono text-muted-foreground">{language}</span>
        <div className="flex items-center gap-2">
          {onApply && (
            <CodeApplyButton
              code={code}
              language={language}
              onApply={onApply}
            />
          )}
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 px-2 py-1 text-xs hover:bg-background rounded transition-colors"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-green-500" />
                <span className="text-green-500">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="p-4 overflow-x-auto text-sm">
        <code className="font-mono">{code}</code>
      </pre>
    </div>
  );
}
