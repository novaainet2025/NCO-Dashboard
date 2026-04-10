/**
import { Watch } from 'lucide-react';

 * useAutoCollaboration Hook
 *
 * React 컴포넌트에서 NCO AI 자동 협업을 사용할 수 있게 해주는 훅입니다.
 *
 * 기능:
 * - 입력 텍스트 실시간 분석
 * - 협업 필요 여부 자동 판단
 * - 협업 모드 제안 (parallel/discussion/consensus)
 * - 협업 실행 및 결과 추적
 */

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  collaborationTrigger,
  analyzeForCollaboration,
  executeCollaboration,
  getCollaborationModeDisplayName,
  type CollaborationTriggerResult,
  type CollaborationExecutionResult,
  type CollaborationConfig,
  type CollaborationMode,
  type CollaborationRule,
} from '@/lib/collaboration-auto-trigger';
import { autoOrchestrator } from '@/lib/auto-orchestrator';
import type { AIProvider } from '@/lib/nco-client';

// =======================
// Types
// =======================

export interface UseAutoCollaborationOptions {
  /** 자동 분석 활성화 (입력 변경 시 자동 분석) */
  autoAnalyze?: boolean;
  /** 분석 디바운스 시간 (ms) */
  debounceMs?: number;
  /** 자동 실행 활성화 (분석 후 자동 협업 실행) */
  autoExecute?: boolean;
  /** 초기 설정 */
  initialConfig?: Partial<CollaborationConfig>;
  /** 분석 결과 콜백 */
  onAnalyze?: (result: CollaborationTriggerResult) => void;
  /** 실행 결과 콜백 */
  onExecute?: (result: CollaborationExecutionResult) => void;
  /** 협업 제안 시 콜백 */
  onSuggest?: (result: CollaborationTriggerResult) => void;
}

export interface UseAutoCollaborationReturn {
  /** 현재 분석 결과 */
  analysis: CollaborationTriggerResult | null;
  /** 실행 결과 */
  executionResult: CollaborationExecutionResult | null;
  /** 분석 중 여부 */
  isAnalyzing: boolean;
  /** 실행 중 여부 */
  isExecuting: boolean;
  /** 협업이 필요한지 여부 */
  shouldCollaborate: boolean;
  /** 제안된 모드 */
  suggestedMode: CollaborationMode | null;
  /** 선택된 AI 목록 */
  selectedAIs: AIProvider[];
  /** 사용 가능한 AI 목록 */
  availableAIs: AIProvider[];
  /** 분석 수동 실행 */
  analyze: (input: string) => CollaborationTriggerResult;
  /** 협업 실행 */
  execute: (input: string) => Promise<CollaborationExecutionResult>;
  /** 분석 + 실행 (자동 협업) */
  analyzeAndExecute: (input: string) => Promise<CollaborationExecutionResult>;
  /** 협업 모드 수동 선택 */
  setMode: (mode: CollaborationMode) => void;
  /** AI 수동 선택 */
  setSelectedAIs: (ais: AIProvider[]) => void;
  /** 설정 업데이트 */
  updateConfig: (config: Partial<CollaborationConfig>) => void;
  /** 커스텀 규칙 추가 */
  addRule: (rule: CollaborationRule) => void;
  /** 커스텀 규칙 제거 */
  removeRule: (ruleId: string) => void;
  /** 분석 결과 초기화 */
  reset: () => void;
  /** 모드 표시 이름 가져오기 */
  getModeDisplayName: (mode: CollaborationMode) => string;
}

// =======================
// Hook Implementation
// =======================

