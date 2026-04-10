/**
 * Task Master Dashboard
 * 모든 AI와 NCO Dashboard 기능을 테스트하고 협업하는 시각적 대시보드
 */

import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from '@/lib/i18n';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  CheckCircle,
  XCircle,
  Clock,
  Zap,
  AlertTriangle,
  Activity,
  BarChart3,
  FileText,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { taskMaster } from '@/lib/task-master';
import type {
  TaskMasterEvent,
  PipelineState,
  TaskResult,
  TaskMasterReport,
  PipelineStage,
  AIProvider,
} from '@/lib/task-master/types';
import { ALL_TASKS } from '@/lib/task-master/task-definitions';

// ============ Types ============

interface TaskMasterDashboardProps {
  onComplete?: (report: TaskMasterReport) => void;
}

// ============ AI 색상 매핑 ============

const AI_COLORS: Record<string, string> = {
  gemini: 'bg-blue-500',
  codex: 'bg-green-500',
  ollama: 'bg-purple-500',
  'claude-code': 'bg-orange-500',
  copilot: 'bg-cyan-500',
  'cursor-agent': 'bg-pink-500',
};

const AI_LABELS: Record<string, string> = {
  gemini: 'Gemini',
  codex: 'Codex',
  ollama: 'Ollama',
  'claude-code': 'Claude',
  copilot: 'Copilot',
  'cursor-agent': 'Cursor',
};

// ============ 단계 아이콘 매핑 ============

const STAGE_ICONS: Record<PipelineStage, React.ReactNode> = {
  'init': <RotateCcw className="w-4 h-4" />,
  'api-testing': <Activity className="w-4 h-4" />,
  'worker-testing': <Zap className="w-4 h-4" />,
  'integration': <BarChart3 className="w-4 h-4" />,
  'analysis': <Activity className="w-4 h-4" />,
  'review': <FileText className="w-4 h-4" />,
  'optimization': <Zap className="w-4 h-4" />,
  'report': <FileText className="w-4 h-4" />,
  'complete': <CheckCircle className="w-4 h-4" />,
};

// ============ Main Component ============

