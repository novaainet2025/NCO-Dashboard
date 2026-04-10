/**
 * TaskItem Component
 * NCO Consensus P1: 통합 작업 항목 컴포넌트
 *
 * StatusBadge + ProgressBar + TaskControls + ErrorDetail 통합
 */

import React from 'react';
import { Globe, ExternalLink } from 'lucide-react';
import { StatusBadge, type TaskStatus } from './StatusBadge';
import { ProgressBar } from './ProgressBar';
import { TaskControls } from './TaskControls';
import { ErrorDetail, type ErrorCategory } from './ErrorDetail';

interface ClassifiedError {
  category: ErrorCategory;
  code: string;
  message: string;
  retryable: boolean;
  suggestedAction: string;
  timestamp: string;
  url?: string;
  statusCode?: number;
}

interface TaskItemProps {
  /** 작업 ID */
  id: string;
  /** 작업 URL */
  url: string;
  /** 작업 상태 */
  status: TaskStatus;
  /** 진행률 (0-100) */
  progress: number;
  /** 현재 단계 */
  phase?: string;
  /** 다운로드된 리소스 수 */
  downloadedResources?: number;
  /** 전체 리소스 수 */
  totalResources?: number;
  /** 다운로드된 바이트 */
  bytesDownloaded?: number;
  /** 다운로드 속도 */
  speed?: number;
  /** 시작 시간 */
  startedAt?: string;
  /** 완료 시간 */
  completedAt?: string;
  /** 저장 경로 */
  saveDir?: string;
  /** 에러 메시지 */
  error?: string;
  /** 분류된 에러 정보 */
  classifiedError?: ClassifiedError;
  /** 썸네일 */
  thumbnail?: string;
  /** 선택 여부 */
  selected?: boolean;
  /** 클릭 핸들러 */
  onClick?: (id: string) => void;
  /** 제어 콜백 */
  onRetry?: (id: string) => Promise<void>;
  onPause?: (id: string) => Promise<void>;
  onResume?: (id: string) => Promise<void>;
  onCancel?: (id: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  onOpenFolder?: (saveDir: string) => void;
  /** 크기 */
  size?: 'compact' | 'normal' | 'expanded';
  className?: string;
}

export const TaskItem = React.memo(function TaskItem({
  id,
  url,
  status,
  progress,
  phase,
  downloadedResources,
  totalResources,
  bytesDownloaded,
  speed,
  startedAt,
  completedAt,
  saveDir,
  error,
  classifiedError,
  thumbnail,
  selected = false,
  onClick,
  onRetry,
  onPause,
  onResume,
  onCancel,
  onDelete,
  onOpenFolder,
  size = 'normal',
  className = '',
}: TaskItemProps) {
  // URL에서 호스트명 추출
  const hostname = (() => {
    try {
      return new URL(url).hostname;
    } catch {
      return url.substring(0, 30);
    }
  })();

  // 실패 여부
  const isFailed = status === 'failed';
  const isRunning = status === 'running';
  const isCompleted = status === 'completed';

  // 에러 카테고리
  const errorCategory = classifiedError?.category;
  const retryable = classifiedError?.retryable ?? true;

  // 크기별 설정
  const sizeConfig = {
    compact: {
      padding: 'p-2',
      gap: 'gap-2',
      thumbnailSize: 'w-12 h-12',
      showDetails: false,
    },
    normal: {
      padding: 'p-3',
      gap: 'gap-3',
      thumbnailSize: 'w-16 h-16',
      showDetails: true,
    },
    expanded: {
      padding: 'p-4',
      gap: 'gap-4',
      thumbnailSize: 'w-20 h-20',
      showDetails: true,
    },
  }[size];

  return (
    <div
      className={`
        ${sizeConfig.padding} rounded-lg border transition-all duration-200
        ${selected
          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
          : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600'
        }
        ${onClick ? 'cursor-pointer' : ''}
        ${className}
      `}
      onClick={() => onClick?.(id)}
    >
      <div className={`flex ${sizeConfig.gap}`}>
        {/* 썸네일 */}
        <div
          className={`
            ${sizeConfig.thumbnailSize} flex-shrink-0 rounded-md overflow-hidden
            bg-gray-100 dark:bg-gray-700 flex items-center justify-center
          `}
        >
          {thumbnail ? (
            <img
              src={thumbnail}
              alt={hostname}
              className="w-full h-full object-cover"
            />
          ) : (
            <Globe className="w-6 h-6 text-gray-400" />
          )}
        </div>

        {/* 메인 콘텐츠 */}
        <div className="flex-1 min-w-0">
          {/* 헤더: URL + 상태 */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-gray-900 dark:text-white truncate">
                  {hostname}
                </span>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="text-gray-400 hover:text-blue-500"
                  title="원본 URL 열기"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              {phase && (
                <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {phase}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <StatusBadge
                status={status}
                size="sm"
                errorCategory={isFailed ? errorCategory : undefined}
              />
              <TaskControls
                taskId={id}
                status={status}
                saveDir={saveDir}
                url={url}
                retryable={retryable}
                onRetry={onRetry}
                onPause={onPause}
                onResume={onResume}
                onCancel={onCancel}
                onDelete={onDelete}
                onOpenFolder={onOpenFolder}
                size="sm"
                layout={size === 'compact' ? 'dropdown' : 'inline'}
              />
            </div>
          </div>

          {/* 진행률 (진행 중일 때만) */}
          {isRunning && (
            <div className="mt-2">
              <ProgressBar
                progress={progress}
                downloadedResources={downloadedResources}
                totalResources={totalResources}
                bytesDownloaded={bytesDownloaded}
                speed={speed}
                startedAt={startedAt}
                phase={phase}
                size="sm"
                showDetails={sizeConfig.showDetails}
              />
            </div>
          )}

          {/* 완료 정보 */}
          {isCompleted && sizeConfig.showDetails && (
            <div className="mt-2 text-xs text-gray-500 dark:text-gray-400 flex items-center gap-3">
              {totalResources !== undefined && (
                <span>{totalResources} 리소스</span>
              )}
              {completedAt && (
                <span>완료: {new Date(completedAt).toLocaleString()}</span>
              )}
            </div>
          )}

          {/* 에러 정보 */}
          {isFailed && (error || classifiedError) && (
            <div className="mt-2">
              <ErrorDetail
                error={error}
                classifiedError={classifiedError}
                onRetry={onRetry ? () => onRetry(id) : undefined}
                mode={size === 'expanded' ? 'card' : 'inline'}
                expandable={size === 'expanded'}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export default TaskItem;