export function useAutoCollaboration(
  options: UseAutoCollaborationOptions = {}
): UseAutoCollaborationReturn {
  const {
    autoAnalyze = true,
    debounceMs = 300,
    autoExecute = false,
    initialConfig,
    onAnalyze,
    onExecute,
    onSuggest,
  } = options;

  // State
  const [analysis, setAnalysis] = useState<CollaborationTriggerResult | null>(null);
  const [executionResult, setExecutionResult] = useState<CollaborationExecutionResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [manualMode, setManualMode] = useState<CollaborationMode | null>(null);
  const [manualAIs, setManualAIs] = useState<AIProvider[] | null>(null);

  // Refs
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const lastInputRef = useRef<string>('');

  // Initialize config
  useEffect(() => {
    if (initialConfig) {
      collaborationTrigger.updateConfig(initialConfig);
    }
  }, [initialConfig]);

  // Available AIs
  const availableAIs = useMemo(() => {
    return autoOrchestrator.getAvailableAIs();
  }, [analysis]);

  // Derived values
  const shouldCollaborate = analysis?.shouldCollaborate ?? false;
  const suggestedMode = manualMode ?? analysis?.mode ?? null;
  const selectedAIs = manualAIs ?? analysis?.selectedAIs ?? [];

  // Analyze function
  const analyze = useCallback(
    (input: string): CollaborationTriggerResult => {
      setIsAnalyzing(true);
      lastInputRef.current = input;

      try {
        const result = analyzeForCollaboration(input);
        setAnalysis(result);

        // Callbacks
        onAnalyze?.(result);
        if (result.shouldCollaborate) {
          onSuggest?.(result);
        }

        return result;
      } finally {
        setIsAnalyzing(false);
      }
    },
    [onAnalyze, onSuggest]
  );

  // Execute function
  const execute = useCallback(
    async (input: string): Promise<CollaborationExecutionResult> => {
      setIsExecuting(true);

      try {
        // Use manual overrides if set
        const effectiveResult: CollaborationTriggerResult | undefined =
          manualMode || manualAIs
            ? {
                ...analysis!,
                mode: manualMode ?? analysis!.mode,
                selectedAIs: manualAIs ?? analysis!.selectedAIs,
              }
            : undefined;

        const result = await collaborationTrigger.execute(input, effectiveResult);
        setExecutionResult(result);
        onExecute?.(result);
        return result;
      } finally {
        setIsExecuting(false);
      }
    },
    [analysis, manualMode, manualAIs, onExecute]
  );

  // Analyze and execute
  const analyzeAndExecute = useCallback(
    async (input: string): Promise<CollaborationExecutionResult> => {
      const analysisResult = analyze(input);

      if (!analysisResult.shouldCollaborate) {
        return {
          success: true,
          mode: 'individual',
          responses: [],
        };
      }

      return execute(input);
    },
    [analyze, execute]
  );

  // Debounced auto-analyze
  const debouncedAnalyze = useCallback(
    (input: string) => {
      if (!autoAnalyze) return;

      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      debounceRef.current = setTimeout(() => {
        analyze(input);

        // Auto-execute if enabled
        if (autoExecute) {
          const result = analyzeForCollaboration(input);
          if (result.shouldCollaborate) {
            execute(input);
          }
        }
      }, debounceMs);
    },
    [autoAnalyze, autoExecute, debounceMs, analyze, execute]
  );

  // Config methods
  const updateConfig = useCallback((config: Partial<CollaborationConfig>) => {
    collaborationTrigger.updateConfig(config);
  }, []);

  const addRule = useCallback((rule: CollaborationRule) => {
    collaborationTrigger.addCustomRule(rule);
  }, []);

  const removeRule = useCallback((ruleId: string) => {
    collaborationTrigger.removeCustomRule(ruleId);
  }, []);

  // Manual overrides
  const setMode = useCallback((mode: CollaborationMode) => {
    setManualMode(mode);
  }, []);

  const setSelectedAIs = useCallback((ais: AIProvider[]) => {
    setManualAIs(ais);
  }, []);

  // Reset
  const reset = useCallback(() => {
    setAnalysis(null);
    setExecutionResult(null);
    setManualMode(null);
    setManualAIs(null);
    lastInputRef.current = '';
  }, []);

  // Cleanup
  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  return {
    analysis,
    executionResult,
    isAnalyzing,
    isExecuting,
    shouldCollaborate,
    suggestedMode,
    selectedAIs,
    availableAIs,
    analyze,
    execute,
    analyzeAndExecute,
    setMode,
    setSelectedAIs,
    updateConfig,
    addRule,
    removeRule,
    reset,
    getModeDisplayName: getCollaborationModeDisplayName,
  };
}

// =======================
// Utility Hook: Input Watcher
// =======================

/**
 * 입력 필드를 자동으로 감시하고 협업 필요 여부를 분석하는 훅
 */
export function useCollaborationWatcher(
  inputValue: string,
  options: UseAutoCollaborationOptions = {}
): UseAutoCollaborationReturn {
  const hook = useAutoCollaboration({
    ...options,
    autoAnalyze: true,
  });

  // Watch input changes
  useEffect(() => {
    if (inputValue.trim().length > 0) {
      hook.analyze(inputValue);
    }
  }, [inputValue, hook.analyze]);

  return hook;
}

// =======================
// Export
// =======================

export default useAutoCollaboration;
