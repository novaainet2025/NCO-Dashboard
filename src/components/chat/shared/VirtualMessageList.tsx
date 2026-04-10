/**
 * VirtualMessageList - Virtualized Message List with Performance Optimizations
 * Phase 7: Performance Optimization
 *
 * Features:
 * - Virtual scrolling for large message lists
 * - Dynamic item height measurement
 * - Smooth auto-scroll on new messages
 * - Memoized message rendering
 */

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Bot, User, Copy, Check, AlertCircle, Lightbulb, RefreshCw } from 'lucide-react';
import type { ChatMessage } from '@/types/chat';

// ============================================================================
// Types
// ============================================================================

interface VirtualMessageListProps {
  messages: ChatMessage[];
  isStreaming?: boolean;
  streamingContent?: string;
  className?: string;
  /** Height of the container - required for virtualization */
  containerHeight?: number;
  /** Estimated average item height for initial calculations */
  estimatedItemHeight?: number;
  /** Number of items to render outside the visible area */
  overscan?: number;
  /** Enable auto-scroll to bottom on new messages */
  autoScroll?: boolean;
  onApplyCode?: (code: string, language: string) => void;
}

interface MessageItemProps {
  message: ChatMessage;
  onCopy: (id: string, content: string) => void;
  copiedId: string | null;
}

interface VirtualItem {
  index: number;
  start: number;
  size: number;
  message: ChatMessage;
}

// ============================================================================
// Utility Functions
// ============================================================================

const formatTime = (timestamp: number): string => {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
  return date.toLocaleDateString();
};

