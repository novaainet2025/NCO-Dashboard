/**
 * DeploymentPanel - CI/CD Deployment Management
 *
 * UI panel for managing build and deploy pipelines:
 * - Build progress tracking
 * - Deploy to multiple platforms
 * - Deployment history
 * - Rollback functionality
 */

import React, { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Rocket,
  Play,
  Pause,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Server,
  Cloud,
  Globe,
  Terminal,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Copy,
  Trash2,
  RotateCcw,
  Loader2,
  AlertCircle,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  type PipelineStatus,
  type DeployConfig,
  runFullPipeline,
  getAllPipelines,
  cancelPipeline,
  clearCompletedPipelines,
} from '@/lib/web-downloader/build-deploy-pipeline';

import { systemLogger } from '@/lib/logger';
interface DeploymentPanelProps {
  projectPath: string;
  projectName: string;
  className?: string;
  onDeployComplete?: (url: string) => void;
}

type DeployPlatform = 'vercel' | 'netlify' | 'static' | 'local';

const PLATFORMS: Array<{ id: DeployPlatform; name: string; icon: React.ReactNode; description: string }> = [
  {
    id: 'local',
    name: 'Local Server',
    icon: <Server className="w-5 h-5" />,
    description: '로컬 개발 서버에서 미리보기',
  },
  {
    id: 'static',
    name: 'Static Export',
    icon: <Globe className="w-5 h-5" />,
    description: '정적 파일로 내보내기',
  },
  {
    id: 'vercel',
    name: 'Vercel',
    icon: <Cloud className="w-5 h-5" />,
    description: 'Vercel 플랫폼에 배포',
  },
  {
    id: 'netlify',
    name: 'Netlify',
    icon: <Cloud className="w-5 h-5" />,
    description: 'Netlify 플랫폼에 배포',
  },
];

