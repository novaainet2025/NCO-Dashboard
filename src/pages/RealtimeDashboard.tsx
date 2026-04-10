import { isEditableElement } from '@/lib/keyboard-utils';
/**
 * Realtime Dashboard - Real-time AI Discussion Monitoring Center
 *
 * Features:
 * - Session list with clickable entries
 * - Real-time conversation streaming viewer
 * - AI participation visualization
 * - AI provider usage statistics
 *
 * Route: /dashboard
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { systemLogger } from '@/lib/logger';

const log = systemLogger.child('RealtimeDashboard');
import {
  MessageSquare,
  Users,
  Activity,
  BarChart3,
  Radio,
  Clock,
  RefreshCw,
  ChevronRight,
  Eye,
  Zap,
  TrendingUp,
  Circle,
  PlayCircle,
  PauseCircle,
  StopCircle,
  Trash2,
  GitMerge,
  Layers,
  Vote,
  MessagesSquare,
  Handshake,
  Share2,
  Search,
  Filter,
  X,
  FolderOpen,
  Download,
  Edit3,
  Check,
  Plus,
  Minus,
  Workflow,
  Bell,
  BellRing,
  CheckSquare,
  Square,
  Building2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  LayoutGrid,
  Award,
  Sparkles,
  Info,
  Combine,
  Loader2,
  Play,
  Copy,
  RotateCcw,
  Archive,
  FileText,
  Hash,
  ArrowDown,
} from 'lucide-react';
import type { AIProvider } from '@/types/ai-provider';
import MergeDiscussionModal, { type MergeDiscussionConfig } from '@/components/chat/MergeDiscussionModal';
import type { SessionListItem, SessionMode } from '@/lib/chat-session-manager';
import { AI_DISPLAY_NAMES, AI_ICONS } from '@/lib/constants';
import type { ChatMessage } from '@/types/chat';
import { useWorkspace } from '@/context/WorkspaceContext';
import type { ParsedTask } from '@/lib/plan-sync/types';
import { parseTaskPlan } from '@/lib/plan-sync/parser';
import { analyzeTasksForExecution, sortPhases } from '@/lib/ai-task-matcher';
import { generateDetailedPlanFromSession, savePlanToServer, type SessionData } from '@/lib/session-to-plan';
import { eventBus } from '@/lib/workflow/event-bus';
import type { TaskCompletedPayload, TaskStatusChangedPayload } from '@/lib/workflow/types';
import { useDiscussionComplete, emitDiscussionCompleted } from '@/hooks/useDiscussionComplete';
import { CreatePlanFromDiscussionModal } from '@/components/workflow/CreatePlanFromDiscussionModal';
import { PanelGroup, Panel, PanelResizeHandle } from 'react-resizable-panels';
import { Link } from '@/components/common/Link';
import { useNavigation } from '@/context/NavigationContext';
import { toast } from '@/components/ui/toast';

// AI Provider colors for visualization
const AI_PROVIDER_COLORS: Record<AIProvider, string> = {
  'gemini': 'bg-blue-500',
  'gemini-api': 'bg-blue-600',
  'codex': 'bg-green-500',
  'ollama': 'bg-amber-500',
  'claude-code': 'bg-purple-500',
  'copilot': 'bg-cyan-500',
  'cursor-agent': 'bg-pink-500',
  'aider': 'bg-orange-500',
  'opencode': 'bg-gradient-to-r from-purple-500 to-blue-500',
};

// ============================================================================ 
// Types
// ============================================================================ 

interface DiscussionSession {
  id: string;
  workItemId?: string; // Link to the canonical WorkItem model
  topic: string;
  participants: AIProvider[];
  status: 'active' | 'paused' | 'completed' | 'failed';
  createdAt: number;
  messageCount: number;
  currentSpeaker?: string;
  lastActivity?: number;
  mode?: 'discussion' | 'consensus' | 'parallel' | 'delegation' | 'collaboration' | 'cli_auto';
  round?: number;
  conclusion?: string;
  commanderName?: string;
  workspaceId?: string;
  workspaceName?: string;
  /** Source that triggered this session */
  triggerSource?: {
    type: 'auto_trigger' | 'slash_command' | 'manual' | 'api' | 'hook';
    source: string;
    taskId?: string;
    timestamp: number;
  };
  summary?: {
    keyPoints?: string[];
    agreements?: string[];
    disagreements?: string[];
    actionItems?: string[];
    duration?: number;
  };
}

interface RealtimeMessage {
  id: string;
  sessionId: string;
  ai: AIProvider;
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  tokenCount?: number;
}

interface AIUsageStats {
  provider: AIProvider;
  totalMessages: number;
  totalTokens: number;
  avgResponseTime: number;
  successRate: number;
  lastUsed: number;
  isActive: boolean;
}

interface StreamingState {
  sessionId: string;
  ai: AIProvider;
  content: string;
  startTime: number;
}

// ============================================================================ 
// Constants
// ============================================================================ 

// SSE endpoint for real-time updates (no WebSocket - avoids Vite HMR conflict)
const SSE_URL = '/api/realtime/stream';

// Session Templates
interface SessionTemplate {
  id: string;
  name: string;
  description: string;
  mode: 'discussion' | 'consensus' | 'parallel' | 'delegation' | 'collaboration';
  topic: string;
  participants: AIProvider[];
  icon: string;
  color: string;
}

const SESSION_TEMPLATES: SessionTemplate[] = [
  {
    id: 'code-review',
    name: '코드 리뷰',
    description: '여러 AI가 코드를 리뷰하고 개선점을 제안합니다',
    mode: 'parallel',
    topic: '코드 리뷰 및 개선점 분석',
    participants: ['claude-code', 'gemini', 'aider', 'codex'],
    icon: '🔍',
    color: 'bg-blue-500',
  },
  {
    id: 'architecture-design',
    name: '아키텍처 설계',
    description: 'AI들이 토론하여 최적의 아키텍처를 도출합니다',
    mode: 'discussion',
    topic: '시스템 아키텍처 설계 및 기술 선택',
    participants: ['claude-code', 'gemini', 'opencode'],
    icon: '🏗️',
    color: 'bg-purple-500',
  },
  {
    id: 'bug-analysis',
    name: '버그 분석',
    description: '버그의 원인을 분석하고 해결책을 합의합니다',
    mode: 'consensus',
    topic: '버그 원인 분석 및 해결책 합의',
    participants: ['claude-code', 'gemini', 'aider'],
    icon: '🐛',
    color: 'bg-red-500',
  },
  {
    id: 'feature-planning',
    name: '기능 기획',
    description: '새로운 기능을 협업하여 기획합니다',
    mode: 'collaboration',
    topic: '신규 기능 요구사항 분석 및 기획',
    participants: ['claude-code', 'gemini', 'codex', 'cursor-agent'],
    icon: '💡',
    color: 'bg-amber-500',
  },
  {
    id: 'task-delegation',
    name: '작업 위임',
    description: '지휘관이 작업을 분석하고 최적의 AI에게 위임합니다',
    mode: 'delegation',
    topic: '작업 분석 및 최적 AI 선정',
    participants: ['claude-code', 'gemini', 'codex', 'aider'],
    icon: '📋',
    color: 'bg-green-500',
  },
  {
    id: 'performance-optimization',
    name: '성능 최적화',
    description: '성능 병목을 분석하고 최적화 방안을 논의합니다',
    mode: 'parallel',
    topic: '성능 병목 분석 및 최적화 전략',
    participants: ['claude-code', 'gemini', 'codex', 'opencode'],
    icon: '⚡',
    color: 'bg-cyan-500',
  },
];

// ============================================================================ 

const isValidAIProvider = (value?: string): value is AIProvider =>
  typeof value === 'string' && Object.prototype.hasOwnProperty.call(AI_DISPLAY_NAMES, value);

const getPhaseTag = (phase?: string): string | null => {
  if (!phase) return null;
  const match = phase.match(/\d+/);
  return match ? `phase-${match[0]}` : null;
};

const buildDependencyMap = (tasks: ParsedTask[]): Map<number, number[]> => {
  const tasksByPhase = new Map<string, ParsedTask[]>();
  tasks.forEach((task) => {
    const phase = task.phase || 'Phase 1';
    if (!tasksByPhase.has(phase)) {
      tasksByPhase.set(phase, []);
    }
    tasksByPhase.get(phase)!.push(task);
  });

  const orderedPhases = sortPhases(Array.from(tasksByPhase.keys()));
  const dependencies = new Map<number, number[]>();
  const previousPhaseIndices: number[] = [];

  orderedPhases.forEach((phase) => {
    const phaseTasks = (tasksByPhase.get(phase) || []).sort((a, b) => a.index - b.index);
    let lastSequentialIndex: number | null = null;

    phaseTasks.forEach((task) => {
      const nextDeps = [...previousPhaseIndices];

      if (task.isSequential && lastSequentialIndex !== null) {
        nextDeps.push(lastSequentialIndex);
      }

      if (task.isSequential) {
        lastSequentialIndex = task.index;
      }

      dependencies.set(task.index, Array.from(new Set(nextDeps)));
    });

    previousPhaseIndices.push(...phaseTasks.map((task) => task.index));
  });

  return dependencies;
};

const buildDiscussionTranscript = (messages: ChatMessage[]): string =>
  messages
    .map((message) => {
      const speaker = message.role === 'user' ? 'User' : (message.ai || 'AI');
      return `**${speaker}**: ${message.content || ''}`;
    })
    .join('\n\n---\n\n');

const ensureTranscriptInSpec = (spec: string | undefined, transcript: string): string => {
  const safeSpec = spec || '';
  if (!transcript) return safeSpec;
  if (safeSpec.includes('## Discussion Transcript')) return safeSpec;
  return `${safeSpec}\n\n## Discussion Transcript (Raw)\n${transcript}`.trim();
};
// Component: RealtimeDashboard
// ============================================================================ 

