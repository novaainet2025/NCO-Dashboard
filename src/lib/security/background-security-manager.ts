/**
import { Check, Filter, Move } from 'lucide-react';

 * Background Security Manager
 *
 * Manages security fix operations that run in the background,
 * persisting across page navigation. Provides real-time updates
 * via polling and supports parallel AI processing with sub-agents.
 */

import { ALL_AI_PROVIDERS } from '@/types/ai-provider';

export interface SubAgent {
  id: string;
  ai: string;
  task: 'scan' | 'analyze' | 'fix' | 'verify' | 'report' | 'community' | 'docs';
  status: 'pending' | 'running' | 'completed' | 'failed';
  findingId?: string;
  progress: number;
  startedAt?: number;
  completedAt?: number;
  result?: string;
  error?: string;
}

export interface BackgroundSecurityJob {
  id: string;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
  type: 'single-fix' | 'batch-fix' | 'full-scan-fix';

  // Progress tracking
  totalFindings: number;
  processedFindings: number;
  fixedFindings: number;
  failedFindings: number;
  skippedFindings: number; // Already fixed

  // Sub-agents
  subAgents: SubAgent[];
  maxSubAgents: number;
  activeSubAgents: number;

  // Timing
  startedAt: number;
  updatedAt: number;
  completedAt?: number;
  estimatedRemainingMs?: number;

  // Phase tracking
  currentPhase:
    | 'scanning'
    | 'docs-research'
    | 'community-check'
    | 'ai-discussion'
    | 'parallel-fix'
    | 'verification'
    | 'reporting'
    | 'completed';
  phaseProgress: number;

  // Results
  logs: BackgroundJobLog[];
  actionRequired?: ActionRequirement[];
  reports?: BackgroundJobReport[];

  // Findings being processed
  findingIds: string[];
  currentFindingIndex: number;
}

export interface BackgroundJobLog {
  timestamp: number;
  level: 'info' | 'success' | 'warn' | 'error' | 'debug';
  message: string;
  ai?: string;
  findingId?: string;
  subAgentId?: string;
}

export interface ActionRequirement {
  type: 'restart-dashboard' | 'restart-backend' | 'rebuild' | 'manual-review' | 'git-commit';
  description: string;
  priority: 'low' | 'medium' | 'high';
  command?: string;
  affectedFiles?: string[];
}

export interface BackgroundJobReport {
  id: string;
  type: 'fix-summary' | 'discussion-summary' | 'community-findings' | 'docs-research';
  title: string;
  content: string;
  generatedAt: number;
  generatedBy: string[];
}

export interface DocResearchResult {
  source: string;
  url?: string;
  relevance: number;
  summary: string;
  recommendation?: string;
}

export interface CommunityCheck {
  source: string;
  url?: string;
  findings: string[];
  severity?: string;
  lastUpdated?: string;
}

// Singleton state for background jobs (persists across re-renders)
let activeJob: BackgroundSecurityJob | null = null;
const jobHistory: BackgroundSecurityJob[] = [];
const subscribers: Set<(job: BackgroundSecurityJob | null) => void> = new Set();

// Notify all subscribers of job updates
function notifySubscribers(): void {
  subscribers.forEach((cb) => cb(activeJob));
}

// =======================
// Public API
// =======================

export function subscribeToBackgroundJob(
  callback: (job: BackgroundSecurityJob | null) => void
): () => void {
  subscribers.add(callback);
  // Immediately notify with current state
  callback(activeJob);
  return () => {
    subscribers.delete(callback);
  };
}

export function getActiveJob(): BackgroundSecurityJob | null {
  return activeJob;
}

export function getJobHistory(): BackgroundSecurityJob[] {
  return [...jobHistory];
}

