import React from 'react';
import type { Subtask } from '../../types/app';

interface SubtaskListProps {
  subtasks: Subtask[];
  onStatusChange: (subtaskId: string, status: string) => Promise<void>;
  onExecute: (subtaskId: string) => Promise<void>;
  onDelete: (subtaskId: string) => Promise<void>;
}

export const SubtaskList: React.FC<SubtaskListProps> = ({
  subtasks,
  onStatusChange,
  onExecute,
  onDelete,
}) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'done':
        return 'bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-300 border-green-200 dark:border-green-800';
      case 'in-progress':
        return 'bg-blue-100 dark:bg-blue-900/20 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'blocked':
        return 'bg-red-100 dark:bg-red-900/20 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800';
      default:
        return 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-600';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical':
        return 'text-red-600 dark:text-red-400';
      case 'high':
        return 'text-orange-600 dark:text-orange-400';
      case 'medium':
        return 'text-yellow-600 dark:text-yellow-400';
      default:
        return 'text-gray-600 dark:text-gray-400';
    }
  };

  if (subtasks.length === 0) {
    return (
      <div className="text-center py-12 bg-gray-50 dark:bg-gray-800 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600">
        <svg className="mx-auto h-12 w-12 text-gray-400 dark:text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">서브태스크가 없습니다</p>
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-500">"AI 확장" 버튼을 클릭하여 자동으로 생성하세요</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {subtasks.map((subtask, index) => (
        <div
          key={subtask.id}
          className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:shadow-md transition-shadow bg-white dark:bg-gray-800"
        >
          <div className="flex items-start justify-between gap-4">
            {/* Left side - Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-3 mb-2">
                <span className="flex-shrink-0 text-gray-400 dark:text-gray-500 text-sm font-medium">
                  #{index + 1}
                </span>
                <h4 className="font-medium text-gray-900 dark:text-white truncate">
                  {subtask.title}
                </h4>
                <span className={`flex-shrink-0 px-2 py-1 text-xs rounded border ${getStatusColor(subtask.status)}`}>
                  {subtask.status}
                </span>
                {subtask.priority && (
                  <span className={`flex-shrink-0 text-xs font-medium ${getPriorityColor(subtask.priority)}`}>
                    {subtask.priority}
                  </span>
                )}
              </div>

              {subtask.description && (
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                  {subtask.description}
                </p>
              )}

              {subtask.assigned_ai && (
                <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                  <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" />
                  </svg>
                  <span>{subtask.assigned_ai}</span>
                </div>
              )}
            </div>

            {/* Right side - Actions */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <select
                value={subtask.status}
                onChange={(e) => onStatusChange(subtask.id, e.target.value)}
                className="text-xs border border-gray-300 dark:border-gray-600 rounded px-2 py-1 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="pending">대기</option>
                <option value="in-progress">진행중</option>
                <option value="done">완료</option>
                <option value="blocked">차단됨</option>
              </select>

              <button
                onClick={() => onExecute(subtask.id)}
                className="px-3 py-1 text-xs bg-blue-600 dark:bg-blue-500 text-white rounded hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
                title="서브태스크 실행"
              >
                실행
              </button>

              <button
                onClick={() => {
                  if (confirm('이 서브태스크를 삭제하시겠습니까?')) {
                    onDelete(subtask.id);
                  }
                }}
                className="px-3 py-1 text-xs bg-red-600 dark:bg-red-500 text-white rounded hover:bg-red-700 dark:hover:bg-red-600 transition-colors"
                title="서브태스크 삭제"
              >
                삭제
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
