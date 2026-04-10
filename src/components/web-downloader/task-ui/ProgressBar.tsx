/**
 * ProgressBar Component
 * NCO Consensus P1-2: 진행률 표시 (%, 속도, ETA)
 */

import React, { useMemo } from 'react';
import { Download, Clock, Zap } from 'lucide-react';

interface ProgressBarProps {
  /** 진행률 (0-100) */
  progress: number;
  /** 다운로드된 바이트 수 */
  bytesDownloaded?: number;
  /** 전체 바이트 수 (알 수 있는 경우) */
  totalBytes?: number;
  /** 다운로드된 리소스 수 */
  downloadedResources?: number;
  /** 전체 리소스 수 */
  totalResources?: number;
  /** 다운로드 속도 (bytes/second) */
  speed?: number;
  /** 예상 완료 시간 (초) */
  eta?: number;
  /** 시작 시간 (ISO string) */
  startedAt?: string;
  /** 현재 단계/페이즈 */
  phase?: string;
  /** 크기 */
  size?: 'sm' | 'md' | 'lg';
  /** 상세 정보 표시 여부 */
  showDetails?: boolean;
  className?: string;
}

// 바이트 포맷팅
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// 속도 포맷팅
function formatSpeed(bytesPerSecond: number): string {
  if (bytesPerSecond === 0) return '0 B/s';
  return formatBytes(bytesPerSecond) + '/s';
}

// ETA 포맷팅
function formatEta(seconds: number): string {
  if (!seconds || seconds <= 0 || !isFinite(seconds)) return '--:--';

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

// 경과 시간 계산
function getElapsedTime(startedAt: string): string {
  const start = new Date(startedAt).getTime();
  const now = Date.now();
  const seconds = Math.floor((now - start) / 1000);
  return formatEta(seconds);
}

const SIZE_CONFIG = {
  sm: {
    barHeight: 'h-1.5',
    fontSize: 'text-xs',
    iconSize: 'w-3 h-3',
    padding: 'p-2',
  },
  md: {
    barHeight: 'h-2',
    fontSize: 'text-sm',
    iconSize: 'w-4 h-4',
    padding: 'p-3',
  },
  lg: {
    barHeight: 'h-3',
    fontSize: 'text-base',
    iconSize: 'w-5 h-5',
    padding: 'p-4',
  },
};

export function ProgressBar({
  progress,
  bytesDownloaded = 0,
  totalBytes,
  downloadedResources = 0,
  totalResources = 0,
  speed = 0,
  eta,
  startedAt,
  phase,
  size = 'md',
  showDetails = true,
  className = '',
}: ProgressBarProps) {
  const sizeConfig = SIZE_CONFIG[size];

  // 안전한 progress 값
  const safeProgress = Math.min(100, Math.max(0, progress || 0));

  // ETA 계산 (속도 기반)
  const calculatedEta = useMemo(() => {
    if (eta !== undefined) return eta;
    if (!speed || !totalBytes || !bytesDownloaded) return undefined;
    const remainingBytes = totalBytes - bytesDownloaded;
    if (remainingBytes <= 0 || speed <= 0) return undefined;
    return remainingBytes / speed;
  }, [eta, speed, totalBytes, bytesDownloaded]);

  // 프로그레스 바 색상
  const getProgressColor = () => {
    if (safeProgress >= 100) return 'bg-green-500';
    if (safeProgress >= 75) return 'bg-blue-500';
    if (safeProgress >= 50) return 'bg-blue-400';
    if (safeProgress >= 25) return 'bg-blue-300';
    return 'bg-blue-200';
  };

  return (
    <div className={`${className}`}>
      {/* 진행률 바 */}
      <div className="relative">
        <div className={`w-full ${sizeConfig.barHeight} bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden`}>
          <div
            className={`${sizeConfig.barHeight} ${getProgressColor()} transition-all duration-300 ease-out`}
            style={{ width: `${safeProgress}%` }}
          />
        </div>

        {/* 진행률 퍼센트 (오버레이) */}
        <span className={`absolute right-0 -top-5 ${sizeConfig.fontSize} font-medium text-gray-700 dark:text-gray-300`}>
          {safeProgress.toFixed(1)}%
        </span>
      </div>

      {/* 상세 정보 */}
      {showDetails && (
        <div className={`mt-2 flex flex-wrap gap-3 ${sizeConfig.fontSize} text-gray-500 dark:text-gray-400`}>
          {/* 리소스 카운트 */}
          {totalResources > 0 && (
            <div className="flex items-center gap-1" title="다운로드된 리소스">
              <Download className={sizeConfig.iconSize} />
              <span>{downloadedResources}/{totalResources}</span>
            </div>
          )}

          {/* 다운로드 용량 */}
          {bytesDownloaded > 0 && (
            <div className="flex items-center gap-1" title="다운로드된 용량">
              <span>{formatBytes(bytesDownloaded)}</span>
              {totalBytes && totalBytes > 0 && (
                <span className="text-gray-400">/ {formatBytes(totalBytes)}</span>
              )}
            </div>
          )}

          {/* 다운로드 속도 */}
          {speed > 0 && (
            <div className="flex items-center gap-1 text-blue-500" title="다운로드 속도">
              <Zap className={sizeConfig.iconSize} />
              <span>{formatSpeed(speed)}</span>
            </div>
          )}

          {/* ETA */}
          {calculatedEta !== undefined && calculatedEta > 0 && (
            <div className="flex items-center gap-1" title="예상 남은 시간">
              <Clock className={sizeConfig.iconSize} />
              <span>{formatEta(calculatedEta)}</span>
            </div>
          )}

          {/* 경과 시간 */}
          {startedAt && (
            <div className="flex items-center gap-1 text-gray-400" title="경과 시간">
              <span>⏱ {getElapsedTime(startedAt)}</span>
            </div>
          )}

          {/* 현재 단계 */}
          {phase && (
            <div className="flex items-center gap-1 text-purple-500" title="현재 단계">
              <span>📍 {phase}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default ProgressBar;
