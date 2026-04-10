/**
 * AISkillExtractionCanvas
 *
 * 인-브라우저 요소 선택 및 스킬 추출을 위한 캔버스 컴포넌트
 * - iframe을 사용하여 실제 다운로드된 페이지를 로드
 * - 호버/클릭 이벤트를 캡처하여 상위 컴포넌트로 전달
 * - 요소 하이라이트 및 선택 UI 제공
 * - 선택 즉시 하단에 상세 추출 패널 표시
 */

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Monitor, Smartphone, Tablet, RefreshCw, ExternalLink,
  Maximize2, Minimize2, MousePointer2, Crosshair, ZoomIn, ZoomOut,
  Layers, ChevronDown, ChevronUp, Save
} from 'lucide-react';
import { cn } from '@/lib/utils';
import SafeIframe, { type SafeIframeRef } from '@/components/common/SafeIframe';
import ElementExtractionPanel, {
  ExtractedElementData,
  SavedComponent
} from './ElementExtractionPanel';

interface AISkillExtractionCanvasProps {
  taskId: string;
  url: string;
  initialFile?: string;
  onElementSelect?: (element: SelectedElement) => void;
  onSaveToLibrary?: (component: SavedComponent) => void;
}

export interface SelectedElement {
  selector: string;
  tagName: string;
  className: string;
  id: string;
  text: string;
  outerHTML: string;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
    top: number;
    left: number;
  };
  // Extended data for full extraction
  category?: 'navigation' | 'hero' | 'footer' | 'card' | 'button' | 'generic';
  computed?: Record<string, string>;
  breadcrumbs?: Array<{ tagName: string; selector: string }>;
  // Complete CSS extraction data (P0 - hover, animations, etc.)
  completeCSS?: {
    baseStyles: string;
    hoverStyles: string;
    focusStyles: string;
    activeStyles: string;
    keyframes: Array<{ name: string; css: string }>;
    transitions: Array<{ property: string; duration: string; timing: string }>;
    cssVariables: string;
    mediaQueries: Array<{ query: string; css: string }>;
    fullCSS: string;
  };
}

