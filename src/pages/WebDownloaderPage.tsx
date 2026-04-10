/**
 * Web Downloader Page
 * 웹사이트 다운로더 관리 대시보드
 *
 * 백그라운드 작업 지속성:
 * - 페이지를 떠났다가 돌아와도 상태 유지
 * - 다운로드/마이그레이션 진행 상황 자동 복원
 * - SSE 자동 재연결
 */

import React, { useState, useEffect, useCallback, useMemo, useRef, lazy, Suspense } from 'react';
import { useTranslation } from '@/lib/i18n';
import { useWebDownloader } from '@/stores/web-downloader-store';
import type { DownloadTask, NextJsProject } from '@/stores/web-downloader-store';
import {
  Download,
  Play,
  Pause,
  Trash2,
  Eye,
  Code,
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  Globe,
  FileCode,
  Image,
  FileText,
  Folder,
  BarChart3,
  GitCompare,
  Settings,
  FolderOpen,
  Copy,
  X,
  FileImage,
  File,
  ChevronRight,
  RotateCcw,
  Zap,
  ArrowUpCircle,
  ExternalLink,
  Monitor,
  Wand2,
  Maximize2,
  Minimize2,
  Smartphone,
  Tablet,
  MonitorSmartphone,
  Link2Off,
  Link2,
  Server,
  Square,
  Check,
  TestTube,
  ArrowLeft,
  ArrowRight,
  Home,
  RotateCw,
  Sparkles,
  Package,
  Layers,
  Archive,
} from 'lucide-react';
import SafeIframe from '@/components/common/SafeIframe';

import { componentLogger } from '@/lib/logger';
// Heavy components - Lazy loaded for performance (P1 optimization)
const PreviewEditor = lazy(() => import('../components/web-downloader/PreviewEditor'));
const TaskThumbnail = lazy(() => import('../components/web-downloader/TaskThumbnail').then(m => ({ default: m.TaskThumbnail })));
const AIAdvancedAnalysisDashboard = lazy(() => import('../components/web-downloader/AIAdvancedAnalysisDashboard'));
const ClonePreview = lazy(() => import('../components/web-downloader/ClonePreview'));

// Loading fallback for lazy components
const ComponentLoader = () => (
  <div className="flex items-center justify-center p-8">
    <Loader2 className="w-6 h-6 animate-spin text-primary" />
  </div>
);

interface ConversionResult {
  success: boolean;
  originalFile: string;
  convertedFile: string;
  originalCode: string;
  convertedCode: string;
  warnings: string[];
  errors: string[];
}

interface DownloadedFile {
  path: string;
  size: number;
  type: string;
}

interface Screenshot {
  name: string;
  path: string;
}

