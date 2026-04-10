/**
import { Diff } from 'lucide-react';

 * usePreviewSync - 실시간 프리뷰 동기화 훅
 *
 * P2-4: Skill Library 실시간 프리뷰 동기화 최적화
 *
 * 기능:
 * - Debounced update로 불필요한 렌더링 방지
 * - 변경된 부분만 업데이트 (diff 최소화)
 * - useMemo/useCallback으로 계산 및 함수 메모이제이션
 * - requestAnimationFrame 활용으로 부드러운 업데이트
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import type { ExtractedSkill } from '@/lib/web-downloader/skill-extractor/types';

// ============================================
// Types
// ============================================

export interface PreviewContent {
  html: string;
  css: string;
  js: string;
}

export interface PreviewSyncState {
  /** 현재 프리뷰 HTML */
  previewHtml: string;
  /** 현재 프리뷰 CSS */
  previewCss: string;
  /** 현재 프리뷰 JS */
  previewJs: string;
  /** 변경 여부 */
  hasChanged: boolean;
  /** 마지막 업데이트 시간 */
  lastUpdated: number;
  /** 로딩 상태 */
  isPending: boolean;
}

export interface PreviewSyncActions {
  /** 강제 업데이트 */
  forceUpdate: () => void;
  /** 리셋 */
  reset: () => void;
}

export interface UsePreviewSyncOptions {
  /** 디바운스 딜레이 (ms) */
  debounceMs?: number;
  /** requestAnimationFrame 사용 여부 */
  useRAF?: boolean;
  /** 초기 값 */
  initialContent?: Partial<PreviewContent>;
}

export interface UsePreviewSyncReturn extends PreviewSyncState, PreviewSyncActions {}

// ============================================
// Utility Functions
// ============================================

/**
 * 두 문자열이 다른지 비교 (shallow diff)
 */
function hasContentChanged(prev: string, next: string): boolean {
  // 빈 문자열과 undefined/null 처리
  const normalizedPrev = prev || '';
  const normalizedNext = next || '';

  // 길이 먼저 비교 (빠른 실패)
  if (normalizedPrev.length !== normalizedNext.length) {
    return true;
  }

  return normalizedPrev !== normalizedNext;
}

/**
 * 디바운스 함수 생성
 */
function createDebounce<T extends (...args: any[]) => void>(
  fn: T,
  delayMs: number
): { debouncedFn: T; cancel: () => void } {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const debouncedFn = ((...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => {
      fn(...args);
      timeoutId = null;
    }, delayMs);
  }) as T;

  const cancel = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  return { debouncedFn, cancel };
}

// ============================================
// Hook Implementation
// ============================================

/**
 * usePreviewSync - 실시간 프리뷰 동기화 훅
 *
 * @param skill - 추출된 스킬 데이터
 * @param options - 옵션
 * @returns 프리뷰 상태 및 액션
 *
 * @example
 * ```tsx
 * const { previewHtml, previewCss, hasChanged, forceUpdate } = usePreviewSync(selectedSkill, {
 *   debounceMs: 300,
 *   useRAF: true,
 * });
 * ```
 */
