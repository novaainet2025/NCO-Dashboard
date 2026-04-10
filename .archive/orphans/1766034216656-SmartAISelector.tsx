/**
 * Smart AI Selector Component
 *
 * Enhanced AI provider selector with smart failover integration.
 * Shows real-time provider scores and recommends best alternatives.
 *
 * Features:
 * - Real-time scoring and ranking
 * - Visual score indicators
 * - Failover recommendations
 * - One-click alternative switching
 * - Detailed provider metrics
 *
 * @component
 */

import React, { useState } from 'react';
import {
  Bot,
  Loader2,
  RefreshCw,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  CheckCircle2,
  XCircle,
  Clock,
  Zap,
  Users,
  AlertTriangle
} from 'lucide-react';
import { type AIProvider } from '../../lib/nco-client';
import { useSmartFailover, useFailoverRecommendation } from '../../hooks/useSmartFailover';
import type { TaskCapability } from '../../lib/smart-failover';
import { formatScore } from '../../lib/smart-failover';

export interface SmartAISelectorProps {
  /** Currently selected AI provider */
  selectedAI: AIProvider;

  /** Callback when AI is selected */
  onSelectAI: (ai: AIProvider) => void;

  /** Task capabilities required */
  requiredCapabilities?: TaskCapability[];

  /** Show detailed metrics */
  showDetailedMetrics?: boolean;

  /** Show failover recommendations */
  showRecommendations?: boolean;

  /** Auto-refresh interval (ms) */
  refreshInterval?: number;

  /** Callback when failover is triggered */
  onFailover?: (from: AIProvider, to: AIProvider, reason: string) => void;

  /** Custom CSS classes */
  className?: string;
}

/**
 * SmartAISelector Component
 */
