import { Activity, AlertTriangle, ArrowDown, Calendar, Check, CheckCircle, CheckCircle2, ChevronDown, ChevronRight, Circle, Clock, Component, Expand, ExternalLink, Eye, FileText, Filter, Flag, History, List, ListTodo, Loader2, Merge, MessageSquare, Pause, Play, RefreshCw, RotateCcw, Save, Search, Store, TestTube2, Users, View, Workflow, XCircle, Zap } from 'lucide-react';

/**
 * Workflow Pipeline Panel
 *
 * 실시간 워크플로우 파이프라인 시각화
 * Discussion → Plan → Tasks → Verification → Testing → Review → Complete
 * 에러 발생 시 Discussion으로 자동 회귀 표시
 */

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { AIProvider } from '@/types/ai-provider';
import { AI_DISPLAY_NAMES, AI_HEX_COLORS } from '@/lib/constants';

import { componentLogger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

type PipelineStage =
  | 'discussion'
  | 'plan'
  | 'tasks'
  | 'verification'
  | 'testing'
  | 'review'
  | 'completed'
  | 'failed';

type StageStatus = 'pending' | 'active' | 'completed' | 'failed' | 'skipped';

interface WorkflowEvent {
  id: string;
  type: string;
  timestamp: number;
  payload: Record<string, unknown>;
  metadata?: {
    taskId?: string;
    planId?: string;
    sessionId?: string;
    aiProvider?: AIProvider;
  };
}

interface StageInfo {
  id: PipelineStage;
  name: string;
  icon: React.ReactNode;
  status: StageStatus;
  startTime?: number;
  endTime?: number;
  details?: string;
  items?: Array<{
    id: string;
    title: string;
    status: StageStatus;
    assignedTo?: AIProvider;
  }>;
  errorCount?: number;
  retryCount?: number;
}

export interface WorkflowRun {
  id: string;
  name: string;
  status: 'running' | 'completed' | 'failed' | 'paused';
  currentStage: PipelineStage;
  stages: StageInfo[];
  startTime: number;
  endTime?: number;
  loopCount: number;
  events: WorkflowEvent[];
  // New fields for enhanced UI
  participants?: AIProvider[];
  discussionSessionId?: string;
  topic?: string;
  mode?: 'discussion' | 'consensus' | 'parallel' | 'delegation';
  errorSummary?: string;
}

// Tab types for panel navigation
type PanelTab = 'pipeline' | 'history' | 'participants';

// ============================================================================
// Constants
// ============================================================================

const STAGE_CONFIG: Array<{
  id: PipelineStage;
  name: string;
  icon: React.ReactNode;
  description: string;
}> = [
  { id: 'discussion', name: 'Discussion', icon: <MessageSquare className="w-4 h-4" />, description: 'AI 토론 진행' },
  { id: 'plan', name: 'Plan', icon: <FileText className="w-4 h-4" />, description: '계획 수립' },
  { id: 'tasks', name: 'Tasks', icon: <ListTodo className="w-4 h-4" />, description: 'Task 분배' },
  { id: 'verification', name: 'Verification', icon: <CheckCircle2 className="w-4 h-4" />, description: '코드 검증' },
  { id: 'testing', name: 'Testing', icon: <TestTube2 className="w-4 h-4" />, description: '테스트 실행' },
  { id: 'review', name: 'Review', icon: <Eye className="w-4 h-4" />, description: '코드 리뷰' },
  { id: 'completed', name: 'Complete', icon: <Flag className="w-4 h-4" />, description: '완료' },
];

const STATUS_COLORS: Record<StageStatus, string> = {
  pending: 'bg-muted text-muted-foreground',
  active: 'bg-blue-500 text-white animate-pulse',
  completed: 'bg-green-500 text-white',
  failed: 'bg-red-500 text-white',
  skipped: 'bg-gray-400 text-white',
};

const STATUS_ICONS: Record<StageStatus, React.ReactNode> = {
  pending: <Circle className="w-3 h-3" />,
  active: <Loader2 className="w-3 h-3 animate-spin" />,
  completed: <CheckCircle className="w-3 h-3" />,
  failed: <XCircle className="w-3 h-3" />,
  skipped: <Circle className="w-3 h-3 opacity-50" />,
};

// ============================================================================
// Helper Functions
// ============================================================================

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
}

function getEventTypeStage(eventType: string): PipelineStage | null {
  if (eventType.startsWith('DISCUSSION_')) return 'discussion';
  if (eventType.startsWith('PLAN_')) return 'plan';
  if (eventType.startsWith('TASK_')) return 'tasks';
  if (eventType.startsWith('VERIFICATION_')) return 'verification';
  if (eventType.startsWith('TEST_')) return 'testing';
  if (eventType.startsWith('REVIEW_')) return 'review';
  if (eventType === 'WORKFLOW_COMPLETED') return 'completed';
  return null;
}

