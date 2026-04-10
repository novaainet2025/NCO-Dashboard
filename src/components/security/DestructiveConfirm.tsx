/**
 * Destructive Command Confirmation Dialog
 *
 * A React component that displays a confirmation dialog for dangerous commands.
 * Features timeout-based auto-deny for additional safety.
 *
 * @module DestructiveConfirm
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AlertTriangle, XCircle, Info, Clock, Terminal } from 'lucide-react';
import type { InterceptionResult } from '../../lib/security/command-interceptor';
import { RiskLevel } from '../../lib/security/destructive-patterns';

export interface DestructiveConfirmProps {
  /** The interception result to display */
  result: InterceptionResult;
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Callback when user confirms execution */
  onConfirm: () => void;
  /** Callback when user cancels */
  onCancel: () => void;
  /** Timeout in seconds before auto-deny (default: 30) */
  timeout?: number;
  /** Whether to show the command in full */
  showFullCommand?: boolean;
  /** Custom title for the dialog */
  title?: string;
}

/**
 * Get icon and color for risk level
 */
function getRiskLevelStyles(riskLevel: RiskLevel | null): {
  icon: React.ComponentType<any>;
  colorClass: string;
  bgClass: string;
  borderClass: string;
  label: string;
} {
  switch (riskLevel) {
    case RiskLevel.CRITICAL:
      return {
        icon: XCircle,
        colorClass: 'text-red-600',
        bgClass: 'bg-red-50',
        borderClass: 'border-red-300',
        label: 'CRITICAL RISK'
      };
    case RiskLevel.DANGEROUS:
      return {
        icon: AlertTriangle,
        colorClass: 'text-orange-600',
        bgClass: 'bg-orange-50',
        borderClass: 'border-orange-300',
        label: 'DANGEROUS'
      };
    case RiskLevel.WARNING:
      return {
        icon: Info,
        colorClass: 'text-yellow-600',
        bgClass: 'bg-yellow-50',
        borderClass: 'border-yellow-300',
        label: 'WARNING'
      };
    default:
      return {
        icon: Info,
        colorClass: 'text-blue-600',
        bgClass: 'bg-blue-50',
        borderClass: 'border-blue-300',
        label: 'INFO'
      };
  }
}

/**
 * Format command for display (truncate if too long)
 */
function formatCommand(command: string, showFull: boolean = false): string {
  if (showFull || command.length <= 100) {
    return command;
  }
  return command.substring(0, 97) + '...';
}

/**
 * Destructive Command Confirmation Dialog
 */
