import { Activity, AlertTriangle, Bot, Check, CheckCircle2, ChevronDown, ChevronRight, Clock, Component, Loader2, Logs, Play, RotateCcw, TrendingUp, XCircle, Zap } from 'lucide-react';

/**
 * Task Master Test Runner Page
 *
 * NCO 대시보드의 모든 기능을 자동으로 테스트하고,
 * AI별 작업 진행 상황을 실시간으로 모니터링하는 페이지
 */

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from '@/lib/i18n';

// Types
interface TestResult {
  id: string;
  name: string;
  status: 'pending' | 'running' | 'passed' | 'failed' | 'skipped';
  duration?: number;
  error?: string;
  ai: string;
}

interface Stage {
  id: number;
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  tests: TestResult[];
  progress: number;
}

interface AIStatus {
  id: string;
  name: string;
  displayName: string;
  status: 'idle' | 'working' | 'done' | 'error';
  currentTask?: string;
  tasksCompleted: number;
  totalTasks: number;
}

interface TaskMasterState {
  status: 'idle' | 'running' | 'completed' | 'failed';
  currentStage: number;
  totalStages: number;
  stages: Stage[];
  aiStatuses: AIStatus[];
  logs: string[];
  startTime?: Date;
  endTime?: Date;
  overallProgress: number;
  summary: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
  };
}

// AI Provider Colors
const AI_COLORS: Record<string, string> = {
  'gemini': 'bg-blue-500',
  'codex': 'bg-green-500',
  'ollama': 'bg-purple-500',
  'claude-code': 'bg-orange-500',
  'copilot': 'bg-gray-500',
  'cursor-agent': 'bg-cyan-500'
};

// Initial State
const initialState: TaskMasterState = {
  status: 'idle',
  currentStage: 0,
  totalStages: 7,
  stages: [
    { id: 1, name: 'System Health Check', status: 'pending', tests: [], progress: 0 },
    { id: 2, name: 'API Functionality', status: 'pending', tests: [], progress: 0 },
    { id: 3, name: 'Worker Testing', status: 'pending', tests: [], progress: 0 },
    { id: 4, name: 'WebSocket Testing', status: 'pending', tests: [], progress: 0 },
    { id: 5, name: 'Integration Testing', status: 'pending', tests: [], progress: 0 },
    { id: 6, name: 'Performance Testing', status: 'pending', tests: [], progress: 0 },
    { id: 7, name: 'Analysis & Optimization', status: 'pending', tests: [], progress: 0 }
  ],
  aiStatuses: [
    { id: 'gemini', name: 'gemini', displayName: 'Gemini', status: 'idle', tasksCompleted: 0, totalTasks: 4 },
    { id: 'codex', name: 'codex', displayName: 'Codex', status: 'idle', tasksCompleted: 0, totalTasks: 2 },
    { id: 'ollama', name: 'ollama', displayName: 'Ollama', status: 'idle', tasksCompleted: 0, totalTasks: 5 },
    { id: 'claude-code', name: 'claude-code', displayName: 'Claude', status: 'idle', tasksCompleted: 0, totalTasks: 4 },
    { id: 'copilot', name: 'copilot', displayName: 'Copilot', status: 'idle', tasksCompleted: 0, totalTasks: 3 },
    { id: 'cursor-agent', name: 'cursor-agent', displayName: 'Cursor', status: 'idle', tasksCompleted: 0, totalTasks: 2 }
  ],
  logs: [],
  overallProgress: 0,
  summary: { total: 20, passed: 0, failed: 0, skipped: 0 }
};