export const TaskMasterDashboard: React.FC<TaskMasterDashboardProps> = ({ onComplete }) => {
  const { t } = useTranslation();
  const [pipeline, setPipeline] = useState<PipelineState | null>(null);
  const [events, setEvents] = useState<TaskMasterEvent[]>([]);
  const [report, setReport] = useState<TaskMasterReport | null>(null);
  const [expandedStages, setExpandedStages] = useState<Set<string>>(new Set());
  const [selectedTask, setSelectedTask] = useState<string | null>(null);

  // ============ Event Handling ============

  useEffect(() => {
    const handleEvent = (event: TaskMasterEvent) => {
      setEvents(prev => [...prev.slice(-100), event]);
      setPipeline(taskMaster.getPipelineState());

      if (event.type === 'pipeline:complete') {
        const finalReport = taskMaster.generateReport();
        setReport(finalReport);
        if (finalReport && onComplete) {
          onComplete(finalReport);
        }
      }
    };

    taskMaster.on('*', handleEvent);
    return () => taskMaster.off('*', handleEvent);
  }, [onComplete]);

  // ============ Controls ============

  const handleStart = useCallback(async () => {
    setEvents([]);
    setReport(null);
    await taskMaster.startPipeline();
  }, []);

  const handlePause = useCallback(async () => {
    await taskMaster.pausePipeline();
    setPipeline(taskMaster.getPipelineState());
  }, []);

  const handleResume = useCallback(async () => {
    await taskMaster.resumePipeline();
  }, []);

  const handleStop = useCallback(async () => {
    await taskMaster.stopPipeline();
    setPipeline(taskMaster.getPipelineState());
  }, []);

  // ============ Render Helpers ============

  const toggleStage = (stage: string) => {
    setExpandedStages(prev => {
      const next = new Set(prev);
      if (next.has(stage)) {
        next.delete(stage);
      } else {
        next.add(stage);
      }
      return next;
    });
  };

  const getTaskResult = (taskId: string): TaskResult | undefined => {
    return pipeline?.tasks.get(taskId);
  };

  const getStageProgress = (stage: PipelineStage): number => {
    return pipeline?.stageProgress[stage] || 0;
  };

  const formatDuration = (ms: number): string => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  // ============ Render ============

  return (
    <div className="h-full flex flex-col bg-background text-white overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 p-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold">{t('taskmaster.title')}</h1>
              <p className="text-sm text-gray-400">{t('taskmaster.aiTestSystem')}</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            {!pipeline || pipeline.status === 'completed' || pipeline.status === 'failed' ? (
              <button
                onClick={handleStart}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>{t('taskmaster.start')}</span>
              </button>
            ) : pipeline.status === 'running' ? (
              <>
                <button
                  onClick={handlePause}
                  className="flex items-center gap-2 px-4 py-2 bg-yellow-600 hover:bg-yellow-500 rounded-lg transition-colors"
                >
                  <Pause className="w-4 h-4" />
                  <span>{t('taskmaster.pause')}</span>
                </button>
                <button
                  onClick={handleStop}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-500 rounded-lg transition-colors"
                >
                  <Square className="w-4 h-4" />
                  <span>{t('taskmaster.stop')}</span>
                </button>
              </>
            ) : (
              <button
                onClick={handleResume}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg transition-colors"
              >
                <Play className="w-4 h-4" />
                <span>{t('taskmaster.resume')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Overall Progress */}
        {pipeline && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-sm mb-1">
              <span className="text-gray-400">{t('taskmaster.overallProgress')}</span>
              <span className="text-white">
                {pipeline.currentStage} -{' '}
                {Math.round(
                  (Object.values(pipeline.stageProgress).reduce((a, b) => a + b, 0) /
                    (pipeline.config.stages.length * 100)) *
                    100
                )}
                %
              </span>
            </div>
            <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                initial={{ width: 0 }}
                animate={{
                  width: `${
                    (Object.values(pipeline.stageProgress).reduce((a, b) => a + b, 0) /
                      (pipeline.config.stages.length * 100)) *
                    100
                  }%`,
                }}
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Stages Panel */}
        <div className="w-80 border-r border-border overflow-y-auto p-4">
          <h2 className="text-sm font-semibold text-gray-400 mb-3">{t('taskmaster.stageProgress')}</h2>

          <div className="space-y-2">
            {pipeline?.config.stages.map((stage) => {
              const progress = getStageProgress(stage);
              const isCurrentStage = pipeline.currentStage === stage;
              const isExpanded = expandedStages.has(stage);
              const stageTasks = ALL_TASKS.filter((t) => {
                const stageMapping: Record<string, string[]> = {
                  'api-testing': ['api-test'],
                  'worker-testing': ['worker-test'],
                  'integration': ['integration', 'websocket-test'],
                  'analysis': ['e2e-test', 'performance'],
                  'review': ['code-review'],
                  'optimization': ['optimization', 'error-analysis'],
                };
                return stageMapping[stage]?.includes(t.category);
              });

              return (
                <div
                  key={stage}
                  className={`rounded-lg border ${
                    isCurrentStage
                      ? 'border-blue-500 bg-blue-500/10'
                      : 'border-border bg-card/50'
                  }`}
                >
                  <button
                    onClick={() => toggleStage(stage)}
                    className="w-full p-3 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      {STAGE_ICONS[stage]}
                      <span className="font-medium capitalize">{stage.replace('-', ' ')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-400">{progress}%</span>
                      {stageTasks.length > 0 && (
                        isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />
                      )}
                    </div>
                  </button>

                  {/* Stage Tasks */}
                  <AnimatePresence>
                    {isExpanded && stageTasks.length > 0 && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="px-3 pb-3 space-y-1">
                          {stageTasks.map((task) => {
                            const result = getTaskResult(task.id);
                            return (
                              <button
                                key={task.id}
                                onClick={() => setSelectedTask(task.id)}
                                className={`w-full p-2 rounded flex items-center justify-between text-sm hover:bg-gray-700/50 ${
                                  selectedTask === task.id ? 'bg-gray-700' : ''
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  {result?.phase === 'completed' ? (
                                    <CheckCircle className="w-3 h-3 text-green-500" />
                                  ) : result?.phase === 'failed' ? (
                                    <XCircle className="w-3 h-3 text-red-500" />
                                  ) : result?.phase === 'running' ? (
                                    <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <Clock className="w-3 h-3 text-gray-500" />
                                  )}
                                  <span className="truncate">{task.name}</span>
                                </div>
                                {result?.ai && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-xs ${AI_COLORS[result.ai]} text-white`}
                                  >
                                    {AI_LABELS[result.ai]?.slice(0, 3)}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Progress Bar */}
                  <div className="h-1 bg-gray-700">
                    <motion.div
                      className={`h-full ${
                        progress === 100 ? 'bg-green-500' : 'bg-blue-500'
                      }`}
                      initial={{ width: 0 }}
                      animate={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Panel */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* AI Status Bar */}
          <div className="flex-shrink-0 p-4 border-b border-border">
            <h3 className="text-sm font-semibold text-gray-400 mb-3">{t('taskmaster.aiStatus')}</h3>
            <div className="flex gap-2 flex-wrap">
              {Object.entries(AI_LABELS).map(([ai, label]) => {
                const aiTasks = pipeline
                  ? Array.from(pipeline.tasks.values()).filter((t) => t.ai === ai)
                  : [];
                const completed = aiTasks.filter((t) => t.phase === 'completed').length;
                const failed = aiTasks.filter((t) => t.phase === 'failed').length;
                const running = aiTasks.filter((t) => t.phase === 'running').length;

                return (
                  <div
                    key={ai}
                    className={`px-3 py-2 rounded-lg border ${AI_COLORS[ai]} bg-opacity-20 border-opacity-50`}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${running > 0 ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
                      <span className="font-medium">{label}</span>
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      {completed}/{aiTasks.length} {t('taskmaster.completed')}
                      {failed > 0 && <span className="text-red-400 ml-1">({failed} {t('taskmaster.failed')})</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Task Detail or Events */}
          <div className="flex-1 overflow-y-auto p-4">
            {selectedTask ? (
              <TaskDetail taskId={selectedTask} result={getTaskResult(selectedTask)} onClose={() => setSelectedTask(null)} />
            ) : (
              <EventLog events={events} formatDuration={formatDuration} />
            )}
          </div>
        </div>

        {/* Report Panel */}
        {report && (
          <div className="w-96 border-l border-border overflow-y-auto p-4">
            <ReportPanel report={report} formatDuration={formatDuration} />
          </div>
        )}
      </div>
    </div>
  );
};

// ============ Sub Components ============

const TaskDetail: React.FC<{
  taskId: string;
  result?: TaskResult;
  onClose: () => void;
}> = ({ taskId, result, onClose }) => {
  const { t } = useTranslation();
  const task = ALL_TASKS.find((t) => t.id === taskId);
  if (!task) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">{task.name}</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-white">
          <XCircle className="w-5 h-5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="p-3 bg-card rounded-lg">
          <div className="text-sm text-gray-400">{t('taskmaster.category')}</div>
          <div className="font-medium capitalize">{task.category.replace('-', ' ')}</div>
        </div>
        <div className="p-3 bg-card rounded-lg">
          <div className="text-sm text-gray-400">{t('common.status')}</div>
          <div className="font-medium capitalize">{result?.phase || t('taskmaster.pending')}</div>
        </div>
        <div className="p-3 bg-card rounded-lg">
          <div className="text-sm text-gray-400">{t('taskmaster.assignedAI')}</div>
          <div className="font-medium">{result?.ai || task.assignedAI || t('taskmaster.auto')}</div>
        </div>
        <div className="p-3 bg-card rounded-lg">
          <div className="text-sm text-gray-400">{t('taskmaster.duration')}</div>
          <div className="font-medium">{result?.duration ? `${(result.duration / 1000).toFixed(1)}s` : '-'}</div>
        </div>
      </div>

      <div>
        <div className="text-sm text-gray-400 mb-2">{t('taskmaster.prompt')}</div>
        <div className="p-3 bg-card rounded-lg text-sm">{task.prompt}</div>
      </div>

      {result?.result && (
        <div>
          <div className="text-sm text-gray-400 mb-2">{t('taskmaster.result')}</div>
          <div className="p-3 bg-card rounded-lg text-sm whitespace-pre-wrap max-h-64 overflow-y-auto">
            {result.result}
          </div>
        </div>
      )}

      {result?.error && (
        <div>
          <div className="text-sm text-red-400 mb-2">{t('common.error')}</div>
          <div className="p-3 bg-red-900/30 border border-red-700 rounded-lg text-sm">{result.error}</div>
        </div>
      )}
    </div>
  );
};

const EventLog: React.FC<{
  events: TaskMasterEvent[];
  formatDuration: (ms: number) => string;
}> = ({ events }) => {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-gray-400 mb-3">{t('taskmaster.realtimeEvents')}</h3>
      <div className="space-y-1">
        {events.slice(-50).reverse().map((event, i) => (
          <div
            key={i}
            className={`p-2 rounded text-sm flex items-center gap-2 ${
              event.type.includes('error')
                ? 'bg-red-900/30 text-red-300'
                : event.type.includes('complete')
                ? 'bg-green-900/30 text-green-300'
                : 'bg-card text-gray-300'
            }`}
          >
            <span className="text-xs text-gray-500">
              {new Date(event.timestamp).toLocaleTimeString()}
            </span>
            <span className="font-mono text-xs">{event.type}</span>
            {event.data.taskId && <span className="text-gray-400">({event.data.taskId})</span>}
            {event.data.ai && (
              <span className={`px-1 rounded text-xs ${AI_COLORS[event.data.ai]}`}>
                {AI_LABELS[event.data.ai]}
              </span>
            )}
          </div>
        ))}
        {events.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            <Activity className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>{t('taskmaster.noEvents')}</p>
          </div>
        )}
      </div>
    </div>
  );
};

const ReportPanel: React.FC<{
  report: TaskMasterReport;
  formatDuration: (ms: number) => string;
}> = ({ report, formatDuration }) => {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <FileText className="w-5 h-5 text-blue-400" />
        <h3 className="text-lg font-semibold">{t('taskmaster.finalReport')}</h3>
      </div>

      {/* Summary */}
      <div className="p-4 bg-card rounded-lg">
        <h4 className="text-sm font-semibold text-gray-400 mb-3">{t('taskmaster.summary')}</h4>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-2xl font-bold text-green-400">{report.summary.completed}</div>
            <div className="text-sm text-gray-400">{t('taskmaster.completed')}</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-red-400">{report.summary.failed}</div>
            <div className="text-sm text-gray-400">{t('taskmaster.failed')}</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-blue-400">
              {Math.round(report.summary.successRate * 100)}%
            </div>
            <div className="text-sm text-gray-400">{t('taskmaster.successRate')}</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-purple-400">{formatDuration(report.duration)}</div>
            <div className="text-sm text-gray-400">{t('taskmaster.totalDuration')}</div>
          </div>
        </div>
      </div>

      {/* AI Stats */}
      <div className="p-4 bg-card rounded-lg">
        <h4 className="text-sm font-semibold text-gray-400 mb-3">{t('taskmaster.aiPerformance')}</h4>
        <div className="space-y-2">
          {Object.entries(report.aiStats).map(([ai, stats]) => (
            <div key={ai} className="flex items-center justify-between">
              <span className={`px-2 py-1 rounded text-sm ${AI_COLORS[ai]}`}>
                {AI_LABELS[ai]}
              </span>
              <div className="text-sm text-gray-400">
                {stats.tasksCompleted}/{stats.tasksAssigned} |{' '}
                {formatDuration(stats.avgResponseTime)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recommendations */}
      {report.recommendations.length > 0 && (
        <div className="p-4 bg-yellow-900/30 border border-yellow-700 rounded-lg">
          <h4 className="text-sm font-semibold text-yellow-400 mb-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            {t('taskmaster.recommendations')}
          </h4>
          <ul className="space-y-1 text-sm">
            {report.recommendations.map((rec, i) => (
              <li key={i} className="text-yellow-200">
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Errors */}
      {report.errors.length > 0 && (
        <div className="p-4 bg-red-900/30 border border-red-700 rounded-lg">
          <h4 className="text-sm font-semibold text-red-400 mb-2">{t('taskmaster.errorList')}</h4>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {report.errors.map((error, i) => (
              <div key={i} className="text-sm">
                <div className="text-red-300">{error.message}</div>
                <div className="text-xs text-gray-500">
                  {error.taskId} | {error.ai} | {error.code}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskMasterDashboard;