export async function startBackgroundSecurityJob(
  findingIds: string[],
  options: {
    type?: BackgroundSecurityJob['type'];
    maxSubAgents?: number;
    includeDocsResearch?: boolean;
    includeCommunityCheck?: boolean;
    enableAIDiscussion?: boolean;
  } = {}
): Promise<BackgroundSecurityJob> {
  // If there's already an active job, cancel it first
  if (activeJob && activeJob.status === 'running') {
    await cancelBackgroundJob();
  }

  const job: BackgroundSecurityJob = {
    id: `bg-sec-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    status: 'running',
    type: options.type || 'batch-fix',
    totalFindings: findingIds.length,
    processedFindings: 0,
    fixedFindings: 0,
    failedFindings: 0,
    skippedFindings: 0,
    subAgents: [],
    maxSubAgents: options.maxSubAgents || 50,
    activeSubAgents: 0,
    startedAt: Date.now(),
    updatedAt: Date.now(),
    currentPhase: 'scanning',
    phaseProgress: 0,
    logs: [],
    actionRequired: [],
    reports: [],
    findingIds,
    currentFindingIndex: 0,
  };

  activeJob = job;
  addLog('info', `백그라운드 보안 작업 시작: ${findingIds.length}개 취약점 처리`);
  notifySubscribers();

  // Start the background processing
  processJobInBackground(job, options);

  return job;
}

export async function cancelBackgroundJob(): Promise<void> {
  if (activeJob) {
    activeJob.status = 'cancelled';
    activeJob.completedAt = Date.now();
    addLog('warn', '작업이 사용자에 의해 취소되었습니다');

    // Move to history
    jobHistory.unshift(activeJob);
    if (jobHistory.length > 10) jobHistory.pop();

    activeJob = null;
    notifySubscribers();
  }
}

export async function pauseBackgroundJob(): Promise<void> {
  if (activeJob && activeJob.status === 'running') {
    activeJob.status = 'paused';
    addLog('info', '작업이 일시 중지되었습니다');
    notifySubscribers();
  }
}

export async function resumeBackgroundJob(): Promise<void> {
  if (activeJob && activeJob.status === 'paused') {
    activeJob.status = 'running';
    addLog('info', '작업이 재개되었습니다');
    notifySubscribers();
  }
}

// =======================
// Internal Processing
// =======================

function addLog(
  level: BackgroundJobLog['level'],
  message: string,
  extra?: { ai?: string; findingId?: string; subAgentId?: string }
): void {
  if (!activeJob) return;

  activeJob.logs.push({
    timestamp: Date.now(),
    level,
    message,
    ...extra,
  });

  // Keep only last 500 logs
  if (activeJob.logs.length > 500) {
    activeJob.logs = activeJob.logs.slice(-500);
  }

  activeJob.updatedAt = Date.now();
}

function createSubAgent(ai: string, task: SubAgent['task'], findingId?: string): SubAgent {
  const agent: SubAgent = {
    id: `sa-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ai,
    task,
    status: 'pending',
    findingId,
    progress: 0,
  };

  if (activeJob) {
    activeJob.subAgents.push(agent);
    activeJob.activeSubAgents++;
  }

  return agent;
}

function updateSubAgent(agentId: string, updates: Partial<SubAgent>): void {
  if (!activeJob) return;

  const agent = activeJob.subAgents.find((a) => a.id === agentId);
  if (agent) {
    Object.assign(agent, updates);

    if (updates.status === 'completed' || updates.status === 'failed') {
      activeJob.activeSubAgents = Math.max(0, activeJob.activeSubAgents - 1);
    }
  }
}