export function usePreviewSync(
  skill: ExtractedSkill | null | undefined,
  options: UsePreviewSyncOptions = {}
): UsePreviewSyncReturn {
  const {
    debounceMs = 300,
    useRAF = true,
    initialContent = {},
  } = options;

  // 상태
  const [previewHtml, setPreviewHtml] = useState(initialContent.html || '');
  const [previewCss, setPreviewCss] = useState(initialContent.css || '');
  const [previewJs, setPreviewJs] = useState(initialContent.js || '');
  const [hasChanged, setHasChanged] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(Date.now());
  const [isPending, setIsPending] = useState(false);

  // Refs
  const prevSkillRef = useRef<ExtractedSkill | null | undefined>(null);
  const rafIdRef = useRef<number | null>(null);
  const debounceRef = useRef<{ cancel: () => void } | null>(null);

  // 업데이트 함수 (메모이제이션)
  const performUpdate = useCallback((newSkill: ExtractedSkill | null | undefined) => {
    const updateFn = () => {
      const newHtml = newSkill?.html || '';
      const newCss = newSkill?.css || '';
      const newJs = newSkill?.js || '';

      // 변경 감지 (diff 최소화)
      const htmlChanged = hasContentChanged(previewHtml, newHtml);
      const cssChanged = hasContentChanged(previewCss, newCss);
      const jsChanged = hasContentChanged(previewJs, newJs);

      // 하나라도 변경되었으면 업데이트
      if (htmlChanged || cssChanged || jsChanged) {
        if (htmlChanged) setPreviewHtml(newHtml);
        if (cssChanged) setPreviewCss(newCss);
        if (jsChanged) setPreviewJs(newJs);
        setHasChanged(true);
        setLastUpdated(Date.now());
      }

      setIsPending(false);
    };

    // requestAnimationFrame 사용 시 부드러운 업데이트
    if (useRAF) {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
      rafIdRef.current = requestAnimationFrame(() => {
        updateFn();
        rafIdRef.current = null;
      });
    } else {
      updateFn();
    }
  }, [previewHtml, previewCss, previewJs, useRAF]);

  // 디바운스된 업데이트 함수 (메모이제이션)
  const debouncedUpdate = useMemo(() => {
    // 이전 디바운스 취소
    if (debounceRef.current) {
      debounceRef.current.cancel();
    }

    const { debouncedFn, cancel } = createDebounce(
      (newSkill: ExtractedSkill | null | undefined) => {
        performUpdate(newSkill);
      },
      debounceMs
    );

    debounceRef.current = { cancel };
    return debouncedFn;
  }, [debounceMs, performUpdate]);

  // Skill 변경 감지 및 업데이트
  useEffect(() => {
    // 같은 스킬이면 무시 (참조 비교)
    if (skill === prevSkillRef.current) {
      return;
    }

    // ID 비교로 실제 변경 확인
    if (skill?.id === prevSkillRef.current?.id) {
      // 같은 ID지만 내용이 다를 수 있음 (편집 시)
      const sameContent =
        skill?.html === prevSkillRef.current?.html &&
        skill?.css === prevSkillRef.current?.css &&
        skill?.js === prevSkillRef.current?.js;

      if (sameContent) {
        return;
      }
    }

    prevSkillRef.current = skill;
    setIsPending(true);
    setHasChanged(false);

    debouncedUpdate(skill);
  }, [skill, debouncedUpdate]);

  // 클린업
  useEffect(() => {
    return () => {
      // 디바운스 취소
      if (debounceRef.current) {
        debounceRef.current.cancel();
      }
      // RAF 취소
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  // 강제 업데이트 (메모이제이션)
  const forceUpdate = useCallback(() => {
    // 디바운스 취소하고 즉시 업데이트
    if (debounceRef.current) {
      debounceRef.current.cancel();
    }
    performUpdate(skill);
  }, [skill, performUpdate]);

  // 리셋 (메모이제이션)
  const reset = useCallback(() => {
    if (debounceRef.current) {
      debounceRef.current.cancel();
    }
    if (rafIdRef.current) {
      cancelAnimationFrame(rafIdRef.current);
    }
    setPreviewHtml(initialContent.html || '');
    setPreviewCss(initialContent.css || '');
    setPreviewJs(initialContent.js || '');
    setHasChanged(false);
    setIsPending(false);
    setLastUpdated(Date.now());
    prevSkillRef.current = null;
  }, [initialContent]);

  return {
    previewHtml,
    previewCss,
    previewJs,
    hasChanged,
    lastUpdated,
    isPending,
    forceUpdate,
    reset,
  };
}

// ============================================
// Extended Hook: usePreviewSyncWithDiff
// ============================================

export interface DiffInfo {
  /** HTML 변경 바이트 수 */
  htmlDiffBytes: number;
  /** CSS 변경 바이트 수 */
  cssDiffBytes: number;
  /** JS 변경 바이트 수 */
  jsDiffBytes: number;
  /** 총 변경 바이트 수 */
  totalDiffBytes: number;
  /** 변경 비율 (0-1) */
  changeRatio: number;
}

export interface UsePreviewSyncWithDiffReturn extends UsePreviewSyncReturn {
  /** Diff 정보 */
  diffInfo: DiffInfo;
}

/**
 * usePreviewSyncWithDiff - diff 정보 포함 프리뷰 동기화 훅
 *
 * @param skill - 추출된 스킬 데이터
 * @param options - 옵션
 * @returns 프리뷰 상태, diff 정보 및 액션
 */
export function usePreviewSyncWithDiff(
  skill: ExtractedSkill | null | undefined,
  options: UsePreviewSyncOptions = {}
): UsePreviewSyncWithDiffReturn {
  const baseSync = usePreviewSync(skill, options);

  // 이전 콘텐츠 추적
  const prevContentRef = useRef<PreviewContent>({
    html: '',
    css: '',
    js: '',
  });

  // Diff 계산 (메모이제이션)
  const diffInfo = useMemo<DiffInfo>(() => {
    const prev = prevContentRef.current;
    const curr = {
      html: baseSync.previewHtml,
      css: baseSync.previewCss,
      js: baseSync.previewJs,
    };

    const htmlDiffBytes = Math.abs(curr.html.length - prev.html.length);
    const cssDiffBytes = Math.abs(curr.css.length - prev.css.length);
    const jsDiffBytes = Math.abs(curr.js.length - prev.js.length);
    const totalDiffBytes = htmlDiffBytes + cssDiffBytes + jsDiffBytes;

    const prevTotal = prev.html.length + prev.css.length + prev.js.length;
    const changeRatio = prevTotal > 0 ? totalDiffBytes / prevTotal : 0;

    // 현재 값을 이전 값으로 저장
    prevContentRef.current = curr;

    return {
      htmlDiffBytes,
      cssDiffBytes,
      jsDiffBytes,
      totalDiffBytes,
      changeRatio: Math.min(changeRatio, 1), // 최대 1
    };
  }, [baseSync.previewHtml, baseSync.previewCss, baseSync.previewJs]);

  return {
    ...baseSync,
    diffInfo,
  };
}

// ============================================
// Default Export
// ============================================

export default usePreviewSync;
