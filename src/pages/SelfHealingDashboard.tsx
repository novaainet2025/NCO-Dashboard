// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/**
 * Self-Healing & Session Memory Dashboard
 *
 * Unified monitoring for:
 * - Circuit Breaker states per AI provider
 * - Recovery attempts and fallback history
 * - Session Memory statistics (Redis/local)
 * - Active sessions and message counts
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  RefreshCw,
  Database,
  Shield,
  AlertCircle,
  CheckCircle2,
  Clock,
  Zap,
  Server,
  Wifi,
  WifiOff,
  TrendingUp,
  BarChart3,
  Users,
  MessageSquare,
} from 'lucide-react';
import {
  circuitBreakerManager,
  CircuitState,
  type CircuitBreakerHealthSummary,
} from '@/lib/governance/circuit-breaker';
import { sessionMemory } from '@/lib/session-memory';
import type { AIProvider } from '@/types/ai-provider';

import { componentLogger } from '@/lib/logger';
// Circuit Breaker state colors
const STATE_COLORS: Record<CircuitState, string> = {
  [CircuitState.CLOSED]: 'bg-green-500',
  [CircuitState.OPEN]: 'bg-red-500',
  [CircuitState.HALF_OPEN]: 'bg-amber-500',
};

const STATE_LABELS: Record<CircuitState, string> = {
  [CircuitState.CLOSED]: '정상',
  [CircuitState.OPEN]: '차단됨',
  [CircuitState.HALF_OPEN]: '테스트 중',
};

interface ProviderCircuitStatus {
  provider: AIProvider;
  state: CircuitState;
  failures: number;
  lastFailure: number | null;
  lastSuccess: number | null;
}

interface MemoryStats {
  localCacheSize: number;
  isRedisAvailable: boolean;
  config: {
    defaultTTL: number;
    maxMessages: number;
  };
}