export default function WebDownloaderPage() {
  const { t } = useTranslation();

  // Store에서 상태 가져오기 (백그라운드 지속성)
  const {
    tasks,
    nextJsProjects,
    selectedTaskId,
    selectedProjectId,
    activeTab,
    sseConnected,
    isInitialized,
    setTasks,
    updateTask,
    addTask,
    removeTask,
    setNextJsProjects,
    removeNextJsProject,
    setSelectedTaskId,
    setSelectedProjectId,
    setActiveTab,
    syncWithServer,
  } = useWebDownloader();

  // 선택된 작업 (store ID 기반)
  const selectedTask = useMemo(() =>
    tasks.find(t => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  // 선택된 프로젝트 (store ID 기반)
  const selectedProject = useMemo(() =>
    nextJsProjects.find(p => p.taskId === selectedProjectId) || null,
    [nextJsProjects, selectedProjectId]
  );

  // 로컬 UI 상태
  const [url, setUrl] = useState('');
  const [maxDepth, setMaxDepth] = useState(0);
  const [maxConcurrency, setMaxConcurrency] = useState(25);
  const [comparisonThreshold, setComparisonThreshold] = useState(0.01);
  const [cleanFramerClasses, setCleanFramerClasses] = useState(false);
  const [extractAnimations, setExtractAnimations] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showConverter, setShowConverter] = useState(false);
  const [pythonCode, setPythonCode] = useState('');
  const [conversionResult, setConversionResult] = useState<ConversionResult | null>(null);
  const [converting, setConverting] = useState(false);

  // 파일 보기 모달
  const [showFilesModal, setShowFilesModal] = useState(false);
  const [files, setFiles] = useState<DownloadedFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  // 썸네일 선택 모달
  const [showThumbnailSelector, setShowThumbnailSelector] = useState(false);
  const [thumbnailSelectorTaskId, setThumbnailSelectorTaskId] = useState<string | null>(null);
  const [thumbnailScreenshots, setThumbnailScreenshots] = useState<Screenshot[]>([]);
  const [isCroppingThumbnail, setIsCroppingThumbnail] = useState(false);

  // 미리보기 모달
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [htmlFiles, setHtmlFiles] = useState<Array<{ name: string; path: string; size: number }>>([]);
  const [selectedHtmlFile, setSelectedHtmlFile] = useState<string | null>(null);

  // 고급 에디터 모달
  const [showAdvancedEditor, setShowAdvancedEditor] = useState(false);

  // 미리보기 크기 및 전체화면
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [previewSize, setPreviewSize] = useState<'small' | 'medium' | 'large' | 'xlarge' | 'mobile' | 'tablet'>('large');

  // 로컬 서버 상태
  const [localServerStatus, setLocalServerStatus] = useState<{
    status: 'stopped' | 'starting' | 'running' | 'error';
    port: number | null;
    url: string | null;
    error?: string;
  }>({ status: 'stopped', port: null, url: null });
  const [localServerLoading, setLocalServerLoading] = useState(false);
  const [useLocalServerPreview, setUseLocalServerPreview] = useState(false);

  // 브라우저 미리보기 상태
  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const [browserUrl, setBrowserUrl] = useState<string>('');
  const [browserHistory, setBrowserHistory] = useState<string[]>([]);
  const [browserHistoryIndex, setBrowserHistoryIndex] = useState(-1);
  const [isNavigating, setIsNavigating] = useState(false);

  // 알림
  const [copyNotice, setCopyNotice] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<{ type: string; message: string } | null>(null);

  // AI 분석 뷰어
  const [showAIViewer, setShowAIViewer] = useState(false);
  const [clonePreviewTaskId, setClonePreviewTaskId] = useState<string | null>(null);

  // 마이그레이션 제안 상태
  const [migrationSuggestion, setMigrationSuggestion] = useState<string | null>(null);

  // 최근 완료된 작업을 감지하여 마이그레이션 제안
  const prevTasksRef = useRef<DownloadTask[]>([]);
  useEffect(() => {
    if (tasks.length > 0 && prevTasksRef.current.length > 0) {
      tasks.forEach(task => {
        const prevTask = prevTasksRef.current.find(t => t.id === task.id);
        if (task.status === 'completed' && prevTask && prevTask.status !== 'completed') {
          // 새로 완료된 작업 발견
          if (!nextJsProjects.some(p => p.taskId === task.id)) {
            setMigrationSuggestion(task.id);
          }
        }
      });
    }
    prevTasksRef.current = tasks;
  }, [tasks, nextJsProjects]);

  // 초기 로드 시 Next.js 프로젝트가 있으면 해당 탭을 기본으로 설정
  useEffect(() => {
    if (isInitialized && nextJsProjects.length > 0 && activeTab === 'downloads') {
       setActiveTab('nextjs');
    }
  }, [isInitialized]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatTime = (dateString: string | undefined) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString();
  };

  const toWindowsPath = (path: string) => {
    if (!path) return '';
    return path.replace(/\//g, '\\');
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'failed': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'running': return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      case 'queued': return <Loader2 className="w-4 h-4 text-yellow-500 animate-spin" />;
      case 'cancelled': return <XCircle className="w-4 h-4 text-gray-500" />;
      default: return <AlertCircle className="w-4 h-4 text-gray-500" />;
    }
  };

  const startDownload = async () => {
    if (!url.trim()) return;

    try {
      const response = await fetch('/api/downloader/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          options: {
            maxDepth,
            maxConcurrency,
            comparisonThreshold,
            cleanFramerClasses,
            extractAnimations,
          },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.task) {
          addTask(data.task);
        }
        setUrl('');
      }
    } catch (error) {
      componentLogger.error('Error starting download:', error);
    }
  };

  const cancelTask = async (taskId: string) => {
    try {
      await fetch(`/api/downloader/tasks/${taskId}/cancel`, { method: 'POST' });
    } catch (error) {
      componentLogger.error('Failed to cancel task:', error);
    }
  };

  const deleteTask = async (taskId: string) => {
    if (!confirm('이 작업을 삭제하시겠습니까?')) return;
    try {
      await fetch(`/api/downloader/tasks/${taskId}`, { method: 'DELETE' });
      removeTask(taskId);
      if (selectedTaskId === taskId) setSelectedTaskId(null);
    } catch (error) {
      componentLogger.error('Failed to delete task:', error);
    }
  };

  const restartDownload = async (taskId: string) => {
    try {
      await fetch(`/api/downloader/tasks/${taskId}/retry`, { method: 'POST' });
    } catch (error) {
      componentLogger.error('Failed to restart task:', error);
    }
  };

  const runMigration = async (taskId: string) => {
    setMigrationSuggestion(null);
    setActionLoading(`clone-${taskId}`);
    try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/clone`, {
        method: 'POST',
        headers: { 'Accept': 'text/event-stream' },
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: '마이그레이션 실패' }));
        setActionResult({ type: 'error', message: err.error || '마이그레이션 실패' });
        return;
      }

      // SSE 스트리밍 응답 처리
      const reader = response.body?.getReader();
      if (!reader) {
        setActionResult({ type: 'error', message: '스트리밍 응답 없음' });
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const messages = buffer.split('\n\n');
        buffer = messages.pop() || '';

        for (const message of messages) {
          if (message.startsWith('data: ')) {
            try {
              const data = JSON.parse(message.slice(6));
              if (data.message === 'DONE') {
                setActionResult({ type: 'success', message: 'NCO AI 마이그레이션 완료!' });
                await syncWithServer();
              } else if (data.message === 'ERROR') {
                setActionResult({ type: 'error', message: data.error || data.errors?.join(', ') || '마이그레이션 실패' });
              }
            } catch {
              // 파싱 에러 무시
            }
          }
        }
      }
    } catch (error) {
      setActionResult({ type: 'error', message: '마이그레이션 중 오류 발생' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleDownloadZip = (taskId: string) => {
    window.location.href = `/api/downloader/tasks/${taskId}/download-zip`;
  };

  const handleDeleteProject = async (taskId: string, projectUrl: string) => {
    if (!confirm(`${projectUrl} 프로젝트를 삭제하시겠습니까?`)) return;
    try {
      const response = await fetch(`/api/downloader/nextjs-projects/${taskId}`, { method: 'DELETE' });
      if (response.ok) {
        removeNextJsProject(taskId);
        setActionResult({ type: 'success', message: '프로젝트가 삭제되었습니다' });
      }
    } catch (error) {
      componentLogger.error('Failed to delete project:', error);
    }
  };

  const openInExplorer = async (path: string) => {
    if (!path) return;
    try {
      await fetch('/api/system/open-explorer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path }),
      });
    } catch (error) {
      componentLogger.error('Failed to open explorer:', error);
    }
  };

  const copyPath = (path: string) => {
    if (!path) return;
    navigator.clipboard.writeText(path);
    setCopyNotice(true);
    setTimeout(() => setCopyNotice(false), 2000);
  };

  const loadFiles = async (taskId: string) => {
    setLoadingFiles(true);
    try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/files`);
      if (response.ok) {
        const data = await response.json();
        setFiles(data.files || []);
        setShowFilesModal(true);
      }
    } finally {
      setLoadingFiles(false);
    }
  };

  const loadHtmlFiles = async (taskId: string) => {
     try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/files?type=html`);
      if (response.ok) {
        const data = await response.json();
        setHtmlFiles(data.files || []);
        setShowPreviewModal(true);
        if (data.files && data.files.length > 0) {
            const firstFile = data.files[0].path;
            setSelectedHtmlFile(firstFile);
            const initialUrl = getPreviewUrl(taskId, firstFile);
            setBrowserUrl(initialUrl);
            setBrowserHistory([initialUrl]);
            setBrowserHistoryIndex(0);
        }
      }
    } catch (error) {
      componentLogger.error('Failed to load HTML files:', error);
    }
  };

  const convertCode = async () => {
    if (!pythonCode.trim()) return;
    setConverting(true);
    setConversionResult(null);
    try {
      const response = await fetch('/api/downloader/convert-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: pythonCode }),
      });
      if (response.ok) {
        const result = await response.json();
        setConversionResult(result);
      }
    } finally {
      setConverting(false);
    }
  };

  const openAdvancedEditor = (taskId: string) => {
    setSelectedTaskId(taskId);
    setShowAdvancedEditor(true);
  };

  const openInNewTab = (taskId: string, fileName?: string) => {
    const file = fileName || 'index.html';
    window.open(`/api/downloader/preview/${taskId}/${file}`, '_blank');
  };

  const getPreviewUrl = (taskId: string, fileName?: string): string => {
    const normalizedTaskId = taskId?.trim().replace(/[?&]/g, '') || '';
    const file = fileName || 'index.html';
    const normalizedFile = file.replace(/^(\.\.\/)+/, '').replace(/^(\.\/)+/, '');
    return `/api/downloader/preview/${normalizedTaskId}/${normalizedFile}`;
  };

  const handleBrowserBack = () => {
    if (browserHistoryIndex > 0) {
      setBrowserHistoryIndex(prev => prev - 1);
      setBrowserUrl(browserHistory[browserHistoryIndex - 1]);
    }
  };

  const handleBrowserForward = () => {
    if (browserHistoryIndex < browserHistory.length - 1) {
      setBrowserHistoryIndex(prev => prev + 1);
      setBrowserUrl(browserHistory[browserHistoryIndex + 1]);
    }
  };

  const handleBrowserRefresh = () => {
    if (previewIframeRef.current?.contentWindow) {
      previewIframeRef.current.contentWindow.location.reload();
    }
  };

  const handleBrowserHome = () => {
    if (selectedTask) {
      const homeUrl = getPreviewUrl(selectedTask.id, 'index.html');
      setBrowserUrl(homeUrl);
      setBrowserHistory([homeUrl]);
      setBrowserHistoryIndex(0);
    }
  };

  const handleBrowserNavigate = (url: string) => {
    let normalizedUrl = url;
    if (selectedTask) {
      if (url.startsWith('../') || url.startsWith('./') || url.includes('/d/') || !url.startsWith('/')) {
        const fileName = url.split('/').pop() || 'index.html';
        normalizedUrl = getPreviewUrl(selectedTask.id, fileName);
      } else if (!url.startsWith('/api/downloader/preview')) {
        const fileName = url.split('/').pop() || 'index.html';
        normalizedUrl = getPreviewUrl(selectedTask.id, fileName);
      }
    }
    
    setBrowserUrl(normalizedUrl);
    const newHistory = browserHistory.slice(0, browserHistoryIndex + 1);
    newHistory.push(normalizedUrl);
    setBrowserHistory(newHistory);
    setBrowserHistoryIndex(newHistory.length - 1);
    setIsNavigating(true);
  };

  const handleIframeLoad = () => {
    setIsNavigating(false);
  };

  // 썸네일 변경을 위한 스크린샷 목록 로드
  const openThumbnailSelector = async (taskId: string) => {
    try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/screenshots`);
      if (response.ok) {
        const data = await response.json();
        if (data.screenshots && data.screenshots.length > 0) {
          setThumbnailScreenshots(data.screenshots);
          setThumbnailSelectorTaskId(taskId);
          setShowThumbnailSelector(true);
        } else {
          setActionResult({ type: 'error', message: '선택 가능한 스크린샷이 없습니다' });
        }
      } else {
        setActionResult({ type: 'error', message: '스크린샷 목록 로드 실패' });
      }
    } catch (error) {
      componentLogger.error('Failed to load screenshots:', error);
      setActionResult({ type: 'error', message: '스크린샷 로드 오류' });
    }
  };

  // 선택한 스크린샷을 썸네일로 설정
  const selectThumbnail = async (screenshotPath: string) => {
    if (!thumbnailSelectorTaskId) return;

    setIsCroppingThumbnail(true);
    try {
      // 스크린샷을 base64로 변환
      const imgResponse = await fetch(`/api/downloader/screenshot?path=${encodeURIComponent(screenshotPath)}`);
      if (imgResponse.ok) {
        const blob = await imgResponse.blob();
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = reader.result as string;

          // 썸네일 저장
          const saveResponse = await fetch(`/api/downloader/tasks/${thumbnailSelectorTaskId}/thumbnail`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ thumbnail: base64 }),
          });

          if (saveResponse.ok) {
            await syncWithServer();
            setShowThumbnailSelector(false);
            setActionResult({ type: 'success', message: '썸네일 변경 완료' });
          } else {
            setActionResult({ type: 'error', message: '썸네일 저장 실패' });
          }
          setIsCroppingThumbnail(false);
        };
        reader.readAsDataURL(blob);
      }
    } catch (error) {
      componentLogger.error('Failed to select thumbnail:', error);
      setActionResult({ type: 'error', message: '썸네일 선택 오류' });
      setIsCroppingThumbnail(false);
    }
  };

  const handleGlobalAnalysis = async () => {
    setSelectedTaskId(null);
    setActionLoading('analyzing');
    try {
      const response = await fetch('/api/downloader/comprehensive-analysis');
      if (response.ok) {
        const data = await response.json();
        if (data.pages && data.pages.length > 0) {
          setActionResult({ type: 'success', message: `${data.pages.length}개 페이지 분석 완료` });
          setShowAIViewer(true);
        } else {
          setActionResult({ type: 'error', message: '분석할 다운로드 데이터가 없습니다' });
        }
      }
    } catch (error) {
      setActionResult({ type: 'error', message: '분석 중 오류 발생' });
    } finally {
      setActionLoading(null);
    }
  };

  const handleCloneTask = async (taskId: string) => {
    setActionLoading(`clone-${taskId}`);
    try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/clone`, {
        method: 'POST',
        headers: { 'Accept': 'text/event-stream' },
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ error: 'Clone failed' }));
        setActionResult({ type: 'error', message: err.error || '복제 실패' });
        return;
      }

      // SSE 스트리밍 응답 처리
      const reader = response.body?.getReader();
      if (!reader) {
        setActionResult({ type: 'error', message: '스트리밍 응답 없음' });
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const messages = buffer.split('\n\n');
        buffer = messages.pop() || '';

        for (const message of messages) {
          if (message.startsWith('data: ')) {
            try {
              const data = JSON.parse(message.slice(6));
              if (data.message === 'DONE') {
                setActionResult({ type: 'success', message: 'NCO AI 복제 완료!' });
                await syncWithServer();
                setClonePreviewTaskId(taskId);
              } else if (data.message === 'ERROR') {
                setActionResult({ type: 'error', message: data.error || data.errors?.join(', ') || '복제 실패' });
              }
            } catch {
              // 파싱 에러 무시
            }
          }
        }
      }
    } catch (error) {
      setActionResult({ type: 'error', message: '복제 중 오류 발생' });
    } finally {
      setActionLoading(null);
    }
  };

  const cropAndSaveThumbnail = async (taskId: string, screenshotPath: string) => {
    setIsCroppingThumbnail(true);
    try {
      const response = await fetch(`/api/downloader/tasks/${taskId}/thumbnail`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ screenshotPath }),
      });
      if (response.ok) {
        syncWithServer();
        setShowThumbnailSelector(false);
      }
    } catch (error) {
      componentLogger.error('Failed to crop thumbnail:', error);
    } finally {
      setIsCroppingThumbnail(false);
    }
  };

  if (!isInitialized) {
    return (
      <div className="min-h-screen bg-background text-white p-6 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400">데이터 로딩 중...</p>
        </div>
      </div>
    );
  }

  if (clonePreviewTaskId) {
    return (
      <Suspense fallback={<ComponentLoader />}>
        <ClonePreview
          taskId={clonePreviewTaskId}
          onBack={() => setClonePreviewTaskId(null)}
        />
      </Suspense>
    );
  }

  return (
    <div className="h-full bg-background text-white p-4 md:p-6 overflow-auto">
      <div className="max-w-[1800px] mx-auto w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Download className="w-8 h-8 text-blue-500" />
          <div>
            <h1 className="text-2xl font-bold">{t('webDownloader.title')}</h1>
            <p className="text-gray-400 text-sm">
              {t('webDownloader.subtitle')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs ${
              sseConnected
                ? 'bg-green-500/20 text-green-400'
                : 'bg-yellow-500/20 text-yellow-400'
            }`}
          >
            <div className={`w-2 h-2 rounded-full ${sseConnected ? 'bg-green-400 animate-pulse' : 'bg-yellow-400'}`} />
            {sseConnected ? 'Live' : '...'}
          </div>
          <button
            onClick={() => setShowConverter(!showConverter)}
            className={`px-4 py-2 rounded-lg flex items-center gap-2 transition ${
              showConverter ? 'bg-purple-600' : 'bg-gray-700 hover:bg-gray-600'
            }`}
          >
            <Code className="w-4 h-4" />
            Python → TS
          </button>
          <button
            onClick={handleGlobalAnalysis}
            className="p-2 rounded-lg bg-blue-600 hover:bg-blue-500 transition text-white"
            title="AI Web Analysis Result"
            disabled={actionLoading === 'analyzing'}
          >
            {actionLoading === 'analyzing' ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
          </button>
          <button onClick={() => setShowSettings(!showSettings)} className="p-2 rounded-lg bg-gray-700 hover:bg-gray-600 transition">
            <Settings className="w-5 h-5" />
          </button>
          <button onClick={() => syncWithServer()} className="p-2 rounded-lg bg-gray-700 hover:bg-gray-600 transition" title="서버와 동기화">
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* URL 입력 */}
      <div className="mb-6 flex gap-2">
        <div className="flex-1 relative">
          <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="w-full pl-10 pr-4 py-3 bg-card rounded-lg border border-border focus:border-blue-500 focus:outline-none"
            onKeyDown={(e) => e.key === 'Enter' && startDownload()}
          />
        </div>
        <button
          onClick={startDownload}
          disabled={!url.trim()}
          className="px-6 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-2 disabled:opacity-50 transition shadow-lg shadow-blue-600/20"
        >
          <Play className="w-5 h-5" />
          다운로드 시작
        </button>
      </div>

      {/* 마이그레이션 제안 */}
      {migrationSuggestion && (
        <div className="mb-6 p-4 bg-purple-600/20 border border-purple-500/50 rounded-lg flex items-center justify-between animate-in fade-in slide-in-from-left-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-purple-500 rounded-full"><Zap className="w-5 h-5 text-white" /></div>
            <div>
              <p className="font-semibold text-purple-300">다운로드 완료!</p>
              <p className="text-sm text-purple-200/70">이 프로젝트를 Next.js로 마이그레이션하여 AI 복제를 완성하시겠습니까?</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => runMigration(migrationSuggestion!)} className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-medium transition">마이그레이션 시작</button>
            <button onClick={() => setMigrationSuggestion(null)} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm transition">나중에</button>
          </div>
        </div>
      )}

      {/* 메인 레이아웃 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-1 border-b border-border">
            <button
              onClick={() => setActiveTab('nextjs')}
              className={`px-4 py-2 font-semibold flex items-center gap-2 transition-colors border-b-2 -mb-px ${activeTab === 'nextjs' ? 'border-purple-500 text-purple-400' : 'border-transparent text-gray-400 hover:text-white'}`}
            >
              <Zap className="w-4 h-4" />
              Next.js 프로젝트 (Clone)
              {nextJsProjects.length > 0 && <span className="px-1.5 py-0.5 text-xs bg-purple-600 rounded-full text-white ml-1">{nextJsProjects.length}</span>}
            </button>
            <button
              onClick={() => setActiveTab('downloads')}
              className={`px-4 py-2 font-semibold flex items-center gap-2 transition-colors border-b-2 -mb-px ${activeTab === 'downloads' ? 'border-blue-500 text-blue-400' : 'border-transparent text-gray-400 hover:text-white'}`}
            >
              <Archive className="w-4 h-4" />
              전체 다운로드
              {tasks.length > 0 && <span className="px-1.5 py-0.5 text-xs bg-gray-700 rounded-full ml-1">{tasks.length}</span>}
            </button>
          </div>

          {/* 컨텐츠 영역 */}
          {activeTab === 'nextjs' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {nextJsProjects.length === 0 ? (
                <div className="col-span-full p-12 bg-card rounded-lg text-center text-gray-400 border border-dashed border-border">
                  <Zap className="w-16 h-16 mx-auto mb-4 opacity-20" />
                  <p className="text-lg">마이그레이션된 프로젝트가 없습니다.</p>
                </div>
              ) : (
                nextJsProjects.map((project) => (
                  <div key={project.taskId} onClick={() => setClonePreviewTaskId(project.taskId)} className="p-4 bg-card rounded-lg border border-border hover:border-purple-500/50 cursor-pointer transition group relative overflow-hidden">
                    <div className="flex gap-4">
                      <div className="w-24 h-16 bg-gray-800 rounded flex-shrink-0 border border-border overflow-hidden">
                        {tasks.find(t => t.id === project.taskId)?.thumbnail ? (
                          <img src={tasks.find(t => t.id === project.taskId)?.thumbnail} className="w-full h-full object-cover" alt="" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><Code className="w-6 h-6 text-gray-700" /></div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-sm truncate">{project.url}</h3>
                        <div className="flex items-center gap-3 mt-1 text-[10px] text-gray-500 uppercase font-mono">
                          <span>{project.pagesCount} pages</span>
                          <span>{project.componentsCount} components</span>
                        </div>
                        <div className="mt-2 flex justify-end gap-2">
                           <button onClick={(e) => { e.stopPropagation(); handleDownloadZip(project.taskId); }} className="p-1.5 bg-blue-600/10 text-blue-400 hover:bg-blue-600 hover:text-white rounded transition" title="ZIP 다운로드"><Download className="w-3.5 h-3.5" /></button>
                           <button onClick={(e) => { e.stopPropagation(); handleDeleteProject(project.taskId, project.url); }} className="p-1.5 bg-red-600/10 text-red-400 hover:bg-red-600 hover:text-white rounded transition"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.length === 0 ? (
                <div className="p-12 bg-card rounded-lg text-center text-gray-400 border border-dashed border-border"><Archive className="w-16 h-16 mx-auto mb-4 opacity-20" /><p>기록이 없습니다.</p></div>
              ) : (
                tasks.map((task) => {
                  const isMigrated = nextJsProjects.some(p => p.taskId === task.id);
                  return (
                    <div key={task.id} onClick={() => setSelectedTaskId(task.id)} className={`p-4 bg-card rounded-lg border cursor-pointer transition ${selectedTaskId === task.id ? 'border-blue-500 ring-1 ring-blue-500/50' : 'border-border hover:border-gray-600'}`}>
                      <div className="flex gap-4">
                        <div className="flex-shrink-0">
                          <Suspense fallback={<div className="w-24 h-16 bg-muted rounded animate-pulse" />}>
                            <TaskThumbnail taskId={task.id} thumbnail={task.thumbnail} url={task.url} status={task.status} filesExist={task.filesExist} size="medium" onThumbnailGenerated={(thumb) => updateTask(task.id, { thumbnail: thumb })} />
                          </Suspense>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <div className="flex items-center gap-2">
                              {getStatusIcon(task.status)}
                              <span className="font-bold truncate text-sm">{task.url}</span>
                              {isMigrated && <span className="px-2 py-0.5 bg-purple-600 text-[10px] font-bold rounded-full uppercase flex items-center gap-1"><Zap className="w-2.5 h-2.5" /> Next.js</span>}
                            </div>
                            <button onClick={(e) => { e.stopPropagation(); deleteTask(task.id); }} className="p-1 text-gray-500 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                          </div>
                          <div className="w-full h-1 bg-gray-800 rounded-full overflow-hidden mb-2">
                            <div className={`h-full transition-all duration-500 ${task.status === 'completed' ? 'bg-green-500' : task.status === 'failed' ? 'bg-red-500' : 'bg-blue-500'}`} style={{ width: `${task.progress}%` }} />
                          </div>
                          <div className="mt-3 flex items-center gap-2">
                            {isMigrated ? (
                              <button onClick={(e) => { e.stopPropagation(); setClonePreviewTaskId(task.id); }} className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-purple-600/20"><Eye className="w-3.5 h-3.5" /> Next.js 프리뷰</button>
                            ) : (
                              <button onClick={(e) => { e.stopPropagation(); handleCloneTask(task.id); }} className="px-3 py-1.5 bg-gray-800 hover:bg-purple-600 text-white rounded text-xs font-bold flex items-center gap-1.5 transition-colors" disabled={task.status !== 'completed'}><Zap className="w-3.5 h-3.5" /> NCO AI Clone</button>
                            )}
                            <button onClick={(e) => { e.stopPropagation(); setSelectedTaskId(task.id); loadHtmlFiles(task.id); }} className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded text-xs flex items-center gap-1.5"><Monitor className="w-3.5 h-3.5" /> 원본 미리보기</button>
                            <button onClick={(e) => { e.stopPropagation(); openThumbnailSelector(task.id); }} className="p-1.5 text-orange-400 hover:bg-orange-400/10 rounded transition" title="썸네일 변경"><FileImage className="w-4 h-4" /></button>
                            <button onClick={(e) => { e.stopPropagation(); handleDownloadZip(task.id); }} className="p-1.5 text-blue-400 hover:bg-blue-400/10 rounded transition" title="ZIP 다운로드"><Download className="w-4 h-4" /></button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* 상세 분석 사이드바 */}
        <div className="space-y-4">
          <div className="p-4 bg-card rounded-lg border border-border sticky top-4">
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2"><BarChart3 className="w-5 h-5 text-blue-400" /> 상세 분석</h2>
            {!selectedTask ? (
              <div className="py-12 text-center text-gray-500"><Archive className="w-12 h-12 mx-auto mb-3 opacity-10" /><p className="text-sm">항목을 선택하세요.</p></div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm font-medium">
                  <div className="flex items-center gap-2">{getStatusIcon(selectedTask.status)} {selectedTask.status}</div>
                  {nextJsProjects.some(p => p.taskId === selectedTask.id) && <span className="text-purple-400 text-[10px] border border-purple-500/30 px-1.5 rounded">CLONED</span>}
                </div>
                <div className="grid grid-cols-2 gap-2 text-center">
                   <div className="bg-gray-800/50 p-2 rounded"><p className="text-[10px] text-gray-500 uppercase">Resources</p><p className="font-bold">{selectedTask.downloadedResources}</p></div>
                   <div className="bg-gray-800/50 p-2 rounded"><p className="text-[10px] text-gray-500 uppercase">Size</p><p className="font-bold">{formatBytes(selectedTask.bytesDownloaded)}</p></div>
                </div>
                <div className="pt-4 space-y-2">
                  {nextJsProjects.some(p => p.taskId === selectedTask.id) ? (
                    <button onClick={() => setClonePreviewTaskId(selectedTask.id)} className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition"><Zap className="w-4 h-4" /> Next.js 프로젝트 열기</button>
                  ) : (
                    <button onClick={() => handleCloneTask(selectedTask.id)} disabled={selectedTask.status !== 'completed' || actionLoading === `clone-${selectedTask.id}`} className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition">
                      {actionLoading === `clone-${selectedTask.id}` ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />} Next.js 마이그레이션
                    </button>
                  )}
                  <button onClick={() => openInExplorer(selectedTask.saveDir)} className="w-full py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg text-xs flex items-center justify-center gap-2 transition border border-border"><FolderOpen className="w-4 h-4" /> 폴더 열기</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 모달들 */}
      {showPreviewModal && selectedTask && (
        <div className={`fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-50 ${previewFullscreen ? 'p-0' : 'p-4'}`}>
           <div className={`bg-card rounded-xl overflow-hidden flex flex-col shadow-2xl border border-border/50 ${previewFullscreen ? 'w-full h-full' : 'w-full h-full max-w-[1600px] max-h-[900px]'}`}>
              <div className="flex items-center justify-between p-3 border-b border-border bg-gray-900 flex-shrink-0">
                 <div className="flex items-center gap-4">
                    <div className="flex gap-1.5"><div onClick={() => setShowPreviewModal(false)} className="w-3 h-3 rounded-full bg-red-500 cursor-pointer" /><div className="w-3 h-3 rounded-full bg-yellow-500" /><div onClick={() => setPreviewFullscreen(!previewFullscreen)} className="w-3 h-3 rounded-full bg-green-500 cursor-pointer" /></div>
                    <div className="flex items-center gap-1 text-gray-400">
                       <button onClick={handleBrowserBack} disabled={browserHistoryIndex <= 0} className="p-1 hover:bg-gray-800 rounded disabled:opacity-30"><ArrowLeft className="w-4 h-4" /></button>
                       <button onClick={handleBrowserRefresh} className="p-1 hover:bg-gray-800 rounded"><RotateCw className={`w-4 h-4 ${isNavigating ? 'animate-spin' : ''}`} /></button>
                       <button onClick={handleBrowserHome} className="p-1 hover:bg-gray-800 rounded ml-1"><Home className="w-4 h-4" /></button>
                    </div>
                 </div>
                 <div className="flex items-center gap-2">
                    <div className="bg-black/20 rounded-lg p-1 mr-2 border border-border/30">
                       <button onClick={() => setPreviewSize('mobile')} className={`p-1.5 rounded ${previewSize === 'mobile' ? 'bg-blue-600 text-white' : 'text-gray-500'}`}><Smartphone className="w-4 h-4" /></button>
                       <button onClick={() => setPreviewSize('tablet')} className={`p-1.5 rounded ${previewSize === 'tablet' ? 'bg-blue-600 text-white' : 'text-gray-500'}`}><Tablet className="w-4 h-4" /></button>
                       <button onClick={() => setPreviewSize('large')} className={`p-1.5 rounded ${previewSize === 'large' ? 'bg-blue-600 text-white' : 'text-gray-500'}`}><Monitor className="w-4 h-4" /></button>
                    </div>
                    <button onClick={() => openInNewTab(selectedTask.id, selectedHtmlFile || undefined)} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400" title="새 탭에서 열기"><ExternalLink className="w-5 h-5" /></button>
                    <button onClick={() => { setShowPreviewModal(false); openAdvancedEditor(selectedTask.id); }} className="px-3 py-1.5 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-lg" title="고급 편집기 열기"><Code className="w-4 h-4" /> 편집기</button>
                    <button onClick={() => setShowPreviewModal(false)} className="p-2 hover:bg-red-600/20 text-red-500 rounded-lg ml-2"><X className="w-5 h-5" /></button>
                 </div>
              </div>
              <div className="flex flex-1 overflow-hidden relative">
                 <div className="w-56 bg-gray-900 border-r border-border overflow-y-auto p-2 space-y-1">
                    <p className="px-2 py-1 text-[10px] font-bold text-gray-500 uppercase tracking-wider">HTML Pages</p>
                    {htmlFiles.map((file, idx) => (
                      <button key={idx} onClick={() => { setSelectedHtmlFile(file.name); handleBrowserNavigate(getPreviewUrl(selectedTask.id, file.name)); }} className={`w-full text-left p-2 rounded-lg text-xs truncate transition flex items-center gap-2 ${selectedHtmlFile === file.name ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' : 'text-gray-400 hover:bg-white/5'}`}><FileCode className="w-3.5 h-3.5" />{file.name}</button>
                    ))}
                 </div>
                 <div className="flex-1 bg-[#f0f0f0] overflow-auto flex justify-center p-4">
                    <div className="bg-white shadow-2xl transition-all duration-300 relative h-fit min-h-full" style={{ width: previewSize === 'mobile' ? '375px' : previewSize === 'tablet' ? '768px' : '100%' }}>
                       {isNavigating && <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/50 backdrop-blur-[1px]"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>}
                       <SafeIframe key={browserUrl} src={browserUrl} className="w-full h-full min-h-[800px] border-0" title="Preview" onLoad={handleIframeLoad} checkEnabled={false} />
                    </div>
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* 썸네일 선택 모달 */}
      {showThumbnailSelector && thumbnailSelectorTaskId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-xl border border-border max-w-4xl w-full max-h-[80vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="text-lg font-bold flex items-center gap-2">
                <FileImage className="w-5 h-5 text-orange-400" />
                썸네일 선택
              </h3>
              <button onClick={() => setShowThumbnailSelector(false)} className="p-2 hover:bg-red-600/20 text-red-400 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              {thumbnailScreenshots.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <FileImage className="w-16 h-16 mx-auto mb-4 opacity-20" />
                  <p>선택 가능한 스크린샷이 없습니다</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {thumbnailScreenshots.map((screenshot, idx) => (
                    <button
                      key={idx}
                      onClick={() => selectThumbnail(screenshot.path)}
                      disabled={isCroppingThumbnail}
                      className="group relative aspect-video bg-gray-900 rounded-lg overflow-hidden border-2 border-transparent hover:border-orange-400 transition-all"
                    >
                      <img
                        src={`/api/downloader/screenshot?path=${encodeURIComponent(screenshot.path)}`}
                        alt={screenshot.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition flex items-center justify-center">
                        <div className="opacity-0 group-hover:opacity-100 transition bg-orange-500 text-white px-3 py-1.5 rounded-lg text-sm font-bold flex items-center gap-1.5">
                          {isCroppingThumbnail ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Check className="w-4 h-4" />
                          )}
                          선택
                        </div>
                      </div>
                      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                        <p className="text-xs text-white truncate">{screenshot.name}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 액션 알림 */}
      {actionResult && (
        <div className={`fixed bottom-6 right-6 p-4 rounded-xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-right-10 ${actionResult.type === 'success' ? 'bg-green-600' : 'bg-red-600'} text-white z-50`}>
           {actionResult.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
           <span className="font-medium">{actionResult.message}</span>
           <button onClick={() => setActionResult(null)} className="ml-4 opacity-50 hover:opacity-100"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* 고급 에디터/AI 뷰어 (Lazy) */}
      <Suspense fallback={<ComponentLoader />}>
        {showAdvancedEditor && selectedTask && <PreviewEditor taskId={selectedTask.id} htmlFiles={htmlFiles} onClose={() => setShowAdvancedEditor(false)} onSkillRegister={(s) => setActionResult({ type: 'success', message: `스킬 ${s.name} 등록 완료` })} />}
        {showAIViewer && <AIAdvancedAnalysisDashboard taskId={selectedTaskId || undefined} onClose={() => setShowAIViewer(false)} />}
      </Suspense>
      </div>
    </div>
  );
}
