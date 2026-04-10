/**
 * DaemonStatusPanel - Workspace-based daemon status display component
 *
 * Uses centralized daemon store for consistent state across dashboard.
 * Shows strict workspace isolation with real-time daemon status.
 *
 * Integrated with AIProviderContext - only shows enabled providers.
 */

import { useState, useCallback, useMemo } from 'react';
import {
  Server, CheckCircle2, XCircle, Clock, Activity, Package, RotateCw,
  Play, Square, ShieldAlert, ArrowRightLeft, X, AlertTriangle
} from 'lucide-react';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { toast } from '@/lib/toast';
import { useDaemonStore, type DaemonInfo } from '@/hooks/useDaemonStore';
import { useRateLimits, type AIProvider } from '@/plugins/rate-limits';
import { useAIProviders } from '@/context/AIProviderContext';
import { extractProviderId, isAIWorkerDaemon, AI_PROVIDER_IDS } from '@/lib/daemon-utils';

export function DaemonStatusPanel() {
  const {
    workspaces,
    loading,
    error,
    lastUpdate,
    refresh,
    checkRateLimits,
    startDaemon,
    stopDaemon,
    restartDaemon,
    startAllDaemons,
    stopAllDaemons,
    restartAllDaemons,
    formatDaemonName,
    getRetryTimeText,
  } = useDaemonStore();

  const { availableProviders, getProviderInfo } = useRateLimits();

  // Get enabled providers from context - filter daemons to only show enabled ones
  const { isProviderEnabled, enabledProviders } = useAIProviders();

  // Uses centralized extractProviderId and isAIWorkerDaemon from @/lib/daemon-utils

  // Filter workspaces to only show enabled providers' daemons
  const filteredWorkspaces = useMemo(() => {
    if (!workspaces) return [];

    return workspaces.map(workspace => {
      // Filter daemons to only those whose AI provider is enabled
      const filteredDaemons = workspace.daemons.filter(daemon => {
        // Skip non-AI worker daemons (api-gateway, websocket, etc.)
        if (!isAIWorkerDaemon(daemon.name)) return false;
        const providerName = extractProviderId(daemon.name);
        return isProviderEnabled(providerName);
      });

      const activeDaemons = filteredDaemons.filter(d => d.running);

      return {
        ...workspace,
        daemons: filteredDaemons,
        total_daemon_count: filteredDaemons.length,
        active_daemon_count: activeDaemons.length,
      };
    }).filter(workspace => workspace.daemons.length > 0);
  }, [workspaces, isProviderEnabled]);

  // Local UI state
  const [restartingDaemons, setRestartingDaemons] = useState<Set<string>>(new Set());
  const [startingDaemons, setStartingDaemons] = useState<Set<string>>(new Set());
  const [stoppingDaemons, setStoppingDaemons] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<'start' | 'stop' | 'restart' | null>(null);
  const [rateCheckLoading, setRateCheckLoading] = useState(false);

  // Switch AI modal state
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [switchFromAI, setSwitchFromAI] = useState<string | null>(null);

  const handleRestartDaemon = async (daemonName: string) => {
    if (!confirm(`Restart ${daemonName} daemon?\n\nThis will stop and start the daemon, which may take a few seconds.`)) {
      return;
    }

    setRestartingDaemons(prev => new Set(prev).add(daemonName));
    toast.info(`Restarting ${daemonName} daemon...`);

    const result = await restartDaemon(daemonName);
    if (result.success) {
      toast.success(`${daemonName} daemon restarted successfully!`);
    } else {
      toast.error(`Failed to restart ${daemonName}: ${result.error}`);
    }

    setRestartingDaemons(prev => {
      const newSet = new Set(prev);
      newSet.delete(daemonName);
      return newSet;
    });
  };

  const handleStartDaemon = async (daemonName: string) => {
    setStartingDaemons(prev => new Set(prev).add(daemonName));
    toast.info(`Starting ${daemonName} daemon...`);

    const result = await startDaemon(daemonName);
    if (result.success) {
      toast.success(`${daemonName} daemon started successfully!`);
    } else {
      toast.error(`Failed to start ${daemonName}: ${result.error}`);
    }

    setStartingDaemons(prev => {
      const newSet = new Set(prev);
      newSet.delete(daemonName);
      return newSet;
    });
  };

  const handleStopDaemon = async (daemonName: string) => {
    if (!confirm(`Stop ${daemonName} daemon?\n\nThis will terminate the daemon immediately.`)) {
      return;
    }

    setStoppingDaemons(prev => new Set(prev).add(daemonName));
    toast.info(`Stopping ${daemonName} daemon...`);

    const result = await stopDaemon(daemonName);
    if (result.success) {
      toast.success(`${daemonName} daemon stopped.`);
    } else {
      toast.error(`Failed to stop ${daemonName}: ${result.error}`);
    }

    setStoppingDaemons(prev => {
      const newSet = new Set(prev);
      newSet.delete(daemonName);
      return newSet;
    });
  };

  const handleBulkAction = async (action: 'start' | 'stop' | 'restart') => {
    if (bulkAction) return;

    if (action !== 'start' && !confirm(`Are you sure you want to ${action} all daemons?`)) {
      return;
    }

    setBulkAction(action);
    toast.info(`Executing ${action} all daemons...`);

    let result;
    if (action === 'start') {
      result = await startAllDaemons();
    } else if (action === 'stop') {
      result = await stopAllDaemons();
    } else {
      result = await restartAllDaemons();
    }

    if (result.success) {
      toast.success(`Daemon ${action} command completed.`);
    } else {
      toast.error(`Failed to ${action} daemons: ${result.error}`);
    }

    setBulkAction(null);
  };

  const handleRateLimitCheck = async (silent: boolean = false) => {
    if (rateCheckLoading) return;
    setRateCheckLoading(true);

    if (!silent) {
      toast.info('Checking rate limit status for all daemons...');
    }

    try {
      const { limited } = await checkRateLimits();

      if (!silent) {
        if (limited.length > 0) {
          const details = limited
            .map((entry: any) => {
              const retryAt = entry.rate_limit_info?.retry_at;
              let retryText = '';
              if (retryAt) {
                retryText = ` (retry in ${getRetryTimeText(retryAt)})`;
              }
              return `${entry.ai}${retryText}`;
            })
            .join(', ');

          toast.warning(`Rate limited daemons: ${details}`);
        } else {
          toast.success('No daemons are currently rate limited.');
        }
      }
    } catch (err) {
      if (!silent) {
        const errorMsg = err instanceof Error ? err.message : 'Unknown error';
        toast.error(`Error checking rate limits: ${errorMsg}`);
      }
    } finally {
      setRateCheckLoading(false);
    }
  };

  const handleOpenSwitchModal = (daemonName: string) => {
    setSwitchFromAI(daemonName);
    setShowSwitchModal(true);
  };

  const handleSelectAlternativeAI = (selectedAI: string) => {
    toast.success(`Switched from ${switchFromAI} to ${selectedAI}. Use the new AI for your tasks.`);
    setShowSwitchModal(false);
    setSwitchFromAI(null);
  };

  const getStatusIcon = (running: boolean, available: boolean = true) => {
    if (!available) return <Package className="h-4 w-4" />;
    if (running) return <CheckCircle2 className="h-4 w-4" />;
    return <XCircle className="h-4 w-4" />;
  };

  /**
   * Get card styling based on daemon status
   */
  const getCardStyle = (daemon: DaemonInfo) => {
    const aiStatus = daemon.ai_status || 'unknown';
    const isRateLimited = aiStatus === 'rate_limited' || daemon.throttled;
    const isTokenLimited = aiStatus === 'token_limit';
    const isAuthError = aiStatus === 'auth_error';
    const isError = aiStatus === 'error';
    const isRunning = Boolean(daemon.running);
    const isCursorAgent = daemon.name.includes('cursor');

    if (isRateLimited || isTokenLimited) {
      return {
        cardColor: 'bg-yellow-50 dark:bg-yellow-900/10 border-yellow-200 dark:border-yellow-800',
        badgeColor: 'bg-yellow-200 dark:bg-yellow-800 text-yellow-800 dark:text-yellow-200',
        statusText: isTokenLimited ? 'Token Limit' : 'Rate Limited',
        statusIcon: <AlertTriangle className="h-3 w-3" />,
      };
    }

    if (isAuthError) {
      return {
        cardColor: 'bg-orange-50 dark:bg-orange-900/10 border-orange-200 dark:border-orange-800',
        badgeColor: 'bg-orange-200 dark:bg-orange-800 text-orange-800 dark:text-orange-200',
        statusText: 'Auth Error',
        statusIcon: <XCircle className="h-3 w-3" />,
      };
    }

    if (isError) {
      return {
        cardColor: 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800',
        badgeColor: 'bg-red-200 dark:bg-red-800 text-red-800 dark:text-red-200',
        statusText: 'Error',
        statusIcon: <XCircle className="h-3 w-3" />,
      };
    }

    if (isRunning) {
      if (isCursorAgent) {
        return {
          cardColor: 'bg-purple-50 dark:bg-purple-900/10 border-purple-200 dark:border-purple-800',
          badgeColor: 'bg-purple-200 dark:bg-purple-800 text-purple-800 dark:text-purple-200',
          statusText: 'Running',
          statusIcon: <CheckCircle2 className="h-3 w-3" />,
        };
      }
      return {
        cardColor: 'bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800',
        badgeColor: 'bg-green-200 dark:bg-green-800 text-green-800 dark:text-green-200',
        statusText: 'Running',
        statusIcon: <CheckCircle2 className="h-3 w-3" />,
      };
    }

    return {
      cardColor: 'bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800',
      badgeColor: 'bg-red-200 dark:bg-red-800 text-red-800 dark:text-red-200',
      statusText: 'Stopped',
      statusIcon: <XCircle className="h-3 w-3" />,
    };
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-6 text-destructive">
        <div className="flex items-start gap-3">
          <XCircle className="h-6 w-6 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold text-lg">Cannot load daemon status</p>
            <p className="text-sm mt-2">{error}</p>
            <div className="mt-4 flex gap-2">
              <button
                onClick={() => refresh()}
                className="px-4 py-2 bg-destructive text-destructive-foreground rounded-md text-sm font-medium hover:bg-destructive/90 transition-colors flex items-center gap-2"
              >
                <RotateCw className="h-4 w-4" />
                Retry
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-muted text-foreground rounded-md text-sm font-medium hover:bg-muted/80 transition-colors"
              >
                Refresh Page
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Server className="h-6 w-6" />
            Daemon Status by Workspace
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time daemon status with strict workspace isolation
          </p>
        </div>
        <div className="text-xs text-muted-foreground">
          Last updated: {lastUpdate.toLocaleTimeString()}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => handleBulkAction('start')}
          disabled={bulkAction !== null || rateCheckLoading}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Play className="h-4 w-4" /> Start All
        </button>
        <button
          onClick={() => handleBulkAction('stop')}
          disabled={bulkAction !== null || rateCheckLoading}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Square className="h-4 w-4" /> Stop All
        </button>
        <button
          onClick={() => handleBulkAction('restart')}
          disabled={bulkAction !== null || rateCheckLoading}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RotateCw className={bulkAction === 'restart' ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} /> Restart All
        </button>
        <button
          onClick={() => handleRateLimitCheck()}
          disabled={rateCheckLoading || bulkAction !== null}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md bg-yellow-500 text-black hover:bg-yellow-400 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ShieldAlert className={rateCheckLoading ? 'h-4 w-4 animate-pulse' : 'h-4 w-4'} />
          Check Rate Limits
        </button>
      </div>

      {/* Workspace List - filtered by enabled providers */}
      {(!filteredWorkspaces || filteredWorkspaces.length === 0) ? (
        <div className="bg-card border rounded-lg p-8 text-center text-muted-foreground">
          <p>No workspaces found or all providers are disabled</p>
          <p className="text-xs mt-2">Enable providers in AI Settings to see daemon status</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredWorkspaces.map((workspace) => (
            <div
              key={workspace.id}
              className="bg-card border rounded-lg p-6 shadow-sm"
            >
              {/* Workspace Header */}
              <div className="flex items-center justify-between mb-4 pb-4 border-b">
                <div>
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Activity className="h-5 w-5 text-primary" />
                    {workspace.name || workspace.id}
                    {workspace.id === 'global' && (
                      <span className="text-xs px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded">
                        GLOBAL
                      </span>
                    )}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Workspace ID: {workspace.id}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold">
                    {workspace.active_daemon_count}/{workspace.total_daemon_count}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Active Daemons
                  </div>
                </div>
              </div>

              {/* Daemon Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
                {workspace.daemons.map((daemon) => {
                  const style = getCardStyle(daemon);
                  const isRateLimited = daemon.ai_status === 'rate_limited' || daemon.throttled;
                  const isRestarting = restartingDaemons.has(daemon.name);
                  const isStarting = startingDaemons.has(daemon.name);
                  const isStopping = stoppingDaemons.has(daemon.name);
                  const isRunning = Boolean(daemon.running);

                  return (
                    <div
                      key={daemon.name}
                      className={`border rounded-lg p-4 transition-all ${style.cardColor}`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(daemon.running || false, daemon.available)}
                          <span className="font-semibold text-sm capitalize">
                            {formatDaemonName(daemon.name)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-xs px-2 py-0.5 rounded flex items-center gap-1 ${style.badgeColor}`}>
                            {style.statusIcon}
                            {style.statusText}
                          </span>
                          <div className="flex items-center gap-1">
                            {isRunning ? (
                              <button
                                onClick={() => handleStopDaemon(daemon.name)}
                                disabled={isStopping || isRestarting}
                                className="p-1 hover:bg-muted/50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                aria-label={`Stop ${daemon.name}`}
                                title={`Stop ${daemon.name} daemon`}
                              >
                                <Square className={`h-3.5 w-3.5 ${isStopping ? 'animate-pulse' : ''}`} />
                              </button>
                            ) : (
                              <button
                                onClick={() => handleStartDaemon(daemon.name)}
                                disabled={isStarting || isRestarting}
                                className="p-1 hover:bg-muted/50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                aria-label={`Start ${daemon.name}`}
                                title={`Start ${daemon.name} daemon`}
                              >
                                <Play className={`h-3.5 w-3.5 ${isStarting ? 'animate-pulse' : ''}`} />
                              </button>
                            )}
                            <button
                              onClick={() => handleRestartDaemon(daemon.name)}
                              disabled={isRestarting || isStarting || isStopping}
                              className="p-1 hover:bg-muted/50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              aria-label={`Restart ${daemon.name}`}
                              title={`Restart ${daemon.name} daemon`}
                            >
                              <RotateCw className={`h-3.5 w-3.5 ${isRestarting ? 'animate-spin' : ''}`} />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1 mt-3 text-xs">
                        {daemon.pid && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <span className="font-medium">PID:</span>
                            <span className="font-mono">{daemon.pid}</span>
                          </div>
                        )}
                        {daemon.uptime && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            <span>Uptime: {daemon.uptime}</span>
                          </div>
                        )}
                        {daemon.queue_length !== undefined && (
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Activity className="h-3 w-3" />
                            <span>Queue: {daemon.queue_length}</span>
                          </div>
                        )}
                        {daemon.queue_name && (
                          <div className="mt-2 pt-2 border-t border-border/50">
                            <div className="text-xs text-muted-foreground truncate font-mono" title={daemon.queue_name}>
                              {daemon.queue_name}
                            </div>
                          </div>
                        )}
                        {!daemon.running && (
                          <div className="mt-2 pt-2 border-t border-border/50">
                            <div className="text-xs text-red-600 dark:text-red-400">
                              Daemon not running
                            </div>
                          </div>
                        )}

                        {/* Status Message */}
                        {daemon.status_message && (
                          <div className="mt-2 pt-2 border-t border-border/50">
                            <div className={`text-xs ${
                              isRateLimited
                                ? 'text-yellow-600 dark:text-yellow-400'
                                : daemon.ai_status === 'auth_error' || daemon.ai_status === 'error'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-muted-foreground'
                            }`}>
                              {daemon.status_message}
                            </div>
                          </div>
                        )}

                        {/* Rate Limit Info */}
                        {daemon.rate_limit_info?.retry_at && (
                          <div className="mt-1">
                            <div className="text-xs text-yellow-600 dark:text-yellow-400 flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Retry: {getRetryTimeText(daemon.rate_limit_info.retry_at)}
                            </div>
                          </div>
                        )}

                        {/* Switch AI Button */}
                        {isRateLimited && availableProviders.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-border/50">
                            <button
                              onClick={() => handleOpenSwitchModal(daemon.name)}
                              className="w-full px-2 py-1.5 text-xs font-medium bg-yellow-600 hover:bg-yellow-500 text-white rounded transition-colors flex items-center justify-center gap-1"
                            >
                              <ArrowRightLeft className="h-3 w-3" />
                              Switch to Available AI
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Workspace Summary */}
              <div className="mt-4 pt-4 border-t flex items-center justify-between text-sm">
                <div className="text-muted-foreground">
                  {workspace.active_daemon_count === workspace.total_daemon_count ? (
                    <span className="text-green-600 dark:text-green-400 font-medium">
                      All daemons operational
                    </span>
                  ) : workspace.active_daemon_count > 0 ? (
                    <span className="text-yellow-600 dark:text-yellow-400 font-medium">
                      {workspace.total_daemon_count - workspace.active_daemon_count} daemon(s) stopped
                    </span>
                  ) : (
                    <span className="text-red-600 dark:text-red-400 font-medium">
                      No daemons running
                    </span>
                  )}
                </div>
                <div className="text-muted-foreground">
                  Workspace ID: <span className="font-mono">{workspace.id}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Footer Info */}
      <div className="bg-muted/50 border rounded-lg p-4 text-sm text-muted-foreground">
        <p className="font-semibold mb-2">Available Daemons:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Gemini - Task lifecycle & status transition (8-12s)</li>
          <li>Codex - Daemon process & task execution (20-30s)</li>
          <li>Ollama - Local model runner & parser integration</li>
          <li>Cursor Agent - Monitoring & detection</li>
          <li>Claude Code - Supervisor & orchestration (&lt;1s)</li>
          <li>Copilot - Code suggestions and quick edits</li>
        </ul>
        <p className="mt-3 text-xs">
          <strong>Note:</strong> Global daemons serve all workspaces. Each workspace maintains isolated queues.
        </p>
      </div>

      {/* Switch AI Modal */}
      {showSwitchModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-card border rounded-lg shadow-xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <ArrowRightLeft className="h-5 w-5" />
                Switch AI Provider
              </h3>
              <button
                onClick={() => {
                  setShowSwitchModal(false);
                  setSwitchFromAI(null);
                }}
                className="p-1 hover:bg-muted rounded transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-4">
              <p className="text-sm text-muted-foreground mb-4">
                <span className="font-medium text-yellow-500">{formatDaemonName(switchFromAI || '')}</span> is currently rate limited.
                Select an available AI to continue your work:
              </p>
              <div className="space-y-2">
                {availableProviders.map((provider) => {
                  const info = getProviderInfo(provider);
                  const displayName = provider.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

                  return (
                    <button
                      key={provider}
                      onClick={() => handleSelectAlternativeAI(provider)}
                      className="w-full p-3 text-left border rounded-lg hover:bg-muted/50 transition-colors flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-green-500" />
                        <span className="font-medium">{displayName}</span>
                      </div>
                      <span className="text-xs text-muted-foreground group-hover:text-foreground">
                        {info.recentRequestCount} requests
                      </span>
                    </button>
                  );
                })}
              </div>
              {availableProviders.length === 0 && (
                <div className="text-center py-4 text-muted-foreground">
                  <p>No available AI providers at the moment.</p>
                  <p className="text-xs mt-1">Please wait for rate limits to reset.</p>
                </div>
              )}
            </div>
            <div className="p-4 border-t bg-muted/30">
              <p className="text-xs text-muted-foreground">
                Tip: Available providers are shown in green. Rate limited providers will automatically become available after their cooldown period.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
