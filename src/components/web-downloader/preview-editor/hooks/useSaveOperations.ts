/**
 * useSaveOperations Hook
 * VIBE-1: PreviewEditor 저장 로직 분리
 *
 * 저장/재시도/자동저장 관련 로직을 관리하는 커스텀 훅
 */

import { useCallback, useRef } from 'react';

import { logger } from '@/lib/logger';
export interface UseSaveOperationsProps {
  onNotification: (type: 'success' | 'error' | 'info', message: string) => void;
  setSaveRetryCount: (count: number) => void;
}

export interface SaveResult<T> {
  success: boolean;
  result?: T;
  error?: string;
}

const MAX_SAVE_RETRIES = 3;

export function useSaveOperations({
  onNotification,
  setSaveRetryCount,
}: UseSaveOperationsProps) {
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isSavingRef = useRef<boolean>(false);
  const autoSaveFailCountRef = useRef<number>(0);

  /**
   * 재시도 로직이 포함된 저장 헬퍼
   * isSavingRef로 동시 저장 방지
   */
  const saveWithRetry = useCallback(
    async <T>(
      saveFn: () => Promise<T>,
      errorPrefix: string,
      maxRetries: number = MAX_SAVE_RETRIES
    ): Promise<SaveResult<T>> => {
      if (isSavingRef.current) {
        logger.warn(`[PreviewEditor] ${errorPrefix}: save already in progress, skipping`);
        return { success: false, error: 'Save already in progress' };
      }

      isSavingRef.current = true;
      let lastError: Error | null = null;

      try {
        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          try {
            setSaveRetryCount(attempt > 1 ? attempt : 0);
            const result = await saveFn();
            setSaveRetryCount(0);
            return { success: true, result };
          } catch (error) {
            lastError = error instanceof Error ? error : new Error(String(error));
            logger.warn(
              `[PreviewEditor] ${errorPrefix} attempt ${attempt}/${maxRetries} failed:`,
              lastError.message
            );

            if (attempt < maxRetries) {
              // 지수 백오프: 1초, 2초, 4초...
              const delay = Math.pow(2, attempt - 1) * 1000;
              onNotification('info', `저장 재시도 중... (${attempt}/${maxRetries})`);
              await new Promise((resolve) => setTimeout(resolve, delay));
            }
          }
        }

        setSaveRetryCount(0);
        return { success: false, error: lastError?.message || '알 수 없는 오류' };
      } finally {
        isSavingRef.current = false;
      }
    },
    [onNotification, setSaveRetryCount]
  );

  /**
   * 자동 저장 시작
   */
  const startAutoSave = useCallback(
    (saveFn: () => Promise<void>, intervalMs: number = 30000) => {
      // 기존 타이머 정리
      if (autoSaveTimerRef.current) {
        clearInterval(autoSaveTimerRef.current);
      }

      autoSaveTimerRef.current = setInterval(async () => {
        // 수동 저장 진행 중이면 이번 사이클 스킵
        if (isSavingRef.current) {
          logger.info('[PreviewEditor] Auto-save skipped: manual save in progress');
          return;
        }
        try {
          await saveFn();
          autoSaveFailCountRef.current = 0;
          logger.info('[PreviewEditor] Auto-save completed');
        } catch (error) {
          autoSaveFailCountRef.current++;
          logger.warn(`[PreviewEditor] Auto-save failed (${autoSaveFailCountRef.current}/3):`, error);
          if (autoSaveFailCountRef.current >= 3) {
            onNotification('error', '자동 저장이 3회 연속 실패하여 중지되었습니다. 수동으로 저장해주세요.');
            if (autoSaveTimerRef.current) {
              clearInterval(autoSaveTimerRef.current);
              autoSaveTimerRef.current = null;
            }
          }
        }
      }, intervalMs);
    },
    [onNotification]
  );

  /**
   * 자동 저장 중지
   */
  const stopAutoSave = useCallback(() => {
    if (autoSaveTimerRef.current) {
      clearInterval(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
  }, []);

  /**
   * 지연된 저장 (디바운스)
   */
  const debouncedSave = useCallback(
    (saveFn: () => Promise<void>, delayMs: number = 1000) => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }

      autoSaveTimerRef.current = setTimeout(async () => {
        try {
          await saveFn();
        } catch (error) {
          logger.warn('[PreviewEditor] Debounced save failed:', error);
        }
      }, delayMs);
    },
    []
  );

  /**
   * API를 통한 HTML 저장
   */
  const saveHtmlToServer = useCallback(
    async (
      taskId: string,
      fileName: string,
      content: string
    ): Promise<SaveResult<{ success: boolean }>> => {
      return saveWithRetry(
        async () => {
          const response = await fetch(`/api/downloader/${taskId}/save-html`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName,
              content,
            }),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `HTTP ${response.status}`);
          }

          return response.json();
        },
        'HTML 저장'
      );
    },
    [saveWithRetry]
  );

  /**
   * API를 통한 CSS 저장
   */
  const saveCssToServer = useCallback(
    async (
      taskId: string,
      fileName: string,
      content: string
    ): Promise<SaveResult<{ success: boolean }>> => {
      return saveWithRetry(
        async () => {
          const response = await fetch(`/api/downloader/${taskId}/save-css`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileName,
              content,
            }),
          });

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `HTTP ${response.status}`);
          }

          return response.json();
        },
        'CSS 저장'
      );
    },
    [saveWithRetry]
  );

  return {
    saveWithRetry,
    startAutoSave,
    stopAutoSave,
    debouncedSave,
    saveHtmlToServer,
    saveCssToServer,
    autoSaveTimerRef,
    isSavingRef,
    MAX_SAVE_RETRIES,
  };
}

export type SaveOperations = ReturnType<typeof useSaveOperations>;
