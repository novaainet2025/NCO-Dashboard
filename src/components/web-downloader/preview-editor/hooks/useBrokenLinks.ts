/**
 * useBrokenLinks Hook
 * Manages broken link scanning, repair, and redownload functionality for PreviewEditor
 * Extracted from PreviewEditor.tsx for better testability and reusability
 */

import { useState, useCallback } from 'react';
import type { BrokenLink } from '../types';

import { logger } from '@/lib/logger';
export interface UseBrokenLinksProps {
  taskId: string;
  selectedFile: string;
  sendCommand: (command: { type: string; [key: string]: unknown }) => void;
  showNotification: (type: 'success' | 'error' | 'info' | 'warning', message: string) => void;
}

export interface UseBrokenLinksReturn {
  brokenLinks: BrokenLink[];
  setBrokenLinks: React.Dispatch<React.SetStateAction<BrokenLink[]>>;
  isScanning: boolean;
  isRepairing: boolean;
  showBrokenLinksPanel: boolean;
  setShowBrokenLinksPanel: React.Dispatch<React.SetStateAction<boolean>>;
  scanBrokenLinks: () => Promise<void>;
  repairSelectedLinks: () => Promise<void>;
  fetchMissingResources: () => Promise<void>;
  autoRepairWithAI: () => Promise<void>;
  toggleLinkSelection: (index: number) => void;
  selectAllLinks: (selected: boolean) => void;
}

