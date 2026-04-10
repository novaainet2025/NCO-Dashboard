/**
 * AIAnalysisPanel - 6개 AI 병렬 분석 및 자동 복구 패널
 */

import { memo, useState } from 'react';
import {
  Bot, Play, Check, X, AlertCircle, Clock, Zap,
  ChevronRight, ChevronDown, Wrench, RotateCcw, Settings
} from 'lucide-react';

interface AIFix {
  id: string;
  type: 'refactor' | 'delete' | 'create' | 'modify';
  targetPath: string;
  description: string;
  descriptionKo: string;
  code?: string;
  confidence: number;
  applied?: boolean;
}

interface AIAnalysisResult {
  ai: string;
  status: 'pending' | 'analyzing' | 'completed' | 'error';
  analysis?: {
    summary: string;
    summaryKo: string;
    issues: string[];
    suggestions: string[];
    fixes: AIFix[];
  };
  error?: string;
  timestamp?: number;
  latency?: number;
}

interface AIAnalysisPanelProps {
  results: AIAnalysisResult[];
  autoRepairEnabled: boolean;
  onAutoRepairToggle: (enabled: boolean) => void;
  onApplyFix: (fix: AIFix) => void;
  onRunAnalysis: () => void;
}

const AI_LABELS: Record<string, { name: string; color: string }> = {
  'gemini': { name: 'Gemini', color: 'bg-blue-500' },
  'claude-code': { name: 'Claude', color: 'bg-orange-500' },
  'codex': { name: 'Codex', color: 'bg-green-500' },
  'copilot': { name: 'Copilot', color: 'bg-purple-500' },
  'ollama': { name: 'Ollama', color: 'bg-gray-500' },
  'cursor-agent': { name: 'Cursor', color: 'bg-cyan-500' },
};

