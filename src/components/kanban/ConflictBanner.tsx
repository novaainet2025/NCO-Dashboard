/**
 * Conflict Banner Component
 * Git 충돌 또는 작업 충돌 표시 및 해결
 */

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle, X, GitMerge, FileWarning, ChevronDown, ChevronRight,
  Check, XCircle, RefreshCw, Eye, Code, FileCode
} from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ConflictInfo {
  id: string;
  type: 'git' | 'task' | 'file';
  title: string;
  description: string;
  file?: string;
  taskIds?: string[];
  severity: 'warning' | 'error' | 'critical';
  createdAt: string;
  details?: {
    ours?: string;
    theirs?: string;
    base?: string;
  };
}

interface ConflictBannerProps {
  conflicts: ConflictInfo[];
  onResolve: (conflictId: string, resolution: 'accept-ours' | 'accept-theirs' | 'manual') => Promise<void>;
  onDismiss?: (conflictId: string) => void;
  onViewDetails?: (conflict: ConflictInfo) => void;
  className?: string;
}

export function ConflictBanner({
  conflicts,
  onResolve,
  onDismiss,
  onViewDetails,
  className,
}: ConflictBannerProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const handleResolve = useCallback(async (
    conflictId: string,
    resolution: 'accept-ours' | 'accept-theirs' | 'manual'
  ) => {
    setResolvingId(conflictId);
    try {
      await onResolve(conflictId, resolution);
    } finally {
      setResolvingId(null);
    }
  }, [onResolve]);

  if (conflicts.length === 0) return null;

  const criticalCount = conflicts.filter(c => c.severity === 'critical').length;
  const errorCount = conflicts.filter(c => c.severity === 'error').length;

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className={cn(
        'border rounded-lg overflow-hidden',
        criticalCount > 0 ? 'border-red-500 bg-red-500/10' :
        errorCount > 0 ? 'border-orange-500 bg-orange-500/10' :
        'border-yellow-500 bg-yellow-500/10',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className={cn(
            'h-5 w-5',
            criticalCount > 0 ? 'text-red-500' :
            errorCount > 0 ? 'text-orange-500' :
            'text-yellow-500'
          )} />
          <span className="font-medium">
            {conflicts.length} Conflict{conflicts.length > 1 ? 's' : ''} Detected
          </span>
          {criticalCount > 0 && (
            <span className="px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">
              {criticalCount} Critical
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setExpandedId(expandedId ? null : conflicts[0]?.id)}
            className="text-sm text-muted-foreground hover:text-foreground"
          >
            {expandedId ? 'Collapse' : 'Expand'}
          </button>
        </div>
      </div>

      {/* Conflict List */}
      <div className="border-t">
        {conflicts.map((conflict) => (
          <ConflictItem
            key={conflict.id}
            conflict={conflict}
            isExpanded={expandedId === conflict.id}
            isResolving={resolvingId === conflict.id}
            onToggle={() => setExpandedId(expandedId === conflict.id ? null : conflict.id)}
            onResolve={(resolution) => handleResolve(conflict.id, resolution)}
            onDismiss={onDismiss ? () => onDismiss(conflict.id) : undefined}
            onViewDetails={onViewDetails ? () => onViewDetails(conflict) : undefined}
          />
        ))}
      </div>
    </motion.div>
  );
}

function ConflictItem({
  conflict,
  isExpanded,
  isResolving,
  onToggle,
  onResolve,
  onDismiss,
  onViewDetails,
}: {
  conflict: ConflictInfo;
  isExpanded: boolean;
  isResolving: boolean;
  onToggle: () => void;
  onResolve: (resolution: 'accept-ours' | 'accept-theirs' | 'manual') => void;
  onDismiss?: () => void;
  onViewDetails?: () => void;
}) {
  const typeIcon = {
    git: <GitMerge className="h-4 w-4" />,
    task: <FileWarning className="h-4 w-4" />,
    file: <FileCode className="h-4 w-4" />,
  };

  const severityColor = {
    warning: 'text-yellow-500',
    error: 'text-orange-500',
    critical: 'text-red-500',
  };

  return (
    <div className="border-b last:border-b-0">
      {/* Conflict Header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 p-3 hover:bg-accent/50 transition-colors text-left"
      >
        {isExpanded ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        )}

        <span className={severityColor[conflict.severity]}>
          {typeIcon[conflict.type]}
        </span>

        <div className="flex-1 min-w-0">
          <div className="font-medium text-sm truncate">{conflict.title}</div>
          {conflict.file && (
            <div className="text-xs text-muted-foreground truncate">
              {conflict.file}
            </div>
          )}
        </div>

        <span className={cn(
          'px-2 py-0.5 text-xs rounded-full capitalize',
          conflict.severity === 'critical' ? 'bg-red-500/20 text-red-500' :
          conflict.severity === 'error' ? 'bg-orange-500/20 text-orange-500' :
          'bg-yellow-500/20 text-yellow-500'
        )}>
          {conflict.severity}
        </span>
      </button>

      {/* Expanded Content */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 pl-10 space-y-3">
              {/* Description */}
              <p className="text-sm text-muted-foreground">
                {conflict.description}
              </p>

              {/* Diff Preview (for git conflicts) */}
              {conflict.details && conflict.type === 'git' && (
                <div className="bg-background rounded-lg overflow-hidden border">
                  {conflict.details.ours && (
                    <div className="border-b">
                      <div className="px-3 py-1 bg-green-500/10 text-green-600 text-xs font-medium">
                        Ours (Current)
                      </div>
                      <pre className="p-2 text-xs overflow-x-auto max-h-24">
                        {conflict.details.ours}
                      </pre>
                    </div>
                  )}
                  {conflict.details.theirs && (
                    <div>
                      <div className="px-3 py-1 bg-blue-500/10 text-blue-600 text-xs font-medium">
                        Theirs (Incoming)
                      </div>
                      <pre className="p-2 text-xs overflow-x-auto max-h-24">
                        {conflict.details.theirs}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {/* Resolution Actions */}
              <div className="flex flex-wrap gap-2">
                {conflict.type === 'git' && (
                  <>
                    <button
                      onClick={() => onResolve('accept-ours')}
                      disabled={isResolving}
                      className="flex items-center gap-1 px-3 py-1.5 text-sm bg-green-500/10 text-green-600 rounded-lg hover:bg-green-500/20 disabled:opacity-50"
                    >
                      {isResolving ? (
                        <RefreshCw className="h-3 w-3 animate-spin" />
                      ) : (
                        <Check className="h-3 w-3" />
                      )}
                      Accept Ours
                    </button>
                    <button
                      onClick={() => onResolve('accept-theirs')}
                      disabled={isResolving}
                      className="flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-500/10 text-blue-600 rounded-lg hover:bg-blue-500/20 disabled:opacity-50"
                    >
                      {isResolving ? (
                        <RefreshCw className="h-3 w-3 animate-spin" />
                      ) : (
                        <Check className="h-3 w-3" />
                      )}
                      Accept Theirs
                    </button>
                  </>
                )}

                <button
                  onClick={() => onResolve('manual')}
                  disabled={isResolving}
                  className="flex items-center gap-1 px-3 py-1.5 text-sm bg-accent rounded-lg hover:bg-accent/80 disabled:opacity-50"
                >
                  <Code className="h-3 w-3" />
                  Resolve Manually
                </button>

                {onViewDetails && (
                  <button
                    onClick={onViewDetails}
                    className="flex items-center gap-1 px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
                  >
                    <Eye className="h-3 w-3" />
                    View Details
                  </button>
                )}

                {onDismiss && (
                  <button
                    onClick={onDismiss}
                    className="flex items-center gap-1 px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground ml-auto"
                  >
                    <XCircle className="h-3 w-3" />
                    Dismiss
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Compact conflict indicator for toolbar
export function ConflictIndicator({
  count,
  hasCritical,
  onClick,
}: {
  count: number;
  hasCritical: boolean;
  onClick: () => void;
}) {
  if (count === 0) return null;

  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 px-2 py-1 rounded-lg text-sm font-medium',
        hasCritical
          ? 'bg-red-500/10 text-red-500 hover:bg-red-500/20'
          : 'bg-yellow-500/10 text-yellow-600 hover:bg-yellow-500/20'
      )}
    >
      <AlertTriangle className="h-4 w-4" />
      <span>{count}</span>
    </button>
  );
}

export default ConflictBanner;
