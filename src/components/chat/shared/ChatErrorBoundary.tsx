/**
 * ChatErrorBoundary - Chat-specific Error Boundary with Recovery Options
 * Phase 6: Error Handling and Recovery
 *
 * Provides graceful error handling for chat components with:
 * - Automatic retry with exponential backoff
 * - Session recovery options
 * - User-friendly error messages
 * - Integration with NCO error handler
 */

import React, { Component, memo, useCallback, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import {
  AlertTriangle,
  RefreshCw,
  MessageSquare,
  Wifi,
  WifiOff,
  Clock,
  Zap,
  ChevronDown,
  ChevronUp,
  Home,
  RotateCcw,
} from 'lucide-react';
import { handleError, getUserMessage, type NCOError } from '@/lib/error-handler';

// ============================================================================
// Types
// ============================================================================

interface ChatErrorBoundaryProps {
  children: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  onReset?: () => void;
  fallback?: ReactNode;
  /** Session ID for recovery */
  sessionId?: string;
  /** Chat mode for context */
  mode?: string;
}

interface ChatErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  ncoError: NCOError | null;
  retryCount: number;
  isRetrying: boolean;
}

// ============================================================================
// Error Icons by Category
// ============================================================================

const ERROR_ICONS: Record<string, React.ReactNode> = {
  rate_limit: <Clock className="w-8 h-8" />,
  network: <WifiOff className="w-8 h-8" />,
  timeout: <Clock className="w-8 h-8" />,
  daemon: <Zap className="w-8 h-8" />,
  default: <AlertTriangle className="w-8 h-8" />,
};

const ERROR_COLORS: Record<string, string> = {
  rate_limit: 'text-amber-500 bg-amber-500/10',
  network: 'text-red-500 bg-red-500/10',
  timeout: 'text-orange-500 bg-orange-500/10',
  daemon: 'text-purple-500 bg-purple-500/10',
  default: 'text-red-500 bg-red-500/10',
};

// ============================================================================
// Chat Error Boundary Class
// ============================================================================

export class ChatErrorBoundary extends Component<
  ChatErrorBoundaryProps,
  ChatErrorBoundaryState
> {
  private retryTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private maxRetries = 3;

  constructor(props: ChatErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      ncoError: null,
      retryCount: 0,
      isRetrying: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ChatErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Use centralized error handler
    const ncoError = handleError(error, {
      source: `ChatErrorBoundary:${this.props.mode || 'unknown'}`,
      context: {
        sessionId: this.props.sessionId,
        componentStack: errorInfo.componentStack,
      },
    });

    this.setState({ error, errorInfo, ncoError });

    // Call optional error callback
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }
  }

  componentWillUnmount(): void {
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId);
    }
  }

  handleReset = (): void => {
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId);
    }

    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      ncoError: null,
      retryCount: 0,
      isRetrying: false,
    });

    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  handleRetry = (): void => {
    const { retryCount, ncoError } = this.state;

    if (retryCount >= this.maxRetries) {
      return;
    }

    this.setState({ isRetrying: true });

    // Calculate backoff delay
    let delay = Math.min(1000 * Math.pow(2, retryCount), 30000);

    // Use rate limit retry time if available
    if (ncoError?.retryAfterMs) {
      delay = ncoError.retryAfterMs;
    }

    this.retryTimeoutId = setTimeout(() => {
      this.setState((prev) => ({
        hasError: false,
        error: null,
        errorInfo: null,
        ncoError: null,
        retryCount: prev.retryCount + 1,
        isRetrying: false,
      }));

      if (this.props.onReset) {
        this.props.onReset();
      }
    }, delay);
  };

  handleGoHome = (): void => {
    window.location.href = '/chat';
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.fallback) {
      return this.props.fallback;
    }

    return (
      <ChatErrorFallback
        error={this.state.error}
        errorInfo={this.state.errorInfo}
        ncoError={this.state.ncoError}
        retryCount={this.state.retryCount}
        maxRetries={this.maxRetries}
        isRetrying={this.state.isRetrying}
        onRetry={this.handleRetry}
        onReset={this.handleReset}
        onGoHome={this.handleGoHome}
        sessionId={this.props.sessionId}
      />
    );
  }
}

// ============================================================================
// Error Fallback UI Component
// ============================================================================

