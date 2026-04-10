/**
 * VibePreview Component
 *
 * Live preview panel for OpenVibe Studio.
 * Shows the running application with device simulation.
 */

import { memo, useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  Eye,
  RefreshCw,
  ExternalLink,
  Smartphone,
  Tablet,
  Monitor,
  RotateCcw,
  Maximize2,
  Minimize2,
  Loader2,
  AlertCircle,
  Play,
  Square,
  MousePointer2,
  X,
  Star,
  Wrench,
  ChevronDown,
  GripVertical,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { injectVibeEditorBridge, sendToVibeEditorBridge } from '@/lib/vibe/vibe-editor-bridge';
import type { VibeElementInfo } from '@/stores/vibe-store';
import type { FileTreeNode } from '@/lib/vibe/webcontainer-hooks';
import { VibeFeedbackPanel, VibeFeedbackButton } from './VibeFeedbackPanel';
import { useVibeStore } from '@/stores/vibe-store';
import { Columns2, Crosshair } from 'lucide-react';
import { detectBreakpoint } from '@/lib/vibe/responsive-utils';

import { vibeLogger } from '@/lib/logger';
type DeviceCategory = 'mobile' | 'tablet' | 'desktop';

interface DeviceConfig {
  name: string;
  width: number;
  height: number;
  icon: typeof Monitor;
  category: DeviceCategory;
}

const DEVICES: Record<string, DeviceConfig> = {
  'iphone-se': { name: 'iPhone SE', width: 375, height: 667, icon: Smartphone, category: 'mobile' },
  'iphone-14': { name: 'iPhone 14', width: 390, height: 844, icon: Smartphone, category: 'mobile' },
  'iphone-14-pro-max': { name: 'iPhone 14 Pro Max', width: 430, height: 932, icon: Smartphone, category: 'mobile' },
  'galaxy-s23': { name: 'Galaxy S23', width: 360, height: 780, icon: Smartphone, category: 'mobile' },
  'ipad': { name: 'iPad', width: 768, height: 1024, icon: Tablet, category: 'tablet' },
  'ipad-pro': { name: 'iPad Pro 12.9"', width: 1024, height: 1366, icon: Tablet, category: 'tablet' },
  'laptop': { name: 'Laptop', width: 1366, height: 768, icon: Monitor, category: 'desktop' },
  'desktop': { name: 'Desktop', width: 1920, height: 1080, icon: Monitor, category: 'desktop' },
};

// Quick-access device keys for toolbar icons (one per category)
const QUICK_DEVICES: { key: string; category: DeviceCategory; icon: typeof Monitor }[] = [
  { key: 'desktop', category: 'desktop', icon: Monitor },
  { key: 'ipad', category: 'tablet', icon: Tablet },
  { key: 'iphone-14', category: 'mobile', icon: Smartphone },
];

// Group devices by category for dropdown
const DEVICE_GROUPS: { label: string; category: DeviceCategory; devices: [string, DeviceConfig][] }[] = [
  { label: '모바일', category: 'mobile', devices: Object.entries(DEVICES).filter(([, d]) => d.category === 'mobile') },
  { label: '태블릿', category: 'tablet', devices: Object.entries(DEVICES).filter(([, d]) => d.category === 'tablet') },
  { label: '데스크톱', category: 'desktop', devices: Object.entries(DEVICES).filter(([, d]) => d.category === 'desktop') },
];

interface VibePreviewProps {
  url: string | null;
  port: number | null;
  isLoading?: boolean;
  loadingStage?: string;
  loadingMessage?: string;
  isServerRunning?: boolean;
  error?: string | null;
  onRefresh?: () => void;
  onStart?: () => void;
  onStop?: () => void;
  // Element editing props
  isEditMode?: boolean;
  selectedElement?: VibeElementInfo | null;
  onEditModeChange?: (enabled: boolean) => void;
  onElementSelected?: (element: VibeElementInfo) => void;
  onElementHovered?: (element: VibeElementInfo | null) => void;
  onStyleUpdate?: (selector: string, property: string, value: string) => void;
  // Feedback props
  templateName?: string;
  generatedCode?: string;
  // Auto-fix props
  autoFixAvailable?: {
    missingFile: string;
    sourceFile: string;
    errorMessage: string;
  } | null;
  onAutoFix?: () => Promise<boolean>;
  // Auto-recovery callback - notifies external recovery system of iframe errors
  onPreviewError?: (errorMessage: string) => void;
  // Project state for component detection
  fileTree?: FileTreeNode[];
  openFiles?: Array<{ path: string; name: string; content?: string }>;
}

export const VibePreview = memo(function VibePreview({
  url,
  port,
  isLoading = false,
  loadingStage = '',
  loadingMessage = '',
  isServerRunning = false,
  error = null,
  onRefresh,
  onStart,
  onStop,
  isEditMode = false,
  selectedElement = null,
  onEditModeChange,
  onElementSelected,
  onElementHovered,
  onStyleUpdate,
  templateName = 'Generated Page',
  generatedCode = '',
  autoFixAvailable = null,
  onAutoFix,
  onPreviewError,
  fileTree = [],
  openFiles = []
}: VibePreviewProps) {
  const [device, setDevice] = useState<string>('desktop');
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isRotated, setIsRotated] = useState(false);
  const [isDualView, setIsDualView] = useState(false);
  const [isDrawingMode, setIsDrawingMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [iframeError, setIframeError] = useState<string | null>(null);
  const [isIframeLoaded, setIsIframeLoaded] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [showHmrIndicator, setShowHmrIndicator] = useState(false);
  const [bridgeReady, setBridgeReady] = useState(false);
  const [showDeviceDropdown, setShowDeviceDropdown] = useState(false);
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const [isDraggingResize, setIsDraggingResize] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const retryTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const MAX_RETRIES = 5;
  const RETRY_DELAY = 2000;
  const AUTO_RECOVERY_DELAY = 5000;
  const BLANK_SCREEN_TIMEOUT = 15000; // 15 seconds to detect blank screen (increased for npm install)
  const IFRAME_LOAD_TIMEOUT = 30000; // 30 seconds for iframe to load

  const [orphanComponent, setOrphanComponent] = useState<string | null>(null);
  const { updateFileContent } = useVibeStore();

  // Detect orphan components (created but not imported in App.tsx)
  useEffect(() => {
    if (!fileTree || fileTree.length === 0) return;

    // Find App.tsx or App.jsx
    const appFile = openFiles.find(f => f.path.endsWith('App.tsx') || f.path.endsWith('App.jsx'));

    if (!appFile) return;

    // Skip component detection - fileTree uses FileTreeNode type incompatible with VibeFile
    setOrphanComponent(null);
  }, [fileTree, openFiles]);

  const handleConnectComponent = useCallback(() => {
    if (!orphanComponent) return;

    // Direct file modification - NO AI call needed
    // Find App file from openFiles
    const appFile = openFiles.find(f =>
      f.path.endsWith('App.tsx') || f.path.endsWith('App.jsx')
    );
    if (!appFile || !appFile.content) {
      // Cannot fix without App file - just reset
      setOrphanComponent(null);
      return;
    }

    const appContent = appFile.content;
    const appPath = appFile.path;
    const componentName = orphanComponent;

    // Find the component file to determine the correct import path
    const findComponentFile = (files: Array<FileTreeNode>, name: string): string | null => {
      for (const f of files) {
        const fileName = f.path.split('/').pop()?.replace(/\.(tsx|jsx|ts|js)$/, '') || '';
        if (fileName === name && /\.(tsx|jsx)$/.test(f.path)) {
          const importPath = f.path.startsWith('src/')
            ? './' + f.path.slice(4).replace(/\.(tsx|jsx)$/, '')
            : './' + f.path.replace(/\.(tsx|jsx)$/, '');
          return importPath;
        }
        if ((f as any).children) {
          const found = findComponentFile((f as any).children, name);
          if (found) return found;
        }
      }
      return null;
    };

    const importPath = findComponentFile(fileTree, componentName)
      || `./components/${componentName}`;

    // Check if already imported
    if (appContent.includes(componentName)) {
      setOrphanComponent(null);
      return;
    }

    // Add import statement after last import
    const importLine = `import ${componentName} from '${importPath}';`;
    const lastImportIdx = appContent.lastIndexOf('import ');
    const lineEnd = lastImportIdx >= 0 ? appContent.indexOf('\n', lastImportIdx) : -1;

    let newContent: string;
    if (lineEnd >= 0) {
      // Insert after last import
      newContent = appContent.slice(0, lineEnd + 1) + importLine + '\n' + appContent.slice(lineEnd + 1);
    } else {
      // No imports found, add at top
      newContent = importLine + '\n' + appContent;
    }

    // Add component to JSX - find the first closing tag after return (
    const returnMatch = newContent.match(/return\s*\(\s*\n?\s*<(\w+)/);
    if (returnMatch) {
      // Find the closing tag of the root element and insert before it
      const rootTag = returnMatch[1];
      const closingTag = `</${rootTag}>`;
      const closingIdx = newContent.lastIndexOf(closingTag);
      if (closingIdx >= 0) {
        newContent = newContent.slice(0, closingIdx)
          + `      <${componentName} />\n    `
          + newContent.slice(closingIdx);
      }
    }

    // Update the file
    updateFileContent(appPath, newContent);
    setOrphanComponent(null);
  }, [orphanComponent, openFiles, fileTree, updateFileContent]);

  // Get current device config
  const currentDevice = DEVICES[device] || DEVICES['desktop'];
  const deviceWidth = isRotated ? currentDevice.height : currentDevice.width;
  const deviceHeight = isRotated ? currentDevice.width : currentDevice.height;
  const displayWidth = customWidth || deviceWidth;
  const displayHeight = deviceHeight;

  // Detect active Tailwind breakpoint
  const activeBreakpoint = useMemo(() => detectBreakpoint(displayWidth), [displayWidth]);

  // Close device dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDeviceDropdown(false);
      }
    };
    if (showDeviceDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showDeviceDropdown]);

  // Free-resize drag handle
  const handleResizeDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDraggingResize(true);
    const startX = e.clientX;
    const startWidth = customWidth || deviceWidth;

    const onMove = (moveE: MouseEvent) => {
      const delta = moveE.clientX - startX;
      const newWidth = Math.max(320, Math.min(2560, startWidth + delta * 2));
      setCustomWidth(Math.round(newWidth));
    };

    const onUp = () => {
      setIsDraggingResize(false);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }, [customWidth, deviceWidth]);

  // Handle device selection (reset custom width)
  const handleDeviceSelect = useCallback((key: string) => {
    setDevice(key);
    setCustomWidth(null);
    setShowDeviceDropdown(false);
  }, []);

  // Reset states when URL changes
  useEffect(() => {
    if (url) {
      setIframeError(null);
      setIsIframeLoaded(false);
      setRetryCount(0);
    }
  }, [url]);

  // Auto-recovery: Detect blank screen and auto-retry
  const blankScreenTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const autoRecoveryRef = useRef<NodeJS.Timeout | null>(null);
  const [autoRecoveryAttempts, setAutoRecoveryAttempts] = useState(0);
  const MAX_AUTO_RECOVERY = 3;

  // Cleanup all timeouts on unmount
  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
      if (blankScreenTimeoutRef.current) clearTimeout(blankScreenTimeoutRef.current);
      if (autoRecoveryRef.current) clearTimeout(autoRecoveryRef.current);
    };
  }, []);

  // Auto-recovery: Detect if iframe loaded but content is blank/unresponsive
  // NOTE: For WebContainer (cross-origin) iframes, bridgeReady will always be false
  // because we cannot inject scripts into cross-origin iframes.
  // Only trigger auto-recovery if iframe load event never fired (true blank screen)
  useEffect(() => {
    if (!url || !isServerRunning || isLoading) return;

    // Clear previous timeout
    if (blankScreenTimeoutRef.current) {
      clearTimeout(blankScreenTimeoutRef.current);
    }

    // Start blank screen detection after iframe should have loaded
    blankScreenTimeoutRef.current = setTimeout(() => {
      // Only trigger auto-recovery if iframe never loaded at all
      // Skip bridgeReady check because cross-origin WebContainer iframes cannot receive bridge messages
      // This prevents false positive blank screen detection
      if (!isIframeLoaded && autoRecoveryAttempts < MAX_AUTO_RECOVERY) {
        vibeLogger.warn('[VibePreview] Auto-recovery: iframe failed to load, attempting refresh');
        setAutoRecoveryAttempts(prev => prev + 1);
        handleRefresh();
      }
    }, BLANK_SCREEN_TIMEOUT);

    return () => {
      if (blankScreenTimeoutRef.current) clearTimeout(blankScreenTimeoutRef.current);
    };
  }, [url, isServerRunning, isLoading, isIframeLoaded, autoRecoveryAttempts]);

  // Reset auto-recovery attempts when URL changes or server restarts
  useEffect(() => {
    setAutoRecoveryAttempts(0);
  }, [url]);

  // Handle iframe load success
  const handleIframeLoad = useCallback(() => {
    setIsIframeLoaded(true);
    setIframeError(null);
    setRetryCount(0);
    setAutoRecoveryAttempts(0); // Reset auto-recovery on successful load
    vibeLogger.info('[VibePreview] iframe loaded successfully at', new Date().toISOString());

    // Inject editor bridge script after a short delay
    // Increased delay to ensure DOM is ready
    setTimeout(() => {
      if (iframeRef.current) {
        try {
          const injected = injectVibeEditorBridge(iframeRef.current);
          vibeLogger.info('[VibePreview] Editor bridge injected:', injected);
        } catch (e) {
          vibeLogger.warn('[VibePreview] Editor bridge injection failed:', e);
        }
      }
    }, 800);
  }, []);

  // Listen for messages from iframe editor bridge
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const { data } = event;
      if (!data || !data.type || !data.type.startsWith('vibe-')) return;

      switch (data.type) {
        case 'vibe-editor-bridge-ready':
          setBridgeReady(true);
          vibeLogger.info('[VibePreview] Editor bridge ready');
          // Enable edit mode if already active
          if (isEditMode && iframeRef.current) {
            sendToVibeEditorBridge(iframeRef.current, { type: 'vibe-enable-edit-mode' });
          }
          break;

        case 'vibe-element-selected':
          if (data.element && onElementSelected) {
            onElementSelected(data.element);
          }
          break;

        case 'vibe-element-hovered':
          if (onElementHovered) {
            onElementHovered(data.element || null);
          }
          break;

        case 'vibe-element-unhovered':
          if (onElementHovered) {
            onElementHovered(null);
          }
          break;

        case 'vibe-update-style-response':
          if (data.success && onStyleUpdate && data.element) {
            // Style was updated in preview
            vibeLogger.info('[VibePreview] Style updated:', data);
          }
          break;

        // Capture Vite error overlay events from WebContainer iframe
        case 'vite:error':
        case 'vite-error':
          if (data.err || data.message || data.error) {
            const errorMsg = data.err?.message || data.message || data.error || 'Unknown Vite error';
            vibeLogger.error('[VibePreview] Vite error from iframe:', errorMsg);
            onPreviewError?.(errorMsg);
          }
          break;
      }
    };

    window.addEventListener('message', handleMessage);

    // Also listen for Vite HMR error events on the iframe
    const handleViteError = (event: ErrorEvent) => {
      if (event.message && /vite|module|import|syntax/i.test(event.message)) {
        vibeLogger.error('[VibePreview] Runtime error captured:', event.message);
        onPreviewError?.(event.message);
      }
    };

    window.addEventListener('error', handleViteError);

    // Poll iframe for Vite error overlay (cross-origin safe)
    // Vite shows error overlay as `vite-error-overlay` custom element
    const errorPollInterval = setInterval(() => {
      if (!iframeRef.current) return;
      try {
        const iframeDoc = iframeRef.current.contentDocument || iframeRef.current.contentWindow?.document;
        if (!iframeDoc) return;

        // Check for Vite error overlay element
        const overlay = iframeDoc.querySelector('vite-error-overlay');
        if (overlay) {
          const errorText = overlay.shadowRoot?.querySelector('.message-body')?.textContent ||
            overlay.shadowRoot?.querySelector('.message')?.textContent ||
            overlay.textContent ||
            '';
          if (errorText.trim()) {
            vibeLogger.error('[VibePreview] Vite error overlay detected:', errorText.slice(0, 200));
            onPreviewError?.(errorText.trim().slice(0, 500));
          }
        }

        // Also check for runtime error display (red screen, stack traces)
        const body = iframeDoc.body;
        if (body) {
          const bodyText = body.innerText || '';
          if (/Maximum call stack size exceeded/i.test(bodyText) ||
              /Uncaught RangeError/i.test(bodyText)) {
            vibeLogger.error('[VibePreview] Stack overflow detected in preview');
            onPreviewError?.('Maximum call stack size exceeded');
          }
        }
      } catch {
        // Cross-origin - can't access iframe content, rely on postMessage
      }
    }, 2000);

    return () => {
      window.removeEventListener('message', handleMessage);
      window.removeEventListener('error', handleViteError);
      clearInterval(errorPollInterval);
    };
  }, [isEditMode, onElementSelected, onElementHovered, onStyleUpdate, onPreviewError]);

  // Sync edit mode state with iframe
  useEffect(() => {
    if (!iframeRef.current || !bridgeReady) return;

    sendToVibeEditorBridge(iframeRef.current, {
      type: isEditMode ? 'vibe-enable-edit-mode' : 'vibe-disable-edit-mode'
    });
  }, [isEditMode, bridgeReady]);

  // Toggle edit mode
  const handleToggleEditMode = useCallback(() => {
    onEditModeChange?.(!isEditMode);
  }, [isEditMode, onEditModeChange]);

  // Handle iframe load error with auto-retry and progressive recovery
  const handleIframeError = useCallback(() => {
    vibeLogger.error('[VibePreview] iframe load error, retry count:', retryCount);

    // Notify external auto-recovery system
    onPreviewError?.(`Preview iframe load failed (attempt ${retryCount + 1}/${MAX_RETRIES})`);

    if (retryCount < MAX_RETRIES) {
      // Progressive delay: increase delay with each retry
      const progressiveDelay = RETRY_DELAY * (1 + retryCount * 0.5);
      setIframeError(`자동 복구 중... (${retryCount + 1}/${MAX_RETRIES})`);

      retryTimeoutRef.current = setTimeout(() => {
        setRetryCount(prev => prev + 1);
        setIframeKey(prev => prev + 1);
      }, progressiveDelay);
    } else {
      // Try auto-recovery by restarting the dev server
      if (autoRecoveryAttempts < MAX_AUTO_RECOVERY && onStart) {
        vibeLogger.info('[VibePreview] Max retries reached, attempting server restart');
        setIframeError('서버 재시작 중...');
        setAutoRecoveryAttempts(prev => prev + 1);

        // Wait and then restart
        autoRecoveryRef.current = setTimeout(() => {
          setRetryCount(0);
          onStart();
        }, AUTO_RECOVERY_DELAY);
      } else {
        setIframeError('미리보기 로드 실패. 수동으로 새로고침하거나 서버를 재시작하세요.');
        setIsIframeLoaded(false);
      }
    }
  }, [retryCount, autoRecoveryAttempts, onStart, onPreviewError]);

  // Listen for HMR updates - show indicator and notify iframe
  useEffect(() => {
    const handleHmrUpdate = (e: Event) => {
      setShowHmrIndicator(true);
      setTimeout(() => setShowHmrIndicator(false), 1500);

      // Notify editor bridge inside iframe to re-select elements after HMR
      if (iframeRef.current?.contentWindow) {
        try {
          iframeRef.current.contentWindow.postMessage(
            { type: 'vibe-hmr-update', detail: (e as CustomEvent).detail },
            '*'
          );
        } catch { /* cross-origin - Vite HMR handles update internally */ }
      }
    };

    window.addEventListener('vibe-hmr-update', handleHmrUpdate);
    return () => window.removeEventListener('vibe-hmr-update', handleHmrUpdate);
  }, []);

  // Force iframe refresh
  const handleRefresh = useCallback(() => {
    setIframeKey(prev => prev + 1);
    setIframeError(null);
    setIsIframeLoaded(false);
    setRetryCount(0);
    onRefresh?.();
  }, [onRefresh]);

  // Open in new tab
  const handleOpenExternal = useCallback(() => {
    if (url) {
      window.open(url, '_blank');
    }
  }, [url]);

  // Toggle fullscreen
  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  // Listen for fullscreen change
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  return (
    <div
      ref={containerRef}
      className={`flex flex-col bg-white min-w-0 max-w-full overflow-hidden ${isFullscreen ? 'fixed inset-0 z-50' : 'h-full'}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-2 py-1.5 bg-gray-50 border-b border-gray-200 min-w-0 gap-1 overflow-hidden">
        <div className="flex items-center gap-1.5 min-w-0 flex-shrink overflow-hidden">
          {/* Browser Dots */}
          <div className="flex gap-1 flex-shrink-0">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
            <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
          </div>

          {/* URL Bar */}
          <div className="flex items-center gap-1 px-1.5 py-0.5 bg-white border border-gray-200 rounded text-xs text-gray-500 min-w-0 flex-shrink overflow-hidden">
            {isServerRunning ? (
              <>
                <span className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0" />
                <span className="truncate">
                  {url || `localhost:${port || '...'}`}
                </span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 bg-gray-300 rounded-full flex-shrink-0" />
                <span className="text-gray-400 truncate">실행되지 않음</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 flex-shrink min-w-0 overflow-x-auto scrollbar-none">
          {/* Device Selector - Quick Access Icons */}
          {QUICK_DEVICES.map(({ key, category, icon: Icon }) => {
            const isActive = currentDevice.category === category;
            return (
              <button
                key={key}
                onClick={() => handleDeviceSelect(key)}
                className={`p-1.5 rounded transition-colors ${
                  isActive ? 'bg-primary/20 text-primary' : 'hover:bg-gray-200 text-gray-500'
                }`}
                title={DEVICES[key].name}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}

          {/* Device Dropdown Toggle */}
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setShowDeviceDropdown(!showDeviceDropdown)}
              className={`p-1.5 rounded transition-colors ${
                showDeviceDropdown ? 'bg-primary/20 text-primary' : 'hover:bg-gray-200 text-gray-500'
              }`}
              title="기기 선택"
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showDeviceDropdown ? 'rotate-180' : ''}`} />
            </button>

            {/* Device Dropdown Menu */}
            <AnimatePresence>
              {showDeviceDropdown && (
                <motion.div
                  initial={{ opacity: 0, y: -4, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute top-full right-0 mt-1 w-56 bg-white border border-gray-200 rounded-lg shadow-xl z-50 overflow-hidden"
                >
                  {DEVICE_GROUPS.map((group) => (
                    <div key={group.category}>
                      <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider bg-gray-50">
                        {group.label}
                      </div>
                      {group.devices.map(([key, config]) => {
                        const DevIcon = config.icon;
                        const isActive = device === key;
                        return (
                          <button
                            key={key}
                            onClick={() => handleDeviceSelect(key)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors ${
                              isActive
                                ? 'bg-primary/10 text-primary font-medium'
                                : 'hover:bg-gray-50 text-gray-700'
                            }`}
                          >
                            <DevIcon className="w-3.5 h-3.5 flex-shrink-0" />
                            <span className="flex-1 truncate">{config.name}</span>
                            <span className="text-[10px] text-gray-400 font-mono">
                              {config.width}x{config.height}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                  {/* Custom width indicator */}
                  {customWidth && (
                    <div className="border-t border-gray-100">
                      <button
                        onClick={() => { setCustomWidth(null); setShowDeviceDropdown(false); }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs text-amber-600 hover:bg-amber-50 transition-colors"
                      >
                        <GripVertical className="w-3.5 h-3.5 flex-shrink-0" />
                        <span className="flex-1">커스텀 크기 초기화</span>
                        <span className="text-[10px] font-mono">{customWidth}px</span>
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Dual View Toggle (december + onlook pattern) */}
          <button
            onClick={() => setIsDualView(!isDualView)}
            className={`p-1.5 rounded transition-colors ${
              isDualView ? 'bg-primary/20 text-primary' : 'hover:bg-gray-200 text-gray-500'
            }`}
            title="듀얼 뷰 (데스크톱 + 모바일)"
          >
            <Columns2 className="w-4 h-4" />
          </button>

          {/* Drawing Mode Toggle (onlook pattern) */}
          <button
            onClick={() => setIsDrawingMode(!isDrawingMode)}
            className={`p-1.5 rounded transition-colors ${
              isDrawingMode ? 'bg-orange-500/20 text-orange-400' : 'hover:bg-gray-200 text-gray-500'
            }`}
            title="드로잉 모드 (새 요소 그리기)"
          >
            <Crosshair className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-gray-300 mx-1" />

          {/* Rotate (for mobile/tablet) */}
          {currentDevice.category !== 'desktop' && (
            <button
              onClick={() => setIsRotated(!isRotated)}
              className="p-1.5 hover:bg-gray-200 rounded transition-colors"
              title="회전"
            >
              <RotateCcw className={`w-4 h-4 text-gray-500 ${isRotated ? 'rotate-90' : ''}`} />
            </button>
          )}

          {/* Refresh */}
          <button
            onClick={handleRefresh}
            disabled={!isServerRunning}
            className="p-1.5 hover:bg-gray-200 rounded transition-colors disabled:opacity-50"
            title="새로고침"
          >
            <RefreshCw className={`w-4 h-4 text-gray-500 ${isLoading ? 'animate-spin' : ''}`} />
          </button>

          {/* Open External */}
          <button
            onClick={handleOpenExternal}
            disabled={!url}
            className="p-1.5 hover:bg-gray-200 rounded transition-colors disabled:opacity-50"
            title="새 탭에서 열기"
          >
            <ExternalLink className="w-4 h-4 text-gray-500" />
          </button>

          {/* Fullscreen */}
          <button
            onClick={toggleFullscreen}
            className="p-1.5 hover:bg-gray-200 rounded transition-colors"
            title={isFullscreen ? '전체 화면 종료' : '전체 화면'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-gray-500" />
            ) : (
              <Maximize2 className="w-4 h-4 text-gray-500" />
            )}
          </button>

          <div className="w-px h-5 bg-gray-300 mx-1" />

          {/* Edit Mode Toggle - Onlook-style prominent button */}
          <button
            onClick={handleToggleEditMode}
            disabled={!isServerRunning || !isIframeLoaded}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              isEditMode
                ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50'
                : 'bg-gray-100 text-gray-600 hover:bg-blue-50 hover:text-blue-600 border border-gray-200 hover:border-blue-300'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
            title={isEditMode ? '편집 모드 끄기' : '비주얼 편집 모드'}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            {isEditMode ? '편집 중' : '비주얼 편집'}
            {isEditMode && (
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            )}
          </button>

          <div className="w-px h-5 bg-gray-300 mx-1" />

          {/* Server Control */}
          {isLoading ? (
            <button
              onClick={onStop}
              className="flex items-center gap-1.5 px-2 py-1 bg-amber-100 text-amber-600 rounded text-xs hover:bg-amber-200 transition-colors"
              title="로딩 취소"
            >
              <X className="w-3 h-3" />
              취소
            </button>
          ) : isServerRunning ? (
            <button
              onClick={onStop}
              className="flex items-center gap-1.5 px-2 py-1 bg-red-100 text-red-600 rounded text-xs hover:bg-red-200 transition-colors"
            >
              <Square className="w-3 h-3" />
              정지
            </button>
          ) : (
            <button
              onClick={onStart}
              className="flex items-center gap-1.5 px-2 py-1 bg-green-100 text-green-600 rounded text-xs hover:bg-green-200 transition-colors"
            >
              <Play className="w-3 h-3" />
              시작
            </button>
          )}
        </div>
      </div>

      {/* Preview Content */}
      <div className="flex-1 overflow-hidden bg-gray-100 flex items-center justify-center p-2 min-w-0">
        <AnimatePresence mode="wait">
          {isLoading ? (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4 p-4 max-w-full"
            >
              <div className="relative">
                <Loader2 className="w-16 h-16 text-primary animate-spin" />
                {loadingStage && (
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-xs text-white font-bold">
                    {loadingStage === 'booting' && '1'}
                    {loadingStage === 'mounting' && '2'}
                    {loadingStage === 'installing' && '3'}
                    {loadingStage === 'starting' && '4'}
                  </div>
                )}
              </div>
              <div className="text-center">
                <p className="text-base font-medium text-gray-700">
                  {loadingStage === 'booting' && 'WebContainer 부팅 중...'}
                  {loadingStage === 'mounting' && '파일 마운트 중...'}
                  {loadingStage === 'installing' && '패키지 설치 중...'}
                  {loadingStage === 'starting' && '개발 서버 시작 중...'}
                  {!loadingStage && '준비 중...'}
                </p>
                {loadingMessage && (
                  <p className="text-sm text-gray-500 mt-1">{loadingMessage}</p>
                )}
              </div>
              {/* Progress indicator */}
              <div className="w-48 h-2 bg-gray-200 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-blue-500 to-purple-500 rounded-full"
                  initial={{ width: '0%' }}
                  animate={{
                    width: loadingStage === 'booting' ? '25%' :
                           loadingStage === 'mounting' ? '50%' :
                           loadingStage === 'installing' ? '75%' :
                           loadingStage === 'starting' ? '90%' : '10%'
                  }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                />
              </div>
              <p className="text-xs text-gray-400">
                {loadingStage === 'installing' && '처음 실행 시 시간이 걸릴 수 있습니다'}
                {loadingStage === 'starting' && '곧 미리보기가 준비됩니다'}
              </p>
              {/* Cancel button for stuck loading */}
              <button
                onClick={onStop}
                className="mt-4 flex items-center gap-1.5 px-4 py-2 bg-gray-200 text-gray-600 rounded-lg text-sm hover:bg-gray-300 transition-colors"
              >
                <X className="w-4 h-4" />
                로딩 취소
              </button>
            </motion.div>
          ) : error ? (
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center gap-6 text-center p-4 max-w-full"
            >
              {/* Premium error icon with glow */}
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-red-500/30 blur-xl animate-pulse" />
                <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center shadow-lg shadow-red-500/25">
                  <AlertCircle className="w-8 h-8 text-white" />
                </div>
              </div>
              <div className="max-w-md">
                <p className="text-lg font-semibold text-gray-800">미리보기 오류</p>
                <p className="text-sm text-gray-500 mt-2 leading-relaxed">{error}</p>
                {/* crossOriginIsolated error - show clear instructions */}
                {error?.includes('crossOriginIsolated') || error?.includes('COOP') || error?.includes('Security Headers') ? (
                  <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg text-left">
                    <p className="text-xs font-bold text-red-700">WebContainer requires COOP/COEP headers</p>
                    <p className="text-xs text-red-600 mt-1">
                      Ctrl+Shift+R (Hard Refresh) to reload with proper headers.
                    </p>
                    <button
                      onClick={() => window.location.reload()}
                      className="mt-2 px-3 py-1.5 bg-red-500 text-white text-xs rounded-md hover:bg-red-600 transition-colors"
                    >
                      Hard Refresh
                    </button>
                  </div>
                ) : null}
                {/* Show missing file info if available */}
                {autoFixAvailable && (
                  <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-left">
                    <p className="text-xs font-medium text-amber-700">
                      🔍 누락된 파일 감지: <code className="bg-amber-100 px-1 rounded">{autoFixAvailable.missingFile}</code>
                    </p>
                    <p className="text-xs text-amber-600 mt-1">
                      소스: {autoFixAvailable.sourceFile}
                    </p>
                  </div>
                )}
              </div>
              {/* Action buttons */}
              <div className="flex items-center gap-3">
                {/* Auto-fix button - PRIMARY when available */}
                {autoFixAvailable && onAutoFix && (
                  <motion.button
                    onClick={async () => {
                      const success = await onAutoFix();
                      if (success) {
                        // Refresh after fix
                        setTimeout(() => onRefresh?.(), 500);
                      }
                    }}
                    whileHover={{ scale: 1.02, y: -1 }}
                    whileTap={{ scale: 0.98 }}
                    className="group relative px-6 py-3 rounded-xl font-medium overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-green-500 to-emerald-500 opacity-90 group-hover:opacity-100 transition-opacity" />
                    <span className="relative flex items-center gap-2 text-white">
                      <Wrench className="w-4 h-4" />
                      자동 수정
                    </span>
                  </motion.button>
                )}
                {/* Retry button */}
                <motion.button
                  onClick={onStart}
                  whileHover={{ scale: 1.02, y: -1 }}
                  whileTap={{ scale: 0.98 }}
                  className={`group relative px-6 py-3 rounded-xl font-medium overflow-hidden ${
                    autoFixAvailable ? 'bg-gray-100' : ''
                  }`}
                >
                  {autoFixAvailable ? (
                    <span className="flex items-center gap-2 text-gray-600 hover:text-gray-800">
                      <RefreshCw className="w-4 h-4" />
                      다시 시도
                    </span>
                  ) : (
                    <>
                      <div className="absolute inset-0 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 opacity-90 group-hover:opacity-100 transition-opacity" />
                      <span className="relative flex items-center gap-2 text-white">
                        <RefreshCw className="w-4 h-4" />
                        다시 시도
                      </span>
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          ) : !isServerRunning ? (
            <motion.div
              key="stopped"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center gap-4 text-center p-3 max-w-full w-full"
            >
              {/* Premium idle icon */}
              <div className="relative">
                <div className="absolute inset-0 rounded-full bg-purple-500/20 blur-xl" />
                <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center border border-slate-200 shadow-lg">
                  <Eye className="w-8 h-8 text-slate-400" />
                </div>
              </div>
              <div className="max-w-full px-2">
                <p className="text-base font-semibold text-gray-800">미리보기 대기</p>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  실시간 미리보기를 보려면<br />개발 서버를 시작하세요
                </p>
              </div>
              {/* Premium start button with shimmer */}
              <motion.button
                onClick={onStart}
                whileHover={{ scale: 1.02, y: -2 }}
                whileTap={{ scale: 0.98 }}
                className="group relative px-5 py-3 rounded-xl font-semibold text-sm overflow-hidden"
              >
                {/* Gradient background */}
                <div className="absolute inset-0 bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 opacity-90 group-hover:opacity-100 transition-opacity" />
                {/* Shimmer effect */}
                <motion.div
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent skew-x-12"
                  initial={{ x: "-200%" }}
                  whileHover={{ x: "200%" }}
                  transition={{ duration: 0.8 }}
                />
                {/* Glow on hover */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity blur-xl bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500" />
                {/* Content */}
                <span className="relative flex items-center gap-2 text-white whitespace-nowrap">
                  <Play className="w-4 h-4" />
                  개발 서버 시작
                </span>
              </motion.button>
              {/* Feature pills */}
              <div className="flex flex-wrap justify-center gap-1.5 mt-1">
                {['Hot Reload', 'HMR', 'Live Preview'].map((feature) => (
                  <span key={feature} className="px-2 py-0.5 text-[10px] font-medium bg-slate-100 text-slate-500 rounded-full">
                    {feature}
                  </span>
                ))}
              </div>
            </motion.div>
          ) : url ? (
            <motion.div
              key="preview"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative bg-white shadow-2xl overflow-visible flex"
              style={{
                width: currentDevice.category === 'desktop' && !customWidth ? '100%' : `${displayWidth + (currentDevice.category === 'mobile' ? 24 : currentDevice.category === 'tablet' ? 16 : 0)}px`,
                height: currentDevice.category === 'desktop' && !customWidth ? '100%' : `${displayHeight + (currentDevice.category === 'mobile' ? 24 : currentDevice.category === 'tablet' ? 16 : 0)}px`,
                maxWidth: '100%',
                maxHeight: '100%',
                borderRadius: currentDevice.category === 'mobile' ? '2.5rem' : currentDevice.category === 'tablet' ? '1.5rem' : '0.5rem',
              }}
            >
              {/* Enhanced Device Frame - Mobile */}
              {currentDevice.category === 'mobile' && (
                <div className="absolute inset-0 pointer-events-none z-10">
                  {/* Outer bezel */}
                  <div className="absolute inset-0 border-[12px] border-gray-900 rounded-[2.5rem]" />
                  {/* Dynamic Island / Notch */}
                  {!isRotated && (
                    <div className="absolute top-[12px] left-1/2 -translate-x-1/2 w-[120px] h-[32px] bg-gray-900 rounded-b-[1.2rem]" />
                  )}
                  {/* Home indicator */}
                  {!isRotated && (
                    <div className="absolute bottom-[16px] left-1/2 -translate-x-1/2 w-[134px] h-[5px] bg-gray-600 rounded-full" />
                  )}
                </div>
              )}

              {/* Enhanced Device Frame - Tablet */}
              {currentDevice.category === 'tablet' && (
                <div className="absolute inset-0 pointer-events-none z-10">
                  {/* Outer bezel */}
                  <div className="absolute inset-0 border-[8px] border-gray-800 rounded-[1.5rem]" />
                  {/* Camera dot */}
                  {!isRotated && (
                    <div className="absolute top-[10px] left-1/2 -translate-x-1/2 w-[8px] h-[8px] bg-gray-700 rounded-full" />
                  )}
                </div>
              )}

              {/* Desktop - minimal frame */}
              {currentDevice.category === 'desktop' && (
                <div className="absolute inset-0 pointer-events-none z-10 rounded-lg ring-1 ring-gray-200" />
              )}

              {/* Free-resize drag handle (right edge) */}
              <div
                className={`absolute top-1/2 -right-3 -translate-y-1/2 z-30 cursor-col-resize group ${
                  isDraggingResize ? 'opacity-100' : 'opacity-0 hover:opacity-100'
                } transition-opacity`}
                onMouseDown={handleResizeDrag}
                title="드래그하여 크기 조절"
              >
                <div className={`flex flex-col items-center gap-0.5 px-1 py-3 rounded-r-lg transition-colors ${
                  isDraggingResize ? 'bg-primary/30' : 'bg-gray-300/80 group-hover:bg-primary/20'
                }`}>
                  <GripVertical className="w-3 h-4 text-gray-500 group-hover:text-primary" />
                </div>
                {/* Width tooltip while dragging */}
                {isDraggingResize && (
                  <div className="absolute -right-2 top-1/2 -translate-y-1/2 translate-x-full px-2 py-1 bg-gray-900 text-white text-[10px] font-mono rounded shadow-lg whitespace-nowrap">
                    {displayWidth}px
                  </div>
                )}
              </div>

              {/* Loading overlay while iframe loads */}
              {!isIframeLoaded && !iframeError && (
                <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 z-5">
                  <div className="flex flex-col items-center gap-4 p-6 bg-white/80 backdrop-blur-sm rounded-2xl shadow-lg">
                    <div className="relative">
                      <div className="absolute inset-0 rounded-full bg-primary/20 animate-ping" />
                      <Loader2 className="w-10 h-10 text-primary animate-spin relative" />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-medium text-gray-700">미리보기 로드 중</p>
                      <p className="text-xs text-gray-400 mt-1">개발 서버에 연결 중입니다...</p>
                    </div>
                    {/* Progress bar */}
                    <div className="w-32 h-1 bg-gray-200 rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-primary to-purple-500 animate-pulse" style={{ width: '60%' }} />
                    </div>
                  </div>
                </div>
              )}

              {/* Error overlay with retry and auto-fix */}
              {(iframeError || (error && !isIframeLoaded)) && (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-100 z-5">
                  <div className="flex flex-col items-center gap-3 text-center p-4 max-w-md">
                    {retryCount < MAX_RETRIES && !error ? (
                      <>
                        <Loader2 className="w-8 h-8 text-amber-500 animate-spin" />
                        <span className="text-sm text-amber-600">{iframeError}</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-8 h-8 text-red-500" />
                        <span className="text-sm text-red-600">{error || iframeError}</span>
                        <div className="flex gap-2">
                          <button
                            onClick={handleRefresh}
                            className="px-3 py-1 bg-primary text-white text-xs rounded hover:bg-primary/90"
                          >
                            새로고침
                          </button>
                          {autoFixAvailable && onAutoFix && (
                            <button
                              onClick={async () => {
                                const fixed = await onAutoFix();
                                if (fixed) {
                                  setIframeError(null);
                                  handleRefresh();
                                }
                              }}
                              className="px-3 py-1 bg-emerald-600 text-white text-xs rounded hover:bg-emerald-700 flex items-center gap-1"
                            >
                              <Wrench className="w-3 h-3" />
                              자동 수정
                            </button>
                          )}
                        </div>
                        {autoFixAvailable && (
                          <span className="text-xs text-gray-500 mt-1">
                            누락 파일: {autoFixAvailable.missingFile}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Orphan Component Alert (Success but unconnected) */}
              {!error && !isLoading && isServerRunning && orphanComponent && (
                 <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40">
                   <motion.div
                     initial={{ y: 20, opacity: 0 }}
                     animate={{ y: 0, opacity: 1 }}
                     className="flex items-center gap-3 px-4 py-3 bg-amber-50 border border-amber-200 shadow-lg rounded-xl"
                   >
                     <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                       <Wrench className="w-4 h-4 text-amber-600" />
                     </div>
                     <div className="text-left">
                       <p className="text-sm font-medium text-amber-800">화면이 바뀌지 않나요?</p>
                       <p className="text-xs text-amber-600">생성된 '{orphanComponent}'가 연결되지 않았습니다.</p>
                     </div>
                     <button
                       onClick={handleConnectComponent}
                       className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-medium rounded-lg transition-colors shadow-sm ml-2"
                     >
                       연결하기
                     </button>
                     <button
                       onClick={() => setOrphanComponent(null)}
                       className="p-1 hover:bg-amber-100 rounded-full text-amber-400"
                     >
                       <X className="w-4 h-4" />
                     </button>
                   </motion.div>
                 </div>
              )}

              {/* HMR Update Indicator */}
              <AnimatePresence>
                {showHmrIndicator && (
                  <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-emerald-500 text-white text-xs rounded-full shadow-lg z-30 flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    HMR 업데이트
                  </motion.div>
                )}
              </AnimatePresence>

              <iframe
                ref={iframeRef}
                key={iframeKey}
                src={url}
                className="w-full h-full border-0"
                title="Preview"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
                onLoad={handleIframeLoad}
                onError={handleIframeError}
              />

              {/* Feedback Button - Floating */}
              {isIframeLoaded && (
                <div className="absolute bottom-4 right-4 z-30">
                  <VibeFeedbackButton onClick={() => setIsFeedbackOpen(true)} />
                </div>
              )}
            </motion.div>
          ) : (
            // Server is running but URL not available yet - connecting state
            <motion.div
              key="connecting"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4 text-center"
            >
              <Loader2 className="w-12 h-12 text-green-500 animate-spin" />
              <div>
                <p className="text-sm font-medium text-gray-600">서버 연결 중...</p>
                <p className="text-xs text-gray-500 mt-1">잠시만 기다려주세요</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Onlook-style: Edit Mode Indicator Bar */}
      <AnimatePresence>
        {isEditMode && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="flex items-center justify-between px-3 py-1.5 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white text-[11px]">
              <div className="flex items-center gap-2">
                <MousePointer2 className="w-3.5 h-3.5" />
                <span className="font-semibold tracking-wide">비주얼 편집 모드</span>
                <span className="px-1.5 py-0.5 rounded bg-white/20 text-[9px] font-mono">
                  요소를 클릭하여 선택
                </span>
              </div>
              <div className="flex items-center gap-3">
                {selectedElement && (
                  <motion.div
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="flex items-center gap-2"
                  >
                    <span className="px-2 py-0.5 rounded bg-white/20 font-mono text-[10px]">
                      &lt;{selectedElement.tagName}&gt;
                    </span>
                    {selectedElement.className && (
                      <span className="text-blue-200 text-[10px] font-mono truncate max-w-[120px]">
                        .{selectedElement.className.split(' ')[0]}
                      </span>
                    )}
                    {selectedElement.sourceLocation && (
                      <span className="text-emerald-300 text-[10px] font-mono">
                        {selectedElement.sourceLocation.file.split('/').pop()}:{selectedElement.sourceLocation.line}
                      </span>
                    )}
                  </motion.div>
                )}
                <button
                  onClick={handleToggleEditMode}
                  className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] transition-colors"
                >
                  편집 종료
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Status Bar */}
      <div className="flex items-center justify-between px-2 py-1 bg-gray-50 border-t border-gray-200 text-[11px] text-gray-500 min-w-0 overflow-hidden gap-2">
        <div className="flex items-center gap-2 min-w-0 truncate">
          <span className="truncate">
            {currentDevice.name}
            {customWidth ? ` (커스텀 ${displayWidth}px)` : ` (${displayWidth}×${displayHeight})`}
          </span>
          {isRotated && <span>• 회전됨</span>}
          {/* Tailwind breakpoint indicator */}
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold"
            style={{
              color: activeBreakpoint.name === 'xs' ? '#6b7280' :
                     activeBreakpoint.name === 'sm' ? '#22c55e' :
                     activeBreakpoint.name === 'md' ? '#3b82f6' :
                     activeBreakpoint.name === 'lg' ? '#a855f7' :
                     activeBreakpoint.name === 'xl' ? '#f97316' : '#ef4444',
              backgroundColor: activeBreakpoint.name === 'xs' ? '#6b728015' :
                               activeBreakpoint.name === 'sm' ? '#22c55e15' :
                               activeBreakpoint.name === 'md' ? '#3b82f615' :
                               activeBreakpoint.name === 'lg' ? '#a855f715' :
                               activeBreakpoint.name === 'xl' ? '#f9731615' : '#ef444415',
            }}
          >
            {activeBreakpoint.name}
          </span>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {isDraggingResize && (
            <span className="text-primary font-mono font-semibold">
              {displayWidth}px
            </span>
          )}
          {isServerRunning && (
            <>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                라이브
              </span>
              <span>포트: {port}</span>
            </>
          )}
        </div>
      </div>

      {/* Feedback Panel */}
      <VibeFeedbackPanel
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        iframeRef={iframeRef}
        templateName={templateName}
        generatedCode={generatedCode}
      />
    </div>
  );
});

export default VibePreview;
