/**
 * PlanToTasksModal
 * Modal for registering Plan tasks to Kanban or Task Master
 *
 * Features:
 * - AI Auto-assignment based on task category (NCO AI strengths)
 * - Phase-based parallel execution (parallel within phase, sequential between phases)
 * - Load balancing across AI providers
 */

import { useState, useMemo, useCallback } from 'react';
import {
  X,
  CheckCircle2,
  ListTodo,
  Layers,
  Play,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Wand2,
  Zap,
  GitBranch,
} from 'lucide-react';
import type { PlanItem } from '@/stores/plan-store';
import { parseTaskPlan, parseAIPlan } from '@/lib/plan-sync/parser';
import type { ParsedTask, AIProvider } from '@/lib/plan-sync/types';
import {
  analyzeTasksForExecution,
  sortPhases,
  CATEGORY_BEST_AI,
  type TaskCategory,
} from '@/lib/ai-task-matcher';

type RegistrationTarget = 'kanban' | 'taskmaster';
type ExecutionMode = 'manual' | 'auto-sequential' | 'auto-parallel' | 'phase-parallel';

interface PlanToTasksModalProps {
  plan: PlanItem;
  isOpen: boolean;
  onClose: () => void;
  onRegister: (config: RegistrationConfig) => Promise<void>;
}

export interface TaskAnalysisInfo {
  index: number;
  category: string;
  recommendedAI: AIProvider;
  complexity: 'simple' | 'medium' | 'complex';
  parallelizable: boolean;
}

export interface RegistrationConfig {
  planId: string;
  target: RegistrationTarget;
  executionMode: ExecutionMode;
  selectedTaskIndices: number[];
  aiAssignments: Map<number, AIProvider>;
  defaultAI: AIProvider;
  autoExecute?: boolean;
  createProject?: boolean;
  projectName?: string;
  phaseExecution?: {
    phases: string[];
    tasksByPhase: Record<string, number[]>;
  };
  /** Task Master 상세 분석 정보 */
  taskAnalysisDetails?: TaskAnalysisInfo[];
  /** 칸반 이동 후 하이라이트할 task 필터 */
  navigateToKanban?: boolean;
}

const AI_PROVIDER_LABELS: Record<AIProvider, string> = {
  'claude-code': 'Claude Code',
  'gemini': 'Gemini',
  'gemini-api': 'Gemini API',
  'ollama': 'Ollama',
  'copilot': 'Copilot',
  'cursor-agent': 'Cursor Agent',
  'aider': 'Aider',
  'codex': 'Codex',
  'opencode': 'OpenCode (75+ LLMs)',
};

const AI_PROVIDER_COLORS: Record<AIProvider, string> = {
  'claude-code': 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300',
  'gemini': 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300',
  'gemini-api': 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300',
  'ollama': 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300',
  'copilot': 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300',
  'cursor-agent': 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
  'aider': 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300',
  'codex': 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
  'opencode': 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-300',
};

const CATEGORY_LABELS: Record<TaskCategory, string> = {
  architecture: 'Architecture',
  implementation: 'Implementation',
  refactoring: 'Refactoring',
  bugfix: 'Bug Fix',
  review: 'Review',
  testing: 'Testing',
  documentation: 'Documentation',
  simple: 'Simple',
  parallel: 'Parallel',
  unknown: 'General',
};