// ============================================================================
// Component
// ============================================================================

interface WorkflowPipelinePanelProps {
  className?: string;
  onStageClick?: (stage: PipelineStage, run?: WorkflowRun) => void;
  /** Callback when workflow session is selected (for center panel integration) */
  onWorkflowSelect?: (run: WorkflowRun) => void;
}

export function WorkflowPipelinePanel({
  className = '',
  onStageClick,
  onWorkflowSelect,
}: WorkflowPipelinePanelProps) {
  const [workflowRuns, setWorkflowRuns] = useState<WorkflowRun[]>([]);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [events, setEvents] = useState<WorkflowEvent[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [expandedStages, setExpandedStages] = useState<Set<string>>(new Set());
  const [showEventLog, setShowEventLog] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // New state for enhanced UI
  const [activeTab, setActiveTab] = useState<PanelTab>('pipeline');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'running' | 'completed' | 'failed'>('all');
  const [showDetailModal, setShowDetailModal] = useState(false);

  // LocalStorage key for workflow state persistence (versioned for schema evolution)
  const WORKFLOW_CACHE_KEY = 'nco-workflow-runs-cache-v2';

  // Refs for preventing infinite loops and stale closures
  const isLoadingRef = useRef(false);
  const eventsRef = useRef<WorkflowEvent[]>([]);
  const sseRetryCountRef = useRef(0);
  const lastLoadTimeRef = useRef(0);
  // Rate limit cooldown - persisted in sessionStorage
  const RATE_LIMIT_STORAGE_KEY = 'nco-workflow-rate-limit-cooldown';
  const getPersistedRateLimitCooldown = (): number => {
    try {
      const stored = sessionStorage.getItem(RATE_LIMIT_STORAGE_KEY);
      return stored ? parseInt(stored, 10) : 0;
    } catch {
      return 0;
    }
  };
  const setPersistedRateLimitCooldown = (timestamp: number): void => {
    try {
      sessionStorage.setItem(RATE_LIMIT_STORAGE_KEY, String(timestamp));
    } catch {
      // Ignore sessionStorage errors
    }
  };
  const rateLimitCooldownRef = useRef(getPersistedRateLimitCooldown()); // Cooldown until this timestamp
  const parseErrorCountRef = useRef(0); // Track consecutive parse errors
  const eventSourceRef = useRef<EventSource | null>(null); // Store EventSource for cleanup
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null); // Store polling interval for cleanup
  const consecutiveParseErrorsRef = useRef(0); // Track consecutive parse errors in SSE handler
  const eventProcessingRef = useRef(false); // Prevent concurrent event processing
  const pendingEventsRef = useRef<WorkflowEvent[]>([]); // Buffer for debouncing SSE events
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null); // Debounce timer for batched updates

  // Keep eventsRef in sync
  useEffect(() => {
    eventsRef.current = events;
  }, [events]);

  // Load workflow events with throttling and rate limit handling
  const loadEvents = useCallback(async (force = false) => {
    const now = Date.now();

    // Check rate limit cooldown (60 second cooldown after 429)
    if (now < rateLimitCooldownRef.current) {
      const remaining = Math.ceil((rateLimitCooldownRef.current - now) / 1000);
      componentLogger.info(`[WorkflowPipeline] Rate limited, cooldown ${remaining}s remaining`);
      return;
    }

    // Throttle: minimum 2 second gap between requests
    if (!force && now - lastLoadTimeRef.current < 2000) {
      componentLogger.info('[WorkflowPipeline] Throttled, skipping load');
      return;
    }

    // Prevent concurrent loads
    if (isLoadingRef.current) {
      componentLogger.info('[WorkflowPipeline] Already loading, skipping');
      return;
    }

    isLoadingRef.current = true;
    setIsLoading(true);
    lastLoadTimeRef.current = now;

    try {
      const response = await fetch('/api/workflow/events?limit=100');
      if (response.ok) {
        const data = await response.json();
        const loadedEvents = data.events || [];
        setEvents(loadedEvents);
        eventsRef.current = loadedEvents;

        // Reset parse error count on successful load
        parseErrorCountRef.current = 0;

        // Build workflow runs from events
        buildWorkflowRuns(loadedEvents);
      } else if (response.status === 429) {
        // Apply 60 second cooldown on rate limit and persist it
        const cooldownEnd = now + 60000;
        rateLimitCooldownRef.current = cooldownEnd;
        setPersistedRateLimitCooldown(cooldownEnd);
        componentLogger.warn('[WorkflowPipeline] Rate limited, applying 60s cooldown');
      } else {
        componentLogger.error(`[WorkflowPipeline] HTTP error: ${response.status}`);
      }
    } catch (error) {
      componentLogger.error('[WorkflowPipeline] Failed to load events:', error);
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
    }
  }, []);

  // Load cached workflow runs from localStorage
  const loadCachedWorkflows = useCallback((): Map<string, WorkflowRun> => {
    try {
      const cached = localStorage.getItem(WORKFLOW_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as WorkflowRun[];
        const map = new Map<string, WorkflowRun>();
        parsed.forEach(run => {
          // Restore icon React nodes from config
          run.stages = run.stages.map((stage) => {
            const config = STAGE_CONFIG.find(c => c.id === stage.id);
            return { ...stage, icon: config?.icon || stage.icon };
          });
          map.set(run.id, run);
        });
        return map;
      }
    } catch (e) {
      componentLogger.error('[WorkflowPipeline] Failed to load cached workflows:', e);
    }
    return new Map();
  }, []);

  // Save workflow runs to localStorage
  const saveWorkflowsToCache = useCallback((runs: WorkflowRun[]) => {
    try {
      // Strip React nodes (icons) before serialization
      const serializable = runs.map(run => ({
        ...run,
        stages: run.stages.map(stage => ({ ...stage, icon: undefined })),
      }));
      localStorage.setItem(WORKFLOW_CACHE_KEY, JSON.stringify(serializable));
    } catch (e) {
      componentLogger.error('[WorkflowPipeline] Failed to cache workflows:', e);
    }
  }, []);

  // Build workflow runs from events
  const buildWorkflowRuns = useCallback((events: WorkflowEvent[]) => {
    // Load cached workflows first to preserve completed status
    const runsMap = loadCachedWorkflows();

    events.forEach((event) => {
      const correlationId = event.metadata?.planId || event.metadata?.sessionId || 'default';

      if (!runsMap.has(correlationId)) {
        runsMap.set(correlationId, {
          id: correlationId,
          name: `Workflow ${correlationId.slice(0, 8)}`,
          status: 'running',
          currentStage: 'discussion',
          stages: STAGE_CONFIG.map((s) => ({
            id: s.id,
            name: s.name,
            icon: s.icon,
            status: 'pending' as StageStatus,
          })),
          startTime: event.timestamp,
          loopCount: 0,
          events: [],
          participants: [],
          discussionSessionId: event.metadata?.sessionId,
        });
      }

      const run = runsMap.get(correlationId)!;
      run.events.push(event);

      // Extract AI participants from events
      if (event.metadata?.aiProvider && !run.participants?.includes(event.metadata.aiProvider)) {
        run.participants = [...(run.participants || []), event.metadata.aiProvider];
      }

      // Extract topic from discussion events
      if (event.type === 'DISCUSSION_STARTED' && event.payload?.topic) {
        const topic = String(event.payload.topic).trim();
        run.topic = topic;
        run.name = topic.length > 0 ? topic.slice(0, 30) + (topic.length > 30 ? '...' : '') : `Workflow ${correlationId.slice(0, 8)}`;
      }

      // Extract mode
      if (event.payload?.mode && !run.mode) {
        run.mode = event.payload.mode as WorkflowRun['mode'];
      }

      // Update stage status based on event
      const stage = getEventTypeStage(event.type);
      if (stage) {
        const stageIndex = run.stages.findIndex((s) => s.id === stage);
        if (stageIndex >= 0) {
          const stageInfo = run.stages[stageIndex];

          if (event.type.endsWith('_STARTED') || event.type.endsWith('_CREATED')) {
            stageInfo.status = 'active';
            stageInfo.startTime = event.timestamp;
            run.currentStage = stage;

            // Mark previous stages as completed
            for (let i = 0; i < stageIndex; i++) {
              if (run.stages[i].status === 'pending' || run.stages[i].status === 'active') {
                run.stages[i].status = 'completed';
              }
            }
          } else if (event.type.endsWith('_COMPLETED') || event.type.endsWith('_PASSED')) {
            stageInfo.status = 'completed';
            stageInfo.endTime = event.timestamp;
          } else if (event.type.endsWith('_FAILED')) {
            stageInfo.status = 'failed';
            stageInfo.endTime = event.timestamp;
            stageInfo.errorCount = (stageInfo.errorCount || 0) + 1;
          }
        }
      }

      // Handle workflow completion/failure
      if (event.type === 'WORKFLOW_COMPLETED') {
        run.status = 'completed';
        run.endTime = event.timestamp;
      } else if (event.type === 'WORKFLOW_ERROR') {
        run.status = 'failed';
        run.endTime = event.timestamp;

        // Mark current stage as failed
        const currentStageIndex = run.stages.findIndex((s) => s.id === run.currentStage);
        if (currentStageIndex >= 0) {
          run.stages[currentStageIndex].status = 'failed';
          run.stages[currentStageIndex].endTime = event.timestamp;
          run.stages[currentStageIndex].errorCount = (run.stages[currentStageIndex].errorCount || 0) + 1;
        }

        // Store error summary with proper null checks and fallback
        if (event.payload && typeof event.payload === 'object') {
          const payload = event.payload as Record<string, unknown>;
          const errorValue = payload.error || payload.message || payload.reason || payload.details;
          run.errorSummary = errorValue != null && String(errorValue).trim() !== ''
            ? String(errorValue)
            : 'Unknown workflow error occurred';
          
          if (String(errorValue).toLowerCase().includes('failed to fetch') || 
              String(errorValue).toLowerCase().includes('connection refused')) {
            run.status = 'failed';
          }
        } else {
          run.errorSummary = 'Workflow failed with no error details';
        }
      } else if (event.type === 'WORKFLOW_RETRY') {
        run.loopCount++;
      }
    });

    const sortedRuns = Array.from(runsMap.values()).sort((a, b) => b.startTime - a.startTime);
    setWorkflowRuns(sortedRuns);

    // Save to cache for persistence across page refresh
    saveWorkflowsToCache(sortedRuns);

    // Set active run
    const activeRun = sortedRuns.find((r) => r.status === 'running');
    if (activeRun) {
      setActiveRunId(activeRun.id);
    }
  }, [loadCachedWorkflows, saveWorkflowsToCache]);

  // SSE streaming for real-time updates
  useEffect(() => {
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let isMounted = true;
    const MAX_SSE_RETRIES = 5;
    const SSE_RETRY_DELAY = 3000;
    const MAX_PARSE_ERRORS = 3;

    const connectSSE = () => {
      if (!isMounted) return;

      // Check retry limit
      if (sseRetryCountRef.current >= MAX_SSE_RETRIES) {
        componentLogger.warn('[WorkflowPipeline] SSE max retries reached, falling back to polling');
        setIsStreaming(false);
        // Fall back to polling every 10 seconds - store in ref for cleanup
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = setInterval(() => {
          if (isMounted) loadEvents(false);
        }, 10000);
        return;
      }

      try {
        componentLogger.info('[WorkflowPipeline] Connecting to SSE...');
        // Close existing EventSource before creating new one
        if (eventSourceRef.current) {
          eventSourceRef.current.close();
        }
        eventSourceRef.current = new EventSource('/api/workflow/stream');

        eventSourceRef.current.onopen = () => {
          if (!isMounted) return;
          componentLogger.info('[WorkflowPipeline] SSE connected successfully');
          setIsStreaming(true);
          sseRetryCountRef.current = 0;
          consecutiveParseErrorsRef.current = 0;
        };

        eventSourceRef.current.onmessage = (e) => {
          if (!isMounted) return;

          try {
            // Skip heartbeat comments (lines starting with ':')
            if (e.data && e.data.startsWith(':')) {
              return;
            }

            const event = JSON.parse(e.data) as WorkflowEvent;
            // Skip heartbeat/connection events
            if (event.type === 'connected' || !event.type) {
              return;
            }

            // Validate event structure and timestamp range (must be within 10 years past/future)
            const now = Date.now();
            const TEN_YEARS_MS = 10 * 365 * 24 * 60 * 60 * 1000;
            if (!event.id || !event.timestamp ||
                typeof event.timestamp !== 'number' ||
                event.timestamp < now - TEN_YEARS_MS ||
                event.timestamp > now + TEN_YEARS_MS) {
              componentLogger.warn('[WorkflowPipeline] Invalid event structure or timestamp:', event);
              return;
            }

            // Reset error counter on successful parse (using ref to avoid stale closure)
            consecutiveParseErrorsRef.current = 0;

            // Use ref to avoid stale closure
            const currentEvents = eventsRef.current;
            // Prevent duplicate events
            if (currentEvents.some(existing => existing.id === event.id)) {
              return;
            }

            // Add to pending events buffer for debounced processing
            pendingEventsRef.current.push(event);

            // Debounce: batch multiple rapid SSE events into single state update
            if (debounceTimerRef.current) {
              clearTimeout(debounceTimerRef.current);
            }

            debounceTimerRef.current = setTimeout(() => {
              if (!isMounted) return;

              const pending = pendingEventsRef.current;
              if (pending.length === 0) return;

              // Clear pending buffer
              pendingEventsRef.current = [];
              debounceTimerRef.current = null;

              // Merge pending events with current events
              const currentEvts = eventsRef.current;
              const newEvents = pending.filter(
                p => !currentEvts.some(e => e.id === p.id)
              );

              if (newEvents.length === 0) return;

              const updatedEvents = [...currentEvts, ...newEvents].slice(-100);
              setEvents(updatedEvents);
              eventsRef.current = updatedEvents;
              buildWorkflowRuns(updatedEvents);
            }, 100); // 100ms debounce window for batching
          } catch (err) {
            // Use ref instead of local variable to avoid stale closure
            consecutiveParseErrorsRef.current++;
            componentLogger.error('[WorkflowPipeline] SSE parse error:', err, 'data:', e.data?.substring(0, 100));

            // If too many consecutive errors, trigger recovery
            if (consecutiveParseErrorsRef.current >= MAX_PARSE_ERRORS) {
              componentLogger.warn('[WorkflowPipeline] Too many parse errors, reloading events...');
              consecutiveParseErrorsRef.current = 0;
              // Reload events from server to recover state
              loadEvents(true);
            }
          }
        };

        eventSourceRef.current.onerror = () => {
          if (!isMounted) return;
          componentLogger.warn('[WorkflowPipeline] SSE error, will reconnect...');
          setIsStreaming(false);
          eventSourceRef.current?.close();
          eventSourceRef.current = null;
          sseRetryCountRef.current++;

          // Exponential backoff for reconnection
          const delay = SSE_RETRY_DELAY * Math.pow(1.5, sseRetryCountRef.current - 1);
          reconnectTimeout = setTimeout(connectSSE, Math.min(delay, 30000));
        };
      } catch (err) {
        componentLogger.error('[WorkflowPipeline] SSE connection failed:', err);
        if (isMounted) setIsStreaming(false);
      }
    };

    // Initial load
    loadEvents(true);

    // Start SSE connection after a short delay
    const sseTimeout = setTimeout(connectSSE, 300);

    return () => {
      isMounted = false;
      // Close EventSource using ref
      eventSourceRef.current?.close();
      eventSourceRef.current = null;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      // Clear polling interval using ref
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
      // Clear debounce timer
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      clearTimeout(sseTimeout);
      // Reset refs for next mount
      sseRetryCountRef.current = 0;
      consecutiveParseErrorsRef.current = 0;
      pendingEventsRef.current = [];
    };
  }, [loadEvents, buildWorkflowRuns]);

  // Toggle stage expansion
  const toggleStage = (stageId: string) => {
    setExpandedStages((prev) => {
      const next = new Set(prev);
      if (next.has(stageId)) {
        next.delete(stageId);
      } else {
        next.add(stageId);
      }
      return next;
    });
  };

  // Get active workflow run
  const activeRun = workflowRuns.find((r) => r.id === activeRunId) || workflowRuns[0];

  // Filter workflows based on search and status (memoized for performance)
  const filteredWorkflows = useMemo(() => {
    return workflowRuns.filter((run) => {
      const matchesSearch = searchQuery === '' ||
        run.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        run.topic?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        run.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || run.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [workflowRuns, searchQuery, statusFilter]);

  // Memoized AI participation stats for Participants tab (performance optimization)
  const aiParticipationStats = useMemo(() => {
    const aiStats = new Map<AIProvider, { count: number; workflows: string[]; lastActive: number }>();
    workflowRuns.forEach(run => {
      (run.participants || []).forEach(ai => {
        const existing = aiStats.get(ai) || { count: 0, workflows: [], lastActive: 0 };
        aiStats.set(ai, {
          count: existing.count + 1,
          workflows: [...existing.workflows, run.id],
          lastActive: Math.max(existing.lastActive, run.endTime || run.startTime),
        });
      });
    });
    return Array.from(aiStats.entries()).sort((a, b) => b[1].count - a[1].count);
  }, [workflowRuns]);

  return (
    <div className={`flex flex-col h-full bg-card/50 ${className}`}>
      {/* Header */}
      <div className="p-3 border-b border-border">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" />
            Workflow
          </h2>
          <div className="flex items-center gap-2">
            <span
              className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded ${
                isStreaming ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
              }`}
            >
              <Circle className={`w-2 h-2 ${isStreaming ? 'fill-green-400' : 'fill-red-400'}`} />
              {isStreaming ? 'Live' : 'Offline'}
            </span>
            <button
              onClick={() => loadEvents(true)}
              disabled={isLoading}
              className={`p-1 hover:bg-muted rounded ${isLoading ? 'opacity-50' : ''}`}
              title="Refresh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-muted/30 rounded-lg p-1">
          <button
            onClick={() => setActiveTab('pipeline')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs rounded-md transition-colors ${
              activeTab === 'pipeline'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Activity className="w-3 h-3" />
            Pipeline
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs rounded-md transition-colors ${
              activeTab === 'history'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <History className="w-3 h-3" />
            History
            {workflowRuns.length > 0 && (
              <span className="ml-1 px-1.5 py-0.5 bg-muted rounded-full text-[10px]">
                {workflowRuns.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('participants')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 text-xs rounded-md transition-colors ${
              activeTab === 'participants'
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Users className="w-3 h-3" />
            AIs
          </button>
        </div>
      </div>

      {/* Workflow Selector - show only in pipeline tab */}
      {activeTab === 'pipeline' && workflowRuns.length > 0 && (
        <div className="px-3 py-2 border-b border-border/50">
          <select
            value={activeRunId || ''}
            onChange={(e) => setActiveRunId(e.target.value)}
            className="w-full text-xs bg-background border border-input rounded px-2 py-1.5"
          >
            {workflowRuns.map((run) => (
              <option key={run.id} value={run.id}>
                {run.name} - {run.status} ({run.participants?.length || 0} AIs)
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Search and Filter - show only in history tab */}
      {activeTab === 'history' && (
        <div className="px-3 py-2 border-b border-border/50 space-y-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search workflows..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-7 pr-2 py-1.5 text-xs bg-background border border-input rounded"
            />
          </div>
          <div className="flex gap-1">
            {(['all', 'running', 'completed', 'failed'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`flex-1 px-2 py-1 text-xs rounded transition-colors ${
                  statusFilter === status
                    ? status === 'running' ? 'bg-blue-500/20 text-blue-400'
                    : status === 'completed' ? 'bg-green-500/20 text-green-400'
                    : status === 'failed' ? 'bg-red-500/20 text-red-400'
                    : 'bg-primary text-primary-foreground'
                    : 'bg-muted/50 text-muted-foreground hover:text-foreground'
                }`}
              >
                {status === 'all' ? 'All' : status.charAt(0).toUpperCase() + status.slice(1)}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Content Area - switches based on active tab */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* ============ PIPELINE TAB ============ */}
        {activeTab === 'pipeline' && (
          <div className="space-y-2">
            {/* Progress Overview - only when active workflow exists */}
            {activeRun ? (
              <div className="mb-4 p-3 bg-muted/30 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground">Progress</span>
                  <span className="text-xs font-medium">
                    {activeRun.stages.filter((s) => s.status === 'completed').length}/{activeRun.stages.length}
                  </span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      activeRun.status === 'failed'
                        ? 'bg-red-500'
                        : 'bg-gradient-to-r from-blue-500 to-green-500'
                    }`}
                    style={{
                      width: `${(activeRun.stages.filter((s) => s.status === 'completed').length / activeRun.stages.length) * 100}%`,
                    }}
                  />
                </div>
                {activeRun.loopCount > 0 && (
                  <div className="flex items-center gap-1 mt-2 text-xs text-amber-400">
                    <RotateCcw className="w-3 h-3" />
                    <span>Loop #{activeRun.loopCount} (Error recovery)</span>
                  </div>
                )}
                {activeRun.status === 'failed' && activeRun.errorSummary && (
                  <div className="flex items-center gap-1 mt-2 p-2 bg-red-500/10 border border-red-500/30 rounded text-xs text-red-400">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span className="break-words">{activeRun.errorSummary}</span>
                  </div>
                )}
              </div>
            ) : (
              /* No active workflow - show ready state */
              <div className="mb-4 p-3 bg-gradient-to-r from-purple-500/10 to-blue-500/10 rounded-lg border border-purple-500/20">
                <div className="flex items-center gap-2 text-sm">
                  <Zap className="w-4 h-4 text-purple-400" />
                  <span className="font-medium text-purple-300">Ready to Start</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Click "New Discussion" or select a stage to begin
                </p>
              </div>
            )}

            {/* Stage Cards - show from activeRun or default template */}
            {(activeRun?.stages || STAGE_CONFIG.map(s => ({
              id: s.id,
              name: s.name,
              icon: s.icon,
              status: 'pending' as StageStatus,
            }))).map((stage, idx) => (
                <div key={stage.id} className="relative">
                  {/* Connection Line */}
                  {idx > 0 && (
                    <div className="absolute left-6 -top-2 h-2 w-0.5 bg-border" />
                  )}

                  {/* Stage Card */}
                  <button
                    onClick={() => {
                      toggleStage(stage.id);
                      // Only pass activeRun to callbacks if it exists (explicit null check)
                      if (activeRun != null) {
                        onStageClick?.(stage.id, activeRun);
                        // Notify parent to show workflow conversation in center panel
                        onWorkflowSelect?.(activeRun);
                      } else {
                        // When no active run, call with undefined to allow stage selection in ready state
                        onStageClick?.(stage.id, undefined);
                      }
                    }}
                    className={`w-full p-3 rounded-lg border transition-all ${
                      stage.status === 'active'
                        ? 'border-blue-500 bg-blue-500/10'
                        : stage.status === 'completed'
                        ? 'border-green-500/30 bg-green-500/5'
                        : stage.status === 'failed'
                        ? 'border-red-500 bg-red-500/10'
                        : 'border-border bg-muted/20 hover:bg-muted/30'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {/* Status Icon */}
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${STATUS_COLORS[stage.status]}`}
                      >
                        {stage.icon}
                      </div>

                      {/* Stage Info */}
                      <div className="flex-1 text-left">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{stage.name}</span>
                          {STATUS_ICONS[stage.status]}
                        </div>
                        {stage.startTime && (
                          <div className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {stage.endTime
                              ? formatDuration(stage.endTime - stage.startTime)
                              : 'Running...'}
                          </div>
                        )}
                      </div>

                      {/* Error Badge */}
                      {stage.errorCount && stage.errorCount > 0 && (
                        <div className="flex items-center gap-1 text-xs text-red-400 bg-red-500/20 px-2 py-1 rounded">
                          <AlertTriangle className="w-3 h-3" />
                          {stage.errorCount}
                        </div>
                      )}

                      {/* Expand Arrow */}
                      {stage.items && stage.items.length > 0 && (
                        expandedStages.has(stage.id) ? (
                          <ChevronDown className="w-4 h-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-muted-foreground" />
                        )
                      )}
                    </div>

                    {/* Expanded Items */}
                    {expandedStages.has(stage.id) && stage.items && (
                      <div className="mt-3 pt-3 border-t border-border/50 space-y-2">
                        {stage.items.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-2 text-xs p-2 bg-background/50 rounded"
                          >
                            {STATUS_ICONS[item.status]}
                            <span className="flex-1 truncate">{item.title}</span>
                            {item.assignedTo && (
                              <span className="text-muted-foreground">
                                {AI_DISPLAY_NAMES[item.assignedTo]}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </button>

                  {/* Error Recovery Arrow */}
                  {stage.status === 'failed' && stage.id !== 'discussion' && (
                    <div className="absolute left-1/2 -translate-x-1/2 mt-2 flex flex-col items-center">
                      <ArrowDown className="w-4 h-4 text-red-400" />
                      <div className="flex items-center gap-1 text-xs text-red-400 mt-1">
                        <RotateCcw className="w-3 h-3" />
                        <span>Back to Discussion</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
          </div>
        )}

        {/* ============ HISTORY TAB ============ */}
        {activeTab === 'history' && (
          <div className="space-y-3">
            {filteredWorkflows.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <History className="w-12 h-12 text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">
                  {searchQuery || statusFilter !== 'all'
                    ? 'No workflows match your filters'
                    : 'No workflow history yet'}
                </p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  Start a discussion to create your first workflow
                </p>
              </div>
            ) : (
              filteredWorkflows.map((run) => (
                <button
                  key={run.id}
                  onClick={() => {
                    setActiveRunId(run.id);
                    setActiveTab('pipeline');
                    // Notify parent to show workflow conversation in center panel
                    onWorkflowSelect?.(run);
                  }}
                  className={`w-full p-3 rounded-lg border transition-all text-left hover:bg-muted/30 ${
                    run.status === 'running'
                      ? 'border-blue-500/50 bg-blue-500/5'
                      : run.status === 'completed'
                      ? 'border-green-500/30 bg-green-500/5'
                      : run.status === 'failed'
                      ? 'border-red-500/30 bg-red-500/5'
                      : 'border-border bg-muted/10'
                  }`}
                >
                  {/* Workflow Header */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {run.status === 'running' && <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />}
                        {run.status === 'completed' && <CheckCircle className="w-3.5 h-3.5 text-green-400" />}
                        {run.status === 'failed' && <XCircle className="w-3.5 h-3.5 text-red-400" />}
                        {run.status === 'paused' && <Pause className="w-3.5 h-3.5 text-amber-400" />}
                        <span className="font-medium text-sm truncate">{run.name}</span>
                      </div>
                      {run.topic && (
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                          {run.topic}
                        </p>
                      )}
                    </div>
                    {run.mode && (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                        run.mode === 'discussion' ? 'bg-purple-500/20 text-purple-400' :
                        run.mode === 'consensus' ? 'bg-amber-500/20 text-amber-400' :
                        run.mode === 'parallel' ? 'bg-cyan-500/20 text-cyan-400' :
                        'bg-blue-500/20 text-blue-400'
                      }`}>
                        {run.mode}
                      </span>
                    )}
                  </div>

                  {/* Time Info */}
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(run.startTime).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {run.endTime
                        ? formatDuration(run.endTime - run.startTime)
                        : 'In progress...'}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden mb-2">
                    <div
                      className={`h-full transition-all duration-300 ${
                        run.status === 'failed' ? 'bg-red-500' :
                        run.status === 'completed' ? 'bg-green-500' :
                        'bg-blue-500'
                      }`}
                      style={{
                        width: `${(run.stages.filter((s) => s.status === 'completed').length / run.stages.length) * 100}%`,
                      }}
                    />
                  </div>

                  {/* AI Participants */}
                  {run.participants && run.participants.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3 h-3 text-muted-foreground" />
                      <div className="flex items-center gap-1 flex-wrap">
                        {run.participants.slice(0, 4).map((ai) => (
                          <span
                            key={ai}
                            className="text-[10px] px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: `${AI_HEX_COLORS[ai] || '#666'}20`,
                              color: AI_HEX_COLORS[ai] || '#999',
                            }}
                          >
                            {AI_DISPLAY_NAMES[ai] || ai}
                          </span>
                        ))}
                        {run.participants.length > 4 && (
                          <span className="text-[10px] text-muted-foreground">
                            +{run.participants.length - 4}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Loop Count */}
                  {run.loopCount > 0 && (
                    <div className="flex items-center gap-1 mt-2 text-xs text-amber-400">
                      <RotateCcw className="w-3 h-3" />
                      <span>{run.loopCount} error recovery loop{run.loopCount > 1 ? 's' : ''}</span>
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        )}

        {/* ============ PARTICIPANTS TAB ============ */}
        {activeTab === 'participants' && (
          <div className="space-y-4">
            {/* Summary Stats */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-3 bg-muted/30 rounded-lg">
                <div className="text-2xl font-bold text-primary">
                  {new Set(workflowRuns.flatMap(r => r.participants || [])).size}
                </div>
                <div className="text-xs text-muted-foreground">Unique AIs</div>
              </div>
              <div className="p-3 bg-muted/30 rounded-lg">
                <div className="text-2xl font-bold text-green-400">
                  {workflowRuns.reduce((acc, r) => acc + (r.participants?.length || 0), 0)}
                </div>
                <div className="text-xs text-muted-foreground">Total Participations</div>
              </div>
            </div>

            {/* AI Participation List */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                AI Participation History
              </h3>
              {aiParticipationStats.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Users className="w-12 h-12 text-muted-foreground/30 mb-3" />
                  <p className="text-sm text-muted-foreground">No AI participants yet</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">
                    Start a discussion to involve AIs
                  </p>
                </div>
              ) : (
                aiParticipationStats.map(([ai, stats]) => (
                  <div
                    key={ai}
                    className="p-3 bg-muted/20 rounded-lg border border-border/50 hover:bg-muted/30 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {/* AI Avatar */}
                      <div
                        className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold text-sm"
                        style={{ backgroundColor: AI_HEX_COLORS[ai] || '#666' }}
                      >
                        {(AI_DISPLAY_NAMES[ai] || ai).charAt(0).toUpperCase()}
                      </div>

                      {/* AI Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{AI_DISPLAY_NAMES[ai] || ai}</span>
                          <span className="text-xs px-1.5 py-0.5 bg-primary/20 text-primary rounded">
                            {stats.count} workflow{stats.count > 1 ? 's' : ''}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Last active: {new Date(stats.lastActive).toLocaleDateString()}
                        </div>
                      </div>

                      {/* View Button */}
                      <button
                        onClick={() => {
                          const latestWorkflow = workflowRuns.find(r =>
                            r.participants?.includes(ai)
                          );
                          if (latestWorkflow) {
                            setActiveRunId(latestWorkflow.id);
                            setActiveTab('pipeline');
                          }
                        }}
                        className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                        title="View latest workflow"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Recent Workflows */}
                    {stats.workflows.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-border/30">
                        <div className="text-[10px] text-muted-foreground mb-1">Recent workflows:</div>
                        <div className="flex flex-wrap gap-1">
                          {stats.workflows.slice(0, 3).map(wfId => {
                            const wf = workflowRuns.find(r => r.id === wfId);
                            return (
                              <button
                                key={wfId}
                                onClick={() => {
                                  setActiveRunId(wfId);
                                  setActiveTab('pipeline');
                                }}
                                className={`text-[10px] px-1.5 py-0.5 rounded hover:opacity-80 ${
                                  wf?.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                                  wf?.status === 'failed' ? 'bg-red-500/20 text-red-400' :
                                  wf?.status === 'running' ? 'bg-blue-500/20 text-blue-400' :
                                  'bg-muted text-muted-foreground'
                                }`}
                              >
                                {wfId.slice(0, 8)}
                              </button>
                            );
                          })}
                          {stats.workflows.length > 3 && (
                            <span className="text-[10px] text-muted-foreground">
                              +{stats.workflows.length - 3} more
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Event Log Toggle */}
      <div className="border-t border-border">
        <button
          onClick={() => setShowEventLog(!showEventLog)}
          className="w-full p-3 text-xs text-muted-foreground hover:text-foreground flex items-center justify-center gap-2"
        >
          {showEventLog ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          Event Log ({events.length})
        </button>

        {showEventLog && (
          <div className="max-h-48 overflow-y-auto border-t border-border/50 bg-background/50">
            {events.slice(-20).reverse().map((event) => (
              <div
                key={event.id}
                className="px-4 py-2 border-b border-border/30 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono ${
                      event.type.includes('FAILED') || event.type.includes('ERROR')
                        ? 'text-red-400'
                        : event.type.includes('COMPLETED') || event.type.includes('PASSED')
                        ? 'text-green-400'
                        : 'text-blue-400'
                    }`}
                  >
                    {event.type}
                  </span>
                  <span className="text-muted-foreground">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default WorkflowPipelinePanel;