export function useBrokenLinks({
  taskId,
  selectedFile,
  sendCommand,
  showNotification,
}: UseBrokenLinksProps): UseBrokenLinksReturn {
  const [brokenLinks, setBrokenLinks] = useState<BrokenLink[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);
  const [showBrokenLinksPanel, setShowBrokenLinksPanel] = useState(false);

  // Scan for broken links
  const scanBrokenLinks = useCallback(async () => {
    setIsScanning(true);
    showNotification('info', '깨진 링크 스캔 중...');

    try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/scan-broken-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ file: selectedFile }),
      });

      const result = await response.json();

      if (response.ok) {
        setBrokenLinks(
          result.brokenLinks.map((link: BrokenLink) => ({
            ...link,
            selected: !!link.suggestedFix, // Auto-select repairable links
          }))
        );
        setShowBrokenLinksPanel(true);

        if (result.total === 0) {
          showNotification('success', '깨진 링크가 없습니다!');
        } else {
          showNotification(
            'info',
            `${result.total}개의 깨진 링크 발견 (${result.filesScanned}개 파일 스캔)`
          );
        }
      } else {
        throw new Error(result.error || 'Scan failed');
      }
    } catch (error) {
      logger.error('[useBrokenLinks] Scan broken links error:', error);
      showNotification('error', '깨진 링크 스캔 실패');
    } finally {
      setIsScanning(false);
    }
  }, [taskId, selectedFile, showNotification]);

  // Repair selected links with suggested fixes
  const repairSelectedLinks = useCallback(async () => {
    const selectedLinks = brokenLinks.filter((l) => l.selected && l.suggestedFix);

    if (selectedLinks.length === 0) {
      showNotification('error', '복구할 링크를 선택하세요');
      return;
    }

    setIsRepairing(true);
    showNotification('info', `${selectedLinks.length}개 링크 복구 중...`);

    try {
      const repairs = selectedLinks.map((link) => ({
        file: link.file,
        originalUrl: link.originalUrl,
        newUrl: link.suggestedFix!,
        type: link.type,
      }));

      const response = await fetch(`/api/downloader/tasks/${taskId}/repair-broken-links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repairs }),
      });

      const result = await response.json();

      if (response.ok) {
        showNotification('success', `${result.repairedCount}개 링크 복구 완료`);

        // Remove repaired links from the list
        setBrokenLinks((prev) => prev.filter((l) => !l.selected || !l.suggestedFix));

        // Refresh iframe
        sendCommand({ type: 'refresh' });
      } else {
        throw new Error(result.error || 'Repair failed');
      }
    } catch (error) {
      logger.error('[useBrokenLinks] Repair broken links error:', error);
      showNotification('error', '링크 복구 실패');
    } finally {
      setIsRepairing(false);
    }
  }, [brokenLinks, taskId, sendCommand, showNotification]);

  // Fetch missing resources (re-download)
  const fetchMissingResources = useCallback(async () => {
    const missingLinks = brokenLinks.filter((l) => l.selected && !l.suggestedFix);

    if (missingLinks.length === 0) {
      showNotification('error', '다운로드할 링크를 선택하세요');
      return;
    }

    setIsRepairing(true);
    showNotification('info', `${missingLinks.length}개 리소스 다운로드 시도 중...`);

    try {
      const urls = missingLinks.map((l) => l.originalUrl);

      const response = await fetch(`/api/downloader/tasks/${taskId}/fetch-missing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls }),
      });

      const result = await response.json();

      if (response.ok) {
        const { summary } = result;
        showNotification(
          summary.success > 0 ? 'success' : 'error',
          `다운로드: ${summary.success}개 성공, ${summary.failed}개 실패`
        );

        // Re-scan after successful downloads
        if (summary.success > 0) {
          await scanBrokenLinks();
        }
      } else {
        throw new Error(result.error || 'Fetch failed');
      }
    } catch (error) {
      logger.error('[useBrokenLinks] Fetch missing error:', error);
      showNotification('error', '리소스 다운로드 실패');
    } finally {
      setIsRepairing(false);
    }
  }, [brokenLinks, taskId, scanBrokenLinks, showNotification]);

  // Auto-repair with AI assistance
  const autoRepairWithAI = useCallback(async () => {
    const unrepairable = brokenLinks.filter((l) => !l.suggestedFix);

    if (unrepairable.length === 0) {
      // All links can be auto-repaired
      await repairSelectedLinks();
      return;
    }

    setIsRepairing(true);
    showNotification('info', 'NCO AI로 깨진 링크 분석 중...');

    try {
      // Request AI analysis for broken links
      const prompt = `다음은 웹사이트 다운로드 후 발견된 깨진 링크들입니다. 각 링크에 대해 가능한 해결책을 JSON 형식으로 제안해주세요:

${unrepairable.map((l) => `- 원본: ${l.originalUrl}, 요소: ${l.element}, 타입: ${l.type}`).join('\n')}

원본 웹사이트 URL: ${window.location.origin}

응답 형식:
{
  "suggestions": [
    { "originalUrl": "...", "suggestion": "해결책 또는 대체 URL", "reason": "이유" }
  ]
}`;

      const response = await fetch('/api/chat/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          ai: 'gemini',
          mode: 'individual',
        }),
      });

      if (response.ok) {
        showNotification('success', 'AI 분석 완료 - 결과를 확인하세요');
      } else {
        showNotification('info', 'AI 분석 요청됨 - 잠시 후 채팅에서 결과 확인');
      }
    } catch (error) {
      logger.error('[useBrokenLinks] AI repair error:', error);
      showNotification('error', 'AI 분석 요청 실패');
    } finally {
      setIsRepairing(false);
    }
  }, [brokenLinks, repairSelectedLinks, showNotification]);

  // Toggle single link selection
  const toggleLinkSelection = useCallback((index: number) => {
    setBrokenLinks((prev) =>
      prev.map((link, i) => (i === index ? { ...link, selected: !link.selected } : link))
    );
  }, []);

  // Select/deselect all links
  const selectAllLinks = useCallback((selected: boolean) => {
    setBrokenLinks((prev) => prev.map((link) => ({ ...link, selected })));
  }, []);

  return {
    brokenLinks,
    setBrokenLinks,
    isScanning,
    isRepairing,
    showBrokenLinksPanel,
    setShowBrokenLinksPanel,
    scanBrokenLinks,
    repairSelectedLinks,
    fetchMissingResources,
    autoRepairWithAI,
    toggleLinkSelection,
    selectAllLinks,
  };
}

export default useBrokenLinks;
