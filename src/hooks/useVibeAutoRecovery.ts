// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
/**
 * useVibeAutoRecovery - Fully Automatic Error Recovery Orchestrator
 *
 * Central coordinator that chains all existing error recovery systems
 * into a single automated pipeline:
 *
 * Error Detected → Pattern Fix → Recovery Engine → AI Auto-Fix → Server Restart
 *
 * Each strategy is tried in order. If all fail after max attempts,
 * a non-blocking toast UI is shown instead of a blocking modal.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { useVibeStore } from '@/stores/vibe-store';
import { getVibeAutoFixer } from '@/lib/vibe/error-auto-fixer';
import {
  getErrorRecoveryEngine,
  detectErrorType,
  type RecoveryContext,
} from '@/lib/vibe/error-recovery-system';

import { logger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

interface RecoveryLogEntry {
  timestamp: number;
  strategy: string;
  errorType: string;
  success: boolean;
  message: string;
}

interface AutoRecoveryState {
  isRecovering: boolean;
  currentAttempt: number;
  currentStrategy: string | null;
  lastError: string | null;
  lastErrorTimestamp: number;
  recoveryLog: RecoveryLogEntry[];
  showManualRecoveryUI: boolean;
}

export interface UseVibeAutoRecoveryOptions {
  /** Send message to AI chat (for auto-fix prompts) */
  sendMessage: (content: string) => void;
  /** Refresh the preview iframe */
  refreshPreview: () => void;
  /** Restart the dev server */
  restartDevServer: () => void;
  /** Auto-fix missing file (from useVibeProject) */
  autoFixMissingFile: () => Promise<boolean>;
  /** Current auto-fix info from useVibeProject */
  autoFixAvailable: {
    missingFile: string;
    sourceFile: string;
    errorMessage: string;
  } | null;
  /** Enable/disable auto-recovery (default: true) */
  enabled?: boolean;
  /** Maximum recovery attempts (default: 5) */
  maxAttempts?: number;
}

// ============================================================================
// Constants
// ============================================================================

const MAX_ATTEMPTS_DEFAULT = 5;
const DEDUP_WINDOW_MS = 5000;
const PREVIEW_STABLE_POLL_MS = 500;
const PREVIEW_STABLE_TIMEOUT_MS = 10000;
const AI_COMPLETION_TIMEOUT_MS = 30000;
const SERVER_RESTART_TIMEOUT_MS = 15000;

// Terminal error patterns to monitor
const TERMINAL_ERROR_PATTERNS = [
  /Failed to resolve import/i,
  /Module not found/i,
  /SyntaxError/i,
  /TypeError/i,
  /ReferenceError/i,
  /Cannot find module/i,
  /ERR_MODULE_NOT_FOUND/i,
  /Transform failed/i,
  /Build failed/i,
  /\[vite\].*error/i,
  /Unexpected token/i,
  /Invalid character/i,
  /Unterminated (?:template literal|string)/i,
];

// ============================================================================
// Hook
// ============================================================================

