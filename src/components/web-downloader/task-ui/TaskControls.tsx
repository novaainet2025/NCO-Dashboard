/**
 * TaskControls Component
 * NCO Consensus P1-3: 제어 버튼 (재시도/일시정지/취소)
 */

import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  X,
  Trash2,
  FolderOpen,
  ExternalLink,
  MoreVertical
} from 'lucide-react';
import type { TaskStatus } from './StatusBadge';

import { systemLogger } from '@/lib/logger';
interface TaskControlsProps {
  taskId: string;
  status: TaskStatus;
  url?: string;
  saveDir?: string;
  /** 재시도 가능 여부 (P0 에러 분류 연동) */
  retryable?: boolean;
  /** 일시정지 지원 여부 */
  pauseSupported?: boolean;
  /** 콜백 함수들 */
  onRetry?: (taskId: string) => Promise<void>;
  onPause?: (taskId: string) => Promise<void>;
  onResume?: (taskId: string) => Promise<void>;
  onCancel?: (taskId: string) => Promise<void>;
  onDelete?: (taskId: string) => Promise<void>;
  onOpenFolder?: (saveDir: string) => void;
  onOpenUrl?: (url: string) => void;
  /** 크기 */
  size?: 'sm' | 'md' | 'lg';
  /** 레이아웃 */
  layout?: 'inline' | 'dropdown';
  className?: string;
}

const SIZE_CONFIG = {
  sm: {
    button: 'p-1',
    iconSize: 'w-3.5 h-3.5',
    gap: 'gap-1',
  },
  md: {
    button: 'p-1.5',
    iconSize: 'w-4 h-4',
    gap: 'gap-1.5',
  },
  lg: {
    button: 'p-2',
    iconSize: 'w-5 h-5',
    gap: 'gap-2',
  },
};

export function TaskControls({
  taskId,
  status,
  url,
  saveDir,
  retryable = true,
  pauseSupported = true,
  onRetry,
  onPause,
  onResume,
  onCancel,
  onDelete,
  onOpenFolder,
  onOpenUrl,
  size = 'md',
  layout = 'inline',
  className = '',
}: TaskControlsProps) {
  const [loading, setLoading] = useState<string | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const sizeConfig = SIZE_CONFIG[size];

  // 액션 래퍼 (로딩 상태 관리)
  const handleAction = async (action: string, handler?: (id: string) => Promise<void>) => {
    if (!handler || loading) return;
    setLoading(action);
    try {
      await handler(taskId);
    } catch (error) {
      systemLogger.error(`[TaskControls] ${action} failed:`, error);
    } finally {
      setLoading(null);
    }
  };

  // 버튼 스타일
  const getButtonClass = (variant: 'primary' | 'secondary' | 'danger' | 'success') => {
    const base = `
      ${sizeConfig.button} rounded-md transition-all duration-200
      disabled:opacity-50 disabled:cursor-not-allowed
      focus:outline-none focus:ring-2 focus:ring-offset-1
    `;

    const variants = {
      primary: 'bg-blue-500 hover:bg-blue-600 text-white focus:ring-blue-400',
      secondary: 'bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 focus:ring-gray-400',
      danger: 'bg-red-500 hover:bg-red-600 text-white focus:ring-red-400',
      success: 'bg-green-500 hover:bg-green-600 text-white focus:ring-green-400',
    };

    return `${base} ${variants[variant]}`;
  };

  // 상태별 가용 액션
  const getAvailableActions = () => {
    const actions: React.ReactNode[] = [];

    // 재시도 (failed, cancelled)
    if ((status === 'failed' || status === 'cancelled') && retryable && onRetry) {
      actions.push(
        <button
          key="retry"
          onClick={() => handleAction('retry', onRetry)}
          disabled={loading !== null}
          className={getButtonClass('primary')}
          title="재시도"
        >
          <RotateCcw className={`${sizeConfig.iconSize} ${loading === 'retry' ? 'animate-spin' : ''}`} />
        </button>
      );
    }

    // 일시정지 (running)
    if (status === 'running' && pauseSupported && onPause) {
      actions.push(
        <button
          key="pause"
          onClick={() => handleAction('pause', onPause)}
          disabled={loading !== null}
          className={getButtonClass('secondary')}
          title="일시정지"
        >
          <Pause className={sizeConfig.iconSize} />
        </button>
      );
    }

    // 재개 (paused)
    if (status === 'paused' && onResume) {
      actions.push(
        <button
          key="resume"
          onClick={() => handleAction('resume', onResume)}
          disabled={loading !== null}
          className={getButtonClass('success')}
          title="재개"
        >
          <Play className={sizeConfig.iconSize} />
        </button>
      );
    }

    // 취소 (queued, running, paused)
    if (['queued', 'running', 'paused'].includes(status) && onCancel) {
      actions.push(
        <button
          key="cancel"
          onClick={() => handleAction('cancel', onCancel)}
          disabled={loading !== null}
          className={getButtonClass('danger')}
          title="취소"
        >
          <X className={sizeConfig.iconSize} />
        </button>
      );
    }

    // 삭제 (completed, failed, cancelled)
    if (['completed', 'failed', 'cancelled'].includes(status) && onDelete) {
      actions.push(
        <button
          key="delete"
          onClick={() => handleAction('delete', onDelete)}
          disabled={loading !== null}
          className={getButtonClass('danger')}
          title="삭제"
        >
          <Trash2 className={sizeConfig.iconSize} />
        </button>
      );
    }

    // 폴더 열기 (completed)
    if (status === 'completed' && saveDir && onOpenFolder) {
      actions.push(
        <button
          key="folder"
          onClick={() => onOpenFolder(saveDir)}
          className={getButtonClass('secondary')}
          title="폴더 열기"
        >
          <FolderOpen className={sizeConfig.iconSize} />
        </button>
      );
    }

    // URL 열기
    if (url && onOpenUrl) {
      actions.push(
        <button
          key="url"
          onClick={() => onOpenUrl(url)}
          className={getButtonClass('secondary')}
          title="원본 URL 열기"
        >
          <ExternalLink className={sizeConfig.iconSize} />
        </button>
      );
    }

    return actions;
  };

  const actions = getAvailableActions();

  if (actions.length === 0) return null;

  // 인라인 레이아웃
  if (layout === 'inline') {
    return (
      <div className={`flex items-center ${sizeConfig.gap} ${className}`}>
        {actions}
      </div>
    );
  }

  // 드롭다운 레이아웃
  return (
    <div className={`relative ${className}`}>
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        className={getButtonClass('secondary')}
        title="더보기"
      >
        <MoreVertical className={sizeConfig.iconSize} />
      </button>

      {showDropdown && (
        <>
          {/* 백드롭 */}
          <div
            className="fixed inset-0 z-10"
            onClick={() => setShowDropdown(false)}
          />
          {/* 드롭다운 메뉴 */}
          <div className="absolute right-0 top-full mt-1 z-20 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 min-w-[120px]">
            <div className={`flex flex-col ${sizeConfig.gap} p-2`}>
              {actions}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default TaskControls;
