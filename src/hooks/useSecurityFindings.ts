/**
 * useSecurityFindings Hook
 *
 * 보안 취약점 데이터 페칭 및 상태 관리 훅
 * - GET /api/security/findings?status=open 호출
 * - POST /api/security/workflow 개별 처리
 * - POST /api/security/batch-fix-vulns 일괄 처리
 * - React Query 캐싱
 * - 에러 핸들링
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Finding } from '@/components/security/OpenFindingsPanel';

import { logger } from '@/lib/logger';
// =======================
// Types
// =======================

interface FindingsResponse {
  findings: Finding[];
  total: number;
  openCount: number;
  fixedCount: number;
}

interface WorkflowResponse {
  workflow: {
    id: string;
    findingId: string;
    status: string;
  };
  message: string;
}

interface BatchFixResponse {
  success: boolean;
  results: Array<{
    id: string;
    status: 'fixed' | 'failed';
    error?: string;
  }>;
  totalProcessed: number;
  fixedCount: number;
}

// =======================
// API Functions
// =======================

async function fetchOpenFindings(): Promise<FindingsResponse> {
  const response = await fetch('/api/security/findings?status=open');
  if (!response.ok) {
    throw new Error('Failed to fetch findings');
  }
  return response.json();
}

async function resolveVulnerability(findingId: string): Promise<WorkflowResponse> {
  const response = await fetch('/api/security/workflow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ findingId, useRealAI: true }),
  });
  if (!response.ok) {
    throw new Error('Failed to start workflow');
  }
  return response.json();
}

async function dismissVulnerability(findingId: string): Promise<{ success: boolean }> {
  const response = await fetch(`/api/security/findings/${findingId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'dismissed' }),
  });
  if (!response.ok) {
    throw new Error('Failed to dismiss finding');
  }
  return response.json();
}

async function batchFixVulnerabilities(findingIds: string[]): Promise<BatchFixResponse> {
  logger.info('[useSecurityFindings] Starting batch fix for', findingIds.length, 'findings');
  const results: Array<{ id: string; status: 'fixed' | 'failed'; error?: string }> = [];

  for (const findingId of findingIds) {
    try {
      logger.info('[useSecurityFindings] Fixing:', findingId);
      const response = await fetch('/api/security/quick-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ findingId }),
      });

      if (response.ok) {
        const data = await response.json();
        logger.info('[useSecurityFindings] Fixed:', findingId, data.success);
        results.push({ id: findingId, status: 'fixed' });
      } else {
        const error = await response.json();
        logger.error('[useSecurityFindings] Failed:', findingId, error);
        results.push({ id: findingId, status: 'failed', error: error.error || 'Unknown error' });
      }
    } catch (err) {
      logger.error('[useSecurityFindings] Error:', findingId, err);
      results.push({ id: findingId, status: 'failed', error: err instanceof Error ? err.message : 'Network error' });
    }
  }

  logger.info('[useSecurityFindings] Batch fix complete:', results.filter(r => r.status === 'fixed').length, 'fixed');
  return {
    success: true,
    results,
    totalProcessed: findingIds.length,
    fixedCount: results.filter(r => r.status === 'fixed').length,
  };
}

// =======================
// Hook
// =======================

export function useSecurityFindings() {
  const queryClient = useQueryClient();

  // Query: Fetch open findings
  const {
    data,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['security', 'findings', 'open'],
    queryFn: fetchOpenFindings,
    staleTime: 30000, // 30 seconds
    refetchOnWindowFocus: true,
  });

  // Mutation: Resolve single vulnerability
  const resolveMutation = useMutation({
    mutationFn: resolveVulnerability,
    onSuccess: () => {
      // Invalidate findings cache to trigger refetch
      queryClient.invalidateQueries({ queryKey: ['security', 'findings'] });
      // Also invalidate fix report
      queryClient.invalidateQueries({ queryKey: ['security', 'fix-report'] });
    },
  });

  // Mutation: Dismiss single vulnerability
  const dismissMutation = useMutation({
    mutationFn: dismissVulnerability,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['security', 'findings'] });
    },
  });

  // Mutation: Batch fix vulnerabilities
  const batchFixMutation = useMutation({
    mutationFn: batchFixVulnerabilities,
    onSuccess: (data) => {
      logger.info('[useSecurityFindings] Mutation success:', data);
      queryClient.invalidateQueries({ queryKey: ['security', 'findings'] });
      queryClient.invalidateQueries({ queryKey: ['security', 'fix-report'] });
    },
    onError: (error) => {
      logger.error('[useSecurityFindings] Mutation error:', error);
    },
  });

  // Handlers
  const handleResolve = async (findingId: string) => {
    logger.info('[useSecurityFindings] handleResolve called:', findingId);
    await resolveMutation.mutateAsync(findingId);
  };

  const handleDismiss = async (findingId: string) => {
    logger.info('[useSecurityFindings] handleDismiss called:', findingId);
    await dismissMutation.mutateAsync(findingId);
  };

  const handleBatchResolve = async (findingIds: string[]) => {
    logger.info('[useSecurityFindings] handleBatchResolve called:', findingIds);
    try {
      const result = await batchFixMutation.mutateAsync(findingIds);
      logger.info('[useSecurityFindings] handleBatchResolve result:', result);
      return result;
    } catch (error) {
      logger.error('[useSecurityFindings] handleBatchResolve error:', error);
      throw error;
    }
  };

  const handleRefresh = () => {
    refetch();
  };

  return {
    // Data
    findings: data?.findings || [],
    total: data?.total || 0,
    openCount: data?.openCount || 0,
    fixedCount: data?.fixedCount || 0,

    // Loading states
    isLoading,
    isResolving: resolveMutation.isPending,
    isDismissing: dismissMutation.isPending,
    isBatchFixing: batchFixMutation.isPending,

    // Errors
    error: error?.message || null,
    resolveError: resolveMutation.error?.message || null,
    dismissError: dismissMutation.error?.message || null,
    batchFixError: batchFixMutation.error?.message || null,

    // Handlers
    onResolve: handleResolve,
    onDismiss: handleDismiss,
    onBatchResolve: handleBatchResolve,
    onRefresh: handleRefresh,
  };
}

export default useSecurityFindings;
