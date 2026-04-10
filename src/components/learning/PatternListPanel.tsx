/**
 * Pattern List Panel Component
 *
 * Displays a list of detected error patterns with details modal.
 *
 * @module components/learning/PatternListPanel
 */

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Clock,
  Activity,
  ChevronRight,
  X,
  Server,
  FileCode,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import type { DetectedPattern, PatternResolutionStatus } from '@/lib/learning/types';

export interface PatternListPanelProps {
  patterns: DetectedPattern[];
  isLoading?: boolean;
  onPatternClick?: (pattern: DetectedPattern) => void;
}

const statusColors: Record<PatternResolutionStatus, string> = {
  unresolved: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  has_rule: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  auto_fixed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  wontfix: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400',
};

const statusLabels: Record<PatternResolutionStatus, string> = {
  unresolved: 'Unresolved',
  has_rule: 'Has Rule',
  auto_fixed: 'Auto Fixed',
  wontfix: "Won't Fix",
};

const trendIcons = {
  increasing: TrendingUp,
  stable: Minus,
  decreasing: TrendingDown,
};

function PatternDetailModal({
  pattern,
  onClose,
}: {
  pattern: DetectedPattern;
  onClose: () => void;
}) {
  const TrendIcon = trendIcons[pattern.stats.trend];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-card border rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">Pattern Details</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-accent rounded-md transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto max-h-[calc(80vh-120px)]">
          {/* Pattern Info */}
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-1">
                Pattern Type
              </h3>
              <div className="flex items-center gap-2">
                <span className="capitalize font-medium">{pattern.type}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs ${
                    statusColors[pattern.resolution.status]
                  }`}
                >
                  {statusLabels[pattern.resolution.status]}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-1">
                Signature
              </h3>
              <code className="text-sm bg-muted px-2 py-1 rounded font-mono">
                {pattern.signature}
              </code>
            </div>

            {/* Statistics */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted/50 rounded-lg p-3">
                <div className="text-2xl font-bold">
                  {pattern.stats.occurrenceCount}
                </div>
                <div className="text-sm text-muted-foreground">Occurrences</div>
              </div>
              <div className="bg-muted/50 rounded-lg p-3">
                <div className="flex items-center gap-1 text-2xl font-bold">
                  {pattern.stats.frequency.toFixed(1)}
                  <span className="text-sm font-normal text-muted-foreground">
                    /day
                  </span>
                </div>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <TrendIcon className="h-4 w-4" />
                  {pattern.stats.trend}
                </div>
              </div>
            </div>

            {/* Confidence */}
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-2">
                Confidence Score
              </h3>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pattern.confidence * 100}%` }}
                    transition={{ duration: 0.5 }}
                    className="h-full bg-primary"
                  />
                </div>
                <span className="text-sm font-medium">
                  {(pattern.confidence * 100).toFixed(0)}%
                </span>
              </div>
            </div>

            {/* Affected Providers */}
            {pattern.matcher.providers.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">
                  Affected Providers
                </h3>
                <div className="flex flex-wrap gap-2">
                  {pattern.matcher.providers.map((provider) => (
                    <span
                      key={provider}
                      className="flex items-center gap-1 px-2 py-1 bg-muted rounded-md text-sm"
                    >
                      <Server className="h-3 w-3" />
                      {provider}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Task Types */}
            {pattern.matcher.taskTypes.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">
                  Task Types
                </h3>
                <div className="flex flex-wrap gap-2">
                  {pattern.matcher.taskTypes.map((taskType) => (
                    <span
                      key={taskType}
                      className="flex items-center gap-1 px-2 py-1 bg-muted rounded-md text-sm"
                    >
                      <FileCode className="h-3 w-3" />
                      {taskType}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Sample Errors */}
            {pattern.samples.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">
                  Sample Errors
                </h3>
                <div className="space-y-2">
                  {pattern.samples.slice(0, 3).map((sample, index) => (
                    <div
                      key={index}
                      className="bg-muted/50 rounded-lg p-3 text-sm"
                    >
                      <div className="font-mono text-red-600 dark:text-red-400 mb-1">
                        {sample.errorMessage.length > 150
                          ? `${sample.errorMessage.slice(0, 150)}...`
                          : sample.errorMessage}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Server className="h-3 w-3" />
                          {sample.provider}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(sample.timestamp).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Timestamps */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">First seen: </span>
                <span>{new Date(pattern.stats.firstSeen).toLocaleDateString()}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Last seen: </span>
                <span>{new Date(pattern.stats.lastSeen).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 p-4 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-muted hover:bg-accent rounded-md transition-colors"
          >
            Close
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function PatternListPanel({
  patterns,
  isLoading = false,
  onPatternClick,
}: PatternListPanelProps) {
  const [selectedPattern, setSelectedPattern] = useState<DetectedPattern | null>(
    null
  );

  const handlePatternClick = (pattern: DetectedPattern) => {
    setSelectedPattern(pattern);
    onPatternClick?.(pattern);
  };

  if (isLoading) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Detected Patterns</h3>
        <div className="animate-pulse space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-muted rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (patterns.length === 0) {
    return (
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Detected Patterns</h3>
        <div className="text-center py-8 text-muted-foreground">
          <Activity className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p>No error patterns detected yet.</p>
          <p className="text-sm">Patterns will appear as the system learns.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-card border rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Detected Patterns</h3>
        <div className="space-y-2">
          {patterns.map((pattern) => {
            const TrendIcon = trendIcons[pattern.stats.trend];
            return (
              <motion.div
                key={pattern.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                whileHover={{ x: 4 }}
                className="flex items-center gap-3 p-3 bg-muted/50 hover:bg-muted rounded-lg cursor-pointer transition-colors"
                onClick={() => handlePatternClick(pattern)}
              >
                <div className="flex-shrink-0">
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium capitalize">{pattern.type}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${
                        statusColors[pattern.resolution.status]
                      }`}
                    >
                      {statusLabels[pattern.resolution.status]}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Activity className="h-3 w-3" />
                      {pattern.stats.occurrenceCount} occurrences
                    </span>
                    <span className="flex items-center gap-1">
                      <TrendIcon className="h-3 w-3" />
                      {pattern.stats.frequency.toFixed(1)}/day
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {new Date(pattern.stats.lastSeen).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              </motion.div>
            );
          })}
        </div>
      </div>

      <AnimatePresence>
        {selectedPattern && (
          <PatternDetailModal
            pattern={selectedPattern}
            onClose={() => setSelectedPattern(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

export default PatternListPanel;
