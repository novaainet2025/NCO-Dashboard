import { useState } from 'react';
import { Brain, Cpu, Zap, TrendingUp, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import type { RoutingRecommendation, TaskType } from '@/types/task-routing';
import type { AIName } from '../../types/app';
import { getAIDisplayName } from '@/lib/utils';

interface SmartTaskRouterProps {
  workspaceId?: string;
  onAISelected?: (ai: AIName, taskDescription: string) => void;
}

// AI 색상 매핑
const AI_COLORS: Record<AIName, { bg: string; text: string; border: string; ring: string }> = {
  gemini: {
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-300 dark:border-blue-700',
    ring: 'ring-blue-500'
  },
  'gemini-api': {
    bg: 'bg-blue-50 dark:bg-blue-900/20',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-300 dark:border-blue-700',
    ring: 'ring-blue-500'
  },
  codex: {
    bg: 'bg-green-50 dark:bg-green-900/20',
    text: 'text-green-700 dark:text-green-300',
    border: 'border-green-300 dark:border-green-700',
    ring: 'ring-green-500'
  },
  ollama: {
    bg: 'bg-yellow-50 dark:bg-yellow-900/20',
    text: 'text-yellow-700 dark:text-yellow-300',
    border: 'border-yellow-300 dark:border-yellow-700',
    ring: 'ring-yellow-500'
  },
  'claude-code': {
    bg: 'bg-orange-50 dark:bg-orange-900/20',
    text: 'text-orange-700 dark:text-orange-300',
    border: 'border-orange-300 dark:border-orange-700',
    ring: 'ring-orange-500'
  },
  'cursor-agent': {
    bg: 'bg-cyan-50 dark:bg-cyan-900/20',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-300 dark:border-cyan-700',
    ring: 'ring-cyan-500'
  },
  copilot: {
    bg: 'bg-indigo-50 dark:bg-indigo-900/20',
    text: 'text-indigo-700 dark:text-indigo-300',
    border: 'border-indigo-300 dark:border-indigo-700',
    ring: 'ring-indigo-500'
  },
  aider: {
    bg: 'bg-purple-50 dark:bg-purple-900/20',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-300 dark:border-purple-700',
    ring: 'ring-purple-500'
  },
  'message-monitor': {
    bg: 'bg-pink-50 dark:bg-pink-900/20',
    text: 'text-pink-700 dark:text-pink-300',
    border: 'border-pink-300 dark:border-pink-700',
    ring: 'ring-pink-500'
  },
  'task-master': {
    bg: 'bg-purple-50 dark:bg-purple-900/20',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-300 dark:border-purple-700',
    ring: 'ring-purple-500'
  },
  opencode: {
    bg: 'bg-gradient-to-r from-purple-500 to-blue-500',
    text: 'text-white',
    border: 'border-purple-500',
    ring: 'ring-purple-500'
  },
};

// Task Type 한글 매핑
const TASK_TYPE_LABELS: Record<TaskType, string> = {
  code_generation: '코드 생성',
  bug_analysis: '버그 분석',
  refactoring: '리팩토링',
  code_review: '코드 리뷰',
  documentation: '문서화',
  architecture_design: '아키텍처 설계',
  performance_optimization: '성능 최적화',
  quick_scan: '빠른 스캔'
};

interface SpecializationMatrix {
  [taskType: string]: {
    [aiName: string]: number;
  };
}

export function SmartTaskRouter({ workspaceId = 'nco', onAISelected }: SmartTaskRouterProps) {
  const [taskDescription, setTaskDescription] = useState('');
  const [recommendation, setRecommendation] = useState<RoutingRecommendation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showMatrix, setShowMatrix] = useState(false);
  const [matrix, setMatrix] = useState<SpecializationMatrix | null>(null);
  const [editingScore, setEditingScore] = useState<{ taskType: string; ai: string } | null>(null);
  const [newScore, setNewScore] = useState('');
  const [collaborating, setCollaborating] = useState(false);

  const getRoutingRecommendation = async () => {
    if (!taskDescription.trim()) {
      setError('작업 설명을 입력해주세요');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/tasks/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task_description: taskDescription,
          workspace_id: workspaceId
        })
      });

      if (!response.ok) {
        throw new Error('라우팅 추천 요청 실패');
      }

      const data: RoutingRecommendation = await response.json();
      setRecommendation(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '알 수 없는 오류');
    } finally {
      setLoading(false);
    }
  };

  const handleAssignTask = () => {
    if (recommendation && onAISelected) {
      onAISelected(recommendation.recommended_ai, taskDescription);
    }
  };

  const loadSpecializationMatrix = async () => {
    try {
      const response = await fetch('/api/tasks/specialization');
      if (!response.ok) throw new Error('Failed to load matrix');
      const data = await response.json();
      setMatrix(data.matrix);
      setShowMatrix(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : '매트릭스 로드 실패');
    }
  };

  const updateScore = async (taskType: string, ai: string, score: number) => {
    try {
      const response = await fetch('/api/tasks/specialization', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task_type: taskType, ai_name: ai, score }),
      });
      if (!response.ok) throw new Error('점수 업데이트 실패');
      await loadSpecializationMatrix();
      setEditingScore(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '점수 업데이트 실패');
    }
  };

  const handleParallelCollaborate = async () => {
    if (!taskDescription.trim()) {
      setError('작업 설명을 입력해주세요');
      return;
    }
    try {
      setCollaborating(true);
      const response = await fetch('/api/tasks/collaborate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task_description: taskDescription,
          workspace_id: workspaceId,
        }),
      });
      if (!response.ok) throw new Error('병렬 협업 시작 실패');
      const result = await response.json();
      setError(null);
      alert(`병렬 협업 시작: ${result.task_ids.length}개 작업 생성됨`);
    } catch (err) {
      setError(err instanceof Error ? err.message : '협업 실패');
    } finally {
      setCollaborating(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-green-600 dark:text-green-400';
    if (score >= 50) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getScoreWidth = (score: number) => {
    return Math.min(100, Math.max(0, score));
  };

  return (
    <div className="space-y-6">
      {/* Input Section */}
      <div className="bg-card border rounded-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <Brain className="h-6 w-6 text-primary" />
          <h3 className="text-xl font-semibold">스마트 작업 라우터</h3>
        </div>

        <p className="text-sm text-muted-foreground mb-4">
          작업 설명을 입력하면 가장 적합한 AI를 추천해드립니다.
          전문성, 현재 작업량, 성능 점수를 고려한 최적의 배정을 제공합니다.
        </p>

        <div className="space-y-4">
          <div>
            <label htmlFor="task-description" className="block text-sm font-medium mb-2">
              작업 설명
            </label>
            <textarea
              id="task-description"
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
              placeholder="예: Implement authentication system with JWT tokens"
              className="w-full h-32 px-4 py-3 border rounded-lg resize-none focus:ring-2 focus:ring-primary focus:border-transparent bg-background"
              disabled={loading}
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={getRoutingRecommendation}
              disabled={loading || !taskDescription.trim()}
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  분석 중...
                </>
              ) : (
                <>
                  <Zap className="h-5 w-5" />
                  최적 AI 추천받기
                </>
              )}
            </button>
            <button
              onClick={handleParallelCollaborate}
              disabled={collaborating || !taskDescription.trim()}
              className="px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {collaborating ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                '병렬 협업'
              )}
            </button>
            <button
              onClick={loadSpecializationMatrix}
              className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
            >
              매트릭스
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <span className="text-sm font-medium">{error}</span>
            </div>
          </div>
        )}
      </div>

      {/* Recommendation Section */}
      {recommendation && (
        <div className="bg-card border rounded-lg overflow-hidden">
          {/* Header */}
          <div className={`p-6 border-b ${AI_COLORS[recommendation.recommended_ai].bg} ${AI_COLORS[recommendation.recommended_ai].border}`}>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <CheckCircle2 className={`h-6 w-6 ${AI_COLORS[recommendation.recommended_ai].text}`} />
                  <h4 className="text-lg font-semibold">추천 AI</h4>
                </div>
                <div className={`text-3xl font-bold ${AI_COLORS[recommendation.recommended_ai].text} mb-3`}>
                  {recommendation.recommended_ai.toUpperCase()}
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-sm text-muted-foreground">작업 유형:</span>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${AI_COLORS[recommendation.recommended_ai].bg} ${AI_COLORS[recommendation.recommended_ai].text} border ${AI_COLORS[recommendation.recommended_ai].border}`}>
                    {TASK_TYPE_LABELS[recommendation.task_type]}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {recommendation.reasoning}
                </p>
              </div>

              {onAISelected && (
                <button
                  onClick={handleAssignTask}
                  className={`ml-4 flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all ${AI_COLORS[recommendation.recommended_ai].bg} ${AI_COLORS[recommendation.recommended_ai].text} border-2 ${AI_COLORS[recommendation.recommended_ai].border} hover:ring-4 ${AI_COLORS[recommendation.recommended_ai].ring} hover:ring-opacity-20`}
                >
                  <Cpu className="h-5 w-5" />
                  작업 할당
                </button>
              )}
            </div>
          </div>

          {/* Scores Comparison */}
          <div className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="h-5 w-5 text-muted-foreground" />
              <h5 className="font-semibold">AI 점수 비교</h5>
            </div>

            <div className="space-y-4">
              {(Object.keys(recommendation.scores) as AIName[]).map((ai) => {
                const score = recommendation.scores[ai];
                const isRecommended = ai === recommendation.recommended_ai;
                const colors = AI_COLORS[ai];

                return (
                  <div
                    key={ai}
                    className={`p-4 border-2 rounded-lg transition-all ${
                      isRecommended
                        ? `${colors.border} ${colors.bg} ring-4 ${colors.ring} ring-opacity-20`
                        : 'border-gray-200 dark:border-border'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <span className={`text-sm font-bold uppercase ${isRecommended ? colors.text : 'text-muted-foreground'}`}>
                          {getAIDisplayName(ai)}
                        </span>
                        {isRecommended && (
                          <span className="px-2 py-0.5 bg-green-500 text-white text-xs font-bold rounded-full">
                            추천
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`text-lg font-bold ${getScoreColor(score)}`}>
                          {score.toFixed(1)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          대기: {recommendation.workloads[ai]}개
                        </span>
                      </div>
                    </div>

                    {/* Score Bar */}
                    <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          isRecommended
                            ? `bg-gradient-to-r ${colors.text.replace('text-', 'from-').replace(' dark:', ' to-')}`
                            : 'bg-gray-400 dark:bg-gray-600'
                        }`}
                        style={{ width: `${getScoreWidth(score)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Score Breakdown */}
            <div className="mt-6 p-4 bg-muted/50 rounded-lg">
              <h6 className="text-sm font-semibold mb-3">점수 계산 방식</h6>
              <div className="grid grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-muted-foreground mb-1">전문성</div>
                  <div className="font-bold">40%</div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-1">작업량</div>
                  <div className="font-bold">30%</div>
                </div>
                <div>
                  <div className="text-muted-foreground mb-1">성능</div>
                  <div className="font-bold">30%</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Specialization Matrix */}
      {showMatrix && matrix && (
        <div className="bg-card border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold">전문성 매트릭스</h3>
            <button
              onClick={() => setShowMatrix(false)}
              className="px-3 py-1 text-sm text-muted-foreground hover:text-foreground"
            >
              닫기
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">작업 유형</th>
                  {(['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'] as AIName[]).map((ai) => (
                    <th key={ai} className="text-center p-2 min-w-[100px]">
                      {getAIDisplayName(ai).toUpperCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Object.entries(matrix).map(([taskType, scores]) => (
                  <tr key={taskType} className="border-b hover:bg-muted/50">
                    <td className="p-2 font-medium">{TASK_TYPE_LABELS[taskType as TaskType] || taskType}</td>
                    {(['claude-code', 'gemini', 'gemini-api', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'] as AIName[]).map((ai) => {
                      const score = scores[ai] || 0;
                      const isEditing = editingScore?.taskType === taskType && editingScore?.ai === ai;
                      return (
                        <td key={ai} className="p-2 text-center">
                          {isEditing ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                max="1"
                                step="0.01"
                                value={newScore}
                                onChange={(e) => setNewScore(e.target.value)}
                                className="w-16 px-2 py-1 border rounded"
                                autoFocus
                              />
                              <button
                                onClick={() => updateScore(taskType, ai, parseFloat(newScore))}
                                className="px-2 py-1 bg-green-600 text-white rounded text-xs"
                              >
                                ✓
                              </button>
                              <button
                                onClick={() => setEditingScore(null)}
                                className="px-2 py-1 bg-red-600 text-white rounded text-xs"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingScore({ taskType, ai });
                                setNewScore(score.toString());
                              }}
                              className="w-full px-2 py-1 hover:bg-muted rounded"
                            >
                              {(score * 100).toFixed(0)}%
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
