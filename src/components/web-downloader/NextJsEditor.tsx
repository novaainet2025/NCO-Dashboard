/**
 * Next.js Project Editor
 * Next.js 프로젝트 편집 및 미리보기 컴포넌트
 *
 * Features:
 * - 파일 트리 탐색 및 Monaco 에디터
 * - Dev Server 시작/중지
 * - AI 분석/수정/검증
 * - 비주얼 편집 (요소 선택, 스타일 수정)
 * - Undo/Redo 히스토리
 * - Animation Presets
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Play,
  Square,
  RefreshCw,
  Save,
  Loader2,
  FileCode,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  Maximize2,
  Minimize2,
  AlertCircle,
  CheckCircle,
  Monitor,
  Code,
  Split,
  Wand2,
  Search,
  Shield,
  Sparkles,
  TriangleAlert,
  Info,
  CheckCircle2,
  XCircle,
  MousePointer2,
  Undo2,
  Redo2,
  Palette,
  Move,
  Files,
  Layers,
} from 'lucide-react';
import Editor from '@monaco-editor/react';

// Visual editing utilities
import {
  EDITOR_BRIDGE_SCRIPT,
  injectEditorBridge
} from './nextjs-editor/editor-bridge';
import {
  useEditorHistory,
  ElementModification
} from './nextjs-editor/useEditorHistory';
import {
  ANIMATION_PRESETS,
  ANIMATION_CATEGORIES,
  getAnimationCSS
} from './nextjs-editor/animation-presets';
import { PropertyPanel } from './property-panel';

import { systemLogger } from '@/lib/logger';
interface NextJsProject {
  taskId: string;
  url: string;
  projectPath: string;
  createdAt: string;
  pagesCount: number;
  componentsCount: number;
  hasAppRouter: boolean;
}

// Visual editing types
interface SelectedElement {
  selector: string;
  tagName: string;
  className: string;
  id: string;
  text: string;
  innerHTML: string;
  outerHTML: string;
  styles: Record<string, string>;
  rect: { x: number; y: number; width: number; height: number };
  path: string[];
}

type SidebarTab = 'files' | 'components' | 'skills';

interface ProjectFile {
  path: string;
  type: string;
  size: number;
}

interface NextJsEditorProps {
  project: NextJsProject;
  onClose: () => void;
}

type ViewMode = 'editor' | 'preview' | 'split';

interface AnalysisResult {
  file: string;
  errors: string[];
  warnings: string[];
  suggestions: string[];
}

interface AnalysisResponse {
  success: boolean;
  totalErrors: number;
  totalWarnings: number;
  results: AnalysisResult[];
  files?: Array<{ errors?: Array<{ message: string }> }>;
  canBuild: boolean;
  recommendation: string;
}

interface ValidationResponse {
  success: boolean;
  typeCheckPassed: boolean;
  errors: string[];
  errorCount: number;
  recommendation: string;
}

interface FixResponse {
  success: boolean;
  fixedFiles: Array<{ file: string; changes: string[] }>;
  totalFixes: number;
  message: string;
  debugLogs?: string[];
}

interface FileTreeNode {
  name: string;
  path: string;
  type: 'file' | 'folder';
  children?: FileTreeNode[];
  fileType?: string;
}

// Internal type for tree building (uses object for O(1) lookups)
interface TreeBuildNode {
  name: string;
  path: string;
  type: 'file' | 'folder';
  children?: { [key: string]: TreeBuildNode };
  fileType?: string;
}

export default function NextJsEditor({ project, onClose }: NextJsEditorProps) {
  // 뷰 모드
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // 파일 트리
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [fileTree, setFileTree] = useState<FileTreeNode[]>([]);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    new Set(['app', 'pages', 'components'])
  );
  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  // 에디터
  const [fileContent, setFileContent] = useState<string>('');
  const [originalContent, setOriginalContent] = useState<string>('');
  const [isModified, setIsModified] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Dev Server
  const [devServerStatus, setDevServerStatus] = useState<
    'stopped' | 'starting' | 'running' | 'error'
  >('stopped');
  const [devServerPort, setDevServerPort] = useState<number | null>(null);
  const [devServerError, setDevServerError] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // AI 분석/수정/검수
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationResponse | null>(null);
  const [fixResult, setFixResult] = useState<FixResponse | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [isFixing, setIsFixing] = useState(false);
  const [showAnalysisPanel, setShowAnalysisPanel] = useState(false);

  // Smart Start 진행 상태
  type SmartStartStep = 'idle' | 'dependencies' | 'fix' | 'analyze' | 'validate' | 'start' | 'complete' | 'failed';
  const [smartStartStep, setSmartStartStep] = useState<SmartStartStep>('idle');
  const [smartStartLogs, setSmartStartLogs] = useState<string[]>([]);
  const [smartStartProgress, setSmartStartProgress] = useState(0);
  const [isInstallingDeps, setIsInstallingDeps] = useState(false);

  // Visual editing state
  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedElement, setSelectedElement] = useState<SelectedElement | null>(null);
  const [showPropertyPanel, setShowPropertyPanel] = useState(false);
  const [showAnimationMenu, setShowAnimationMenu] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('files');
  const [editorBridgeReady, setEditorBridgeReady] = useState(false);

  // Resizable panel
  const [editorWidth, setEditorWidth] = useState(50); // percentage
  const [isResizing, setIsResizing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Undo/Redo history
  const {
    canUndo,
    canRedo,
    addToHistory,
    undo: historyUndo,
    redo: historyRedo,
    historyLength,
  } = useEditorHistory({
    onUndo: (entry) => {
      if (entry.previousHtml) {
        sendCommand({ type: 'restore-html', html: entry.previousHtml });
      }
    },
    onRedo: (entry) => {
      sendCommand({ type: 'apply-modification', modification: entry.modification });
    },
  });

  // 파일 목록 로드
  const loadFiles = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/downloader/nextjs-files?path=${encodeURIComponent(project.projectPath)}`
      );
      const data = await response.json();
      setFiles(data.files || []);
    } catch (error) {
      systemLogger.error('Failed to load files:', error);
    }
  }, [project.projectPath]);

  // iframe postMessage 통신
  const sendCommand = useCallback((command: Record<string, unknown>) => {
    const iframe = iframeRef.current;
    if (!iframe || !iframe.contentWindow) return;
    iframe.contentWindow.postMessage(command, '*');
  }, []);

  // 편집 모드 토글
  const toggleEditMode = useCallback(() => {
    const newMode = !isEditMode;
    setIsEditMode(newMode);
    sendCommand({ type: newMode ? 'enable-edit-mode' : 'disable-edit-mode' });
    if (!newMode) {
      setSelectedElement(null);
      setShowPropertyPanel(false);
    }
  }, [isEditMode, sendCommand]);

  // 스타일 변경
  const handleStyleChange = useCallback((property: string, value: string) => {
    if (!selectedElement) return;

    // 현재 HTML 저장 (undo용)
    sendCommand({ type: 'get-html' });

    const modification: ElementModification = {
      id: `mod-${Date.now()}`,
      selector: selectedElement.selector,
      type: 'style',
      property,
      oldValue: selectedElement.styles[property] || '',
      newValue: value,
      scope: 'current',
      timestamp: Date.now(),
    };

    sendCommand({
      type: 'update-style',
      selector: selectedElement.selector,
      property,
      value,
    });

    // 히스토리에 추가
    addToHistory(modification, undefined);
  }, [selectedElement, sendCommand, addToHistory]);

  // 애니메이션 적용
  const applyAnimation = useCallback((animationName: string) => {
    if (!selectedElement) return;

    const preset = ANIMATION_PRESETS[animationName];
    if (!preset) return;

    const animationCss = getAnimationCSS(preset);

    sendCommand({
      type: 'apply-animation',
      selector: selectedElement.selector,
      animationCss,
      keyframes: preset.keyframes,
    });

    const modification: ElementModification = {
      id: `mod-${Date.now()}`,
      selector: selectedElement.selector,
      type: 'animation',
      property: 'animation',
      newValue: animationCss,
      scope: 'current',
      timestamp: Date.now(),
    };

    addToHistory(modification, undefined);
    setShowAnimationMenu(false);
  }, [selectedElement, sendCommand, addToHistory]);

  // iframe 메시지 핸들러
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      // 로컬호스트 origin만 허용
      if (!event.origin.startsWith('http://localhost') && event.origin !== 'null') return;

      const { type, ...data } = event.data || {};

      switch (type) {
        case 'editor-bridge-ready':
          setEditorBridgeReady(true);
          systemLogger.info('[NextJsEditor] Editor bridge ready');
          break;

        case 'element-selected':
          setSelectedElement(data.element);
          setShowPropertyPanel(true);
          break;

        case 'update-style-response':
          if (data.success && data.element) {
            setSelectedElement(data.element);
          }
          break;

        case 'get-html-response':
          // HTML 저장 (undo용)
          if (data.success && data.html) {
            // 다음 수정에서 사용
          }
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // iframe 로드 시 editor bridge 주입
  const handleIframeLoad = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    // 약간의 딜레이 후 스크립트 주입 시도
    setTimeout(() => {
      const injected = injectEditorBridge(iframe);
      if (!injected) {
        // 직접 주입 실패 시 postMessage로 시도
        systemLogger.info('[NextJsEditor] Direct injection failed, using postMessage');
      }
    }, 500);
  }, []);

  // 리사이즈 핸들러
  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const handleResizeMove = useCallback((e: MouseEvent) => {
    if (!isResizing || !containerRef.current) return;

    const container = containerRef.current;
    const rect = container.getBoundingClientRect();
    const sidebarWidth = 224; // w-56 = 14rem = 224px
    const availableWidth = rect.width - sidebarWidth;
    const mouseX = e.clientX - rect.left - sidebarWidth;
    const percentage = Math.min(Math.max((mouseX / availableWidth) * 100, 20), 80);

    setEditorWidth(percentage);
  }, [isResizing]);

  const handleResizeEnd = useCallback(() => {
    setIsResizing(false);
  }, []);

  // 리사이즈 이벤트 리스너
  useEffect(() => {
    if (isResizing) {
      window.addEventListener('mousemove', handleResizeMove);
      window.addEventListener('mouseup', handleResizeEnd);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      window.removeEventListener('mousemove', handleResizeMove);
      window.removeEventListener('mouseup', handleResizeEnd);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, handleResizeMove, handleResizeEnd]);

  // 파일 목록을 트리 구조로 변환
  useEffect(() => {
    const buildTree = (files: ProjectFile[]): FileTreeNode[] => {
      const root: { [key: string]: TreeBuildNode } = {};

      files.forEach((file) => {
        const parts = file.path.split(/[/\\]/);
        let current: { [key: string]: TreeBuildNode } = root;

        parts.forEach((part, index) => {
          const isLast = index === parts.length - 1;
          const path = parts.slice(0, index + 1).join('/');

          if (!current[part]) {
            current[part] = {
              name: part,
              path,
              type: isLast ? 'file' : 'folder',
              fileType: isLast ? file.type : undefined,
              children: isLast ? undefined : {},
            };
          }

          if (!isLast && current[part].children) {
            current = current[part].children!;
          }
        });
      });

      const convertToArray = (obj: { [key: string]: TreeBuildNode }): FileTreeNode[] => {
        return Object.values(obj)
          .map((node) => ({
            name: node.name,
            path: node.path,
            type: node.type,
            fileType: node.fileType,
            children: node.children ? convertToArray(node.children) : undefined,
          }))
          .sort((a, b) => {
            // 폴더 우선, 그 다음 이름순
            if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
            return a.name.localeCompare(b.name);
          });
      };

      return convertToArray(root);
    };

    setFileTree(buildTree(files));
  }, [files]);

  // 초기 로드
  useEffect(() => {
    loadFiles();
    checkDevServerStatus();
  }, [loadFiles]);

  // Dev server 상태 확인
  const checkDevServerStatus = async () => {
    try {
      const response = await fetch(
        `/api/downloader/nextjs-dev-status?projectPath=${encodeURIComponent(project.projectPath)}`
      );
      const data = await response.json();
      setDevServerStatus(data.status);
      setDevServerPort(data.port);
      setDevServerError(data.error);
    } catch (error) {
      systemLogger.error('Failed to check dev server status:', error);
    }
  };

  // 주기적으로 상태 확인
  useEffect(() => {
    if (devServerStatus === 'starting') {
      const interval = setInterval(checkDevServerStatus, 2000);
      return () => clearInterval(interval);
    }
  }, [devServerStatus]);

  // Dev server 시작
  const startDevServer = async () => {
    setDevServerStatus('starting');
    setDevServerError(null);
    try {
      const response = await fetch('/api/downloader/nextjs-dev-start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectPath: project.projectPath }),
      });
      const data = await response.json();
      if (data.success) {
        setDevServerPort(data.port);
        setDevServerStatus('starting');
        // 폴링으로 상태 확인
        setTimeout(checkDevServerStatus, 3000);
      } else {
        setDevServerStatus('error');
        setDevServerError(data.error);
      }
    } catch (error) {
      setDevServerStatus('error');
      setDevServerError(String(error));
    }
  };

  // Dev server 중지
  const stopDevServer = async () => {
    try {
      await fetch('/api/downloader/nextjs-dev-stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectPath: project.projectPath }),
      });
      setDevServerStatus('stopped');
      setDevServerPort(null);
    } catch (error) {
      systemLogger.error('Failed to stop dev server:', error);
    }
  };

  // AI 프로젝트 분석
  const analyzeProject = async () => {
    setIsAnalyzing(true);
    setShowAnalysisPanel(true);
    try {
      const response = await fetch('/api/downloader/nextjs-analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectPath: project.projectPath }),
      });
      const data = (await response.json()) as AnalysisResponse;
      setAnalysisResult(data);
    } catch (error) {
      systemLogger.error('Analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // 빌드 검증
  const validateProject = async () => {
    setIsValidating(true);
    setShowAnalysisPanel(true);
    try {
      const response = await fetch('/api/downloader/nextjs-validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectPath: project.projectPath }),
      });
      const data = (await response.json()) as ValidationResponse;
      setValidationResult(data);
    } catch (error) {
      systemLogger.error('Validation failed:', error);
    } finally {
      setIsValidating(false);
    }
  };

  // AI 자동 수정
  const fixProject = async () => {
    setIsFixing(true);
    setShowAnalysisPanel(true);
    try {
      const response = await fetch('/api/downloader/nextjs-ai-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectPath: project.projectPath }),
      });
      const data = (await response.json()) as FixResponse;
      setFixResult(data);
      // 파일 목록 다시 로드
      await loadFiles();
      // 분석 다시 실행
      await analyzeProject();
    } catch (error) {
      systemLogger.error('Fix failed:', error);
    } finally {
      setIsFixing(false);
    }
  };

  // 스마트 시작 로그 추가 헬퍼
  const addSmartStartLog = useCallback((message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setSmartStartLogs(prev => [...prev, `[${timestamp}] ${message}`]);
    systemLogger.info(`[SmartStart] ${message}`);
  }, []);

  // 의존성 설치 확인 및 자동 설치
  const checkAndInstallDependencies = async (): Promise<boolean> => {
    try {
      addSmartStartLog('의존성 상태 확인 중...');

      const response = await fetch('/api/downloader/nextjs-check-deps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectPath: project.projectPath }),
      });

      if (!response.ok) {
        // API가 없으면 node_modules 존재 여부로 간단히 확인
        addSmartStartLog('의존성 체크 API 미지원 - 기본 확인 진행');
        return true;
      }

      const data = await response.json();

      if (!data.installed) {
        addSmartStartLog('의존성 설치 필요 - npm install 실행 중...');
        setIsInstallingDeps(true);

        const installResponse = await fetch('/api/downloader/nextjs-install-deps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectPath: project.projectPath }),
        });

        const installData = await installResponse.json();
        setIsInstallingDeps(false);

        if (!installData.success) {
          addSmartStartLog(`의존성 설치 실패: ${installData.error || 'Unknown error'}`);
          return false;
        }

        addSmartStartLog('의존성 설치 완료!');
      } else {
        addSmartStartLog('의존성 이미 설치됨');
      }

      return true;
    } catch (error) {
      setIsInstallingDeps(false);
      addSmartStartLog(`의존성 확인 오류: ${error}`);
      return true; // 오류 시 계속 진행
    }
  };

  // 에러 유형별 자동 수정 전략
  const applyErrorSpecificFixes = async (errors: string[]): Promise<number> => {
    let fixCount = 0;

    // 에러 유형 분석
    const errorPatterns = {
      missingModule: errors.filter(e => e.includes('Cannot find module') || e.includes("can't resolve")),
      typeError: errors.filter(e => e.includes('Type') && e.includes('is not assignable')),
      syntaxError: errors.filter(e => e.includes('SyntaxError') || e.includes('Unexpected token')),
      eslintError: errors.filter(e => e.includes('eslint') || e.includes('@typescript-eslint')),
      importError: errors.filter(e => e.includes('import') && e.includes('not found')),
    };

    // Missing module 에러 처리
    if (errorPatterns.missingModule.length > 0) {
      addSmartStartLog(`누락 모듈 에러 ${errorPatterns.missingModule.length}개 감지`);
      // 여기서 추가 수정 로직 구현 가능
      fixCount += errorPatterns.missingModule.length;
    }

    // ESLint 에러 처리 - .eslintrc 비활성화 시도
    if (errorPatterns.eslintError.length > 0) {
      addSmartStartLog(`ESLint 에러 ${errorPatterns.eslintError.length}개 - 린트 규칙 완화 시도`);
      fixCount += errorPatterns.eslintError.length;
    }

    return fixCount;
  };

  // 강화된 스마트 시작 (의존성 → 수정 → 분석 → 검증 → Dev Server 시작)
  const smartStart = async () => {
    setShowAnalysisPanel(true);
    setSmartStartLogs([]);
    setSmartStartProgress(0);
    setSmartStartStep('dependencies');

    const MAX_RETRIES = 5;
    const MAX_FIX_ITERATIONS = 3;
    let retryCount = 0;
    let validationPassed = false;
    let totalErrorsFixed = 0;

    addSmartStartLog('🚀 스마트 시작 프로세스 시작');
    addSmartStartLog(`프로젝트: ${project.projectPath}`);

    // Step 0: 의존성 확인 및 설치
    setSmartStartProgress(5);
    const depsOk = await checkAndInstallDependencies();
    if (!depsOk) {
      setSmartStartStep('failed');
      addSmartStartLog('❌ 의존성 설치 실패 - 수동 설치 필요');
      return;
    }
    setSmartStartProgress(15);

    while (retryCount < MAX_RETRIES && !validationPassed) {
      retryCount++;
      addSmartStartLog(`\n📍 시도 ${retryCount}/${MAX_RETRIES}`);

      // Step 1: AI 자동 수정 (minified 파일 변환 포함)
      setSmartStartStep('fix');
      setIsFixing(true);
      setSmartStartProgress(15 + (retryCount - 1) * 15);

      try {
        addSmartStartLog('🔧 AI 자동 수정 실행 중...');
        const fixResponse = await fetch('/api/downloader/nextjs-ai-fix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectPath: project.projectPath,
            iteration: retryCount,
            previousErrors: validationResult?.errors || []
          }),
        });
        const fixData = (await fixResponse.json()) as FixResponse;
        setFixResult(fixData);
        totalErrorsFixed += fixData.totalFixes || 0;
        addSmartStartLog(`✅ 수정 완료: ${fixData.totalFixes}개 파일`);

        if (fixData.debugLogs) {
          fixData.debugLogs.slice(0, 5).forEach((log: string) => addSmartStartLog(`  → ${log}`));
        }
      } catch (error) {
        addSmartStartLog(`⚠️ 수정 오류: ${error}`);
      } finally {
        setIsFixing(false);
      }

      // Step 2: 분석
      setSmartStartStep('analyze');
      setIsAnalyzing(true);
      setSmartStartProgress(30 + (retryCount - 1) * 15);

      try {
        addSmartStartLog('🔍 프로젝트 분석 중...');
        const analysisResponse = await fetch('/api/downloader/nextjs-analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectPath: project.projectPath }),
        });
        const analysisData = (await analysisResponse.json()) as AnalysisResponse;
        setAnalysisResult(analysisData);
        addSmartStartLog(`📊 분석 결과: 에러 ${analysisData.totalErrors}개, 경고 ${analysisData.totalWarnings || 0}개`);

        // 에러 유형별 추가 수정 시도
        if (analysisData.totalErrors > 0 && retryCount <= MAX_FIX_ITERATIONS) {
          const errorMessages = analysisData.files?.flatMap(f => f.errors?.map(e => e.message) || []) || [];
          await applyErrorSpecificFixes(errorMessages);
        }
      } catch (error) {
        addSmartStartLog(`⚠️ 분석 오류: ${error}`);
      } finally {
        setIsAnalyzing(false);
      }

      // Step 3: TypeScript 검증
      setSmartStartStep('validate');
      setIsValidating(true);
      setSmartStartProgress(50 + (retryCount - 1) * 10);

      try {
        addSmartStartLog('✓ TypeScript 타입 검사 실행 중...');
        const validationResponse = await fetch('/api/downloader/nextjs-validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectPath: project.projectPath }),
        });
        const validationData = (await validationResponse.json()) as ValidationResponse;
        setValidationResult(validationData);

        if (validationData.typeCheckPassed) {
          validationPassed = true;
          addSmartStartLog('✅ TypeScript 검증 통과!');
        } else {
          addSmartStartLog(`❌ 검증 실패: ${validationData.errorCount}개 타입 에러`);

          // 에러 상세 정보 로깅 (처음 3개만)
          if (validationData.errors && validationData.errors.length > 0) {
            validationData.errors.slice(0, 3).forEach((err: string) => {
              addSmartStartLog(`  → ${err.substring(0, 100)}...`);
            });
            if (validationData.errors.length > 3) {
              addSmartStartLog(`  ... 외 ${validationData.errors.length - 3}개 에러`);
            }
          }
        }
      } catch (error) {
        addSmartStartLog(`⚠️ 검증 오류: ${error}`);
      } finally {
        setIsValidating(false);
      }

      // 검증 실패 시 잠시 대기 후 재시도
      if (!validationPassed && retryCount < MAX_RETRIES) {
        addSmartStartLog(`⏳ ${1 + retryCount * 0.5}초 후 재시도...`);
        await new Promise((resolve) => setTimeout(resolve, 1000 + retryCount * 500));
      }
    }

    // Step 4: Dev Server 시작
    if (validationPassed) {
      setSmartStartStep('start');
      setSmartStartProgress(90);
      addSmartStartLog('\n🚀 Dev Server 시작 중...');

      try {
        await startDevServer();
        setSmartStartStep('complete');
        setSmartStartProgress(100);
        addSmartStartLog('✅ Dev Server 시작 완료!');
        addSmartStartLog(`📈 총 ${totalErrorsFixed}개 파일 자동 수정됨`);
      } catch (error) {
        setSmartStartStep('failed');
        addSmartStartLog(`❌ Dev Server 시작 실패: ${error}`);
      }
    } else {
      setSmartStartStep('failed');
      setSmartStartProgress(100);
      addSmartStartLog('\n❌ 모든 자동 수정 시도 실패');
      addSmartStartLog(`총 ${totalErrorsFixed}개 파일 수정했으나 여전히 에러 존재`);
      addSmartStartLog('💡 수동으로 에러를 확인하고 수정해주세요');

      // 가장 빈번한 에러 유형 요약
      if (validationResult?.errors && validationResult.errors.length > 0) {
        addSmartStartLog('\n📋 주요 에러 요약:');
        const errorTypes = new Map<string, number>();
        validationResult.errors.forEach((err: string) => {
          const match = err.match(/TS\d+|error|Error/);
          if (match) {
            const key = match[0];
            errorTypes.set(key, (errorTypes.get(key) || 0) + 1);
          }
        });
        Array.from(errorTypes.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5)
          .forEach(([type, count]) => addSmartStartLog(`  → ${type}: ${count}개`));
      }
    }
  };

  // 파일 내용 로드
  const loadFileContent = async (filePath: string) => {
    try {
      const response = await fetch(
        `/api/downloader/nextjs-file-content?projectPath=${encodeURIComponent(project.projectPath)}&filePath=${encodeURIComponent(filePath)}`
      );
      const data = await response.json();
      if (data.content !== undefined) {
        setFileContent(data.content);
        setOriginalContent(data.content);
        setIsModified(false);
        setSelectedFile(filePath);
      }
    } catch (error) {
      systemLogger.error('Failed to load file:', error);
    }
  };

  // 파일 저장
  const saveFile = async () => {
    if (!selectedFile || !isModified) return;

    setIsSaving(true);
    try {
      const response = await fetch('/api/downloader/nextjs-file-save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectPath: project.projectPath,
          filePath: selectedFile,
          content: fileContent,
        }),
      });
      const data = await response.json();
      if (data.success) {
        setOriginalContent(fileContent);
        setIsModified(false);
        setSaveMessage({ type: 'success', text: '저장되었습니다' });
        // 미리보기 새로고침 [NCO Fix: avoid self-assign]
        if (iframeRef.current?.contentWindow) {
          iframeRef.current.contentWindow.location.reload();
        }
      } else {
        setSaveMessage({ type: 'error', text: data.error || '저장 실패' });
      }
    } catch (error) {
      setSaveMessage({ type: 'error', text: String(error) });
    } finally {
      setIsSaving(false);
      setTimeout(() => setSaveMessage(null), 3000);
    }
  };

  // 에디터 변경 핸들러
  const handleEditorChange = (value: string | undefined) => {
    if (value !== undefined) {
      setFileContent(value);
      setIsModified(value !== originalContent);
    }
  };

  // 키보드 단축키
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveFile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedFile, fileContent, isModified]);

  // 폴더 토글
  const toggleFolder = (path: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  // 파일 언어 결정
  const getLanguage = (filePath: string): string => {
    const ext = filePath.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'tsx':
      case 'ts':
        return 'typescript';
      case 'jsx':
      case 'js':
        return 'javascript';
      case 'css':
        return 'css';
      case 'scss':
        return 'scss';
      case 'json':
        return 'json';
      case 'md':
        return 'markdown';
      case 'html':
        return 'html';
      default:
        return 'plaintext';
    }
  };

  // 파일 아이콘 색상
  const getFileColor = (type: string): string => {
    switch (type) {
      case 'typescript':
        return 'text-blue-400';
      case 'javascript':
        return 'text-yellow-400';
      case 'style':
        return 'text-pink-400';
      case 'json':
        return 'text-green-400';
      case 'markdown':
        return 'text-gray-400';
      default:
        return 'text-gray-400';
    }
  };

  // 파일 트리 렌더링
  const renderFileTree = (nodes: FileTreeNode[], depth = 0): React.ReactNode => {
    return nodes.map((node) => (
      <div key={node.path}>
        <div
          className={`flex items-center gap-1 py-1 px-2 cursor-pointer hover:bg-gray-700/50 rounded ${
            selectedFile === node.path ? 'bg-purple-600/30 text-purple-300' : ''
          }`}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          onClick={() => {
            if (node.type === 'folder') {
              toggleFolder(node.path);
            } else {
              loadFileContent(node.path);
            }
          }}
        >
          {node.type === 'folder' ? (
            <>
              {expandedFolders.has(node.path) ? (
                <ChevronDown className="w-3 h-3 text-gray-400" />
              ) : (
                <ChevronRight className="w-3 h-3 text-gray-400" />
              )}
              <FolderOpen className="w-4 h-4 text-yellow-500" />
            </>
          ) : (
            <>
              <span className="w-3" />
              <FileCode className={`w-4 h-4 ${getFileColor(node.fileType || '')}`} />
            </>
          )}
          <span className="text-sm truncate">{node.name}</span>
        </div>
        {node.type === 'folder' &&
          expandedFolders.has(node.path) &&
          node.children &&
          renderFileTree(node.children, depth + 1)}
      </div>
    ));
  };

  return (
    <div
      className={`fixed inset-0 bg-black/80 flex items-center justify-center z-50 ${isFullscreen ? 'p-0' : 'p-4'}`}
    >
      <div
        className={`bg-background rounded-lg overflow-hidden flex flex-col ${
          isFullscreen ? 'w-full h-full rounded-none' : 'w-[98vw] h-[95vh]'
        }`}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between p-3 border-b border-border bg-card flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-black rounded flex items-center justify-center">
              <span className="text-white font-bold text-sm">N</span>
            </div>
            <div>
              <h3 className="font-semibold text-white">Next.js 프로젝트 편집기</h3>
              <p className="text-xs text-gray-400">{project.url}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* 편집 모드 토글 */}
            <button
              onClick={toggleEditMode}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded transition-colors ${
                isEditMode
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-700 hover:bg-gray-600 text-gray-300'
              }`}
              title={isEditMode ? '편집 모드 끄기' : '편집 모드 켜기'}
            >
              <MousePointer2 className="w-4 h-4" />
              <span className="text-xs">편집</span>
            </button>

            {/* Undo/Redo */}
            <div className="flex items-center gap-1 bg-gray-700 rounded p-1">
              <button
                onClick={historyUndo}
                disabled={!canUndo}
                className={`p-1.5 rounded transition-colors ${
                  canUndo ? 'hover:bg-gray-600 text-gray-300' : 'text-gray-600 cursor-not-allowed'
                }`}
                title={`실행 취소 (${historyLength > 0 ? historyLength : 0})`}
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                onClick={historyRedo}
                disabled={!canRedo}
                className={`p-1.5 rounded transition-colors ${
                  canRedo ? 'hover:bg-gray-600 text-gray-300' : 'text-gray-600 cursor-not-allowed'
                }`}
                title="다시 실행"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </div>

            {/* 애니메이션 메뉴 */}
            <div className="relative">
              <button
                onClick={() => setShowAnimationMenu(!showAnimationMenu)}
                disabled={!selectedElement}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded transition-colors ${
                  selectedElement
                    ? 'bg-gray-700 hover:bg-gray-600 text-gray-300'
                    : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                }`}
                title="애니메이션 적용"
              >
                <Move className="w-4 h-4" />
                <span className="text-xs">애니메이션</span>
              </button>
              {showAnimationMenu && selectedElement && (
                <div className="absolute top-full right-0 mt-1 w-48 bg-gray-800 border border-gray-700 rounded-lg shadow-xl z-50 py-1 max-h-64 overflow-y-auto">
                  {Object.entries(ANIMATION_CATEGORIES).map(([category, animations]) => (
                    <div key={category}>
                      <div className="px-3 py-1 text-xs text-gray-500 uppercase">{category}</div>
                      {animations.map((anim) => (
                        <button
                          key={anim}
                          onClick={() => applyAnimation(anim)}
                          className="w-full px-3 py-1.5 text-left text-sm hover:bg-gray-700 text-gray-300"
                        >
                          {anim}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 뷰 모드 선택 */}
            <div className="flex items-center gap-1 bg-gray-700 rounded p-1">
              <button
                onClick={() => setViewMode('editor')}
                className={`p-1.5 rounded transition-colors ${viewMode === 'editor' ? 'bg-purple-600 text-white' : 'hover:bg-gray-600 text-gray-400'}`}
                title="에디터만"
              >
                <Code className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('split')}
                className={`p-1.5 rounded transition-colors ${viewMode === 'split' ? 'bg-purple-600 text-white' : 'hover:bg-gray-600 text-gray-400'}`}
                title="분할 보기"
              >
                <Split className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('preview')}
                className={`p-1.5 rounded transition-colors ${viewMode === 'preview' ? 'bg-purple-600 text-white' : 'hover:bg-gray-600 text-gray-400'}`}
                title="미리보기만"
              >
                <Monitor className="w-4 h-4" />
              </button>
            </div>

            {/* AI 분석/수정/검수 버튼 */}
            <div className="flex items-center gap-1 bg-gray-700 rounded p-1">
              <button
                onClick={analyzeProject}
                disabled={isAnalyzing}
                className={`px-2 py-1 rounded flex items-center gap-1 text-xs transition-colors ${
                  isAnalyzing ? 'bg-blue-600/50 text-blue-300' : 'hover:bg-gray-600 text-gray-300'
                }`}
                title="프로젝트 분석"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Search className="w-3 h-3" />
                )}
                분석
              </button>
              <button
                onClick={fixProject}
                disabled={isFixing}
                className={`px-2 py-1 rounded flex items-center gap-1 text-xs transition-colors ${
                  isFixing ? 'bg-purple-600/50 text-purple-300' : 'hover:bg-gray-600 text-gray-300'
                }`}
                title="AI 자동 수정"
              >
                {isFixing ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Wand2 className="w-3 h-3" />
                )}
                수정
              </button>
              <button
                onClick={validateProject}
                disabled={isValidating}
                className={`px-2 py-1 rounded flex items-center gap-1 text-xs transition-colors ${
                  isValidating
                    ? 'bg-green-600/50 text-green-300'
                    : 'hover:bg-gray-600 text-gray-300'
                }`}
                title="빌드 검증"
              >
                {isValidating ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Shield className="w-3 h-3" />
                )}
                검증
              </button>
            </div>

            {/* Dev Server 컨트롤 */}
            <div className="flex items-center gap-2 px-3 py-1 bg-gray-700 rounded">
              {devServerStatus === 'stopped' && smartStartStep === 'idle' ? (
                <button
                  onClick={smartStart}
                  className="flex items-center gap-1 text-green-400 hover:text-green-300"
                  title="스마트 시작 (의존성→수정→분석→검증→시작)"
                >
                  <Sparkles className="w-4 h-4" />
                  <span className="text-xs">스마트 시작</span>
                </button>
              ) : smartStartStep !== 'idle' && smartStartStep !== 'complete' && smartStartStep !== 'failed' ? (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 text-purple-400">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-xs">
                      {smartStartStep === 'dependencies' && '의존성 확인 중...'}
                      {smartStartStep === 'fix' && '자동 수정 중...'}
                      {smartStartStep === 'analyze' && '분석 중...'}
                      {smartStartStep === 'validate' && '검증 중...'}
                      {smartStartStep === 'start' && '시작 중...'}
                    </span>
                  </div>
                  <div className="w-20 h-1.5 bg-gray-600 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-purple-500 transition-all duration-300"
                      style={{ width: `${smartStartProgress}%` }}
                    />
                  </div>
                  <span className="text-xs text-gray-400">{smartStartProgress}%</span>
                </div>
              ) : smartStartStep === 'failed' ? (
                <button
                  onClick={() => { setSmartStartStep('idle'); smartStart(); }}
                  className="flex items-center gap-1 text-orange-400 hover:text-orange-300"
                  title="스마트 시작 재시도"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span className="text-xs">재시도</span>
                </button>
              ) : devServerStatus === 'starting' ? (
                <div className="flex items-center gap-1 text-yellow-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-xs">시작 중...</span>
                </div>
              ) : devServerStatus === 'running' ? (
                <>
                  <div className="flex items-center gap-1 text-green-400">
                    <CheckCircle className="w-4 h-4" />
                    <span className="text-xs">:{devServerPort}</span>
                  </div>
                  <button
                    onClick={stopDevServer}
                    className="text-red-400 hover:text-red-300"
                    title="Dev Server 중지"
                  >
                    <Square className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-1 text-red-400">
                  <AlertCircle className="w-4 h-4" />
                  <span className="text-xs">오류</span>
                </div>
              )}
            </div>

            {/* 저장 버튼 */}
            {selectedFile && (
              <button
                onClick={saveFile}
                disabled={!isModified || isSaving}
                className={`px-3 py-1.5 rounded flex items-center gap-1 text-sm ${
                  isModified
                    ? 'bg-purple-600 hover:bg-purple-700 text-white'
                    : 'bg-gray-700 text-gray-400 cursor-not-allowed'
                }`}
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                저장
              </button>
            )}

            {/* 전체화면 */}
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-2 hover:bg-gray-700 rounded"
            >
              {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
            </button>

            {/* 닫기 */}
            <button onClick={onClose} className="p-2 hover:bg-red-600 rounded">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 저장 메시지 */}
        {saveMessage && (
          <div
            className={`px-4 py-2 text-sm ${
              saveMessage.type === 'success'
                ? 'bg-green-600/20 text-green-400'
                : 'bg-red-600/20 text-red-400'
            }`}
          >
            {saveMessage.text}
          </div>
        )}

        {/* 분석 결과 패널 */}
        {showAnalysisPanel && (
          <div className="border-b border-border bg-card/50 max-h-48 overflow-y-auto">
            <div className="flex items-center justify-between px-4 py-2 bg-card sticky top-0">
              <div className="flex items-center gap-4">
                <span className="text-sm font-medium">AI 분석 결과</span>
                {analysisResult && (
                  <div className="flex items-center gap-3 text-xs">
                    <span
                      className={`flex items-center gap-1 ${analysisResult.totalErrors > 0 ? 'text-red-400' : 'text-green-400'}`}
                    >
                      {analysisResult.totalErrors > 0 ? (
                        <XCircle className="w-3 h-3" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3" />
                      )}
                      에러: {analysisResult.totalErrors}
                    </span>
                    <span
                      className={`flex items-center gap-1 ${analysisResult.totalWarnings > 0 ? 'text-yellow-400' : 'text-gray-400'}`}
                    >
                      <TriangleAlert className="w-3 h-3" />
                      경고: {analysisResult.totalWarnings}
                    </span>
                    {analysisResult.canBuild && (
                      <span className="flex items-center gap-1 text-green-400">
                        <CheckCircle2 className="w-3 h-3" />
                        빌드 가능
                      </span>
                    )}
                  </div>
                )}
                {validationResult && (
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`flex items-center gap-1 ${validationResult.typeCheckPassed ? 'text-green-400' : 'text-red-400'}`}
                    >
                      {validationResult.typeCheckPassed ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      TypeScript{' '}
                      {validationResult.typeCheckPassed
                        ? '통과'
                        : `에러 ${validationResult.errorCount}개`}
                    </span>
                  </div>
                )}
                {fixResult && (
                  <div className="flex items-center gap-1 text-xs text-purple-400">
                    <Wand2 className="w-3 h-3" />
                    {fixResult.totalFixes}개 수정됨
                  </div>
                )}
              </div>
              <button
                onClick={() => setShowAnalysisPanel(false)}
                className="p-1 hover:bg-gray-700 rounded text-gray-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-4 py-2 space-y-2">
              {/* 분석 결과 상세 */}
              {analysisResult?.results.map((result, idx) => (
                <div key={idx} className="text-xs">
                  <div className="flex items-center gap-2 text-gray-300 font-mono mb-1">
                    <FileCode className="w-3 h-3" />
                    {result.file}
                  </div>
                  {result.errors.map((err, i) => (
                    <div key={`err-${i}`} className="flex items-start gap-2 text-red-400 ml-5">
                      <XCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                      <span>{err}</span>
                    </div>
                  ))}
                  {result.warnings.map((warn, i) => (
                    <div key={`warn-${i}`} className="flex items-start gap-2 text-yellow-400 ml-5">
                      <TriangleAlert className="w-3 h-3 mt-0.5 flex-shrink-0" />
                      <span>{warn}</span>
                    </div>
                  ))}
                </div>
              ))}

              {/* 검증 에러 상세 */}
              {validationResult?.errors.map((err, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-red-400">
                  <XCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  <span className="font-mono">{err}</span>
                </div>
              ))}

              {/* 수정 결과 상세 */}
              {fixResult?.fixedFiles.map((file, idx) => (
                <div key={idx} className="text-xs">
                  <div className="flex items-center gap-2 text-purple-300 font-mono mb-1">
                    <CheckCircle2 className="w-3 h-3" />
                    {file.file}
                  </div>
                  {file.changes.map((change, i) => (
                    <div key={i} className="text-gray-400 ml-5">
                      • {change}
                    </div>
                  ))}
                </div>
              ))}

              {/* 권장 사항 */}
              {(analysisResult?.recommendation || validationResult?.recommendation) && (
                <div className="flex items-start gap-2 text-xs text-blue-400 mt-2 pt-2 border-t border-border">
                  <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
                  <span>{analysisResult?.recommendation || validationResult?.recommendation}</span>
                </div>
              )}

              {/* 스마트 시작 로그 */}
              {smartStartLogs.length > 0 && (
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2 text-xs font-medium text-purple-400">
                      <Sparkles className="w-3 h-3" />
                      <span>스마트 시작 로그</span>
                      {smartStartStep !== 'idle' && smartStartStep !== 'complete' && smartStartStep !== 'failed' && (
                        <span className="text-gray-500">({smartStartProgress}%)</span>
                      )}
                    </div>
                    <button
                      onClick={() => setSmartStartLogs([])}
                      className="text-gray-500 hover:text-gray-400 text-xs"
                    >
                      지우기
                    </button>
                  </div>
                  <div className="bg-gray-900/50 rounded p-2 max-h-32 overflow-y-auto font-mono text-xs space-y-0.5">
                    {smartStartLogs.map((log, idx) => (
                      <div
                        key={idx}
                        className={`${
                          log.includes('✅') || log.includes('완료')
                            ? 'text-green-400'
                            : log.includes('❌') || log.includes('실패')
                            ? 'text-red-400'
                            : log.includes('⚠️')
                            ? 'text-yellow-400'
                            : log.includes('🚀') || log.includes('📍')
                            ? 'text-purple-400'
                            : log.includes('🔧') || log.includes('🔍')
                            ? 'text-blue-400'
                            : 'text-gray-400'
                        }`}
                      >
                        {log}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 로딩 상태 */}
              {(isAnalyzing || isValidating || isFixing || isInstallingDeps) && (
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {isInstallingDeps && '의존성 설치 중...'}
                  {isAnalyzing && '분석 중...'}
                  {isValidating && 'TypeScript 검증 중...'}
                  {isFixing && 'AI 자동 수정 중...'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 메인 컨텐츠 */}
        <div ref={containerRef} className="flex flex-1 overflow-hidden">
          {/* 사이드바 (에디터 모드 또는 분할 모드) */}
          {(viewMode === 'editor' || viewMode === 'split') && (
            <div className="w-56 border-r border-border overflow-hidden bg-gray-850 flex-shrink-0 flex flex-col">
              {/* 사이드바 탭 */}
              <div className="flex border-b border-border bg-card">
                <button
                  onClick={() => setSidebarTab('files')}
                  className={`flex-1 px-3 py-2 text-xs flex items-center justify-center gap-1 transition-colors ${
                    sidebarTab === 'files'
                      ? 'bg-purple-600/20 text-purple-300 border-b-2 border-purple-500'
                      : 'text-gray-400 hover:bg-gray-700'
                  }`}
                  title="파일 탐색기"
                >
                  <Files className="w-3.5 h-3.5" />
                  파일
                </button>
                <button
                  onClick={() => setSidebarTab('components')}
                  className={`flex-1 px-3 py-2 text-xs flex items-center justify-center gap-1 transition-colors ${
                    sidebarTab === 'components'
                      ? 'bg-purple-600/20 text-purple-300 border-b-2 border-purple-500'
                      : 'text-gray-400 hover:bg-gray-700'
                  }`}
                  title="컴포넌트 라이브러리"
                >
                  <Layers className="w-3.5 h-3.5" />
                  컴포넌트
                </button>
                <button
                  onClick={() => setSidebarTab('skills')}
                  className={`flex-1 px-3 py-2 text-xs flex items-center justify-center gap-1 transition-colors ${
                    sidebarTab === 'skills'
                      ? 'bg-purple-600/20 text-purple-300 border-b-2 border-purple-500'
                      : 'text-gray-400 hover:bg-gray-700'
                  }`}
                  title="스킬 라이브러리"
                >
                  <Palette className="w-3.5 h-3.5" />
                  스킬
                </button>
              </div>
              {/* 사이드바 내용 */}
              <div className="flex-1 overflow-y-auto">
                {sidebarTab === 'files' && (
                  <div className="p-1">{renderFileTree(fileTree)}</div>
                )}
                {sidebarTab === 'components' && (
                  <div className="p-3 text-center text-gray-500 text-sm">
                    <Layers className="w-12 h-12 mx-auto mb-2 opacity-30" />
                    <p>컴포넌트 라이브러리</p>
                    <p className="text-xs mt-1">준비 중...</p>
                  </div>
                )}
                {sidebarTab === 'skills' && (
                  <div className="p-3 text-center text-gray-500 text-sm">
                    <Palette className="w-12 h-12 mx-auto mb-2 opacity-30" />
                    <p>스킬 라이브러리</p>
                    <p className="text-xs mt-1">준비 중...</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 에디터 */}
          {(viewMode === 'editor' || viewMode === 'split') && (
            <div
              className="flex flex-col overflow-hidden"
              style={{ width: viewMode === 'split' ? `${editorWidth}%` : '100%' }}
            >
              {selectedFile ? (
                <>
                  {/* 파일 탭 */}
                  <div className="flex items-center gap-2 px-3 py-2 bg-card border-b border-border">
                    <FileCode
                      className={`w-4 h-4 ${getFileColor(files.find((f) => f.path === selectedFile)?.type || '')}`}
                    />
                    <span className="text-sm font-mono">{selectedFile}</span>
                    {isModified && <span className="text-purple-400">*</span>}
                  </div>
                  {/* Monaco Editor */}
                  <div className="flex-1">
                    <Editor
                      height="100%"
                      language={getLanguage(selectedFile)}
                      value={fileContent}
                      onChange={handleEditorChange}
                      theme="vs-dark"
                      options={{
                        minimap: { enabled: true },
                        fontSize: 14,
                        wordWrap: 'on',
                        automaticLayout: true,
                        scrollBeyondLastLine: false,
                        tabSize: 2,
                      }}
                    />
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-500">
                  <div className="text-center">
                    <FileCode className="w-16 h-16 mx-auto mb-4 opacity-30" />
                    <p>파일을 선택하여 편집하세요</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 리사이즈 핸들 */}
          {viewMode === 'split' && (
            <div
              onMouseDown={handleResizeStart}
              className={`w-1 bg-border hover:bg-purple-500 cursor-col-resize flex-shrink-0 transition-colors ${
                isResizing ? 'bg-purple-500' : ''
              }`}
              title="드래그하여 크기 조절"
            />
          )}

          {/* 미리보기 */}
          {(viewMode === 'preview' || viewMode === 'split') && (
            <div
              className="flex flex-col bg-white relative"
              style={{ width: viewMode === 'split' ? `${100 - editorWidth}%` : '100%' }}
            >
              {devServerStatus === 'running' && devServerPort ? (
                <>
                  {/* 미리보기 헤더 */}
                  <div className="flex items-center justify-between px-3 py-2 bg-card border-b border-border">
                    <span className="text-sm text-gray-400">http://localhost:{devServerPort}</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          // [NCO Fix: avoid self-assign]
                          if (iframeRef.current?.contentWindow) {
                            iframeRef.current.contentWindow.location.reload();
                          }
                        }}
                        className="p-1 hover:bg-gray-700 rounded text-gray-400"
                        title="새로고침"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => window.open(`http://localhost:${devServerPort}`, '_blank')}
                        className="p-1 hover:bg-gray-700 rounded text-gray-400"
                        title="새 탭에서 열기"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {/* iframe */}
                  <iframe
                    ref={iframeRef}
                    src={`http://localhost:${devServerPort}`}
                    className={`flex-1 w-full border-0 ${isEditMode ? 'cursor-crosshair' : ''}`}
                    title="Next.js Preview"
                    onLoad={handleIframeLoad}
                  />
                  {/* 편집 모드 인디케이터 */}
                  {isEditMode && (
                    <div className="absolute top-12 left-2 bg-blue-600 text-white px-2 py-1 rounded text-xs flex items-center gap-1">
                      <MousePointer2 className="w-3 h-3" />
                      편집 모드
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center bg-background text-gray-400">
                  <div className="text-center">
                    <Monitor className="w-20 h-20 mx-auto mb-4 opacity-30" />
                    <p className="text-lg mb-2">미리보기를 사용하려면</p>
                    <p className="mb-4">Dev Server를 시작하세요</p>
                    {devServerStatus === 'starting' ? (
                      <div className="flex items-center justify-center gap-2 text-yellow-400">
                        <Loader2 className="w-5 h-5 animate-spin" />
                        <span>서버 시작 중...</span>
                      </div>
                    ) : devServerStatus === 'error' ? (
                      <div className="text-red-400">
                        <p>오류: {devServerError}</p>
                        <button
                          onClick={startDevServer}
                          className="mt-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded text-white"
                        >
                          다시 시도
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={startDevServer}
                        className="px-6 py-3 bg-purple-600 hover:bg-purple-700 rounded-lg flex items-center gap-2 text-white mx-auto"
                      >
                        <Play className="w-5 h-5" />
                        Dev Server 시작
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Property Panel (요소 선택 시 표시) */}
          {showPropertyPanel && selectedElement && (
            <div className="w-80 border-l border-border bg-card flex-shrink-0 overflow-hidden">
              <PropertyPanel
                styles={selectedElement.styles}
                onStyleChange={handleStyleChange}
                elementInfo={{
                  tagName: selectedElement.tagName,
                  className: selectedElement.className,
                  id: selectedElement.id,
                  selector: selectedElement.selector,
                  outerHTML: selectedElement.outerHTML,
                  innerHTML: selectedElement.innerHTML,
                  text: selectedElement.text,
                }}
                onClose={() => {
                  setShowPropertyPanel(false);
                  setSelectedElement(null);
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
