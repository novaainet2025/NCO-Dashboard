/**
import { Server, Type } from 'lucide-react';

 * Real-time Discussion WebSocket Hook
 *
 * Manages WebSocket connections for real-time multi-AI discussion sessions.
 * Features:
 * - Auto-reconnection with exponential backoff
 * - Message streaming and buffering
 * - Session state management
 * - Real-time metrics updates
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import type {
  DiscussionSession,
  DiscussionMessage,
  Participant,
  StreamingMessage,
  SentimentData,
  TopicData,
  CreateSessionOptions,
  TurnChangeEvent,
  InterventionEvent,
  DiscussionWSEvent,
  DiscussionWSEventType,
} from '@/types/realtime-discussion';
// Type guards are functions, not types - import as values
import {
  isTurnChangeEvent,
  isInterventionEvent,
  isSentimentData,
  isTopicData,
} from '@/types/realtime-discussion';

import { logger } from '@/lib/logger';
// ============================================================================
// Hook Options & Return Types
// ============================================================================

export interface UseRealtimeDiscussionOptions {
  /** Existing session ID to reconnect to */
  sessionId?: string;

  /** Auto-connect on mount */
  autoConnect?: boolean;

  /** Callback for new messages */
  onMessage?: (message: DiscussionMessage) => void;

  /** Callback for turn changes */
  onTurnChange?: (data: TurnChangeEvent) => void;

  /** Callback for interventions */
  onIntervention?: (data: InterventionEvent) => void;

  /** Callback for sentiment updates */
  onSentimentUpdate?: (data: SentimentData) => void;

  /** Callback for topic updates */
  onTopicUpdate?: (data: TopicData) => void;

  /** WebSocket URL */
  wsUrl?: string;

  /** Reconnection configuration */
  maxReconnectAttempts?: number;
  reconnectInterval?: number; // milliseconds
  maxBackoffTime?: number; // milliseconds
}

export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'error';

export interface DiscussionMetrics {
  totalMessages: number;
  totalTurns: number;
  completedRounds: number;
  averageResponseTime: number;
  // Additional metrics
  participantCount?: number;
  tokensUsed?: number;
  duration?: number;
}

export interface UseRealtimeDiscussionReturn {
  // Connection state
  isConnected: boolean;
  connectionState: ConnectionState;
  reconnectAttempts: number;
  error: string | null;

  // Session state
  session: DiscussionSession | null;
  participants: Participant[];
  currentSpeaker: string | null;

  // Messages
  messages: DiscussionMessage[];
  streamingMessage: StreamingMessage | null;

  // Analysis data
  sentimentData: SentimentData | null;
  topicData: TopicData | null;
  metrics: DiscussionMetrics | null;

  // Actions
  createSession: (options: CreateSessionOptions) => Promise<string>;
  joinSession: (sessionId: string) => Promise<void>;
  startDiscussion: () => void;
  pauseDiscussion: () => void;
  resumeDiscussion: () => void;
  stopDiscussion: () => void;
  endDiscussion: () => void;
  sendMessage: (content: string) => void;

  // Connection management
  connect: () => void;
  disconnect: () => void;
}

// ============================================================================
// WebSocket Message Types
// ============================================================================