export function DeploymentPanel({
  projectPath,
  projectName,
  className,
  onDeployComplete,
}: DeploymentPanelProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<DeployPlatform>('local');
  const [isRunning, setIsRunning] = useState(false);
  const [currentPipeline, setCurrentPipeline] = useState<PipelineStatus | null>(null);
  const [deployments, setDeployments] = useState<PipelineStatus[]>([]);
  const [expandedLogs, setExpandedLogs] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);

  // Load existing pipelines
  useEffect(() => {
    setDeployments(getAllPipelines());
  }, []);

  // Progress callback
  const handleProgress = useCallback((status: PipelineStatus) => {
    setCurrentPipeline(status);
    if (status.status === 'success' || status.status === 'failed') {
      setDeployments(getAllPipelines());
    }
  }, []);

  // Start deployment
  const startDeploy = useCallback(async () => {
    setIsRunning(true);
    setCurrentPipeline(null);

    try {
      const result = await runFullPipeline(
        projectPath,
        projectName,
        selectedPlatform,
        handleProgress
      );

      if (result.deploy?.success && result.deploy.url) {
        onDeployComplete?.(result.deploy.url);
      }
    } catch (error) {
      systemLogger.error('Deployment failed:', error);
    } finally {
      setIsRunning(false);
      setDeployments(getAllPipelines());
    }
  }, [projectPath, projectName, selectedPlatform, handleProgress, onDeployComplete]);

  // Cancel deployment
  const handleCancel = useCallback(() => {
    if (currentPipeline) {
      cancelPipeline(currentPipeline.id);
      setIsRunning(false);
    }
  }, [currentPipeline]);

  // Toggle log expansion
  const toggleLogs = (id: string) => {
    setExpandedLogs((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Copy URL
  const copyUrl = useCallback(async (url: string) => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  // Clear history
  const handleClearHistory = useCallback(() => {
    clearCompletedPipelines();
    setDeployments(getAllPipelines());
  }, []);

  // Get status icon
  const getStatusIcon = (status: PipelineStatus['status']) => {
    switch (status) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-500" />;
      case 'building':
      case 'testing':
      case 'deploying':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  return (
    <div className={cn('flex flex-col h-full bg-background', className)}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <div className="flex items-center gap-3">
          <Rocket className="w-5 h-5 text-purple-400" />
          <h2 className="font-semibold">배포 파이프라인</h2>
        </div>
        <div className="flex items-center gap-2">
          {deployments.length > 0 && (
            <button
              onClick={handleClearHistory}
              className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Project Info */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
              <span className="text-white font-bold">N</span>
            </div>
            <div>
              <h3 className="font-medium">{projectName}</h3>
              <p className="text-xs text-muted-foreground truncate">{projectPath}</p>
            </div>
          </div>
        </div>

        {/* Platform Selection */}
        <div className="p-4 border-b border-border">
          <h3 className="text-sm font-medium mb-3">배포 플랫폼</h3>
          <div className="grid grid-cols-2 gap-2">
            {PLATFORMS.map((platform) => (
              <button
                key={platform.id}
                onClick={() => setSelectedPlatform(platform.id)}
                disabled={isRunning}
                className={cn(
                  'p-3 rounded-lg border text-left transition-colors',
                  selectedPlatform === platform.id
                    ? 'border-purple-500 bg-purple-500/10'
                    : 'border-border hover:border-purple-500/50',
                  isRunning && 'opacity-50 cursor-not-allowed'
                )}
              >
                <div className="flex items-center gap-2 mb-1">
                  {platform.icon}
                  <span className="font-medium text-sm">{platform.name}</span>
                </div>
                <p className="text-xs text-muted-foreground">{platform.description}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Current Pipeline Status */}
        {currentPipeline && (
          <div className="p-4 border-b border-border">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-medium flex items-center gap-2">
                {getStatusIcon(currentPipeline.status)}
                현재 파이프라인
              </h3>
              {isRunning && (
                <button
                  onClick={handleCancel}
                  className="px-2 py-1 text-xs text-red-400 hover:text-red-300"
                >
                  취소
                </button>
              )}
            </div>

            {/* Progress Bar */}
            <div className="mb-3">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-muted-foreground">{currentPipeline.currentPhase}</span>
                <span className="text-muted-foreground">{currentPipeline.progress}%</span>
              </div>
              <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                <motion.div
                  className={cn(
                    'h-full',
                    currentPipeline.status === 'failed' ? 'bg-red-500' : 'bg-purple-500'
                  )}
                  initial={{ width: 0 }}
                  animate={{ width: `${currentPipeline.progress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            </div>

            {/* Logs */}
            <div className="bg-gray-900 rounded-lg p-2 max-h-32 overflow-y-auto">
              {currentPipeline.logs.slice(-5).map((log, i) => (
                <div key={i} className="text-xs font-mono text-gray-400 py-0.5">
                  {log}
                </div>
              ))}
            </div>

            {/* Deploy URL */}
            {currentPipeline.deployResult?.url && (
              <div className="mt-3 p-2 bg-green-900/20 border border-green-600/30 rounded-lg">
                <div className="flex items-center justify-between">
                  <a
                    href={currentPipeline.deployResult.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-green-400 hover:underline flex items-center gap-1"
                  >
                    {currentPipeline.deployResult.url}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    onClick={() => copyUrl(currentPipeline.deployResult!.url!)}
                    className="p-1 hover:bg-green-800/30 rounded"
                  >
                    {copied ? (
                      <Check className="w-4 h-4 text-green-400" />
                    ) : (
                      <Copy className="w-4 h-4 text-green-400" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Deploy Button */}
        <div className="p-4">
          <button
            onClick={startDeploy}
            disabled={isRunning}
            className={cn(
              'w-full py-3 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors',
              isRunning
                ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                : 'bg-purple-600 hover:bg-purple-700 text-white'
            )}
          >
            {isRunning ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                배포 중...
              </>
            ) : (
              <>
                <Rocket className="w-5 h-5" />
                빌드 및 배포
              </>
            )}
          </button>
        </div>

        {/* Deployment History */}
        {deployments.length > 0 && (
          <div className="p-4 border-t border-border">
            <h3 className="text-sm font-medium mb-3">배포 히스토리</h3>
            <div className="space-y-2">
              {deployments.map((pipeline) => (
                <div
                  key={pipeline.id}
                  className="bg-card border border-border rounded-lg overflow-hidden"
                >
                  <button
                    onClick={() => toggleLogs(pipeline.id)}
                    className="w-full flex items-center justify-between p-3 hover:bg-card/80"
                  >
                    <div className="flex items-center gap-3">
                      {getStatusIcon(pipeline.status)}
                      <div className="text-left">
                        <div className="text-sm font-medium">{pipeline.projectName}</div>
                        <div className="text-xs text-muted-foreground">
                          {pipeline.completedAt
                            ? new Date(pipeline.completedAt).toLocaleString()
                            : pipeline.currentPhase}
                        </div>
                      </div>
                    </div>
                    {expandedLogs.has(pipeline.id) ? (
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-muted-foreground" />
                    )}
                  </button>

                  <AnimatePresence>
                    {expandedLogs.has(pipeline.id) && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: 'auto' }}
                        exit={{ height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="p-3 border-t border-border bg-gray-900/50">
                          {/* Stats */}
                          {pipeline.buildResult?.stats && (
                            <div className="flex gap-4 mb-2 text-xs">
                              <span>
                                Size:{' '}
                                <span className="text-purple-400">
                                  {pipeline.buildResult.stats.totalSize}KB
                                </span>
                              </span>
                              <span>
                                Pages:{' '}
                                <span className="text-purple-400">
                                  {pipeline.buildResult.stats.pageCount}
                                </span>
                              </span>
                              <span>
                                Chunks:{' '}
                                <span className="text-purple-400">
                                  {pipeline.buildResult.stats.chunkCount}
                                </span>
                              </span>
                            </div>
                          )}

                          {/* URL */}
                          {pipeline.deployResult?.url && (
                            <div className="mb-2">
                              <a
                                href={pipeline.deployResult.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-green-400 hover:underline flex items-center gap-1"
                              >
                                {pipeline.deployResult.url}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          )}

                          {/* Logs */}
                          <div className="max-h-24 overflow-y-auto">
                            {pipeline.logs.slice(-10).map((log, i) => (
                              <div key={i} className="text-xs font-mono text-gray-500 py-0.5">
                                {log}
                              </div>
                            ))}
                          </div>

                          {/* Errors */}
                          {pipeline.buildResult?.errors && pipeline.buildResult.errors.length > 0 && (
                            <div className="mt-2 p-2 bg-red-900/20 border border-red-600/30 rounded">
                              {pipeline.buildResult.errors.map((error, i) => (
                                <div key={i} className="text-xs text-red-400">
                                  {error}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default DeploymentPanel;
