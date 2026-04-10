/**
import { Type } from 'lucide-react';

 * Real-time Discussion WebSocket Types
 *
 * Types for real-time multi-AI discussion sessions with WebSocket streaming.
 */

import type { AIProvider } from './ai-provider';

// ============================================================================
// Discussion Session
// ============================================================================

export type DiscussionStatus = 'idle' | 'starting' | 'active' | 'paused' | 'completed' | 'failed';

export interface DiscussionSession {
  id: string;
  topic: string;
  participants: Participant[];
  status: DiscussionStatus;
  currentSpeaker: string | null;
  currentRound: number;
  totalRounds: number;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  metadata?: Record<string, unknown>;

  // === Workflow Linking (Discussion → Plan → Kanban) ===
  planIds?: string[];              // Plans created from this discussion
  kanbanTaskIds?: string[];        // Direct kanban tasks from this discussion
  workspaceId?: string;            // Workspace context
  // ======================================================
}

export interface Participant {
  ai: AIProvider;
  status: 'idle' | 'speaking' | 'listening' | 'thinking' | 'completed' | 'failed';
  joinedAt: number;
  lastActivityAt: number;
  turnCount: number;
  messageCount: number;
  totalTokens?: number;
}

// ============================================================================
// Discussion Messages
// ============================================================================

export interface DiscussionMessage {
  id: string;
  sessionId: string;
  ai: AIProvider;
  role: 'user' | 'assistant';
  content: string;
  turnNumber: number;
  round: number;
  timestamp: number;
  metadata?: DiscussionMessageMetadata;
}

export interface DiscussionMessageMetadata {
  isIntervention?: boolean;
  sentiment?: 'positive' | 'negative' | 'neutral';
  confidence?: number;
  topics?: string[];
  tokenCount?: number;
  streamingComplete?: boolean;
  [key: string]: unknown;
}

export interface StreamingMessage {
  sessionId: string;
  ai: AIProvider;
  content: string;
  complete: boolean;
  timestamp: number;
}

// ============================================================================
// WebSocket Events
// ============================================================================

export type DiscussionWSEventType =
  | 'session_created'
  | 'session_started'
  | 'session_completed'
  | 'session_failed'
  | 'participant_joined'
  | 'participant_left'
  | 'turn_started'
  | 'turn_completed'
  | 'message_chunk'
  | 'message_complete'
  | 'intervention_required'
  | 'sentiment_update'
  | 'topic_update'
  | 'policy_violation'
  | 'error';

export interface DiscussionWSEvent {
  type: DiscussionWSEventType;
  sessionId: string;
  timestamp: number;
  data?: unknown;
}

export interface TurnChangeEvent {
  sessionId: string;
  previousSpeaker: string | null;
  currentSpeaker: string;
  turnNumber: number;
  round: number;
  timestamp: number;
}

export interface InterventionEvent {
  sessionId: string;
  reason: 'deadlock' | 'policy_violation' | 'timeout' | 'user_request';
  details: string;
  timestamp: number;
  suggestedAction?: string;
}

// ============================================================================
// Analysis & Metrics
// ============================================================================

export interface SentimentData {
  sessionId: string;
  overallSentiment: 'positive' | 'negative' | 'neutral' | 'mixed';
  participantSentiments: Record<AIProvider, {
    positive: number;
    negative: number;
    neutral: number;
  }>;
  trend: 'improving' | 'declining' | 'stable';
  lastUpdated: number;
}

export interface TopicData {
  sessionId: string;
  mainTopics: string[];
  topicEvolution: {
    round: number;
    topics: string[];
    dominantAI: AIProvider;
  }[];
  convergence: number; // 0-1, how aligned participants are
  lastUpdated: number;
}

export interface PolicyViolation {
  sessionId: string;
  ai: AIProvider;
  violationType: 'offensive' | 'off_topic' | 'repetitive' | 'other';
  severity: 'low' | 'medium' | 'high';
  message: string;
  timestamp: number;
  actionTaken: 'warning' | 'skip_turn' | 'remove_participant';
}

export interface SessionMetrics {
  sessionId: string;
  totalMessages: number;
  totalTurns: number;
  completedRounds: number;
  averageResponseTime: number;
  participantStats: Record<AIProvider, {
    messageCount: number;
    turnCount: number;
    averageTokens: number;
    averageResponseTime: number;
  }>;
  lastUpdated: number;
}

// ============================================================================
// Session Configuration
// ============================================================================

export interface CreateSessionOptions {
  topic: string;
  participants: AIProvider[];
  totalRounds?: number;
  turnTimeout?: number; // seconds
  enableSentimentAnalysis?: boolean;
  enableTopicTracking?: boolean;
  moderationLevel?: 'strict' | 'moderate' | 'lenient';
  metadata?: Record<string, unknown>;
}

export interface SessionConfig {
  maxRounds: number;
  turnTimeout: number; // seconds
  responseTimeout: number; // seconds
  enableSentimentAnalysis: boolean;
  enableTopicTracking: boolean;
  moderationLevel: 'strict' | 'moderate' | 'lenient';
  autoIntervention: boolean;
}

// ============================================================================
// Action Plan (Structured Conclusion Output)
// ============================================================================

export interface ActionPlanItem {
  priority: 'P0' | 'P1' | 'P2' | 'P3';
  file?: string;
  action: string;
  command?: string;
}

export interface ActionPlan {
  root_cause: string;
  confidence: 'high' | 'medium' | 'low';
  action_plan: ActionPlanItem[];
  verification?: string;
  unresolved?: string[];
}

// ============================================================================
// Type Guards
// ============================================================================

export function isTurnChangeEvent(data: unknown): data is TurnChangeEvent {
  return (
    typeof data === 'object' &&
    data !== null &&
    'sessionId' in data &&
    'currentSpeaker' in data &&
    'turnNumber' in data
  );
}

export function isInterventionEvent(data: unknown): data is InterventionEvent {
  return (
    typeof data === 'object' &&
    data !== null &&
    'sessionId' in data &&
    'reason' in data &&
    'details' in data
  );
}

export function isSentimentData(data: unknown): data is SentimentData {
  return (
    typeof data === 'object' &&
    data !== null &&
    'sessionId' in data &&
    'overallSentiment' in data &&
    'participantSentiments' in data
  );
}

export function isTopicData(data: unknown): data is TopicData {
  return (
    typeof data === 'object' &&
    data !== null &&
    'sessionId' in data &&
    'mainTopics' in data &&
    'convergence' in data
  );
}