export function SelfHealingDashboard() {
  const [healthSummary, setHealthSummary] = useState<CircuitBreakerHealthSummary | null>(null);
  const [providerStatuses, setProviderStatuses] = useState<ProviderCircuitStatus[]>([]);
  const [memoryStats, setMemoryStats] = useState<MemoryStats | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Fetch all data
  const fetchData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      // Get circuit breaker health
      const summary = circuitBreakerManager.getHealthSummary();
      setHealthSummary(summary);

      // Get individual provider statuses
      const services = circuitBreakerManager.getServices();
      const statuses: ProviderCircuitStatus[] = services.map(service => {
        const breaker = circuitBreakerManager.getBreaker(service);
        return {
          provider: service.replace('ai:', '') as AIProvider,
          state: breaker.getState(),
          failures: breaker.getStats().failures,
          lastFailure: breaker.getStats().lastFailure,
          lastSuccess: breaker.getStats().lastSuccess,
        };
      });
      setProviderStatuses(statuses);

      // Get memory stats
      const stats = sessionMemory.getStats();
      setMemoryStats(stats);

      setLastUpdated(new Date());
    } catch (error) {
      componentLogger.error('Failed to fetch dashboard data:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Initial fetch and interval
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 10000); // Refresh every 10s
    return () => clearInterval(interval);
  }, [fetchData]);

  // Format time ago
  const formatTimeAgo = (timestamp: number | null) => {
    if (!timestamp) return '-';
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return `${seconds}초 전`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}분 전`;
    const hours = Math.floor(minutes / 60);
    return `${hours}시간 전`;
  };

  return (
      <div className="p-6 space-y-6 max-w-[1400px] mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Shield className="w-6 h-6 text-primary" />
              Self-Healing & Session Memory
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              AI 프로바이더 상태 및 세션 메모리 모니터링
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs text-muted-foreground">
              마지막 업데이트: {lastUpdated.toLocaleTimeString()}
            </span>
            <button
              onClick={fetchData}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              새로고침
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Circuit Breaker Health */}
          <div className="bg-card border rounded-xl p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <Activity className="w-4 h-4" />
              Circuit Breaker
            </div>
            {healthSummary ? (
              <div className="space-y-2">
                <div className="text-2xl font-bold">
                  {healthSummary.healthy} / {healthSummary.total}
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    <span className="px-2 py-0.5 rounded text-xs bg-green-500/20 text-green-400">
                      정상: {healthSummary.closed}
                    </span>
                    {healthSummary.open > 0 && (
                      <span className="px-2 py-0.5 rounded text-xs bg-red-500/20 text-red-400">
                        차단: {healthSummary.open}
                      </span>
                    )}
                    {healthSummary.halfOpen > 0 && (
                      <span className="px-2 py-0.5 rounded text-xs bg-amber-500/20 text-amber-400">
                        테스트: {healthSummary.halfOpen}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground">로딩 중...</div>
            )}
          </div>

          {/* Redis Status */}
          <div className="bg-card border rounded-xl p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <Database className="w-4 h-4" />
              Session Memory
            </div>
            {memoryStats ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  {memoryStats.isRedisAvailable ? (
                    <>
                      <Wifi className="w-5 h-5 text-green-500" />
                      <span className="text-2xl font-bold text-green-500">Redis 연결됨</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-5 h-5 text-amber-500" />
                      <span className="text-2xl font-bold text-amber-500">로컬 캐시</span>
                    </>
                  )}
                </div>
                <div className="text-sm text-muted-foreground">
                  로컬 캐시: {memoryStats.localCacheSize}개 세션
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground">로딩 중...</div>
            )}
          </div>

          {/* Recovery Stats */}
          <div className="bg-card border rounded-xl p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <TrendingUp className="w-4 h-4" />
              복구 통계
            </div>
            <div className="space-y-2">
              <div className="text-2xl font-bold">
                {providerStatuses.filter(p => p.state === CircuitState.CLOSED).length}
              </div>
              <div className="text-sm text-muted-foreground">
                활성 프로바이더
              </div>
            </div>
          </div>

          {/* Config Info */}
          <div className="bg-card border rounded-xl p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-2">
              <Server className="w-4 h-4" />
              설정
            </div>
            {memoryStats ? (
              <div className="space-y-2">
                <div className="text-sm">
                  <span className="text-muted-foreground">TTL: </span>
                  <span className="font-medium">{memoryStats.config ? Math.floor(memoryStats.config.defaultTTL / 3600) : 24}시간</span>
                </div>
                <div className="text-sm">
                  <span className="text-muted-foreground">최대 메시지: </span>
                  <span className="font-medium">{memoryStats.config?.maxMessages ?? 100}개</span>
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground">로딩 중...</div>
            )}
          </div>
        </div>

        {/* Circuit Breaker Details */}
        <div className="bg-card border rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Shield className="w-5 h-5" />
            AI 프로바이더 Circuit Breaker 상태
          </h2>

          {providerStatuses.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left text-sm text-muted-foreground border-b">
                    <th className="pb-3">프로바이더</th>
                    <th className="pb-3">상태</th>
                    <th className="pb-3">실패 횟수</th>
                    <th className="pb-3">마지막 실패</th>
                    <th className="pb-3">마지막 성공</th>
                  </tr>
                </thead>
                <tbody>
                  {providerStatuses.map(status => (
                    <tr key={status.provider} className="border-b border-border/50">
                      <td className="py-3">
                        <span className="font-medium">{status.provider}</span>
                      </td>
                      <td className="py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${STATE_COLORS[status.state]} text-white`}>
                          {status.state === CircuitState.CLOSED && <CheckCircle2 className="w-3 h-3" />}
                          {status.state === CircuitState.OPEN && <AlertCircle className="w-3 h-3" />}
                          {status.state === CircuitState.HALF_OPEN && <Clock className="w-3 h-3" />}
                          {STATE_LABELS[status.state]}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className={status.failures > 0 ? 'text-red-400' : 'text-muted-foreground'}>
                          {status.failures}
                        </span>
                      </td>
                      <td className="py-3 text-sm text-muted-foreground">
                        {formatTimeAgo(status.lastFailure)}
                      </td>
                      <td className="py-3 text-sm text-muted-foreground">
                        {formatTimeAgo(status.lastSuccess)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Shield className="w-12 h-12 mx-auto mb-2 opacity-30" />
              <p>등록된 Circuit Breaker가 없습니다</p>
              <p className="text-sm">AI 프로바이더 사용 시 자동 생성됩니다</p>
            </div>
          )}
        </div>

        {/* Session Memory Info */}
        <div className="bg-card border rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Database className="w-5 h-5" />
            Session Memory 정보
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">연결 상태</h3>
              <div className="flex items-center gap-3">
                {memoryStats?.isRedisAvailable ? (
                  <>
                    <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-green-500 font-medium">Redis 연결됨</span>
                  </>
                ) : (
                  <>
                    <div className="w-3 h-3 rounded-full bg-amber-500" />
                    <span className="text-amber-500 font-medium">로컬 캐시 모드</span>
                  </>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {memoryStats?.isRedisAvailable
                  ? 'Redis를 통해 세션이 영속적으로 저장됩니다.'
                  : '메모리 내 캐시를 사용합니다. 브라우저 새로고침 시 데이터가 유실됩니다.'}
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">캐시 통계</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">활성 세션</span>
                  <span className="font-medium">{memoryStats?.localCacheSize || 0}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">기본 TTL</span>
                  <span className="font-medium">{memoryStats?.config ? Math.floor(memoryStats.config.defaultTTL / 3600) : 24}시간</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="font-medium text-sm text-muted-foreground">사용 패턴</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm">
                  <MessageSquare className="w-4 h-4 text-primary" />
                  <span>IndividualChat: workspace + AI별 세션</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Users className="w-4 h-4 text-primary" />
                  <span>DiscussionChat: 토론별 고유 세션</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Self-Healing Flow Diagram */}
        <div className="bg-card border rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Zap className="w-5 h-5" />
            Self-Healing 동작 원리
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-2">
                <span className="text-primary font-bold">1</span>
              </div>
              <h3 className="font-medium mb-1">요청 실패</h3>
              <p className="text-sm text-muted-foreground">
                AI 프로바이더 응답 실패 감지
              </p>
            </div>

            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center mx-auto mb-2">
                <span className="text-amber-500 font-bold">2</span>
              </div>
              <h3 className="font-medium mb-1">Circuit 확인</h3>
              <p className="text-sm text-muted-foreground">
                Circuit Breaker 상태 확인
              </p>
            </div>

            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center mx-auto mb-2">
                <span className="text-blue-500 font-bold">3</span>
              </div>
              <h3 className="font-medium mb-1">Fallback 실행</h3>
              <p className="text-sm text-muted-foreground">
                대체 프로바이더로 자동 전환
              </p>
            </div>

            <div className="text-center p-4 bg-muted/50 rounded-lg">
              <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-2">
                <span className="text-green-500 font-bold">4</span>
              </div>
              <h3 className="font-medium mb-1">복구 완료</h3>
              <p className="text-sm text-muted-foreground">
                사용자에게 투명하게 응답 전달
              </p>
            </div>
          </div>
        </div>
      </div>
  );
}

export default SelfHealingDashboard;
