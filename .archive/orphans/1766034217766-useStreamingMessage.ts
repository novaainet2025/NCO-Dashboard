/**
 * useStreamingMessage Hook
 * React hook for token-by-token message streaming with typing animation
 *
 * Features:
 * - Token-by-token rendering
 * - Typing animation effect
 * - Tool call tracking
 * - Code block detection
 * - TTFT (Time to First Token) metrics
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  StreamingEngine,
  getStreamingEngine,
  type StreamState,
  type StreamEvent,
  type ToolCall,
  type CodeBlock,
} from '@/lib/streaming-engine';

export interface UseStreamingMessageOptions {
  workspaceId: string;
  autoConnect?: boolean;
  typingSpeed?: number; // ms per character for typing animation
  onMessage?: (content: string, messageId: string | null) => void;
  onToolCall?: (toolCall: ToolCall) => void;
  onCodeBlock?: (codeBlock: CodeBlock) => void;
  onError?: (error: string) => void;
  onComplete?: () => void;
}

export interface UseStreamingMessageReturn {
  // State
  isStreaming: boolean;
  content: string;
  displayContent: string; // Content with typing animation
  toolCalls: ToolCall[];
  codeBlocks: CodeBlock[];
  thinkingContent: string;
  error: string | null;
  isConnected: boolean;

  // Metrics
  ttft: number | null; // Time to first token in ms

  // Actions
  connect: () => void;
  disconnect: () => void;
  sendMessage: (
    message: string,
    options?: { ai?: string; mode?: string; context?: Record<string, unknown> }
  ) => Promise<void>;
  reset: () => void;
}

export function useStreamingMessage(
  options: UseStreamingMessageOptions
): UseStreamingMessageReturn {
  const {
    workspaceId,
    autoConnect = true,
    typingSpeed = 10,
    onMessage,
    onToolCall,
    onCodeBlock,
    onError,
    onComplete,
  } = options;

  // State
  const [isStreaming, setIsStreaming] = useState(false);
  const [content, setContent] = useState('');
  const [displayContent, setDisplayContent] = useState('');
  const [toolCalls, setToolCalls] = useState<ToolCall[]>([]);
  const [codeBlocks, setCodeBlocks] = useState<CodeBlock[]>([]);
  const [thinkingContent, setThinkingContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [ttft, setTtft] = useState<number | null>(null);

  // Refs
  const engineRef = useRef<StreamingEngine | null>(null);
  const typingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const displayIndexRef = useRef(0);

  // Get or create streaming engine
  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = getStreamingEngine();
    }
    return engineRef.current;
  }, []);

  // Typing animation effect
  useEffect(() => {
    if (content.length > displayIndexRef.current) {
      // Clear existing interval
      if (typingIntervalRef.current) {
        clearInterval(typingIntervalRef.current);
      }

      // Start typing animation
      typingIntervalRef.current = setInterval(() => {
        if (displayIndexRef.current < content.length) {
          displayIndexRef.current += 1;
          setDisplayContent(content.slice(0, displayIndexRef.current));
        } else {
          if (typingIntervalRef.current) {
            clearInterval(typingIntervalRef.current);
            typingIntervalRef.current = null;
          }
        }
      }, typingSpeed);
    }

    return () => {
      if (typingIntervalRef.current) {
        clearInterval(typingIntervalRef.current);
      }
    };
  }, [content, typingSpeed]);

  // Handle stream events
  const handleStreamEvent = useCallback(
    (event: StreamEvent, state: StreamState) => {
      switch (event.type) {
        case 'start':
          setIsStreaming(true);
          setContent('');
          setDisplayContent('');
          setToolCalls([]);
          setCodeBlocks([]);
          setThinkingContent('');
          setError(null);
          setTtft(null);
          displayIndexRef.current = 0;
          break;

        case 'token':
          setContent(state.content);
          // Calculate TTFT
          if (state.firstTokenTime && state.startTime && !ttft) {
            setTtft(state.firstTokenTime - state.startTime);
          }
          break;

        case 'tool_start':
        case 'tool_progress':
        case 'tool_end':
          setToolCalls([...state.toolCalls]);
          if (event.data?.toolCall && onToolCall) {
            onToolCall(event.data.toolCall as ToolCall);
          }
          break;

        case 'code_block':
          setCodeBlocks([...state.codeBlocks]);
          if (event.data?.codeBlock && onCodeBlock) {
            onCodeBlock(event.data.codeBlock as CodeBlock);
          }
          break;

        case 'thinking':
          setThinkingContent(state.thinkingContent);
          break;

        case 'message':
          setContent(state.content);
          // Immediately show full content for non-streamed messages
          setDisplayContent(state.content);
          displayIndexRef.current = state.content.length;
          if (onMessage) {
            onMessage(state.content, state.messageId);
          }
          break;

        case 'done':
          setIsStreaming(false);
          // Ensure full content is displayed
          setDisplayContent(state.content);
          displayIndexRef.current = state.content.length;
          if (onMessage) {
            onMessage(state.content, state.messageId);
          }
          if (onComplete) {
            onComplete();
          }
          break;

        case 'error':
          setIsStreaming(false);
          setError(event.data?.error || 'Unknown error');
          if (onError) {
            onError(event.data?.error || 'Unknown error');
          }
          break;
      }
    },
    [onMessage, onToolCall, onCodeBlock, onError, onComplete, ttft]
  );

  // Connect to SSE stream
  const connect = useCallback(() => {
    const engine = getEngine();
    engine.subscribe(handleStreamEvent);
    engine.connect(workspaceId);
    setIsConnected(true);
  }, [getEngine, handleStreamEvent, workspaceId]);

  // Disconnect from SSE stream
  const disconnect = useCallback(() => {
    const engine = getEngine();
    engine.disconnect();
    setIsConnected(false);
  }, [getEngine]);

  // Send message
  const sendMessage = useCallback(
    async (
      message: string,
      sendOptions?: { ai?: string; mode?: string; context?: Record<string, unknown> }
    ) => {
      const engine = getEngine();
      await engine.sendMessage(workspaceId, message, sendOptions);
    },
    [getEngine, workspaceId]
  );

  // Reset state
  const reset = useCallback(() => {
    setIsStreaming(false);
    setContent('');
    setDisplayContent('');
    setToolCalls([]);
    setCodeBlocks([]);
    setThinkingContent('');
    setError(null);
    setTtft(null);
    displayIndexRef.current = 0;

    if (typingIntervalRef.current) {
      clearInterval(typingIntervalRef.current);
      typingIntervalRef.current = null;
    }
  }, []);

  // Auto-connect on mount - only run once
  useEffect(() => {
    if (autoConnect) {
      const engine = getEngine();
      engine.subscribe(handleStreamEvent);
      engine.connect(workspaceId);
      setIsConnected(true);
    }

    return () => {
      if (engineRef.current) {
        engineRef.current.disconnect();
        setIsConnected(false);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoConnect, workspaceId]); // Only depend on autoConnect and workspaceId

  return {
    // State
    isStreaming,
    content,
    displayContent,
    toolCalls,
    codeBlocks,
    thinkingContent,
    error,
    isConnected,

    // Metrics
    ttft,

    // Actions
    connect,
    disconnect,
    sendMessage,
    reset,
  };
}

/**
 * Hook for managing multiple concurrent streams (e.g., parallel mode)
 */