export default function SmartAISelector({
  selectedAI,
  onSelectAI,
  requiredCapabilities,
  showDetailedMetrics = true,
  showRecommendations = true,
  refreshInterval = 10000,
  onFailover,
  className = ''
}: SmartAISelectorProps) {
  const [showScores, setShowScores] = useState(false);

  // Smart failover hook
  const {
    scores,
    bestAlternative,
    isCalculating,
    error,
    triggerFailover,
    refreshScores,
    canProviderHandleTask
  } = useSmartFailover({
    currentProvider: selectedAI,
    config: {
      requiredCapabilities
    },
    refreshInterval,
    onFailover,
    autoFailoverOnRateLimit: true
  });

  // Failover recommendation
  const {
    recommendedProvider,
    shouldFailover,
    currentScore
  } = useFailoverRecommendation({
    currentProvider: selectedAI,
    requiredCapabilities
  });

  /**
   * Handle AI selection
   */
  const handleSelectAI = (provider: AIProvider) => {
    onSelectAI(provider);
  };

  /**
   * Handle auto-failover button click
   */
  const handleAutoFailover = async () => {
    if (recommendedProvider) {
      onSelectAI(recommendedProvider);
      if (onFailover) {
        onFailover(selectedAI, recommendedProvider, 'User-triggered smart failover');
      }
    }
  };

  /**
   * Get score badge color
   */
  const getScoreBadgeColor = (score: number, isAvailable: boolean): string => {
    if (!isAvailable) return 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400';
    if (score >= 80) return 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400';
    if (score >= 60) return 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400';
    if (score >= 40) return 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400';
    return 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400';
  };

  /**
   * Get status icon
   */
  const getStatusIcon = (isAvailable: boolean, score: number) => {
    if (!isAvailable) return <XCircle className="w-4 h-4" />;
    if (score >= 70) return <CheckCircle2 className="w-4 h-4" />;
    if (score >= 40) return <AlertTriangle className="w-4 h-4" />;
    return <AlertCircle className="w-4 h-4" />;
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
          <Bot className="w-4 h-4" />
          AI Provider Selection
        </h3>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowScores(!showScores)}
            className="text-xs px-2 py-1 rounded-md hover:bg-muted transition-colors"
          >
            {showScores ? 'Hide' : 'Show'} Scores
          </button>
          <button
            onClick={refreshScores}
            disabled={isCalculating}
            className="p-1.5 hover:bg-muted rounded-md transition-colors disabled:opacity-50"
            aria-label="Refresh scores"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCalculating ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-400">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>Failed to calculate scores: {error.message}</span>
        </div>
      )}

      {/* Failover Recommendation Banner */}
      {showRecommendations && shouldFailover && recommendedProvider && (
        <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 flex-1">
              <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <div className="text-sm">
                <p className="font-medium text-blue-900 dark:text-blue-100">
                  Better Alternative Available
                </p>
                <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
                  <span className="capitalize">{recommendedProvider}</span> has better performance
                  (score: {scores.find(s => s.provider === recommendedProvider)?.score.toFixed(0) || '?'})
                  {!scores.find(s => s.provider === selectedAI)?.isAvailable && ' • Current AI is rate limited'}
                </p>
              </div>
            </div>
            <button
              onClick={handleAutoFailover}
              className="px-3 py-1.5 text-xs font-medium bg-blue-600 dark:bg-blue-500 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
            >
              Switch Now
            </button>
          </div>
        </div>
      )}

      {/* Provider List */}
      {isCalculating && scores.length === 0 ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-2">
          {scores.map((scoreInfo) => {
            const isSelected = selectedAI === scoreInfo.provider;
            const canHandle = requiredCapabilities
              ? requiredCapabilities.every(cap => canProviderHandleTask(scoreInfo.provider, cap))
              : true;

            return (
              <button
                key={scoreInfo.provider}
                onClick={() => handleSelectAI(scoreInfo.provider)}
                disabled={!canHandle}
                className={`w-full p-3 rounded-lg border transition-all text-left ${
                  isSelected
                    ? 'bg-primary/10 border-primary shadow-sm'
                    : scoreInfo.isAvailable
                    ? 'bg-background border-border hover:bg-muted hover:border-muted-foreground/20'
                    : 'bg-muted/50 border-border opacity-60'
                } ${!canHandle ? 'cursor-not-allowed opacity-40' : ''}`}
              >
                {/* Provider Header */}
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(scoreInfo.isAvailable, scoreInfo.score)}
                    <span className="font-medium text-sm capitalize">
                      {scoreInfo.provider}
                    </span>
                    {isSelected && (
                      <span className="text-xs px-2 py-0.5 bg-primary/20 text-primary rounded-full font-medium">
                        Active
                      </span>
                    )}
                    {scoreInfo.provider === bestAlternative && !isSelected && (
                      <span className="text-xs px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full font-medium">
                        Best Alt
                      </span>
                    )}
                  </div>

                  {/* Score Badge */}
                  <span className={`px-2 py-1 rounded-md text-xs font-bold ${getScoreBadgeColor(scoreInfo.score, scoreInfo.isAvailable)}`}>
                    {scoreInfo.score.toFixed(0)}
                  </span>
                </div>

                {/* Reason/Status */}
                {scoreInfo.reason && (
                  <p className="text-xs text-muted-foreground mb-2">
                    {scoreInfo.reason}
                  </p>
                )}

                {/* Detailed Metrics */}
                {showDetailedMetrics && showScores && (
                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t">
                    {/* Queue Score */}
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3 h-3 text-muted-foreground" />
                      <span className="text-muted-foreground">Queue:</span>
                      <span className="font-medium">{scoreInfo.factors.queueScore.toFixed(0)}</span>
                    </div>

                    {/* Response Time Score */}
                    <div className="flex items-center gap-1.5">
                      <Zap className="w-3 h-3 text-muted-foreground" />
                      <span className="text-muted-foreground">Speed:</span>
                      <span className="font-medium">{scoreInfo.factors.responseTimeScore.toFixed(0)}</span>
                    </div>

                    {/* Availability Score */}
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-muted-foreground" />
                      <span className="text-muted-foreground">Avail:</span>
                      <span className="font-medium">{scoreInfo.factors.availabilityScore.toFixed(0)}</span>
                    </div>

                    {/* Error Rate Score */}
                    <div className="flex items-center gap-1.5">
                      <AlertCircle className="w-3 h-3 text-muted-foreground" />
                      <span className="text-muted-foreground">Errors:</span>
                      <span className="font-medium">{scoreInfo.factors.errorRateScore.toFixed(0)}</span>
                    </div>

                    {/* Bonuses */}
                    {(scoreInfo.factors.preferenceBonus > 0 || scoreInfo.factors.capabilityMatchScore > 0) && (
                      <div className="col-span-2 flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400 mt-1">
                        {scoreInfo.factors.preferenceBonus > 0 && (
                          <span>+{scoreInfo.factors.preferenceBonus.toFixed(0)} pref</span>
                        )}
                        {scoreInfo.factors.capabilityMatchScore > 0 && (
                          <span>+{scoreInfo.factors.capabilityMatchScore.toFixed(0)} cap</span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Capability Warning */}
                {!canHandle && (
                  <div className="flex items-center gap-1.5 mt-2 text-xs text-yellow-700 dark:text-yellow-400">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Missing required capabilities</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Score Legend (when expanded) */}
      {showScores && showDetailedMetrics && (
        <div className="p-3 bg-muted/50 rounded-lg text-xs space-y-1.5">
          <p className="font-medium text-foreground">Score Components:</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
            <span>• Queue: Less load = higher</span>
            <span>• Speed: Faster = higher</span>
            <span>• Avail: Available = 100</span>
            <span>• Errors: Less errors = higher</span>
          </div>
          <p className="text-muted-foreground pt-1">
            Total score includes bonuses for preferences and capabilities.
          </p>
        </div>
      )}

      {/* Current Score Info */}
      {currentScore > 0 && (
        <div className="flex items-center justify-between p-2 bg-muted/30 rounded-md text-xs">
          <span className="text-muted-foreground">Current Provider Score:</span>
          <span className={`font-bold ${
            currentScore >= 70 ? 'text-green-600 dark:text-green-400' :
            currentScore >= 40 ? 'text-yellow-600 dark:text-yellow-400' :
            'text-orange-600 dark:text-orange-400'
          }`}>
            {currentScore.toFixed(0)} / 100
          </span>
        </div>
      )}
    </div>
  );
}
