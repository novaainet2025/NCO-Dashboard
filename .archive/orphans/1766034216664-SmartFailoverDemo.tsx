/**
 * Smart Failover Demo Component
 *
 * Demonstrates the smart failover system with live examples.
 * Shows scoring, recommendations, and automatic failover in action.
 *
 * @component
 */

import React, { useState } from 'react';
import { Info, TrendingUp, Zap, AlertCircle } from 'lucide-react';
import { type AIProvider } from '../../lib/nco-client';
import { useSmartFailover } from '../../hooks/useSmartFailover';
import type { TaskCapability } from '../../lib/smart-failover';
import { formatScore } from '../../lib/smart-failover';

export default function SmartFailoverDemo() {
  const [selectedAI, setSelectedAI] = useState<AIProvider>('gemini');
  const [taskType, setTaskType] = useState<TaskCapability>('general');
  const [showDetails, setShowDetails] = useState(true);

  // Smart failover hook with all features enabled
  const {
    scores,
    bestAlternative,
    fallbackChain,
    isCalculating,
    error,
    triggerFailover,
    refreshScores,
    canProviderHandleTask,
    getProviderScore
  } = useSmartFailover({
    currentProvider: selectedAI,
    config: {
      requiredCapabilities: [taskType],
      userPreferences: {
        'claude-code': 1.5, // Prefer Claude Code
        'gemini': 1.2,
        'ollama': 0.8 // Less preferred
      },
      enableLoadBalancing: true,
      minScoreThreshold: 30
    },
    refreshInterval: 5000, // Refresh every 5s for demo
    onFailover: (from, to, reason) => {
      console.log(`[Demo] Failover: ${from} → ${to} (${reason})`);
    },
    autoFailoverOnRateLimit: true
  });

  const handleManualFailover = async () => {
    const alternative = await triggerFailover('Manual user request');
    if (alternative) {
      setSelectedAI(alternative);
    }
  };

  const currentScore = getProviderScore(selectedAI);

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-3xl font-bold text-foreground">Smart Failover System Demo</h1>
        <p className="text-muted-foreground">
          Real-time AI provider scoring and intelligent failover recommendations
        </p>
      </div>

      {/* Info Banner */}
      <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-blue-900 dark:text-blue-100 space-y-1">
            <p className="font-medium">How Smart Failover Works:</p>
            <ul className="list-disc list-inside space-y-1 text-blue-700 dark:text-blue-300 text-xs">
              <li>Continuously monitors all AI providers (queue, speed, availability, errors)</li>
              <li>Calculates real-time scores based on multiple weighted factors</li>
              <li>Automatically recommends best alternative when current AI is suboptimal</li>
              <li>Supports user preferences and task capability matching</li>
              <li>Auto-failover on rate limit detection</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Current AI Selection */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">Current AI Provider</label>
          <select
            value={selectedAI}
            onChange={(e) => setSelectedAI(e.target.value as AIProvider)}
            className="w-full px-3 py-2 bg-background border rounded-lg text-sm"
          >
            <option value="gemini">Gemini</option>
            <option value="claude-code">Claude Code</option>
            <option value="codex">Codex</option>
            <option value="copilot">Copilot</option>
            <option value="cursor-agent">Cursor Agent</option>
            <option value="ollama">Ollama</option>
          </select>
        </div>

        {/* Task Type Selection */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">Task Type</label>
          <select
            value={taskType}
            onChange={(e) => setTaskType(e.target.value as TaskCapability)}
            className="w-full px-3 py-2 bg-background border rounded-lg text-sm"
          >
            <option value="general">General</option>
            <option value="code-generation">Code Generation</option>
            <option value="code-review">Code Review</option>
            <option value="documentation">Documentation</option>
            <option value="debugging">Debugging</option>
            <option value="testing">Testing</option>
            <option value="analysis">Analysis</option>
            <option value="refactoring">Refactoring</option>
            <option value="conversation">Conversation</option>
          </select>
        </div>
      </div>

      {/* Current Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Current Score */}
        <div className="p-4 bg-card border rounded-lg">
          <div className="text-xs text-muted-foreground mb-1">Current Score</div>
          <div className="text-2xl font-bold text-foreground">
            {currentScore?.score.toFixed(0) || '—'}
            <span className="text-sm text-muted-foreground ml-1">/ 150</span>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {currentScore?.isAvailable ? (
              <span className="text-green-600 dark:text-green-400">Available</span>
            ) : (
              <span className="text-red-600 dark:text-red-400">Rate Limited</span>
            )}
          </div>
        </div>

        {/* Best Alternative */}
        <div className="p-4 bg-card border rounded-lg">
          <div className="text-xs text-muted-foreground mb-1">Best Alternative</div>
          <div className="text-2xl font-bold text-foreground capitalize">
            {bestAlternative || '—'}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {bestAlternative && getProviderScore(bestAlternative) && (
              <span>Score: {getProviderScore(bestAlternative)!.score.toFixed(0)}</span>
            )}
          </div>
        </div>

        {/* Fallback Chain Length */}
        <div className="p-4 bg-card border rounded-lg">
          <div className="text-xs text-muted-foreground mb-1">Available Alternatives</div>
          <div className="text-2xl font-bold text-foreground">
            {fallbackChain.length}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            {fallbackChain.length > 0 ? 'Ready for failover' : 'No alternatives'}
          </div>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <div className="flex items-center gap-2 text-sm text-red-700 dark:text-red-400">
            <AlertCircle className="w-4 h-4" />
            <span>Error: {error.message}</span>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={handleManualFailover}
          disabled={!bestAlternative || isCalculating}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <TrendingUp className="w-4 h-4" />
          Switch to Best Alternative
        </button>
        <button
          onClick={refreshScores}
          disabled={isCalculating}
          className="flex items-center gap-2 px-4 py-2 bg-muted text-foreground rounded-lg hover:bg-muted/80 disabled:opacity-50 transition-colors"
        >
          <Zap className="w-4 h-4" />
          {isCalculating ? 'Calculating...' : 'Refresh Scores'}
        </button>
        <button
          onClick={() => setShowDetails(!showDetails)}
          className="px-4 py-2 bg-muted text-foreground rounded-lg hover:bg-muted/80 transition-colors"
        >
          {showDetails ? 'Hide' : 'Show'} Details
        </button>
      </div>

      {/* Detailed Scores */}
      {showDetails && (
        <div className="space-y-3">
          <h3 className="text-lg font-semibold text-foreground">Provider Scores</h3>
          <div className="space-y-2">
            {scores.map((scoreInfo) => {
              const isSelected = selectedAI === scoreInfo.provider;
              const canHandle = canProviderHandleTask(scoreInfo.provider, taskType);

              return (
                <div
                  key={scoreInfo.provider}
                  className={`p-4 rounded-lg border ${
                    isSelected
                      ? 'bg-primary/10 border-primary'
                      : 'bg-card border-border'
                  } ${!canHandle ? 'opacity-50' : ''}`}
                >
                  {/* Header */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-semibold capitalize">
                        {scoreInfo.provider}
                      </span>
                      {isSelected && (
                        <span className="px-2 py-0.5 bg-primary/20 text-primary text-xs rounded-full font-medium">
                          Current
                        </span>
                      )}
                      {scoreInfo.provider === bestAlternative && !isSelected && (
                        <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs rounded-full font-medium">
                          Best Alternative
                        </span>
                      )}
                      {!canHandle && (
                        <span className="px-2 py-0.5 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 text-xs rounded-full">
                          Incompatible Task
                        </span>
                      )}
                    </div>
                    <div className="text-2xl font-bold">
                      {scoreInfo.score.toFixed(1)}
                    </div>
                  </div>

                  {/* Status */}
                  {scoreInfo.reason && (
                    <div className="text-sm text-muted-foreground mb-3">
                      {scoreInfo.reason}
                    </div>
                  )}

                  {/* Factor Breakdown */}
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground">Queue:</span>
                      <span className="ml-2 font-medium">
                        {scoreInfo.factors.queueScore.toFixed(0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Speed:</span>
                      <span className="ml-2 font-medium">
                        {scoreInfo.factors.responseTimeScore.toFixed(0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Available:</span>
                      <span className="ml-2 font-medium">
                        {scoreInfo.factors.availabilityScore.toFixed(0)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Errors:</span>
                      <span className="ml-2 font-medium">
                        {scoreInfo.factors.errorRateScore.toFixed(0)}
                      </span>
                    </div>
                    {scoreInfo.factors.preferenceBonus > 0 && (
                      <div>
                        <span className="text-muted-foreground">Preference:</span>
                        <span className="ml-2 font-medium text-blue-600 dark:text-blue-400">
                          +{scoreInfo.factors.preferenceBonus.toFixed(0)}
                        </span>
                      </div>
                    )}
                    {scoreInfo.factors.capabilityMatchScore > 0 && (
                      <div>
                        <span className="text-muted-foreground">Capability:</span>
                        <span className="ml-2 font-medium text-blue-600 dark:text-blue-400">
                          +{scoreInfo.factors.capabilityMatchScore.toFixed(0)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Formatted Score */}
                  <div className="mt-3 pt-3 border-t text-xs text-muted-foreground font-mono">
                    {formatScore(scoreInfo)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Fallback Chain */}
      {fallbackChain.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-lg font-semibold text-foreground">Recommended Fallback Chain</h3>
          <div className="flex flex-wrap gap-2">
            {fallbackChain.map((provider, index) => (
              <div
                key={provider}
                className="flex items-center gap-2 px-3 py-2 bg-muted rounded-lg text-sm"
              >
                <span className="text-muted-foreground font-medium">{index + 1}.</span>
                <span className="capitalize font-medium">{provider}</span>
                <span className="text-xs text-muted-foreground">
                  ({getProviderScore(provider)?.score.toFixed(0) || '?'})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
