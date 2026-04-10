/**
 * ErrorNotification - Visual notification component for terminal errors
 *
 * Features:
 * - Toast/banner notifications for errors
 * - Error summary display
 * - Quick action buttons (Fix, View, Dismiss)
 * - Error count badge
 * - Severity-based styling
 * - Auto-dismiss for warnings/info
 */

import React, { useState, useEffect, useCallback } from 'react';
import type { ParsedError } from '../../lib/terminal/error-parser';
import type { ErrorContext } from '../../lib/terminal/error-context';

export interface ErrorNotificationProps {
  /** The error to display */
  error: ParsedError;

  /** Optional error context with additional information */
  context?: ErrorContext;

  /** Position of the notification */
  position?: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'top-center' | 'bottom-center';

  /** Auto-dismiss duration in ms (0 = no auto-dismiss) */
  autoDismiss?: number;

  /** Callback when user clicks "Fix" */
  onFix?: (error: ParsedError) => void;

  /** Callback when user clicks "View" */
  onView?: (error: ParsedError) => void;

  /** Callback when notification is dismissed */
  onDismiss?: (error: ParsedError) => void;

  /** Whether to show the full error message */
  showFullMessage?: boolean;

  /** Maximum message length before truncation */
  maxMessageLength?: number;
}

export const ErrorNotification: React.FC<ErrorNotificationProps> = ({
  error,
  context,
  position = 'top-right',
  autoDismiss = 0,
  onFix,
  onView,
  onDismiss,
  showFullMessage = false,
  maxMessageLength = 100,
}) => {
  const [visible, setVisible] = useState(true);
  const [expanded, setExpanded] = useState(showFullMessage);

  // Auto-dismiss timer
  useEffect(() => {
    if (autoDismiss > 0 && error.severity !== 'error') {
      const timer = setTimeout(() => {
        handleDismiss();
      }, autoDismiss);

      return () => clearTimeout(timer);
    }
  }, [autoDismiss, error.severity]);

  const handleDismiss = useCallback(() => {
    setVisible(false);
    onDismiss?.(error);
  }, [error, onDismiss]);

  const handleFix = useCallback(() => {
    onFix?.(error);
  }, [error, onFix]);

  const handleView = useCallback(() => {
    onView?.(error);
  }, [error, onView]);

  const toggleExpanded = useCallback(() => {
    setExpanded(!expanded);
  }, [expanded]);

  if (!visible) return null;

  // Severity colors
  const severityColors = {
    error: {
      bg: 'bg-red-900/90',
      border: 'border-red-500',
      icon: 'text-red-400',
      badge: 'bg-red-500',
    },
    warning: {
      bg: 'bg-yellow-900/90',
      border: 'border-yellow-500',
      icon: 'text-yellow-400',
      badge: 'bg-yellow-500',
    },
    info: {
      bg: 'bg-blue-900/90',
      border: 'border-blue-500',
      icon: 'text-blue-400',
      badge: 'bg-blue-500',
    },
  };

  const colors = severityColors[error.severity];

  // Position classes
  const positionClasses = {
    'top-right': 'top-4 right-4',
    'top-left': 'top-4 left-4',
    'bottom-right': 'bottom-4 right-4',
    'bottom-left': 'bottom-4 left-4',
    'top-center': 'top-4 left-1/2 -translate-x-1/2',
    'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2',
  };

  // Truncate message if needed
  const displayMessage =
    !expanded && error.message.length > maxMessageLength
      ? error.message.slice(0, maxMessageLength) + '...'
      : error.message;

  // Format file location
  const fileLocation = error.file
    ? `${error.file}${error.line ? `:${error.line}` : ''}${error.column ? `:${error.column}` : ''}`
    : null;

  return (
    <div
      className={`fixed ${positionClasses[position]} z-50 max-w-md animate-slide-in`}
      role="alert"
    >
      <div
        className={`${colors.bg} ${colors.border} border-l-4 rounded-lg shadow-lg backdrop-blur-sm`}
      >
        {/* Header */}
        <div className="flex items-start gap-3 p-4">
          {/* Severity Icon */}
          <div className={`flex-shrink-0 ${colors.icon}`}>
            {error.severity === 'error' && (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
            )}
            {error.severity === 'warning' && (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
            )}
            {error.severity === 'info' && (
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                  clipRule="evenodd"
                />
              </svg>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {/* Title */}
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-sm font-semibold text-white">
                {error.category.charAt(0).toUpperCase() + error.category.slice(1)} Error
              </h3>
              {error.errorCode && (
                <span className={`${colors.badge} text-xs px-2 py-0.5 rounded text-white font-mono`}>
                  {error.errorCode}
                </span>
              )}
            </div>

            {/* Message */}
            <p className="text-sm text-gray-300 break-words">
              {displayMessage}
            </p>

            {error.message.length > maxMessageLength && !showFullMessage && (
              <button
                onClick={toggleExpanded}
                className="text-xs text-blue-400 hover:text-blue-300 mt-1"
              >
                {expanded ? 'Show less' : 'Show more'}
              </button>
            )}

            {/* File Location */}
            {fileLocation && (
              <div className="mt-2 text-xs text-gray-400 font-mono truncate" title={fileLocation}>
                {fileLocation}
              </div>
            )}

            {/* Suggestions Preview */}
            {context?.fixSuggestions && context.fixSuggestions.length > 0 && (
              <div className="mt-2 text-xs text-gray-400">
                {context.fixSuggestions.length} fix suggestion{context.fixSuggestions.length > 1 ? 's' : ''} available
              </div>
            )}
          </div>

          {/* Close Button */}
          <button
            onClick={handleDismiss}
            className="flex-shrink-0 text-gray-400 hover:text-white transition-colors"
            aria-label="Dismiss"
          >
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>

        {/* Actions */}
        <div className="flex gap-2 px-4 pb-4">
          {onView && (
            <button
              onClick={handleView}
              className="flex-1 px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded transition-colors"
            >
              View Details
            </button>
          )}
          {onFix && (
            <button
              onClick={handleFix}
              className={`flex-1 px-3 py-1.5 ${colors.badge} hover:opacity-90 text-white text-sm rounded transition-opacity font-medium`}
            >
              Quick Fix
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Error Count Badge - Shows total error count
 */
export interface ErrorCountBadgeProps {
  count: number;
  errorCount?: number;
  warningCount?: number;
  onClick?: () => void;
}

export const ErrorCountBadge: React.FC<ErrorCountBadgeProps> = ({
  count,
  errorCount = 0,
  warningCount = 0,
  onClick,
}) => {
  if (count === 0) return null;

  const hasErrors = errorCount > 0;
  const bgColor = hasErrors ? 'bg-red-500' : 'bg-yellow-500';

  return (
    <button
      onClick={onClick}
      className={`${bgColor} text-white px-2 py-1 rounded-full text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-1`}
      title={`${errorCount} errors, ${warningCount} warnings`}
    >
      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
        <path
          fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
          clipRule="evenodd"
        />
      </svg>
      <span>{count}</span>
    </button>
  );
};

/**
 * Error List Panel - Shows multiple errors in a collapsible panel
 */
export interface ErrorListPanelProps {
  errors: ParsedError[];
  contexts?: Map<string, ErrorContext>;
  onErrorClick?: (error: ParsedError) => void;
  onFixClick?: (error: ParsedError) => void;
  onDismissClick?: (error: ParsedError) => void;
  onClearAll?: () => void;
  maxHeight?: string;
}

export const ErrorListPanel: React.FC<ErrorListPanelProps> = ({
  errors,
  contexts,
  onErrorClick,
  onFixClick,
  onDismissClick,
  onClearAll,
  maxHeight = '400px',
}) => {
  const errorCount = errors.filter((e) => e.severity === 'error').length;
  const warningCount = errors.filter((e) => e.severity === 'warning').length;

  if (errors.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400">
        <svg className="w-12 h-12 mx-auto mb-2 text-green-500" fill="currentColor" viewBox="0 0 20 20">
          <path
            fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
            clipRule="evenodd"
          />
        </svg>
        <p>No errors detected</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-800 rounded-lg shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-semibold text-white">Terminal Errors</h3>
          <div className="flex gap-2">
            {errorCount > 0 && (
              <span className="bg-red-500 text-white px-2 py-0.5 rounded text-xs font-semibold">
                {errorCount} errors
              </span>
            )}
            {warningCount > 0 && (
              <span className="bg-yellow-500 text-white px-2 py-0.5 rounded text-xs font-semibold">
                {warningCount} warnings
              </span>
            )}
          </div>
        </div>
        {onClearAll && (
          <button
            onClick={onClearAll}
            className="text-sm text-gray-400 hover:text-white transition-colors"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Error List */}
      <div className="overflow-y-auto" style={{ maxHeight }}>
        {errors.map((error) => {
          const context = contexts?.get(error.id);
          const severityColors = {
            error: 'border-red-500 bg-red-900/20',
            warning: 'border-yellow-500 bg-yellow-900/20',
            info: 'border-blue-500 bg-blue-900/20',
          };

          return (
            <div
              key={error.id}
              className={`border-l-4 ${severityColors[error.severity]} p-4 cursor-pointer hover:bg-gray-700/50 transition-colors`}
              onClick={() => onErrorClick?.(error)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-semibold text-white">
                      {error.category}
                    </span>
                    {error.errorCode && (
                      <span className="text-xs px-2 py-0.5 rounded bg-gray-700 text-gray-300 font-mono">
                        {error.errorCode}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-300 mb-1 line-clamp-2">
                    {error.message}
                  </p>
                  {error.file && (
                    <p className="text-xs text-gray-500 font-mono truncate">
                      {error.file}
                      {error.line && `:${error.line}`}
                      {error.column && `:${error.column}`}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  {onFixClick && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onFixClick(error);
                      }}
                      className="text-xs px-2 py-1 bg-blue-500 hover:bg-blue-600 text-white rounded transition-colors"
                    >
                      Fix
                    </button>
                  )}
                  {onDismissClick && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDismissClick(error);
                      }}
                      className="text-gray-400 hover:text-white"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Add animation to global styles or use Tailwind config
const styles = `
@keyframes slide-in {
  from {
    transform: translateX(100%);
    opacity: 0;
  }
  to {
    transform: translateX(0);
    opacity: 1;
  }
}

.animate-slide-in {
  animation: slide-in 0.3s ease-out;
}
`;