export interface UseMultiStreamOptions {
  workspaceId: string;
  aiProviders: string[];
  onAllComplete?: () => void;
}

export interface MultiStreamState {
  [aiId: string]: {
    isStreaming: boolean;
    content: string;
    error: string | null;
    ttft: number | null;
  };
}

export function useMultiStream(options: UseMultiStreamOptions) {
  const { workspaceId, aiProviders, onAllComplete } = options;

  const [streams, setStreams] = useState<MultiStreamState>(() => {
    const initial: MultiStreamState = {};
    aiProviders.forEach((ai) => {
      initial[ai] = {
        isStreaming: false,
        content: '',
        error: null,
        ttft: null,
      };
    });
    return initial;
  });

  const [allComplete, setAllComplete] = useState(false);

  // Memoize streaming count to prevent infinite loops
  const streamingCount = Object.values(streams).filter(s => s.isStreaming).length;

  // Check if all streams are complete
  useEffect(() => {
    if (streamingCount === 0 && !allComplete) {
      // Verify all providers have responses or errors
      const allHaveResult = aiProviders.every(
        (ai) => streams[ai]?.content || streams[ai]?.error || !streams[ai]?.isStreaming
      );
      if (allHaveResult) {
        setAllComplete(true);
        onAllComplete?.();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamingCount, allComplete, onAllComplete]);

  // Send message to all providers in parallel
  const sendToAll = useCallback(
    async (message: string, context?: Record<string, unknown>) => {
      setAllComplete(false);

      // Reset all streams
      const resetState: MultiStreamState = {};
      aiProviders.forEach((ai) => {
        resetState[ai] = {
          isStreaming: true,
          content: '',
          error: null,
          ttft: null,
        };
      });
      setStreams(resetState);

      // Send to all providers in parallel
      const promises = aiProviders.map(async (ai) => {
        try {
          const response = await fetch('/api/chat/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              workspace: workspaceId,
              message,
              ai,
              context,
            }),
          });

          const data = await response.json();

          setStreams((prev) => ({
            ...prev,
            [ai]: {
              isStreaming: false,
              content: data.response || data.error || '',
              error: data.error || null,
              ttft: data.latency || null,
            },
          }));
        } catch (error) {
          setStreams((prev) => ({
            ...prev,
            [ai]: {
              isStreaming: false,
              content: '',
              error: error instanceof Error ? error.message : 'Unknown error',
              ttft: null,
            },
          }));
        }
      });

      await Promise.allSettled(promises);
    },
    [workspaceId, aiProviders]
  );

  const reset = useCallback(() => {
    const resetState: MultiStreamState = {};
    aiProviders.forEach((ai) => {
      resetState[ai] = {
        isStreaming: false,
        content: '',
        error: null,
        ttft: null,
      };
    });
    setStreams(resetState);
    setAllComplete(false);
  }, [aiProviders]);

  return {
    streams,
    allComplete,
    sendToAll,
    reset,
  };
}

export default useStreamingMessage;