export function DestructiveConfirm({
  result,
  isOpen,
  onConfirm,
  onCancel,
  timeout = 30,
  showFullCommand = false,
  title
}: DestructiveConfirmProps) {
  const [timeRemaining, setTimeRemaining] = useState(timeout);
  const [isExpanded, setIsExpanded] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountTimeRef = useRef<number>(Date.now());

  // Reset state when dialog opens
  useEffect(() => {
    if (isOpen) {
      setTimeRemaining(timeout);
      setIsExpanded(false);
      setConfirmText('');
      mountTimeRef.current = Date.now();
    }
  }, [isOpen, timeout]);

  // Countdown timer
  useEffect(() => {
    if (!isOpen) return;

    timerRef.current = setInterval(() => {
      setTimeRemaining(prev => {
        if (prev <= 1) {
          // Time's up, auto-deny
          if (timerRef.current) clearInterval(timerRef.current);
          onCancel();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isOpen, onCancel]);

  // Handle keyboard shortcuts
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isOpen) return;

    // Escape to cancel
    if (e.key === 'Escape') {
      e.preventDefault();
      onCancel();
    }

    // Prevent accidental Enter confirmation
    if (e.key === 'Enter' && result.riskLevel === RiskLevel.CRITICAL) {
      e.preventDefault();
    }
  }, [isOpen, onCancel, result.riskLevel]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // Don't render if not open
  if (!isOpen) return null;

  const styles = getRiskLevelStyles(result.riskLevel);
  const Icon = styles.icon;
  const requiresTypedConfirmation = result.riskLevel === RiskLevel.CRITICAL;
  const expectedText = 'CONFIRM';
  const canConfirm = !requiresTypedConfirmation || confirmText.trim().toUpperCase() === expectedText;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
      <div
        className="bg-white rounded-lg shadow-2xl max-w-2xl w-full mx-4 overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="destructive-dialog-title"
      >
        {/* Header */}
        <div className={`${styles.bgClass} ${styles.borderClass} border-b-2 p-4`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Icon className={`${styles.colorClass} h-8 w-8`} />
              <div>
                <h2 id="destructive-dialog-title" className={`text-xl font-bold ${styles.colorClass}`}>
                  {title || 'Destructive Command Detected'}
                </h2>
                <span className={`text-sm font-semibold ${styles.colorClass}`}>
                  {styles.label}
                </span>
              </div>
            </div>
            <div className="flex items-center space-x-2 text-gray-600">
              <Clock className="h-5 w-5" />
              <span className="text-lg font-mono font-bold">
                {timeRemaining}s
              </span>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 max-h-96 overflow-y-auto">
          {/* Command Display */}
          <div className="mb-4">
            <div className="flex items-center mb-2">
              <Terminal className="h-4 w-4 text-gray-600 mr-2" />
              <h3 className="text-sm font-semibold text-gray-700 uppercase">Command</h3>
            </div>
            <div className="bg-background text-green-400 rounded p-3 font-mono text-sm overflow-x-auto">
              <code>{formatCommand(result.command, showFullCommand || isExpanded)}</code>
            </div>
            {result.command.length > 100 && !showFullCommand && (
              <button
                onClick={() => setIsExpanded(!isExpanded)}
                className="text-sm text-blue-600 hover:text-blue-800 mt-2"
              >
                {isExpanded ? 'Show less' : 'Show full command'}
              </button>
            )}
          </div>

          {/* Reason */}
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-gray-700 uppercase mb-2">Reason</h3>
            <p className="text-gray-800">{result.reason}</p>
          </div>

          {/* Matched Patterns */}
          {result.patterns.length > 0 && (
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-gray-700 uppercase mb-2">
                Detected Patterns ({result.patterns.length})
              </h3>
              <div className="space-y-2">
                {result.patterns.map((pattern, index) => (
                  <div
                    key={`${pattern.id}-${index}`}
                    className="bg-gray-50 border border-gray-200 rounded p-3"
                  >
                    <div className="flex items-start justify-between mb-1">
                      <span className="font-semibold text-gray-900">{pattern.name}</span>
                      <span className={`text-xs px-2 py-1 rounded ${
                        pattern.riskLevel === RiskLevel.CRITICAL ? 'bg-red-100 text-red-800' :
                        pattern.riskLevel === RiskLevel.DANGEROUS ? 'bg-orange-100 text-orange-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {pattern.riskLevel.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">{pattern.description}</p>
                    {pattern.safeAlternative && (
                      <div className="mt-2 text-sm">
                        <span className="font-semibold text-green-700">Safe alternative: </span>
                        <span className="text-gray-700">{pattern.safeAlternative}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Safe Alternative */}
          {result.safeAlternative && (
            <div className="mb-4 bg-green-50 border border-green-200 rounded p-4">
              <h3 className="text-sm font-semibold text-green-800 uppercase mb-2">
                Recommended Alternative
              </h3>
              <p className="text-green-700">{result.safeAlternative}</p>
            </div>
          )}

          {/* Critical Command Confirmation */}
          {requiresTypedConfirmation && (
            <div className="mb-4 bg-red-50 border-2 border-red-300 rounded p-4">
              <h3 className="text-sm font-semibold text-red-800 uppercase mb-2">
                Type "{expectedText}" to confirm
              </h3>
              <p className="text-sm text-red-700 mb-3">
                This command is extremely dangerous. You must type the confirmation text exactly to proceed.
              </p>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={expectedText}
                className="w-full px-3 py-2 border-2 border-red-300 rounded focus:outline-none focus:border-red-500"
                autoFocus
              />
            </div>
          )}

          {/* Warning */}
          <div className={`${styles.bgClass} border ${styles.borderClass} rounded p-4`}>
            <p className={`text-sm ${styles.colorClass} font-semibold`}>
              {result.riskLevel === RiskLevel.CRITICAL
                ? 'This command may cause catastrophic data loss. Proceed with extreme caution.'
                : result.riskLevel === RiskLevel.DANGEROUS
                ? 'This command may cause significant data loss or system damage. Double-check before proceeding.'
                : 'This command may have unintended consequences. Please review carefully.'}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 flex justify-end space-x-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold rounded transition-colors"
          >
            Cancel (ESC)
          </button>
          <button
            onClick={onConfirm}
            disabled={!canConfirm}
            className={`px-4 py-2 font-semibold rounded transition-colors ${
              canConfirm
                ? result.riskLevel === RiskLevel.CRITICAL
                  ? 'bg-red-600 hover:bg-red-700 text-white'
                  : result.riskLevel === RiskLevel.DANGEROUS
                  ? 'bg-orange-600 hover:bg-orange-700 text-white'
                  : 'bg-yellow-600 hover:bg-yellow-700 text-white'
                : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            }`}
          >
            Execute Anyway
          </button>
        </div>
      </div>
    </div>
  );
}

export default DestructiveConfirm;
