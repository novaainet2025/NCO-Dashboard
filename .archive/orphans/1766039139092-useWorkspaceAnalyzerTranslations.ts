/**
 * Hook for accessing workspace analyzer translations
 * 워크스페이스 분석기 번역에 접근하기 위한 훅
 */

import { WORKSPACE_ANALYZER_KO, type WorkspaceAnalyzerTranslations } from '@/i18n/workspace-analyzer-ko';

/**
 * Returns Korean translations for workspace analyzer
 * 워크스페이스 분석기 한글 번역을 반환합니다
 */
export const useWorkspaceAnalyzerTranslations = (): WorkspaceAnalyzerTranslations => {
  return WORKSPACE_ANALYZER_KO;
};

// Shorter alias for convenience
// 편의를 위한 짧은 이름
export const useTr = useWorkspaceAnalyzerTranslations;