export function useVibeAutoRecovery(options: UseVibeAutoRecoveryOptions) {
  const {
    sendMessage,
    refreshPreview,
    restartDevServer,
    autoFixMissingFile,
    autoFixAvailable,
    enabled = true,
    maxAttempts = MAX_ATTEMPTS_DEFAULT,
  } = options;

  const store = useVibeStore();
  const autoFixer = useRef(getVibeAutoFixer({ maxRetries: maxAttempts }));
  const recoveryEngine = useRef(getErrorRecoveryEngine({ debug: true }));

  const [state, setState] = useState<AutoRecoveryState>({
    isRecovering: false,
    currentAttempt: 0,
    currentStrategy: null,
    lastError: null,
    lastErrorTimestamp: 0,
    recoveryLog: [],
    showManualRecoveryUI: false,
  });

  // Refs for async operations
  const stateRef = useRef(state);
  stateRef.current = state;
  const recoveryInProgressRef = useRef(false);

  // ============================================================================
  // Helper: Check if there's an active error
  // ============================================================================
  const hasActiveError = useCallback(() => {
    return !!store.previewError;
  }, [store.previewError]);

  // ============================================================================
  // Helper: Wait for preview to stabilize
  // ============================================================================
  const waitForPreviewStable = useCallback((timeoutMs: number = PREVIEW_STABLE_TIMEOUT_MS) => {
    return new Promise<boolean>((resolve) => {
      const start = Date.now();
      const check = () => {
        const currentStore = useVibeStore.getState();
        if (!currentStore.previewError) {
          resolve(true);
          return;
        }
        if (Date.now() - start > timeoutMs) {
          resolve(false);
          return;
        }
        setTimeout(check, PREVIEW_STABLE_POLL_MS);
      };
      // Initial delay to allow HMR/rebuild
      setTimeout(check, 1000);
    });
  }, []);

  // ============================================================================
  // Helper: Wait for AI to finish processing
  // ============================================================================
  const waitForAICompletion = useCallback((timeoutMs: number = AI_COMPLETION_TIMEOUT_MS) => {
    return new Promise<boolean>((resolve) => {
      const start = Date.now();
      const check = () => {
        const currentStore = useVibeStore.getState();
        if (!currentStore.isAIThinking) {
          resolve(true);
          return;
        }
        if (Date.now() - start > timeoutMs) {
          resolve(false);
          return;
        }
        setTimeout(check, PREVIEW_STABLE_POLL_MS);
      };
      setTimeout(check, 500);
    });
  }, []);

  // ============================================================================
  // Helper: Check duplicate error
  // ============================================================================
  const isDuplicateError = useCallback((errorMessage: string) => {
    const current = stateRef.current;
    if (!current.lastError) return false;

    const timeDiff = Date.now() - current.lastErrorTimestamp;
    if (timeDiff < DEDUP_WINDOW_MS) {
      // Check if error is similar (first 100 chars match)
      const normalizedNew = errorMessage.slice(0, 100).toLowerCase();
      const normalizedOld = current.lastError.slice(0, 100).toLowerCase();
      return normalizedNew === normalizedOld;
    }
    return false;
  }, []);

  // ============================================================================
  // Helper: Log recovery attempt
  // ============================================================================
  const logRecovery = useCallback((strategy: string, errorType: string, success: boolean, message: string = '') => {
    setState((s) => ({
      ...s,
      recoveryLog: [
        ...s.recoveryLog.slice(-19), // Keep last 20 entries
        {
          timestamp: Date.now(),
          strategy,
          errorType,
          success,
          message: message || (success ? 'Fixed' : 'Failed'),
        },
      ],
    }));
  }, []);

  // ============================================================================
  // Core: Attempt Recovery
  // ============================================================================
  const attemptRecovery = useCallback(
    async (errorSource: string, errorMessage: string) => {
      if (!enabled) return;

      // Guard: already recovering or max attempts reached
      const currentState = stateRef.current;
      if (recoveryInProgressRef.current) {
        logger.info('[AutoRecovery] Already recovering, skipping');
        return;
      }

      if (currentState.currentAttempt >= maxAttempts) {
        setState((s) => ({ ...s, showManualRecoveryUI: true }));
        store.setAutoRecoveryStatus('failed', `Max ${maxAttempts} attempts reached`);
        return;
      }

      // Deduplicate
      if (isDuplicateError(errorMessage)) {
        logger.info('[AutoRecovery] Duplicate error, skipping');
        return;
      }

      // Mark as recovering
      recoveryInProgressRef.current = true;
      const attemptNum = currentState.currentAttempt + 1;

      setState((s) => ({
        ...s,
        isRecovering: true,
        currentAttempt: attemptNum,
        lastError: errorMessage,
        lastErrorTimestamp: Date.now(),
        currentStrategy: null,
      }));

      store.setAutoRecoveryStatus(
        'recovering',
        `Auto-fix attempt ${attemptNum}/${maxAttempts}...`
      );

      logger.info(
        `[AutoRecovery] Attempt ${attemptNum}/${maxAttempts} for ${errorSource}: ${errorMessage.slice(0, 100)}`
      );

      let fixed = false;

      try {
        // ──────────────────────────────────────────────
        // Strategy A: Missing file fix (fastest)
        // ──────────────────────────────────────────────
        if (!fixed && autoFixAvailable) {
          setState((s) => ({ ...s, currentStrategy: 'missing-file-fix' }));
          store.setAutoRecoveryStatus('recovering', 'Creating missing file...');

          try {
            fixed = await autoFixMissingFile();
            logRecovery('missing-file-fix', 'missing_import', fixed);
            if (fixed) {
              logger.info('[AutoRecovery] Strategy A (missing file) succeeded');
              // Wait for HMR to pick up the new file
              await waitForPreviewStable(5000);
              fixed = !useVibeStore.getState().previewError;
            }
          } catch (e) {
            logger.warn('[AutoRecovery] Strategy A failed:', e);
            logRecovery('missing-file-fix', 'missing_import', false, String(e));
          }
        }

        // ──────────────────────────────────────────────
        // Strategy B: Pattern-based fix (error-auto-fixer.ts)
        // ──────────────────────────────────────────────
        if (!fixed) {
          setState((s) => ({ ...s, currentStrategy: 'pattern-fix' }));
          store.setAutoRecoveryStatus('recovering', 'Trying pattern-based fix...');

          try {
            const vibeError = autoFixer.current.parseError(errorMessage);
            const fixResult = await autoFixer.current.attemptFix(vibeError);

            if (fixResult.success) {
              fixed = true;
              logRecovery('pattern-fix', vibeError.type, true, fixResult.description);
              logger.info('[AutoRecovery] Strategy B (pattern fix) succeeded');
            } else if (fixResult.shouldReload) {
              refreshPreview();
              await waitForPreviewStable(5000);
              fixed = !useVibeStore.getState().previewError;
              logRecovery('pattern-fix-reload', vibeError.type, fixed);
            }
          } catch (e) {
            logger.warn('[AutoRecovery] Strategy B failed:', e);
            logRecovery('pattern-fix', 'unknown', false, String(e));
          }
        }

        // ──────────────────────────────────────────────
        // Strategy C: Error Recovery Engine (error-recovery-system.ts)
        // ──────────────────────────────────────────────
        if (!fixed) {
          setState((s) => ({ ...s, currentStrategy: 'recovery-engine' }));
          store.setAutoRecoveryStatus('recovering', 'Running recovery engine...');

          try {
            const context: RecoveryContext = {
              originalRequest: errorMessage,
              rawResponse: errorMessage,
              error: new Error(errorMessage),
              attempt: attemptNum,
              maxAttempts,
            };

            const errorType = detectErrorType(new Error(errorMessage), context);
            const result = await recoveryEngine.current.recover(errorType, context);

            if (result.success && result.result) {
              // Apply recovered files via the auto-fix API
              for (const file of result.result.files) {
                try {
                  await fetch('/api/vibe/auto-fix', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      type: 'apply-recovery',
                      filePath: file.path,
                      content: file.content,
                    }),
                  });
                } catch {
                  // Continue with other files
                }
              }
              refreshPreview();
              await waitForPreviewStable(5000);
              fixed = !useVibeStore.getState().previewError;
              logRecovery('recovery-engine', errorType, fixed);
              logger.info(`[AutoRecovery] Strategy C (recovery engine) ${fixed ? 'succeeded' : 'failed'}`);
            }
          } catch (e) {
            logger.warn('[AutoRecovery] Strategy C failed:', e);
            logRecovery('recovery-engine', 'unknown', false, String(e));
          }
        }

        // ──────────────────────────────────────────────
        // Strategy D: AI Auto-Fix (send to AI chat)
        // ──────────────────────────────────────────────
        if (!fixed) {
          setState((s) => ({ ...s, currentStrategy: 'ai-auto-fix' }));
          store.setAutoRecoveryStatus('recovering', 'Sending to AI for auto-fix...');

          try {
            const previousStrategies = stateRef.current.recoveryLog
              .slice(-3)
              .map((e) => `${e.strategy}: ${e.message}`)
              .join('\n');

            const aiPrompt = `[자동 에러 수정 요청]

다음 에러가 발생했습니다. 즉시 수정해주세요:

## 에러 메시지
${errorMessage}

## 에러 출처
${errorSource}

## 이전 시도 결과
${previousStrategies || '없음'}

## 요청사항
1. 위 에러를 분석하고 원인을 파악하세요
2. 수정이 필요한 파일을 찾아 코드를 수정하세요
3. 가능하면 SEARCH/REPLACE 블록으로 수정하세요
4. 누락된 파일이 있다면 생성하세요`;

            sendMessage(aiPrompt);

            // Wait for AI to finish processing
            const aiCompleted = await waitForAICompletion(AI_COMPLETION_TIMEOUT_MS);
            if (aiCompleted) {
              // Give extra time for file writes + HMR rebuild
              await waitForPreviewStable(PREVIEW_STABLE_TIMEOUT_MS);
              fixed = !useVibeStore.getState().previewError;
            }

            logRecovery('ai-auto-fix', 'unknown', fixed, aiCompleted ? 'AI completed' : 'AI timed out');
            logger.info(`[AutoRecovery] Strategy D (AI auto-fix) ${fixed ? 'succeeded' : 'failed'}`);
          } catch (e) {
            logger.warn('[AutoRecovery] Strategy D failed:', e);
            logRecovery('ai-auto-fix', 'unknown', false, String(e));
          }
        }

        // ──────────────────────────────────────────────
        // Strategy E: Dev Server Restart (last resort)
        // ──────────────────────────────────────────────
        if (!fixed) {
          setState((s) => ({ ...s, currentStrategy: 'server-restart' }));
          store.setAutoRecoveryStatus('recovering', 'Restarting dev server...');

          try {
            restartDevServer();
            await waitForPreviewStable(SERVER_RESTART_TIMEOUT_MS);
            fixed = !useVibeStore.getState().previewError;
            logRecovery('server-restart', 'unknown', fixed);
            logger.info(`[AutoRecovery] Strategy E (server restart) ${fixed ? 'succeeded' : 'failed'}`);
          } catch (e) {
            logger.warn('[AutoRecovery] Strategy E failed:', e);
            logRecovery('server-restart', 'unknown', false, String(e));
          }
        }
      } finally {
        recoveryInProgressRef.current = false;

        // Update final state
        const finalAttempt = stateRef.current.currentAttempt;

        setState((s) => ({
          ...s,
          isRecovering: false,
          currentStrategy: null,
          showManualRecoveryUI: !fixed && finalAttempt >= maxAttempts,
        }));

        if (fixed) {
          store.setAutoRecoveryStatus('resolved', 'Error auto-fixed successfully');
          logger.info('[AutoRecovery] Recovery successful!');

          // Reset after showing success briefly
          setTimeout(() => {
            setState((s) => ({
              ...s,
              currentAttempt: 0,
              lastError: null,
              showManualRecoveryUI: false,
            }));
            store.setAutoRecoveryStatus('idle', '');
          }, 3000);
        } else if (finalAttempt >= maxAttempts) {
          store.setAutoRecoveryStatus('failed', `Auto-fix failed after ${maxAttempts} attempts`);
          logger.info(`[AutoRecovery] All ${maxAttempts} attempts exhausted`);
        } else {
          store.setAutoRecoveryStatus('idle', '');
        }
      }
    },
    [
      enabled,
      maxAttempts,
      autoFixAvailable,
      autoFixMissingFile,
      refreshPreview,
      restartDevServer,
      sendMessage,
      store,
      isDuplicateError,
      logRecovery,
      waitForPreviewStable,
      waitForAICompletion,
      hasActiveError,
    ]
  );

  // ============================================================================
  // Monitor: Preview Error
  // ============================================================================
  useEffect(() => {
    if (!enabled || !store.previewError) return;

    // Delay slightly to allow other systems (like missing file auto-fix) to handle first
    const timer = setTimeout(() => {
      const currentError = useVibeStore.getState().previewError;
      if (currentError) {
        attemptRecovery('preview', currentError);
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, [store.previewError, enabled, attemptRecovery]);

  // ============================================================================
  // Monitor: Terminal Errors
  // ============================================================================
  const lastTerminalCheckRef = useRef<string>('');

  useEffect(() => {
    if (!enabled) return;

    const terminalSessions = store.terminalSessions || [];
    const mainTerminal = terminalSessions.find((s: any) => s.id === 'main');
    const recentOutput = (mainTerminal?.output || []).slice(-10).join('\n');

    // Skip if output hasn't changed
    if (recentOutput === lastTerminalCheckRef.current) return;
    lastTerminalCheckRef.current = recentOutput;

    // Check for error patterns
    for (const pattern of TERMINAL_ERROR_PATTERNS) {
      const match = recentOutput.match(pattern);
      if (match) {
        // Extract the error line for context
        const lines = recentOutput.split('\n');
        const errorLine = lines.find((l) => pattern.test(l)) || match[0];

        // Don't trigger if auto-recovery already handled this
        if (!isDuplicateError(errorLine)) {
          // Delay to let useVibeProject's own auto-recovery handle it first
          setTimeout(() => {
            const currentError = useVibeStore.getState().previewError;
            // Only trigger if there's still an active error (useVibeProject didn't fix it)
            if (currentError) {
              attemptRecovery('terminal', errorLine);
            }
          }, 3000);
        }
        break;
      }
    }
  }, [store.terminalSessions, enabled, attemptRecovery, isDuplicateError]);

  // ============================================================================
  // Public API
  // ============================================================================

  const onIframeError = useCallback(
    (errorMessage: string) => {
      if (enabled) {
        attemptRecovery('iframe', errorMessage);
      }
    },
    [enabled, attemptRecovery]
  );

  const onTerminalError = useCallback(
    (errorMessage: string) => {
      if (enabled) {
        attemptRecovery('terminal', errorMessage);
      }
    },
    [enabled, attemptRecovery]
  );

  const dismissRecoveryUI = useCallback(() => {
    setState((s) => ({
      ...s,
      showManualRecoveryUI: false,
      currentAttempt: 0,
    }));
    store.setAutoRecoveryStatus('idle', '');
  }, [store]);

  const retryRecovery = useCallback(() => {
    setState((s) => ({
      ...s,
      currentAttempt: 0,
      showManualRecoveryUI: false,
    }));
    if (stateRef.current.lastError) {
      attemptRecovery('manual-retry', stateRef.current.lastError);
    }
  }, [attemptRecovery]);

  return {
    // State
    isRecovering: state.isRecovering,
    recoveryAttempt: state.currentAttempt,
    currentStrategy: state.currentStrategy,
    recoveryLog: state.recoveryLog,
    showManualRecoveryUI: state.showManualRecoveryUI,

    // Callbacks
    onIframeError,
    onTerminalError,
    dismissRecoveryUI,
    retryRecovery,
  };
}

export default useVibeAutoRecovery;
