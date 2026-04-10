/**
 * OpenFindingsPanel Component
 *
 * 미해결 취약점 목록을 표시하고 관리하는 패널
 * - 심각도별 필터링
 * - 개별/일괄 해결 및 무시 기능
 * - 체크박스 선택
 */

import React, { useState, useMemo } from 'react';
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Filter,
  CheckSquare,
  Square,
  Loader2,
  Package,
  X,
} from 'lucide-react';

import { componentLogger } from '@/lib/logger';
// =======================
// Types
// =======================

export interface Finding {
  id: string;
  title: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  source: string;
  affectedPackage?: string;
  status: 'open' | 'fixed';
}

interface Props {
  findings: Finding[];
  isLoading: boolean;
  onResolve: (id: string) => void;
  onDismiss: (id: string) => void;
  onBatchResolve: (ids: string[]) => void;
  onRefresh: () => void;
}

// =======================
// Constants
// =======================

const SEVERITY_COLORS: Record<Finding['severity'], string> = {
  critical: 'bg-red-500/20 text-red-400 border-red-500/30',
  high: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
};

const SEVERITY_LABELS: Record<Finding['severity'], string> = {
  critical: '치명적',
  high: '높음',
  medium: '보통',
  low: '낮음',
};

// =======================
// Severity Badge Component
// =======================

