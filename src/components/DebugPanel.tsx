/**
 * Debug Panel Component - Enhanced Version
 *
 * Features:
 * - Draggable Debug button
 * - Network request logs
 * - Error logs with auto-fix via NCO AI
 * - System information
 * - Element picker with drag selection capture
 * - Instant screenshot save to temp-ing
 * - Daemon monitoring
 * - Redis inspection
 * - Performance dashboard
 */

import { useState, useEffect, useRef, useCallback, memo } from 'react';
// html2canvas is dynamically imported when needed to reduce bundle size
import { debugManager, getDebugInfo, copyToClipboard } from '../lib/debug-utils';
import { elementPicker, ElementPicker } from '../lib/element-picker';
import type { ElementInfo } from '../lib/element-picker';
import { DaemonMonitor } from './debug/DaemonMonitor';
import { RedisInspector } from './debug/RedisInspector';
import { PerformanceDashboard } from './debug/PerformanceDashboard';

import { componentLogger } from '@/lib/logger';
interface DebugPanelProps {
  chatWidth?: number;
  isChatOpen?: boolean;
}

interface DragState {
  isDragging: boolean;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
}

interface ScreenshotPaths {
  filename: string;
  windows: string;
  wsl: string;
  relative: string;
}

interface AutoFixResult {
  loading: boolean;
  analysis: string | null;
  error: string | null;
}

/**
 * Screen Capture API를 사용하여 화면을 캡처합니다.
 * iframe 내용을 포함한 실제 화면을 캡처할 수 있습니다.
 *
 * @param captureRect - 캡처할 영역의 좌표와 크기
 * @returns 캡처된 이미지의 data URL 또는 null (실패 시)
 */
async function tryScreenCapture(
  captureRect: { x: number; y: number; width: number; height: number }
): Promise<string | null> {
  try {
    // Screen Capture API 지원 확인
    if (!navigator.mediaDevices?.getDisplayMedia) {
      componentLogger.info('[DebugPanel] Screen Capture API not supported');
      return null;
    }

    // 화면 캡처 스트림 요청 (사용자 권한 필요)
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        displaySurface: 'browser',
      },
      audio: false,
      // @ts-expect-error preferCurrentTab is a newer API
      preferCurrentTab: true,
    });

    // 비디오 트랙 가져오기
    const videoTrack = stream.getVideoTracks()[0];
    if (!videoTrack) {
      stream.getTracks().forEach(track => track.stop());
      return null;
    }

    // 비디오 요소 생성하여 프레임 캡처
    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;

    // 비디오 로드 대기
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => {
        video.play().then(() => resolve()).catch(reject);
      };
      video.onerror = reject;
      setTimeout(() => reject(new Error('Video load timeout')), 5000);
    });

    // 약간의 딜레이 후 프레임 캡처 (렌더링 안정화)
    await new Promise(r => setTimeout(r, 100));

    // 전체 화면 캡처
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = video.videoWidth;
    fullCanvas.height = video.videoHeight;
    const fullCtx = fullCanvas.getContext('2d');

    if (!fullCtx) {
      stream.getTracks().forEach(track => track.stop());
      return null;
    }

    fullCtx.drawImage(video, 0, 0);

    // 스트림 정리
    stream.getTracks().forEach(track => track.stop());
    video.srcObject = null;

    // 선택한 영역만 크롭
    // devicePixelRatio를 고려해 정확한 좌표 계산
    const dpr = window.devicePixelRatio || 1;

    // 비디오 해상도와 실제 화면 해상도 비율 계산
    const scaleX = video.videoWidth / window.innerWidth;
    const scaleY = video.videoHeight / window.innerHeight;

    const sourceX = captureRect.x * scaleX;
    const sourceY = captureRect.y * scaleY;
    const sourceWidth = captureRect.width * scaleX;
    const sourceHeight = captureRect.height * scaleY;

    // 크롭된 캔버스 생성
    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = captureRect.width * dpr;
    croppedCanvas.height = captureRect.height * dpr;
    const croppedCtx = croppedCanvas.getContext('2d');

    if (!croppedCtx) {
      return null;
    }

    // 고품질 스케일링
    croppedCtx.imageSmoothingEnabled = true;
    croppedCtx.imageSmoothingQuality = 'high';

    croppedCtx.drawImage(
      fullCanvas,
      sourceX, sourceY, sourceWidth, sourceHeight,
      0, 0, croppedCanvas.width, croppedCanvas.height
    );

    // 최종 출력용 캔버스 (원본 크기로 스케일 다운)
    const outputCanvas = document.createElement('canvas');
    outputCanvas.width = captureRect.width;
    outputCanvas.height = captureRect.height;
    const outputCtx = outputCanvas.getContext('2d');

    if (!outputCtx) {
      return croppedCanvas.toDataURL('image/png');
    }

    outputCtx.drawImage(croppedCanvas, 0, 0, captureRect.width, captureRect.height);

    return outputCanvas.toDataURL('image/png');
  } catch (error) {
    // 사용자가 권한을 거부하거나 API 오류 시
    componentLogger.info('[DebugPanel] Screen Capture failed:', error);
    return null;
  }
}

