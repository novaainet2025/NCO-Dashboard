/**
 * CodeApplyButton - Apply Code to Editor Component
 * Provides "Apply to Editor" action for code blocks with visual feedback
 */

import React, { useState } from 'react';
import { Check, Copy, FileCode, Loader2 } from 'lucide-react';

interface CodeApplyButtonProps {
  code: string;
  language: string;
  onApply?: (code: string, language: string) => void;
  onCopy?: (code: string) => void;
  className?: string;
}

export default function CodeApplyButton({
  code,
  language,
  onApply,
  onCopy,
  className = '',
}: CodeApplyButtonProps) {
  const [status, setStatus] = useState<'idle' | 'applying' | 'success' | 'error'>('idle');
  const [copied, setCopied] = useState(false);

  const handleApply = async () => {
    if (!onApply) return;

    setStatus('applying');
    try {
      await onApply(code, language);
      setStatus('success');
      setTimeout(() => setStatus('idle'), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to apply code:', error);
      setStatus('error');
      setTimeout(() => setStatus('idle'), 2000);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      if (onCopy) {
        onCopy(code);
      }
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      // [REMOVED] console.error('Failed to copy code:', error);
    }
  };

  // Get button text and style based on status
  const getButtonConfig = () => {
    switch (status) {
      case 'applying':
        return {
          text: 'Applying...',
          icon: <Loader2 className="h-3 w-3 animate-spin" />,
          className: 'bg-blue-500/10 text-blue-600',
          disabled: true,
        };
      case 'success':
        return {
          text: 'Applied!',
          icon: <Check className="h-3 w-3" />,
          className: 'bg-green-500/10 text-green-600',
          disabled: true,
        };
      case 'error':
        return {
          text: 'Failed',
          icon: <Copy className="h-3 w-3" />,
          className: 'bg-red-500/10 text-red-600',
          disabled: true,
        };
      default:
        return {
          text: 'Apply to Editor',
          icon: <FileCode className="h-3 w-3" />,
          className: 'hover:bg-primary/10 text-primary',
          disabled: false,
        };
    }
  };

  const buttonConfig = getButtonConfig();

  // If no onApply handler, show copy button instead
  if (!onApply) {
    return (
      <button
        onClick={handleCopy}
        className={`flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors ${
          copied ? 'bg-green-500/10 text-green-600' : 'hover:bg-background'
        } ${className}`}
        title="Copy code"
      >
        {copied ? (
          <>
            <Check className="h-3 w-3" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy className="h-3 w-3" />
            <span>Copy</span>
          </>
        )}
      </button>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* Apply button */}
      <button
        onClick={handleApply}
        disabled={buttonConfig.disabled}
        className={`flex items-center gap-1 px-2 py-1 text-xs rounded transition-all ${buttonConfig.className}`}
        title="Apply code to active editor"
      >
        {buttonConfig.icon}
        <span>{buttonConfig.text}</span>
      </button>

      {/* Copy fallback button */}
      {status === 'idle' && (
        <button
          onClick={handleCopy}
          className={`flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors ${
            copied ? 'bg-green-500/10 text-green-600' : 'hover:bg-background'
          }`}
          title="Copy code"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

/**
 * Inline Code Apply Button - Compact version for inline use
 */
interface InlineCodeApplyButtonProps {
  code: string;
  language: string;
  onApply?: (code: string, language: string) => void;
}

export function InlineCodeApplyButton({
  code,
  language,
  onApply,
}: InlineCodeApplyButtonProps) {
  const [status, setStatus] = useState<'idle' | 'applying' | 'success'>('idle');

  const handleApply = async () => {
    if (!onApply) return;

    setStatus('applying');
    try {
      await onApply(code, language);
      setStatus('success');
      setTimeout(() => setStatus('idle'), 1500);
    } catch (error) {
      // [REMOVED] console.error('Failed to apply code:', error);
      setStatus('idle');
    }
  };

  if (!onApply) return null;

  return (
    <button
      onClick={handleApply}
      disabled={status !== 'idle'}
      className={`ml-2 px-1.5 py-0.5 text-xs rounded transition-all ${
        status === 'success'
          ? 'bg-green-500/10 text-green-600'
          : status === 'applying'
          ? 'bg-blue-500/10 text-blue-600'
          : 'bg-primary/10 text-primary hover:bg-primary/20'
      }`}
      title="Apply to editor"
    >
      {status === 'success' ? (
        <Check className="h-3 w-3" />
      ) : status === 'applying' ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <FileCode className="h-3 w-3" />
      )}
    </button>
  );
}