function SeverityBadge({ severity }: { severity: Finding['severity'] }) {
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${SEVERITY_COLORS[severity]}`}>
      {SEVERITY_LABELS[severity]}
    </span>
  );
}

// =======================
// Finding Card Component
// =======================

interface FindingCardProps {
  finding: Finding;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onResolve: (id: string) => void;
  onDismiss: (id: string) => void;
  isProcessing?: boolean;
}

function FindingCard({
  finding,
  isSelected,
  onToggleSelect,
  onResolve,
  onDismiss,
  isProcessing = false,
}: FindingCardProps) {
  return (
    <div
      className={`bg-card border rounded-lg p-4 transition-colors ${
        isSelected ? 'border-blue-500/50 bg-blue-500/5' : 'border-border/50'
      } ${isProcessing ? 'opacity-60 pointer-events-none' : ''}`}
    >
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <button
          onClick={() => onToggleSelect(finding.id)}
          disabled={isProcessing}
          className="mt-0.5 flex-shrink-0"
          aria-label={isSelected ? '선택 해제' : '선택'}
        >
          {isSelected ? (
            <CheckSquare className="w-5 h-5 text-blue-500" />
          ) : (
            <Square className="w-5 h-5 text-gray-500 hover:text-gray-400" />
          )}
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex-1 min-w-0">
              <h4 className="font-semibold text-white mb-1 truncate">{finding.title}</h4>
              <div className="flex items-center gap-2 flex-wrap">
                <SeverityBadge severity={finding.severity} />
                <span className="text-xs text-muted-foreground">{finding.source}</span>
                {finding.affectedPackage && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Package className="w-3 h-3" />
                    <span className="truncate">{finding.affectedPackage}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={() => onResolve(finding.id)}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors disabled:opacity-50 text-sm"
            >
              <CheckCircle className="w-4 h-4" />
              해결
            </button>
            <button
              onClick={() => onDismiss(finding.id)}
              disabled={isProcessing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-500/20 text-gray-400 rounded-lg hover:bg-gray-500/30 transition-colors disabled:opacity-50 text-sm"
            >
              <X className="w-4 h-4" />
              무시
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// =======================
// Main Component
// =======================

export function OpenFindingsPanel({
  findings,
  isLoading,
  onResolve,
  onDismiss,
  onBatchResolve,
  onRefresh,
}: Props) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [severityFilter, setSeverityFilter] = useState<Finding['severity'] | 'all'>('all');
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());

  // Filter open findings only
  const openFindings = useMemo(() => {
    return findings.filter(f => f.status === 'open');
  }, [findings]);

  // Apply severity filter
  const filteredFindings = useMemo(() => {
    if (severityFilter === 'all') {
      return openFindings;
    }
    return openFindings.filter(f => f.severity === severityFilter);
  }, [openFindings, severityFilter]);

  // Statistics
  const stats = useMemo(() => {
    const bySeverity = {
      critical: openFindings.filter(f => f.severity === 'critical').length,
      high: openFindings.filter(f => f.severity === 'high').length,
      medium: openFindings.filter(f => f.severity === 'medium').length,
      low: openFindings.filter(f => f.severity === 'low').length,
    };
    return {
      total: openFindings.length,
      bySeverity,
    };
  }, [openFindings]);

  // Handlers
  const handleToggleSelect = (id: string) => {
    const newSelection = new Set(selectedIds);
    if (newSelection.has(id)) {
      newSelection.delete(id);
    } else {
      newSelection.add(id);
    }
    setSelectedIds(newSelection);
  };

  const handleSelectAll = () => {
    if (selectedIds.size === filteredFindings.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredFindings.map(f => f.id)));
    }
  };

  const handleDeselectAll = () => {
    setSelectedIds(new Set());
  };

  const handleResolve = async (id: string) => {
    setProcessingIds(prev => new Set(prev).add(id));
    try {
      await onResolve(id);
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } finally {
      setProcessingIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleDismiss = async (id: string) => {
    setProcessingIds(prev => new Set(prev).add(id));
    try {
      await onDismiss(id);
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } finally {
      setProcessingIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const handleBatchResolve = async () => {
    if (selectedIds.size === 0) {
      componentLogger.info('[OpenFindingsPanel] No items selected');
      return;
    }

    const ids = Array.from(selectedIds);
    componentLogger.info('[OpenFindingsPanel] Starting batch resolve for:', ids);
    setProcessingIds(new Set(ids));
    try {
      await onBatchResolve(ids);
      componentLogger.info('[OpenFindingsPanel] Batch resolve completed successfully');
      setSelectedIds(new Set());
    } catch (error) {
      componentLogger.error('[OpenFindingsPanel] Batch resolve failed:', error);
      // Don't clear selection on error
    } finally {
      setProcessingIds(new Set());
    }
  };

  const allSelected = filteredFindings.length > 0 && selectedIds.size === filteredFindings.length;
  const someSelected = selectedIds.size > 0 && selectedIds.size < filteredFindings.length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="w-6 h-6 text-blue-500" />
          <div>
            <h2 className="text-xl font-bold">미해결 취약점</h2>
            <p className="text-sm text-muted-foreground">
              {stats.total}개의 미해결 취약점이 있습니다
            </p>
          </div>
        </div>
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          새로고침
        </button>
      </div>

      {/* Statistics */}
      {stats.total > 0 && (
        <div className="grid grid-cols-5 gap-4">
          <div className="bg-card border rounded-lg p-3 text-center">
            <div className="text-2xl font-bold">{stats.total}</div>
            <div className="text-xs text-muted-foreground">전체</div>
          </div>
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-red-400">{stats.bySeverity.critical}</div>
            <div className="text-xs text-muted-foreground">치명적</div>
          </div>
          <div className="bg-orange-500/10 border border-orange-500/30 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-orange-400">{stats.bySeverity.high}</div>
            <div className="text-xs text-muted-foreground">높음</div>
          </div>
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-yellow-400">{stats.bySeverity.medium}</div>
            <div className="text-xs text-muted-foreground">보통</div>
          </div>
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-blue-400">{stats.bySeverity.low}</div>
            <div className="text-xs text-muted-foreground">낮음</div>
          </div>
        </div>
      )}

      {/* Filters and Batch Actions */}
      {stats.total > 0 && (
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            {/* Severity Filter */}
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-muted-foreground" />
              <select
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value as Finding['severity'] | 'all')}
                className="px-3 py-2 bg-background border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="all">전체 심각도</option>
                <option value="critical">치명적</option>
                <option value="high">높음</option>
                <option value="medium">보통</option>
                <option value="low">낮음</option>
              </select>
            </div>

            {/* Selection Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleSelectAll}
                className="px-3 py-1.5 text-sm bg-muted text-muted-foreground rounded-lg hover:bg-muted/80 transition-colors"
              >
                {allSelected ? '전체 해제' : '전체 선택'}
              </button>
              {someSelected && (
                <button
                  onClick={handleDeselectAll}
                  className="px-3 py-1.5 text-sm bg-muted text-muted-foreground rounded-lg hover:bg-muted/80 transition-colors"
                >
                  선택 해제
                </button>
              )}
              {selectedIds.size > 0 && (
                <button
                  onClick={handleBatchResolve}
                  disabled={processingIds.size > 0}
                  className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 transition-colors"
                >
                  {processingIds.size > 0 ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle className="w-4 h-4" />
                  )}
                  선택 항목 해결 ({selectedIds.size})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Findings List */}
      <div className="space-y-3">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12 bg-card border rounded-lg">
            <Loader2 className="w-8 h-8 text-muted-foreground animate-spin mb-3" />
            <p className="text-muted-foreground">로딩 중...</p>
          </div>
        ) : filteredFindings.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 bg-card border rounded-lg">
            {stats.total === 0 ? (
              <>
                <CheckCircle className="w-12 h-12 text-green-500 mb-3" />
                <p className="text-lg font-medium text-white mb-1">모든 취약점이 해결되었습니다!</p>
                <p className="text-sm text-muted-foreground">현재 미해결 취약점이 없습니다.</p>
              </>
            ) : (
              <>
                <Filter className="w-12 h-12 text-muted-foreground mb-3" />
                <p className="text-lg font-medium text-white mb-1">필터 조건에 맞는 취약점이 없습니다</p>
                <p className="text-sm text-muted-foreground">
                  다른 심각도 필터를 선택해보세요.
                </p>
              </>
            )}
          </div>
        ) : (
          filteredFindings.map((finding) => (
            <FindingCard
              key={finding.id}
              finding={finding}
              isSelected={selectedIds.has(finding.id)}
              onToggleSelect={handleToggleSelect}
              onResolve={handleResolve}
              onDismiss={handleDismiss}
              isProcessing={processingIds.has(finding.id)}
            />
          ))
        )}
      </div>
    </div>
  );
}

export default OpenFindingsPanel;
