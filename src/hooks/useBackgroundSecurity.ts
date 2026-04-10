/**
import { History, Logs } from 'lucide-react';

 * useBackgroundSecurity Hook
 *
 * React hook for managing background security operations.
 * Provides real-time updates even when navigating between pages.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  subscribeToBackgroundJob,
  getActiveJob,
  getJobHistory,
  startBackgroundSecurityJob,
  cancelBackgroundJob,
  pauseBackgroundJob,
  resumeBackgroundJob,
  pollJobStatus,
  type BackgroundSecurityJob,
  type BackgroundJobLog,
  type ActionRequirement,
  type SubAgent,
} from '@/lib/security/background-security-manager';

export interface UseBackgroundSecurityReturn {
  // Current job state
  activeJob: BackgroundSecurityJob | null;
  isRunning: boolean;
  isPaused: boolean;

  // Progress info
  progress: number;
  currentPhase: BackgroundSecurityJob['currentPhase'] | null;
  phaseProgress: number;

  // Sub-agents
  subAgents: SubAgent[];
  activeSubAgents: number;

  // Logs and reports
  logs: BackgroundJobLog[];
  latestLogs: BackgroundJobLog[];
  actionRequired: ActionRequirement[];

  // Statistics
  stats: {
    total: number;
    processed: number;
    fixed: number;
    failed: number;
    skipped: number;
    duration: number;
  };

  // History
  jobHistory: BackgroundSecurityJob[];

  // Actions
  startJob: (findingIds: string[], options?: StartJobOptions) => Promise<void>;
  cancelJob: () => Promise<void>;
  pauseJob: () => Promise<void>;
  resumeJob: () => Promise<void>;

  // Refresh
  refresh: () => Promise<void>;
}

interface StartJobOptions {
  type?: BackgroundSecurityJob['type'];
  maxSubAgents?: number;
  includeDocsResearch?: boolean;
  includeCommunityCheck?: boolean;
  enableAIDiscussion?: boolean;
}

export function useBackgroundSecurity(): UseBackgroundSecurityReturn {
  const [activeJob, setActiveJob] = useState<BackgroundSecurityJob | null>(getActiveJob());
  const [jobHistory, setJobHistory] = useState<BackgroundSecurityJob[]>(getJobHistory());
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // Subscribe to job updates
  useEffect(() => {
    const unsubscribe = subscribeToBackgroundJob((job) => {
      setActiveJob(job);
      setJobHistory(getJobHistory());
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Poll server for job status on mount (handles page reload)
  useEffect(() => {
    const checkServerStatus = async () => {
      const serverJob = await pollJobStatus();
      if (serverJob) {
        setActiveJob(serverJob);
      }
    };

    checkServerStatus();

    // Also poll periodically when a job is running
    pollingRef.current = setInterval(() => {
      if (activeJob?.status === 'running') {
        checkServerStatus();
      }
    }, 2000);

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
      }
    };
  }, [activeJob?.status]);

  // Computed values
  const isRunning = activeJob?.status === 'running';
  const isPaused = activeJob?.status === 'paused';

  const progress = activeJob
    ? Math.round((activeJob.processedFindings / Math.max(activeJob.totalFindings, 1)) * 100)
    : 0;

  const stats = {
    total: activeJob?.totalFindings || 0,
    processed: activeJob?.processedFindings || 0,
    fixed: activeJob?.fixedFindings || 0,
    failed: activeJob?.failedFindings || 0,
    skipped: activeJob?.skippedFindings || 0,
    duration: activeJob
      ? (activeJob.completedAt || Date.now()) - activeJob.startedAt
      : 0,
  };

  const latestLogs = (activeJob?.logs || []).slice(-10);

  // Actions
  const startJob = useCallback(async (findingIds: string[], options?: StartJobOptions) => {
    await startBackgroundSecurityJob(findingIds, {
      type: options?.type || 'batch-fix',
      maxSubAgents: options?.maxSubAgents || 50,
      includeDocsResearch: options?.includeDocsResearch ?? true,
      includeCommunityCheck: options?.includeCommunityCheck ?? true,
      enableAIDiscussion: options?.enableAIDiscussion ?? true,
    });
  }, []);

  const cancelJob = useCallback(async () => {
    await cancelBackgroundJob();
  }, []);

  const pauseJob = useCallback(async () => {
    await pauseBackgroundJob();
  }, []);

  const resumeJob = useCallback(async () => {
    await resumeBackgroundJob();
  }, []);

  const refresh = useCallback(async () => {
    const serverJob = await pollJobStatus();
    if (serverJob) {
      setActiveJob(serverJob);
    }
    setJobHistory(getJobHistory());
  }, []);

  return {
    activeJob,
    isRunning,
    isPaused,
    progress,
    currentPhase: activeJob?.currentPhase || null,
    phaseProgress: activeJob?.phaseProgress || 0,
    subAgents: activeJob?.subAgents || [],
    activeSubAgents: activeJob?.activeSubAgents || 0,
    logs: activeJob?.logs || [],
    latestLogs,
    actionRequired: activeJob?.actionRequired || [],
    stats,
    jobHistory,
    startJob,
    cancelJob,
    pauseJob,
    resumeJob,
    refresh,
  };
}

// =======================
// Phase Display Helpers
// =======================

export const PHASE_LABELS: Record<BackgroundSecurityJob['currentPhase'], string> = {
  scanning: '📊 스캔 및 분류',
  'docs-research': '📚 공식 문서 연구',
  'community-check': '🌐 커뮤니티 확인',
  'ai-discussion': '💬 AI 토론',
  'parallel-fix': '🔧 병렬 수정',
  verification: '✅ 검증',
  reporting: '📝 보고서 생성',
  completed: '🎉 완료',
};

export const ACTION_TYPE_LABELS: Record<ActionRequirement['type'], { label: string; icon: string }> = {
  'restart-dashboard': { label: '대시보드 새로고침', icon: '🔄' },
  'restart-backend': { label: '백엔드 재시작', icon: '⚙️' },
  rebuild: { label: '프로젝트 빌드', icon: '🔨' },
  'manual-review': { label: '수동 검토 필요', icon: '👀' },
  'git-commit': { label: 'Git 커밋', icon: '📦' },
};