interface WSMessage {
  type: DiscussionWSEventType;
  sessionId?: string;
  data?: unknown;
  timestamp?: number;
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_WS_URL = import.meta.env.VITE_NCO_WS_URL || 'ws://localhost:6201';
const DEFAULT_MAX_RECONNECT = 10;
const DEFAULT_RECONNECT_INTERVAL = 1000;
const DEFAULT_MAX_BACKOFF = 30000;

// ============================================================================
// Hook Implementation
// ============================================================================

export function useRealtimeDiscussion(
  options: UseRealtimeDiscussionOptions = {}
): UseRealtimeDiscussionReturn {
  const {
    sessionId: initialSessionId,
    autoConnect = true,
    onMessage,
    onTurnChange,
    onIntervention,
    onSentimentUpdate,
    onTopicUpdate,
    wsUrl = DEFAULT_WS_URL,
    maxReconnectAttempts = DEFAULT_MAX_RECONNECT,
    reconnectInterval = DEFAULT_RECONNECT_INTERVAL,
    maxBackoffTime = DEFAULT_MAX_BACKOFF,
  } = options;

  // Connection state
  const [connectionState, setConnectionState] = useState<ConnectionState>('disconnected');
  const [reconnectAttempts, setReconnectAttempts] = useState(0);

  // Session state
  const [session, setSession] = useState<DiscussionSession | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [currentSpeaker, setCurrentSpeaker] = useState<string | null>(null);

  // Messages
  const [messages, setMessages] = useState<DiscussionMessage[]>([]);
  const [streamingMessage, setStreamingMessage] = useState<StreamingMessage | null>(null);

  // Analysis data
  const [sentimentData, setSentimentData] = useState<SentimentData | null>(null);
  const [topicData, setTopicData] = useState<TopicData | null>(null);
  const [metrics, setMetrics] = useState<DiscussionMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sessionStartTime = useRef<number>(Date.now());

  // WebSocket reference
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const isIntentionallyClosed = useRef(false);

  // Keep callback refs up to date
  const callbacksRef = useRef({
    onMessage,
    onTurnChange,
    onIntervention,
    onSentimentUpdate,
    onTopicUpdate,
  });

  useEffect(() => {
    callbacksRef.current = {
      onMessage,
      onTurnChange,
      onIntervention,
      onSentimentUpdate,
      onTopicUpdate,
    };
  }, [onMessage, onTurnChange, onIntervention, onSentimentUpdate, onTopicUpdate]);

  // ============================================================================
  // WebSocket Event Handlers
  // ============================================================================

  const handleWSMessage = useCallback((event: MessageEvent) => {
    try {
      const wsMessage = JSON.parse(event.data) as WSMessage;
      handleDiscussionEvent(wsMessage);
    } catch (error) {
      logger.error('[RealtimeDiscussion] Failed to parse WebSocket message:', error);
    }
  }, []);

  const handleDiscussionEvent = useCallback((event: WSMessage) => {
    const { type, sessionId, data } = event;

    switch (type) {
      case 'session_created':
        if (data && typeof data === 'object' && 'id' in data) {
          setSession(data as DiscussionSession);
          setParticipants((data as DiscussionSession).participants || []);
        }
        break;

      case 'session_started':
        if (data && typeof data === 'object' && 'id' in data) {
          setSession(data as DiscussionSession);
        }
        break;

      case 'session_completed':
      case 'session_failed':
        if (data && typeof data === 'object' && 'id' in data) {
          setSession(data as DiscussionSession);
        }
        break;

      case 'participant_joined':
        if (data && typeof data === 'object' && 'ai' in data) {
          setParticipants((prev) => [...prev, data as Participant]);
        }
        break;

      case 'participant_left':
        if (data && typeof data === 'object' && 'ai' in data) {
          const participant = data as Participant;
          setParticipants((prev) => prev.filter((p) => p.ai !== participant.ai));
        }
        break;

      case 'turn_started':
        if (isTurnChangeEvent(data)) {
          setCurrentSpeaker(data.currentSpeaker);
          callbacksRef.current.onTurnChange?.(data);
        }
        break;

      case 'turn_completed':
        if (isTurnChangeEvent(data)) {
          callbacksRef.current.onTurnChange?.(data);
        }
        break;

      case 'message_chunk':
        if (data && typeof data === 'object' && 'content' in data) {
          const chunk = data as StreamingMessage;
          setStreamingMessage(chunk);
        }
        break;

      case 'message_complete':
        if (data && typeof data === 'object' && 'id' in data) {
          const message = data as DiscussionMessage;
          setMessages((prev) => [...prev, message]);
          setStreamingMessage(null);
          callbacksRef.current.onMessage?.(message);
        }
        break;

      case 'intervention_required':
        if (isInterventionEvent(data)) {
          callbacksRef.current.onIntervention?.(data);
        }
        break;

      case 'sentiment_update':
        if (isSentimentData(data)) {
          setSentimentData(data);
          callbacksRef.current.onSentimentUpdate?.(data);
        }
        break;

      case 'topic_update':
        if (isTopicData(data)) {
          setTopicData(data);
          callbacksRef.current.onTopicUpdate?.(data);
        }
        break;

      case 'error':
        logger.error('[RealtimeDiscussion] Server error:', data);
        break;

      default:
        logger.warn('[RealtimeDiscussion] Unhandled event type:', type);
    }
  }, []);

  // ============================================================================
  // Connection Management
  // ============================================================================

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    isIntentionallyClosed.current = false;
    setConnectionState('connecting');

    try {
      const ws = new WebSocket(`${wsUrl}/discussion`);

      ws.onopen = () => {
        setConnectionState('connected');
        setReconnectAttempts(0);

        // Join session if sessionId is provided
        if (initialSessionId) {
          ws.send(JSON.stringify({
            type: 'join_session',
            sessionId: initialSessionId,
          }));
        }
      };

      ws.onmessage = handleWSMessage;

      ws.onerror = (error) => {
        logger.error('[RealtimeDiscussion] WebSocket error:', error);
        setConnectionState('error');
      };

      ws.onclose = () => {
        setConnectionState('disconnected');

        if (!isIntentionallyClosed.current && reconnectAttempts < maxReconnectAttempts) {
          // Attempt reconnection with exponential backoff
          const backoff = Math.min(
            reconnectInterval * Math.pow(2, reconnectAttempts),
            maxBackoffTime
          );

          reconnectTimeoutRef.current = window.setTimeout(() => {
            setReconnectAttempts((prev) => prev + 1);
            connect();
          }, backoff);
        }
      };

      wsRef.current = ws;
    } catch (error) {
      logger.error('[RealtimeDiscussion] Connection failed:', error);
      setConnectionState('error');
    }
  }, [
    wsUrl,
    initialSessionId,
    reconnectAttempts,
    maxReconnectAttempts,
    reconnectInterval,
    maxBackoffTime,
    handleWSMessage,
  ]);

  const disconnect = useCallback(() => {
    isIntentionallyClosed.current = true;

    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setConnectionState('disconnected');
    setReconnectAttempts(0);
  }, []);

  // ============================================================================
  // Session Actions
  // ============================================================================

  const createSession = useCallback(
    async (options: CreateSessionOptions): Promise<string> => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        throw new Error('WebSocket not connected');
      }

      return new Promise((resolve, reject) => {
        const timeoutId = setTimeout(() => {
          reject(new Error('Session creation timeout'));
        }, 10000);

        const handler = (event: MessageEvent) => {
          try {
            const message = JSON.parse(event.data) as WSMessage;
            if (message.type === 'session_created' && message.sessionId) {
              clearTimeout(timeoutId);
              wsRef.current?.removeEventListener('message', handler);
              resolve(message.sessionId);
            }
          } catch (error) {
            // Ignore parse errors
          }
        };

        wsRef.current!.addEventListener('message', handler);
        wsRef.current!.send(JSON.stringify({
          type: 'create_session',
          ...options,
        }));
      });
    },
    []
  );

  const joinSession = useCallback(async (sessionId: string): Promise<void> => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket not connected');
    }

    wsRef.current.send(JSON.stringify({
      type: 'join_session',
      sessionId,
    }));
  }, []);

  const startDiscussion = useCallback(() => {
    if (!wsRef.current || !session) return;

    wsRef.current.send(JSON.stringify({
      type: 'start_discussion',
      sessionId: session.id,
    }));
  }, [session]);

  const endDiscussion = useCallback(() => {
    if (!wsRef.current || !session) return;

    wsRef.current.send(JSON.stringify({
      type: 'end_discussion',
      sessionId: session.id,
    }));
  }, [session]);

  const pauseDiscussion = useCallback(() => {
    if (!wsRef.current || !session) return;

    wsRef.current.send(JSON.stringify({
      type: 'pause_discussion',
      sessionId: session.id,
    }));
  }, [session]);

  const resumeDiscussion = useCallback(() => {
    if (!wsRef.current || !session) return;

    wsRef.current.send(JSON.stringify({
      type: 'resume_discussion',
      sessionId: session.id,
    }));
  }, [session]);

  // Alias for endDiscussion
  const stopDiscussion = endDiscussion;

  const sendMessage = useCallback(
    (content: string) => {
      if (!wsRef.current || !session) return;

      wsRef.current.send(JSON.stringify({
        type: 'send_message',
        sessionId: session.id,
        content,
      }));
    },
    [session]
  );

  // ============================================================================
  // Lifecycle
  // ============================================================================

  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  // ============================================================================
  // Return API
  // ============================================================================

  return {
    // Connection state
    isConnected: connectionState === 'connected',
    connectionState,
    reconnectAttempts,
    error,

    // Session state
    session,
    participants,
    currentSpeaker,

    // Messages
    messages,
    streamingMessage,

    // Analysis data
    sentimentData,
    topicData,
    metrics,

    // Actions
    createSession,
    joinSession,
    startDiscussion,
    pauseDiscussion,
    resumeDiscussion,
    stopDiscussion,
    endDiscussion,
    sendMessage,

    // Connection management
    connect,
    disconnect,
  };
}
