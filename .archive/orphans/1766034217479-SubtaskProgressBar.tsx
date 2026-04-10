import React from 'react';

interface SubtaskProgressBarProps {
  total: number;
  done: number;
  inProgress?: number;
}

export const SubtaskProgressBar: React.FC<SubtaskProgressBarProps> = ({
  total,
  done,
  inProgress = 0,
}) => {
  if (total === 0) return null;

  const donePercentage = (done / total) * 100;
  const inProgressPercentage = (inProgress / total) * 100;
  const pendingPercentage = 100 - donePercentage - inProgressPercentage;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-400">
        <span className="font-medium">서브태스크 진행 상황</span>
        <span className="font-semibold">
          {done}/{total} 완료 ({Math.round(donePercentage)}%)
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden flex">
        {/* Done */}
        {done > 0 && (
          <div
            className="bg-green-500 dark:bg-green-600 h-full transition-all duration-500 ease-out"
            style={{ width: `${donePercentage}%` }}
            title={`완료: ${done}개`}
          />
        )}

        {/* In Progress */}
        {inProgress > 0 && (
          <div
            className="bg-blue-500 dark:bg-blue-600 h-full transition-all duration-500 ease-out"
            style={{ width: `${inProgressPercentage}%` }}
            title={`진행중: ${inProgress}개`}
          />
        )}

        {/* Pending */}
        {pendingPercentage > 0 && (
          <div
            className="bg-gray-300 dark:bg-gray-600 h-full transition-all duration-500 ease-out"
            style={{ width: `${pendingPercentage}%` }}
            title={`대기: ${total - done - inProgress}개`}
          />
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs">
        {done > 0 && (
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-500 dark:bg-green-600 rounded-sm" />
            <span className="text-gray-600 dark:text-gray-400">완료 {done}개</span>
          </div>
        )}
        {inProgress > 0 && (
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-blue-500 dark:bg-blue-600 rounded-sm" />
            <span className="text-gray-600 dark:text-gray-400">진행중 {inProgress}개</span>
          </div>
        )}
        {total - done - inProgress > 0 && (
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-gray-300 dark:bg-gray-600 rounded-sm" />
            <span className="text-gray-600 dark:text-gray-400">대기 {total - done - inProgress}개</span>
          </div>
        )}
      </div>
    </div>
  );
};