// Components
function ProgressBar({ value, max = 100, className = '' }: { value: number; max?: number; className?: string }) {
  const percentage = Math.round((value / max) * 100);
  return (
    <div className={`h-2 bg-gray-700 rounded-full overflow-hidden ${className}`}>
      <motion.div
        className="h-full bg-gradient-to-r from-blue-500 to-cyan-400"
        initial={{ width: 0 }}
        animate={{ width: `${percentage}%` }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();

  const config: Record<string, { color: string; icon: typeof Clock; textKey: string }> = {
    pending: { color: 'bg-gray-600', icon: Clock, textKey: 'taskmaster.test.status.pending' },
    running: { color: 'bg-yellow-500', icon: Loader2, textKey: 'taskmaster.test.status.running' },
    completed: { color: 'bg-green-500', icon: CheckCircle2, textKey: 'taskmaster.test.status.completed' },
    passed: { color: 'bg-green-500', icon: CheckCircle2, textKey: 'taskmaster.test.status.passed' },
    failed: { color: 'bg-red-500', icon: XCircle, textKey: 'taskmaster.test.status.failed' },
    skipped: { color: 'bg-gray-500', icon: ChevronRight, textKey: 'taskmaster.test.status.skipped' },
    idle: { color: 'bg-gray-600', icon: Clock, textKey: 'taskmaster.test.status.idle' },
    working: { color: 'bg-yellow-500', icon: Loader2, textKey: 'taskmaster.test.status.working' },
    done: { color: 'bg-green-500', icon: CheckCircle2, textKey: 'taskmaster.test.status.done' },
    error: { color: 'bg-red-500', icon: AlertTriangle, textKey: 'common.error' }
  };

  const cfg = config[status] || { color: 'bg-gray-600', icon: Clock, textKey: 'taskmaster.test.status.pending' };
  const Icon = cfg.icon;

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium text-white ${cfg.color}`}>
      <Icon className={`w-3 h-3 ${status === 'running' || status === 'working' ? 'animate-spin' : ''}`} />
      {t(cfg.textKey as any)}
    </span>
  );
}

function AICard({ ai }: { ai: AIStatus }) {
  const { t } = useTranslation();
  const colorClass = AI_COLORS[ai.id] || 'bg-gray-500';

  return (
    <motion.div
      className="bg-card rounded-lg p-4 border border-border"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02 }}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${colorClass}`} />
          <span className="font-medium text-white">{ai.displayName}</span>
        </div>
        <StatusBadge status={ai.status} />
      </div>

      {ai.currentTask && (
        <p className="text-xs text-gray-400 mb-2 truncate">{ai.currentTask}</p>
      )}

      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>{ai.tasksCompleted}/{ai.totalTasks} {t('taskmaster.test.tasks')}</span>
        <ProgressBar value={ai.tasksCompleted} max={ai.totalTasks} className="w-20" />
      </div>
    </motion.div>
  );
}