interface ChatErrorFallbackProps {
  error: Error | null;
  errorInfo: ErrorInfo | null;
  ncoError: NCOError | null;
  retryCount: number;
  maxRetries: number;
  isRetrying: boolean;
  onRetry: () => void;
  onReset: () => void;
  onGoHome: () => void;
  sessionId?: string;
}

const ChatErrorFallback = memo(function ChatErrorFallback({
  error,
  ncoError,
  retryCount,
  maxRetries,
  isRetrying,
  onRetry,
  onReset,
  onGoHome,
  sessionId,
}: ChatErrorFallbackProps) {
  const [showDetails, setShowDetails] = useState(false);

  const category = ncoError?.category || 'unknown';
  const icon = ERROR_ICONS[category] || ERROR_ICONS.default;
  const colorClass = ERROR_COLORS[category] || ERROR_COLORS.default;
  const userMessage = ncoError ? getUserMessage(ncoError) : 'An unexpected error occurred.';
  const canRetry = ncoError?.retryable !== false && retryCount < maxRetries;

  // Format retry time
  const getRetryText = useCallback(() => {
    if (!ncoError?.retryAfterMs) return null;
    const seconds = Math.ceil(ncoError.retryAfterMs / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.ceil(seconds / 60);
    return `${minutes}m`;
  }, [ncoError?.retryAfterMs]);

  const retryText = getRetryText();

  return (
    <div className="flex flex-col items-center justify-center h-full p-6 bg-background">
      <div className="max-w-md w-full space-y-6">
        {/* Error Icon */}
        <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center ${colorClass}`}>
          {icon}
        </div>

        {/* Error Title */}
        <div className="text-center space-y-2">
          <h2 className="text-xl font-semibold text-foreground">
            {category === 'rate_limit' && 'Rate Limit Reached'}
            {category === 'network' && 'Connection Error'}
            {category === 'timeout' && 'Request Timeout'}
            {category === 'daemon' && 'Service Unavailable'}
            {!['rate_limit', 'network', 'timeout', 'daemon'].includes(category) && 'Something Went Wrong'}
          </h2>
          <p className="text-sm text-muted-foreground">{userMessage}</p>
        </div>

        {/* Retry Timer */}
        {isRetrying && retryText && (
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>Retrying in {retryText}...</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col gap-2">
          {canRetry && !isRetrying && (
            <button
              onClick={onRetry}
              className="flex items-center justify-center gap-2 w-full px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry ({maxRetries - retryCount} attempts left)</span>
            </button>
          )}

          <button
            onClick={onReset}
            className="flex items-center justify-center gap-2 w-full px-4 py-2 bg-muted text-foreground rounded-lg hover:bg-muted/80 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Chat</span>
          </button>

          <button
            onClick={onGoHome}
            className="flex items-center justify-center gap-2 w-full px-4 py-2 border border-border rounded-lg hover:bg-muted/50 transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Go to Chat Home</span>
          </button>
        </div>

        {/* Session Recovery Info */}
        {sessionId && (
          <div className="text-center">
            <p className="text-xs text-muted-foreground">
              Session ID: <code className="bg-muted px-1 rounded">{sessionId.slice(0, 8)}...</code>
            </p>
          </div>
        )}

        {/* Error Details Toggle */}
        <button
          onClick={() => setShowDetails(!showDetails)}
          className="flex items-center justify-center gap-1 w-full text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <span>Technical Details</span>
          {showDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {/* Error Details */}
        {showDetails && error && (
          <div className="bg-muted/50 border border-border rounded-lg p-3 text-xs font-mono overflow-auto max-h-32">
            <div className="text-red-500 mb-2">{error.message}</div>
            {error.stack && (
              <pre className="text-muted-foreground whitespace-pre-wrap text-[10px]">
                {error.stack.split('\n').slice(0, 5).join('\n')}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

// ============================================================================
// Connection Status Indicator
// ============================================================================

interface ConnectionStatusProps {
  isConnected: boolean;
  isReconnecting?: boolean;
  reconnectAttempt?: number;
  maxReconnectAttempts?: number;
}

export const ConnectionStatus = memo(function ConnectionStatus({
  isConnected,
  isReconnecting = false,
  reconnectAttempt = 0,
  maxReconnectAttempts = 5,
}: ConnectionStatusProps) {
  if (isConnected) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-green-500">
        <Wifi className="w-3.5 h-3.5" />
        <span>Connected</span>
      </div>
    );
  }

  if (isReconnecting) {
    return (
      <div className="flex items-center gap-1.5 text-xs text-amber-500">
        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
        <span>
          Reconnecting ({reconnectAttempt}/{maxReconnectAttempts})...
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 text-xs text-red-500">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Disconnected</span>
    </div>
  );
});

// ============================================================================
// Inline Error Display
// ============================================================================

interface InlineErrorProps {
  error: NCOError | Error | string;
  onDismiss?: () => void;
  onRetry?: () => void;
  className?: string;
}

export const InlineError = memo(function InlineError({
  error,
  onDismiss,
  onRetry,
  className = '',
}: InlineErrorProps) {
  const message = typeof error === 'string'
    ? error
    : 'message' in error
    ? error.message
    : 'An error occurred';

  const ncoError = typeof error === 'object' && 'category' in error
    ? (error as NCOError)
    : null;

  const category = ncoError?.category || 'unknown';
  const colorClass = ERROR_COLORS[category] || ERROR_COLORS.default;

  return (
    <div className={`flex items-start gap-3 p-3 rounded-lg ${colorClass.split(' ')[1]} border border-current/20 ${className}`}>
      <AlertTriangle className={`w-5 h-5 flex-shrink-0 ${colorClass.split(' ')[0]}`} />
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground">{message}</p>
        {ncoError?.retryAfterMs && (
          <p className="text-xs text-muted-foreground mt-1">
            Retry after {Math.ceil(ncoError.retryAfterMs / 1000)}s
          </p>
        )}
      </div>
      <div className="flex items-center gap-1">
        {onRetry && ncoError?.retryable !== false && (
          <button
            onClick={onRetry}
            className="p-1 hover:bg-white/10 rounded transition-colors"
            title="Retry"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="p-1 hover:bg-white/10 rounded transition-colors"
            title="Dismiss"
          >
            <span className="text-lg leading-none">&times;</span>
          </button>
        )}
      </div>
    </div>
  );
});

// ============================================================================
// useErrorRecovery Hook
// ============================================================================

interface UseErrorRecoveryOptions {
  maxRetries?: number;
  baseDelay?: number;
  maxDelay?: number;
  onError?: (error: Error) => void;
  onRecovery?: () => void;
}

interface ErrorRecoveryState {
  error: NCOError | null;
  isRecovering: boolean;
  retryCount: number;
  canRetry: boolean;
}

export function useErrorRecovery(options: UseErrorRecoveryOptions = {}): {
  state: ErrorRecoveryState;
  setError: (error: Error | NCOError | null) => void;
  retry: () => Promise<void>;
  reset: () => void;
} {
  const {
    maxRetries = 3,
    baseDelay = 1000,
    maxDelay = 30000,
    onError,
    onRecovery,
  } = options;

  const [state, setState] = useState<ErrorRecoveryState>({
    error: null,
    isRecovering: false,
    retryCount: 0,
    canRetry: true,
  });

  const setError = useCallback((error: Error | NCOError | null) => {
    if (!error) {
      setState({
        error: null,
        isRecovering: false,
        retryCount: 0,
        canRetry: true,
      });
      return;
    }

    const ncoError = 'category' in error
      ? (error as NCOError)
      : handleError(error, { autoLog: false, consoleLog: false });

    setState((prev) => ({
      ...prev,
      error: ncoError,
      canRetry: ncoError.retryable && prev.retryCount < maxRetries,
    }));

    if (onError && error instanceof Error) {
      onError(error);
    }
  }, [maxRetries, onError]);

  const retry = useCallback(async () => {
    if (!state.canRetry || state.isRecovering) return;

    setState((prev) => ({ ...prev, isRecovering: true }));

    const delay = Math.min(
      baseDelay * Math.pow(2, state.retryCount),
      maxDelay
    );

    await new Promise((resolve) => setTimeout(resolve, delay));

    setState((prev) => ({
      error: null,
      isRecovering: false,
      retryCount: prev.retryCount + 1,
      canRetry: prev.retryCount + 1 < maxRetries,
    }));

    if (onRecovery) {
      onRecovery();
    }
  }, [state.canRetry, state.isRecovering, state.retryCount, baseDelay, maxDelay, maxRetries, onRecovery]);

  const reset = useCallback(() => {
    setState({
      error: null,
      isRecovering: false,
      retryCount: 0,
      canRetry: true,
    });
  }, []);

  return { state, setError, retry, reset };
}

export default ChatErrorBoundary;
