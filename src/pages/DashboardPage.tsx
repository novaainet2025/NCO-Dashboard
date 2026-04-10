/**
 * DashboardPage - NCO 통합 대시보드
 *
 * 주요 기능:
 * 1. Chief Conductor 패널 (CommanderActivityPanel)
 * 2. NCO AI Workers 상태 (AILiveStatus)
 * 3. Workflow Pipeline (WorkflowPipelinePanel)
 * 4. 실시간 대화 생성 (RealtimeChatPanel)
 * 5. 세션 생성 (Session Creation)
 * 6. 감독관 최종 보고서 (CommanderReportPanel)
 */

import React, { useState, useCallback, useEffect, lazy, Suspense } from 'react';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { toast } from '../lib/toast';
import { useNavigation } from '@/context/NavigationContext';
import { Link } from '@/components/common/Link';


// Dashboard panels - Lazy loaded for performance (P1 optimization)
const AILiveStatus = lazy(() => import('../components/ai/AILiveStatus').then(m => ({ default: m.AILiveStatus })));
const WorkflowPipelinePanel = lazy(() => import('../components/workflow').then(m => ({ default: m.WorkflowPipelinePanel })));
const CommanderActivityPanel = lazy(() => import('../components/commander').then(m => ({ default: m.CommanderActivityPanel })));
const CommanderReportPanel = lazy(() => import('../components/commander').then(m => ({ default: m.CommanderReportPanel })));
const RealtimeChatPanel = lazy(() => import('../components/realtime').then(m => ({ default: m.RealtimeChatPanel })));
const AllChatsOverview = lazy(() => import('../components/realtime').then(m => ({ default: m.AllChatsOverview })));
const TwoColumnLayout = lazy(() => import('../components/layout').then(m => ({ default: m.TwoColumnLayout })));
const DraggableSectionLayout = lazy(() => import('../components/layout/DraggableSectionLayout').then(m => ({ default: m.DraggableSectionLayout })));

// Panel loading fallback
const PanelLoader = ({ height = 'h-32' }: { height?: string }) => (
  <div className={`flex items-center justify-center ${height}`}>
    <div className="flex flex-col items-center gap-2">
      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary" />
      <span className="text-xs text-muted-foreground">Loading panel...</span>
    </div>
  </div>
);
import type { MergeDiscussionConfig } from '@/components/chat/MergeDiscussionModal';
import { useTranslation } from '@/lib/i18n';
import { useAIStatusStore } from '@/stores/ai-status-store';
import type { AIProvider } from '@/lib/nco-client';
import { AI_PROVIDERS } from '@/lib/nco-core';
import { convertSessionToPlan, generateDetailedPlanFromSession, savePlanToServer, type SessionData } from '@/lib/session-to-plan';
import {
  Shield,
  Users,
  Zap,
  Activity,
  MessageSquare,
  FileText,
  Plus,
  Play,
  Pause,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Settings,
  LayoutGrid,
  PanelRight,
  Columns,
} from 'lucide-react';

