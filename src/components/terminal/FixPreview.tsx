/**
 * Fix Preview Component
 * Shows proposed fix with diff, Apply/Skip buttons, and confidence indicator
 */

import React, { useState } from 'react';
import type { FixSuggestion } from '@/lib/terminal/fix-generator';

export interface FixPreviewProps {
  suggestion: FixSuggestion;
  onApply: (suggestionId: string) => void;
  onSkip: (suggestionId: string) => void;
  onCancel?: () => void;
  isApplying?: boolean;
  showDiff?: boolean;
  className?: string;
}

/**
 * Fix Preview Component
 */
export const FixPreview: React.FC<FixPreviewProps> = ({
  suggestion,
  onApply,
  onSkip,
  onCancel,
  isApplying = false,
  showDiff = true,
  className = '',
}) => {
  const [expanded, setExpanded] = useState(false);

  const confidenceColor = getConfidenceColor(suggestion.confidence);
  const confidenceLabel = getConfidenceLabel(suggestion.confidence);

  return (
    <div className={`fix-preview border rounded-lg bg-white dark:bg-card shadow-sm ${className}`}>
      {/* Header */}
      <div className="p-4 border-b dark:border-border">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-foreground">
                {suggestion.title}
              </h3>
              <ErrorTypeBadge type={suggestion.type} />
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {suggestion.description}
            </p>
          </div>

          {/* Confidence Indicator */}
          <div className="flex flex-col items-end gap-1">
            <div
              className={`px-3 py-1 rounded-full text-xs font-medium ${confidenceColor}`}
              title={`Confidence: ${suggestion.confidence}%`}
            >
              {confidenceLabel}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              {suggestion.confidence}% confident
            </div>
          </div>
        </div>
      </div>

      {/* Fix Steps */}
      <div className="p-4 border-b dark:border-border">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-foreground"
        >
          <svg
            className={`w-4 h-4 transition-transform ${expanded ? 'rotate-90' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
          {suggestion.fix.steps.length} step{suggestion.fix.steps.length !== 1 ? 's' : ''}
        </button>

        {expanded && (
          <div className="mt-3 space-y-2">
            {suggestion.fix.steps.map((step, index) => (
              <FixStepItem key={index} step={step} index={index} />
            ))}
          </div>
        )}
      </div>

      {/* Diff Preview */}
      {showDiff && hasDiffContent(suggestion) && (
        <div className="p-4 border-b dark:border-border">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Preview Changes
          </h4>
          <DiffView suggestion={suggestion} />
        </div>
      )}

      {/* Actions */}
      <div className="p-4 flex items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            onClick={() => onApply(suggestion.id)}
            disabled={isApplying}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-md text-sm font-medium transition-colors"
          >
            {isApplying ? (
              <span className="flex items-center gap-2">
                <Spinner size="sm" />
                Applying...
              </span>
            ) : (
              'Apply Fix'
            )}
          </button>

          <button
            onClick={() => onSkip(suggestion.id)}
            disabled={isApplying}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-900 dark:text-foreground rounded-md text-sm font-medium transition-colors"
          >
            Skip
          </button>
        </div>

        {onCancel && (
          <button
            onClick={onCancel}
            disabled={isApplying}
            className="text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-foreground"
          >
            Cancel
          </button>
        )}
      </div>

      {/* Metadata */}
      {suggestion.metadata && Object.keys(suggestion.metadata).length > 0 && (
        <div className="px-4 py-2 bg-gray-50 dark:bg-background text-xs text-gray-500 dark:text-gray-400 border-t dark:border-border">
          {Object.entries(suggestion.metadata)
            .filter(([key]) => key !== 'source')
            .map(([key, value]) => (
              <span key={key} className="mr-3">
                {key}: {String(value)}
              </span>
            ))}
        </div>
      )}
    </div>
  );
};

/**
 * Error Type Badge
 */
const ErrorTypeBadge: React.FC<{ type: string }> = ({ type }) => {
  const colors: Record<string, string> = {
    'missing-import': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    'type-error': 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
    'undefined-variable': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    'syntax-error': 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    'file-not-found': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    'permission-error': 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
    unknown: 'bg-gray-100 text-gray-800 dark:bg-background dark:text-foreground',
  };

  const color = colors[type] || colors.unknown;

  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${color}`}>
      {type.replace(/-/g, ' ')}
    </span>
  );
};