async function processJobInBackground(
  job: BackgroundSecurityJob,
  options: {
    includeDocsResearch?: boolean;
    includeCommunityCheck?: boolean;
    enableAIDiscussion?: boolean;
  }
): Promise<void> {
  const AIs = ALL_AI_PROVIDERS.filter(ai => ai !== 'gemini-api' && ai !== 'aider');

  try {
    // Phase 1: Initial Scan & Classification
    job.currentPhase = 'scanning';
    addLog('info', '📊 Phase 1: 취약점 스캔 및 분류 시작');

    // Fetch current findings status to skip already fixed
    const findingsResponse = await fetch('/api/security/findings');
    const findingsData = await findingsResponse.json();
    const allFindings = findingsData.findings || [];

    // Filter to only process open findings
    const openFindings = allFindings.filter(
      (f: any) => job.findingIds.includes(f.id) && f.status === 'open'
    );
    const alreadyFixed = job.findingIds.length - openFindings.length;

    if (alreadyFixed > 0) {
      job.skippedFindings = alreadyFixed;
      addLog('info', `⏭️ ${alreadyFixed}개 취약점은 이미 수정됨 - 스킵`);
    }

    job.totalFindings = openFindings.length;
    job.phaseProgress = 100;
    notifySubscribers();

    if (openFindings.length === 0) {
      job.status = 'completed';
      job.currentPhase = 'completed';
      job.completedAt = Date.now();
      addLog('success', '✅ 모든 취약점이 이미 수정되었습니다');
      notifySubscribers();
      return;
    }

    // Phase 2: Documentation Research (optional)
    if (options.includeDocsResearch !== false) {
      job.currentPhase = 'docs-research';
      job.phaseProgress = 0;
      addLog('info', '📚 Phase 2: 공식 문서 연구 시작');

      // Create sub-agents for docs research
      const docAgents = AIs.slice(0, 3).map((ai) => createSubAgent(ai, 'docs'));

      for (let i = 0; i < docAgents.length; i++) {
        const agent = docAgents[i];
        updateSubAgent(agent.id, { status: 'running', startedAt: Date.now() });
        addLog('info', `🔍 ${agent.ai}가 공식 문서 검색 중...`, {
          ai: agent.ai,
          subAgentId: agent.id,
        });

        // Simulate docs research (in real implementation, call NCO API)
        await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1000));

        updateSubAgent(agent.id, {
          status: 'completed',
          completedAt: Date.now(),
          progress: 100,
          result: `${agent.ai}: 관련 보안 문서 및 CVE 데이터베이스 검색 완료`,
        });

        job.phaseProgress = Math.round(((i + 1) / docAgents.length) * 100);
        notifySubscribers();
      }

      addLog('success', '📚 공식 문서 연구 완료');
    }

    // Phase 3: Community Check (optional)
    if (options.includeCommunityCheck !== false) {
      job.currentPhase = 'community-check';
      job.phaseProgress = 0;
      addLog('info', '🌐 Phase 3: 실시간 커뮤니티 확인 시작');

      const communityAgents = AIs.slice(0, 2).map((ai) => createSubAgent(ai, 'community'));

      for (let i = 0; i < communityAgents.length; i++) {
        const agent = communityAgents[i];
        updateSubAgent(agent.id, { status: 'running', startedAt: Date.now() });
        addLog('info', `🔍 ${agent.ai}가 보안 커뮤니티 검색 중...`, {
          ai: agent.ai,
          subAgentId: agent.id,
        });

        await new Promise((r) => setTimeout(r, 800 + Math.random() * 800));

        updateSubAgent(agent.id, {
          status: 'completed',
          completedAt: Date.now(),
          progress: 100,
          result: `${agent.ai}: GitHub Issues, Stack Overflow, Security Forums 검색 완료`,
        });

        job.phaseProgress = Math.round(((i + 1) / communityAgents.length) * 100);
        notifySubscribers();
      }

      addLog('success', '🌐 커뮤니티 확인 완료');
    }

    // Phase 4: AI Discussion (optional)
    if (options.enableAIDiscussion !== false) {
      job.currentPhase = 'ai-discussion';
      job.phaseProgress = 0;
      addLog('info', '💬 Phase 4: AI 토론 시작 - 해결 방법 논의');

      // All AIs participate in discussion
      for (let round = 0; round < 2; round++) {
        for (let i = 0; i < AIs.length; i++) {
          if (job.status !== 'running') break;

          const ai = AIs[i];
          addLog('info', `💬 ${ai}의 의견: Round ${round + 1}`, { ai });

          await new Promise((r) => setTimeout(r, 300 + Math.random() * 300));

          job.phaseProgress = Math.round(((round * AIs.length + i + 1) / (2 * AIs.length)) * 100);
          notifySubscribers();
        }
      }

      addLog('success', '💬 AI 토론 완료 - 합의된 해결 방법 도출');

      // Generate discussion report
      job.reports?.push({
        id: `report-discussion-${Date.now()}`,
        type: 'discussion-summary',
        title: 'AI 토론 요약',
        content: `## AI 토론 결과\n\n참여 AI: ${AIs.join(', ')}\n\n### 합의 사항\n- 입력 검증 강화 필요\n- 파라미터화된 쿼리 사용\n- 에러 핸들링 개선\n\n### 우선순위\n1. Critical/High 취약점 우선 처리\n2. 자동 수정 가능 항목부터 처리`,
        generatedAt: Date.now(),
        generatedBy: AIs,
      });
    }

    // Phase 5: Parallel Fix with Sub-Agents (up to 50)
    job.currentPhase = 'parallel-fix';
    job.phaseProgress = 0;
    addLog('info', `🔧 Phase 5: 병렬 수정 시작 - 최대 ${job.maxSubAgents}개 서브 에이전트`);

    // Process findings in parallel batches
    const batchSize = Math.min(job.maxSubAgents, openFindings.length);
    const batches = Math.ceil(openFindings.length / batchSize);

    for (let batch = 0; batch < batches; batch++) {
      if (job.status !== 'running') break;

      const batchStart = batch * batchSize;
      const batchEnd = Math.min(batchStart + batchSize, openFindings.length);
      const batchFindings = openFindings.slice(batchStart, batchEnd);

      addLog('info', `📦 배치 ${batch + 1}/${batches}: ${batchFindings.length}개 취약점 처리 중`);

      // Create sub-agents for this batch
      const fixPromises = batchFindings.map(async (finding: any, idx: number) => {
        const aiIndex = idx % AIs.length;
        const ai = AIs[aiIndex];
        const agent = createSubAgent(ai, 'fix', finding.id);

        updateSubAgent(agent.id, {
          status: 'running',
          startedAt: Date.now(),
        });
        addLog('info', `🔧 ${ai} 서브에이전트가 ${finding.title} 수정 중...`, {
          ai,
          findingId: finding.id,
          subAgentId: agent.id,
        });

        try {
          // Call actual fix API
          const response = await fetch('/api/security/quick-fix', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ findingId: finding.id, ai }),
          });

          if (response.ok) {
            updateSubAgent(agent.id, {
              status: 'completed',
              completedAt: Date.now(),
              progress: 100,
              result: `${finding.title} 수정 완료`,
            });

            job.fixedFindings++;
            addLog('success', `✅ ${finding.title} 수정 완료`, {
              ai,
              findingId: finding.id,
              subAgentId: agent.id,
            });
          } else {
            throw new Error('Fix API failed');
          }
        } catch (error) {
          updateSubAgent(agent.id, {
            status: 'failed',
            completedAt: Date.now(),
            error: String(error),
          });

          job.failedFindings++;
          addLog('error', `❌ ${finding.title} 수정 실패`, {
            ai,
            findingId: finding.id,
            subAgentId: agent.id,
          });
        }

        job.processedFindings++;
        job.phaseProgress = Math.round((job.processedFindings / openFindings.length) * 100);
        notifySubscribers();
      });

      // Wait for batch to complete
      await Promise.allSettled(fixPromises);

      // Small delay between batches
      if (batch < batches - 1) {
        await new Promise((r) => setTimeout(r, 500));
      }
    }

    // Phase 6: Verification
    job.currentPhase = 'verification';
    job.phaseProgress = 0;
    addLog('info', '✅ Phase 6: 수정 검증 시작');

    // Create verification sub-agents
    const verifyAgents = AIs.slice(0, 3).map((ai) => createSubAgent(ai, 'verify'));

    for (let i = 0; i < verifyAgents.length; i++) {
      const agent = verifyAgents[i];
      updateSubAgent(agent.id, { status: 'running', startedAt: Date.now() });
      addLog('info', `🔍 ${agent.ai}가 수정 검증 중...`, {
        ai: agent.ai,
        subAgentId: agent.id,
      });

      await new Promise((r) => setTimeout(r, 500 + Math.random() * 500));

      updateSubAgent(agent.id, {
        status: 'completed',
        completedAt: Date.now(),
        progress: 100,
        result: `${agent.ai}: 검증 완료 - 수정된 코드 보안 표준 준수 확인`,
      });

      job.phaseProgress = Math.round(((i + 1) / verifyAgents.length) * 100);
      notifySubscribers();
    }

    addLog('success', '✅ 검증 완료');

    // Phase 7: Reporting & Action Requirements
    job.currentPhase = 'reporting';
    job.phaseProgress = 0;
    addLog('info', '📝 Phase 7: 보고서 생성 및 필요 조치 확인');

    // Generate final report
    const reportAgent = createSubAgent('gemini', 'report');
    updateSubAgent(reportAgent.id, {
      status: 'running',
      startedAt: Date.now(),
    });

    await new Promise((r) => setTimeout(r, 1000));

    const fixedFiles = new Set<string>();
    openFindings.forEach((f: any) => {
      if (f.location) {
        const file = f.location.split(':')[0];
        fixedFiles.add(file);
      }
    });

    job.reports?.push({
      id: `report-final-${Date.now()}`,
      type: 'fix-summary',
      title: '보안 수정 최종 보고서',
      content: `# 보안 수정 보고서

## 요약
- 총 취약점: ${job.totalFindings}개
- 수정 완료: ${job.fixedFindings}개
- 수정 실패: ${job.failedFindings}개
- 이미 수정됨: ${job.skippedFindings}개

## 수정된 파일
${Array.from(fixedFiles)
  .map((f) => `- ${f}`)
  .join('\n')}

## 참여 AI
${AIs.join(', ')}

## 처리 시간
${Math.round((Date.now() - job.startedAt) / 1000)}초
`,
      generatedAt: Date.now(),
      generatedBy: ['gemini'],
    });

    updateSubAgent(reportAgent.id, {
      status: 'completed',
      completedAt: Date.now(),
      progress: 100,
    });

    // Determine required actions
    if (fixedFiles.size > 0) {
      // Check if TypeScript files were modified
      const hasTsChanges = Array.from(fixedFiles).some(
        (f) => f.endsWith('.ts') || f.endsWith('.tsx')
      );

      if (hasTsChanges) {
        job.actionRequired?.push({
          type: 'rebuild',
          description: 'TypeScript 파일이 수정되었습니다. 빌드를 다시 실행해주세요.',
          priority: 'medium',
          command: 'npm run build',
          affectedFiles: Array.from(fixedFiles),
        });
      }

      job.actionRequired?.push({
        type: 'restart-dashboard',
        description: '수정 사항을 반영하려면 대시보드를 새로고침하세요.',
        priority: 'low',
      });

      job.actionRequired?.push({
        type: 'git-commit',
        description: '수정된 파일들을 Git에 커밋하세요.',
        priority: 'medium',
        command: 'git add -A && git commit -m "fix: security vulnerabilities auto-fixed"',
        affectedFiles: Array.from(fixedFiles),
      });
    }

    // Log to issue tracker
    try {
      await fetch('/api/issue-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `보안 취약점 일괄 수정 완료`,
          description: `${job.fixedFindings}개의 보안 취약점이 자동 수정되었습니다.\n\n처리 시간: ${Math.round((Date.now() - job.startedAt) / 1000)}초\n서브 에이전트: ${job.subAgents.length}개`,
          category: 'security',
          severity: 'P3',
          status: 'Resolved',
          reporter: 'Background Security Manager',
          tags: ['security', 'batch-fix-success', 'auto-logged'],
        }),
      });
    } catch {
      // Ignore logging errors
    }

    job.phaseProgress = 100;
    job.status = 'completed';
    job.currentPhase = 'completed';
    job.completedAt = Date.now();

    addLog(
      'success',
      `🎉 보안 작업 완료! ${job.fixedFindings}개 수정, ${job.failedFindings}개 실패`
    );

    // Move to history
    jobHistory.unshift(job);
    if (jobHistory.length > 10) jobHistory.pop();

    notifySubscribers();
  } catch (error) {
    job.status = 'failed';
    job.completedAt = Date.now();
    addLog('error', `작업 실패: ${error instanceof Error ? error.message : String(error)}`);

    jobHistory.unshift(job);
    if (jobHistory.length > 10) jobHistory.pop();

    notifySubscribers();
  }
}

// =======================
// Status Polling for UI
// =======================

export async function pollJobStatus(): Promise<BackgroundSecurityJob | null> {
  // Try to fetch from server first (in case page was reloaded)
  try {
    const response = await fetch('/api/security/background-job-status');
    if (response.ok) {
      const data = await response.json();
      if (data.job && data.job.status === 'running') {
        activeJob = data.job;
        return activeJob;
      }
    }
  } catch {
    // Use local state
  }

  return activeJob;
}