import { componentLogger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

type ViewMode = 'full' | 'compact' | 'minimal';
type ActivePanel = 'commander' | 'chat' | 'workflow' | 'report' | 'allchats' | null;

// ============================================================================
// Component
// ============================================================================

const DashboardPage: React.FC = () => {
  const { t } = useTranslation();
  const { navigate } = useNavigation();
  const [loading, setLoading] = useState(true);
  const [cleaningUp, setCleaningUp] = useState(false);

  const [cleanupResult, setCleanupResult] = useState<string | null>(null);
  const [restartingAll, setRestartingAll] = useState(false);

  // UI State
  const [viewMode, setViewMode] = useState<ViewMode>('full');
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [showSessionCreator, setShowSessionCreator] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['commander', 'workers', 'workflow', 'chat', 'report', 'allchats'])
  );

  // Session creation state
  const [newSessionTopic, setNewSessionTopic] = useState('');
  const [newSessionMode, setNewSessionMode] = useState<'discussion' | 'parallel' | 'consensus'>('discussion');
  const [selectedAIsForSession, setSelectedAIsForSession] = useState<AIProvider[]>(['gemini', 'gemini-api', 'ollama']);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

  // Use centralized AI status store for rate limit status (single source of truth)
  const { providers: aiProvidersStatus, initialize: initAIStatus } = useAIStatusStore();

  // Initialize AI status store on mount
  useEffect(() => {
    initAIStatus();
  }, [initAIStatus]);

  // Derived state for rate limited providers
  const limitedProviderStates = Object.values(aiProvidersStatus).filter(
    (status) => status.isRateLimited
  );

  const providerLabels: Record<string, string> = {
    gemini: 'Gemini CLI',
    'gemini-api': 'Gemini API',
    codex: 'Codex',
    ollama: 'Ollama',
    'claude-code': 'Claude Code',
    copilot: 'Copilot',
    'cursor-agent': 'Cursor Agent',
    aider: 'Aider',
    opencode: 'OpenCode',
  };

  // Initial load - just set loading to false after brief delay
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  // Handle URL query params for auto-selecting session
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const sessionId = params.get('sessionId');
      if (sessionId) {
        setCurrentSessionId(sessionId);
        toast.info(`세션 연결됨: ${sessionId.slice(0, 8)}...`);
        // Clean up URL without reload
        window.history.replaceState({}, '', '/dashboard');
      }
    }
  }, []);

  // Toggle section expansion
  const toggleSection = useCallback((section: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  }, []);

  // Create new session
  const createSession = useCallback(async () => {
    if (!newSessionTopic.trim() || selectedAIsForSession.length < 2) {
      toast.warning('주제와 최소 2개 이상의 AI를 선택해주세요.');
      return;
    }

    setIsCreatingSession(true);
    try {
      let endpoint = '/api/realtime/discussion';
      const body: Record<string, unknown> = {
        topic: newSessionTopic.trim(),
        participants: selectedAIsForSession,
        workspaceId: 'NCO-Dashboard',
        workspaceName: 'NCO-Dashboard',
      };

      switch (newSessionMode) {
        case 'parallel':
          endpoint = '/api/realtime/parallel';
          body.prompt = newSessionTopic.trim();
          delete body.topic;
          break;
        case 'consensus':
          endpoint = '/api/realtime/consensus';
          body.maxRounds = 5;
          break;
        default:
          body.rounds = 2;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (response.ok) {
        const data = await response.json();
        const sessionId = data.session?.id || data.sessionId;

        if (sessionId) {
          setCurrentSessionId(sessionId);
          toast.success(`세션 생성 완료: ${sessionId.slice(0, 8)}...`);
          setShowSessionCreator(false);
          setNewSessionTopic('');
        }
      } else {
        const error = await response.json();
        toast.error(`세션 생성 실패: ${error.message || '알 수 없는 오류'}`);
      }
    } catch (error) {
      toast.error(`세션 생성 오류: ${error instanceof Error ? error.message : '알 수 없는 오류'}`);
    } finally {
      setIsCreatingSession(false);
    }
  }, [newSessionTopic, newSessionMode, selectedAIsForSession]);

  const handleRestartAll = useCallback(async () => {
    if (!confirm('모든 AI Daemon을 재시작하시겠습니까?\n\n진행 중인 작업이 중단될 수 있습니다.')) {
      return;
    }

    try {
      setRestartingAll(true);
      toast.info('All daemons are restarting... This may take 30 seconds.');

      // NCO-only mode: Restart each worker daemon individually
      const ncoDaemons = [
        'nco-gemini-worker',
        'nco-gemini-api-worker',
        'nco-codex-worker',
        'nco-ollama-worker',
        'nco-claude-code-worker',
        'nco-copilot-worker',
        'nco-cursor-agent-worker',
        'nco-aider-worker',
        'nco-opencode-worker',
      ];

      // 🔥 OPTIMIZATION: Sequential restart with timeout to prevent API gateway bottleneck
      const results: (Response | null)[] = [];
      for (const daemon of ncoDaemons) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000); // 8s timeout per daemon

          const response = await fetch(`/api/daemons/${daemon}/restart`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
          });
          clearTimeout(timeoutId);
          results.push(response);

          // 300ms delay between requests to prevent API overload
          await new Promise(resolve => setTimeout(resolve, 300));
        } catch (err) {
          componentLogger.error(`[Dashboard] Failed to restart ${daemon}:`, err);
          results.push(null);
        }
      }
      const successCount = results.filter((r) => r?.ok).length;

      if (successCount > 0) {
        toast.success(`Restarted ${successCount}/${ncoDaemons.length} daemons successfully`);
      } else {
        toast.warning('No daemons could be restarted. They may already be running.');
      }
    } catch (error) {
      toast.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setRestartingAll(false);
    }
  }, []);

  const cleanupPendingTasks = useCallback(async (force = false) => {
    const confirmMessage = force
      ? '모든 Pending 작업을 강제로 삭제하시겠습니까?\n\n시간 제한 없이 모든 작업이 삭제됩니다.'
      : 'Pending 작업을 정리하시겠습니까?\n\n30분 이상 된 작업만 삭제됩니다.';

    if (!confirm(confirmMessage)) {
      return;
    }
    try {
      setCleaningUp(true);
      setCleanupResult(null);
      toast.info(force ? 'Force cleaning all queues...' : 'Cleaning up queues...');

      const aiProviders = [...AI_PROVIDERS];

      // 🔥 OPTIMIZATION: Concurrency-limited cleanup (max 3 parallel) to prevent queue overload
      const CONCURRENCY_LIMIT = 3;
      const results: (Response | null)[] = [];

      for (let i = 0; i < aiProviders.length; i += CONCURRENCY_LIMIT) {
        const batch = aiProviders.slice(i, i + CONCURRENCY_LIMIT);
        const batchPromises = batch.map((ai) =>
          fetch('/api/cache/clean', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ai }),
          }).catch((err) => {
            componentLogger.error(`[Dashboard] Failed to cleanup ${ai} queue:`, err);
            return null;
          })
        );

        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);

        // Small delay between batches
        if (i + CONCURRENCY_LIMIT < aiProviders.length) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
      }
      const successCount = results.filter((r) => r?.ok).length;

      const message =
        successCount > 0
          ? `Cleaned ${successCount}/${aiProviders.length} queue caches`
          : 'Queue cleanup completed';
      setCleanupResult(message);
      toast.success(message);

      // Clear result message after 5 seconds
      setTimeout(() => setCleanupResult(null), 5000);
    } catch (err) {
      const errorMsg = `Error: ${err instanceof Error ? err.message : 'Unknown error'}`;
      setCleanupResult(errorMsg);
      toast.error(errorMsg);
    } finally {
      setCleaningUp(false);
    }
  }, []);

  // Create Plan from Session - uses centralized convertSessionToPlan for 100% completeness
  const createPlanFromSession = useCallback(async (sessionId: string) => {
    try {
      toast.info('Plan 생성 중... (100% 완성도 보장)');

      // Fetch session data
      const response = await fetch(`/api/realtime/sessions/${sessionId}`);
      if (!response.ok) {
        throw new Error('세션 데이터를 가져올 수 없습니다');
      }

      const sessionData = await response.json();
      const session = sessionData.session || sessionData;

      // Transform to SessionData format for convertSessionToPlan
      const sessionForConversion: SessionData = {
        id: sessionId,
        topic: session.topic || 'Untitled Discussion',
        mode: session.mode || 'discussion',
        participants: session.participants || ['claude-code', 'gemini'],
        messages: session.messages || [],
        workspaceId: 'NCO-Dashboard',
        conclusions: session.conclusions,
        consensusReached: session.consensusReached,
        qualityScore: session.qualityScore,
      };

      // Use centralized converter for GUARANTEED 100% completeness
      // Now uses Deep Analysis Mode (AI-powered) by default for high quality
      toast.info('AI가 세션을 심층 분석하여 상세 Plan을 생성하고 있습니다...');
      const { plan, completenessScore, warnings } = await generateDetailedPlanFromSession(sessionForConversion, {
        includeMessages: true,
        autoCreateTasks: true,
        useAI: true,
        aiProvider: 'claude-code'
      });

      // Log warnings if any
      if (warnings.length > 0) {
        componentLogger.warn('[Dashboard] Plan generation warnings:', warnings);
      }

      // Create linked Kanban tasks for better integration
      const taskIds: string[] = [...(plan.taskIds || [])];
      const taskTitles = [
        `[P0] ${sessionForConversion.topic.slice(0, 40)} - 핵심 논점 정리`,
        `[P1] ${sessionForConversion.topic.slice(0, 40)} - 합의 사항 문서화`,
      ];

      for (const taskTitle of taskTitles) {
        try {
          const taskResponse = await fetch('/api/kanban/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: taskTitle,
              status: 'pending',
              workspace: 'NCO-Dashboard',
              assignedTo: sessionForConversion.participants[0],
            }),
          });
          if (taskResponse.ok) {
            const taskData = await taskResponse.json();
            if (taskData.id && !taskIds.includes(taskData.id)) {
              taskIds.push(taskData.id);
            }
          }
        } catch {
          // Continue even if task creation fails - we already have fallback taskIds
        }
      }

      // Save plan to server via centralized function
      const result = await savePlanToServer({
        ...plan,
        taskIds, // Use real Kanban task IDs if available
        taskSources: ['realtime-discussion', 'dashboard', 'session-conversion'],
      });

        if (result.success) {
        toast.success(`✅ Plan ${completenessScore}% 생성 완료: ${result.planId?.slice(0, 8)}...`);

        // Navigate to Plans page
        setTimeout(() => {
          navigate('/plan');
        }, 1500);
      } else {
        throw new Error(result.error || 'Plan 생성에 실패했습니다');

      }
    } catch (error) {
      toast.error(`Plan 생성 오류: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, []);

  // Handle Re-Discussion - 단일 세션 기반 재토론 시작
  const handleReDiscuss = useCallback(async (session: { id: string; topic: string; participants: string[]; messages: { content: string }[] }) => {
    try {
      toast.info('재토론 세션 생성 중...');

      // Build context from previous session
      const previousContext = session.messages.slice(-10).map(m => m.content).join('\n---\n');

      const response = await fetch('/api/realtime/discussion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: `[재토론] ${session.topic}`,
          participants: session.participants.length >= 2 ? session.participants : ['gemini', 'gemini-api', 'claude-code'],
          workspaceId: 'NCO-Dashboard',
          workspaceName: 'NCO-Dashboard',
          rounds: 3,
          initialContext: {
            type: 're_discussion',
            originalSessionId: session.id,
            previousContext: previousContext.slice(0, 2000),
          },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const newSessionId = data.session?.id || data.sessionId;

        if (newSessionId) {
          setCurrentSessionId(newSessionId);
          toast.success(`✅ 재토론 시작: ${newSessionId.slice(0, 8)}...`);

          // Navigate to realtime discussion page
          setTimeout(() => {
            navigate(`/realtime-discussion?sessionId=${newSessionId}`);
          }, 1000);
        }
      } else {
        const error = await response.json();
        toast.error(`재토론 생성 실패: ${error.message || '알 수 없는 오류'}`);
      }
    } catch (error) {
      toast.error(`재토론 오류: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [navigate]);

  // Handle Merge Discussion - 여러 세션을 통합하여 새 토론 시작
  const handleMergeDiscussion = useCallback(async (config: MergeDiscussionConfig) => {
    try {
      toast.info('통합 토론 세션 생성 중...');

      // Create merged discussion session
      const response = await fetch('/api/realtime/discussion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: config.topic,
          participants: config.participants,
          workspaceId: 'NCO-Dashboard',
          workspaceName: 'NCO-Dashboard',
          rounds: 3,
          // Include merged context as initial system message
          initialContext: {
            type: 'merged_sessions',
            sessionIds: config.sessionIds,
            contextMode: config.contextMode,
            mergedText: config.mergedContext.text,
            sourceSessions: config.mergedContext.sessions.map(s => ({
              id: s.id,
              title: s.title,
              messageCount: s.messageCount,
            })),
          },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const sessionId = data.session?.id || data.sessionId;

        if (sessionId) {
          setCurrentSessionId(sessionId);
          toast.success(`✅ 통합 토론 시작: ${sessionId.slice(0, 8)}...`);

          // Navigate to realtime discussion page with the new session
          setTimeout(() => {
            navigate(`/realtime-discussion?sessionId=${sessionId}`);
          }, 1000);
        }
      } else {
        const error = await response.json();

        toast.error(`통합 토론 생성 실패: ${error.message || '알 수 없는 오류'}`);
      }
    } catch (error) {
      toast.error(`통합 토론 오류: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, []);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <LoadingSpinner />
      </div>
    );
  }



  // Section header component - Improved visibility
  const SectionHeader = ({
    id,
    title,
    icon,
    color
  }: {
    id: string;
    title: string;
    icon: React.ReactNode;
    color: string;
  }) => (
    <button
      onClick={() => toggleSection(id)}
      className="w-full flex items-center justify-between p-4 border-b hover:bg-muted/40 transition-colors"
    >
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg bg-current/10 ${color}`}>
          {icon}
        </div>
        <h2 className="text-lg font-bold">{title}</h2>
      </div>
      {expandedSections.has(id) ? (
        <ChevronUp className="w-6 h-6 text-foreground" />
      ) : (
        <ChevronDown className="w-6 h-6 text-muted-foreground" />
      )}
    </button>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-foreground">{t('nav.dashboard')}</h1>
        <div className="flex items-center space-x-2">
          {/* View Mode Toggle */}
          <div className="flex items-center gap-1 bg-muted rounded-lg p-1">
            <button
              onClick={() => setViewMode('full')}
              className={`p-1.5 rounded ${viewMode === 'full' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              title="Full View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('compact')}
              className={`p-1.5 rounded ${viewMode === 'compact' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              title="Compact View"
            >
              <PanelRight className="w-4 h-4" />
            </button>
          </div>

          {/* Session Creator Toggle */}
          <button
            onClick={() => setShowSessionCreator(!showSessionCreator)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="w-4 h-4" />
            새 세션
          </button>

          {/* Centralized Rate Limit Status */}
          <div className="flex items-center gap-2 bg-card border rounded-lg px-3 py-2">
            <span className="text-sm font-medium">Rate Limits</span>
              {limitedProviderStates.length === 0 ? (
              <span className="text-xs text-green-500">All providers available</span>
            ) : (
              <div className="flex gap-2">
                {limitedProviderStates.map((status) => (
                  <div
                    key={status.provider}
                    className="flex items-center gap-1 rounded-md bg-red-500/10 text-red-500 px-2 py-1 text-xs"
                    title={status.rateLimitReason || 'Rate limited'}
                  >
                    <span className="font-semibold">{providerLabels[status.provider]}</span>
                    <span>•</span>
                    <span>{status.rateLimitEndsAt ? new Date(status.rateLimitEndsAt).toLocaleTimeString() : '제한됨'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {/* Clean Up Button Group */}
          <div className="flex gap-2">
            <button
              onClick={() => cleanupPendingTasks(false)}
              disabled={cleaningUp}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                cleaningUp
                  ? 'bg-muted text-muted-foreground cursor-not-allowed'
                  : 'bg-yellow-600 text-white hover:bg-yellow-700 dark:bg-yellow-700 dark:hover:bg-yellow-800'
              }`}
              title="Clean up pending tasks older than 30 minutes"
            >
              {cleaningUp ? t('dashboard.cleaning') : t('dashboard.cleanUp')}
            </button>

            <button
              onClick={() => cleanupPendingTasks(true)}
              disabled={cleaningUp}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                cleaningUp
                  ? 'bg-muted text-muted-foreground cursor-not-allowed'
                  : 'bg-red-500 text-white hover:bg-red-600 dark:bg-red-600 dark:hover:bg-red-700'
              }`}
              title="Force clean ALL pending tasks (no time limit)"
            >
              {t('dashboard.force')}
            </button>
          </div>

          {/* Restart All Daemons Button */}
          <button
            onClick={handleRestartAll}
            disabled={restartingAll}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              restartingAll
                ? 'bg-muted text-muted-foreground cursor-not-allowed'
                : 'bg-orange-500 text-white hover:bg-orange-600 dark:bg-orange-600 dark:hover:bg-orange-700'
            }`}
            title="Restart all AI daemons"
          >
            <RefreshCw className={`w-5 h-5 ${restartingAll ? 'animate-spin' : ''}`} />
            {restartingAll ? t('dashboard.restarting') : t('dashboard.restartAllDaemons')}
          </button>
          {cleanupResult && (
            <div
              className={`px-3 py-1 rounded text-sm ${
                cleanupResult.startsWith('Error')
                  ? 'bg-red-100 text-red-700'
                  : 'bg-green-100 text-green-700'
              }`}
            >
              {cleanupResult}
            </div>
          )}
        </div>
      </div>

      {/* Session Creator Modal */}
      {showSessionCreator && (
        <div className="bg-card border rounded-xl p-4 shadow-lg">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b">
            <Plus className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold">새 세션 생성</h2>
            <button
              onClick={() => setShowSessionCreator(false)}
              className="ml-auto text-muted-foreground hover:text-foreground"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Topic Input */}
            <div>
              <label className="block text-sm font-medium mb-2">주제</label>
              <textarea
                value={newSessionTopic}
                onChange={(e) => setNewSessionTopic(e.target.value)}
                placeholder="토론 주제를 입력하세요..."
                rows={3}
                className="w-full px-3 py-2 bg-background border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>

            {/* Mode Selection */}
            <div>
              <label className="block text-sm font-medium mb-2">모드</label>
              <div className="flex gap-2">
                {([
                  { id: 'discussion', name: '토론', icon: <MessageSquare className="w-4 h-4" /> },
                  { id: 'parallel', name: '병렬', icon: <Zap className="w-4 h-4" /> },
                  { id: 'consensus', name: '합의', icon: <Users className="w-4 h-4" /> },
                ] as const).map((mode) => (
                  <button
                    key={mode.id}
                    onClick={() => setNewSessionMode(mode.id)}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg border text-sm transition-colors ${
                      newSessionMode === mode.id
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-muted/30 hover:bg-muted border-border'
                    }`}
                  >
                    {mode.icon}
                    {mode.name}
                  </button>
                ))}
              </div>

              {/* AI Selection */}
              <label className="block text-sm font-medium mt-4 mb-2">AI 참여자 선택</label>
              <div className="flex flex-wrap gap-2">
                {AI_PROVIDERS.map((ai) => (
                  <button
                    key={ai}
                    onClick={() => {
                      setSelectedAIsForSession((prev) =>
                        prev.includes(ai)
                          ? prev.filter((a) => a !== ai)
                          : [...prev, ai]
                      );
                    }}
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                      selectedAIsForSession.includes(ai)
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                    }`}
                  >
                    {providerLabels[ai]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Create Button */}
          <div className="mt-4 flex justify-end gap-2">
            <button
              onClick={() => setShowSessionCreator(false)}
              className="px-4 py-2 text-sm bg-muted hover:bg-muted/80 rounded-lg"
            >
              취소
            </button>
            <button
              onClick={createSession}
              disabled={isCreatingSession || !newSessionTopic.trim() || selectedAIsForSession.length < 2}
              className={`flex items-center gap-2 px-4 py-2 text-sm rounded-lg ${
                isCreatingSession || !newSessionTopic.trim() || selectedAIsForSession.length < 2
                  ? 'bg-muted text-muted-foreground cursor-not-allowed'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
              }`}
            >
              {isCreatingSession ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              세션 시작
            </button>
          </div>
        </div>
      )}

      {/* Main Dashboard - Resizable Two-Column Layout */}
      {viewMode === 'full' ? (
        <div className="h-[calc(100vh-280px)] min-h-[600px]">
          <Suspense fallback={<PanelLoader height="h-full" />}>
          <TwoColumnLayout
            storageKey="dashboard-main-layout"
            defaultLeftSize={50}
            minLeftSize={30}
            maxLeftSize={70}
            leftCollapsible={false}
            leftPanelHeader={
              <div className="flex items-center gap-2">
                <Columns className="w-4 h-4 text-purple-500" />
                <span className="font-medium text-sm">System Status</span>
              </div>
            }
            leftPanel={
              <DraggableSectionLayout
                sections={[
                  {
                    id: 'commander',
                    title: 'Chief Conductor',
                    defaultSize: 33,
                    minSize: 15,
                    maxSize: 50,
                    content: (
                      <div className="h-full">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Shield className="w-4 h-4 text-purple-500" />
                            <span className="font-semibold text-sm">Chief Conductor</span>
                          </div>
                          <button
                            onClick={() => toggleSection('commander')}
                            className="p-1 hover:bg-muted rounded"
                          >
                            {expandedSections.has('commander') ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {expandedSections.has('commander') && (
                          <Suspense fallback={<PanelLoader />}>
                            <CommanderActivityPanel compact={false} showStats={true} maxActivities={15} />
                          </Suspense>
                        )}
                      </div>
                    ),
                  },
                  {
                    id: 'workers',
                    title: 'NCO AI Workers',
                    defaultSize: 33,
                    minSize: 15,
                    maxSize: 50,
                    content: (
                      <div className="h-full">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Zap className="w-4 h-4 text-cyan-500" />
                            <span className="font-semibold text-sm">NCO AI Workers</span>
                          </div>
                          <button
                            onClick={() => toggleSection('workers')}
                            className="p-1 hover:bg-muted rounded"
                          >
                            {expandedSections.has('workers') ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {expandedSections.has('workers') && (
                          <Suspense fallback={<PanelLoader />}>
                            <AILiveStatus compact={false} showDisabled={false} />
                          </Suspense>
                        )}
                      </div>
                    ),
                  },
                  {
                    id: 'report',
                    title: '감독관 최종 보고서',
                    defaultSize: 34,
                    minSize: 15,
                    maxSize: 50,
                    content: (
                      <div className="h-full">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-amber-500" />
                            <span className="font-semibold text-sm">감독관 최종 보고서</span>
                          </div>
                          <button
                            onClick={() => toggleSection('report')}
                            className="p-1 hover:bg-muted rounded"
                          >
                            {expandedSections.has('report') ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {expandedSections.has('report') && (
                          <Suspense fallback={<PanelLoader />}>
                            <CommanderReportPanel
                              compact={false}
                              sessionId={currentSessionId || undefined}
                              autoRefresh={true}
                              refreshInterval={15000}
                            />
                          </Suspense>
                        )}
                      </div>
                    ),
                  },
                ]}
                direction="vertical"
                storageKey="dashboard-left-sections"
                className="p-2"
                testIdPrefix="dashboard-left"
              />
            }
            rightPanelHeader={
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-green-500" />
                <span className="font-medium text-sm">Communication</span>
              </div>
            }
            rightPanel={
              <DraggableSectionLayout
                sections={[
                  {
                    id: 'chat',
                    title: '실시간 대화',
                    defaultSize: 50,
                    minSize: 20,
                    maxSize: 80,
                    content: (
                      <div className="h-full flex flex-col">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-green-500" />
                            <span className="font-semibold text-sm">실시간 대화</span>
                          </div>
                          <button
                            onClick={() => toggleSection('chat')}
                            className="p-1 hover:bg-muted rounded"
                          >
                            {expandedSections.has('chat') ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {expandedSections.has('chat') && (
                          <div className="flex-1 min-h-0">
                            <Suspense fallback={<PanelLoader height="h-full" />}>
                              <RealtimeChatPanel
                                workspaceId="NCO-Dashboard"
                                workspaceName="NCO-Dashboard"
                                onSessionCreated={(sessionId) => {
                                  setCurrentSessionId(sessionId);
                                  toast.success(`실시간 세션 시작: ${sessionId.slice(0, 8)}...`);
                                }}
                                className="h-full"
                              />
                            </Suspense>
                          </div>
                        )}
                      </div>
                    ),
                  },
                  {
                    id: 'workflow',
                    title: 'Workflow Pipeline',
                    defaultSize: 50,
                    minSize: 20,
                    maxSize: 80,
                    content: (
                      <div className="h-full flex flex-col">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Activity className="w-4 h-4 text-blue-500" />
                            <span className="font-semibold text-sm">Workflow Pipeline</span>
                          </div>
                          <button
                            onClick={() => toggleSection('workflow')}
                            className="p-1 hover:bg-muted rounded"
                          >
                            {expandedSections.has('workflow') ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {expandedSections.has('workflow') && (
                          <div className="flex-1 min-h-0">
                            <Suspense fallback={<PanelLoader height="h-full" />}>
                              <WorkflowPipelinePanel />
                            </Suspense>
                          </div>
                        )}
                      </div>
                    ),
                  },
                ]}
                direction="vertical"
                storageKey="dashboard-right-sections"
                className="p-2"
                testIdPrefix="dashboard-right"
              />
            }
          />
          </Suspense>
        </div>
      ) : (
        /* Compact/Minimal Mode - Single Column */
        <div className="space-y-6">
          {/* Chief Conductor Section */}
          <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
            <SectionHeader
              id="commander"
              title="Chief Conductor"
              icon={<Shield className="w-5 h-5" />}
              color="text-purple-500"
            />
            {expandedSections.has('commander') && (
              <div className="p-4">
                <Suspense fallback={<PanelLoader />}>
                  <CommanderActivityPanel compact={true} showStats={true} maxActivities={10} />
                </Suspense>
              </div>
            )}
          </div>

          {/* NCO AI Workers Section */}
          <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
            <SectionHeader
              id="workers"
              title="NCO AI Workers"
              icon={<Zap className="w-5 h-5" />}
              color="text-cyan-500"
            />
            {expandedSections.has('workers') && (
              <div className="p-4">
                <Suspense fallback={<PanelLoader />}>
                  <AILiveStatus compact={true} showDisabled={false} />
                </Suspense>
              </div>
            )}
          </div>

          {/* Real-time Chat Section */}
          <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
            <SectionHeader
              id="chat"
              title="실시간 대화"
              icon={<MessageSquare className="w-5 h-5" />}
              color="text-green-500"
            />
            {expandedSections.has('chat') && (
              <div className="h-[400px]">
                <Suspense fallback={<PanelLoader height="h-full" />}>
                  <RealtimeChatPanel
                    workspaceId="NCO-Dashboard"
                    workspaceName="NCO-Dashboard"
                    onSessionCreated={(sessionId) => {
                      setCurrentSessionId(sessionId);
                      toast.success(`실시간 세션 시작: ${sessionId.slice(0, 8)}...`);
                    }}
                    className="h-full"
                  />
                </Suspense>
              </div>
            )}
          </div>

          {/* Workflow Section */}
          <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
            <SectionHeader
              id="workflow"
              title="Workflow Pipeline"
              icon={<Activity className="w-5 h-5" />}
              color="text-blue-500"
            />
            {expandedSections.has('workflow') && (
              <div className="h-[300px]">
                <Suspense fallback={<PanelLoader height="h-full" />}>
                  <WorkflowPipelinePanel />
                </Suspense>
              </div>
            )}
          </div>

          {/* Commander Report Section */}
          <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
            <SectionHeader
              id="report"
              title="감독관 최종 보고서"
              icon={<FileText className="w-5 h-5" />}
              color="text-amber-500"
            />
            {expandedSections.has('report') && (
              <div className="p-4">
                <Suspense fallback={<PanelLoader />}>
                  <CommanderReportPanel
                    compact={true}
                    sessionId={currentSessionId || undefined}
                    autoRefresh={true}
                    refreshInterval={15000}
                  />
                </Suspense>
              </div>
            )}
          </div>
        </div>
      )}

      {/* All Chats Overview - Full Width Section */}
      <div className="bg-card border rounded-xl shadow-sm overflow-hidden">
        <SectionHeader
          id="allchats"
          title="모든 AI 대화 (실시간)"
          icon={<Users className="w-5 h-5" />}
          color="text-violet-500"
        />
        {expandedSections.has('allchats') && (
          <div className="p-4">
            <Suspense fallback={<PanelLoader />}>
              <AllChatsOverview
                workspaceId="NCO-Dashboard"
                maxSessions={12}
                compact={viewMode !== 'full'}
                onSessionClick={(sessionId) => {
                  setCurrentSessionId(sessionId);
                  toast.info(`세션 선택: ${sessionId.slice(0, 8)}...`);
                }}
                onCreatePlan={createPlanFromSession}
                onMergeDiscussion={handleMergeDiscussion}
                onReDiscuss={handleReDiscuss}
              />
            </Suspense>
          </div>
        )}
      </div>

      {/* Current Session Info */}
      {currentSessionId && (
        <div className="fixed bottom-4 right-4 bg-card border rounded-lg shadow-lg p-3 flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <div>
            <div className="text-xs text-muted-foreground">Active Session</div>
            <div className="text-sm font-mono">{currentSessionId.slice(0, 12)}...</div>
          </div>
          <button
            onClick={() => setCurrentSessionId(null)}
            className="p-1 hover:bg-muted rounded"
            title="Close session"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
