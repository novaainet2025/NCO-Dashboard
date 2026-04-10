import { useEffect, useState } from 'react';
import { Clock, FileText, Loader2 } from 'lucide-react';
import { theme } from '@/styles/theme';

interface ComposerProgressProps {
  totalFiles: number;
  completedFiles: number;
  startTime: number;
}

export function ComposerProgress({
  totalFiles,
  completedFiles,
  startTime,
}: ComposerProgressProps) {
  const [elapsedTime, setElapsedTime] = useState(0);

  // Update elapsed time every second
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedTime(Date.now() - startTime);
    }, 100);

    return () => clearInterval(interval);
  }, [startTime]);

  const progress = totalFiles > 0 ? (completedFiles / totalFiles) * 100 : 0;
  const remainingFiles = totalFiles - completedFiles;

  // Calculate estimated time remaining
  const avgTimePerFile = completedFiles > 0 ? elapsedTime / completedFiles : 0;
  const estimatedTimeRemaining = avgTimePerFile * remainingFiles;

  const formatTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    if (minutes > 0) {
      return `${minutes}m ${remainingSeconds}s`;
    }
    return `${seconds}s`;
  };

  const formatTimeCompact = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m`;
  };

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Loader2 size={18} className="text-blue-400 animate-spin" />
          <span className={`font-medium ${theme.colors.text.primary}`}>
            Generating files...
          </span>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-1">
            <FileText size={14} className={theme.colors.text.secondary} />
            <span className={theme.colors.text.secondary}>
              {completedFiles} / {totalFiles}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Clock size={14} className={theme.colors.text.secondary} />
            <span className={theme.colors.text.secondary}>
              {formatTime(elapsedTime)}
            </span>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className={`h-2 ${theme.colors.background.input} rounded-full overflow-hidden`}>
          <div
            className="h-full bg-gradient-to-r from-blue-500 to-blue-400 transition-all duration-300 ease-out relative overflow-hidden"
            style={{ width: `${progress}%` }}
          >
            {/* Animated shimmer effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-shimmer" />
          </div>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className={theme.colors.text.tertiary}>
            {Math.round(progress)}% complete
          </span>
          {remainingFiles > 0 && estimatedTimeRemaining > 0 && (
            <span className={theme.colors.text.tertiary}>
              ~{formatTimeCompact(estimatedTimeRemaining)} remaining
            </span>
          )}
        </div>
      </div>

      {/* Per-file progress indicators */}
      <div className="flex items-center gap-1 flex-wrap">
        {Array.from({ length: totalFiles }).map((_, idx) => (
          <div
            key={idx}
            className={`w-2 h-2 rounded-full transition-colors ${
              idx < completedFiles
                ? 'bg-green-400'
                : idx === completedFiles
                ? 'bg-blue-400 animate-pulse'
                : 'bg-gray-600'
            }`}
            title={
              idx < completedFiles
                ? 'Completed'
                : idx === completedFiles
                ? 'Generating...'
                : 'Pending'
            }
          />
        ))}
      </div>
    </div>
  );
}