export default function AISkillExtractionCanvas({
  taskId,
  url,
  initialFile = 'index.html',
  onElementSelect,
  onSaveToLibrary
}: AISkillExtractionCanvasProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const safeIframeRef = useRef<SafeIframeRef>(null);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [zoom, setZoom] = useState(100);
  const [hoveredRect, setHoveredRect] = useState<DOMRect | null>(null);

  // Selected element state for extraction panel
  const [selectedElement, setSelectedElement] = useState<ExtractedElementData | null>(null);
  const [showExtractionPanel, setShowExtractionPanel] = useState(false);
  const [selectionMode, setSelectionMode] = useState(true);

  const iframeUrl = useMemo(() => {
    return `/api/downloader/preview/${taskId}/${initialFile}`;
  }, [taskId, initialFile]);

  // Sync SafeIframe ref to iframeRef for backward compatibility
  useEffect(() => {
    if (safeIframeRef.current?.iframe) {
      iframeRef.current = safeIframeRef.current.iframe;
    }
  }, [iframeLoaded]);

  // Inject selection script into iframe
  useEffect(() => {
    // [FIX] Removed client-side injection logic.
    // Script is now injected server-side by the vite-web-downloader-plugin.
    // This bypasses CORS restrictions effectively.
    
    // However, we still need to initialize the selection mode
    if (!iframeLoaded) return;
    
    const actualIframe = safeIframeRef.current?.iframe || iframeRef.current;
    if (actualIframe?.contentWindow) {
      // Send initial configuration to the server-injected script
      // Retry a few times in case the script is still initializing
      let attempts = 0;
      const initInterval = setInterval(() => {
        attempts++;
        actualIframe.contentWindow?.postMessage({
          type: 'setSelectionMode',
          enabled: selectionMode
        }, '*');
        
        if (attempts > 5) clearInterval(initInterval);
      }, 500);
    }
  }, [iframeLoaded, selectionMode]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'aiSelect') {
        const element = event.data.element;
        // Update selected element for extraction panel
        setSelectedElement({
          ...element,
          category: element.category || 'generic',
          computed: element.computed || {},
          breadcrumbs: element.breadcrumbs || []
        });
        setShowExtractionPanel(true);
        // Also call the optional callback
        onElementSelect?.(element);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onElementSelect]);

  // Handle save to library
  const handleSaveToLibrary = useCallback((component: SavedComponent) => {
    onSaveToLibrary?.(component);
    // Optionally close the panel after saving
    // setShowExtractionPanel(false);
  }, [onSaveToLibrary]);

  // Close extraction panel
  const handleClosePanel = useCallback(() => {
    setShowExtractionPanel(false);
    setSelectedElement(null);
  }, []);

  // Toggle selection mode
  const toggleSelectionMode = useCallback(() => {
    const newMode = !selectionMode;
    setSelectionMode(newMode);
    
    // Notify iframe
    const actualIframe = safeIframeRef.current?.iframe || iframeRef.current;
    if (actualIframe?.contentWindow) {
      actualIframe.contentWindow.postMessage({
        type: 'setSelectionMode',
        enabled: newMode
      }, '*');
    }
  }, [selectionMode]);

  const viewportWidth = {
    desktop: '100%',
    tablet: '768px',
    mobile: '375px'
  }[viewport];

  return (
    <div className="flex-1 flex flex-col bg-[#1a1a1e] overflow-hidden relative">
      {/* Canvas Toolbar */}
      <div className="h-12 border-b border-white/5 bg-[#0f0f12] flex items-center justify-between px-4">
        <div className="flex items-center gap-4">
          <div className="flex bg-white/5 rounded-lg p-0.5 border border-white/10">
            <ToolbarButton
              active={viewport === 'desktop'}
              onClick={() => setViewport('desktop')}
              icon={<Monitor className="w-3.5 h-3.5" />}
            />
            <ToolbarButton
              active={viewport === 'tablet'}
              onClick={() => setViewport('tablet')}
              icon={<Tablet className="w-3.5 h-3.5" />}
            />
            <ToolbarButton
              active={viewport === 'mobile'}
              onClick={() => setViewport('mobile')}
              icon={<Smartphone className="w-3.5 h-3.5" />}
            />
          </div>
          <div className="w-px h-4 bg-white/10" />
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setZoom(Math.max(25, zoom - 25))} 
              className="p-1 hover:bg-white/5 rounded text-gray-400"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[10px] font-mono text-gray-500 w-8 text-center">{zoom}%</span>
            <button 
              onClick={() => setZoom(Math.min(200, zoom + 25))} 
              className="p-1 hover:bg-white/5 rounded text-gray-400"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={toggleSelectionMode}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-xs font-medium",
              selectionMode 
                ? "bg-blue-500/10 border-blue-500/30 text-blue-400" 
                : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
            )}
            title="Toggle Element Selection Mode"
          >
            <MousePointer2 className={cn("w-3.5 h-3.5", selectionMode && "text-blue-400")} />
            <span>Select Element</span>
          </button>

          {/* Selected Element Indicator */}
          {selectedElement && (
            <div className="flex items-center gap-2 px-2 py-1 bg-purple-500/10 rounded-md border border-purple-500/20">
              <Layers className="w-3 h-3 text-purple-400" />
              <span className="text-[10px] font-medium text-purple-400 max-w-[100px] truncate">
                &lt;{selectedElement.tagName.toLowerCase()}&gt;
              </span>
              <button
                onClick={() => setShowExtractionPanel(!showExtractionPanel)}
                className="p-0.5 hover:bg-white/10 rounded transition-colors"
                title={showExtractionPanel ? 'Hide panel' : 'Show panel'}
              >
                {showExtractionPanel ? (
                  <ChevronDown className="w-3 h-3 text-purple-400" />
                ) : (
                  <ChevronUp className="w-3 h-3 text-purple-400" />
                )}
              </button>
            </div>
          )}

          <div className="h-4 w-px bg-white/10 mx-1" />

          <button className="p-2 hover:bg-white/5 rounded-lg text-gray-500" title="Open in New Tab">
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Iframe Canvas Container */}
      <div className={cn(
        "overflow-auto flex items-start justify-center p-8 bg-[#121214] transition-all duration-300 flex-1 min-h-0"
      )}>
        <div
          className="bg-white shadow-[0_0_50px_rgba(0,0,0,0.5)] transition-all duration-300 ease-in-out border border-white/10 rounded-sm overflow-hidden"
          style={{
            width: viewportWidth,
            height: '100%',
            minHeight: '100vh', 
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'top center'
          }}
        >
          <SafeIframe
            ref={safeIframeRef}
            src={iframeUrl}
            className="w-full h-full border-0 bg-white"
            onLoad={(e) => {
              setIframeLoaded(true);
              // SafeIframe ref 업데이트
              if (safeIframeRef.current?.iframe) {
                iframeRef.current = safeIframeRef.current.iframe;
              }
            }}
            title="Extraction Canvas"
            checkEnabled={true}
            maxRetries={3}
            timeout={5000}
            showStartCommand={false}
            errorTitle="AI Skill 추출 캔버스를 로드할 수 없습니다"
            errorDescription="다운로드된 페이지를 확인할 수 없습니다. Task가 완료되었는지 확인해 주세요."
          />
        </div>
      </div>

      {/* Element Extraction Panel */}
      {showExtractionPanel && selectedElement && (
        <ElementExtractionPanel
          element={selectedElement}
          taskId={taskId}
          onClose={handleClosePanel}
          onSaveToLibrary={handleSaveToLibrary}
          sourceIframeRef={iframeRef}
        />
      )}
    </div>
  );
}

function ToolbarButton({ active, onClick, icon }: { active: boolean; onClick: () => void; icon: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "p-1.5 rounded transition-all",
        active ? "bg-blue-600 text-white" : "text-gray-500 hover:text-gray-300"
      )}
    >
      {icon}
    </button>
  );
}