export const AIAnalysisPanel = memo(function AIAnalysisPanel({
  results,
  autoRepairEnabled,
  onAutoRepairToggle,
  onApplyFix,
  onRunAnalysis
}: AIAnalysisPanelProps) {
  const [expandedAI, setExpandedAI] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const toggleExpanded = (ai: string) => {
    setExpandedAI(expandedAI === ai ? null : ai);
  };

  const getStatusIcon = (status: AIAnalysisResult['status']) => {
    switch (status) {
      case 'pending':
        return <Clock className="w-4 h-4 text-gray-400" />;
      case 'analyzing':
        return <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />;
      case 'completed':
        return <Check className="w-4 h-4 text-green-400" />;
      case 'error':
        return <X className="w-4 h-4 text-red-400" />;
    }
  };

  const getFixTypeLabel = (type: AIFix['type']) => {
    switch (type) {
      case 'refactor': return '리팩토링';
      case 'delete': return '삭제';
      case 'create': return '생성';
      case 'modify': return '수정';
    }
  };

  const completedCount = results.filter(r => r.status === 'completed').length;
  const hasResults = results.length > 0;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 px-3 py-2 border-b border-gray-700">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-gray-300 flex items-center gap-2">
            <Bot className="w-4 h-4 text-purple-400" />
            AI 분석
            {hasResults && (
              <span className="text-xs text-gray-400">
                ({completedCount}/{results.length})
              </span>
            )}
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`p-1 rounded ${showSettings ? 'bg-gray-700' : 'hover:bg-gray-700'}`}
            >
              <Settings className="w-4 h-4 text-gray-400" />
            </button>
            <button
              onClick={onRunAnalysis}
              className="flex items-center gap-1 px-2 py-1 bg-purple-600 hover:bg-purple-700 rounded text-xs"
            >
              <Play className="w-3 h-3" />
              실행
            </button>
          </div>
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="flex-shrink-0 px-3 py-2 bg-gray-800 border-b border-gray-700">
          <label className="flex items-center justify-between cursor-pointer">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-400" />
              <span className="text-sm text-gray-300">자동 복구</span>
              <span className="text-xs text-gray-500">(90% 신뢰도 이상)</span>
            </div>
            <div
              className={`w-10 h-5 rounded-full transition-colors ${
                autoRepairEnabled ? 'bg-green-500' : 'bg-gray-600'
              }`}
              onClick={() => onAutoRepairToggle(!autoRepairEnabled)}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white shadow transform transition-transform mt-0.5 ${
                  autoRepairEnabled ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </div>
          </label>
        </div>
      )}

      {/* Results */}
      <div className="flex-1 overflow-auto">
        {!hasResults ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500 p-4">
            <Bot className="w-8 h-8 mb-2 opacity-50" />
            <p className="text-sm text-center">
              AI 진단 버튼을 클릭하여<br />
              6개 AI의 병렬 분석을 시작하세요
            </p>
          </div>
        ) : (
          <div className="p-2 space-y-2">
            {results.map((result) => {
              const aiInfo = AI_LABELS[result.ai] || { name: result.ai, color: 'bg-gray-500' };
              const isExpanded = expandedAI === result.ai;

              return (
                <div
                  key={result.ai}
                  className="bg-gray-800/50 rounded-lg overflow-hidden"
                >
                  {/* AI Header */}
                  <div
                    className="flex items-center gap-2 p-2 cursor-pointer hover:bg-gray-700/50"
                    onClick={() => toggleExpanded(result.ai)}
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-gray-400" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    )}
                    <div className={`w-2 h-2 rounded-full ${aiInfo.color}`} />
                    <span className="text-sm text-white flex-1">{aiInfo.name}</span>
                    {getStatusIcon(result.status)}
                    {result.latency && (
                      <span className="text-xs text-gray-500">
                        {(result.latency / 1000).toFixed(1)}s
                      </span>
                    )}
                  </div>

                  {/* AI Analysis Details */}
                  {isExpanded && result.status === 'completed' && result.analysis && (
                    <div className="px-2 pb-2 space-y-2">
                      {/* Summary */}
                      <div className="bg-purple-900/20 rounded p-2">
                        <p className="text-xs text-gray-300">
                          {result.analysis.summaryKo}
                        </p>
                      </div>

                      {/* Issues */}
                      {result.analysis.issues.length > 0 && (
                        <div>
                          <h4 className="text-xs font-medium text-gray-400 mb-1">발견된 문제</h4>
                          <ul className="space-y-1">
                            {result.analysis.issues.slice(0, 3).map((issue, idx) => (
                              <li key={idx} className="flex items-start gap-1 text-xs text-red-300">
                                <AlertCircle className="w-3 h-3 flex-shrink-0 mt-0.5" />
                                <span>{issue}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Suggestions */}
                      {result.analysis.suggestions.length > 0 && (
                        <div>
                          <h4 className="text-xs font-medium text-gray-400 mb-1">개선 제안</h4>
                          <ul className="space-y-1">
                            {result.analysis.suggestions.slice(0, 3).map((suggestion, idx) => (
                              <li key={idx} className="flex items-start gap-1 text-xs text-green-300">
                                <Check className="w-3 h-3 flex-shrink-0 mt-0.5" />
                                <span>{suggestion}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Fixes */}
                      {result.analysis.fixes.length > 0 && (
                        <div>
                          <h4 className="text-xs font-medium text-gray-400 mb-1">자동 복구 가능</h4>
                          <div className="space-y-1">
                            {result.analysis.fixes.map((fix) => (
                              <div
                                key={fix.id}
                                className={`flex items-center justify-between p-1.5 rounded ${
                                  fix.applied ? 'bg-green-900/30' : 'bg-gray-700/50'
                                }`}
                              >
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <Wrench className="w-3 h-3 text-yellow-400 flex-shrink-0" />
                                  <div className="min-w-0">
                                    <p className="text-xs text-white truncate">
                                      {fix.descriptionKo}
                                    </p>
                                    <p className="text-xs text-gray-500 truncate">
                                      {fix.targetPath}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <span className={`text-xs px-1.5 py-0.5 rounded ${
                                    fix.confidence >= 0.9 ? 'bg-green-500/20 text-green-400' :
                                    fix.confidence >= 0.7 ? 'bg-yellow-500/20 text-yellow-400' :
                                    'bg-red-500/20 text-red-400'
                                  }`}>
                                    {Math.round(fix.confidence * 100)}%
                                  </span>
                                  {fix.applied ? (
                                    <Check className="w-4 h-4 text-green-400" />
                                  ) : (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onApplyFix(fix);
                                      }}
                                      className="p-1 bg-blue-600 hover:bg-blue-700 rounded"
                                    >
                                      <Play className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Error */}
                  {isExpanded && result.status === 'error' && (
                    <div className="px-2 pb-2">
                      <div className="bg-red-900/20 rounded p-2">
                        <p className="text-xs text-red-300">{result.error}</p>
                      </div>
                    </div>
                  )}

                  {/* Analyzing */}
                  {isExpanded && result.status === 'analyzing' && (
                    <div className="px-2 pb-2">
                      <div className="flex items-center gap-2 text-xs text-blue-300">
                        <div className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                        <span>분석 중...</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
});