/**
 * Fix Step Item
 */
const FixStepItem: React.FC<{ step: any; index: number }> = ({ step, index }) => {
  const actionIcons: Record<string, string> = {
    'run-command': '⚡',
    replace: '✏️',
    insert: '➕',
    delete: '🗑️',
    'create-file': '📄',
  };

  const icon = actionIcons[step.action] || '•';

  return (
    <div className="flex gap-3 text-sm">
      <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center bg-gray-100 dark:bg-gray-700 rounded-full text-xs font-medium">
        {index + 1}
      </span>
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-lg">{icon}</span>
          <span className="font-medium text-gray-900 dark:text-foreground">
            {step.action.replace(/-/g, ' ')}
          </span>
        </div>
        <p className="text-gray-600 dark:text-gray-400">{step.description}</p>
        {step.command && (
          <code className="block mt-1 px-2 py-1 bg-gray-100 dark:bg-background rounded text-xs font-mono">
            {step.command}
          </code>
        )}
        {step.filePath && (
          <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            File: {step.filePath}
            {step.line !== undefined && ` (line ${step.line})`}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Diff View Component
 */
const DiffView: React.FC<{ suggestion: FixSuggestion }> = ({ suggestion }) => {
  const diffLines: Array<{ type: 'add' | 'remove' | 'context'; content: string }> = [];

  // Generate diff from fix steps
  for (const step of suggestion.fix.steps) {
    if (step.oldText) {
      diffLines.push({ type: 'remove', content: step.oldText });
    }
    if (step.newText) {
      diffLines.push({ type: 'add', content: step.newText });
    }
  }

  if (diffLines.length === 0) {
    return (
      <div className="text-sm text-gray-500 dark:text-gray-400 italic">
        No preview available
      </div>
    );
  }

  return (
    <div className="diff-view bg-gray-50 dark:bg-background rounded border dark:border-border overflow-hidden">
      <div className="font-mono text-xs">
        {diffLines.map((line, index) => {
          const bgColor =
            line.type === 'add'
              ? 'bg-green-50 dark:bg-green-900/20'
              : line.type === 'remove'
              ? 'bg-red-50 dark:bg-red-900/20'
              : 'bg-gray-50 dark:bg-background';

          const textColor =
            line.type === 'add'
              ? 'text-green-800 dark:text-green-300'
              : line.type === 'remove'
              ? 'text-red-800 dark:text-red-300'
              : 'text-gray-700 dark:text-gray-300';

          const prefix = line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' ';

          return (
            <div key={index} className={`px-3 py-1 ${bgColor} ${textColor}`}>
              <span className="inline-block w-4">{prefix}</span>
              <span>{line.content}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Spinner Component
 */
const Spinner: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
  };

  return (
    <svg
      className={`animate-spin ${sizeClasses[size]}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
};

/**
 * Helper: Get confidence color
 */
function getConfidenceColor(confidence: number): string {
  if (confidence >= 80) return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
  if (confidence >= 60) return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
  if (confidence >= 40) return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200';
  return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
}

/**
 * Helper: Get confidence label
 */
function getConfidenceLabel(confidence: number): string {
  if (confidence >= 80) return 'High';
  if (confidence >= 60) return 'Medium';
  if (confidence >= 40) return 'Low';
  return 'Very Low';
}

/**
 * Helper: Check if suggestion has diff content
 */
function hasDiffContent(suggestion: FixSuggestion): boolean {
  return suggestion.fix.steps.some((step) => step.oldText || step.newText);
}

export default FixPreview;