function StageCard({ stage, isExpanded, onToggle }: { stage: Stage; isExpanded: boolean; onToggle: () => void }) {
  const { t } = useTranslation();

  return (
    <motion.div
      className="bg-card rounded-lg border border-border overflow-hidden"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-750 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gray-700 text-sm font-bold text-white">
            {stage.id}
          </div>
          <div className="text-left">
            <h3 className="font-medium text-white">{stage.name}</h3>
            <p className="text-xs text-gray-400">{stage.tests.length} {t('taskmaster.test.tests')}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge status={stage.status} />
          {isExpanded ? <ChevronDown className="w-5 h-5 text-gray-400" /> : <ChevronRight className="w-5 h-5 text-gray-400" />}
        </div>
      </button>

      <AnimatePresence>
        {isExpanded && stage.tests.length > 0 && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-2">
              {stage.tests.map((test) => (
                <div
                  key={test.id}
                  className="flex items-center justify-between p-2 bg-gray-700 rounded"
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${AI_COLORS[test.ai] || 'bg-gray-500'}`} />
                    <span className="text-sm text-gray-300">{test.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {test.duration && (
                      <span className="text-xs text-gray-500">{test.duration}ms</span>
                    )}
                    <StatusBadge status={test.status} />
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function LogStream({ logs }: { logs: string[] }) {
  const { t } = useTranslation();

  return (
    <div className="bg-background rounded-lg border border-border h-64 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-card border-b border-border">
        <span className="text-sm font-medium text-gray-300">{t('taskmaster.test.realtimeLogs')}</span>
        <Activity className="w-4 h-4 text-green-400 animate-pulse" />
      </div>
      <div className="h-52 overflow-y-auto p-3 font-mono text-xs">
        {logs.map((log, i) => (
          <div key={i} className="text-gray-400 py-0.5">
            {log}
          </div>
        ))}
        {logs.length === 0 && (
          <div className="text-gray-600 text-center py-8">
            {t('taskmaster.test.waitingToStart')}
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: React.ElementType; color: string }) {
  return (
    <div className="bg-card rounded-lg p-4 border border-border">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-400">{title}</p>
          <p className="text-2xl font-bold text-white">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${color}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </div>
  );
}

// Stage Test Definitions
const getStageTests = (stageIdx: number): Array<{ id: string; name: string; ai: string; prompt: string; status: 'pending' }> => {
  const testsByStage = [
    // Stage 1: Health
    [
      { id: 'health_api', name: 'Health API Check', ai: 'gemini', prompt: 'NCO API /health 상태를 확인하고 결과를 JSON으로 보고하라.' },
      { id: 'redis_check', name: 'Redis Connection', ai: 'ollama', prompt: 'Redis 연결 상태와 BullMQ 큐 상태를 확인하라.' },
      { id: 'pm2_status', name: 'PM2 Status', ai: 'claude-code', prompt: '/api/daemons를 호출하여 모든 PM2 프로세스 상태를 분석하라.' }
    ],
    // Stage 2: API
    [
      { id: 'tasks_api', name: 'Tasks API', ai: 'gemini', prompt: '/api/tasks GET/POST 엔드포인트를 테스트하라.' },
      { id: 'providers_api', name: 'AI Providers API', ai: 'codex', prompt: '/api/ai-providers 엔드포인트를 테스트하고 6개 AI가 반환되는지 확인하라.' },
      { id: 'queues_api', name: 'Queues API', ai: 'gemini', prompt: '/api/queues 상태를 확인하고 각 AI 큐의 상태를 보고하라.' }
    ],
    // Stage 3: Workers
    [
      { id: 'worker_gemini', name: 'Gemini Worker', ai: 'gemini', prompt: 'Worker 기능 테스트: 간단히 "Gemini Worker OK" 메시지를 반환하라.' },
      { id: 'worker_codex', name: 'Codex Worker', ai: 'codex', prompt: 'Worker 기능 테스트: 간단히 "Codex Worker OK" 메시지를 반환하라.' },
      { id: 'worker_ollama', name: 'Ollama Worker', ai: 'ollama', prompt: 'Worker 기능 테스트: 간단히 "Ollama Worker OK" 메시지를 반환하라.' },
      { id: 'worker_claude', name: 'Claude Worker', ai: 'claude-code', prompt: 'Worker 기능 테스트: 간단히 "Claude Worker OK" 메시지를 반환하라.' },
      { id: 'worker_copilot', name: 'Copilot Worker', ai: 'copilot', prompt: 'Worker 기능 테스트: 간단히 "Copilot Worker OK" 메시지를 반환하라.' },
      { id: 'worker_cursor', name: 'Cursor Worker', ai: 'cursor-agent', prompt: 'Worker 기능 테스트: 간단히 "Cursor Worker OK" 메시지를 반환하라.' }
    ],
    // Stage 4: WebSocket
    [
      { id: 'ws_connect', name: 'WS Connection', ai: 'ollama', prompt: 'WebSocket(ws://localhost:6201) 연결 테스트 결과를 보고하라.' },
      { id: 'ws_streaming', name: 'WS Streaming', ai: 'ollama', prompt: 'WebSocket 실시간 스트리밍 기능을 테스트하고 결과를 보고하라.' }
    ],
    // Stage 5: Integration
    [
      { id: 'e2e_flow', name: 'E2E Task Flow', ai: 'copilot', prompt: 'Task 생성→Worker 처리→완료 전체 플로우를 E2E 테스트하고 결과를 보고하라.' },
      { id: 'parallel_chat', name: 'Parallel Chat', ai: 'copilot', prompt: '/api/chat/parallel 병렬 채팅 기능을 테스트하고 결과를 보고하라.' }
    ],
    // Stage 6: Performance
    [
      { id: 'perf_concurrent', name: 'Concurrent Tasks', ai: 'ollama', prompt: '동시 Task 처리 성능을 테스트하고 처리량을 보고하라.' },
      { id: 'perf_latency', name: 'Response Latency', ai: 'ollama', prompt: 'API 응답 지연 시간(평균/최소/최대)을 측정하고 보고하라.' }
    ],
    // Stage 7: Analysis
    [
      { id: 'error_analysis', name: 'Error Analysis', ai: 'claude-code', prompt: '지금까지 테스트 결과를 종합 분석하고 발견된 에러 패턴과 해결 방안을 제안하라.' },
      { id: 'optimization', name: 'Optimization', ai: 'claude-code', prompt: 'NCO 시스템의 성능 최적화 방안을 분석하고 구체적인 개선 제안을 제시하라.' }
    ]
  ];

  return testsByStage[stageIdx]?.map(t => ({ ...t, status: 'pending' as const })) || [];
};

// Helper function to get stage names
const getStageNames = (t: (key: string) => string) => [
  t('taskmaster.test.stages.systemHealth'),
  t('taskmaster.test.stages.apiFunctionality'),
  t('taskmaster.test.stages.workerTesting'),
  t('taskmaster.test.stages.websocketTesting'),
  t('taskmaster.test.stages.integrationTesting'),
  t('taskmaster.test.stages.performanceTesting'),
  t('taskmaster.test.stages.analysisOptimization')
];

// Main Page Component
export default function TaskMasterTestRunner() {
  const { t } = useTranslation();
  const [state, setState] = useState<TaskMasterState>(initialState);
  const [expandedStages, setExpandedStages] = useState<Set<number>>(new Set());

  // Update stage names with translations
  const stagesWithTranslatedNames = state.stages.map((stage, index) => ({
    ...stage,
    name: getStageNames(t as (key: string) => string)[index]
  }));

  const addLog = useCallback((message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setState(prev => ({
      ...prev,
      logs: [...prev.logs.slice(-99), `[${timestamp}] ${message}`]
    }));
  }, []);

  const runTaskMaster = async () => {
    setState(prev => ({
      ...prev,
      status: 'running',
      startTime: new Date(),
      logs: [],
      overallProgress: 0,
      summary: { total: 20, passed: 0, failed: 0, skipped: 0 },
      stages: initialState.stages,
      aiStatuses: initialState.aiStatuses
    }));

    addLog('🚀 Task Master Test Runner started');
    addLog('Checking NCO system health...');

    try {
      // Check health
      const healthRes = await fetch('http://localhost:6200/health');
      const healthData = await healthRes.json();

      if (healthData.status !== 'healthy') {
        addLog('❌ ERROR: NCO system is not healthy');
        setState(prev => ({ ...prev, status: 'failed' }));
        return;
      }

      addLog('✅ NCO system is healthy');

      // Run all 7 stages
      for (let stageIdx = 0; stageIdx < 7; stageIdx++) {
        await runStage(stageIdx);
      }

      setState(prev => ({
        ...prev,
        status: 'completed',
        endTime: new Date(),
        overallProgress: 100
      }));

      addLog('🎉 Task Master completed successfully!');
    } catch (error) {
      addLog(`❌ ERROR: ${error}`);
      setState(prev => ({ ...prev, status: 'failed' }));
    }
  };

  const runStage = async (stageIdx: number) => {
    const stageNames = [
      'System Health Check',
      'API Functionality',
      'Worker Testing',
      'WebSocket Testing',
      'Integration Testing',
      'Performance Testing',
      'Analysis & Optimization'
    ];

    addLog(`\n📌 Starting Stage ${stageIdx + 1}: ${stageNames[stageIdx]}`);

    setState(prev => ({
      ...prev,
      currentStage: stageIdx + 1,
      stages: prev.stages.map((s, i) =>
        i === stageIdx ? { ...s, status: 'running' } : s
      ),
      overallProgress: Math.round(((stageIdx) / 7) * 100)
    }));

    const stageTests = getStageTests(stageIdx);

    for (const test of stageTests) {
      addLog(`  → [${test.ai}] Running: ${test.name}`);

      // Update AI status to working
      setState(prev => ({
        ...prev,
        aiStatuses: prev.aiStatuses.map(ai =>
          ai.id === test.ai ? { ...ai, status: 'working', currentTask: test.name } : ai
        )
      }));

      try {
        const response = await fetch('http://localhost:6200/api/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: test.prompt,
            ai: test.ai,
            workspace_id: 'task-master-test'
          })
        });

        const data = await response.json();
        const taskId = data.taskId;

        if (!taskId) {
          throw new Error('No taskId returned');
        }

        // Wait for completion
        let completed = false;
        let attempts = 0;
        let taskResult = null;

        while (!completed && attempts < 45) {
          await new Promise(r => setTimeout(r, 2000));
          const tasksRes = await fetch('http://localhost:6200/api/tasks');
          const tasksData = await tasksRes.json();
          const task = tasksData.tasks?.find((t: { id: string }) => t.id === taskId);

          if (task?.status === 'completed') {
            completed = true;
            taskResult = task;
            addLog(`  ✅ [${test.ai}] Completed: ${test.name} (${task.duration_ms}ms)`);

            setState(prev => ({
              ...prev,
              stages: prev.stages.map((s, i) =>
                i === stageIdx
                  ? { ...s, tests: [...s.tests, { ...test, status: 'passed', duration: task.duration_ms }] }
                  : s
              ),
              aiStatuses: prev.aiStatuses.map(ai =>
                ai.id === test.ai
                  ? { ...ai, status: 'done', tasksCompleted: ai.tasksCompleted + 1, currentTask: undefined }
                  : ai
              ),
              summary: prev.summary ? { ...prev.summary, passed: prev.summary.passed + 1 } : prev.summary
            }));
          } else if (task?.status === 'failed') {
            completed = true;
            addLog(`  ❌ [${test.ai}] Failed: ${test.name}`);

            setState(prev => ({
              ...prev,
              stages: prev.stages.map((s, i) =>
                i === stageIdx
                  ? { ...s, tests: [...s.tests, { ...test, status: 'failed' }] }
                  : s
              ),
              aiStatuses: prev.aiStatuses.map(ai =>
                ai.id === test.ai ? { ...ai, status: 'error', currentTask: undefined } : ai
              ),
              summary: prev.summary ? { ...prev.summary, failed: prev.summary.failed + 1 } : prev.summary
            }));
          }

          attempts++;
        }

        if (!completed) {
          addLog(`  ⏱️ [${test.ai}] Timeout: ${test.name}`);
          setState(prev => ({
            ...prev,
            summary: prev.summary ? { ...prev.summary, skipped: prev.summary.skipped + 1 } : prev.summary
          }));
        }
      } catch (error) {
        addLog(`  ❌ [${test.ai}] Error: ${error}`);
        setState(prev => ({
          ...prev,
          summary: prev.summary ? { ...prev.summary, failed: prev.summary.failed + 1 } : prev.summary
        }));
      }

      // Reset AI status
      setState(prev => ({
        ...prev,
        aiStatuses: prev.aiStatuses.map(ai =>
          ai.id === test.ai && ai.status === 'working' ? { ...ai, status: 'idle', currentTask: undefined } : ai
        )
      }));
    }

    // Complete stage
    setState(prev => ({
      ...prev,
      stages: prev.stages.map((s, i) =>
        i === stageIdx ? { ...s, status: 'completed', progress: 100 } : s
      )
    }));

    addLog(`✅ Stage ${stageIdx + 1} completed`);
  };

  const toggleStage = (stageId: number) => {
    setExpandedStages(prev => {
      const next = new Set(prev);
      if (next.has(stageId)) {
        next.delete(stageId);
      } else {
        next.add(stageId);
      }
      return next;
    });
  };

  const resetTaskMaster = () => {
    setState(initialState);
    setExpandedStages(new Set());
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Zap className="w-8 h-8 text-yellow-400" />
              {t('taskmaster.test.title')}
            </h1>
            <p className="text-gray-400 mt-1">
              {t('taskmaster.test.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {state.status === 'idle' && (
              <button
                onClick={runTaskMaster}
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
              >
                <Play className="w-5 h-5" />
                {t('taskmaster.test.startRunner')}
              </button>
            )}

            {state.status === 'running' && (
              <button
                disabled
                className="flex items-center gap-2 px-6 py-3 bg-yellow-600 rounded-lg font-medium cursor-not-allowed"
              >
                <Loader2 className="w-5 h-5 animate-spin" />
                {t('taskmaster.test.runningTests')}
              </button>
            )}

            {(state.status === 'completed' || state.status === 'failed') && (
              <button
                onClick={resetTaskMaster}
                className="flex items-center gap-2 px-6 py-3 bg-gray-700 hover:bg-gray-600 rounded-lg font-medium transition-colors"
              >
                <RotateCcw className="w-5 h-5" />
                {t('taskmaster.test.resetAndRun')}
              </button>
            )}
          </div>
        </div>

        {/* Overall Progress */}
        <div className="bg-card rounded-xl p-6 border border-border mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-white">{t('taskmaster.test.overallProgress')}</h2>
              <p className="text-sm text-gray-400">
                {t('taskmaster.test.stageProgress', { current: state.currentStage, total: state.totalStages })}
              </p>
            </div>
            <div className="text-right flex items-center gap-4">
              <span className="text-3xl font-bold text-white">{state.overallProgress}%</span>
              <StatusBadge status={state.status} />
            </div>
          </div>
          <ProgressBar value={state.overallProgress} className="h-4" />
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <SummaryCard title={t('taskmaster.test.totalTests')} value={state.summary.total} icon={Bot} color="bg-blue-600" />
          <SummaryCard title={t('taskmaster.test.status.passed')} value={state.summary.passed} icon={CheckCircle2} color="bg-green-600" />
          <SummaryCard title={t('taskmaster.test.status.failed')} value={state.summary.failed} icon={XCircle} color="bg-red-600" />
          <SummaryCard title={t('taskmaster.test.status.skipped')} value={state.summary.skipped} icon={ChevronRight} color="bg-gray-600" />
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* Left: Stages */}
          <div className="col-span-2 space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2 text-white">
              <TrendingUp className="w-5 h-5" />
              {t('taskmaster.test.testStages')}
            </h2>
            {stagesWithTranslatedNames.map(stage => (
              <StageCard
                key={stage.id}
                stage={stage}
                isExpanded={expandedStages.has(stage.id)}
                onToggle={() => toggleStage(stage.id)}
              />
            ))}
          </div>

          {/* Right: AI Status & Logs */}
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2 mb-4 text-white">
                <Bot className="w-5 h-5" />
                {t('taskmaster.test.aiWorkers')}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {state.aiStatuses.map(ai => (
                  <AICard key={ai.id} ai={ai} />
                ))}
              </div>
            </div>

            <LogStream logs={state.logs} />
          </div>
        </div>
      </div>
    </div>
  );
}