// Simple inline code renderer
const renderInlineCode = (text: string): React.ReactNode => {
  const parts: React.ReactNode[] = [];
  const inlineCodeRegex = /`([^`]+)`/g;
  let lastIndex = 0;
  let match;
  let key = 0;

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

// ============================================================================
// Memoized Message Item Component
// ============================================================================

const MessageItem = memo(function MessageItem({
  message,
  onCopy,
  copiedId,
}: MessageItemProps) {
  const isUser = message.role === 'user';
  const isError = message.metadata?.error || message.metadata?.isError;
  const isSupervisor = message.metadata?.isSupervisor || message.metadata?.isSummary;
  const isRetry = message.metadata?.isRetry;

  const getBubbleStyles = useCallback(() => {
    if (isUser) return 'bg-primary text-primary-foreground';
    if (isError) return 'bg-red-100 dark:bg-red-900/30 border border-red-300 dark:border-red-700';
    if (isSupervisor) return 'bg-yellow-100 dark:bg-yellow-900/30 border border-yellow-300 dark:border-yellow-700';
    if (isRetry) return 'bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800';
    return 'bg-muted';
  }, [isUser, isError, isSupervisor, isRetry]);

  const getMessageIcon = useCallback(() => {
    if (isError) return <AlertCircle className="h-4 w-4 text-red-500" />;
    if (isSupervisor) return <Lightbulb className="h-4 w-4 text-yellow-500" />;
    if (isRetry) return <RefreshCw className="h-4 w-4 text-orange-500" />;
    return <Bot className="h-4 w-4 text-primary" />;
  }, [isError, isSupervisor, isRetry]);

  const handleCopy = useCallback(() => {
    onCopy(message.id, message.content);
  }, [message.id, message.content, onCopy]);

  return (
    <div className={`flex gap-3 py-2 ${isUser ? 'justify-end' : 'justify-start'}`}>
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
          <div className="text-sm whitespace-pre-wrap break-words">
            {renderInlineCode(message.content)}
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
            onClick={handleCopy}
            className="p-1 hover:bg-muted rounded transition-colors"
            title="Copy message"
          >
            {copiedId === message.id ? (
              <Check className="h-3 w-3 text-green-500" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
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
});

// ============================================================================
// Virtual Scroll Hook
// ============================================================================

function useVirtualScroll(
  items: ChatMessage[],
  containerRef: React.RefObject<HTMLDivElement | null>,
  options: {
    estimatedItemHeight: number;
    overscan: number;
  }
) {
  const [scrollTop, setScrollTop] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const itemHeights = useRef(new Map<string, number>());

  // Calculate total height and virtual items
  const { virtualItems, totalHeight } = useMemo(() => {
    let currentOffset = 0;
    const virtualItems: VirtualItem[] = [];

    for (let i = 0; i < items.length; i++) {
      const message = items[i];
      const height = itemHeights.current.get(message.id) || options.estimatedItemHeight;

      virtualItems.push({
        index: i,
        start: currentOffset,
        size: height,
        message,
      });

      currentOffset += height;
    }

    return { virtualItems, totalHeight: currentOffset };
  }, [items, options.estimatedItemHeight]);

  // Get visible items
  const visibleItems = useMemo(() => {
    const start = scrollTop;
    const end = scrollTop + containerHeight;

    const visible: VirtualItem[] = [];
    let startIndex = -1;
    let endIndex = -1;

    for (let i = 0; i < virtualItems.length; i++) {
      const item = virtualItems[i];
      const itemEnd = item.start + item.size;

      if (itemEnd >= start - options.overscan * options.estimatedItemHeight) {
        if (startIndex === -1) startIndex = i;
      }

      if (item.start <= end + options.overscan * options.estimatedItemHeight) {
        endIndex = i;
      }
    }

    if (startIndex !== -1 && endIndex !== -1) {
      for (let i = startIndex; i <= endIndex; i++) {
        visible.push(virtualItems[i]);
      }
    }

    return visible;
  }, [virtualItems, scrollTop, containerHeight, options.overscan, options.estimatedItemHeight]);

  // Handle scroll
  const handleScroll = useCallback(() => {
    if (containerRef.current) {
      setScrollTop(containerRef.current.scrollTop);
    }
  }, [containerRef]);

  // Handle resize
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerHeight(entry.contentRect.height);
      }
    });

    resizeObserver.observe(container);
    setContainerHeight(container.clientHeight);

    return () => resizeObserver.disconnect();
  }, [containerRef]);

  // Measure item height
  const measureItem = useCallback((id: string, height: number) => {
    if (itemHeights.current.get(id) !== height) {
      itemHeights.current.set(id, height);
    }
  }, []);

  return {
    virtualItems: visibleItems,
    totalHeight,
    handleScroll,
    measureItem,
  };
}

// ============================================================================
// Virtual Message List Component
// ============================================================================

export const VirtualMessageList = memo(function VirtualMessageList({
  messages,
  isStreaming = false,
  streamingContent = '',
  className = '',
  estimatedItemHeight = 80,
  overscan = 3,
  autoScroll = true,
}: VirtualMessageListProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const lastScrollTop = useRef(0);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { virtualItems, totalHeight, handleScroll, measureItem } = useVirtualScroll(
    messages,
    containerRef,
    { estimatedItemHeight, overscan }
  );

  // Copy message handler
  const handleCopy = useCallback(async (messageId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(messageId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy:', error);
    }
  }, []);

  // Scroll handler with user scrolling detection
  const onScroll = useCallback(() => {
    handleScroll();

    if (containerRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;

      // Detect if user is scrolling up
      if (scrollTop < lastScrollTop.current && !isAtBottom) {
        setIsUserScrolling(true);
      }

      // Reset user scrolling when at bottom
      if (isAtBottom) {
        setIsUserScrolling(false);
      }

      lastScrollTop.current = scrollTop;

      // Reset after inactivity
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
      scrollTimeoutRef.current = setTimeout(() => {
        if (containerRef.current) {
          const { scrollHeight, scrollTop, clientHeight } = containerRef.current;
          if (scrollHeight - scrollTop - clientHeight < 50) {
            setIsUserScrolling(false);
          }
        }
      }, 1000);
    }
  }, [handleScroll]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (autoScroll && !isUserScrolling && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages.length, streamingContent, autoScroll, isUserScrolling]);

  // Scroll to bottom function
  const scrollToBottom = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
      setIsUserScrolling(false);
    }
  }, []);

  // Empty state
  if (messages.length === 0 && !isStreaming) {
    return (
      <div className={`flex-1 overflow-hidden ${className}`}>
        <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
          <Bot className="h-12 w-12 mb-2 opacity-50" />
          <p className="text-sm">No messages yet</p>
          <p className="text-xs">Start a conversation with AI</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative flex-1 ${className}`}>
      <div
        ref={containerRef}
        className="h-full overflow-y-auto px-4"
        onScroll={onScroll}
      >
        {/* Virtual scroll spacer */}
        <div style={{ height: totalHeight, position: 'relative' }}>
          {virtualItems.map((item) => (
            <div
              key={item.message.id}
              style={{
                position: 'absolute',
                top: item.start,
                left: 0,
                right: 0,
              }}
              ref={(el) => {
                if (el) {
                  measureItem(item.message.id, el.offsetHeight);
                }
              }}
            >
              <MessageItem
                message={item.message}
                onCopy={handleCopy}
                copiedId={copiedId}
              />
            </div>
          ))}
        </div>

        {/* Streaming message indicator */}
        {isStreaming && streamingContent && (
          <div className="flex gap-3 justify-start py-2 animate-fade-in">
            <div className="flex-shrink-0">
              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Bot className="h-4 w-4 text-primary animate-pulse" />
              </div>
            </div>
            <div className="flex flex-col items-start max-w-[75%]">
              <div className="rounded-2xl px-4 py-2 bg-muted">
                <div className="text-sm whitespace-pre-wrap break-words">
                  {renderInlineCode(streamingContent)}
                  <span className="inline-block w-2 h-4 ml-1 bg-primary animate-pulse" />
                </div>
              </div>
              <div className="flex items-center gap-2 mt-1 px-2">
                <span className="text-xs text-muted-foreground">AI is typing...</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Scroll to bottom button */}
      {isUserScrolling && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-4 right-4 p-2 bg-primary text-primary-foreground rounded-full shadow-lg hover:bg-primary/90 transition-all animate-fade-in"
          title="Scroll to bottom"
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 14l-7 7m0 0l-7-7m7 7V3"
            />
          </svg>
        </button>
      )}
    </div>
  );
});

export default VirtualMessageList;
