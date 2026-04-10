/**
 * AILiveStatus Component
 *
 * Real-time AI status display showing:
 * - Idle (대기 중): Connected and waiting for tasks
 * - Working (작업 중): Currently processing a task
 * - Connected (연결됨): Connected but status unknown
 * - Offline (오프라인): Not connected
 * - Rate Limited (제한됨): Rate limited
 *
 * @module ai/AILiveStatus
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Activity, Loader2, CheckCircle2, XCircle, AlertTriangle,
  Clock, Zap, RefreshCw, ChevronDown, ChevronUp, Wifi, WifiOff
} from 'lucide-react';
import { useAIProviders } from '@/context/AIProviderContext';
import { daemonStore, type DaemonInfo } from '@/stores/daemon-store';
import { extractProviderId } from '@/lib/daemon-utils';
import { useRateLimitStore } from '@/stores/rate-limit-store';

// AI Provider 정의
const AI_PROVIDERS = [
  { id: 'gemini', name: 'Gemini', color: 'blue' },
  { id: 'codex', name: 'Codex', color: 'green' },
  { id: 'ollama', name: 'Ollama', color: 'purple' },
  { id: 'claude-code', name: 'Claude', color: 'orange' },
  { id: 'copilot', name: 'Copilot', color: 'gray' },
  { id: 'cursor-agent', name: 'Cursor', color: 'cyan' },
] as const;

type AIProviderId = typeof AI_PROVIDERS[number]['id'];

// 상태 타입
type AIStatus = 'idle' | 'working' | 'connected' | 'offline' | 'rate_limited' | 'error';

interface AIProviderStatus {
  id: AIProviderId;
  name: string;
  status: AIStatus;
  statusText: string;
  color: string;
  daemonRunning: boolean;
  queueLength: number;
  activeTask: string | null;
  lastActivity: number | null;
  enabled: boolean;
}

interface AILiveStatusProps {
  compact?: boolean;
  showDisabled?: boolean;
  onProviderClick?: (providerId: string) => void;
}

// 상태별 아이콘
function StatusIcon({ status, className = '' }: { status: AIStatus; className?: string }) {
  switch (status) {
    case 'idle':
      return <CheckCircle2 className={`${className} text-green-500`} />;
    case 'working':
      return <Loader2 className={`${className} text-blue-500 animate-spin`} />;
    case 'connected':
      return <Wifi className={`${className} text-emerald-500`} />;
    case 'offline':
      return <WifiOff className={`${className} text-gray-400`} />;
    case 'rate_limited':
      return <AlertTriangle className={`${className} text-yellow-500`} />;
    case 'error':
      return <XCircle className={`${className} text-red-500`} />;
    default:
      return <Activity className={`${className} text-gray-400`} />;
  }
}

// 상태 배지 색상
function getStatusBadgeClass(status: AIStatus): string {
  switch (status) {
    case 'idle':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 border-green-200 dark:border-green-800';
    case 'working':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800';
    case 'connected':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800';
    case 'offline':
      return 'bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400 border-gray-200 dark:border-gray-700';
    case 'rate_limited':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200 dark:border-yellow-800';
    case 'error':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-800';
    default:
      return 'bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400 border-gray-200 dark:border-gray-700';
  }
}

// 상태 텍스트 (한글)
function getStatusText(status: AIStatus): string {
  switch (status) {
    case 'idle': return '대기 중';
    case 'working': return '작업 중';
    case 'connected': return '연결됨';
    case 'offline': return '오프라인';
    case 'rate_limited': return '제한됨';
    case 'error': return '오류';
    default: return '알 수 없음';
  }
}

// 점 애니메이션 색상
function getDotColor(status: AIStatus): string {
  switch (status) {
    case 'idle': return 'bg-green-500';
    case 'working': return 'bg-blue-500';
    case 'connected': return 'bg-emerald-500';
    case 'offline': return 'bg-gray-400';
    case 'rate_limited': return 'bg-yellow-500';
    case 'error': return 'bg-red-500';
    default: return 'bg-gray-400';
  }
}

export function AILiveStatus({
  compact = false,
  showDisabled = false,
  onProviderClick
}: AILiveStatusProps) {
  const [expanded, setExpanded] = useState(false);
  const [providerStatuses, setProviderStatuses] = useState<AIProviderStatus[]>([]);
  const [activeTasks, setActiveTasks] = useState<Record<string, { taskId: string; prompt: string; startTime: number }>>({});
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { providers, isProviderEnabled } = useAIProviders();
  const { isProviderLimited } = useRateLimitStore();

  // 활성 태스크 가져오기
  const fetchActiveTasks = useCallback(async () => {
    try {
      const response = await fetch('/api/ai-live-status');
      if (response.ok) {
        const data = await response.json();
        if (data.activeTasks) {
          setActiveTasks(data.activeTasks);
        }
      }
    } catch (error) {
      console.error('[AILiveStatus] Failed to fetch active tasks:', error);
    }
  }, []);

  // 데몬 상태 구독
  useEffect(() => {
    const unsubscribe = daemonStore.subscribe((state) => {
      const statuses: AIProviderStatus[] = AI_PROVIDERS.map(provider => {
        const enabled = isProviderEnabled(provider.id);
        const contextProvider = providers.find(p => p.id === provider.id);

        // 데몬 정보 찾기
        let daemon: DaemonInfo | undefined;
        for (const ws of state.workspaces) {
          daemon = ws.daemons.find(d =>
            extractProviderId(d.name) === provider.id
          );
          if (daemon) break;
        }

        // 활성 태스크 확인
        const activeTask = activeTasks[provider.id];

        // 상태 결정
        let status: AIStatus = 'offline';
        let statusText = '오프라인';

        if (!enabled) {
          status = 'offline';
          statusText = '비활성화됨';
        } else if (daemon?.throttled || daemon?.ai_status === 'rate_limited' || isProviderLimited(provider.id as any)) {
          status = 'rate_limited';
          statusText = '제한됨';
        } else if (daemon?.ai_status === 'error' || daemon?.status === 'errored') {
          status = 'error';
          statusText = '오류';
        } else if (activeTask) {
          status = 'working';
          statusText = '작업 중';
        } else if (daemon?.running) {
          // 큐에 작업이 있는지 확인
          if (daemon.queue_length > 0) {
            status = 'working';
            statusText = `작업 중 (${daemon.queue_length}개 대기)`;
          } else {
            status = 'idle';
            statusText = '대기 중';
          }
        } else if (contextProvider?.status === 'online') {
          status = 'connected';
          statusText = '연결됨';
        } else {
          status = 'offline';
          statusText = '오프라인';
        }

        return {
          id: provider.id,
          name: provider.name,
          status,
          statusText,
          color: provider.color,
          daemonRunning: daemon?.running ?? false,
          queueLength: daemon?.queue_length ?? 0,
          activeTask: activeTask?.prompt?.substring(0, 50) ?? null,
          lastActivity: activeTask?.startTime ?? null,
          enabled,
        };
      });

      setProviderStatuses(statuses);
      setLastUpdate(new Date());
    });

    // 폴링 시작
    daemonStore.startPolling(3000);

    return () => {
      unsubscribe();
    };
  }, [providers, isProviderEnabled, activeTasks, isProviderLimited]);

  // 활성 태스크 폴링
  useEffect(() => {
    fetchActiveTasks();
    const interval = setInterval(fetchActiveTasks, 2000);
    return () => clearInterval(interval);
  }, [fetchActiveTasks]);

  // 수동 새로고침
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await daemonStore.fetchStatus();
    await fetchActiveTasks();
    setIsRefreshing(false);
  }, [fetchActiveTasks]);

  // 요약 통계
  const summary = useMemo(() => {
    const enabledStatuses = providerStatuses.filter(p => p.enabled);
    return {
      total: enabledStatuses.length,
      idle: enabledStatuses.filter(p => p.status === 'idle').length,
      working: enabledStatuses.filter(p => p.status === 'working').length,
      connected: enabledStatuses.filter(p => p.status === 'connected').length,
      offline: enabledStatuses.filter(p => p.status === 'offline').length,
      rateLimited: enabledStatuses.filter(p => p.status === 'rate_limited').length,
      error: enabledStatuses.filter(p => p.status === 'error').length,
    };
  }, [providerStatuses]);

  // 필터링된 프로바이더
  const filteredProviders = useMemo(() => {
    return showDisabled
      ? providerStatuses
      : providerStatuses.filter(p => p.enabled);
  }, [providerStatuses, showDisabled]);

  // 컴팩트 모드
  if (compact) {
    return (
      <div className="relative">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted/50 hover:bg-muted transition-colors border border-border/50"
          title="AI 실시간 상태"
        >
          <Activity className={`h-4 w-4 ${summary.working > 0 ? 'text-blue-500 animate-pulse' : 'text-green-500'}`} />
          <div className="flex items-center gap-1.5">
            {summary.working > 0 && (
              <span className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400">
                <Loader2 className="h-3 w-3 animate-spin" />
                {summary.working}
              </span>
            )}
            {summary.idle > 0 && (
              <span className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
                <CheckCircle2 className="h-3 w-3" />
                {summary.idle}
              </span>
            )}
            {summary.rateLimited > 0 && (
              <span className="flex items-center gap-1 text-xs text-yellow-600 dark:text-yellow-400">
                <AlertTriangle className="h-3 w-3" />
                {summary.rateLimited}
              </span>
            )}
            {summary.offline > 0 && (
              <span className="flex items-center gap-1 text-xs text-gray-500">
                <WifiOff className="h-3 w-3" />
                {summary.offline}
              </span>
            )}
          </div>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          )}
        </button>

        {/* 확장된 드롭다운 */}
        {expanded && (
          <div
            className="absolute top-full right-0 mt-2 p-4 bg-popover border border-border rounded-lg shadow-lg z-50 min-w-[360px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold">AI 실시간 상태</h3>
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="p-1 hover:bg-muted rounded transition-colors"
                title="새로고침"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {/* 요약 */}
            <div className="flex items-center gap-3 mb-3 pb-3 border-b border-border text-xs">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-green-500" />
                <span className="text-muted-foreground">{summary.idle} 대기</span>
              </div>
              {summary.working > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                  <span className="text-muted-foreground">{summary.working} 작업중</span>
                </div>
              )}
              {summary.rateLimited > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-yellow-500" />
                  <span className="text-muted-foreground">{summary.rateLimited} 제한</span>
                </div>
              )}
              {summary.offline > 0 && (
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-gray-400" />
                  <span className="text-muted-foreground">{summary.offline} 오프라인</span>
                </div>
              )}
            </div>

            {/* 프로바이더 목록 */}
            <div className="space-y-2">
              {filteredProviders.map((provider) => (
                <div
                  key={provider.id}
                  onClick={() => onProviderClick?.(provider.id)}
                  className={`
                    flex items-center justify-between p-2.5 rounded-lg border
                    ${getStatusBadgeClass(provider.status)}
                    ${onProviderClick ? 'cursor-pointer hover:opacity-80' : ''}
                    transition-all
                  `}
                >
                  <div className="flex items-center gap-2.5">
                    {/* 상태 표시 점 */}
                    <div className="relative">
                      <div className={`w-2.5 h-2.5 rounded-full ${getDotColor(provider.status)}`} />
                      {provider.status === 'working' && (
                        <div className={`absolute inset-0 w-2.5 h-2.5 rounded-full ${getDotColor(provider.status)} animate-ping`} />
                      )}
                    </div>
                    {/* 이름 */}
                    <span className="font-medium text-sm">{provider.name}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* 큐 길이 */}
                    {provider.queueLength > 0 && (
                      <span className="text-xs px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                        {provider.queueLength}개 대기
                      </span>
                    )}
                    {/* 상태 배지 */}
                    <span className="text-xs font-medium">
                      {provider.statusText}
                    </span>
                    <StatusIcon status={provider.status} className="h-4 w-4" />
                  </div>
                </div>
              ))}
            </div>

            <div className="text-[10px] text-muted-foreground text-center mt-3 pt-2 border-t border-border">
              마지막 업데이트: {lastUpdate.toLocaleTimeString()}
            </div>
          </div>
        )}
      </div>
    );
  }

  // 풀 모드
  return (
    <div className="bg-card rounded-lg border border-border shadow-sm">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Activity className={`h-5 w-5 ${summary.working > 0 ? 'text-blue-500 animate-pulse' : 'text-green-500'}`} />
          <h2 className="font-semibold">AI 실시간 상태</h2>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="p-2 hover:bg-muted rounded-lg transition-colors"
          title="새로고침"
        >
          <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 border-b border-border bg-muted/30">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 dark:bg-green-900/20">
          <CheckCircle2 className="h-5 w-5 text-green-500" />
          <div>
            <div className="text-xl font-bold text-green-700 dark:text-green-400">{summary.idle}</div>
            <div className="text-xs text-green-600 dark:text-green-500">대기 중</div>
          </div>
        </div>
        <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20">
          <Loader2 className={`h-5 w-5 text-blue-500 ${summary.working > 0 ? 'animate-spin' : ''}`} />
          <div>
            <div className="text-xl font-bold text-blue-700 dark:text-blue-400">{summary.working}</div>
            <div className="text-xs text-blue-600 dark:text-blue-500">작업 중</div>
          </div>
        </div>
        <div className="flex items-center gap-2 p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20">
          <AlertTriangle className="h-5 w-5 text-yellow-500" />
          <div>
            <div className="text-xl font-bold text-yellow-700 dark:text-yellow-400">{summary.rateLimited}</div>
            <div className="text-xs text-yellow-600 dark:text-yellow-500">제한됨</div>
          </div>
        </div>
        <div className="flex items-center gap-2 p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50">
          <WifiOff className="h-5 w-5 text-gray-500" />
          <div>
            <div className="text-xl font-bold text-gray-700 dark:text-gray-400">{summary.offline}</div>
            <div className="text-xs text-gray-600 dark:text-gray-500">오프라인</div>
          </div>
        </div>
      </div>

      {/* 프로바이더 그리드 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
        {filteredProviders.map((provider) => (
          <div
            key={provider.id}
            onClick={() => onProviderClick?.(provider.id)}
            className={`
              p-4 rounded-lg border-2 transition-all
              ${provider.status === 'working'
                ? 'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-900/20'
                : provider.status === 'idle'
                ? 'border-green-300 dark:border-green-700 bg-green-50 dark:bg-green-900/20'
                : provider.status === 'rate_limited'
                ? 'border-yellow-300 dark:border-yellow-700 bg-yellow-50 dark:bg-yellow-900/20'
                : 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50'
              }
              ${onProviderClick ? 'cursor-pointer hover:shadow-md' : ''}
            `}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <div className={`w-3 h-3 rounded-full ${getDotColor(provider.status)}`} />
                  {provider.status === 'working' && (
                    <div className={`absolute inset-0 w-3 h-3 rounded-full ${getDotColor(provider.status)} animate-ping`} />
                  )}
                </div>
                <span className="font-semibold">{provider.name}</span>
              </div>
              <StatusIcon status={provider.status} className="h-5 w-5" />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">상태</span>
                <span className={`
                  text-sm font-medium px-2 py-0.5 rounded
                  ${getStatusBadgeClass(provider.status)}
                `}>
                  {provider.statusText}
                </span>
              </div>

              {provider.queueLength > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">대기열</span>
                  <span className="text-sm font-medium">{provider.queueLength}개</span>
                </div>
              )}

              {provider.activeTask && (
                <div className="pt-2 border-t border-border/50">
                  <div className="text-xs text-muted-foreground mb-1">현재 작업:</div>
                  <div className="text-xs truncate bg-black/5 dark:bg-white/5 px-2 py-1 rounded">
                    {provider.activeTask}...
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="text-xs text-muted-foreground text-center p-3 border-t border-border bg-muted/20">
        마지막 업데이트: {lastUpdate.toLocaleTimeString()} | 자동 새로고침 3초
      </div>
    </div>
  );
}

export default AILiveStatus;
