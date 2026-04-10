/**
 * ResponseGrid - Grid Layout for Parallel AI Responses
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Clock, CheckCircle, XCircle, RefreshCw, Copy, Check, ThumbsUp, ThumbsDown } from 'lucide-react';
import { AIAvatar } from './AIAvatar';
import type { ChatMessage, AIInfo } from '@/types/chat';
import type { MessageFeedback } from '@/types/sse-events';

interface ResponseGridProps {
  responses: Map<string, {
    ai: AIInfo | string;
    message?: ChatMessage;
    status: 'pending' | 'processing' | 'completed' | 'error';
    startTime?: number;
    endTime?: number;
    error?: string;
  }>;
  onRetry?: (aiId: string) => void;
  failedRequests?: Map<string, { query: string; ai: string }>;
}

export const ResponseGrid: React.FC<ResponseGridProps> = ({ responses, onRetry, failedRequests }) => {
  const [elapsedTimes, setElapsedTimes] = useState<Map<string, number>>(new Map());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedbackState, setFeedbackState] = useState<Record<string, MessageFeedback>>({});

  // Copy message content
  const handleCopy = async (aiId: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(aiId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (error) {
      console.error('Failed to copy:', error);
    }
  };

  // Handle feedback
  const handleFeedback = (messageId: string, feedback: MessageFeedback) => {
    const currentFeedback = feedbackState[messageId];
    const newFeedback = currentFeedback === feedback ? null : feedback;
    setFeedbackState(prev => ({ ...prev, [messageId]: newFeedback }));
    // Save to API
    fetch('/api/chat/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId, feedback: newFeedback }),
    }).catch(err => console.error('Failed to save feedback:', err));
  };

  // Update elapsed time for loading AIs every second (only when processing)
  useEffect(() => {
    // 🔥 처리 중인 응답이 없으면 인터벌 실행 안함
    const hasProcessingResponses = Array.from(responses.values()).some(
      data => (data.status === 'pending' || data.status === 'processing') && data.startTime
    );

    if (!hasProcessingResponses) {
      return;
    }

    const interval = setInterval(() => {
      const newElapsedTimes = new Map<string, number>();
      responses.forEach((data, aiId) => {
        if ((data.status === 'pending' || data.status === 'processing') && data.startTime) {
          newElapsedTimes.set(aiId, Date.now() - data.startTime);
        }
      });
      setElapsedTimes(newElapsedTimes);
    }, 1000);

    return () => clearInterval(interval);
  }, [responses]);

  const formatDuration = (start?: number, end?: number) => {
    if (!start) return '0s';
    const duration = (end || Date.now()) - start;
    return `${(duration / 1000).toFixed(1)}s`;
  };

  const formatElapsedTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    return `${seconds}s...`;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-gray-400" />;
      case 'processing':
        return <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return null;
    }
  };

  // Sort responses: completed first, then errors, then loading (pending/processing)
  const sortedResponses = Array.from(responses.entries()).sort(([, a], [, b]) => {
    const statusPriority = { completed: 0, error: 1, processing: 2, pending: 3 };
    return statusPriority[a.status] - statusPriority[b.status];
  });

  return (
    <div className={`grid gap-4 ${
      sortedResponses.length === 1 ? 'grid-cols-1' :
      sortedResponses.length === 2 ? 'grid-cols-2' :
      sortedResponses.length <= 4 ? 'grid-cols-2' :
      'grid-cols-3'
    }`}>
      <AnimatePresence mode="popLayout">
        {sortedResponses.map(([aiId, data]) => {
          const elapsedTime = elapsedTimes.get(aiId);
          const isLoading = data.status === 'pending' || data.status === 'processing';

          return (
            <motion.div
              key={aiId}
              layout
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -20 }}
              transition={{
                layout: { duration: 0.3, ease: 'easeInOut' },
                opacity: { duration: 0.2 },
                scale: { duration: 0.2 },
                y: { duration: 0.2 }
              }}
              className={`border rounded-lg p-4 bg-card hover:shadow-lg transition-shadow ${
                data.status === 'completed' ? 'border-green-500/30 bg-green-500/5' :
                data.status === 'error' ? 'border-red-500/30 bg-red-500/5' :
                'border-border'
              }`}
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <AIAvatar ai={data.ai} size="sm" showStatus />
                  <span className="text-sm font-medium">
                    {typeof data.ai === 'string' ? data.ai : data.ai.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {isLoading && elapsedTime !== undefined && (
                    <span className="text-xs text-muted-foreground font-mono">
                      {formatElapsedTime(elapsedTime)}
                    </span>
                  )}
                  {getStatusIcon(data.status)}
                </div>
              </div>

              {/* Content */}
              <div className="min-h-[100px] mb-3">
                {data.status === 'pending' && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center justify-center h-full text-muted-foreground"
                  >
                    <Clock className="h-4 w-4 mb-2" />
                    <span className="text-sm">Waiting...</span>
                    {elapsedTime !== undefined && (
                      <span className="text-xs mt-1 font-mono opacity-60">
                        {formatElapsedTime(elapsedTime)}
                      </span>
                    )}
                  </motion.div>
                )}

                {data.status === 'processing' && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex flex-col items-center justify-center h-full text-muted-foreground"
                  >
                    <Loader2 className="h-4 w-4 mb-2 animate-spin" />
                    <span className="text-sm">Processing...</span>
                    {elapsedTime !== undefined && (
                      <span className="text-xs mt-1 font-mono opacity-60">
                        {formatElapsedTime(elapsedTime)}
                      </span>
                    )}
                  </motion.div>
                )}

                {data.status === 'completed' && data.message && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                    className="text-sm whitespace-pre-wrap break-words"
                  >
                    {data.message.content}
                    {/* Action buttons */}
                    <div className="flex items-center gap-2 mt-3 pt-2 border-t border-border/50">
                      <button
                        onClick={() => handleCopy(aiId, data.message!.content)}
                        className="p-1.5 hover:bg-muted rounded transition-colors"
                        title="Copy response"
                      >
                        {copiedId === aiId ? (
                          <Check className="h-3.5 w-3.5 text-green-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </button>
                      <button
                        onClick={() => handleFeedback(data.message!.id, 'like')}
                        className={`p-1.5 rounded transition-colors ${
                          feedbackState[data.message!.id] === 'like'
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-600'
                            : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                        }`}
                        title="Like"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleFeedback(data.message!.id, 'dislike')}
                        className={`p-1.5 rounded transition-colors ${
                          feedbackState[data.message!.id] === 'dislike'
                            ? 'bg-red-100 dark:bg-red-900/30 text-red-600'
                            : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                        }`}
                        title="Dislike"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {data.status === 'error' && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col items-center justify-center h-full text-red-500"
                  >
                    <div className="flex items-center mb-2">
                      <XCircle className="h-4 w-4 mr-2" />
                      <span className="text-sm font-medium">Error</span>
                    </div>
                    {data.error && (
                      <span className="text-xs text-red-400 text-center max-w-full break-words px-2 mb-3">
                        {data.error.length > 100 ? data.error.substring(0, 100) + '...' : data.error}
                      </span>
                    )}
                    {onRetry && failedRequests?.has(aiId) && (
                      <button
                        onClick={() => onRetry(aiId)}
                        className="mt-2 px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 rounded text-xs font-medium transition-colors flex items-center gap-1.5"
                        title="Retry this request"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Retry
                      </button>
                    )}
                  </motion.div>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-2">
                <span>Duration: {formatDuration(data.startTime, data.endTime)}</span>
                {data.message && (
                  <span>{new Date(data.message.timestamp).toLocaleTimeString()}</span>
                )}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
