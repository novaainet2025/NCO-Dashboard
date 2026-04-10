/* eslint-disable react-refresh/only-export-components */
/**
 * Copyable Alert Component
 *
 * Enhanced alert component with:
 * - Copy-to-clipboard button
 * - Expandable error details
 * - Network debugging info
 */

import { useState } from 'react';
import { copyToClipboard, formatErrorMessage } from '../lib/debug-utils';

export interface CopyableAlertProps {
  type?: 'error' | 'warning' | 'info' | 'success';
  title?: string;
  message: string | Error;
  details?: any;
  onClose?: () => void;
  showCopyButton?: boolean;
  expandable?: boolean;
}

export function CopyableAlert({
  type = 'error',
  title,
  message,
  details,
  onClose,
  showCopyButton = true,
  expandable = true
}: CopyableAlertProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const formattedMessage = formatErrorMessage(message);

  const handleCopy = async () => {
    const textToCopy = JSON.stringify(
      {
        type,
        title,
        message: formattedMessage,
        details,
        timestamp: new Date().toISOString()
      },
      null,
      2
    );

    const success = await copyToClipboard(textToCopy);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const typeStyles = {
    error: 'bg-red-50 border-red-200 text-red-800',
    warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
    info: 'bg-blue-50 border-blue-200 text-blue-800',
    success: 'bg-green-50 border-green-200 text-green-800'
  };

  const typeIcons = {
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️',
    success: '✅'
  };

  return (
    <div className={`border rounded-lg p-4 ${typeStyles[type]}`}>
      <div className="flex items-start justify-between">
        <div className="flex items-start flex-1">
          <span className="text-2xl mr-3">{typeIcons[type]}</span>
          <div className="flex-1">
            {title && <div className="font-bold mb-1">{title}</div>}
            <div className="text-sm whitespace-pre-wrap break-words">
              {formattedMessage}
            </div>

            {expandable && details && (
              <button
                onClick={() => setExpanded(!expanded)}
                className="mt-2 text-sm underline hover:no-underline"
              >
                {expanded ? 'Hide Details' : 'Show Details'}
              </button>
            )}

            {expanded && details && (
              <pre className="mt-3 p-3 bg-white bg-opacity-50 rounded text-xs overflow-auto max-h-64">
                {JSON.stringify(details, null, 2)}
              </pre>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 ml-4">
          {showCopyButton && (
            <button
              onClick={handleCopy}
              className="px-3 py-1 text-sm bg-white bg-opacity-50 hover:bg-opacity-100 rounded transition-all"
              title="Copy error details to clipboard"
            >
              {copied ? '✓ Copied!' : '📋 Copy'}
            </button>
          )}

          {onClose && (
            <button
              onClick={onClose}
              className="px-3 py-1 text-sm bg-white bg-opacity-50 hover:bg-opacity-100 rounded transition-all"
              title="Close alert"
            >
              ✕
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Toast notification for quick alerts
 */
export function useToast() {
  const [toasts, setToasts] = useState<Array<{ id: number; props: CopyableAlertProps }>>([]);

  const showToast = (props: CopyableAlertProps) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, props }]);

    // Auto-remove after 5 seconds
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  const ToastContainer = () => (
    <div className="fixed bottom-4 right-4 space-y-2 z-50 max-w-md">
      {toasts.map(({ id, props }) => (
        <CopyableAlert
          key={id}
          {...props}
          onClose={() => setToasts(prev => prev.filter(t => t.id !== id))}
        />
      ))}
    </div>
  );

  return { showToast, ToastContainer };
}
