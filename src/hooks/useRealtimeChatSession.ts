/**
 * useRealtimeChatSession - WebSocket-based Real-time Chat Session Hook
 *
 * Bridges chat modes (Discussion, Parallel, Consensus) with NCO WebSocket server.
 * Provides real-time streaming of AI responses.
 *
 * Features:
 * - Automatic WebSocket connection management
 * - Real-time token streaming display
 * - Session creation and management
 * - Message history with streaming support
 * - Fallback to HTTP polling when WebSocket unavailable
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import type { AIProvider } from '@/types/ai-provider';
import type { ChatMessage } from '@/types/chat';
import type { ActionPlan } from '@/types/realtime-discussion';

import { logger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

export interface StreamingToken {
  content: string;
  ai: AIProvider;
  isComplete: boolean;
  timestamp: number;
}

export interface CommanderConclusion {
  content: string;
  commanderName: string;
  commanderId: AIProvider;
  timestamp: number;
  agreements?: string[];
  disagreements?: string[];
  nextActions?: string[];
}

export interface SessionCompleteData {
  messages: ChatMessage[];
  commanderConclusion?: CommanderConclusion;
  actionPlan?: ActionPlan | null;
  consensusReached?: boolean;
  qualityScore?: number;
}

export interface RealtimeSessionOptions {
  topic: string;
  participants: AIProvider[];
  mode: 'discussion' | 'parallel' | 'consensus';
  workspaceId?: string;
  maxRounds?: number;
  onMessage?: (message: ChatMessage) => void;
  onStreamingToken?: (token: StreamingToken) => void;
  onSessionComplete?: (data: SessionCompleteData) => void;
  onError?: (error: string) => void;
}

export interface RealtimeChatSessionReturn {
  // Connection state
  isConnected: boolean;
  isConnecting: boolean;
  connectionError: string | null;

  // Session state
  sessionId: string | null;
  isActive: boolean;
  currentSpeaker: AIProvider | null;

  // Messages
  messages: ChatMessage[];
  streamingContent: string;
  streamingAI: AIProvider | null;

  // Commander Conclusion & Action Plan
  commanderConclusion: CommanderConclusion | null;
  actionPlan: ActionPlan | null;
  isSessionCompleted: boolean;

  // Actions
  createSession: (options: Omit<RealtimeSessionOptions, 'onMessage' | 'onStreamingToken' | 'onSessionComplete' | 'onError'>) => Promise<string | null>;
  startSession: () => void;
  pauseSession: () => void;
  resumeSession: () => void;
  endSession: () => void;
  sendUserMessage: (content: string) => void;
  clearConclusion: () => void;

  // Cleanup
  disconnect: () => void;
}

// ============================================================================
// Configuration
// ============================================================================

const WS_URL = import.meta.env.VITE_NCO_WS_URL || 'ws://localhost:6201';
const MAX_RECONNECT_ATTEMPTS = 5;
const RECONNECT_DELAY_MS = 2000;
const HTTP_FALLBACK_ENABLED = true;

// ============================================================================
// WebSocket Message Types
// ============================================================================

interface WSMessage {
  type: string;
  sessionId?: string;
  data?: unknown;
  timestamp?: number;
}

// ============================================================================
// Hook Implementation
// ============================================================================

export function useRealtimeChatSession(
  callbacks?: Pick<RealtimeSessionOptions, 'onMessage' | 'onStreamingToken' | 'onSessionComplete' | 'onError'>
): RealtimeChatSessionReturn {
  // Connection state
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Session state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [currentSpeaker, setCurrentSpeaker] = useState<AIProvider | null>(null);

  // Messages
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingContent, setStreamingContent] = useState('');
  const [streamingAI, setStreamingAI] = useState<AIProvider | null>(null);

  // Streaming content batching - collect chunks and flush on rAF to reduce re-renders
  const pendingChunksRef = useRef('');
  const rafIdRef = useRef<number | null>(null);

  // Commander Conclusion & Action Plan
  const [commanderConclusion, setCommanderConclusion] = useState<CommanderConclusion | null>(null);
  const [actionPlan, setActionPlan] = useState<ActionPlan | null>(null);
  const [isSessionCompleted, setIsSessionCompleted] = useState(false);

  // Refs
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttempts = useRef(0);
  const reconnectTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isIntentionalClose = useRef(false);
  const callbacksRef = useRef(callbacks);
  const sessionOptionsRef = useRef<RealtimeSessionOptions | null>(null);

  // Keep callbacks ref updated
  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  // ============================================================================
  // WebSocket Connection
  // ============================================================================

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    isIntentionalClose.current = false;
    setIsConnecting(true);
    setConnectionError(null);

    try {
      const ws = new WebSocket(`${WS_URL}/discussion`);

      ws.onopen = () => {
        logger.info('[RealtimeChatSession] WebSocket connected');
        setIsConnected(true);
        setIsConnecting(false);
        reconnectAttempts.current = 0;
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data) as WSMessage;
          handleWSMessage(message);
        } catch (error) {
          logger.error('[RealtimeChatSession] Failed to parse message:', error);
        }
      };

      ws.onerror = (error) => {
        logger.error('[RealtimeChatSession] WebSocket error:', error);
        setConnectionError('WebSocket connection error');
      };

      ws.onclose = () => {
        logger.info('[RealtimeChatSession] WebSocket closed');
        setIsConnected(false);
        setIsConnecting(false);

        // Attempt reconnection if not intentional close
        if (!isIntentionalClose.current && reconnectAttempts.current < MAX_RECONNECT_ATTEMPTS) {
          const delay = RECONNECT_DELAY_MS * Math.pow(2, reconnectAttempts.current);
          logger.info(`[RealtimeChatSession] Reconnecting in ${delay}ms (attempt ${reconnectAttempts.current + 1})`);
          reconnectTimeout.current = setTimeout(() => {
            reconnectAttempts.current++;
            connect();
          }, delay);
        } else if (reconnectAttempts.current >= MAX_RECONNECT_ATTEMPTS) {
          setConnectionError('Max reconnection attempts reached');
          callbacksRef.current?.onError?.('WebSocket connection failed');
        }
      };

      wsRef.current = ws;
    } catch (error) {
      logger.error('[RealtimeChatSession] Connection error:', error);
      setIsConnecting(false);
      setConnectionError(error instanceof Error ? error.message : 'Connection failed');
    }
  }, []);

  const disconnect = useCallback(() => {
    isIntentionalClose.current = true;

    if (reconnectTimeout.current) {
      clearTimeout(reconnectTimeout.current);
      reconnectTimeout.current = null;
    }

    // Cancel pending streaming rAF to prevent post-unmount state updates
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    pendingChunksRef.current = '';

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setIsConnected(false);
    setSessionId(null);
    setIsActive(false);
  }, []);

  // ============================================================================
  // WebSocket Message Handler
  // ============================================================================

  const handleWSMessage = useCallback((message: WSMessage) => {
    const { type, data } = message;

    switch (type) {
      case 'connected':
        logger.info('[RealtimeChatSession] Server acknowledged connection');
        break;

      case 'session_created':
        if (data && typeof data === 'object' && 'id' in data) {
          const session = data as { id: string; participants?: AIProvider[] };
          setSessionId(session.id);
          logger.info('[RealtimeChatSession] Session created:', session.id);
        }
        break;

      case 'session_started':
        setIsActive(true);
        break;

      case 'session_completed':
      case 'session_failed': {
        setIsActive(false);
        setCurrentSpeaker(null);
        setStreamingContent('');
        setStreamingAI(null);
        setIsSessionCompleted(true);

        // Extract commander conclusion from data
        let conclusion: CommanderConclusion | null = null;
        if (data && typeof data === 'object') {
          const sessionData = data as {
            commanderConclusion?: string;
            commanderName?: string;
            commanderId?: AIProvider;
            consensusReached?: boolean;
            agreements?: string[];
            disagreements?: string[];
            nextActions?: string[];
            actionPlan?: ActionPlan;
          };

          if (sessionData.commanderConclusion) {
            conclusion = {
              content: sessionData.commanderConclusion,
              commanderName: sessionData.commanderName || 'Claude Code',
              commanderId: sessionData.commanderId || 'claude-code',
              timestamp: Date.now(),
              agreements: sessionData.agreements,
              disagreements: sessionData.disagreements,
              nextActions: sessionData.nextActions,
            };
            setCommanderConclusion(conclusion);
          }

          // Extract structured action plan
          if (sessionData.actionPlan) {
            setActionPlan(sessionData.actionPlan);
          }
        }

        // Call callback with enhanced data
        callbacksRef.current?.onSessionComplete?.({
          messages,
          commanderConclusion: conclusion || undefined,
          actionPlan: (data as { actionPlan?: ActionPlan })?.actionPlan || null,
          consensusReached: (data as { consensusReached?: boolean })?.consensusReached,
          qualityScore: (data as { qualityScore?: number })?.qualityScore,
        });
        break;
      }

      case 'turn_started':
        if (data && typeof data === 'object' && 'currentSpeaker' in data) {
          const turnData = data as { currentSpeaker: AIProvider };
          setCurrentSpeaker(turnData.currentSpeaker);
          setStreamingContent('');
          setStreamingAI(turnData.currentSpeaker);
        }
        break;

      case 'turn_completed':
        setStreamingContent('');
        break;

      case 'message_chunk':
        if (data && typeof data === 'object' && 'content' in data) {
          const chunk = data as { content: string; ai: AIProvider };
          // Batch chunks: accumulate in ref and flush via rAF to reduce re-renders
          pendingChunksRef.current += chunk.content;
          setStreamingAI(chunk.ai);
          if (rafIdRef.current === null) {
            rafIdRef.current = requestAnimationFrame(() => {
              const batched = pendingChunksRef.current;
              pendingChunksRef.current = '';
              rafIdRef.current = null;
              setStreamingContent(prev => prev + batched);
            });
          }
          callbacksRef.current?.onStreamingToken?.({
            content: chunk.content,
            ai: chunk.ai,
            isComplete: false,
            timestamp: Date.now(),
          });
        }
        break;

      case 'message_complete':
        // Flush any pending streaming chunks before completing
        if (rafIdRef.current !== null) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
        pendingChunksRef.current = '';
        if (data && typeof data === 'object' && 'id' in data) {
          const msgData = data as {
            id: string;
            content: string;
            ai: AIProvider;
            role?: string;
            metadata?: Record<string, unknown>;
          };
          const chatMessage: ChatMessage = {
            id: msgData.id,
            workspaceId: sessionOptionsRef.current?.workspaceId || 'NCO-Dashboard',
            role: (msgData.role as 'user' | 'assistant') || 'assistant',
            content: msgData.content,
            timestamp: Date.now(),
            ai: msgData.ai,
            metadata: msgData.metadata,
          };
          setMessages(prev => [...prev, chatMessage]);
          setStreamingContent('');
          setStreamingAI(null);
          callbacksRef.current?.onMessage?.(chatMessage);
          callbacksRef.current?.onStreamingToken?.({
            content: msgData.content,
            ai: msgData.ai,
            isComplete: true,
            timestamp: Date.now(),
          });
        }
        break;

      case 'error':
        logger.error('[RealtimeChatSession] Server error:', data);
        callbacksRef.current?.onError?.(String(data));
        break;

      default:
        // Handle discussion events from Redis pub/sub
        if (type.startsWith('discussion:')) {
          handleDiscussionEvent(type, data);
        }
    }
  }, [messages]);

  const handleDiscussionEvent = useCallback((type: string, data: unknown) => {
    switch (type) {
      case 'discussion:turn_started':
        if (data && typeof data === 'object' && 'currentSpeaker' in data) {
          setCurrentSpeaker((data as { currentSpeaker: AIProvider }).currentSpeaker);
        }
        break;

      case 'discussion:message':
        if (data && typeof data === 'object' && 'content' in data) {
          const msgData = data as { id?: string; content: string; ai: AIProvider };
          const chatMessage: ChatMessage = {
            id: msgData.id || `msg_${Date.now()}`,
            workspaceId: sessionOptionsRef.current?.workspaceId || 'NCO-Dashboard',
            role: 'assistant',
            content: msgData.content,
            timestamp: Date.now(),
            ai: msgData.ai,
          };
          setMessages(prev => [...prev, chatMessage]);
          callbacksRef.current?.onMessage?.(chatMessage);
        }
        break;

      case 'discussion:completed':
        setIsActive(false);
        callbacksRef.current?.onSessionComplete?.({ messages });
        break;
    }
  }, [messages]);

  // ============================================================================
  // Session Actions
  // ============================================================================

  const createSession = useCallback(async (
    options: Omit<RealtimeSessionOptions, 'onMessage' | 'onStreamingToken' | 'onSessionComplete' | 'onError'>
  ): Promise<string | null> => {
    sessionOptionsRef.current = { ...options } as RealtimeSessionOptions;

    // Ensure connected
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      connect();
      // Wait for connection
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Connection timeout')), 10000);
        const checkConnection = setInterval(() => {
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            clearInterval(checkConnection);
            clearTimeout(timeout);
            resolve();
          }
        }, 100);
      });
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Session creation timeout'));
      }, 15000);

      const messageHandler = (event: MessageEvent) => {
        try {
          const message = JSON.parse(event.data) as WSMessage;
          if (message.type === 'session_created' && message.sessionId) {
            clearTimeout(timeout);
            wsRef.current?.removeEventListener('message', messageHandler);
            setSessionId(message.sessionId);
            setMessages([]); // Clear previous messages
            resolve(message.sessionId);
          }
        } catch {
          // Ignore parse errors
        }
      };

      wsRef.current!.addEventListener('message', messageHandler);
      wsRef.current!.send(JSON.stringify({
        type: 'create_session',
        topic: options.topic,
        participants: options.participants,
        mode: options.mode,
        maxRounds: options.maxRounds || 3,
        workspaceId: options.workspaceId || 'NCO-Dashboard',
      }));
    });
  }, [connect]);

  const startSession = useCallback(() => {
    if (!wsRef.current || !sessionId) return;

    wsRef.current.send(JSON.stringify({
      type: 'start_discussion',
      sessionId,
    }));
    setIsActive(true);
  }, [sessionId]);

  const pauseSession = useCallback(() => {
    if (!wsRef.current || !sessionId) return;

    wsRef.current.send(JSON.stringify({
      type: 'pause_discussion',
      sessionId,
    }));
    setIsActive(false);
  }, [sessionId]);

  const resumeSession = useCallback(() => {
    if (!wsRef.current || !sessionId) return;

    wsRef.current.send(JSON.stringify({
      type: 'resume_discussion',
      sessionId,
    }));
    setIsActive(true);
  }, [sessionId]);

  const endSession = useCallback(() => {
    if (!wsRef.current || !sessionId) return;

    wsRef.current.send(JSON.stringify({
      type: 'end_discussion',
      sessionId,
    }));
    setIsActive(false);
    setCurrentSpeaker(null);
    setStreamingContent('');
    setStreamingAI(null);
  }, [sessionId]);

  const sendUserMessage = useCallback((content: string) => {
    if (!wsRef.current || !sessionId) return;

    wsRef.current.send(JSON.stringify({
      type: 'send_message',
      sessionId,
      content,
      role: 'user',
    }));

    // Add user message to local state
    const userMessage: ChatMessage = {
      id: `user_${Date.now()}`,
      workspaceId: sessionOptionsRef.current?.workspaceId || 'NCO-Dashboard',
      role: 'user',
      content,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, userMessage]);
  }, [sessionId]);

  // Clear commander conclusion (for starting new session)
  const clearConclusion = useCallback(() => {
    setCommanderConclusion(null);
    setIsSessionCompleted(false);
  }, []);

  // ============================================================================
  // Lifecycle
  // ============================================================================

  // Auto-connect on mount
  useEffect(() => {
    connect();
    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  // ============================================================================
  // Return API
  // ============================================================================

  return {
    // Connection state
    isConnected,
    isConnecting,
    connectionError,

    // Session state
    sessionId,
    isActive,
    currentSpeaker,

    // Messages
    messages,
    streamingContent,
    streamingAI,

    // Commander Conclusion & Action Plan
    commanderConclusion,
    actionPlan,
    isSessionCompleted,

    // Actions
    createSession,
    startSession,
    pauseSession,
    resumeSession,
    endSession,
    sendUserMessage,
    clearConclusion,

    // Cleanup
    disconnect,
  };
}

export default useRealtimeChatSession;
