import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { useSubtasks } from '../../hooks/useSubtasks';
import { useDependencies } from '../../hooks/useDependencies';
import { useTags, useTaskTags } from '../../hooks/useTags';
import { SubtaskList } from './SubtaskList';
import { ExpandTaskButton } from './ExpandTaskButton';
import { SubtaskProgressBar } from './SubtaskProgressBar';
import { TagSelector } from './TagSelector';
import { DiffViewer } from '../DiffViewer';

interface TaskDetailModalV2Props {
  task: any;
  onClose: () => void;
  onRefresh?: () => void;
}

type TabType = 'details' | 'subtasks' | 'dependencies' | 'tags' | 'ai-thoughts' | 'file-changes';

export const TaskDetailModalV2: React.FC<TaskDetailModalV2Props> = ({
  task,
  onClose,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('details');
  const [showDiffViewer, setShowDiffViewer] = useState(false);
  const [fileChangesCount, setFileChangesCount] = useState(0);

  // Hooks
  const {
    subtasks,
    loading: subtasksLoading,
    error: subtasksError,
    refresh: refreshSubtasks,
    updateSubtask,
    deleteSubtask,
    executeSubtask,
  } = useSubtasks(task?.id);

  const {
    dependencies,
    dependents,
    loading: depsLoading,
    addDependency,
    removeDependency,
  } = useDependencies(task?.id);

  const { tags: allTags } = useTags();
  const {
    taskTags,
    addTag,
    removeTag,
    refresh: refreshTags,
  } = useTaskTags(task?.id);

  // Fetch file changes count
  useEffect(() => {
    if (task?.id) {
      fetchFileChangesCount();
    }
  }, [task?.id]);

  const fetchFileChangesCount = async () => {
    try {
      const response = await fetch(`/api/file-tree/changes/${task.id}`);
      const data = await response.json();
      if (data.success) {
        setFileChangesCount(data.count || 0);
      }
    } catch (err) {
      console.error('Error fetching file changes count:', err);
    }
  };

  if (!task) return null;

  const getStatusColor = () => {
    switch (task.status) {
      case 'done':
        return 'text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20';
      case 'in-progress':
        return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20';
      case 'blocked':
        return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20';
      default:
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-700';
    }
  };

  const getPriorityColor = () => {
    switch (task.priority) {
      case 'critical':
        return 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20';
      case 'high':
        return 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20';
      case 'medium':
        return 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20';
      default:
        return 'text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-700';
    }
  };

  const tabClasses = (tabName: TabType) => {
    const isActive = activeTab === tabName;
    return `px-6 py-3 font-medium text-sm transition-colors border-b-2 ${
      isActive
        ? 'text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400'
        : 'text-gray-500 dark:text-gray-400 border-transparent hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600'
    }`;
  };

  const subtasksDone = subtasks.filter(s => s.status === 'done').length;
  const subtasksInProgress = subtasks.filter(s => s.status === 'in-progress').length;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-lg max-w-6xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-200 dark:border-gray-700">
        {/* Header */}
        <div className="flex-shrink-0 border-b border-gray-200 dark:border-gray-700 p-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{task.title}</h2>
              <div className="flex items-center gap-2 mt-3">
                <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getStatusColor()}`}>
                  {task.status?.toUpperCase() || 'UNKNOWN'}
                </span>
                <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getPriorityColor()}`}>
                  {task.priority?.toUpperCase() || 'NONE'}
                </span>
                {task.workspace && (
                  <span className="px-3 py-1 text-xs bg-purple-100 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 rounded-full">
                    📁 {task.workspace}
                  </span>
                )}
                {task.assignedAI && (
                  <span className="px-3 py-1 text-xs bg-indigo-100 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 rounded-full">
                    🤖 {task.assignedAI}
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="ml-4 p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors"
              title="닫기"
            >
              <X className="w-6 h-6 text-gray-600 dark:text-gray-300" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex-shrink-0 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800">
          <div className="flex">
            <button
              onClick={() => setActiveTab('details')}
              className={tabClasses('details')}
            >
              📋 상세정보
            </button>
            <button
              onClick={() => setActiveTab('subtasks')}
              className={tabClasses('subtasks')}
            >
              📦 서브태스크 ({subtasks.length})
            </button>
            <button
              onClick={() => setActiveTab('dependencies')}
              className={tabClasses('dependencies')}
            >
              🔗 의존성 ({dependencies.length + dependents.length})
            </button>
            <button
              onClick={() => setActiveTab('tags')}
              className={tabClasses('tags')}
            >
              🏷️ 태그 ({taskTags.length})
            </button>
            <button
              onClick={() => setActiveTab('ai-thoughts')}
              className={tabClasses('ai-thoughts')}
            >
              💭 AI 생각 & 의견
            </button>
            <button
              onClick={() => setActiveTab('file-changes')}
              className={tabClasses('file-changes')}
            >
              📝 파일 변경 ({fileChangesCount})
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-white dark:bg-gray-900">
          {/* Details Tab */}
          {activeTab === 'details' && (
            <div className="space-y-6">
              {/* Description / Prompt */}
              {(task.description || task.prompt) && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                    {task.prompt ? '프롬프트 (Prompt)' : '설명'}
                  </h3>
                  <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-gray-50 dark:bg-gray-800 p-4 rounded-md border border-gray-200 dark:border-gray-700">
                    {task.prompt || task.description}
                  </p>
                </div>
              )}

              {/* Response (NCO Task) */}
              {task.response && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">응답 (Response)</h3>
                  <div className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-green-50 dark:bg-green-900/20 p-4 rounded-md border border-green-200 dark:border-green-700 max-h-96 overflow-y-auto">
                    {task.response}
                  </div>
                </div>
              )}

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-md border border-gray-200 dark:border-gray-700">
                  <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">생성일</div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {new Date(task.createdAt).toLocaleDateString()}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {new Date(task.createdAt).toLocaleTimeString()}
                  </p>
                </div>

                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-md border border-gray-200 dark:border-gray-700">
                  <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">할당 AI</div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {task.assignedAI || 'None'}
                  </p>
                </div>

                <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-md border border-gray-200 dark:border-gray-700">
                  <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">작업 공간</div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {task.workspace || 'None'}
                  </p>
                </div>

                {task.group_id && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-md border border-gray-200 dark:border-gray-700">
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">그룹</div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                      {task.group_id}
                    </p>
                  </div>
                )}

                {/* Execution Time (NCO Task) */}
                {task.executionTime && (
                  <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-md border border-gray-200 dark:border-gray-700">
                    <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">실행 시간</div>
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">
                      {task.executionTime >= 1000
                        ? `${(task.executionTime / 1000).toFixed(2)}s`
                        : `${task.executionTime}ms`}
                    </p>
                  </div>
                )}
              </div>

              {/* Quick Stats if has subtasks */}
              {subtasks.length > 0 && (
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-300 mb-3">진행 현황</h4>
                  <SubtaskProgressBar
                    total={subtasks.length}
                    done={subtasksDone}
                    inProgress={subtasksInProgress}
                  />
                </div>
              )}
            </div>
          )}

          {/* Subtasks Tab */}
          {activeTab === 'subtasks' && (
            <div className="space-y-6">
              {/* Expand Button - Always show, but highlight when no subtasks */}
              <div className={subtasks.length === 0 ? '' : 'opacity-75'}>
                <ExpandTaskButton
                  taskId={task.id}
                  onExpanded={() => {
                    refreshSubtasks();
                    onRefresh?.();
                  }}
                />
              </div>

              {/* Progress Bar */}
              {subtasks.length > 0 && (
                <SubtaskProgressBar
                  total={subtasks.length}
                  done={subtasksDone}
                  inProgress={subtasksInProgress}
                />
              )}

              {/* Loading State */}
              {subtasksLoading && (
                <div className="text-center py-8">
                  <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto" />
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">서브태스크 로딩 중...</p>
                </div>
              )}

              {/* Error State */}
              {subtasksError && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                  <p className="text-sm text-red-700 dark:text-red-300">{subtasksError}</p>
                </div>
              )}

              {/* Subtasks List */}
              {!subtasksLoading && !subtasksError && (
                <SubtaskList
                  subtasks={subtasks}
                  onStatusChange={async (subtaskId, status) => {
                    await updateSubtask(subtaskId, { status });
                    onRefresh?.();
                  }}
                  onExecute={async (subtaskId) => {
                    await executeSubtask(subtaskId);
                    onRefresh?.();
                  }}
                  onDelete={async (subtaskId) => {
                    await deleteSubtask(subtaskId);
                    onRefresh?.();
                  }}
                />
              )}
            </div>
          )}

          {/* Dependencies Tab */}
          {activeTab === 'dependencies' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Dependencies (이 태스크가 의존하는 것) */}
                <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-5">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-orange-600 dark:text-orange-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    의존하는 태스크
                  </h3>
                  {depsLoading ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">로딩 중...</p>
                  ) : dependencies.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">의존성 없음</p>
                  ) : (
                    <div className="space-y-2">
                      {dependencies.map((depId) => (
                        <div key={depId} className="flex items-center justify-between bg-white dark:bg-gray-900 p-3 rounded border border-gray-300 dark:border-gray-600">
                          <span className="text-sm font-mono text-gray-700 dark:text-gray-300">{depId}</span>
                          <button
                            onClick={async () => {
                              if (confirm('이 의존성을 제거하시겠습니까?')) {
                                await removeDependency(depId);
                              }
                            }}
                            className="text-xs text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300"
                          >
                            제거
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Dependents (이 태스크에 의존하는 것) */}
                <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-5">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                    이 태스크에 의존하는 태스크
                  </h3>
                  {depsLoading ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">로딩 중...</p>
                  ) : dependents.length === 0 ? (
                    <p className="text-sm text-gray-500 dark:text-gray-400">없음</p>
                  ) : (
                    <div className="space-y-2">
                      {dependents.map((depId) => (
                        <div key={depId} className="bg-white dark:bg-gray-900 p-3 rounded border border-gray-300 dark:border-gray-600">
                          <span className="text-sm font-mono text-gray-700 dark:text-gray-300">{depId}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Add Dependency Section */}
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-5">
                <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-300 mb-3">의존성 추가</h4>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="의존할 태스크 ID 입력..."
                    id="dep-input"
                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  />
                  <button
                    onClick={async () => {
                      const input = document.getElementById('dep-input') as HTMLInputElement;
                      const depId = input.value.trim();
                      if (!depId) return;
                      try {
                        await addDependency(depId);
                        input.value = '';
                        alert('의존성이 추가되었습니다');
                      } catch (err) {
                        alert('의존성 추가 실패: ' + (err instanceof Error ? err.message : '알 수 없는 오류'));
                      }
                    }}
                    className="px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600"
                  >
                    추가
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tags Tab */}
          {activeTab === 'tags' && (
            <div>
              <TagSelector
                taskTags={taskTags}
                allTags={allTags}
                onAddTag={async (tag) => {
                  await addTag(tag);
                  refreshTags();
                  onRefresh?.();
                }}
                onRemoveTag={async (tag) => {
                  await removeTag(tag);
                  refreshTags();
                  onRefresh?.();
                }}
              />
            </div>
          )}

          {/* AI Thoughts Tab */}
          {activeTab === 'ai-thoughts' && (
            <AITransparencyPanel taskId={task.id} task={task} />
          )}

          {/* File Changes Tab */}
          {activeTab === 'file-changes' && (
            <div className="space-y-4">
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <p className="text-sm text-blue-900 dark:text-blue-300">
                  📝 AI가 수정한 파일들을 확인하고 변경사항을 적용하거나 되돌릴 수 있습니다.
                </p>
              </div>

              {fileChangesCount === 0 ? (
                <div className="text-center py-12 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
                  <p className="text-gray-500 dark:text-gray-400">
                    아직 파일 변경사항이 없습니다.
                  </p>
                </div>
              ) : (
                <button
                  onClick={() => setShowDiffViewer(true)}
                  className="w-full px-6 py-4 bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors font-semibold text-lg"
                >
                  📊 Diff 뷰어 열기 ({fileChangesCount}개 파일)
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Diff Viewer Modal */}
      {showDiffViewer && (
        <DiffViewer
          taskId={task.id}
          onClose={() => {
            setShowDiffViewer(false);
            fetchFileChangesCount();
          }}
        />
      )}
    </div>
  );
};

// AI Transparency Panel Component
interface AITransparencyPanelProps {
  taskId: string;
  task: any;
}

const AITransparencyPanel: React.FC<AITransparencyPanelProps> = ({ taskId, task }) => {
  const [aiThoughts, setAiThoughts] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAITransparency();
  }, [taskId]);

  const fetchAITransparency = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/task-master/tasks/${taskId}/ai-transparency`);
      const data = await response.json();
      if (data.success) {
        setAiThoughts(data.transparency);
      } else {
        setError(data.error || 'Failed to fetch AI transparency data');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto" />
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">AI 투명성 데이터 로딩 중...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
      </div>
    );
  }

  const thoughts = aiThoughts || {
    reasoning: task.reasoning || task.ai_thoughts || '',
    opinions: task.ai_opinions || '',
    thought_process: task.thought_process || '',
    confidence: task.confidence || '',
    alternative_approaches: task.alternative_approaches || '',
    concerns: task.concerns || '',
  };

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <p className="text-sm text-blue-900 dark:text-blue-300">
          💡 AI가 작업을 수행할 때의 생각과 의견을 확인할 수 있습니다. 이를 통해 AI의 의사결정 과정을 투명하게 이해할 수 있습니다.
        </p>
      </div>

      {/* Reasoning */}
      {thoughts.reasoning && (
        <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-5">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            🧠 추론 과정 (Reasoning)
          </h3>
          <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-white dark:bg-gray-900 p-4 rounded-md border border-gray-200 dark:border-gray-700">
            {thoughts.reasoning}
          </p>
        </div>
      )}

      {/* Opinions */}
      {thoughts.opinions && (
        <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-5">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            💬 의견 (Opinions)
          </h3>
          <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-white dark:bg-gray-900 p-4 rounded-md border border-gray-200 dark:border-gray-700">
            {thoughts.opinions}
          </p>
        </div>
      )}

      {/* Thought Process */}
      {thoughts.thought_process && (
        <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-5">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            🔄 사고 과정 (Thought Process)
          </h3>
          <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-white dark:bg-gray-900 p-4 rounded-md border border-gray-200 dark:border-gray-700">
            {thoughts.thought_process}
          </p>
        </div>
      )}

      {/* Confidence */}
      {thoughts.confidence && (
        <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-5">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            📊 신뢰도 (Confidence)
          </h3>
          <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-white dark:bg-gray-900 p-4 rounded-md border border-gray-200 dark:border-gray-700">
            {thoughts.confidence}
          </p>
        </div>
      )}

      {/* Alternative Approaches */}
      {thoughts.alternative_approaches && (
        <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-5">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            🔀 대안적 접근 방법 (Alternative Approaches)
          </h3>
          <p className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-white dark:bg-gray-900 p-4 rounded-md border border-gray-200 dark:border-gray-700">
            {thoughts.alternative_approaches}
          </p>
        </div>
      )}

      {/* Concerns */}
      {thoughts.concerns && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-5">
          <h3 className="text-lg font-semibold text-yellow-900 dark:text-yellow-300 mb-3 flex items-center gap-2">
            ⚠️ 우려사항 (Concerns)
          </h3>
          <p className="text-yellow-800 dark:text-yellow-200 whitespace-pre-wrap bg-white dark:bg-gray-900 p-4 rounded-md border border-yellow-200 dark:border-yellow-800">
            {thoughts.concerns}
          </p>
        </div>
      )}

      {/* Empty State */}
      {!thoughts.reasoning && !thoughts.opinions && !thoughts.thought_process && !thoughts.confidence && !thoughts.alternative_approaches && !thoughts.concerns && (
        <div className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-8 text-center">
          <p className="text-gray-500 dark:text-gray-400">
            아직 AI의 생각과 의견이 기록되지 않았습니다.
            <br />
            AI가 작업을 수행하면 여기에 표시됩니다.
          </p>
        </div>
      )}

      <button
        onClick={fetchAITransparency}
        className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
      >
        🔄 새로고침
      </button>
    </div>
  );
};
