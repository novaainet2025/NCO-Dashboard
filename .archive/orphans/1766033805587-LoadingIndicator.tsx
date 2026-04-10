import React from 'react';
import { Loader2, Clock, Activity, CheckCircle2, XCircle, Zap } from 'lucide-react';

// Export LoadingStatus as a type (not interface)
export type LoadingStatus = 'idle' | 'waiting' | 'thinking' | 'processing' | 'streaming' | 'complete' | 'completed' | 'error' | 'failed';

export interface LoadingIndicatorProps {
  status: LoadingStatus;
  message?: string;
  progress?: number; // 0-100
  estimatedTime?: number; // seconds
  tokenCount?: number;
  showSkeleton?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const LoadingIndicator: React.FC<LoadingIndicatorProps> = ({
  status,
  message = 'AI is thinking...',
  progress,
  estimatedTime,
  tokenCount,
  showSkeleton = false,
  size = 'md'
}) => {
  const sizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6'
  };

  // Skeleton loader for initial load
  if (showSkeleton) {
    return (
      <div className="space-y-2 animate-pulse">
        <div className="h-4 bg-gray-700 rounded w-3/4"></div>
        <div className="h-4 bg-gray-700 rounded w-1/2"></div>
        <div className="h-4 bg-gray-700 rounded w-5/6"></div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2 ${sizeClasses[size]}`}>
      {/* Main Status Row */}
      <div className="flex items-center gap-2">
        {/* Status Icon */}
        {status === 'idle' && (
          <div className={`${iconSizes[size]} rounded-full bg-gray-500 flex items-center justify-center opacity-50`}>
            <Clock className={`w-3 h-3 text-white`} />
          </div>
        )}
        {status === 'waiting' && (
          <Clock className={`${iconSizes[size]} text-yellow-400 animate-pulse`} />
        )}
        {status === 'thinking' && (
          <Activity className={`${iconSizes[size]} text-purple-400 animate-pulse`} />
        )}
        {(status === 'processing' || status === 'streaming') && (
          <Loader2 className={`${iconSizes[size]} text-blue-400 animate-spin`} />
        )}
        {(status === 'completed' || status === 'complete') && (
          <CheckCircle2 className={`${iconSizes[size]} text-green-400`} />
        )}
        {(status === 'failed' || status === 'error') && (
          <XCircle className={`${iconSizes[size]} text-red-400`} />
        )}

        {/* Message with Typing Animation */}
        <div className="flex-1 flex items-center gap-1">
          <span className="text-gray-300">{message}</span>
          {(status === 'waiting' || status === 'thinking' || status === 'processing' || status === 'streaming') && (
            <TypingDots />
          )}
        </div>

        {/* Token Count */}
        {tokenCount !== undefined && (
          <div className="flex items-center gap-1 text-gray-400">
            <Activity className="w-3 h-3" />
            <span className="text-xs">{tokenCount.toLocaleString()}</span>
          </div>
        )}
      </div>

      {/* Progress Bar */}
      {progress !== undefined && progress >= 0 && progress <= 100 && (
        <div className="w-full bg-gray-700 rounded-full h-1.5 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ease-out ${
              status === 'completed' || status === 'complete' ? 'bg-green-400' :
              status === 'failed' || status === 'error' ? 'bg-red-400' :
              status === 'processing' || status === 'streaming' ? 'bg-blue-400' :
              status === 'thinking' ? 'bg-purple-400' :
              status === 'waiting' ? 'bg-yellow-400' :
              'bg-gray-400'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Estimated Time */}
      {estimatedTime !== undefined && estimatedTime > 0 && (status === 'processing' || status === 'thinking' || status === 'streaming') && (
        <div className="text-xs text-gray-400 flex items-center gap-1">
          <Clock className="w-3 h-3" />
          <span>Est. {formatTime(estimatedTime)} remaining</span>
        </div>
      )}
    </div>
  );
};

/**
 * Typing dots animation component
 * Three dots with staggered pulse animation
 */
const TypingDots: React.FC = () => {
  return (
    <div className="flex gap-1" aria-label="Loading">
      <DotPulse delay="0ms" />
      <DotPulse delay="150ms" />
      <DotPulse delay="300ms" />
    </div>
  );
};

interface DotPulseProps {
  delay: string;
}

const DotPulse: React.FC<DotPulseProps> = ({ delay }) => {
  return (
    <span
      className="w-1 h-1 bg-gray-400 rounded-full animate-pulse"
      style={{
        animationDelay: delay,
        animationDuration: '1.4s'
      }}
    />
  );
};

/**
 * Format seconds into human-readable time
 */
function formatTime(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  if (remainingSeconds === 0) {
    return `${minutes}m`;
  }
  return `${minutes}m ${remainingSeconds}s`;
}

/**
 * Mini loading indicator for inline use
 */
export const InlineLoadingIndicator: React.FC<{ status: LoadingStatus }> = ({ status }) => {
  return (
    <span className="inline-flex items-center gap-1">
      {status === 'idle' && (
        <div className="w-3 h-3 rounded-full bg-gray-500 opacity-50" />
      )}
      {status === 'waiting' && (
        <Clock className="w-3 h-3 text-yellow-400 animate-pulse" />
      )}
      {status === 'thinking' && (
        <Activity className="w-3 h-3 text-purple-400 animate-pulse" />
      )}
      {(status === 'processing' || status === 'streaming') && (
        <Loader2 className="w-3 h-3 text-blue-400 animate-spin" />
      )}
      {(status === 'completed' || status === 'complete') && (
        <CheckCircle2 className="w-3 h-3 text-green-400" />
      )}
      {(status === 'failed' || status === 'error') && (
        <XCircle className="w-3 h-3 text-red-400" />
      )}
    </span>
  );
};

/**
 * Skeleton loader component for initial loading states
 */
export const SkeletonLoader: React.FC<{ lines?: number }> = ({ lines = 3 }) => {
  return (
    <div className="space-y-2 animate-pulse" role="status" aria-label="Loading content">
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className="h-4 bg-gray-700 rounded"
          style={{
            width: `${Math.random() * 30 + 50}%`
          }}
        />
      ))}
    </div>
  );
};

/**
 * Card skeleton loader for loading cards
 */
export const CardSkeletonLoader: React.FC = () => {
  return (
    <div className="bg-gray-800 rounded-lg p-4 space-y-3 animate-pulse">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-gray-700 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-gray-700 rounded w-2/3" />
          <div className="h-3 bg-gray-700 rounded w-1/2" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-3 bg-gray-700 rounded w-full" />
        <div className="h-3 bg-gray-700 rounded w-5/6" />
        <div className="h-3 bg-gray-700 rounded w-4/6" />
      </div>
    </div>
  );
};

/**
 * Streaming indicator with animated wave effect
 * Shows active streaming state with visual feedback
 */
export interface StreamingIndicatorProps {
  message?: string;
  bytesReceived?: number;
  size?: 'sm' | 'md' | 'lg';
}

export const StreamingIndicator: React.FC<StreamingIndicatorProps> = ({
  message = 'Streaming response...',
  bytesReceived,
  size = 'md'
}) => {
  const sizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };

  return (
    <div className={`flex items-center gap-2 ${sizeClasses[size]}`}>
      <Zap className="w-4 h-4 text-blue-400 animate-pulse" />
      <span className="text-gray-300">{message}</span>
      {bytesReceived !== undefined && (
        <span className="text-xs text-gray-400 ml-auto">
          {formatBytes(bytesReceived)}
        </span>
      )}
      <div className="flex gap-0.5">
        <StreamWave delay="0ms" />
        <StreamWave delay="100ms" />
        <StreamWave delay="200ms" />
        <StreamWave delay="300ms" />
      </div>
    </div>
  );
};

interface StreamWaveProps {
  delay: string;
}

const StreamWave: React.FC<StreamWaveProps> = ({ delay }) => {
  return (
    <div
      className="w-0.5 h-3 bg-blue-400 rounded-full"
      style={{
        animation: 'wave 1s ease-in-out infinite',
        animationDelay: delay
      }}
    />
  );
};

/**
 * Format bytes to human-readable format
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/**
 * Default export for convenience
 */
export default LoadingIndicator;