export default function RealtimeDashboard() {
  // Workspace Context (centralized workspace management)
  const { navigate } = useNavigation();
  const { currentWorkspace, workspaces: availableWorkspaces, setCurrentWorkspace } = useWorkspace();

  // Discussion → Plan Workflow Integration
  const {
    completedDiscussion,
    showCreatePlanModal,
    closeCreatePlanModal,
    clearCompletedDiscussion,
  } = useDiscussionComplete();

  // State
  const [sessions, setSessions] = useState<DiscussionSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [messages, setMessages] = useState<RealtimeMessage[]>([]);
  const [streamingState, setStreamingState] = useState<StreamingState | null>(null);
  const [aiUsageStats, setAiUsageStats] = useState<AIUsageStats[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Search and Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<string>('all');
  // Default to current workspace for strict isolation (not 'all')
  const [filterWorkspace, setFilterWorkspace] = useState<string>(() => {
    // Try to get from localStorage first for persistence
    const saved = localStorage.getItem('nco-current-workspace');
    return saved || 'NCO-Dashboard';
  });
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [messageSearchQuery, setMessageSearchQuery] = useState('');
  const [showWorkspaceDropdown, setShowWorkspaceDropdown] = useState(false);

  // Edit Session State
  const [editingSession, setEditingSession] = useState<string | null>(null);
  const [editTopic, setEditTopic] = useState('');
  const [editParticipants, setEditParticipants] = useState<string[]>([]);
  const [editWorkspaceName, setEditWorkspaceName] = useState('');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  // Template State
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);

  // Notification State
  const [notifications, setNotifications] = useState<Array<{ id: string; message: string; type: 'info' | 'success' | 'error'; timestamp: number }>>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  // Batch Selection State
  const [selectedSessions, setSelectedSessions] = useState<Set<string>>(new Set());
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [showMergeModal, setShowMergeModal] = useState(false);

  // Auto Refresh State
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(Date.now());

  // Browser Push Notification State
  const [pushEnabled, setPushEnabled] = useState(() => {
    // Load from localStorage
    return localStorage.getItem('nco-push-enabled') === 'true';
  });
  const [pushPermission, setPushPermission] = useState<NotificationPermission>('default');

  // Track expanded messages (collapsed by default after first view)
  const [expandedMessages, setExpandedMessages] = useState<Set<string>>(new Set());
  const [viewedMessages, setViewedMessages] = useState<Set<string>>(new Set());
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());

  // User settings for collapse behavior (persisted to localStorage)
  const [collapseSettings, setCollapseSettings] = useState(() => {
    const saved = localStorage.getItem('nco-collapse-settings');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return { enabled: true, threshold: 300, autoCollapseDelay: 5000 };
      }
    }
    return { enabled: true, threshold: 300, autoCollapseDelay: 5000 };
  });

  // Save collapse settings to localStorage
  useEffect(() => {
    localStorage.setItem('nco-collapse-settings', JSON.stringify(collapseSettings));
  }, [collapseSettings]);

  // Helper function to generate summary from content
  const generateSummary = useCallback((content: string, maxLength: number = 150): string => {
    if (!content) return '';
    // Remove code blocks and excessive whitespace
    const cleaned = content
      .replace(/```[\s\S]*?```/g, '[코드]')
      .replace(/`[^`]+`/g, '[코드]')
      .replace(/\n{2,}/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleaned.length <= maxLength) return cleaned;

    // Find a good break point
    const truncated = cleaned.substring(0, maxLength);
    const lastSpace = truncated.lastIndexOf(' ');
    return (lastSpace > 50 ? truncated.substring(0, lastSpace) : truncated) + '...';
  }, []);

  // Toggle message expansion
  const toggleMessageExpand = useCallback((messageId: string) => {
    setExpandedMessages(prev => {
      const next = new Set(prev);
      if (next.has(messageId)) {
        next.delete(messageId);
      } else {
        next.add(messageId);
      }
      return next;
    });
  }, []);

  const toggleTopicExpand = useCallback((sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedTopics(prev => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  }, []);

  // Mark messages as viewed (initially shown full, then collapsed)
  const markMessagesAsViewed = useCallback((messageIds: string[]) => {
    setViewedMessages(prev => {
      const next = new Set(prev);
      messageIds.forEach(id => next.add(id));
      return next;
    });
  }, []);

  // Check if content is long enough to need collapsing (uses user setting)
  const shouldCollapse = useCallback((content: string): boolean => {
    if (!collapseSettings.enabled) return false;
    return content.length > collapseSettings.threshold;
  }, [collapseSettings.enabled, collapseSettings.threshold]);

  const appendWorkflowMessage = useCallback((sessionId: string, ai: AIProvider, content: string) => {
    const timestamp = Date.now();
    const messageId = `workflow-${sessionId}-${timestamp}-${Math.random().toString(36).slice(2, 8)}`;

    setMessages((prev) => [
      ...prev,
      {
        id: messageId,
        sessionId,
        ai,
        content,
        timestamp,
      },
    ]);

    setSessions((prev) =>
      prev.map((session) =>
        session.id === sessionId
          ? {
              ...session,
              messageCount: (session.messageCount || 0) + 1,
              lastActivity: timestamp,
            }
          : session
      )
    );
  }, []);

  // Refs
  const eventSourceRef = useRef<EventSource | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [isUserScrolling, setIsUserScrolling] = useState(false);
  const isUserScrollingRef = useRef(false);
  const scrollRafRef = useRef<number | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;
  const streamingStateRef = useRef<StreamingState | null>(null);
  const pushSettingsRef = useRef<{ enabled: boolean; permission: NotificationPermission }>({
    enabled: false,
    permission: 'default',
  });

  // Keep ref in sync with state for event handlers
  useEffect(() => {
    streamingStateRef.current = streamingState;
  }, [streamingState]);

  // Keep push settings ref in sync with state
  useEffect(() => {
    pushSettingsRef.current = { enabled: pushEnabled, permission: pushPermission };
  }, [pushEnabled, pushPermission]);

  // Handle scroll events to detect user scrolling
  const handleScroll = useCallback(() => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 80;
    if (isAtBottom) {
      setIsUserScrolling(false);
      isUserScrollingRef.current = false;
    }
  }, []);

  // Detect user scrolling up via wheel
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.deltaY < 0) {
      setIsUserScrolling(true);
      isUserScrollingRef.current = true;
    }
  }, []);

  useEffect(() => {
    const unsubscribeCompleted = eventBus.on('TASK_COMPLETED', (event) => {
      const payload = event.payload as TaskCompletedPayload;
      const sessionId = event.metadata?.sessionId || payload.sourceDiscussionId;
      if (!sessionId) return;

      const ai = isValidAIProvider(payload.completedBy) ? payload.completedBy : 'claude-code';
      const content = [
        '✅ Kanban Task Completed',
        `Task ID: ${payload.taskId}`,
        payload.result ? `\n${payload.result}` : '',
      ]
        .join('\n')
        .trim();

      appendWorkflowMessage(sessionId, ai, content);
    });

    const unsubscribeStatus = eventBus.on('TASK_STATUS_CHANGED', (event) => {
      const payload = event.payload as TaskStatusChangedPayload;
      const sessionId = event.metadata?.sessionId;
      if (!sessionId) return;

      if (payload.newStatus !== 'blocked' && payload.newStatus !== 'completed') {
        return;
      }

      const content = [
        '⚠️ Kanban Task Status Changed',
        `Task ID: ${payload.taskId}`,
        `Status: ${payload.newStatus}`,
        payload.reason ? `\n${payload.reason}` : '',
      ]
        .join('\n')
        .trim();

      appendWorkflowMessage(sessionId, 'claude-code', content);
    });

    return () => {
      unsubscribeCompleted();
      unsubscribeStatus();
    };
  }, [appendWorkflowMessage]);

  // Sync filterWorkspace with centralized currentWorkspace and reload data
  useEffect(() => {
    if (currentWorkspace) {
      // Filter by workspace name (matching workspaceName or workspaceId in sessions)
      setFilterWorkspace(currentWorkspace.name);
      // Reload data with new workspace filter for strict isolation
      loadInitialData(currentWorkspace.name);
    } else {
      setFilterWorkspace('all');
    }
  }, [currentWorkspace]);

  // Auto-collapse messages after configured delay (default 5 seconds)
  useEffect(() => {
    if (!collapseSettings.enabled) return;

    // Find messages that haven't been marked as viewed yet
    const unviewedLongMessages = messages.filter(
      msg => shouldCollapse(msg.content) && !viewedMessages.has(msg.id)
    );

    if (unviewedLongMessages.length > 0) {
      const timer = setTimeout(() => {
        markMessagesAsViewed(unviewedLongMessages.map(m => m.id));
      }, collapseSettings.autoCollapseDelay);

      return () => clearTimeout(timer);
    }
  }, [messages, viewedMessages, shouldCollapse, markMessagesAsViewed, collapseSettings.enabled, collapseSettings.autoCollapseDelay]);

  // Keyboard shortcuts for expand/collapse
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle when not in input/textarea
      if (isEditableElement(e)) return;

      // Ctrl/Cmd + E: Expand all messages
      if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
        e.preventDefault();
        setExpandedMessages(new Set(messages.map(m => m.id)));
      }

      // Ctrl/Cmd + Shift + E: Collapse all messages
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'E') {
        e.preventDefault();
        setExpandedMessages(new Set());
        markMessagesAsViewed(messages.map(m => m.id));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [messages, markMessagesAsViewed]);

  // ============================================================================ 
  // Auto-select session from URL parameter
  // ============================================================================ 

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlSessionId = urlParams.get('sessionId');

    if (urlSessionId && sessions.length > 0 && !selectedSession) {
      // Check if the session exists
      const sessionExists = sessions.some(s => s.id === urlSessionId);
      if (sessionExists) {
        log.debug('[RealtimeDashboard] Auto-selecting session from URL:', urlSessionId);
        setSelectedSession(urlSessionId);
        // Load messages for the session
        fetch(`/api/realtime/sessions/${urlSessionId}/messages`)
          .then(res => res.ok ? res.json() : Promise.reject('Failed to load'))
          .then(data => setMessages(data.messages || []))
          .catch(err => log.error('[RealtimeDashboard] Failed to load session messages:', err));
      } else {
        log.debug('[RealtimeDashboard] Session from URL not found, waiting for SSE:', urlSessionId);
      }
    }
  }, [sessions, selectedSession]);

  // ============================================================================ 
  // Browser Push Notification
  // ============================================================================ 

  // Check notification permission on mount
  useEffect(() => {
    if ('Notification' in window) {
      setPushPermission(Notification.permission);
    }
  }, []);

  // Request push notification permission
  const requestPushPermission = useCallback(async () => {
    if (!('Notification' in window)) {
      setNotifications(prev => [{
        id: `notif_${Date.now()}`,
        message: '이 브라우저는 알림을 지원하지 않습니다',
        type: 'error',
        timestamp: Date.now()
      }, ...prev.slice(0, 9)]);
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setPushPermission(permission);

      if (permission === 'granted') {
        setPushEnabled(true);
        localStorage.setItem('nco-push-enabled', 'true');
        setNotifications(prev => [{
          id: `notif_${Date.now()}`,
          message: '브라우저 알림이 활성화되었습니다',
          type: 'success',
          timestamp: Date.now()
        }, ...prev.slice(0, 9)]);
      } else if (permission === 'denied') {
        setPushEnabled(false);
        localStorage.setItem('nco-push-enabled', 'false');
        setNotifications(prev => [{
          id: `notif_${Date.now()}`,
          message: '알림 권한이 거부되었습니다. 브라우저 설정에서 변경하세요.',
          type: 'error',
          timestamp: Date.now()
        }, ...prev.slice(0, 9)]);
      }
    } catch (error) {
      log.error('[RealtimeDashboard] Notification permission error:', error);
    }
  }, []);

  // Toggle push notifications
  const togglePushNotifications = useCallback(() => {
    if (pushPermission !== 'granted') {
      requestPushPermission();
    } else {
      const newState = !pushEnabled;
      setPushEnabled(newState);
      localStorage.setItem('nco-push-enabled', newState ? 'true' : 'false');
      setNotifications(prev => [{
        id: `notif_${Date.now()}`,
        message: newState ? '브라우저 알림 활성화됨' : '브라우저 알림 비활성화됨',
        type: 'info',
        timestamp: Date.now()
      }, ...prev.slice(0, 9)]);
    }
  }, [pushPermission, pushEnabled, requestPushPermission]);

  // Send browser push notification (uses ref for SSE event handlers)
  const sendPushNotification = useCallback((title: string, body: string, icon?: string) => {
    const { enabled, permission } = pushSettingsRef.current;
    if (!enabled || permission !== 'granted') return;
    if (!('Notification' in window)) return;

    try {
      const notification = new Notification(title, {
        body,
        icon: icon || '/nco-icon.png',
        badge: '/nco-badge.png',
        tag: `nco-${Date.now()}`,
        requireInteraction: false,
        silent: false,
      });

      // Auto close after 5 seconds
      setTimeout(() => notification.close(), 5000);

      // Focus window on click
      notification.onclick = () => {
        // window.focus(); // Removed to prevent focus stealing
        notification.close();
      };
    } catch (error) {
      log.error('[RealtimeDashboard] Push notification error:', error);
    }
  }, []);

  // ============================================================================ 
  // SSE Connection (Server-Sent Events - avoids Vite HMR conflicts)
  // ============================================================================ 

  const connectSSE = useCallback(() => {
    // Skip if max attempts reached or already connected
    if (reconnectAttempts.current >= maxReconnectAttempts) {
      log.debug('[RealtimeDashboard] Max reconnection attempts reached');
      return;
    }

    if (eventSourceRef.current?.readyState === EventSource.OPEN) return;
    if (eventSourceRef.current?.readyState === EventSource.CONNECTING) return;

    try {
      reconnectAttempts.current++;
      log.debug(`[RealtimeDashboard] Connecting to SSE (attempt ${reconnectAttempts.current})`);

      const eventSource = new EventSource(SSE_URL);

      eventSource.onopen = () => {
        setIsConnected(true);
        reconnectAttempts.current = 0;
        log.debug('[RealtimeDashboard] SSE connected');
      };

      // Handle specific event types
      eventSource.addEventListener('connected', () => {
        log.debug('[RealtimeDashboard] SSE connection confirmed');
      });

      eventSource.addEventListener('init', async (event) => {
        try {
          const data = JSON.parse(event.data);
          const realtimeSessions = data.sessions || [];

          // Load saved discussions from DB and merge with realtime sessions
          try {
            const dbRes = await fetch('/api/discussions/recent');
            if (dbRes.ok) {
              const dbData = await dbRes.json();
              const dbSessions = (dbData.discussions || []).map((d: Record<string, unknown>) => ({
                id: d.id as string,
                topic: d.topic as string,
                participants: d.participants as AIProvider[] || [],
                status: (d.status as DiscussionSession['status']) || 'completed',
                createdAt: new Date(d.created_at as string).getTime(),
                messageCount: d.message_count as number || 0,
                mode: d.mode as DiscussionSession['mode'],
                conclusion: d.conclusion as string,
                commanderName: d.commander_name as string,
                summary: d.summary,
              }));

              // Merge: realtime sessions first, then DB sessions (avoiding duplicates)
              const realtimeIds = new Set(realtimeSessions.map((s: DiscussionSession) => s.id));
              const uniqueDbSessions = dbSessions.filter((s: DiscussionSession) => !realtimeIds.has(s.id));
              setSessions([...realtimeSessions, ...uniqueDbSessions]);
            } else {
              setSessions(realtimeSessions);
            }
          } catch {
            setSessions(realtimeSessions);
          }

          setIsLoading(false);
        } catch (error) {
          log.error('[RealtimeDashboard] Init parse error:', error);
        }
      });

      eventSource.addEventListener('session_created', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Session created:', data.session?.id, data.mode);
          setSessions((prev) => {
            const exists = prev.some((s) => s.id === data.session?.id);
            if (exists) {
              return prev.map((s) =>
                s.id === data.session.id ? { ...data.session, messageCount: 0 } : s
              );
            }
            return [{ ...data.session, messageCount: 0 }, ...prev];
          });
          // Auto-select newly created session and clear old messages
          if (data.session?.id) {
            setSelectedSession(data.session.id);
            setMessages([]); // Clear messages for new session
            setStreamingState(null); // Clear streaming state

            // 🔔 새 세션 알림 추가
            const modeLabels: Record<string, string> = {
              discussion: '토론', consensus: '합의', parallel: '병렬',
              delegation: '위임', collaboration: '협업'
            };
            const modeLabel = modeLabels[data.session.mode || 'discussion'] || '세션';
            setNotifications(prev => [{
              id: `notif_${Date.now()}`,
              message: `🚀 새 ${modeLabel} 시작: ${data.session.topic?.substring(0, 30) || 'NCO AI 세션'}`,
              type: 'success' as const,
              timestamp: Date.now()
            }, ...prev.slice(0, 9)]); // 최대 10개 알림 유지

            // 🔔 Browser Push Notification
            sendPushNotification(
              `NCO AI ${modeLabel} 시작`,
              data.session.topic?.substring(0, 100) || 'NCO AI 세션이 시작되었습니다'
            );
          }
        } catch (error) {
          log.error('[RealtimeDashboard] Session created parse error:', error);
        }
      });

      eventSource.addEventListener('speaker_change', (event) => {
        try {
          const data = JSON.parse(event.data);
          setSessions((prev) =>
            prev.map((s) =>
              s.id === data.sessionId
                ? { ...s, currentSpeaker: data.speaker, lastActivity: Date.now() }
                : s
            )
          );
        } catch (error) {
          log.error('[RealtimeDashboard] Speaker change parse error:', error);
        }
      });

      eventSource.addEventListener('ai_thinking', (event) => {
        try {
          const data = JSON.parse(event.data);
          setStreamingState({
            sessionId: data.sessionId,
            ai: data.ai,
            content: '🤔 생각 중...',
            startTime: Date.now(),
          });
        } catch (error) {
          log.error('[RealtimeDashboard] AI thinking parse error:', error);
        }
      });

      eventSource.addEventListener('message_chunk', (event) => {
        try {
          const data = JSON.parse(event.data);
          setStreamingState({
            sessionId: data.sessionId,
            ai: data.ai,
            content: data.accumulated || data.chunk,
            startTime: streamingStateRef.current?.startTime || Date.now(),
          });
        } catch (error) {
          log.error('[RealtimeDashboard] Message chunk parse error:', error);
        }
      });

      eventSource.addEventListener('message_complete', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Message complete:', data.message?.ai, data.sessionId);
          if (data.message) {
            // Add message to the list
            setMessages((prev) => {
              const newMessages = [...prev, data.message];
              log.debug('[RealtimeDashboard] Total messages:', newMessages.length);
              return newMessages;
            });
            // Update session message count
            setSessions((prev) =>
              prev.map((s) =>
                s.id === data.sessionId || s.id === data.message?.sessionId
                  ? { ...s, messageCount: (s.messageCount || 0) + 1, lastActivity: Date.now() }
                  : s
              )
            );
          }
          setStreamingState(null);
        } catch (error) {
          log.error('[RealtimeDashboard] Message complete parse error:', error);
        }
      });

      eventSource.addEventListener('round_start', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Round start:', data.round, '/', data.totalRounds);
          setSessions((prev) =>
            prev.map((s) =>
              s.id === data.sessionId ? { ...s, round: data.round, lastActivity: Date.now() } : s
            )
          );
        } catch (error) {
          log.error('[RealtimeDashboard] Round start parse error:', error);
        }
      });

      eventSource.addEventListener('round_complete', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Round complete:', data.round);
          setSessions((prev) =>
            prev.map((s) => (s.id === data.sessionId ? { ...s, lastActivity: Date.now() } : s))
          );
        } catch (error) {
          log.error('[RealtimeDashboard] Round complete parse error:', error);
        }
      });

      eventSource.addEventListener('session_completed', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Session completed:', data.sessionId, data.mode, 'Conclusion:', data.commanderConclusion?.substring(0, 50));
          setSessions((prev) =>
            prev.map((s) =>
              s.id === data.sessionId ? {
                ...s,
                status: 'completed',
                currentSpeaker: undefined,
                mode: data.mode,
                conclusion: data.commanderConclusion,
                actionPlan: data.actionPlan || null,
                commanderName: data.commander?.name,
                summary: data.summary,
              } : s
            )
          );
          setStreamingState(null);

          // 🔔 Browser Push Notification for session completion
          const modeLabels: Record<string, string> = {
            discussion: '토론', consensus: '합의', parallel: '병렬',
            delegation: '위임', collaboration: '협업'
          };
          const modeLabel = modeLabels[data.mode || 'discussion'] || '세션';
          sendPushNotification(
            `NCO AI ${modeLabel} 완료`,
            data.commanderConclusion?.substring(0, 100) || `${modeLabel}이 완료되었습니다`
          );
        } catch (error) {
          log.error('[RealtimeDashboard] Session completed parse error:', error);
        }
      });

      eventSource.addEventListener('consensus_status', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Consensus status:', data.agreeCount, '/', data.totalParticipants, 'reached:', data.consensusReached);
        } catch (error) {
          log.error('[RealtimeDashboard] Consensus status parse error:', error);
        }
      });

      eventSource.addEventListener('parallel_start', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Parallel start:', data.participants?.length, 'participants');
        } catch (error) {
          log.error('[RealtimeDashboard] Parallel start parse error:', error);
        }
      });

      eventSource.addEventListener('session_deleted', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Session deleted:', data.sessionId);
          setSessions((prev) => prev.filter((s) => s.id !== data.sessionId));
        } catch (error) {
          log.error('[RealtimeDashboard] Session deleted parse error:', error);
        }
      });

      eventSource.addEventListener('session_updated', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Session updated:', data.sessionId);
          setSessions((prev) =>
            prev.map((s) => (s.id === data.sessionId ? { ...s, ...data.session } : s))
          );
        } catch (error) {
          log.error('[RealtimeDashboard] Session updated parse error:', error);
        }
      });

      // Delegation mode events
      eventSource.addEventListener('delegation_start', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Delegation start:', data.delegator, '->', data.delegates);
          setSessions((prev) =>
            prev.map((s) =>
              s.id === data.sessionId ? { ...s, mode: 'delegation' as const, lastActivity: Date.now() } : s
            )
          );
        } catch (error) {
          log.error('[RealtimeDashboard] Delegation start parse error:', error);
        }
      });

      // Collaboration mode events
      eventSource.addEventListener('collaboration_start', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Collaboration start:', data.coordinator, 'coordinating', data.participants?.length, 'participants');
          setSessions((prev) =>
            prev.map((s) =>
              s.id === data.sessionId ? { ...s, mode: 'collaboration' as const, lastActivity: Date.now() } : s
            )
          );
        } catch (error) {
          log.error('[RealtimeDashboard] Collaboration start parse error:', error);
        }
      });

      eventSource.addEventListener('collaboration_phase', (event) => {
        try {
          const data = JSON.parse(event.data);
          log.debug('[RealtimeDashboard] Collaboration phase:', data.phase, `(${data.phaseNumber}/${data.totalPhases})`);
        } catch (error) {
          log.error('[RealtimeDashboard] Collaboration phase parse error:', error);
        }
      });

      eventSource.addEventListener('heartbeat', () => {
        // Keep-alive heartbeat - no action needed
      });

      eventSource.onerror = () => {
        setIsConnected(false);
        eventSourceRef.current?.close();
        eventSourceRef.current = null;

        // Auto-reconnect with exponential backoff
        if (reconnectAttempts.current < maxReconnectAttempts) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
          log.debug(`[RealtimeDashboard] SSE error, reconnecting in ${delay}ms`);
          reconnectTimeoutRef.current = window.setTimeout(() => {
            connectSSE();
          }, delay);
        }
      };

      eventSourceRef.current = eventSource;
    } catch (error) {
      log.error('[RealtimeDashboard] SSE connection failed:', error);
    }
  }, []);

  // ============================================================================ 
  // Lifecycle
  // ============================================================================ 

  useEffect(() => {
    connectSSE();
    loadInitialData();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      eventSourceRef.current?.close();
    };
  }, [connectSSE]);

  // Auto-scroll messages - batched via rAF to prevent jitter during streaming
  useEffect(() => {
    if (isUserScrollingRef.current) return;

    if (scrollRafRef.current) {
      cancelAnimationFrame(scrollRafRef.current);
    }
    scrollRafRef.current = requestAnimationFrame(() => {
      if (messagesContainerRef.current && !isUserScrollingRef.current) {
        messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
      }
      scrollRafRef.current = null;
    });

    return () => {
      if (scrollRafRef.current) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, [messages, streamingState]);

  // Auto-refresh data every 30 seconds when enabled
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      loadInitialData();
      setLastRefresh(Date.now());
    }, 30000);

    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Manual refresh handler
  const handleManualRefresh = useCallback(() => {
    loadInitialData();
    setLastRefresh(Date.now());
  }, []);

  // ============================================================================ 
  // Data Loading (Fallback REST API)
  // ============================================================================ 

  const loadInitialData = async (workspaceFilter?: string) => {
    try {
      // Use provided filter or current filterWorkspace state
      const wsFilter = workspaceFilter || filterWorkspace;

      // Build sessions URL with workspace filter for strict isolation
      const sessionsUrl = new URL('/api/realtime/sessions', window.location.origin);
      if (wsFilter && wsFilter !== 'all') {
        sessionsUrl.searchParams.set('workspace', wsFilter);
      }

      // Load sessions from REST API with workspace filter
      const sessionsRes = await fetch(sessionsUrl.toString());
      if (sessionsRes.ok) {
        const data = await sessionsRes.json();
        setSessions(data.sessions || []);
      }

      // Load AI usage stats
      const statsRes = await fetch('/api/ai-providers/usage-stats');
      if (statsRes.ok) {
        const data = await statsRes.json();
        setAiUsageStats(data.stats || []);
      }

      // Load saved discussions from database
      await loadSavedDiscussions();
    } catch (error) {
      log.error('[RealtimeDashboard] Failed to load initial data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadSavedDiscussions = async () => {
    try {
      const res = await fetch('/api/discussions/recent');
      if (res.ok) {
        const data = await res.json();
        if (data.discussions && data.discussions.length > 0) {
          // Merge saved discussions with current sessions (avoiding duplicates)
          setSessions((prev) => {
            const existingIds = new Set(prev.map((s) => s.id));
            const newSessions = data.discussions
              .filter((d: Record<string, unknown>) => !existingIds.has(d.id as string))
              .map((d: Record<string, unknown>) => ({
                id: d.id as string,
                topic: d.topic as string,
                participants: d.participants as AIProvider[] || [],
                status: d.status as DiscussionSession['status'],
                createdAt: new Date(d.created_at as string).getTime(),
                messageCount: d.message_count as number || 0,
                mode: d.mode as DiscussionSession['mode'],
                conclusion: d.conclusion as string,
                commanderName: d.commander_name as string,
                summary: d.summary,
              }));
            return [...prev, ...newSessions];
          });
        }
      }
    } catch (error) {
      log.error('[RealtimeDashboard] Failed to load saved discussions:', error);
    }
  };

  // ============================================================================ 
  // Actions
  // ============================================================================ 

  const selectSession = (sessionId: string) => {
    setSelectedSession(sessionId);
    // Load session messages via REST API
    // SSE will automatically deliver real-time updates for all sessions
    loadSessionMessages(sessionId);
  };

  const loadSessionMessages = async (sessionId: string) => {
    try {
      const res = await fetch(`/api/realtime/sessions/${sessionId}/messages`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.messages || []);
      }
    } catch (error) {
      log.error('[RealtimeDashboard] Failed to load messages:', error);
    }
  };

  const refreshData = () => {
    loadInitialData();
    if (selectedSession) {
      loadSessionMessages(selectedSession);
    }
  };

  const startDemoDiscussion = async () => {
    try {
      const response = await fetch('/api/realtime/start-demo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to start demo discussion');
      }

      // Session created event will be received via SSE
      log.debug('[RealtimeDashboard] Demo discussion started');

      // Ensure SSE is connected for real-time updates
      if (!eventSourceRef.current || eventSourceRef.current.readyState !== EventSource.OPEN) {
        reconnectAttempts.current = 0;
        connectSSE();
      }
    } catch (error) {
      log.error('[RealtimeDashboard] Failed to start demo:', error);
    }
  };

  const isStartingDemo = false;

  // ============================================================================ 
  // Render Helpers
  // ============================================================================ 

  const getStatusIcon = (status: DiscussionSession['status']) => {
    switch (status) {
      case 'active':
        return <PlayCircle className="w-4 h-4 text-green-500" />;
      case 'paused':
        return <PauseCircle className="w-4 h-4 text-yellow-500" />;
      case 'completed':
        return <StopCircle className="w-4 h-4 text-blue-500" />;
      case 'failed':
        return <StopCircle className="w-4 h-4 text-red-500" />;
      default:
        return <Circle className="w-4 h-4 text-gray-500" />;
    }
  };

  const getStatusColor = (status: DiscussionSession['status']) => {
    switch (status) {
      case 'active':
        return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'paused':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
      case 'completed':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'failed':
        return 'bg-red-500/20 text-red-400 border-red-500/30';
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m`;
  };

  // Get unique workspaces from sessions (both workspaceId and workspaceName)
  const sessionWorkspaces = React.useMemo(() => {
    const ws = new Map<string, string>(); // name -> displayName
    sessions.forEach((s) => {
      if (s.workspaceName) {
        ws.set(s.workspaceName, s.workspaceName);
      } else if (s.workspaceId) {
        ws.set(s.workspaceId, s.workspaceId);
      }
    });
    return Array.from(ws.entries()).map(([key, display]) => ({ key, display }));
  }, [sessions]);

  // Filter sessions based on search and filters
  const filteredSessions = React.useMemo(() => {
    return sessions.filter((session) => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesTopic = session.topic.toLowerCase().includes(query);
        const matchesId = session.id.toLowerCase().includes(query);
        const matchesParticipant = session.participants.some((p) => p.toLowerCase().includes(query));
        if (!matchesTopic && !matchesId && !matchesParticipant) return false;
      }

      // Mode filter
      if (filterMode !== 'all' && session.mode !== filterMode) return false;

      // Workspace filter - match both workspaceName and workspaceId
      if (filterWorkspace !== 'all') {
        const matchesName = session.workspaceName?.toLowerCase() === filterWorkspace.toLowerCase();
        const matchesId = session.workspaceId?.toLowerCase() === filterWorkspace.toLowerCase();
        if (!matchesName && !matchesId) return false;
      }

      // Status filter
      if (filterStatus !== 'all' && session.status !== filterStatus) return false;

      return true;
    });
  }, [sessions, searchQuery, filterMode, filterWorkspace, filterStatus]);

  // Filter messages for selected session
  const sessionMessages = selectedSession ? messages.filter((m) => m.sessionId === selectedSession) : [];

  // Filter messages by search query
  const filteredMessages = React.useMemo(() => {
    if (!messageSearchQuery) return sessionMessages;
    const query = messageSearchQuery.toLowerCase();
    return sessionMessages.filter((m) =>
      m.content.toLowerCase().includes(query) ||
      m.ai.toLowerCase().includes(query)
    );
  }, [sessionMessages, messageSearchQuery]);

  // Highlight search text in message content
  const highlightText = (text: string, query: string) => {
    if (!query) return text;
    const parts = text.split(new RegExp(`(${query})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase()
        ? <mark key={i} className="bg-yellow-500/30 text-yellow-200 rounded px-0.5">{part}</mark>
        : part
    );
  };

  const selectedSessionData = sessions.find((s) => s.id === selectedSession);

  // Export session as JSON
  const exportSession = (sessionId: string, e: React.MouseEvent, format: 'json' | 'markdown' = 'json') => {
    e.stopPropagation();
    const session = sessions.find((s) => s.id === sessionId);
    const sessionMsgs = messages.filter((m) => m.sessionId === sessionId);

    if (format === 'markdown') {
      // Markdown 내보내기 (NCO AI 토론 결과 기반 구현)
      const modeLabels: Record<string, string> = {
        discussion: '토론', consensus: '합의', parallel: '병렬',
        delegation: '위임', collaboration: '협업'
      };
      const modeLabel = modeLabels[session?.mode || 'discussion'] || '세션';

      let markdown = `# NCO AI ${modeLabel} 세션\n\n`;
      markdown += `**주제:** ${session?.topic || 'N/A'}\n\n`;
      markdown += `**모드:** ${modeLabel}\n\n`;
      markdown += `**참여 AI:** ${session?.participants?.join(', ') || 'N/A'}\n\n`;
      markdown += `**상태:** ${session?.status || 'N/A'}\n\n`;
      markdown += `**생성 시간:** ${session?.createdAt ? new Date(session.createdAt).toLocaleString('ko-KR') : 'N/A'}\n\n`;
      markdown += `**메시지 수:** ${session?.messageCount || sessionMsgs.length}\n\n`;

      if (session?.conclusion) {
        markdown += `## 최종 결론\n\n${session.conclusion}\n\n`;
      }

      if (sessionMsgs.length > 0) {
        markdown += `## 대화 내용\n\n`;
        sessionMsgs.forEach((msg, idx) => {
          const aiName = AI_DISPLAY_NAMES[msg.ai as AIProvider] || msg.ai;
          const time = new Date(msg.timestamp).toLocaleTimeString('ko-KR');
          markdown += `### ${idx + 1}. ${aiName} (${time})\n\n`;
          markdown += `${msg.content}\n\n`;
          markdown += `---\n\n`;
        });
      }

      markdown += `\n\n*내보내기 시간: ${new Date().toLocaleString('ko-KR')}*\n`;
      markdown += `*NCO Dashboard - 실시간 AI 소통 시스템*\n`;

      const blob = new Blob([markdown], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `session-${sessionId}.md`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      // JSON 내보내기 (기존 로직)
      const exportData = {
        session,
        messages: sessionMsgs,
        exportedAt: new Date().toISOString(),
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `session-${sessionId}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  // Clear all filters
  const clearFilters = () => {
    setSearchQuery('');
    setFilterMode('all');
    setFilterWorkspace('all');
    setFilterStatus('all');
  };

  // Sort sessions by createdAt (newest first)
  const sortedSessions = [...sessions].sort((a, b) => b.createdAt - a.createdAt);

  // Get mode icon
  const getModeIcon = (mode?: string) => {
    switch (mode) {
      case 'discussion':
        return <MessagesSquare className="w-3 h-3" />;
      case 'consensus':
        return <Vote className="w-3 h-3" />;
      case 'parallel':
        return <Layers className="w-3 h-3" />;
      case 'delegation':
        return <GitMerge className="w-3 h-3" />;
      case 'collaboration':
        return <Handshake className="w-3 h-3" />;
      default:
        return <MessageSquare className="w-3 h-3" />;
    }
  };

  // Get mode label in Korean
  const getModeLabel = (mode?: string) => {
    switch (mode) {
      case 'discussion':
        return '토론';
      case 'consensus':
        return '합의';
      case 'parallel':
        return '병렬';
      case 'delegation':
        return '위임';
      case 'collaboration':
        return '협업';
      default:
        return '대화';
    }
  };

  // Get mode color class for badges and highlights
  const getModeColor = (mode?: string) => {
    switch (mode) {
      case 'discussion':
        return 'bg-amber-500/20 text-amber-400 border-amber-500/50';
      case 'consensus':
        return 'bg-green-500/20 text-green-400 border-green-500/50';
      case 'parallel':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/50';
      case 'delegation':
        return 'bg-purple-500/20 text-purple-400 border-purple-500/50';
      case 'collaboration':
        return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50';
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/50';
    }
  };

  // Get mode accent color for borders and highlights
  const getModeAccent = (mode?: string) => {
    switch (mode) {
      case 'discussion':
        return 'border-l-amber-500';
      case 'consensus':
        return 'border-l-green-500';
      case 'parallel':
        return 'border-l-blue-500';
      case 'delegation':
        return 'border-l-purple-500';
      case 'collaboration':
        return 'border-l-cyan-500';
      default:
        return 'border-l-gray-500';
    }
  };

  // Delete session (handles both in-memory and DB sessions)
  const deleteSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent session selection
    if (!confirm('이 토론을 삭제하시겠습니까?')) return;

    try {
      // Use realtime endpoint which handles both memory and DB deletion
      const response = await fetch(`/api/realtime/sessions/${sessionId}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (selectedSession === sessionId) {
          setSelectedSession(null);
          setMessages([]);
        }
        log.debug(`[RealtimeDashboard] Session deleted: ${sessionId}`);
      } else {
        log.error('Failed to delete session:', response.status);
      }
    } catch (error) {
      log.error('Delete error:', error);
    }
  };

  // Restart session - create new discussion with same topic and participants
  const restartSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    if (!confirm(`이 토론을 재실행하시겠습니까?\n\n주제: ${session.topic}\n참가자: ${session.participants.map(p => AI_DISPLAY_NAMES[p] || p).join(', ')}\n\n같은 주제와 AI로 새 토론이 시작됩니다.`)) return;

    try {
      // Show loading feedback
      const loadingToast = document.createElement('div');
      loadingToast.className = 'fixed top-4 right-4 bg-blue-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 flex items-center gap-2';
      loadingToast.innerHTML = '<span class="animate-spin">⏳</span> 새 AI 토론 시작 중...';
      document.body.appendChild(loadingToast);

      // Call the REAL discussion endpoint that actually starts AI conversation
      const response = await fetch('/api/realtime/discussion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: session.topic,
          participants: session.participants,
          mode: session.mode || 'discussion',
          workspaceId: session.workspaceId || currentWorkspace,
          workspaceName: session.workspaceName || currentWorkspace,
          rounds: 3,
          // Include reference to original session for context continuity
          previousSessionId: sessionId,
          restartedFrom: {
            sessionId: sessionId,
            topic: session.topic,
            messageCount: session.messageCount || 0,
          },
        }),
      });

      // Remove loading toast
      loadingToast.remove();

      if (response.ok) {
        const data = await response.json();
        const newSessionId = data.sessionId || data.session?.id;
        log.debug(`[RealtimeDashboard] Discussion started: ${newSessionId}`);

        // Show success feedback
        const successToast = document.createElement('div');
        successToast.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-50';
        successToast.innerHTML = `✅ AI 토론이 시작되었습니다!<br/><small>Session: ${newSessionId?.slice(0, 8)}...</small><br/><small>참가자: ${session.participants.length}명의 AI</small>`;
        document.body.appendChild(successToast);
        setTimeout(() => successToast.remove(), 4000);

        // Refresh sessions list to show the new session
        await loadInitialData();

        // Auto-select and scroll to the new session if available
        if (newSessionId) {
          setSelectedSession(newSessionId);
          // Scroll the session into view after a short delay
          setTimeout(() => {
            const sessionElement = document.querySelector(`[data-session-id="${newSessionId}"]`);
            sessionElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 500);
        }
      } else {
        const errorText = await response.text();
        log.error('Failed to restart discussion:', response.status, errorText);

        // Show error feedback
        const errorToast = document.createElement('div');
        errorToast.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg z-50';
        errorToast.innerHTML = `❌ AI 토론 시작 실패<br/><small>상태: ${response.status}</small>`;
        document.body.appendChild(errorToast);
        setTimeout(() => errorToast.remove(), 4000);
      }
    } catch (error) {
      log.error('Restart error:', error);

      // Show error feedback
      const errorToast = document.createElement('div');
      errorToast.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg z-50';
      errorToast.innerHTML = `❌ AI 토론 시작 중 오류 발생<br/><small>${error instanceof Error ? error.message : 'Unknown error'}</small>`;
      document.body.appendChild(errorToast);
      setTimeout(() => errorToast.remove(), 4000);
    }
  };

  // Generate AI Commander conclusion for a completed session
  const generateConclusion = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    // Check if session has messages
    if ((session.messageCount || 0) < 2) {
      alert('토론 메시지가 부족합니다. 최소 2개 이상의 AI 응답이 필요합니다.');
      return;
    }

    // Check if already has conclusion
    if (session.conclusion) {
      if (!confirm('이미 결론이 있습니다. 새로 생성하시겠습니까?')) return;
    }

    try {
      // Show loading feedback
      const loadingToast = document.createElement('div');
      loadingToast.className = 'fixed top-4 right-4 bg-purple-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 flex items-center gap-2';
      loadingToast.innerHTML = '<span class="animate-spin">✨</span> AI 지휘관이 최종 결론을 생성 중...';
      document.body.appendChild(loadingToast);

      const response = await fetch(`/api/realtime/sessions/${sessionId}/generate-conclusion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      loadingToast.remove();

      if (response.ok) {
        const data = await response.json();
        log.debug(`[RealtimeDashboard] Conclusion generated for: ${sessionId}`);

        // Update local session state
        setSessions(prev => prev.map(s =>
          s.id === sessionId
            ? { ...s, conclusion: data.conclusion, commanderName: data.commanderName }
            : s
        ));

        // Show success feedback
        const successToast = document.createElement('div');
        successToast.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-3 rounded-lg shadow-lg z-50 max-w-md';
        successToast.innerHTML = `
          <div class="font-bold mb-1">✅ 최종 결론 생성 완료!</div>
          <div class="text-sm opacity-90">지휘관: ${data.commanderName || 'AI Commander'}</div>
          <div class="text-xs mt-1 opacity-75 line-clamp-2">${(data.conclusion || '').substring(0, 100)}...</div>
        `;
        document.body.appendChild(successToast);
        setTimeout(() => successToast.remove(), 5000);

        // Auto-select the session to show the conclusion
        setSelectedSession(sessionId);
      } else {
        const errorText = await response.text();
        log.error('Failed to generate conclusion:', response.status, errorText);

        const errorToast = document.createElement('div');
        errorToast.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg z-50';
        errorToast.innerHTML = `❌ 결론 생성 실패<br/><small>상태: ${response.status}</small>`;
        document.body.appendChild(errorToast);
        setTimeout(() => errorToast.remove(), 4000);
      }
    } catch (error) {
      log.error('Generate conclusion error:', error);

      const errorToast = document.createElement('div');
      errorToast.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg z-50';
      errorToast.innerHTML = `❌ 결론 생성 중 오류<br/><small>${error instanceof Error ? error.message : 'Unknown error'}</small>`;
      document.body.appendChild(errorToast);
      setTimeout(() => errorToast.remove(), 4000);
    }
  };

  // Create plan from session - preserve full context and generate kanban tasks
  const createPlanFromSession = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    log.debug('[createPlanFromSession] Starting with sessionId:', sessionId);

    const session = sessions.find((s) => s.id === sessionId);
    if (!session) {
      log.error('[createPlanFromSession] Session not found:', sessionId);
      alert('세션을 찾을 수 없습니다.');
      return;
    }

    // Check for existing plans from this session
    log.debug('[createPlanFromSession] Checking for existing plans with sessionId:', sessionId);
    try {
      const existingPlansResponse = await fetch('/api/plans');
      log.debug('[createPlanFromSession] Plans API response status:', existingPlansResponse.status);
      if (existingPlansResponse.ok) {
        const plansData = await existingPlansResponse.json();
        log.debug('[createPlanFromSession] Total plans:', plansData.plans?.length || 0);
        const existingPlans = (plansData.plans || []).filter(
          (p: { sessionId?: string }) => p.sessionId === sessionId
        );
        log.debug('[createPlanFromSession] Existing plans for this session:', existingPlans.length, existingPlans.map((p: { id: string }) => p.id));

        if (existingPlans.length > 0) {
          const existingPlan = existingPlans[0];
          log.debug('[createPlanFromSession] Found existing plan:', existingPlan.id, existingPlan.title);
          const confirmMessage = `이 세션에서 이미 생성된 Plan이 ${existingPlans.length}개 있습니다.\n\n` +
            `기존 Plan: "${existingPlan.title?.substring(0, 50)}"...\n\n` +
            `• [확인] - 새 Plan 생성\n` +
            `• [취소] - 기존 Plan으로 이동`;

          if (!confirm(confirmMessage)) {
            // Navigate to existing plan
            log.debug('[createPlanFromSession] User chose to go to existing plan:', existingPlan.id);
            navigate(`/plan?id=${existingPlan.id}`);
            return;
          }
          log.debug('[createPlanFromSession] User chose to create new plan');
        }
      }
    } catch (checkError) {
      log.warn('[createPlanFromSession] Failed to check existing plans:', checkError);
      // Continue with plan creation even if check fails
    }

    const loadingToast = document.createElement('div');
    loadingToast.className = 'fixed top-4 right-4 bg-violet-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 flex items-center gap-2';
    loadingToast.innerHTML = '<span class="animate-spin">📋</span> Plan 생성 중... (세부 내용 포함)';
    document.body.appendChild(loadingToast);

    try {
      const messagesResponse = await fetch(`/api/realtime/sessions/${sessionId}/messages`);
      let rawMessages: Array<{ id?: string; provider?: string; ai?: string; role?: string; content?: string; timestamp?: number }> = [];
      if (messagesResponse.ok) {
        const messagesData = await messagesResponse.json();
        rawMessages = Array.isArray(messagesData) ? messagesData : (messagesData.messages || []);
      }

      const workspaceName = session.workspaceName || currentWorkspace?.name || 'NCO-Dashboard';
      const sessionMessages: ChatMessage[] = rawMessages.map((message, idx) => ({
        id: message.id || `msg-${sessionId}-${idx}`,
        workspaceId: (typeof session.workspaceId === 'object' && session.workspaceId !== null ? (session.workspaceId as { name?: string }).name : session.workspaceId) || workspaceName,
        role: message.role === 'user' ? 'user' : 'assistant',
        content: message.content || '',
        ai: message.provider || message.ai || 'unknown',
        timestamp: message.timestamp || Date.now(),
      }));

      const sessionData: SessionData = {
        id: sessionId,
        topic: session.topic || 'Untitled Discussion',
        mode: session.mode === 'delegation' || session.mode === 'cli_auto' ? 'individual' : (session.mode || 'discussion'),
        participants: session.participants?.length ? session.participants : ['claude-code', 'gemini'],
        messages: sessionMessages,
        workspaceId: session.workspaceId || workspaceName,
        conclusions: session.conclusion ? [session.conclusion] : undefined,
      };

      const { plan, completenessScore, warnings } = await generateDetailedPlanFromSession(sessionData, {
        includeMessages: true,
        autoCreateTasks: false,
        useAI: true,
        aiProvider: session.participants?.[0] || 'claude-code',
      });

      if (warnings.length > 0) {
        log.warn('[createPlanFromSession] Plan generation warnings:', warnings);
      }

      const discussionHistory = plan.discussionHistory || buildDiscussionTranscript(sessionMessages);
      const specWithTranscript = ensureTranscriptInSpec(plan.spec, discussionHistory);
      const planPayload = {
        ...plan,
        spec: specWithTranscript,
        discussionHistory,
        taskSources: Array.from(new Set([...(plan.taskSources || []), 'realtime-discussion'])),
      };

      const planSave = await savePlanToServer(planPayload);
      if (!planSave.success || !planSave.planId) {
        throw new Error(planSave.error || 'Plan 생성에 실패했습니다.');
      }

      const planIdResult = planSave.planId;
      const parsedTasks = plan.taskPlan ? parseTaskPlan(plan.taskPlan) : [];
      const fallbackTasks: ParsedTask[] = parsedTasks.length
        ? []
        : [
            {
              index: 1,
              title: `[P0] ${session.topic} - 핵심 논점 정리`,
              description: `토론 "${session.topic}"의 핵심 논점을 정리합니다.`,
              priority: 'critical',
              assignedAI: sessionData.participants[0],
              status: 'pending',
              isSequential: true,
              tags: ['P0'],
              originalLine: '',
              phase: 'Phase 1',
            },
            {
              index: 2,
              title: `[P1] ${session.topic} - 합의 사항 문서화`,
              description: `토론 결과 합의 사항과 세부 결론을 문서화합니다.`,
              priority: 'high',
              assignedAI: sessionData.participants[1] || sessionData.participants[0],
              status: 'pending',
              isSequential: false,
              tags: ['P1'],
              originalLine: '',
              phase: 'Phase 2',
            },
            {
              index: 3,
              title: `[P2] ${session.topic} - 후속 작업 실행`,
              description: `합의된 실행 작업을 Kanban 작업으로 분리하고 착수합니다.`,
              priority: 'medium',
              assignedAI: sessionData.participants[sessionData.participants.length - 1] || sessionData.participants[0],
              status: 'pending',
              isSequential: false,
              tags: ['P2'],
              originalLine: '',
              phase: 'Phase 3',
            },
          ];

      const tasksForCreation = parsedTasks.length ? parsedTasks : fallbackTasks;
      const { aiAssignments } = analyzeTasksForExecution(
        tasksForCreation.map((task) => ({
          index: task.index,
          title: task.title,
          description: task.description,
          phase: task.phase,
          isSequential: task.isSequential,
        }))
      );

      const dependencyMap = buildDependencyMap(tasksForCreation);
      const taskIdByIndex = new Map<number, string>();
      const createdTaskIds: string[] = [];

      const tasksByPhase = new Map<string, ParsedTask[]>();
      tasksForCreation.forEach((task) => {
        const phase = task.phase || 'Phase 1';
        if (!tasksByPhase.has(phase)) {
          tasksByPhase.set(phase, []);
        }
        tasksByPhase.get(phase)!.push(task);
      });

      const orderedPhases = sortPhases(Array.from(tasksByPhase.keys()));

      for (const phase of orderedPhases) {
        const phaseTasks = (tasksByPhase.get(phase) || []).sort((a, b) => a.index - b.index);
        for (const task of phaseTasks) {
          const dependencyIndices = dependencyMap.get(task.index) || [];
          const dependencyIds = dependencyIndices
            .map((idx) => taskIdByIndex.get(idx))
            .filter((value): value is string => Boolean(value));

          const assignedTo = task.assignedAI || aiAssignments.get(task.index) || sessionData.participants[0] || 'claude-code';
          const phaseTag = getPhaseTag(task.phase);
          const tagSet = new Set<string>([
            ...(task.tags || []),
            'discussion-plan',
            session.mode || 'discussion',
            task.isSequential ? 'sequential' : 'parallel',
          ]);
          if (phaseTag) {
            tagSet.add(phaseTag);
          }

          const promptParts = [
            task.description || task.title,
            specWithTranscript ? `## Plan Spec\n${specWithTranscript}` : '',
            plan.taskPlan ? `## Plan Task Plan\n${plan.taskPlan}` : '',
            discussionHistory ? `## Discussion Transcript\n${discussionHistory}` : '',
          ].filter(Boolean);

          const taskResponse = await fetch('/api/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ai: assignedTo,
              task_name: task.title,
              title: task.title,
              description: task.description,
              prompt: promptParts.join('\n\n'),
              status: 'pending',
              priority: task.priority,
              workspace: workspaceName,
              tags: Array.from(tagSet),
              dependencies: dependencyIds,
              metadata: {
                sourceType: 'discussion-plan',
                sourceDiscussionId: sessionId,
                planId: planIdResult,
                phase: task.phase,
                taskIndex: task.index,
                parallelizable: !task.isSequential,
                dependencyIndices,
                discussionHistory,
                planSpec: specWithTranscript,
                planTaskPlan: plan.taskPlan,
              },
            }),
          });

          if (taskResponse.ok) {
            const taskData = await taskResponse.json();
            const taskId = taskData.id || taskData.task?.id;
            if (taskId) {
              taskIdByIndex.set(task.index, taskId);
              createdTaskIds.push(taskId);
            }
          }
        }
      }

      const taskSources = Array.from(new Set([...(planPayload.taskSources || []), 'kanban']));
      if (createdTaskIds.length > 0) {
        await fetch(`/api/plans/${planIdResult}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            taskIds: createdTaskIds,
            taskSources,
            updatedAt: new Date().toISOString(),
          }),
        });
      }

      loadingToast.remove();

      const successToast = document.createElement('div');
      successToast.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-3 rounded-lg shadow-lg z-50 max-w-md';
      successToast.innerHTML = `
        <div class="font-bold mb-1">✅ Plan 생성 완료 (${completenessScore}%)</div>
        <div class="text-sm">📋 Plan ID: ${planIdResult?.slice(0, 12)}...</div>
        <div class="text-sm">📌 연결된 작업: ${createdTaskIds.length}개</div>
        <div class="text-xs mt-1 opacity-75">Plan 페이지로 이동합니다...</div>
      `;
      document.body.appendChild(successToast);

      setTimeout(() => {
        successToast.remove();
        navigate(`/plan?id=${planIdResult}`);
      }, 2500);
    } catch (error) {
      loadingToast.remove();
      log.error('[createPlanFromSession] Error:', error);

      const errorToast = document.createElement('div');
      errorToast.className = 'fixed top-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg shadow-lg z-50';
      errorToast.innerHTML = `❌ Plan 생성 중 오류<br/><small>${error instanceof Error ? error.message : 'Unknown error'}</small>`;
      document.body.appendChild(errorToast);
      setTimeout(() => errorToast.remove(), 5000);
    }
  };

  // Send session to Kanban - create tasks from discussion
  const sendToKanban = async (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    try {
      const messagesResponse = await fetch(`/api/realtime/sessions/${sessionId}/messages`);
      let rawMessages: Array<{ id?: string; provider?: string; ai?: string; role?: string; content?: string; timestamp?: number }> = [];
      if (messagesResponse.ok) {
        const messagesData = await messagesResponse.json();
        rawMessages = Array.isArray(messagesData) ? messagesData : (messagesData.messages || []);
      }

      const workspaceName = session.workspaceName || currentWorkspace?.name;
      const sessionMessages: ChatMessage[] = rawMessages.map((message, idx) => ({
        id: message.id || `msg-${sessionId}-${idx}`,
        workspaceId: (typeof session.workspaceId === 'object' && session.workspaceId !== null ? (session.workspaceId as { name?: string }).name : session.workspaceId) || workspaceName || 'NCO-Dashboard',
        role: message.role === 'user' ? 'user' : 'assistant',
        content: message.content || '',
        ai: message.provider || message.ai || 'unknown',
        timestamp: message.timestamp || Date.now(),
      }));

      const discussionHistory = buildDiscussionTranscript(sessionMessages);
      const description = `토론 세션에서 생성된 작업\n\n참가자: ${session.participants.map(p => AI_DISPLAY_NAMES[p] || p).join(', ')}\n모드: ${session.mode || 'discussion'}\n상태: ${session.status}\n메시지 수: ${sessionMessages.length}`;

      // Create a kanban task from the session
      const taskData = {
        ai: session.participants[0] || 'claude-code',
        task_name: `[토론] ${session.topic}`,
        title: `[토론] ${session.topic}`,
        description,
        prompt: discussionHistory || description,
        status: 'pending',
        priority: 'medium',
        workspace: workspaceName,
        tags: ['discussion', session.mode || 'discussion', ...session.participants],
        metadata: {
          sourceType: 'realtime-discussion',
          sourceDiscussionId: sessionId,
          participants: session.participants,
          discussionHistory,
          messageCount: sessionMessages.length,
        },
      };

      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(taskData),
      });

      if (response.ok) {
        const data = await response.json();
        log.debug(`[RealtimeDashboard] Kanban task created: ${data.id}`);
        alert(`Kanban 작업이 생성되었습니다!\n\nTask ID: ${data.id}`);
      } else {
        log.error('Failed to create kanban task:', response.status);
        alert('Kanban 작업 생성에 실패했습니다.');
      }
    } catch (error) {
      log.error('Send to kanban error:', error);
      alert('Kanban 작업 생성 중 오류가 발생했습니다.');
    }
  };

  // Open edit modal for a session
  const openEditModal = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const session = sessions.find((s) => s.id === sessionId);
    if (!session) return;

    setEditingSession(sessionId);
    setEditTopic(session.topic);
    setEditParticipants([...session.participants]);
    setEditWorkspaceName(session.workspaceName || '');
    setIsEditModalOpen(true);
  };

  // Save edited session
  const saveEditedSession = async () => {
    if (!editingSession) return;

    try {
      const response = await fetch(`/api/realtime/sessions/${editingSession}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: editTopic,
          participants: editParticipants,
          workspaceName: editWorkspaceName,
        }),
      });

      if (response.ok) {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === editingSession
              ? { ...s, topic: editTopic, participants: editParticipants as AIProvider[], workspaceName: editWorkspaceName }
              : s
          )
        );
        setIsEditModalOpen(false);
        setEditingSession(null);
        log.debug(`[RealtimeDashboard] Session updated: ${editingSession}`);
      } else {
        log.error('Failed to update session:', response.status);
      }
    } catch (error) {
      log.error('Update error:', error);
    }
  };

  // Cancel editing
  const cancelEdit = () => {
    setIsEditModalOpen(false);
    setEditingSession(null);
    setEditTopic('');
    setEditParticipants([]);
    setEditWorkspaceName('');
  };

  // Toggle participant in edit mode
  const toggleEditParticipant = (ai: string) => {
    setEditParticipants((prev) =>
      prev.includes(ai) ? prev.filter((p) => p !== ai) : [...prev, ai]
    );
  };

  // Available AI providers for participant selection
  const availableAIs = ['claude-code', 'gemini', 'gemini-api', 'codex', 'aider', 'opencode', 'cursor-agent', 'copilot', 'ollama'];

  // Start session from template
  const startFromTemplate = async (template: SessionTemplate) => {
    setIsTemplateModalOpen(false);

    try {
      const endpoint = `/api/realtime/${template.mode}`;
      const body: Record<string, unknown> = {
        workspaceId: 'template-session',
        workspaceName: `템플릿: ${template.name}`,
      };

      // Set mode-specific fields
      switch (template.mode) {
        case 'discussion':
          body.topic = template.topic;
          body.participants = template.participants;
          body.rounds = 3;
          break;
        case 'consensus':
          body.topic = template.topic;
          body.participants = template.participants;
          body.maxRounds = 5;
          break;
        case 'parallel':
          body.prompt = template.topic;
          body.participants = template.participants;
          break;
        case 'delegation':
          body.task = template.topic;
          body.delegator = 'claude-code';
          body.delegates = template.participants.filter((p) => p !== 'claude-code');
          body.criteria = 'best_quality';
          break;
        case 'collaboration':
          body.goal = template.topic;
          body.participants = template.participants;
          body.coordinator = 'claude-code';
          break;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        log.debug(`[RealtimeDashboard] Started session from template: ${template.name}`);
        // Session will be added via SSE event
      } else {
        log.error('Failed to start from template:', response.status);
      }
    } catch (error) {
      log.error('Template start error:', error);
    }
  };

  // Add notification
  const addNotification = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = `notif_${Date.now()}`;
    setNotifications((prev) => [...prev.slice(-9), { id, message, type, timestamp: Date.now() }]);
    // Auto-remove after 5 seconds
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 5000);
  };

  // Batch session toggle
  const toggleSessionSelection = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedSessions((prev) => {
      const next = new Set(prev);
      if (next.has(sessionId)) {
        next.delete(sessionId);
      } else {
        next.add(sessionId);
      }
      return next;
    });
  };

  // Select all visible sessions
  const selectAllSessions = () => {
    const allIds = new Set(filteredSessions.map((s) => s.id));
    setSelectedSessions(allIds);
  };

  // Clear all selections
  const clearSelections = () => {
    setSelectedSessions(new Set());
  };

  // Batch delete selected sessions
  const batchDeleteSessions = async () => {
    if (selectedSessions.size === 0) return;
    if (!confirm(`${selectedSessions.size}개의 세션을 삭제하시겠습니까?`)) return;

    let successCount = 0;
    for (const sessionId of selectedSessions) {
      try {
        const response = await fetch(`/api/realtime/sessions/${sessionId}`, { method: 'DELETE' });
        if (response.ok) {
          successCount++;
          setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        }
      } catch (error) {
        log.error(`Failed to delete session ${sessionId}:`, error);
      }
    }

    addNotification(`${successCount}/${selectedSessions.size}개 세션 삭제 완료`, successCount === selectedSessions.size ? 'success' : 'error');
    setSelectedSessions(new Set());
    setIsBatchMode(false);
  };

  // Batch export selected sessions
  const batchExportSessions = () => {
    if (selectedSessions.size === 0) return;

    const exportData = {
      exportedAt: new Date().toISOString(),
      sessions: sessions.filter((s) => selectedSessions.has(s.id)).map((session) => ({
        session,
        messages: messages.filter((m) => m.sessionId === session.id),
      })),
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sessions-batch-export-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);

    addNotification(`${selectedSessions.size}개 세션 내보내기 완료`, 'success');
  };

  // Convert selected sessions to SessionListItem format for MergeDiscussionModal
  const selectedSessionsForModal = useMemo((): SessionListItem[] => {
    return sessions
      .filter((s) => selectedSessions.has(s.id))
      .map((session) => ({
        id: session.id,
        title: session.topic || `Session ${session.id.slice(0, 8)}`,
        mode: (session.mode || 'discussion') as SessionMode,
        messageCount: session.messageCount,
        lastActivity: session.lastActivity || session.createdAt,
        isPinned: false,
        isArchived: false,
      }));
  }, [sessions, selectedSessions]);

  // Handle merge discussion start
  const handleMergeStart = useCallback((config: MergeDiscussionConfig) => {
    log.debug('[RealtimeDashboard] Starting merged discussion:', config);

    // Navigate to discussion page with merged context
    const params = new URLSearchParams({
      topic: config.topic,
      participants: config.participants.join(','),
      contextMode: config.contextMode,
      sourceSessionIds: config.sessionIds.join(','),
    });

    if (config.mergedContext) {
      // Store merged context in sessionStorage for the new page
      sessionStorage.setItem('mergedDiscussionContext', JSON.stringify(config.mergedContext));
    }

    // Close modal and clear selections
    setShowMergeModal(false);
    setSelectedSessions(new Set());
    setIsBatchMode(false);

    // Navigate to the discussion page
    navigate(`/realtime-discussion?${params.toString()}`);

    addNotification(`${config.sessionIds.length}개 세션을 통합한 새 토론을 시작합니다`, 'success');
  }, [addNotification]);

  // ============================================================================ 
  // Render
  // ============================================================================ 

  return (
    <div className="h-full flex flex-col bg-background text-foreground">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-border bg-card">
        <div className="flex items-center gap-3">
          <Radio className={`w-6 h-6 ${isConnected ? 'text-green-500 animate-pulse' : 'text-red-500'}`} />
          <h1 className="text-2xl font-bold">Realtime Dashboard</h1>
          <span
            className={`text-xs px-2 py-1 rounded-full ${ 
              isConnected ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
            }`}
          >
            {isConnected ? 'Live' : 'Disconnected'}
          </span>

          {/* Centralized Workspace Selector */}
          <div className="relative ml-4">
            <button
              onClick={() => setShowWorkspaceDropdown(!showWorkspaceDropdown)}
              className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 hover:from-indigo-500/30 hover:to-purple-500/30 border border-indigo-500/30 rounded-lg transition-all"
            >
              <Building2 className="w-4 h-4 text-indigo-400" />
              <span className="text-sm font-medium text-indigo-200">
                {currentWorkspace?.name || '워크스페이스 선택'}
              </span>
              <ChevronDown className={`w-4 h-4 text-indigo-400 transition-transform ${showWorkspaceDropdown ? 'rotate-180' : ''}`} />
            </button>

            {/* Workspace Dropdown */}
            {showWorkspaceDropdown && (
              <div className="absolute left-0 top-full mt-2 w-64 bg-card border border-border rounded-lg shadow-xl z-50 overflow-hidden">
                <div className="px-3 py-2 border-b border-border bg-muted/30">
                  <span className="text-xs text-muted-foreground font-medium">NCO 중앙 워크스페이스</span>
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {/* All Workspaces Option */}
                  <button
                    onClick={() => {
                      setFilterWorkspace('all');
                      setShowWorkspaceDropdown(false);
                    }}
                    className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-muted/50 transition-colors ${ 
                      filterWorkspace === 'all' ? 'bg-primary/10 text-primary' : ''
                    }`}
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span>전체 워크스페이스</span>
                    {filterWorkspace === 'all' && <Check className="w-4 h-4 ml-auto text-primary" />}
                  </button>

                  {/* Divider */}
                  <div className="border-t border-border/50 my-1" />

                  {/* Available Workspaces from Context */}
                  {availableWorkspaces.map((ws) => (
                    <button
                      key={ws.name}
                      onClick={() => {
                        setCurrentWorkspace(ws.name);
                        setShowWorkspaceDropdown(false);
                      }}
                      className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-muted/50 transition-colors ${ 
                        currentWorkspace?.name === ws.name ? 'bg-indigo-500/10 text-indigo-400' : ''
                      }`}
                    >
                      <Building2 className="w-4 h-4" />
                      <div className="flex-1 min-w-0">
                        <div className="truncate font-medium">{ws.name}</div>
                        {ws.description && (
                          <div className="text-xs text-muted-foreground truncate">{ws.description}</div>
                        )}
                      </div>
                      {currentWorkspace?.name === ws.name && <Check className="w-4 h-4 text-indigo-400 flex-shrink-0" />}
                    </button>
                  ))}

                  {/* Session-derived workspaces not in context */}
                  {sessionWorkspaces.filter(sw => !availableWorkspaces.some(aw => aw.name === sw.key)).length > 0 && (
                    <>
                      <div className="border-t border-border/50 my-1" />
                      <div className="px-3 py-1 text-xs text-muted-foreground">세션 워크스페이스</div>
                      {sessionWorkspaces
                        .filter(sw => !availableWorkspaces.some(aw => aw.name === sw.key))
                        .map((ws) => (
                          <button
                            key={ws.key}
                            onClick={() => {
                              setFilterWorkspace(ws.key);
                              setShowWorkspaceDropdown(false);
                            }}
                            className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 hover:bg-muted/50 transition-colors ${ 
                              filterWorkspace === ws.key ? 'bg-amber-500/10 text-amber-400' : 'text-muted-foreground'
                            }`}
                          >
                            <FolderOpen className="w-4 h-4" />
                            <span className="truncate">{ws.display}</span>
                            {filterWorkspace === ws.key && <Check className="w-4 h-4 text-amber-400 ml-auto" />}
                          </button>
                        ))}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* Auto Refresh Toggle */}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${ 
              autoRefresh
                ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30'
                : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }`}
            title={autoRefresh ? '자동 새로고침 켜짐 (30초)' : '자동 새로고침 꺼짐'}
          >
            <RefreshCw className={`w-4 h-4 ${autoRefresh ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
            {autoRefresh ? 'Auto' : 'Manual'}
          </button>

          <button
            onClick={handleManualRefresh}
            className="flex items-center gap-2 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg transition-colors"
            title="수동 새로고침"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>

          {/* Copy All Button */}
          <button
            onClick={() => {
              const content = filteredMessages
                .map(m => `[${new Date(m.timestamp).toLocaleTimeString()}] ${m.ai}: ${m.content}`)
                .join('\n\n');
              navigator.clipboard.writeText(content)
                .then(() => alert('모든 대화 내용이 복사되었습니다.'))
                .catch(err => log.error('복사 실패:', err));
            }}
            className="flex items-center gap-2 px-3 py-2 bg-muted hover:bg-muted/80 rounded-lg transition-colors"
            title="모든 대화 복사"
          >
            <ClipboardList className="w-4 h-4" />
            Copy All
          </button>

          {/* Browser Push Notification Toggle */}
          <button
            onClick={togglePushNotifications}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${ 
              pushEnabled && pushPermission === 'granted'
                ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                : pushPermission === 'denied'
                ? 'bg-red-500/10 text-red-400 border border-red-500/30 cursor-not-allowed'
                : 'bg-muted hover:bg-muted/80'
            }`}
            title={
              pushPermission === 'denied'
                ? '알림 권한이 거부됨 - 브라우저 설정에서 변경하세요'
                : pushEnabled
                ? '브라우저 푸시 알림 활성화됨'
                : '브라우저 푸시 알림 비활성화됨 - 클릭하여 활성화'
            }
          >
            {pushEnabled && pushPermission === 'granted' ? (
              <BellRing className="w-4 h-4" />
            ) : (
              <Bell className="w-4 h-4" />
            )}
            <span className="text-xs">
              {pushPermission === 'denied' ? '권한거부' : pushEnabled ? 'Push On' : 'Push Off'}
            </span>
          </button>

          {/* Notification Bell */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-2 bg-muted hover:bg-muted/80 rounded-lg transition-colors"
            >
              {notifications.length > 0 ? (
                <BellRing className="w-5 h-5 text-amber-400" />
              ) : (
                <Bell className="w-5 h-5" />
              )}
              {notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[10px] flex items-center justify-center text-white">
                  {notifications.length}
                </span>
              )}
            </button>

            {/* Notification Dropdown */}
            {showNotifications && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-card border border-border rounded-lg shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-2 border-b border-border bg-muted/30 flex justify-between items-center">
                  <span className="text-sm font-medium">알림</span>
                  {notifications.length > 0 && (
                    <button
                      onClick={() => setNotifications([])}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      모두 지우기
                    </button>
                  )}
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-4 text-center text-sm text-muted-foreground">
                      알림이 없습니다
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`px-4 py-2 border-b border-border/50 text-sm ${ 
                          n.type === 'error' ? 'bg-red-500/10' :
                          n.type === 'success' ? 'bg-green-500/10' : ''
                        }`}
                      >
                        <div className={`${ 
                          n.type === 'error' ? 'text-red-400' :
                          n.type === 'success' ? 'text-green-400' : ''
                        }`}>
                          {n.message}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {new Date(n.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Batch Mode Toggle */}
          <button
            onClick={() => {
              setIsBatchMode(!isBatchMode);
              if (isBatchMode) clearSelections();
            }}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
              isBatchMode
                ? 'bg-primary/20 text-primary border border-primary/30'
                : 'bg-muted hover:bg-muted/80'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            일괄
          </button>

          <Link
            to="/discussion-lobby"
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            New Discussion
          </Link>

          {/* Integrated Re-discussion Button - Select multiple sessions to combine */}
          <button
            onClick={() => {
              setIsBatchMode(true);
              toast.info('토론을 선택한 후 "통합 재토론 시작" 버튼을 클릭하세요');
            }}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors ${
              isBatchMode
                ? 'bg-purple-600 text-white hover:bg-purple-700'
                : 'bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 border border-purple-500/30'
            }`}
            title="여러 토론을 선택하여 통합 재토론"
          >
            <Combine className="w-4 h-4" />
            통합 재토론
          </button>
        </div>
      </header>

      {/* Batch Action Bar - Shows when any sessions are selected */}
      {selectedSessions.size > 0 && (
        <div className="px-6 py-3 bg-primary/10 border-b border-primary/20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium">
              {selectedSessions.size}개 선택됨
            </span>
            <button
              onClick={selectAllSessions}
              className="text-xs text-primary hover:underline"
            >
              모두 선택
            </button>
            <button
              onClick={clearSelections}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              선택 해제
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={batchExportSessions}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 rounded-md transition-colors"
            >
              <Download className="w-4 h-4" />
              내보내기
            </button>
            <button
              onClick={() => setShowMergeModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 rounded-md transition-colors"
              disabled={selectedSessions.size < 2}
              title={selectedSessions.size < 2 ? '2개 이상의 세션을 선택하세요' : '선택한 세션들로 통합 토론 시작'}
            >
              <Combine className="w-4 h-4" />
              통합 토론
            </button>
            <button
              onClick={batchDeleteSessions}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-md transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              삭제
            </button>
            <button
              onClick={() => clearSelections()}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-muted hover:bg-muted/80 rounded-md transition-colors"
            >
              <X className="w-4 h-4" />
              선택 해제
            </button>
          </div>
        </div>
      )}

      {/* Main Content - 3-column resizable layout */}
      <div className="flex-1 overflow-hidden">
        <PanelGroup
          direction="horizontal"
          autoSaveId="realtime-dashboard-layout"
          className="h-full"
        >
          {/* Left Sidebar - Session List */}
          <Panel
            id="session-list-panel"
            defaultSize={22}
            minSize={16}
            maxSize={35}
            className="bg-card/40 border-r border-border"
          >
            <aside className="h-full flex flex-col" data-testid="realtime-dashboard-panel-left">
          {/* Header with count */}
          <div className="p-4 border-b border-border">
            <h2 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
              <Activity className="w-4 h-4" />
              Sessions ({filteredSessions.length}/{sessions.length})
            </h2>
          </div>

          {/* Search and Filter Section */}
          <div className="p-3 border-b border-border space-y-2">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                placeholder="토픽, ID, AI로 검색..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-8 py-2 text-sm bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Filter Toggle */}
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 text-xs px-2 py-1 rounded ${showFilters ? 'bg-primary/20 text-primary' : 'text-muted-foreground hover:text-foreground'}`}
            >
              <Filter className="w-3 h-3" />
              필터 {(filterMode !== 'all' || filterWorkspace !== 'all' || filterStatus !== 'all') && '(활성)'}
            </button>

            {/* Filter Options */}
            {showFilters && (
              <div className="space-y-2 pt-2 border-t border-border/50">
                {/* Mode Filter */}
                <div className="flex items-center gap-2">
                  <label className="text-xs text-muted-foreground w-16">모드:</label>
                  <select
                    value={filterMode}
                    onChange={(e) => setFilterMode(e.target.value)}
                    className="flex-1 text-xs bg-background border border-input rounded px-2 py-1"
                  >
                    <option value="all">전체</option>
                    <option value="discussion">토론</option>
                    <option value="consensus">합의</option>
                    <option value="parallel">병렬</option>
                    <option value="delegation">위임</option>
                    <option value="collaboration">협업</option>
                  </select>
                </div>

                {/* Workspace Filter */}
                <div className="flex items-center gap-2">
                  <label className="text-xs text-muted-foreground w-16">워크스페이스:</label>
                  <select
                    value={filterWorkspace}
                    onChange={(e) => {
                      const value = e.target.value;
                      setFilterWorkspace(value);
                      // Also update centralized workspace if it's a registered workspace
                      const matchedWs = availableWorkspaces.find(ws => ws.name === value);
                      if (matchedWs) {
                        setCurrentWorkspace(value);
                      }
                    }}
                    className="flex-1 text-xs bg-background border border-input rounded px-2 py-1"
                  >
                    <option value="all">전체</option>
                    {/* Registered workspaces from context */}
                    {availableWorkspaces.length > 0 && (
                      <optgroup label="등록된 워크스페이스">
                        {availableWorkspaces.map((ws) => (
                          <option key={ws.name} value={ws.name}>{ws.name}</option>
                        ))}
                      </optgroup>
                    )}
                    {/* Session-derived workspaces */}
                    {sessionWorkspaces.filter(sw => !availableWorkspaces.some(aw => aw.name === sw.key)).length > 0 && (
                      <optgroup label="세션 워크스페이스">
                        {sessionWorkspaces
                          .filter(sw => !availableWorkspaces.some(aw => aw.name === sw.key))
                          .map((ws) => (
                            <option key={ws.key} value={ws.key}>{ws.display}</option>
                          ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-2">
                  <label className="text-xs text-muted-foreground w-16">상태:</label>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="flex-1 text-xs bg-background border border-input rounded px-2 py-1"
                  >
                    <option value="all">전체</option>
                    <option value="active">활성</option>
                    <option value="completed">완료</option>
                    <option value="paused">일시정지</option>
                    <option value="failed">실패</option>
                  </select>
                </div>

                {/* Collapse Settings */}
                <div className="border-t border-border/50 pt-2 mt-2 space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-muted-foreground w-16">자동 접기:</label>
                    <button
                      onClick={() => setCollapseSettings((prev: { enabled: boolean; threshold: number; autoCollapseDelay: number }) => ({ ...prev, enabled: !prev.enabled }))}
                      className={`text-xs px-2 py-1 rounded ${collapseSettings.enabled ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
                    >
                      {collapseSettings.enabled ? '활성' : '비활성'}
                    </button>
                  </div>
                  {collapseSettings.enabled && (
                    <>
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-muted-foreground w-16">임계값:</label>
                        <select
                          value={collapseSettings.threshold}
                          onChange={(e) => setCollapseSettings((prev: { enabled: boolean; threshold: number; autoCollapseDelay: number }) => ({ ...prev, threshold: parseInt(e.target.value) }))}
                          className="flex-1 text-xs bg-background border border-input rounded px-2 py-1"
                        >
                          <option value={200}>200자</option>
                          <option value={300}>300자</option>
                          <option value={500}>500자</option>
                          <option value={1000}>1000자</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-muted-foreground w-16">접힘 지연:</label>
                        <select
                          value={collapseSettings.autoCollapseDelay}
                          onChange={(e) => setCollapseSettings((prev: { enabled: boolean; threshold: number; autoCollapseDelay: number }) => ({ ...prev, autoCollapseDelay: parseInt(e.target.value) }))}
                          className="flex-1 text-xs bg-background border border-input rounded px-2 py-1"
                        >
                          <option value={3000}>3초</option>
                          <option value={5000}>5초</option>
                          <option value={10000}>10초</option>
                          <option value={30000}>30초</option>
                        </select>
                      </div>
                    </>
                  )}
                  <p className="text-xs text-muted-foreground">
                    단축키: Ctrl+E (전체 펼치기), Ctrl+Shift+E (전체 접기)
                  </p>
                </div>

                {/* Clear Filters */}
                {(filterMode !== 'all' || filterWorkspace !== 'all' || filterStatus !== 'all') && (
                  <button
                    onClick={clearFilters}
                    className="text-xs text-primary hover:underline"
                  >
                    필터 초기화
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Session List */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground">
                <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-50" />
                <p>{searchQuery || filterMode !== 'all' || filterWorkspace !== 'all' || filterStatus !== 'all' ? '검색 결과 없음' : 'No sessions'}</p>
                {(searchQuery || filterMode !== 'all' || filterWorkspace !== 'all' || filterStatus !== 'all') ? (
                  <button onClick={clearFilters} className="text-primary hover:underline text-sm mt-2">
                    필터 초기화
                  </button>
                ) : (
                  <Link to="/discussion-lobby" className="text-primary hover:underline text-sm mt-2 block">
                    Start a new discussion
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-1 p-2">
                {[...filteredSessions].sort((a, b) => b.createdAt - a.createdAt).map((session) => (
                  <div
                    key={session.id}
                    data-session-id={session.id}
                    onClick={() => selectSession(session.id)}
                    className={`relative group w-full p-3 pl-10 pb-10 rounded-lg text-left transition-all cursor-pointer border-l-4 ${getModeAccent(session.mode)} ${ 
                      selectedSession === session.id
                        ? 'bg-primary/20 border-y border-r border-primary/50 shadow-lg'
                        : 'hover:bg-muted/50 border-y border-r border-transparent'
                    } ${session.status === 'active' ? 'ring-1 ring-green-500/30' : ''} ${ 
                      selectedSessions.has(session.id) ? 'bg-purple-500/10 ring-1 ring-purple-500/30' : ''
                    }`}
                  >
                    {/* Always Visible Checkbox for Multi-Select */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSessionSelection(session.id, e);
                      }}
                      className={`absolute left-1 top-1/2 -translate-y-1/2 p-1.5 rounded-md transition-all z-10 ${ 
                        selectedSessions.has(session.id)
                          ? 'bg-purple-500 text-white'
                          : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                      }`}
                      title="통합 토론용 선택"
                    >
                      {selectedSessions.has(session.id) ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>

                    {/* Action Buttons - Two-layer approach */}
                    {isBatchMode ? (
                      <div className="absolute top-1 right-1 z-10">
                        <button
                          onClick={(e) => toggleSessionSelection(session.id, e)}
                          className={`p-1.5 rounded-md transition-all ${
                            selectedSessions.has(session.id)
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted text-muted-foreground hover:bg-muted/80'
                          }`}
                          title="선택"
                        >
                          {selectedSessions.has(session.id) ? (
                            <CheckSquare className="w-3.5 h-3.5" />
                          ) : (
                            <Square className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Always Visible: Copy buttons & Re-discuss */}
                        <div className="absolute top-1 right-1 flex items-center gap-0.5 z-10 bg-card/90 backdrop-blur-sm rounded-md p-0.5 shadow-sm border border-border/30">
                          {/* Copy Session ID (AI can fetch full content) */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const idText = `[NCO Discussion ID: ${session.id}]\nAPI: GET /api/realtime/sessions/${session.id}/messages\nTopic: ${session.topic}`;
                              navigator.clipboard.writeText(idText);
                              toast.success('세션 ID가 복사되었습니다 (AI 조회 가능)');
                            }}
                            className="p-1 rounded hover:bg-blue-500/30 text-blue-400 transition-all"
                            title="세션 ID 복사 (AI가 전체 내용 조회 가능)"
                          >
                            <Hash className="w-3 h-3" />
                          </button>
                          {/* Copy Result Only */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const lines = [`# ${session.topic} - 결과`, '', `참여자: ${session.participants.join(', ')}`, `시간: ${new Date(session.createdAt).toLocaleString()}`, ''];
                              if (session.conclusion) {
                                lines.push('## 결론', '', session.conclusion);
                              } else {
                                // No messages property available in this session type
                                lines.push('## 최근 메시지 (결론 없음)', '', '(메시지 데이터 없음)');
                              }
                              navigator.clipboard.writeText(lines.join('\n'));
                              toast.success('결과가 복사되었습니다');
                            }}
                            className="p-1 rounded hover:bg-amber-500/30 text-amber-400 transition-all"
                            title="결과만 복사"
                          >
                            <FileText className="w-3 h-3" />
                          </button>
                          {/* Copy Full Session */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const participantNames = session.participants.map(p => typeof p === 'object' && 'ai' in p ? (p as any).ai : String(p)).join(', ');
                              const text = `## ${session.topic}\n\n참여자: ${participantNames}\n시간: ${new Date(session.createdAt).toLocaleString()}\n\n${session.conclusion ? `### 지휘관 결론\n${session.conclusion}\n\n` : ''}### 대화 내용\n(메시지 데이터 없음)`;
                              navigator.clipboard.writeText(text);
                              toast.success('전체 토론 내용이 복사되었습니다');
                            }}
                            className="p-1 rounded hover:bg-sky-500/30 text-sky-400 transition-all"
                            title="전체 토론 내용 복사"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                toast.info('재토론 세션 생성 중...');
                                const response = await fetch('/api/realtime/discussion', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    topic: `[재토론] ${session.topic}`,
                                    participants: session.participants.length >= 2 ? session.participants : ['gemini', 'gemini-api', 'claude-code'],
                                    workspaceId: session.workspaceName || currentWorkspace?.name || 'NCO-Dashboard',
                                    rounds: 3,
                                    initialContext: {
                                      type: 're_discussion',
                                      originalSessionId: session.id,
                                      previousConclusion: session.conclusion,
                                    },
                                  }),
                                });
                                if (response.ok) {
                                  const newSession = await response.json();
                                  toast.success('재토론 세션이 생성되었습니다');
                                  if (newSession.sessionId) selectSession(newSession.sessionId);
                                }
                              } catch (err) {
                                toast.error('재토론 생성 실패');
                              }
                            }}
                            className="p-1 rounded hover:bg-teal-500/30 text-teal-400 transition-all"
                            title="재토론"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Hover Actions: Additional buttons shown on hover at bottom */}
                        <div className="absolute bottom-1 left-1 right-1 flex items-center justify-center gap-1 z-20 opacity-0 group-hover:opacity-100 transition-all duration-200 bg-card/95 backdrop-blur-sm rounded-md p-1.5 shadow-lg border border-border/50">
                          {/* View Messages */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              selectSession(session.id);
                            }}
                            className="p-1.5 rounded hover:bg-blue-500/30 text-blue-400 transition-all"
                            title="메시지 보기"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                          {/* Create Plan from Session (uses comprehensive function with tasks) */}
                          <button
                            onClick={(e) => createPlanFromSession(session.id, e)}
                            className="p-1.5 rounded hover:bg-purple-500/30 text-purple-400 transition-all"
                            title="Plan + Task 생성"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          {/* Export */}
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                const response = await fetch(`/api/discussion/sessions/${session.id}/export`);
                                if (response.ok) {
                                  const blob = await response.blob();
                                  const url = URL.createObjectURL(blob);
                                  const a = document.createElement('a');
                                  a.href = url;
                                  a.download = `discussion-${session.id}.json`;
                                  a.click();
                                  toast.success('내보내기 완료');
                                }
                              } catch (err) {
                                toast.error('내보내기 실패');
                              }
                            }}
                            className="p-1.5 rounded hover:bg-green-500/30 text-green-400 transition-all"
                            title="내보내기"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {/* Archive */}
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                await fetch(`/api/discussion/sessions/${session.id}/archive`, { method: 'POST' });
                                toast.success('보관됨');
                                setSessions((prev) => prev.filter((s) => s.id !== session.id));
                              } catch (err) {
                                toast.error('보관 실패');
                              }
                            }}
                            className="p-1.5 rounded hover:bg-amber-500/30 text-amber-400 transition-all"
                            title="보관"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                          {/* Delete */}
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (!confirm('이 세션을 삭제하시겠습니까?')) return;
                              try {
                                await fetch(`/api/discussion/sessions/${session.id}`, { method: 'DELETE' });
                                toast.success('삭제됨');
                                setSessions((prev) => prev.filter((s) => s.id !== session.id));
                              } catch (err) {
                                toast.error('삭제 실패');
                              }
                            }}
                            className="p-1.5 rounded hover:bg-red-500/30 text-red-400 transition-all"
                            title="삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}

                                        <div className="mb-2">
                                          <div className="font-medium text-sm">
                                            {(session.topic || 'Untitled').length > 30 ? (
                                              expandedTopics.has(session.id) ? (
                                                <>
                                                  <span className="break-words whitespace-pre-wrap">{session.topic}</span>
                                                  <button
                                                    onClick={(e) => toggleTopicExpand(session.id, e)}
                                                    className="mt-1 px-2 py-0.5 text-xs text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 rounded transition-colors flex items-center gap-1 w-fit"
                                                  >
                                                    <ChevronUp className="w-3 h-3" />
                                                    접기
                                                  </button>
                                                </>
                                              ) : (
                                                <>
                                                  <span className="line-clamp-1">{session.topic}</span>
                                                  <button
                                                    onClick={(e) => toggleTopicExpand(session.id, e)}
                                                    className="mt-1 px-2 py-0.5 text-xs text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 rounded transition-colors flex items-center gap-1 w-fit"
                                                  >
                                                    <ChevronDown className="w-3 h-3" />
                                                    펼치기
                                                  </button>
                                                </>
                                              )
                                            ) : (
                                              <span>{session.topic || 'Untitled'}</span>
                                            )}
                                          </div>
                                        </div>
                    {/* Mode Badge & Stats */}
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mb-2">
                      <span className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${ 
                        getModeColor(session.mode)
                      }`}>
                        {getModeIcon(session.mode)}
                        <span>{getModeLabel(session.mode)}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {session.participants.length}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" />
                        {session.messageCount}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTime(session.createdAt)}
                      </span>
                    </div>

                    {/* Workspace Badge */}
                    {session.workspaceName && (
                      <div className="text-xs flex items-center gap-1 text-muted-foreground mb-1">
                        <FolderOpen className="w-3 h-3" />
                        <span className="truncate">{session.workspaceName}</span>
                      </div>
                    )}

                    {/* Trigger Source Badge - Shows where the session was triggered from */}
                    {session.triggerSource && (
                      <div className={`text-xs flex items-center gap-1 mb-1 px-1.5 py-0.5 rounded ${ 
                        session.triggerSource.type === 'auto_trigger'
                          ? 'bg-amber-500/20 text-amber-300'
                          : session.triggerSource.type === 'slash_command'
                          ? 'bg-blue-500/20 text-blue-300'
                          : session.triggerSource.type === 'api'
                          ? 'bg-green-500/20 text-green-300'
                          : 'bg-gray-500/20 text-gray-300'
                      }`} title={`트리거: ${session.triggerSource.source}`}>
                        <Zap className="w-3 h-3" />
                        <span className="truncate">{session.triggerSource.source}</span>
                      </div>
                    )}

                    {/* Active Speaker */}
                    {session.currentSpeaker && session.status === 'active' && (
                      <div className="text-xs flex items-center gap-1 text-green-400">
                        <Radio className="w-3 h-3 animate-pulse" />
                        {AI_DISPLAY_NAMES[session.currentSpeaker as AIProvider] || session.currentSpeaker}{' '}
                        speaking...
                      </div>
                    )}

                    {/* Conclusion Preview for Completed Sessions */}
                    {session.status === 'completed' && session.conclusion && (
                      <div className="mt-2 text-xs text-muted-foreground bg-muted/30 rounded p-2 group/conclusion relative">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 line-clamp-2">
                            <span className="text-green-400 font-medium">결론: </span>
                            {session.conclusion.replace(/\\\[.*?\\\\]/g, '').slice(0, 100)}...
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard.writeText(session.conclusion || '');
                              toast.success('결론이 복사되었습니다');
                            }}
                            className="shrink-0 p-1 rounded hover:bg-green-500/20 text-green-400 opacity-0 group-hover/conclusion:opacity-100 transition-opacity"
                            title="결론 복사"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Generate Conclusion Button for sessions without conclusion */}
                    {session.status === 'completed' && !session.conclusion && (
                      <button
                        onClick={(e) => generateConclusion(session.id, e)}
                        className="mt-2 w-full py-1.5 px-3 bg-gradient-to-r from-purple-500/20 to-blue-500/20 hover:from-purple-500/30 hover:to-blue-500/30 border border-purple-500/30 rounded-lg text-xs text-purple-300 hover:text-purple-200 flex items-center justify-center gap-2 transition-all"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>AI 지휘관 결론 생성하기</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
            </aside>
          </Panel>

          {/* Resize Handle: Session List <-> Conversation */}
          <PanelResizeHandle
            className="group relative flex items-center justify-center"
            data-testid="realtime-dashboard-handle-left-center"
          >
            <div className="w-1.5 h-full bg-border group-hover:bg-primary transition-colors" />
          </PanelResizeHandle>

          {/* Center - Real-time Conversation Viewer */}
          <Panel
            id="conversation-panel"
            defaultSize={56}
            minSize={40}
            maxSize={70}
            className="bg-background"
          >
        <main
          className="h-full flex flex-col min-w-0"
          data-testid="realtime-dashboard-panel-center"
        >
          {selectedSession && selectedSessionData ? (
            <>
              {/* Session Header */}
              <div className="p-4 border-b border-border bg-card/30">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold">
                      {(selectedSessionData.topic || 'Untitled Discussion').length > 30 ? (
                        expandedTopics.has(`detail-${selectedSessionData.id}`) ? (
                          <div>
                            <span className="break-words whitespace-pre-wrap">{selectedSessionData.topic}</span>
                            <button
                              onClick={(e) => toggleTopicExpand(`detail-${selectedSessionData.id}`, e)}
                              className="mt-1 px-2 py-0.5 text-xs font-normal text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 rounded transition-colors flex items-center gap-1 w-fit"
                            >
                              <ChevronUp className="w-3 h-3" />
                              접기
                            </button>
                          </div>
                        ) : (
                          <div>
                            <span className="line-clamp-1">{selectedSessionData.topic}</span>
                            <button
                              onClick={(e) => toggleTopicExpand(`detail-${selectedSessionData.id}`, e)}
                              className="mt-1 px-2 py-0.5 text-xs font-normal text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 rounded transition-colors flex items-center gap-1 w-fit"
                            >
                              <ChevronDown className="w-3 h-3" />
                              펼치기
                            </button>
                          </div>
                        )
                      ) : (
                        selectedSessionData.topic || 'Untitled Discussion'
                      )}
                    </h3>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground mt-1">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${getStatusColor(selectedSessionData.status)}`}>
                        {selectedSessionData.status}
                      </span>
                      <span>{formatDuration(Date.now() - selectedSessionData.createdAt)}</span>
                      <span>{filteredMessages.length}/{sessionMessages.length} messages</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedSessionData.participants.map((ai) => (
                      <div
                        key={ai}
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${ 
                          AI_PROVIDER_COLORS[ai] || 'bg-gray-500'
                        } text-white`}
                        title={AI_DISPLAY_NAMES[ai] || ai}
                      >
                        {(AI_DISPLAY_NAMES[ai] || ai).charAt(0).toUpperCase()}
                      </div>
                    ))}
                  </div>
                </div>
                {/* Message Search */}
                <div className="relative">
                  <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="메시지 검색..."
                    value={messageSearchQuery}
                    onChange={(e) => setMessageSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-8 py-1.5 text-sm bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  {messageSearchQuery && (
                    <button
                      onClick={() => setMessageSearchQuery('')}
                      className="absolute right-2.5 top-2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Messages */}
              <div
                ref={messagesContainerRef}
                onScroll={handleScroll}
                onWheel={handleWheel}
                className="flex-1 overflow-y-auto p-4 space-y-4 scroll-stable relative"
              >
                {sessionMessages.length === 0 && !streamingState ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    <div className="text-center">
                      <Eye className="w-10 h-10 mx-auto mb-3 opacity-50" />
                      <p>Waiting for messages...</p>
                    </div>
                  </div>
                ) : filteredMessages.length === 0 && messageSearchQuery ? (
                  <div className="flex items-center justify-center h-full text-muted-foreground">
                    <div className="text-center">
                      <Search className="w-10 h-10 mx-auto mb-3 opacity-50" />
                      <p>"{messageSearchQuery}"에 대한 검색 결과가 없습니다</p>
                      <button onClick={() => setMessageSearchQuery('')} className="text-primary hover:underline text-sm mt-2">
                        검색 초기화
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {filteredMessages.map((msg) => {
                      const isLongContent = shouldCollapse(msg.content);
                      const isExpanded = expandedMessages.has(msg.id);
                      const wasViewed = viewedMessages.has(msg.id);
                      // Show full content if: not long, or explicitly expanded, or not yet viewed (first view)
                      const showFullContent = !isLongContent || isExpanded || !wasViewed;

                      return (
                        <div key={msg.id} className="flex gap-3">
                          <div
                            className={`w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-bold ${ 
                              AI_PROVIDER_COLORS[msg.ai] || 'bg-gray-500'
                            } text-white`}
                          >
                            {(AI_DISPLAY_NAMES[msg.ai] || msg.ai).charAt(0).toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0 group/msg">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-semibold text-sm">
                                {AI_DISPLAY_NAMES[msg.ai] || msg.ai}
                              </span>
                              <span className="text-xs text-muted-foreground">{formatTime(msg.timestamp)}</span>
                              {msg.tokenCount && (
                                <span className="text-xs text-muted-foreground">({msg.tokenCount} tokens)</span>
                              )}
                              {/* Copy Message Button */}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(msg.content || '');
                                  toast.success(`${AI_DISPLAY_NAMES[msg.ai] || msg.ai} 답변이 복사되었습니다`);
                                }}
                                className="p-1 rounded hover:bg-primary/20 text-muted-foreground hover:text-primary opacity-0 group-hover/msg:opacity-100 transition-opacity"
                                title="답변 복사"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              {isLongContent && (
                                <button
                                  onClick={() => {
                                    toggleMessageExpand(msg.id);
                                    if (!wasViewed) {
                                      markMessagesAsViewed([msg.id]);
                                    }
                                  }}
                                  className="text-xs text-primary hover:text-primary/80 flex items-center gap-1 ml-auto"
                                >
                                  {showFullContent ? (
                                    <>
                                      <Minus className="w-3 h-3" />
                                      접기
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3 h-3" />
                                      펼치기
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                            <div
                              className={`bg-muted/30 rounded-lg p-3 text-sm transition-all duration-300 ${ 
                                showFullContent ? 'whitespace-pre-wrap' : 'line-clamp-3'
                              }`}
                            >
                              {showFullContent ? (
                                messageSearchQuery ? highlightText(msg.content, messageSearchQuery) : msg.content
                              ) : (
                                <div className="space-y-2">
                                  <p className="text-muted-foreground italic">
                                    {generateSummary(msg.content)}
                                  </p>
                                  <button
                                    onClick={() => {
                                      toggleMessageExpand(msg.id);
                                      markMessagesAsViewed([msg.id]);
                                    }}
                                    className="text-xs text-primary hover:underline"
                                  >
                                    전체 내용 보기 ({msg.content.length}자)
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Streaming Message */}
                    {streamingState && streamingState.sessionId === selectedSession && (
                      <div className="flex gap-3" style={{ overflowAnchor: 'none' }}>
                        <div
                          className={`w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-bold ${
                            AI_PROVIDER_COLORS[streamingState.ai] || 'bg-gray-500'
                          } text-white animate-pulse`}
                        >
                          {(AI_DISPLAY_NAMES[streamingState.ai] || streamingState.ai).charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-semibold text-sm">
                              {AI_DISPLAY_NAMES[streamingState.ai] || streamingState.ai}
                            </span>
                            <span className="text-xs text-green-400 flex items-center gap-1">
                              <Radio className="w-3 h-3 animate-pulse" />
                              Streaming...
                            </span>
                          </div>
                          <div className="bg-muted/30 rounded-lg p-3 text-sm whitespace-pre-wrap break-words border border-green-500/30">
                            {streamingState.content}
                            <span className="inline-block w-2 h-4 bg-green-500 ml-1 animate-pulse"></span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Conclusion Section - Shows when session is completed */}
                    {selectedSessionData?.status === 'completed' && selectedSessionData?.conclusion && (
                      <div className="mt-6 border-t border-border pt-6">
                        <div className="bg-gradient-to-br from-purple-500/10 via-blue-500/10 to-cyan-500/10 rounded-xl p-6 border border-purple-500/30">
                          <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center">
                              <Zap className="w-5 h-5 text-white" />
                            </div>
                            <div className="flex-1">
                              <h4 className="font-bold text-lg">AI 지휘관 최종 결론</h4>
                              <p className="text-xs text-muted-foreground">
                                Commander: {selectedSessionData.commanderName || 'Claude Code'} | Mode: {selectedSessionData.mode || 'discussion'}
                              </p>
                            </div>
                            {/* Copy Conclusion Button */}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(selectedSessionData.conclusion || '');
                                toast.success('지휘관 결론이 복사되었습니다');
                              }}
                              className="p-2 rounded-lg bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 hover:scale-105 transition-all"
                              title="결론 복사"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="bg-background/50 rounded-lg p-4 text-sm whitespace-pre-wrap leading-relaxed">
                            {selectedSessionData.conclusion}
                          </div>

                          {/* Summary Section */}
                          {selectedSessionData.summary && (
                            <div className="mt-4 grid gap-4 md:grid-cols-2">
                              {/* Key Points */}
                              {selectedSessionData.summary.keyPoints && selectedSessionData.summary.keyPoints.length > 0 && (
                                <div className="bg-background/30 rounded-lg p-4">
                                  <h5 className="font-semibold text-sm text-purple-400 mb-2 flex items-center gap-2">
                                    <TrendingUp className="w-4 h-4" />
                                    핵심 포인트
                                  </h5>
                                  <ul className="space-y-1 text-sm">
                                    {selectedSessionData.summary.keyPoints.map((point, i) => (
                                      <li key={i} className="flex gap-2">
                                        <span className="text-purple-400">•</span>
                                        <span>{point}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {/* Agreements */}
                              {selectedSessionData.summary.agreements && selectedSessionData.summary.agreements.length > 0 && (
                                <div className="bg-background/30 rounded-lg p-4">
                                  <h5 className="font-semibold text-sm text-green-400 mb-2 flex items-center gap-2">
                                    <Activity className="w-4 h-4" />
                                    합의 사항
                                  </h5>
                                  <ul className="space-y-1 text-sm">
                                    {selectedSessionData.summary.agreements.map((agreement, i) => (
                                      <li key={i} className="flex gap-2">
                                        <span className="text-green-400">✓</span>
                                        <span>{agreement}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {/* Disagreements */}
                              {selectedSessionData.summary.disagreements && selectedSessionData.summary.disagreements.length > 0 && (
                                <div className="bg-background/30 rounded-lg p-4">
                                  <h5 className="font-semibold text-sm text-orange-400 mb-2 flex items-center gap-2">
                                    <Eye className="w-4 h-4" />
                                    논쟁 사항
                                  </h5>
                                  <ul className="space-y-1 text-sm">
                                    {selectedSessionData.summary.disagreements.map((disagreement, i) => (
                                      <li key={i} className="flex gap-2">
                                        <span className="text-orange-400">⚡</span>
                                        <span>{disagreement}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                              {/* Action Items */}
                              {selectedSessionData.summary.actionItems && selectedSessionData.summary.actionItems.length > 0 && (
                                <div className="bg-background/30 rounded-lg p-4">
                                  <h5 className="font-semibold text-sm text-blue-400 mb-2 flex items-center gap-2">
                                    <BarChart3 className="w-4 h-4" />
                                    실행 항목
                                  </h5>
                                  <ul className="space-y-1 text-sm">
                                    {selectedSessionData.summary.actionItems.map((item, i) => (
                                      <li key={i} className="flex gap-2">
                                        <span className="text-blue-400">→</span>
                                        <span>{item}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Stats */}
                          <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-muted-foreground">
                            <div className="flex items-center gap-4">
                              <span className="flex items-center gap-1">
                                <MessageSquare className="w-3 h-3" />
                                {selectedSessionData.messageCount} messages
                              </span>
                              <span className="flex items-center gap-1">
                                <Users className="w-3 h-3" />
                                {selectedSessionData.participants.length} participants
                              </span>
                              {selectedSessionData.summary?.duration && (
                                <span className="flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {formatDuration(selectedSessionData.summary.duration)}
                                </span>
                              )}
                            </div>
                            <span className="text-green-400 font-medium">✓ 저장됨</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Prompt to generate conclusion for completed sessions without one */}
                    {selectedSessionData?.status === 'completed' && !selectedSessionData?.conclusion && (
                      <div className="mt-6 border-t border-border pt-6">
                        <div className="bg-gradient-to-br from-yellow-500/10 via-orange-500/10 to-red-500/10 rounded-xl p-6 border border-yellow-500/30 border-dashed">
                          <div className="flex flex-col items-center text-center">
                            <div className="w-16 h-16 rounded-full bg-gradient-to-r from-yellow-500/20 to-orange-500/20 flex items-center justify-center mb-4">
                              <Award className="w-8 h-8 text-yellow-400" />
                            </div>
                            <h4 className="font-bold text-lg mb-2">AI 지휘관 결론이 없습니다</h4>
                            <p className="text-sm text-muted-foreground mb-4">
                              세션이 종료되었지만 최종 결론이 생성되지 않았습니다.<br />
                              지휘관 결론을 생성하여 토론 내용을 요약하세요.
                            </p>
                            <button
                              onClick={(e) => generateConclusion(selectedSessionData.id, e)}
                              className="px-6 py-3 bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 rounded-lg font-medium text-white flex items-center gap-2 transition-all shadow-lg hover:shadow-purple-500/25"
                            >
                              <Sparkles className="w-5 h-5" />
                              AI 지휘관 결론 생성하기
                            </button>
                            <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1">
                              <Info className="w-3 h-3" />
                              {selectedSessionData.messageCount}개 메시지를 분석하여 결론을 도출합니다
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    <div ref={messagesEndRef} style={{ overflowAnchor: 'auto' }} />
                  </>
                )}

                {/* Scroll to bottom button - shown when user scrolls up */}
                {isUserScrolling && (
                  <button
                    onClick={() => {
                      if (messagesContainerRef.current) {
                        messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
                        setIsUserScrolling(false);
                        isUserScrollingRef.current = false;
                      }
                    }}
                    className="absolute bottom-4 right-4 p-2.5 bg-primary text-primary-foreground rounded-full shadow-lg hover:bg-primary/90 transition-all z-10"
                    title="최신 메시지로 이동"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              <div className="text-center">
                <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-30" />
                <h3 className="text-lg font-medium mb-2">Select a Session</h3>
                <p className="text-sm">Choose a session from the left sidebar to view real-time conversation</p>
              </div>
            </div>
          )}
        </main>
          </Panel>

          {/* Resize Handle: Conversation <-> AI Usage */}
          <PanelResizeHandle
            className="group relative flex items-center justify-center"
            data-testid="realtime-dashboard-handle-center-right"
          >
            <div className="w-1.5 h-full bg-border group-hover:bg-primary transition-colors" />
          </PanelResizeHandle>

          {/* Right Sidebar - AI Usage Stats */}
          <Panel
            id="ai-usage-panel"
            defaultSize={22}
            minSize={12}
            maxSize={30}
            className="bg-card/40 border-l border-border"
          >
        <aside
          className="h-full flex flex-col"
          data-testid="realtime-dashboard-panel-right"
        >
          <div className="p-4 border-b border-border">
            <h2 className="text-sm font-semibold text-muted-foreground flex items-center gap-2">
              <BarChart3 className="w-4 h-4" />
              AI Provider Usage
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {aiUsageStats.length === 0 ? (
              <div className="text-center text-muted-foreground py-8">
                <TrendingUp className="w-10 h-10 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No usage data yet</p>
              </div>
            ) : (
              aiUsageStats.map((stat) => (
                <div
                  key={stat.provider}
                  className="p-4 bg-muted/20 rounded-lg border border-border hover:border-primary/30 transition-colors"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${ 
                          AI_PROVIDER_COLORS[stat.provider] || 'bg-gray-500'
                        } text-white`}
                      >
                        {(AI_DISPLAY_NAMES[stat.provider] || stat.provider).charAt(0).toUpperCase()}
                      </div>
                      <span className="font-medium">{AI_DISPLAY_NAMES[stat.provider] || stat.provider}</span>
                    </div>
                    <span
                      className={`w-2 h-2 rounded-full ${stat.isActive ? 'bg-green-500 animate-pulse' : 'bg-gray-500'}`}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-muted-foreground text-xs">Messages</p>
                      <p className="font-semibold">{stat.totalMessages.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Tokens</p>
                      <p className="font-semibold">{stat.totalTokens.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Avg Response</p>
                      <p className="font-semibold">{stat.avgResponseTime.toFixed(1)}s</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground text-xs">Success Rate</p>
                      <p className={`font-semibold ${stat.successRate >= 90 ? 'text-green-400' : 'text-yellow-400'}`}>
                        {stat.successRate.toFixed(1)}%
                      </p>
                    </div>
                  </div>
                  {stat.lastUsed > 0 && (
                    <div className="mt-2 pt-2 border-t border-border/50 text-xs text-muted-foreground">
                      Last used: {formatTime(stat.lastUsed)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Quick Stats Summary */}
          <div className="p-4 border-t border-border bg-muted/30">
            <h3 className="text-xs font-semibold text-muted-foreground mb-3">Session Summary</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-green-500" />
                <div>
                  <p className="text-xs text-muted-foreground">Active</p>
                  <p className="font-bold">{sessions.filter((s) => s.status === 'active').length}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-blue-500" />
                <div>
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="font-bold">{sessions.length}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-purple-500" />
                <div>
                  <p className="text-xs text-muted-foreground">AIs Active</p>
                  <p className="font-bold">{aiUsageStats.filter((s) => s.isActive).length}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-yellow-500" />
                <div>
                  <p className="text-xs text-muted-foreground">Messages</p>
                  <p className="font-bold">{sessions.reduce((acc, s) => acc + s.messageCount, 0)}</p>
                </div>
              </div>
            </div>

            {/* Mode Statistics */}
            <h3 className="text-xs font-semibold text-muted-foreground mt-4 mb-2">Mode Distribution</h3>
            <div className="space-y-1.5">
              {[ 
                { mode: 'discussion', label: '토론', icon: <MessagesSquare className="w-3 h-3" />, color: 'bg-amber-500' },
                { mode: 'consensus', label: '합의', icon: <Vote className="w-3 h-3" />, color: 'bg-green-500' },
                { mode: 'parallel', label: '병렬', icon: <Layers className="w-3 h-3" />, color: 'bg-blue-500' },
                { mode: 'delegation', label: '위임', icon: <GitMerge className="w-3 h-3" />, color: 'bg-purple-500' },
                { mode: 'collaboration', label: '협업', icon: <Handshake className="w-3 h-3" />, color: 'bg-cyan-500' },
              ].map(({ mode, label, icon, color }) => {
                const count = sessions.filter((s) => s.mode === mode).length;
                const percentage = sessions.length > 0 ? (count / sessions.length) * 100 : 0;
                return (
                  <div key={mode} className="flex items-center gap-2 text-xs">
                    <span className={`flex items-center gap-1 w-14 ${color.replace('bg-', 'text-').replace('-500', '-400')}`}>
                      {icon}
                      <span>{label}</span>
                    </span>
                    <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${percentage}%` }} />
                    </div>
                    <span className="w-6 text-right text-muted-foreground">{count}</span>
                  </div>
                );
              })}
            </div>

            {/* Workspace Distribution */}
            {sessionWorkspaces.length > 0 && (
              <>
                <h3 className="text-xs font-semibold text-muted-foreground mt-4 mb-2">Workspaces</h3>
                <div className="flex flex-wrap gap-1">
                  {sessionWorkspaces.slice(0, 5).map((ws) => (
                    <button
                      key={ws.key}
                      onClick={() => setFilterWorkspace(ws.key === filterWorkspace ? 'all' : ws.key)}
                      className={`text-xs px-2 py-0.5 rounded-full transition-colors ${ 
                        filterWorkspace === ws.key
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                      }`}
                    >
                      {ws.display}
                      <span className="ml-1 opacity-70">
                        ({sessions.filter((s) => s.workspaceName === ws.key || s.workspaceId === ws.key).length})
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </aside>
          </Panel>
        </PanelGroup>
      </div>

      {/* Edit Session Modal */}
      {isEditModalOpen && editingSession && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={cancelEdit}>
          <div
            className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-md mx-4 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-border bg-muted/30">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-amber-400" />
                세션 수정
              </h3>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {/* Topic */}
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1.5">토픽</label>
                <input
                  type="text"
                  value={editTopic}
                  onChange={(e) => setEditTopic(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="토론 주제를 입력하세요"
                />
              </div>

              {/* Workspace Name */}
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1.5">워크스페이스</label>
                <input
                  type="text"
                  value={editWorkspaceName}
                  onChange={(e) => setEditWorkspaceName(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="워크스페이스 이름"
                />
              </div>

              {/* Participants */}
              <div>
                <label className="block text-sm font-medium text-muted-foreground mb-1.5">
                  참여자 ({editParticipants.length}명 선택됨)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {availableAIs.map((ai) => (
                    <button
                      key={ai}
                      onClick={() => toggleEditParticipant(ai)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs transition-all ${ 
                        editParticipants.includes(ai)
                          ? `${AI_PROVIDER_COLORS[ai as AIProvider] || 'bg-gray-500'} text-white`
                          : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                      }`}
                    >
                      {editParticipants.includes(ai) ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Plus className="w-3 h-3" />
                      )}
                      <span className="truncate">{AI_DISPLAY_NAMES[ai as AIProvider] || ai}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-border bg-muted/30 flex justify-end gap-3">
              <button
                onClick={cancelEdit}
                className="px-4 py-2 text-sm bg-muted hover:bg-muted/80 rounded-md transition-colors"
              >
                취소
              </button>
              <button
                onClick={saveEditedSession}
                disabled={!editTopic || editParticipants.length === 0}
                className="px-4 py-2 text-sm bg-primary text-primary-foreground hover:bg-primary/90 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                <Check className="w-4 h-4" />
                저장
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Template Selection Modal */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setIsTemplateModalOpen(false)}>
          <div
            className="bg-card border border-border rounded-xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-border bg-muted/30">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Layers className="w-5 h-5 text-amber-400" />
                세션 템플릿 선택
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                미리 정의된 템플릿으로 빠르게 AI 세션을 시작하세요
              </p>
            </div>

            {/* Template Grid */}
            <div className="p-6 grid grid-cols-2 gap-4 max-h-[60vh] overflow-y-auto">
              {SESSION_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  onClick={() => startFromTemplate(template)}
                  className="text-left p-4 rounded-lg border border-border hover:border-primary/50 bg-muted/20 hover:bg-muted/40 transition-all group"
                >
                  <div className="flex items-center gap-3 mb-2">
                    <span className={`text-2xl p-2 rounded-lg ${template.color}/20`}>
                      {template.icon}
                    </span>
                    <div>
                      <h4 className="font-semibold group-hover:text-primary transition-colors">
                        {template.name}
                      </h4>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${ 
                        template.mode === 'discussion' ? 'bg-amber-500/20 text-amber-400' :
                        template.mode === 'consensus' ? 'bg-green-500/20 text-green-400' :
                        template.mode === 'parallel' ? 'bg-blue-500/20 text-blue-400' :
                        template.mode === 'delegation' ? 'bg-purple-500/20 text-purple-400' :
                        'bg-cyan-500/20 text-cyan-400'
                      }`}>
                        {getModeLabel(template.mode)}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">
                    {template.description}
                  </p>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Users className="w-3 h-3" />
                    <span>{template.participants.length}명의 AI 참여</span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {template.participants.slice(0, 3).map((p) => (
                      <span
                        key={p}
                        className={`text-xs px-1.5 py-0.5 rounded ${AI_PROVIDER_COLORS[p as AIProvider] || 'bg-gray-500'} text-white`}
                      >
                        {AI_DISPLAY_NAMES[p as AIProvider]?.split(' ')[0] || p}
                      </span>
                    ))}
                    {template.participants.length > 3 && (
                      <span className="text-xs text-muted-foreground">
                        +{template.participants.length - 3}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-border bg-muted/30 flex justify-end">
              <button
                onClick={() => setIsTemplateModalOpen(false)}
                className="px-4 py-2 text-sm bg-muted hover:bg-muted/80 rounded-md transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Merge Discussion Modal */}
      {showMergeModal && (
        <MergeDiscussionModal
          onClose={() => setShowMergeModal(false)}
          selectedSessions={selectedSessionsForModal}
          onStart={handleMergeStart}
        />
      )}

      {/* Create Plan from Discussion Modal */}
      {showCreatePlanModal && completedDiscussion && (
        <CreatePlanFromDiscussionModal
          isOpen={showCreatePlanModal}
          onClose={() => {
            closeCreatePlanModal();
            clearCompletedDiscussion();
          }}
          discussion={completedDiscussion}
          workspaceId={currentWorkspace?.name || 'NCO-Dashboard'}
        />
      )}
    </div>
  );
}// HMR trigger 1769566851