export const DebugPanel = memo(function DebugPanel({ chatWidth = 0, isChatOpen = false }: DebugPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tab, setTab] = useState<'network' | 'errors' | 'system' | 'picker' | 'daemons' | 'redis' | 'performance'>('network');
  const [networkLogs, setNetworkLogs] = useState(debugManager.getNetworkLogs());
  const [errorLogs, setErrorLogs] = useState(debugManager.getErrorLogs());
  const [copied, setCopied] = useState(false);
  const [pickerActive, setPickerActive] = useState(false);
  const [selectedElementInfo, setSelectedElementInfo] = useState<ElementInfo | null>(null);

  // Draggable button state
  const [buttonPosition, setButtonPosition] = useState({ x: -1, y: -1 }); // -1 means use default
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
  });
  const buttonRef = useRef<HTMLDivElement>(null);

  // Drag selection capture state
  const [isDragCapture, setIsDragCapture] = useState(false);
  const [dragCaptureRect, setDragCaptureRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [dragCaptureStart, setDragCaptureStart] = useState<{ x: number; y: number } | null>(null);

  // Screenshot save state
  const [savedScreenshotPath, setSavedScreenshotPath] = useState<ScreenshotPaths | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  // Drag capture result state
  const [dragCaptureResult, setDragCaptureResult] = useState<{
    screenshot: string;
    width: number;
    height: number;
    timestamp: string;
  } | null>(null);

  // Auto-fix state
  const [autoFixResults, setAutoFixResults] = useState<Record<number, AutoFixResult>>({});

  // Refresh logs every 2 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setNetworkLogs(debugManager.getNetworkLogs());
      setErrorLogs(debugManager.getErrorLogs());
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  // Button drag handlers
  const handleButtonMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;

    setDragState({
      isDragging: true,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
    });
  }, []);

  const handleButtonMouseMove = useCallback((e: MouseEvent) => {
    if (!dragState.isDragging) return;

    const newX = e.clientX - dragState.offsetX;
    const newY = e.clientY - dragState.offsetY;

    // Constrain to viewport
    const maxX = window.innerWidth - 100;
    const maxY = window.innerHeight - 50;

    setButtonPosition({
      x: Math.max(0, Math.min(newX, maxX)),
      y: Math.max(0, Math.min(newY, maxY)),
    });
  }, [dragState]);

  // Threshold for distinguishing click from drag (in pixels)
  const DRAG_THRESHOLD = 5;

  const handleButtonMouseUp = useCallback((e: MouseEvent) => {
    if (!dragState.isDragging) return;

    // Calculate mouse movement distance
    const deltaX = Math.abs(e.clientX - dragState.startX);
    const deltaY = Math.abs(e.clientY - dragState.startY);

    // If moved less than threshold, treat as click
    const wasClick = deltaX < DRAG_THRESHOLD && deltaY < DRAG_THRESHOLD;

    setDragState(prev => ({ ...prev, isDragging: false }));

    if (wasClick) {
      setIsOpen(true);
    }
  }, [dragState.isDragging, dragState.startX, dragState.startY]);

  useEffect(() => {
    if (dragState.isDragging) {
      window.addEventListener('mousemove', handleButtonMouseMove);
      window.addEventListener('mouseup', handleButtonMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleButtonMouseMove);
        window.removeEventListener('mouseup', handleButtonMouseUp);
      };
    }
  }, [dragState.isDragging, handleButtonMouseMove, handleButtonMouseUp]);

  // Drag capture handlers
  const handleDragCaptureStart = useCallback((e: MouseEvent) => {
    if (!isDragCapture) return;
    setDragCaptureStart({ x: e.clientX, y: e.clientY });
    setDragCaptureRect({ x: e.clientX, y: e.clientY, width: 0, height: 0 });
  }, [isDragCapture]);

  const handleDragCaptureMove = useCallback((e: MouseEvent) => {
    if (!isDragCapture || !dragCaptureStart) return;

    const x = Math.min(e.clientX, dragCaptureStart.x);
    const y = Math.min(e.clientY, dragCaptureStart.y);
    const width = Math.abs(e.clientX - dragCaptureStart.x);
    const height = Math.abs(e.clientY - dragCaptureStart.y);

    setDragCaptureRect({ x, y, width, height });
  }, [isDragCapture, dragCaptureStart]);

  // Capture feedback state
  const [captureFeedback, setCaptureFeedback] = useState<string | null>(null);

  const handleDragCaptureEnd = useCallback(async () => {
    if (!isDragCapture) return;

    // Check for minimum drag size
    if (!dragCaptureRect || dragCaptureRect.width < 10 || dragCaptureRect.height < 10) {
      // Show feedback for small/no drag
      setCaptureFeedback('드래그 영역이 너무 작습니다. 더 큰 영역을 선택하세요.');
      setTimeout(() => setCaptureFeedback(null), 2000);

      // Don't close capture mode - let user try again
      setDragCaptureRect(null);
      setDragCaptureStart(null);
      return;
    }

    // Store rect before clearing state
    const captureRect = { ...dragCaptureRect };

    // Clear capture mode first (React state)
    setIsDragCapture(false);
    setDragCaptureRect(null);
    setDragCaptureStart(null);

    // Wait for React to update DOM
    await new Promise(resolve => setTimeout(resolve, 100));

    try {
      let imageData: string;

      // html2canvas 사용 (더 안정적인 방법)
      componentLogger.info('[DebugPanel] Capturing with html2canvas...');

      // Dynamic import for better code splitting
      const html2canvas = (await import('html2canvas')).default;

      const dpr = window.devicePixelRatio || 1;

      // 캡쳐 대상 요소 찾기 (main content area)
      const mainContent = document.getElementById('root') || document.body;

      // html2canvas로 캡쳐 (logging을 비활성화하고 클론 모드 사용)
      const fullCanvas = await html2canvas(mainContent, {
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#0a0a0a',
        scale: dpr,
        scrollX: -window.scrollX,
        scrollY: -window.scrollY,
        windowWidth: document.documentElement.scrollWidth,
        windowHeight: document.documentElement.scrollHeight,
        logging: false,
        foreignObjectRendering: false,
        removeContainer: true,
        ignoreElements: (element) => {
          // Debug 패널 관련 요소들 제외
          if (element.classList?.contains('debug-panel-overlay')) return true;
          if (element.hasAttribute?.('data-drag-capture-overlay')) return true;
          if (element.id === 'debug-panel-root') return true;
          return false;
        },
      });

      componentLogger.info('[DebugPanel] html2canvas completed, creating cropped canvas');

      // 최종 캔버스 생성
      const croppedCanvas = document.createElement('canvas');
      croppedCanvas.width = captureRect.width * dpr;
      croppedCanvas.height = captureRect.height * dpr;
      const ctx = croppedCanvas.getContext('2d');

      if (!ctx) throw new Error('Cannot create canvas context');
      ctx.scale(dpr, dpr);

      // 스크롤 위치 고려하여 정확한 좌표 계산
      const sourceX = (captureRect.x + window.scrollX) * dpr;
      const sourceY = (captureRect.y + window.scrollY) * dpr;

      ctx.drawImage(
        fullCanvas,
        sourceX, sourceY, captureRect.width * dpr, captureRect.height * dpr,
        0, 0, captureRect.width, captureRect.height
      );

      // 캡처 영역 내의 iframe 찾기
      const iframes = document.querySelectorAll('iframe');
      for (const iframe of Array.from(iframes)) {
        try {
          const iframeRect = iframe.getBoundingClientRect();
          const overlapLeft = Math.max(captureRect.x, iframeRect.left);
          const overlapTop = Math.max(captureRect.y, iframeRect.top);
          const overlapRight = Math.min(captureRect.x + captureRect.width, iframeRect.right);
          const overlapBottom = Math.min(captureRect.y + captureRect.height, iframeRect.bottom);

          // iframe과 캡처 영역이 겹치는지 확인
          if (overlapLeft < overlapRight && overlapTop < overlapBottom) {
            const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
            if (iframeDoc && iframeDoc.body) {
              componentLogger.info('[DebugPanel] Capturing iframe content...');

              // iframe 내용 캡처
              const iframeCanvas = await html2canvas(iframeDoc.body, {
                useCORS: true,
                allowTaint: true,
                backgroundColor: '#ffffff',
                scale: dpr,
                width: iframeRect.width,
                height: iframeRect.height,
                scrollX: 0,
                scrollY: 0,
              });

              // iframe이 캡처 영역 내에서 어디에 위치하는지 계산
              const iframeX = Math.max(0, iframeRect.left - captureRect.x);
              const iframeY = Math.max(0, iframeRect.top - captureRect.y);
              // iframe 내에서 크롭할 위치
              const cropX = Math.max(0, captureRect.x - iframeRect.left);
              const cropY = Math.max(0, captureRect.y - iframeRect.top);
              const cropWidth = overlapRight - overlapLeft;
              const cropHeight = overlapBottom - overlapTop;

              ctx.drawImage(
                iframeCanvas,
                cropX * dpr, cropY * dpr, cropWidth * dpr, cropHeight * dpr,
                iframeX, iframeY, cropWidth, cropHeight
              );

              componentLogger.info('[DebugPanel] Iframe content captured successfully');
            }
          }
        } catch (e) {
          componentLogger.info('[DebugPanel] Cannot capture iframe (cross-origin):', e);
          // cross-origin iframe은 무시
        }
      }

      // 출력 크기로 리사이즈
      const outputCanvas = document.createElement('canvas');
      outputCanvas.width = captureRect.width;
      outputCanvas.height = captureRect.height;
      const outputCtx = outputCanvas.getContext('2d');
      if (outputCtx) {
        outputCtx.drawImage(croppedCanvas, 0, 0, captureRect.width, captureRect.height);
        imageData = outputCanvas.toDataURL('image/png');
      } else {
        imageData = croppedCanvas.toDataURL('image/png');
      }

      // Create timestamp
      const now = new Date();
      const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')} ${String(now.getMinutes()).padStart(2, '0')} ${String(now.getSeconds()).padStart(2, '0')}`;

      // Set drag capture result for display
      setDragCaptureResult({
        screenshot: imageData,
        width: captureRect.width,
        height: captureRect.height,
        timestamp,
      });

      // Clear selected element info (show drag capture result instead)
      setSelectedElementInfo(null);

      // Save to temp-ing
      const savedPath = await saveScreenshotToTempIng(imageData, `drag-capture-${timestamp}.png`);

      // Auto-copy WSL path to clipboard
      if (savedPath?.wsl) {
        try {
          await navigator.clipboard.writeText(savedPath.wsl);
        } catch {
          // Fallback copy
          const textarea = document.createElement('textarea');
          textarea.value = savedPath.wsl;
          textarea.style.position = 'fixed';
          textarea.style.left = '-9999px';
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
        }
      }

      // Open panel and switch to picker tab to show result
      componentLogger.info('[DebugPanel] Capture success - opening panel');
      setIsOpen(true);
      setTab('picker');

    } catch (error) {
      componentLogger.error('Drag capture failed:', error);

      // CRITICAL: Always reset capture mode on error
      componentLogger.info('[DebugPanel] Capture error - resetting isDragCapture');
      setIsDragCapture(false);

      // Fallback: create a placeholder image with capture info
      const canvas = document.createElement('canvas');
      canvas.width = captureRect.width;
      canvas.height = captureRect.height;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        // Draw a placeholder with capture area info
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#9ca3af';
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Captured area: ${captureRect.width} x ${captureRect.height}`, canvas.width / 2, canvas.height / 2 - 10);
        ctx.fillText('(html2canvas not available)', canvas.width / 2, canvas.height / 2 + 15);

        const fallbackImage = canvas.toDataURL('image/png');
        const now = new Date();
        const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')} ${String(now.getMinutes()).padStart(2, '0')} ${String(now.getSeconds()).padStart(2, '0')}`;

        setDragCaptureResult({
          screenshot: fallbackImage,
          width: captureRect.width,
          height: captureRect.height,
          timestamp,
        });

        setSelectedElementInfo(null);
        const savedPath = await saveScreenshotToTempIng(fallbackImage, `drag-capture-${timestamp}.png`);

        // Auto-copy WSL path to clipboard
        if (savedPath?.wsl) {
          try {
            await navigator.clipboard.writeText(savedPath.wsl);
          } catch {
            const textarea = document.createElement('textarea');
            textarea.value = savedPath.wsl;
            textarea.style.position = 'fixed';
            textarea.style.left = '-9999px';
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
          }
        }

        setIsOpen(true);
        setTab('picker');
      } else {
        // ctx가 없으면 패널을 다시 열어줌
        setIsOpen(true);
      }
    } finally {
      // SAFETY: Always ensure capture mode is off and panel is open after completion
      componentLogger.info('[DebugPanel] Capture complete - final cleanup, forcing panel open');
      setIsDragCapture(false);
      setIsOpen(true);  // 항상 패널 열기
    }
  }, [isDragCapture, dragCaptureRect]);

  // ESC key handler for canceling drag capture
  const handleEscKey = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsDragCapture(false);
      setDragCaptureRect(null);
      setDragCaptureStart(null);
      setIsOpen(true); // Re-open panel
      componentLogger.info('[DebugPanel] Drag capture cancelled by ESC key');
    }
  }, []);

  useEffect(() => {
    if (isDragCapture) {
      document.addEventListener('mousedown', handleDragCaptureStart);
      document.addEventListener('mousemove', handleDragCaptureMove);
      document.addEventListener('mouseup', handleDragCaptureEnd);
      document.addEventListener('keydown', handleEscKey);

      return () => {
        document.removeEventListener('mousedown', handleDragCaptureStart);
        document.removeEventListener('mousemove', handleDragCaptureMove);
        document.removeEventListener('mouseup', handleDragCaptureEnd);
        document.removeEventListener('keydown', handleEscKey);
      };
    }
  }, [isDragCapture, handleDragCaptureStart, handleDragCaptureMove, handleDragCaptureEnd, handleEscKey]);

  // Save screenshot to temp-ing
  const saveScreenshotToTempIng = async (imageData: string, filename?: string) => {
    setSaveLoading(true);
    try {
      const response = await fetch('/api/debug/screenshot/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData, filename }),
      });

      const data = await response.json();
      if (data.success) {
        setSavedScreenshotPath(data.paths);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return data.paths;
      } else {
        throw new Error(data.error);
      }
    } catch (error: any) {
      componentLogger.error('Failed to save screenshot:', error);
      return null;
    } finally {
      setSaveLoading(false);
    }
  };

  // Auto-fix error via NCO AI
  const handleAutoFix = async (errorIndex: number, errorLog: any) => {
    setAutoFixResults(prev => ({
      ...prev,
      [errorIndex]: { loading: true, analysis: null, error: null }
    }));

    try {
      const response = await fetch('/api/debug/autofix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: {
            message: errorLog.message,
            stack: errorLog.stack,
            name: errorLog.error?.name,
          },
          context: errorLog.context,
        }),
      });

      const data = await response.json();
      setAutoFixResults(prev => ({
        ...prev,
        [errorIndex]: {
          loading: false,
          analysis: data.analysis || 'No analysis available',
          error: data.success ? null : data.error,
        }
      }));
    } catch (error: any) {
      setAutoFixResults(prev => ({
        ...prev,
        [errorIndex]: {
          loading: false,
          analysis: null,
          error: error.message,
        }
      }));
    }
  };

  const handleCopyAll = async () => {
    const success = await debugManager.copyLogsToClipboard();
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleCopyDebugInfo = async () => {
    const info = JSON.stringify(getDebugInfo(), null, 2);
    const success = await copyToClipboard(info);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClear = () => {
    debugManager.clearLogs();
    setNetworkLogs([]);
    setErrorLogs([]);
  };

  const handleStartPicker = () => {
    setPickerActive(true);
    elementPicker.start(async (info) => {
      setSelectedElementInfo(info);
      setPickerActive(false);
      setTab('picker');

      // Automatically save screenshot to temp-ing
      if (info.screenshot) {
        const now = new Date();
        const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')} ${String(now.getMinutes()).padStart(2, '0')} ${String(now.getSeconds()).padStart(2, '0')}`;
        const filename = `element-${info.tagName.toLowerCase()}-${timestamp}.png`;
        const savedPath = await saveScreenshotToTempIng(info.screenshot, filename);

        // Auto-copy WSL path to clipboard
        if (savedPath?.wsl) {
          try {
            await navigator.clipboard.writeText(savedPath.wsl);
          } catch {
            // Fallback copy
            const textarea = document.createElement('textarea');
            textarea.value = savedPath.wsl;
            textarea.style.position = 'fixed';
            textarea.style.left = '-9999px';
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
          }
        }
      }
    });
  };

  const handleStartDragCapture = () => {
    setIsDragCapture(true);
    setIsOpen(false); // Hide panel during capture
  };

  const handleStopPicker = () => {
    elementPicker.stop();
    setPickerActive(false);
    setIsDragCapture(false);
  };

  const handleCopyElementInfo = async () => {
    if (!selectedElementInfo) return;
    try {
      await ElementPicker.copyElementInfo(selectedElementInfo);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      componentLogger.error('Failed to copy element info:', error);
    }
  };

  const handleCopyWSLPath = async () => {
    if (!selectedElementInfo?.wslPath) return;
    try {
      await ElementPicker.copyWSLPath(selectedElementInfo.wslPath);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      componentLogger.error('Failed to copy WSL path:', error);
    }
  };

  // Copy saved path
  const handleCopySavedPath = async (pathType: 'windows' | 'wsl' | 'relative') => {
    if (!savedScreenshotPath) return;
    const pathToCopy = savedScreenshotPath[pathType];
    try {
      await navigator.clipboard.writeText(pathToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      // Fallback
      const textarea = document.createElement('textarea');
      textarea.value = pathToCopy;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  // Fallback copy function
  const copyTextToClipboard = (text: string): boolean => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);

    try {
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      const successful = document.execCommand('copy');
      document.body.removeChild(textarea);
      return successful;
    } catch (error) {
      componentLogger.error('Fallback copy failed:', error);
      document.body.removeChild(textarea);
      return false;
    }
  };

  // Individual copy functions
  const handleCopyField = async (fieldName: string, value: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } else {
        const success = copyTextToClipboard(value);
        if (success) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } else {
          alert(`Failed to copy ${fieldName}. Please copy manually: ${value}`);
        }
      }
    } catch (error) {
      componentLogger.error(`Failed to copy ${fieldName}:`, error);
      const success = copyTextToClipboard(value);
      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } else {
        alert(`Failed to copy ${fieldName}. Please copy manually.`);
      }
    }
  };

  // Download screenshot as file
  const handleDownloadScreenshotImage = () => {
    if (!selectedElementInfo?.screenshot) return;
    const link = document.createElement('a');
    link.href = selectedElementInfo.screenshot;
    link.download = selectedElementInfo.screenshotPath || `element-screenshot-${Date.now()}.png`;
    link.click();
  };

  // Cleanup picker on unmount
  useEffect(() => {
    return () => {
      if (pickerActive) {
        elementPicker.stop();
      }
    };
  }, [pickerActive]);

  // Calculate effective right position considering chat panel
  const safeChatWidth = typeof chatWidth === 'number' && !isNaN(chatWidth) ? chatWidth : 0;
  const effectiveChatWidth = isChatOpen ? safeChatWidth : 0;
  const defaultButtonRight = effectiveChatWidth + 76;

  // Drag capture overlay
  if (isDragCapture) {
    return (
      <>
        <div
          data-drag-capture-overlay="background"
          className="fixed inset-0 z-[9998] cursor-crosshair debug-panel-overlay"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }}
        />
        {dragCaptureRect && dragCaptureRect.width > 0 && dragCaptureRect.height > 0 && (
          <div
            data-drag-capture-overlay="selection"
            className="fixed z-[9999] border-2 border-purple-500 bg-purple-500/20 debug-panel-overlay"
            style={{
              left: dragCaptureRect.x,
              top: dragCaptureRect.y,
              width: dragCaptureRect.width,
              height: dragCaptureRect.height,
            }}
          >
            <div className="absolute -top-6 left-0 text-xs text-white bg-purple-600 px-2 py-1 rounded">
              {dragCaptureRect.width} x {dragCaptureRect.height}
            </div>
          </div>
        )}
        <div
          data-drag-capture-overlay="tooltip"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[10000] bg-purple-600 text-white px-4 py-2 rounded-lg shadow-lg debug-panel-overlay"
        >
          드래그하여 캡쳐할 영역을 선택하세요 (ESC로 취소)
        </div>
        {captureFeedback && (
          <div
            data-drag-capture-overlay="feedback"
            className="fixed top-16 left-1/2 -translate-x-1/2 z-[10001] bg-red-600 text-white px-4 py-2 rounded-lg shadow-lg debug-panel-overlay animate-pulse"
          >
            ⚠️ {captureFeedback}
          </div>
        )}
        {/* Cancel button */}
        <button
          data-drag-capture-overlay="cancel"
          onClick={() => {
            setIsDragCapture(false);
            setDragCaptureRect(null);
            setDragCaptureStart(null);
            setIsOpen(true);
          }}
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[10001] bg-red-600 hover:bg-red-500 text-white px-6 py-3 rounded-lg shadow-lg debug-panel-overlay font-medium"
        >
          ✕ 캡쳐 취소
        </button>
      </>
    );
  }

  if (!isOpen) {
    const buttonStyle = buttonPosition.x >= 0 && buttonPosition.y >= 0
      ? { left: buttonPosition.x, top: buttonPosition.y }
      : { right: defaultButtonRight, bottom: 16 };

    return (
      <div
        ref={buttonRef}
        className="fixed z-50"
        style={buttonStyle}
      >
        <button
          onMouseDown={handleButtonMouseDown}
          className={`bg-card text-white px-4 py-2 rounded-full shadow-lg hover:bg-gray-700 transition-all min-w-[48px] min-h-[48px] flex items-center justify-center cursor-grab active:cursor-grabbing ${
            dragState.isDragging ? 'scale-105 shadow-xl' : ''
          }`}
          title="Debug Panel (드래그하여 위치 이동)"
        >
          🔧 Debug
        </button>
      </div>
    );
  }

  return (
    <div
      className="fixed bottom-0 w-full md:w-2/3 lg:w-1/2 h-96 bg-background shadow-2xl border-t-4 border-blue-500 z-50 flex flex-col transition-all"
      style={{ right: `${effectiveChatWidth}px` }}
    >
      {/* Header */}
      <div className="bg-card text-white px-4 py-2 flex flex-col gap-2">
        {/* Top Row: Title and Action Buttons */}
        <div className="flex items-center justify-between">
          <span className="font-bold text-lg">🔧 Debug Panel</span>
          <div className="flex items-center gap-2">
            {/* Picker buttons */}
            {!pickerActive ? (
              <>
                <button
                  onClick={handleStartPicker}
                  className="px-3 py-1 bg-purple-600 hover:bg-purple-500 rounded text-sm"
                  title="클릭하여 요소 선택"
                >
                  🎯 Pick Element
                </button>
                <button
                  onClick={handleStartDragCapture}
                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 rounded text-sm"
                  title="드래그하여 영역 캡쳐"
                >
                  ✂️ Drag Capture
                </button>
              </>
            ) : (
              <button
                onClick={handleStopPicker}
                className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-sm animate-pulse"
                title="Stop Element Picker (ESC)"
              >
                ⏹ Stop Picker
              </button>
            )}
            <button
              onClick={handleCopyAll}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-sm"
              title="Copy all logs"
            >
              {copied ? '✓ Copied!' : '📋 Copy'}
            </button>
            <button
              onClick={handleClear}
              className="px-3 py-1 bg-yellow-600 hover:bg-yellow-500 rounded text-sm"
              title="Clear logs"
            >
              🗑️ Clear
            </button>
            <button
              onClick={() => setIsOpen(false)}
              className="px-3 py-1 bg-red-600 hover:bg-red-500 rounded text-sm font-bold"
              title="Close Debug Panel"
            >
              ✕ Close
            </button>
          </div>
        </div>

        {/* Bottom Row: Tab Buttons */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setTab('network')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'network' ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            📡 Network ({networkLogs.length})
          </button>
          <button
            onClick={() => setTab('errors')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'errors' ? 'bg-red-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            ❌ Errors ({errorLogs.length})
          </button>
          <button
            onClick={() => setTab('system')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'system' ? 'bg-green-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            💻 System
          </button>
          <button
            onClick={() => setTab('picker')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'picker' ? 'bg-purple-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            🎯 Picker
          </button>
          <button
            onClick={() => setTab('daemons')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'daemons' ? 'bg-yellow-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            🤖 Daemons
          </button>
          <button
            onClick={() => setTab('redis')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'redis' ? 'bg-orange-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            🔑 Redis
          </button>
          <button
            onClick={() => setTab('performance')}
            className={`px-3 py-1 rounded text-sm whitespace-nowrap ${
              tab === 'performance' ? 'bg-pink-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            📊 Performance
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 bg-card">
        {tab === 'network' && (
          <div className="space-y-2">
            {networkLogs.length === 0 ? (
              <div className="text-gray-500 text-center py-8">No network requests logged</div>
            ) : (
              networkLogs.map((log, i) => (
                <div key={i} className="bg-card border-border border rounded p-3 text-sm">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-1 rounded text-xs font-mono font-bold ${
                          log.method === 'GET'
                            ? 'bg-blue-600 text-white'
                            : log.method === 'POST'
                            ? 'bg-green-600 text-white'
                            : log.method === 'DELETE'
                            ? 'bg-red-600 text-white'
                            : 'bg-gray-600 text-white'
                        }`}
                      >
                        {log.method}
                      </span>
                      <span className="font-mono text-xs text-gray-300">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      {log.duration && (
                        <span className="text-xs text-gray-400">{log.duration}ms</span>
                      )}
                    </div>
                    {log.status && (
                      <span
                        className={`px-2 py-1 rounded text-xs font-mono font-bold ${
                          log.status >= 200 && log.status < 300
                            ? 'bg-green-600 text-white'
                            : log.status >= 400
                            ? 'bg-red-600 text-white'
                            : 'bg-yellow-600 text-white'
                        }`}
                      >
                        {log.status}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono text-gray-300 break-all">{log.url}</div>
                  {log.error && (
                    <div className="mt-2 text-xs text-red-600 bg-red-900 p-2 rounded">
                      {log.error}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'errors' && (
          <div className="space-y-3">
            {errorLogs.length === 0 ? (
              <div className="text-gray-500 text-center py-8">No errors logged</div>
            ) : (
              errorLogs.map((log, i) => (
                <div key={i} className="bg-red-900 border-l-4 border-red-500 rounded-r p-4 text-sm shadow-sm">
                  {/* Header with timestamp and context */}
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-red-700">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">🔴</span>
                      <span className="font-mono text-xs text-gray-400">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {log.context && (
                        <span className="text-xs bg-red-600 text-white px-3 py-1 rounded-full font-semibold">
                          {log.context}
                        </span>
                      )}
                      {/* Auto-fix button */}
                      <button
                        onClick={() => handleAutoFix(i, log)}
                        disabled={autoFixResults[i]?.loading}
                        className="px-3 py-1 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-600 text-white rounded text-xs font-semibold"
                        title="NCO AI로 자동 분석 및 수정 제안"
                      >
                        {autoFixResults[i]?.loading ? '⏳ 분석중...' : '🤖 Auto-Fix'}
                      </button>
                    </div>
                  </div>

                  {/* Error Message */}
                  <div className="text-red-200 font-semibold mb-3 text-base">{log.message}</div>

                  {/* Auto-fix Result */}
                  {autoFixResults[i]?.analysis && (
                    <div className="mb-3 p-3 bg-purple-900/50 border border-purple-500 rounded">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-purple-400">🤖</span>
                        <span className="text-sm font-semibold text-purple-300">NCO AI 분석 결과:</span>
                      </div>
                      <div className="text-sm text-gray-300 whitespace-pre-wrap">
                        {autoFixResults[i].analysis}
                      </div>
                    </div>
                  )}
                  {autoFixResults[i]?.error && (
                    <div className="mb-3 p-3 bg-yellow-900/50 border border-yellow-500 rounded">
                      <span className="text-yellow-400 text-sm">⚠️ 분석 실패: {autoFixResults[i].error}</span>
                    </div>
                  )}

                  {/* Error Type/Name */}
                  {log.error && log.error.name && (
                    <div className="mb-2">
                      <span className="text-xs font-semibold text-gray-400">Error Type:</span>
                      <span className="ml-2 text-xs bg-red-700 text-red-200 px-2 py-0.5 rounded">
                        {log.error.name}
                      </span>
                    </div>
                  )}

                  {/* Stack Trace */}
                  {log.stack && (
                    <details className="mb-3">
                      <summary className="text-xs font-semibold text-gray-300 cursor-pointer hover:text-white">
                        Stack Trace
                      </summary>
                      <pre className="mt-2 text-xs bg-background text-green-400 p-3 rounded overflow-auto max-h-48 font-mono">
                        {log.stack}
                      </pre>
                    </details>
                  )}

                  {/* Copy button */}
                  <button
                    onClick={async () => {
                      const errorText = `
=== ERROR LOG ===
Time: ${new Date(log.timestamp).toLocaleString()}
Context: ${log.context || 'N/A'}
Message: ${log.message}
${log.stack ? `\nStack:\n${log.stack}` : ''}
                      `.trim();
                      await copyToClipboard(errorText);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="mt-3 px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs"
                    title="Copy this error"
                  >
                    {copied ? '✓ Copied!' : '📋 Copy Error'}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'system' && (
          <div className="space-y-4">
            <div className="bg-gray-700 border-border border rounded p-4">
              <h3 className="font-bold mb-2 text-white">System Information</h3>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="text-gray-400">User Agent:</div>
                <div className="font-mono text-xs break-all text-gray-300">{navigator.userAgent}</div>
                <div className="text-gray-400">URL:</div>
                <div className="font-mono text-xs break-all text-gray-300">{window.location.href}</div>
                <div className="text-gray-400">Viewport:</div>
                <div className="font-mono text-xs text-gray-300">
                  {window.innerWidth} × {window.innerHeight}
                </div>
                <div className="text-gray-400">Timestamp:</div>
                <div className="font-mono text-xs text-gray-300">{new Date().toISOString()}</div>
              </div>
            </div>

            <button
              onClick={handleCopyDebugInfo}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-500"
            >
              {copied ? '✓ Copied Debug Info!' : '📋 Copy Debug Info to Clipboard'}
            </button>
          </div>
        )}

        {tab === 'picker' && (
          <div className="space-y-4">
            {pickerActive ? (
              <div className="bg-purple-900 border-2 border-purple-500 rounded p-6 text-center">
                <div className="text-4xl mb-4">🎯</div>
                <h3 className="text-xl font-bold text-purple-100 mb-2">Element Picker Active</h3>
                <p className="text-purple-300 mb-4">
                  Hover over any element on the page and click to select it.
                  <br />
                  Press <kbd className="px-2 py-1 bg-card text-white rounded text-xs">ESC</kbd> to cancel.
                </p>
              </div>
            ) : dragCaptureResult ? (
              /* Drag Capture Result Display */
              <div className="space-y-4">
                {/* Saved Screenshot Path */}
                {savedScreenshotPath && (
                  <div className="bg-green-900/50 border border-green-500 rounded p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-green-400 text-xl">✅</span>
                      <span className="font-semibold text-green-300">드래그 캡쳐 저장됨!</span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400 w-20">파일명:</span>
                        <code className="flex-1 text-sm bg-card px-2 py-1 rounded text-green-300">
                          {savedScreenshotPath.filename}
                        </code>
                        <button
                          onClick={() => handleCopySavedPath('relative')}
                          className="px-2 py-1 bg-green-600 hover:bg-green-500 text-white rounded text-xs"
                        >
                          📋
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400 w-20">Windows:</span>
                        <code className="flex-1 text-xs bg-card px-2 py-1 rounded text-blue-300 truncate">
                          {savedScreenshotPath.windows}
                        </code>
                        <button
                          onClick={() => handleCopySavedPath('windows')}
                          className="px-2 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs"
                        >
                          📋
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400 w-20">WSL:</span>
                        <code className="flex-1 text-xs bg-card px-2 py-1 rounded text-purple-300 truncate">
                          {savedScreenshotPath.wsl}
                        </code>
                        <button
                          onClick={() => handleCopySavedPath('wsl')}
                          className="px-2 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded text-xs"
                        >
                          📋
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="bg-gray-700 border-border border rounded p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-lg text-white">✂️ 드래그 캡쳐 결과</h3>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          if (dragCaptureResult.screenshot) {
                            const link = document.createElement('a');
                            link.href = dragCaptureResult.screenshot;
                            link.download = `drag-capture-${dragCaptureResult.timestamp}.png`;
                            link.click();
                          }
                        }}
                        className="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-500 text-sm"
                        title="Download screenshot"
                      >
                        💾 Download
                      </button>
                    </div>
                  </div>

                  {/* Screenshot Preview */}
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <label className="font-semibold text-sm text-gray-300">
                        📸 캡쳐 이미지:
                      </label>
                      <div className="flex gap-2">
                        <button
                          onClick={() => dragCaptureResult.screenshot && saveScreenshotToTempIng(
                            dragCaptureResult.screenshot,
                            `manual-save-${Date.now()}.png`
                          )}
                          disabled={saveLoading}
                          className="px-3 py-1 bg-orange-600 text-white rounded text-sm hover:bg-orange-500 disabled:bg-gray-600"
                          title="temp-ing에 다시 저장"
                        >
                          {saveLoading ? '저장중...' : '💾 다시 저장'}
                        </button>
                      </div>
                    </div>
                    <div className="border rounded p-2 bg-card mb-2">
                      <img
                        src={dragCaptureResult.screenshot}
                        alt="Drag Capture Screenshot"
                        className="max-w-full h-auto rounded shadow-lg"
                      />
                    </div>
                  </div>

                  {/* Capture Info */}
                  <div className="mb-4 p-3 bg-card rounded space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-300">캡쳐 크기:</span>
                      <span className="font-mono text-sm text-blue-400">
                        {dragCaptureResult.width} x {dragCaptureResult.height} px
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-300">캡쳐 시간:</span>
                      <span className="font-mono text-sm text-green-400">{dragCaptureResult.timestamp}</span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleStartPicker}
                    className="flex-1 px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-500"
                  >
                    🎯 Pick Element
                  </button>
                  <button
                    onClick={() => {
                      setDragCaptureResult(null);
                      handleStartDragCapture();
                    }}
                    className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-500"
                  >
                    ✂️ 다시 캡쳐
                  </button>
                </div>
              </div>
            ) : selectedElementInfo ? (
              <div className="space-y-4">
                {/* Saved Screenshot Path */}
                {savedScreenshotPath && (
                  <div className="bg-green-900/50 border border-green-500 rounded p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-green-400 text-xl">✅</span>
                      <span className="font-semibold text-green-300">스크린샷 저장됨!</span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400 w-20">파일명:</span>
                        <code className="flex-1 text-sm bg-card px-2 py-1 rounded text-green-300">
                          {savedScreenshotPath.filename}
                        </code>
                        <button
                          onClick={() => handleCopySavedPath('relative')}
                          className="px-2 py-1 bg-green-600 hover:bg-green-500 text-white rounded text-xs"
                        >
                          📋
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400 w-20">Windows:</span>
                        <code className="flex-1 text-xs bg-card px-2 py-1 rounded text-blue-300 truncate">
                          {savedScreenshotPath.windows}
                        </code>
                        <button
                          onClick={() => handleCopySavedPath('windows')}
                          className="px-2 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs"
                        >
                          📋
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-400 w-20">WSL:</span>
                        <code className="flex-1 text-xs bg-card px-2 py-1 rounded text-purple-300 truncate">
                          {savedScreenshotPath.wsl}
                        </code>
                        <button
                          onClick={() => handleCopySavedPath('wsl')}
                          className="px-2 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded text-xs"
                        >
                          📋
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="bg-gray-700 border-border border rounded p-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-lg text-white">Selected Element</h3>
                    <div className="flex gap-2">
                      <button
                        onClick={handleCopyElementInfo}
                        className="px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-500 text-sm"
                        title="Copy all element info as JSON"
                      >
                        {copied ? '✓ Copied!' : '📋 Copy All'}
                      </button>
                    </div>
                  </div>

                  {/* Screenshot Preview */}
                  {selectedElementInfo.screenshot && (
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <label className="font-semibold text-sm text-gray-300">
                          📸 Element Screenshot:
                        </label>
                        <div className="flex gap-2">
                          <button
                            onClick={() => selectedElementInfo.screenshot && saveScreenshotToTempIng(
                              selectedElementInfo.screenshot,
                              `manual-save-${Date.now()}.png`
                            )}
                            disabled={saveLoading}
                            className="px-3 py-1 bg-orange-600 text-white rounded text-sm hover:bg-orange-500 disabled:bg-gray-600"
                            title="temp-ing에 즉시 저장"
                          >
                            {saveLoading ? '저장중...' : '💾 temp-ing 저장'}
                          </button>
                          <button
                            onClick={handleDownloadScreenshotImage}
                            className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-500"
                            title="Download screenshot image"
                          >
                            💾 Download
                          </button>
                        </div>
                      </div>
                      <div className="border rounded p-2 bg-card mb-2">
                        <img
                          src={selectedElementInfo.screenshot}
                          alt="Element Screenshot"
                          className="max-w-full h-auto rounded shadow-lg"
                        />
                      </div>
                    </div>
                  )}

                  {/* Element Basic Info */}
                  <div className="mb-4 p-3 bg-card rounded space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-gray-300">Tag Name:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-blue-400">{selectedElementInfo.tagName}</span>
                        <button
                          onClick={() => handleCopyField('Tag Name', selectedElementInfo.tagName)}
                          className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-500"
                          title="Copy tag name"
                        >
                          📋
                        </button>
                      </div>
                    </div>
                    {selectedElementInfo.id && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-300">ID:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm text-green-400">{selectedElementInfo.id}</span>
                          <button
                            onClick={() => handleCopyField('ID', selectedElementInfo.id!)}
                            className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-500"
                            title="Copy ID"
                          >
                            📋
                          </button>
                        </div>
                      </div>
                    )}
                    {selectedElementInfo.classes.length > 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-gray-300">Classes:</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm text-purple-400 truncate max-w-[200px]">
                            {selectedElementInfo.classes.join(' ')}
                          </span>
                          <button
                            onClick={() => handleCopyField('Classes', selectedElementInfo.classes.join(' '))}
                            className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-500"
                            title="Copy classes"
                          >
                            📋
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* CSS Selector */}
                  <div className="mb-4">
                    <label className="font-semibold text-sm text-gray-300 block mb-1">
                      CSS Selector:
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 font-mono text-xs bg-card p-2 rounded break-all text-gray-300">
                        {selectedElementInfo.cssSelector}
                      </div>
                      <button
                        onClick={() => handleCopyField('CSS Selector', selectedElementInfo.cssSelector)}
                        className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-500 flex-shrink-0"
                        title="Copy CSS Selector"
                      >
                        📋
                      </button>
                    </div>
                  </div>

                  {/* XPath */}
                  <div className="mb-4">
                    <label className="font-semibold text-sm text-gray-300 block mb-1">XPath:</label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 font-mono text-xs bg-card p-2 rounded break-all text-gray-300">
                        {selectedElementInfo.xpath}
                      </div>
                      <button
                        onClick={() => handleCopyField('XPath', selectedElementInfo.xpath)}
                        className="px-2 py-1 bg-gray-600 text-white rounded text-xs hover:bg-gray-500 flex-shrink-0"
                        title="Copy XPath"
                      >
                        📋
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleStartPicker}
                    className="flex-1 px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-500"
                  >
                    🎯 Pick Another Element
                  </button>
                  <button
                    onClick={handleStartDragCapture}
                    className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-500"
                  >
                    ✂️ Drag Capture
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-gray-700 border-border border rounded p-6 text-center">
                <div className="text-4xl mb-4">🎯</div>
                <h3 className="text-xl font-bold text-foreground mb-2">Element Picker</h3>
                <p className="text-gray-400 mb-4">
                  Click "Pick Element" to select elements or "Drag Capture" to capture a region.
                </p>
                <div className="flex gap-3 justify-center">
                  <button
                    onClick={handleStartPicker}
                    className="px-6 py-3 bg-purple-600 text-white rounded hover:bg-purple-500 font-medium"
                  >
                    🎯 Pick Element
                  </button>
                  <button
                    onClick={handleStartDragCapture}
                    className="px-6 py-3 bg-indigo-600 text-white rounded hover:bg-indigo-500 font-medium"
                  >
                    ✂️ Drag Capture
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'daemons' && (
          <DaemonMonitor />
        )}

        {tab === 'redis' && (
          <RedisInspector />
        )}

        {tab === 'performance' && (
          <PerformanceDashboard />
        )}
      </div>
    </div>
  );
});

DebugPanel.displayName = 'DebugPanel';