export default function PlanToTasksModal({
  plan,
  isOpen,
  onClose,
  onRegister,
}: PlanToTasksModalProps) {
  const [target, setTarget] = useState<RegistrationTarget>('kanban');
  const [executionMode, setExecutionMode] = useState<ExecutionMode>('phase-parallel');
  const [defaultAI, setDefaultAI] = useState<AIProvider>('claude-code');
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());
  const [customAssignments, setCustomAssignments] = useState<Map<number, AIProvider>>(new Map());
  const [projectName, setProjectName] = useState(plan.title);
  const [isRegistering, setIsRegistering] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useAutoAssign, setUseAutoAssign] = useState(true);

  // Parse tasks from plan
  const parsedTasks = useMemo(() => {
    if (!plan.taskPlan) return [];
    return parseTaskPlan(plan.taskPlan);
  }, [plan.taskPlan]);

  // Analyze tasks for execution with AI auto-assignment
  const taskAnalysis = useMemo(() => {
    return analyzeTasksForExecution(
      parsedTasks.map(t => ({
        index: t.index,
        title: t.title,
        description: t.description,
        phase: t.phase,
        isSequential: t.isSequential,
      }))
    );
  }, [parsedTasks]);

  // Parse AI assignments from plan
  const planAIAssignments = useMemo(() => {
    if (!plan.aiPlan) return new Map<number, AIProvider>();
    return parseAIPlan(plan.aiPlan);
  }, [plan.aiPlan]);

  // Merge AI assignments: auto-assign > custom > plan > default
  const mergedAssignments = useMemo(() => {
    const merged = new Map<number, AIProvider>();

    for (const task of parsedTasks) {
      if (customAssignments.has(task.index)) {
        // Custom override has highest priority
        merged.set(task.index, customAssignments.get(task.index)!);
      } else if (useAutoAssign) {
        // Auto-assign based on task analysis
        const autoAI = taskAnalysis.aiAssignments.get(task.index);
        if (autoAI) {
          merged.set(task.index, autoAI);
        }
      } else if (planAIAssignments.has(task.index)) {
        // From plan's aiPlan field
        merged.set(task.index, planAIAssignments.get(task.index)!);
      } else {
        // Default
        merged.set(task.index, defaultAI);
      }
    }

    return merged;
  }, [parsedTasks, customAssignments, useAutoAssign, taskAnalysis.aiAssignments, planAIAssignments, defaultAI]);

  // Group tasks by phase
  const tasksByPhase = useMemo(() => {
    const groups = new Map<string, ParsedTask[]>();
    for (const task of parsedTasks) {
      const phase = task.phase || 'Phase 1';
      if (!groups.has(phase)) {
        groups.set(phase, []);
      }
      groups.get(phase)!.push(task);
    }
    return groups;
  }, [parsedTasks]);

  // Sorted phases
  const sortedPhaseNames = useMemo(() => {
    return sortPhases(Array.from(tasksByPhase.keys()));
  }, [tasksByPhase]);

  // Initialize selected tasks
  useMemo(() => {
    if (parsedTasks.length > 0 && selectedTasks.size === 0) {
      setSelectedTasks(new Set(parsedTasks.map(t => t.index)));
    }
  }, [parsedTasks]);

  const handleToggleTask = useCallback((index: number) => {
    setSelectedTasks(prev => {
      const newSelected = new Set(prev);
      if (newSelected.has(index)) {
        newSelected.delete(index);
      } else {
        newSelected.add(index);
      }
      return newSelected;
    });
  }, []);

  const handleTogglePhase = useCallback((phase: string) => {
    const phaseTasks = tasksByPhase.get(phase) || [];
    const phaseIndices = phaseTasks.map(t => t.index);
    const allSelected = phaseIndices.every(idx => selectedTasks.has(idx));

    setSelectedTasks(prev => {
      const newSelected = new Set(prev);
      if (allSelected) {
        // Deselect all in phase
        phaseIndices.forEach(idx => newSelected.delete(idx));
      } else {
        // Select all in phase
        phaseIndices.forEach(idx => newSelected.add(idx));
      }
      return newSelected;
    });
  }, [tasksByPhase, selectedTasks]);

  const handleSelectAll = useCallback(() => {
    setSelectedTasks(new Set(parsedTasks.map(t => t.index)));
  }, [parsedTasks]);

  const handleSelectNone = useCallback(() => {
    setSelectedTasks(new Set());
  }, []);

  const handleAIChange = useCallback((taskIndex: number, ai: AIProvider) => {
    setCustomAssignments(prev => {
      const newAssignments = new Map(prev);
      newAssignments.set(taskIndex, ai);
      return newAssignments;
    });
  }, []);

  const handleAutoAssignAll = useCallback(() => {
    setUseAutoAssign(true);
    setCustomAssignments(new Map()); // Clear custom overrides
  }, []);

  const handleRegister = async (autoExecute = false) => {
    if (selectedTasks.size === 0) {
      setError('Please select at least one task');
      return;
    }

    setIsRegistering(true);
    setError(null);

    try {
      // Build phase execution info
      const phaseExecution: RegistrationConfig['phaseExecution'] = {
        phases: sortedPhaseNames,
        tasksByPhase: {},
      };

      for (const phase of sortedPhaseNames) {
        const tasks = tasksByPhase.get(phase) || [];
        phaseExecution.tasksByPhase[phase] = tasks
          .filter(t => selectedTasks.has(t.index))
          .map(t => t.index);
      }

      // Build task analysis details for Task Master integration
      // Sort by index to preserve plan order (Set iteration = click order, not plan order)
      const taskAnalysisDetails: RegistrationConfig['taskAnalysisDetails'] = Array.from(selectedTasks).sort((a, b) => a - b).map(idx => {
        const analysisInfo = taskAnalysis.analysis.find(a => a.index === idx);
        const assignedAI = mergedAssignments.get(idx) || defaultAI;
        // Map category to complexity (architecture/bugfix = complex, implementation = medium, simple/documentation = simple)
        const mapCategoryToComplexity = (category: string): 'simple' | 'medium' | 'complex' => {
          if (['architecture', 'bugfix', 'review'].includes(category)) return 'complex';
          if (['simple', 'documentation'].includes(category)) return 'simple';
          return 'medium';
        };
        return {
          index: idx,
          category: analysisInfo?.category || 'unknown',
          recommendedAI: assignedAI,
          complexity: mapCategoryToComplexity(analysisInfo?.category || 'unknown'),
          parallelizable: analysisInfo?.isParallelizable ?? true,
        };
      });

      const config: RegistrationConfig = {
        planId: plan.id,
        target,
        executionMode,
        selectedTaskIndices: Array.from(selectedTasks).sort((a, b) => a - b),
        aiAssignments: mergedAssignments,
        defaultAI,
        autoExecute: autoExecute && target === 'kanban' && executionMode !== 'manual',
        createProject: target === 'taskmaster',
        projectName: target === 'taskmaster' ? projectName : undefined,
        phaseExecution: executionMode === 'phase-parallel' ? phaseExecution : undefined,
        taskAnalysisDetails,
        navigateToKanban: target === 'kanban',
      };

      await onRegister(config);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setIsRegistering(false);
    }
  };

  // Get task analysis info
  const getTaskAnalysisInfo = useCallback((taskIndex: number) => {
    return taskAnalysis.analysis.find(a => a.index === taskIndex);
  }, [taskAnalysis.analysis]);

  // Count AI assignments
  const aiAssignmentCounts = useMemo(() => {
    const counts = new Map<AIProvider, number>();
    for (const idx of selectedTasks) {
      const ai = mergedAssignments.get(idx) || defaultAI;
      counts.set(ai, (counts.get(ai) || 0) + 1);
    }
    return counts;
  }, [selectedTasks, mergedAssignments, defaultAI]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              Register Tasks to Kanban
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {plan.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 overflow-y-auto max-h-[60vh]">
          {/* Target Selection */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Register To
            </label>
            <div className="flex gap-3">
              <button
                onClick={() => setTarget('kanban')}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg border-2 transition-colors ${
                  target === 'kanban'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                }`}
              >
                <ListTodo className="w-5 h-5" />
                <span>Kanban Board</span>
              </button>
              <button
                onClick={() => setTarget('taskmaster')}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg border-2 transition-colors ${
                  target === 'taskmaster'
                    ? 'border-purple-500 bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                }`}
              >
                <Layers className="w-5 h-5" />
                <span>Task Master</span>
              </button>
            </div>
          </div>

          {/* Execution Mode */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Execution Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setExecutionMode('manual')}
                className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                  executionMode === 'manual'
                    ? 'bg-gray-800 text-white dark:bg-gray-200 dark:text-gray-900'
                    : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                Manual
              </button>
              <button
                onClick={() => setExecutionMode('auto-sequential')}
                className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                  executionMode === 'auto-sequential'
                    ? 'bg-gray-800 text-white dark:bg-gray-200 dark:text-gray-900'
                    : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                Auto Sequential
              </button>
              <button
                onClick={() => setExecutionMode('auto-parallel')}
                className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                  executionMode === 'auto-parallel'
                    ? 'bg-gray-800 text-white dark:bg-gray-200 dark:text-gray-900'
                    : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                All Parallel
              </button>
              <button
                onClick={() => setExecutionMode('phase-parallel')}
                className={`flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-sm transition-colors ${
                  executionMode === 'phase-parallel'
                    ? 'bg-gradient-to-r from-blue-600 to-purple-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700'
                }`}
              >
                <GitBranch className="w-4 h-4" />
                Phase Parallel
              </button>
            </div>
            {executionMode === 'phase-parallel' && (
              <p className="mt-2 text-xs text-blue-600 dark:text-blue-400">
                Phase 내 task는 병렬 실행, Phase 간에는 순차 실행 (Phase 1 완료 → Phase 2 시작)
              </p>
            )}
          </div>

          {/* Project Name (Task Master only) */}
          {target === 'taskmaster' && (
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Project Name
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
                placeholder="Enter project name..."
              />
            </div>
          )}

          {/* AI Assignment Options */}
          <div className="mb-6 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                AI Assignment
              </label>
              <button
                onClick={handleAutoAssignAll}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-gradient-to-r from-purple-500 to-blue-500 text-white rounded-lg hover:from-purple-600 hover:to-blue-600"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Auto-assign All (NCO AI)
              </button>
            </div>

            <div className="flex items-center gap-4 mb-3">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={useAutoAssign}
                  onChange={(e) => setUseAutoAssign(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span className="text-gray-600 dark:text-gray-400">
                  Use AI auto-assignment based on task type
                </span>
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              {Array.from(aiAssignmentCounts.entries()).map(([ai, count]) => (
                <span
                  key={ai}
                  className={`text-xs px-2 py-1 rounded ${AI_PROVIDER_COLORS[ai]}`}
                >
                  {AI_PROVIDER_LABELS[ai]}: {count}
                </span>
              ))}
            </div>

            {/* Default AI */}
            <div className="mt-3">
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                Default AI (fallback)
              </label>
              <select
                value={defaultAI}
                onChange={(e) => setDefaultAI(e.target.value as AIProvider)}
                className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800"
              >
                {Object.entries(AI_PROVIDER_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tasks Preview - Grouped by Phase */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Tasks ({parsedTasks.length} found, {selectedTasks.size} selected)
              </label>
              <div className="flex gap-2">
                <button
                  onClick={handleSelectAll}
                  className="text-xs text-blue-600 hover:text-blue-700"
                >
                  Select All
                </button>
                <button
                  onClick={handleSelectNone}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  Select None
                </button>
              </div>
            </div>

            {parsedTasks.length === 0 ? (
              <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg text-yellow-700 dark:text-yellow-300 text-sm">
                <AlertCircle className="w-4 h-4 inline mr-2" />
                No tasks found in taskPlan. Add tasks to the plan first.
              </div>
            ) : (
              <div className="space-y-4 max-h-80 overflow-y-auto">
                {sortedPhaseNames.map((phase) => {
                  const phaseTasks = tasksByPhase.get(phase) || [];
                  const selectedInPhase = phaseTasks.filter(t => selectedTasks.has(t.index)).length;
                  const allPhaseSelected = selectedInPhase === phaseTasks.length;

                  return (
                    <div key={phase} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                      {/* Phase Header */}
                      <div
                        className="flex items-center gap-3 px-4 py-2 bg-gray-100 dark:bg-gray-800 cursor-pointer"
                        onClick={() => handleTogglePhase(phase)}
                      >
                        <input
                          type="checkbox"
                          checked={allPhaseSelected && phaseTasks.length > 0}
                          onChange={() => handleTogglePhase(phase)}
                          className="w-4 h-4"
                          onClick={(e) => e.stopPropagation()}
                        />
                        <span className="font-medium text-gray-900 dark:text-white">
                          {phase}
                        </span>
                        <span className="text-xs text-gray-500">
                          {selectedInPhase}/{phaseTasks.length} tasks
                        </span>
                        {executionMode === 'phase-parallel' && (
                          <span className="ml-auto flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
                            <Zap className="w-3 h-3" />
                            Parallel
                          </span>
                        )}
                      </div>

                      {/* Phase Tasks */}
                      <div className="divide-y divide-gray-100 dark:divide-gray-800">
                        {phaseTasks.map((task) => {
                          const assignedAI = mergedAssignments.get(task.index) || defaultAI;
                          const analysisInfo = getTaskAnalysisInfo(task.index);

                          return (
                            <div
                              key={task.index}
                              className={`flex items-center gap-3 px-4 py-2 transition-colors ${
                                selectedTasks.has(task.index)
                                  ? 'bg-blue-50/50 dark:bg-blue-900/10'
                                  : 'bg-white dark:bg-gray-900'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={selectedTasks.has(task.index)}
                                onChange={() => handleToggleTask(task.index)}
                                className="w-4 h-4"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-mono text-gray-500">
                                    #{task.index}
                                  </span>
                                  <span className="font-medium text-gray-900 dark:text-white truncate">
                                    {task.title}
                                  </span>
                                  {task.isSequential && (
                                    <span className="text-xs px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded">
                                      seq
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                  <span
                                    className={`text-xs px-2 py-0.5 rounded ${
                                      task.priority === 'critical'
                                        ? 'bg-red-100 text-red-700'
                                        : task.priority === 'high'
                                        ? 'bg-orange-100 text-orange-700'
                                        : task.priority === 'medium'
                                        ? 'bg-yellow-100 text-yellow-700'
                                        : 'bg-gray-100 text-gray-700'
                                    }`}
                                  >
                                    {task.priority}
                                  </span>
                                  {analysisInfo && (
                                    <span className="text-xs px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 rounded">
                                      {CATEGORY_LABELS[analysisInfo.category]}
                                    </span>
                                  )}
                                  {task.tags?.slice(0, 2).map((tag) => (
                                    <span
                                      key={tag}
                                      className="text-xs px-1.5 py-0.5 bg-gray-100 dark:bg-gray-700 rounded"
                                    >
                                      {tag}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <select
                                value={assignedAI}
                                onChange={(e) =>
                                  handleAIChange(task.index, e.target.value as AIProvider)
                                }
                                className={`text-xs px-2 py-1 rounded border-0 ${AI_PROVIDER_COLORS[assignedAI]}`}
                              >
                                {Object.entries(AI_PROVIDER_LABELS).map(([value, label]) => (
                                  <option key={value} value={value}>
                                    {label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Advanced Options */}
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 mb-2"
          >
            {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            Advanced Options
          </button>

          {showAdvanced && (
            <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg mb-4 space-y-4">
              {/* AI Strengths Reference */}
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  AI Provider Strengths:
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(CATEGORY_BEST_AI).slice(0, 8).map(([category, ais]) => (
                    <div key={category} className="flex items-center gap-2">
                      <span className="text-gray-500 w-24">
                        {CATEGORY_LABELS[category as TaskCategory]}:
                      </span>
                      <span className="text-gray-700 dark:text-gray-300">
                        {ais.slice(0, 2).join(', ')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Execution Plan Preview */}
              {executionMode === 'phase-parallel' && (
                <div>
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Execution Plan:
                  </p>
                  <div className="flex items-center gap-2 text-xs">
                    {sortedPhaseNames.map((phase, idx) => (
                      <div key={phase} className="flex items-center gap-2">
                        <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded">
                          {phase} ({(tasksByPhase.get(phase) || []).filter(t => selectedTasks.has(t.index)).length} parallel)
                        </span>
                        {idx < sortedPhaseNames.length - 1 && (
                          <span className="text-gray-400">→</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Raw AI Plan */}
              <div className="text-sm text-gray-600 dark:text-gray-400">
                <p><strong>AI Plan (from plan):</strong></p>
                <pre className="mt-1 p-2 bg-white dark:bg-gray-900 rounded text-xs overflow-x-auto max-h-32">
                  {plan.aiPlan || 'No AI plan defined'}
                </pre>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-red-700 dark:text-red-300 text-sm mb-4">
              <AlertCircle className="w-4 h-4 inline mr-2" />
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50">
          <div className="text-sm text-gray-500">
            {selectedTasks.size} tasks • {sortedPhaseNames.length} phases
          </div>
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
            >
              Cancel
            </button>
            <button
              onClick={() => handleRegister(false)}
              disabled={isRegistering || selectedTasks.size === 0}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isRegistering ? (
                <>
                  <span className="animate-spin">⏳</span>
                  Registering...
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Register to {target === 'kanban' ? 'Kanban' : 'Task Master'}
                </>
              )}
            </button>
            {executionMode !== 'manual' && target === 'kanban' && (
              <button
                onClick={() => handleRegister(true)}
                disabled={isRegistering || selectedTasks.size === 0}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 text-white rounded-lg hover:from-green-600 hover:to-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play className="w-4 h-4" />
                Register & Execute
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
