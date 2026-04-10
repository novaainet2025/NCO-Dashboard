/**
 * MermaidDiagram Component
 *
 * Renders Mermaid diagrams (UML, flowchart, sequence, ER) with:
 * - Unlimited zoom/pan controls
 * - Minimap navigation
 * - Enhanced relationship line visibility
 *
 * @module components/diagram/MermaidDiagram
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import DOMPurify from 'dompurify';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  Copy,
  RotateCcw,
  Code,
  Eye,
  Map,
  Minus,
  Plus,
  Move,
  Info,
} from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

interface MermaidDiagramProps {
  code: string;
  title?: string;
  className?: string;
  onError?: (error: string) => void;
  height?: number | string;
}

// Mermaid type for TypeScript
type MermaidAPI = typeof import('mermaid').default;

// ============================================================================
// Mermaid Configuration - Enhanced for better relationship lines
// Lazy loaded for ~500KB bundle reduction
// ============================================================================

let mermaidInstance: MermaidAPI | null = null;
let mermaidInitPromise: Promise<MermaidAPI> | null = null;

const getMermaid = async (): Promise<MermaidAPI> => {
  if (mermaidInstance) return mermaidInstance;

  if (!mermaidInitPromise) {
    mermaidInitPromise = (async () => {
      const mermaid = (await import('mermaid')).default;

      mermaid.initialize({
        startOnLoad: false,
        theme: 'dark',
        themeVariables: {
          primaryColor: '#6366f1',
          primaryTextColor: '#fff',
          primaryBorderColor: '#4f46e5',
          lineColor: '#60a5fa', // Bright blue for lines
          secondaryColor: '#1e293b',
          tertiaryColor: '#0f172a',
          background: '#0f172a',
          mainBkg: '#1e293b',
          nodeBkg: '#334155',
          nodeBorder: '#475569',
          clusterBkg: '#1e293b',
          clusterBorder: '#475569',
          titleColor: '#f1f5f9',
          edgeLabelBackground: '#1e293b',
          // Class diagram specific - enhanced for visibility
          classText: '#f1f5f9',
          relationColor: '#60a5fa', // Blue for relationships
          relationLabelColor: '#94a3b8',
          compositionFill: '#f59e0b', // Orange for composition
          aggregationFill: '#22c55e', // Green for aggregation
          dependencyFill: '#a78bfa', // Purple for dependency
        },
        securityLevel: 'loose',
        flowchart: {
          htmlLabels: true,
          curve: 'basis',
          padding: 20,
          nodeSpacing: 50,
          rankSpacing: 80,
          diagramPadding: 20,
        },
        sequence: {
          diagramMarginX: 50,
          diagramMarginY: 10,
          actorMargin: 50,
          width: 150,
          height: 65,
          boxMargin: 10,
          boxTextMargin: 5,
          noteMargin: 10,
          messageMargin: 35,
        },
        // Class diagram settings - improved layout
        class: {
          useMaxWidth: false,
          defaultRenderer: 'dagre-wrapper',
          // Spread classes horizontally and vertically
          padding: 20,
          textHeight: 14,
        },
      });

      mermaidInstance = mermaid;
      return mermaid;
    })();
  }

  return mermaidInitPromise;
};

// ============================================================================
// Minimap Component
// ============================================================================

interface MinimapProps {
  svgContent: string;
  zoom: number;
  position: { x: number; y: number };
  containerSize: { width: number; height: number };
  onNavigate: (x: number, y: number) => void;
}

const Minimap: React.FC<MinimapProps> = ({
  svgContent,
  zoom,
  position,
  containerSize,
  onNavigate,
}) => {
  const minimapRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Calculate viewport rectangle in minimap
  const viewportStyle = useMemo(() => {
    const minimapScale = 0.1;
    const viewportWidth = (containerSize.width / zoom) * minimapScale;
    const viewportHeight = (containerSize.height / zoom) * minimapScale;
    const viewportX = (-position.x / zoom) * minimapScale + 75 - viewportWidth / 2;
    const viewportY = (-position.y / zoom) * minimapScale + 50 - viewportHeight / 2;

    return {
      width: Math.max(10, Math.min(140, viewportWidth)),
      height: Math.max(10, Math.min(90, viewportHeight)),
      left: Math.max(0, Math.min(150 - viewportWidth, viewportX)),
      top: Math.max(0, Math.min(100 - viewportHeight, viewportY)),
    };
  }, [zoom, position, containerSize]);

  const handleMinimapClick = useCallback(
    (e: React.MouseEvent) => {
      if (!minimapRef.current) return;
      const rect = minimapRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      // Convert minimap coordinates to diagram coordinates
      const minimapScale = 0.1;
      const newX = (-(x - 75) / minimapScale) * zoom;
      const newY = (-(y - 50) / minimapScale) * zoom;

      onNavigate(newX, newY);
    },
    [zoom, onNavigate]
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setIsDragging(true);
      handleMinimapClick(e);
    },
    [handleMinimapClick]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isDragging) {
        handleMinimapClick(e);
      }
    },
    [isDragging, handleMinimapClick]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  return (
    <div
      ref={minimapRef}
      className="absolute bottom-3 right-3 w-[150px] h-[100px] bg-background/90 border border-border rounded-lg overflow-hidden cursor-crosshair z-10"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Minimap diagram preview */}
      <div
        className="absolute inset-0 flex items-center justify-center opacity-30 pointer-events-none"
        style={{ transform: 'scale(0.1)', transformOrigin: 'center center' }}
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(svgContent, { USE_PROFILES: { svg: true }, ADD_TAGS: ['foreignObject'] }) }}
      />

      {/* Viewport indicator */}
      <div
        className="absolute border-2 border-indigo-500 bg-indigo-500/20 rounded transition-all duration-75"
        style={viewportStyle}
      />

      {/* Center crosshair */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gray-600/50" />
        <div className="absolute top-1/2 left-0 right-0 h-px bg-gray-600/50" />
      </div>
    </div>
  );
};

// ============================================================================
// Zoom Slider Component
// ============================================================================

interface ZoomSliderProps {
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onReset: () => void;
}

const ZoomSlider: React.FC<ZoomSliderProps> = ({ zoom, onZoomChange, onReset }) => {
  return (
    <div className="absolute bottom-3 left-3 flex items-center gap-2 bg-background/90 border border-border rounded-lg px-2 py-1.5 z-10">
      <button
        onClick={() => onZoomChange(Math.max(0.1, zoom - 0.5))}
        className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
        title="Zoom Out"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>

      <input
        type="range"
        min="10"
        max="1000"
        value={zoom * 100}
        onChange={(e) => onZoomChange(Number(e.target.value) / 100)}
        className="w-24 h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
        title={`Zoom: ${Math.round(zoom * 100)}%`}
      />

      <button
        onClick={() => onZoomChange(Math.min(10, zoom + 0.5))}
        className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
        title="Zoom In"
      >
        <Plus className="h-3.5 w-3.5" />
      </button>

      <span className="text-xs text-gray-400 w-12 text-center font-mono">
        {Math.round(zoom * 100)}%
      </span>

      <button
        onClick={onReset}
        className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
        title="Reset (100%)"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

// ============================================================================
// Relationship Legend Component
// ============================================================================

const RelationshipLegend: React.FC<{ show: boolean }> = ({ show }) => {
  if (!show) return null;

  const relationships = [
    {
      name: 'Inheritance',
      color: '#3b82f6',
      style: 'solid',
      desc: '상속 (extends)',
    },
    {
      name: 'Composition',
      color: '#f59e0b',
      style: 'solid',
      desc: '합성 (강한 소유)',
    },
    {
      name: 'Aggregation',
      color: '#22c55e',
      style: 'solid',
      desc: '집합 (약한 소유)',
    },
    {
      name: 'Dependency',
      color: '#a78bfa',
      style: 'dashed',
      desc: '의존 (사용)',
    },
    {
      name: 'Realization',
      color: '#22d3d1',
      style: 'dashed',
      desc: '구현 (implements)',
    },
    {
      name: 'Association',
      color: '#94a3b8',
      style: 'solid',
      desc: '연관 (참조)',
    },
  ];

  return (
    <div className="absolute top-3 left-3 bg-background/95 border border-border rounded-lg p-3 z-20 backdrop-blur-sm">
      <div className="text-xs font-semibold text-gray-300 mb-2 flex items-center gap-1.5">
        <Info className="h-3.5 w-3.5 text-indigo-400" />
        UML Relationship Types
      </div>
      <div className="space-y-1.5">
        {relationships.map((rel) => (
          <div key={rel.name} className="flex items-center gap-2">
            {/* Line preview */}
            <div className="w-10 h-0.5 relative flex items-center">
              <div
                className="absolute inset-0"
                style={{
                  boxShadow: `0 0 6px ${rel.color}80`,
                  height: rel.style === 'dashed' ? '2px' : '3px',
                  backgroundImage:
                    rel.style === 'dashed'
                      ? `repeating-linear-gradient(90deg, ${rel.color}, ${rel.color} 4px, transparent 4px, transparent 8px)`
                      : undefined,
                  backgroundColor: rel.style === 'dashed' ? 'transparent' : rel.color,
                }}
              />
              {/* Arrow head */}
              <div
                className="absolute right-0 w-0 h-0"
                style={{
                  borderLeft: `5px solid ${rel.color}`,
                  borderTop: '3px solid transparent',
                  borderBottom: '3px solid transparent',
                  filter: `drop-shadow(0 0 2px ${rel.color})`,
                }}
              />
            </div>
            {/* Label */}
            <div className="flex-1">
              <span className="text-xs font-medium" style={{ color: rel.color }}>
                {rel.name}
              </span>
              <span className="text-[10px] text-gray-500 ml-1.5">{rel.desc}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// Main Component Implementation
// ============================================================================

const MermaidDiagram: React.FC<MermaidDiagramProps> = ({
  code,
  title,
  className = '',
  onError,
  height = 600,
}) => {
  // Process height - support both number and string (like "100%")
  const heightStyle = typeof height === 'number' ? `${height}px` : height;
  const containerRef = useRef<HTMLDivElement>(null);
  const diagramContainerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [showCode, setShowCode] = useState(false);
  const [showMinimap, setShowMinimap] = useState(true);
  const [showLegend, setShowLegend] = useState(false);
  const [containerSize, setContainerSize] = useState({
    width: 800,
    height: 600,
  });

  // Update container size
  useEffect(() => {
    const updateSize = () => {
      if (diagramContainerRef.current) {
        setContainerSize({
          width: diagramContainerRef.current.clientWidth,
          height: diagramContainerRef.current.clientHeight,
        });
      }
    };

    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Render Mermaid diagram with enhanced styling
  useEffect(() => {
    const renderDiagram = async () => {
      if (!code.trim()) {
        setSvgContent('');
        return;
      }

      try {
        setError(null);
        // Dynamically load mermaid
        const mermaid = await getMermaid();
        const id = `mermaid-${Date.now()}`;
        const { svg } = await mermaid.render(id, code);

        // Enhance SVG with better line styles
        const enhancedSvg = svg
          // Make relationship lines thicker and more visible
          .replace(/stroke-width:\s*1/g, 'stroke-width: 2')
          .replace(/stroke-width:\s*0\.5/g, 'stroke-width: 1.5')
          // Add glow effect to lines
          .replace(/<line/g, '<line filter="url(#glow)"')
          // Ensure arrows are visible
          .replace(/marker-end="url\(#/g, 'marker-end="url(#');

        setSvgContent(enhancedSvg);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to render diagram';
        setError(errorMessage);
        onError?.(errorMessage);
      }
    };

    renderDiagram();
  }, [code, onError]);

  // Zoom controls - NO LIMITS
  const handleZoomIn = useCallback(() => {
    setZoom((prev) => prev * 1.25);
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => prev / 1.25);
  }, []);

  const handleZoomChange = useCallback((newZoom: number) => {
    setZoom(Math.max(0.1, newZoom)); // Only minimum limit for sanity
  }, []);

  const handleReset = useCallback(() => {
    setZoom(1);
    setPosition({ x: 0, y: 0 });
  }, []);

  const handleFitToScreen = useCallback(() => {
    setZoom(0.8);
    setPosition({ x: 0, y: 0 });
  }, []);

  // Pan controls
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 0) {
        setIsDragging(true);
        setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
      }
    },
    [position]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isDragging) {
        setPosition({
          x: e.clientX - dragStart.x,
          y: e.clientY - dragStart.y,
        });
      }
    },
    [isDragging, dragStart]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Wheel zoom - NO LIMITS
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    setZoom((prev) => Math.max(0.1, prev * delta));
  }, []);

  // Minimap navigation
  const handleMinimapNavigate = useCallback((x: number, y: number) => {
    setPosition({ x, y });
  }, []);

  // Download SVG
  const handleDownload = useCallback(() => {
    if (!svgContent) return;

    const blob = new Blob([svgContent], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title || 'diagram'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }, [svgContent, title]);

  // Copy code
  const handleCopyCode = useCallback(() => {
    navigator.clipboard.writeText(code);
  }, [code]);

  // Fullscreen
  const handleFullscreen = useCallback(() => {
    containerRef.current?.requestFullscreen?.();
  }, []);

  if (error) {
    return (
      <div className={`bg-red-900/20 border border-red-500/50 rounded-lg p-4 ${className}`}>
        <div className="flex items-center gap-2 text-red-400 mb-2">
          <span className="font-semibold">Diagram Error</span>
        </div>
        <pre className="text-sm text-red-300 whitespace-pre-wrap">{error}</pre>
        <div className="mt-4 p-3 bg-background rounded border border-border">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-gray-400">Source Code</span>
            <button
              onClick={handleCopyCode}
              className="text-xs text-gray-400 hover:text-white flex items-center gap-1"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
          </div>
          <pre className="text-xs text-gray-300 whitespace-pre-wrap overflow-x-auto">{code}</pre>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`bg-background rounded-lg border border-border overflow-hidden ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-card border-b border-border">
        <div className="flex items-center gap-3">
          {title && <span className="text-sm font-medium text-foreground">{title}</span>}
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <Move className="h-3 w-3" />
            <span>Drag to pan</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setShowLegend(!showLegend)}
            className={`p-1.5 rounded transition-colors ${
              showLegend ? 'bg-indigo-600 text-white' : 'hover:bg-gray-700 text-gray-400'
            }`}
            title={showLegend ? 'Hide Legend' : 'Show Legend'}
          >
            <Info className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowMinimap(!showMinimap)}
            className={`p-1.5 rounded transition-colors ${
              showMinimap ? 'bg-indigo-600 text-white' : 'hover:bg-gray-700 text-gray-400'
            }`}
            title={showMinimap ? 'Hide Minimap' : 'Show Minimap'}
          >
            <Map className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowCode(!showCode)}
            className={`p-1.5 rounded transition-colors ${
              showCode ? 'bg-indigo-600 text-white' : 'hover:bg-gray-700 text-gray-400'
            }`}
            title={showCode ? 'Show Diagram' : 'Show Code'}
          >
            {showCode ? <Eye className="h-4 w-4" /> : <Code className="h-4 w-4" />}
          </button>
          <div className="w-px h-4 bg-gray-700 mx-1" />
          <button
            onClick={handleZoomOut}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
            title="Zoom Out (no limit)"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            onClick={handleZoomIn}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
            title="Zoom In (no limit)"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            onClick={handleFitToScreen}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
            title="Fit to Screen"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            onClick={handleReset}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
            title="Reset View (100%)"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <div className="w-px h-4 bg-gray-700 mx-1" />
          <button
            onClick={handleFullscreen}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
            title="Fullscreen"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            onClick={handleDownload}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
            title="Download SVG"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            onClick={handleCopyCode}
            className="p-1.5 hover:bg-gray-700 rounded transition-colors text-gray-400"
            title="Copy Code"
          >
            <Copy className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Content */}
      {showCode ? (
        <div
          className="p-4 overflow-auto flex-1"
          style={{ height: heightStyle, minHeight: '400px' }}
        >
          <pre className="text-sm text-gray-300 whitespace-pre-wrap font-mono">{code}</pre>
        </div>
      ) : (
        <div
          ref={diagramContainerRef}
          className="relative overflow-hidden cursor-grab active:cursor-grabbing flex-1"
          style={{ height: heightStyle, minHeight: '400px' }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        >
          {/* SVG Filter for line glow effect */}
          <svg width="0" height="0" style={{ position: 'absolute' }}>
            <defs>
              <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="1" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
          </svg>

          {svgContent ? (
            <div
              className="absolute inset-0 flex items-center justify-center diagram-content"
              style={{
                transform: `translate(${position.x}px, ${position.y}px) scale(${zoom})`,
                transformOrigin: 'center center',
                transition: isDragging ? 'none' : 'transform 0.1s ease-out',
              }}
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(svgContent, { USE_PROFILES: { svg: true }, ADD_TAGS: ['foreignObject'] }) }}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-500">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
            </div>
          )}

          {/* Relationship Legend */}
          <RelationshipLegend show={showLegend} />

          {/* Zoom Slider */}
          <ZoomSlider zoom={zoom} onZoomChange={handleZoomChange} onReset={handleReset} />

          {/* Minimap */}
          {showMinimap && svgContent && (
            <Minimap
              svgContent={svgContent}
              zoom={zoom}
              position={position}
              containerSize={containerSize}
              onNavigate={handleMinimapNavigate}
            />
          )}
        </div>
      )}

      {/* Enhanced CSS for relationship lines and class diagram layout */}
      <style>{`
        /* ========================================
           ANIMATED LINE STYLES - UML UPGRADE
           ======================================== */

        /* Keyframe animations for line flow effects */
        @keyframes dashFlow {
          0% { stroke-dashoffset: 24; }
          100% { stroke-dashoffset: 0; }
        }

        @keyframes pulseGlow {
          0%, 100% { filter: drop-shadow(0 0 2px currentColor); }
          50% { filter: drop-shadow(0 0 8px currentColor); }
        }

        @keyframes lineShimmer {
          0% { stroke-opacity: 0.7; }
          50% { stroke-opacity: 1; }
          100% { stroke-opacity: 0.7; }
        }

        /* Base line styles - thicker and more visible */
        .diagram-content svg line,
        .diagram-content svg path:not(.label-container):not([fill]) {
          stroke-width: 3px !important;
          stroke-linecap: round !important;
          stroke-linejoin: round !important;
          transition: stroke-width 0.2s ease, filter 0.2s ease, stroke 0.2s ease !important;
        }

        /* All relationship lines - bright colors with glow */
        .diagram-content svg .relation,
        .diagram-content svg .edgePath path,
        .diagram-content svg .flowchart-link {
          stroke: #60a5fa !important;
          stroke-width: 3px !important;
          filter: drop-shadow(0 0 4px rgba(96, 165, 250, 0.6));
          animation: lineShimmer 3s ease-in-out infinite;
        }

        /* Hover effect on lines - brighter and thicker */
        .diagram-content svg .edgePath:hover path,
        .diagram-content svg .relation:hover,
        .diagram-content svg g:hover > path:not([fill]) {
          stroke-width: 5px !important;
          filter: drop-shadow(0 0 10px currentColor) !important;
          animation: pulseGlow 1s ease-in-out infinite !important;
        }

        /* Arrow markers - larger and more visible */
        .diagram-content svg marker path {
          fill: #60a5fa !important;
          stroke: none !important;
        }

        .diagram-content svg marker {
          overflow: visible !important;
        }

        /* ========================================
           INHERITANCE - Blue solid with arrow
           ======================================== */
        .diagram-content svg .inheritance path,
        .diagram-content svg path[marker-end*="inheritance"],
        .diagram-content svg .edgePath[id*="inheritance"] path {
          stroke: #3b82f6 !important;
          stroke-width: 3.5px !important;
          filter: drop-shadow(0 0 5px rgba(59, 130, 246, 0.7));
        }

        /* ========================================
           COMPOSITION - Orange filled diamond
           ======================================== */
        .diagram-content svg .composition path,
        .diagram-content svg path[marker-start*="composition"],
        .diagram-content svg .edgePath[id*="composition"] path {
          stroke: #f59e0b !important;
          stroke-width: 3.5px !important;
          filter: drop-shadow(0 0 5px rgba(245, 158, 11, 0.7));
        }

        /* ========================================
           AGGREGATION - Green empty diamond
           ======================================== */
        .diagram-content svg .aggregation path,
        .diagram-content svg path[marker-start*="aggregation"],
        .diagram-content svg .edgePath[id*="aggregation"] path {
          stroke: #22c55e !important;
          stroke-width: 3.5px !important;
          filter: drop-shadow(0 0 5px rgba(34, 197, 94, 0.7));
        }

        /* ========================================
           DEPENDENCY - Purple dashed with animation
           ======================================== */
        .diagram-content svg .dependency path,
        .diagram-content svg [stroke-dasharray],
        .diagram-content svg .edgePath[id*="dependency"] path {
          stroke: #a78bfa !important;
          stroke-width: 3px !important;
          stroke-dasharray: 12, 6 !important;
          animation: dashFlow 1s linear infinite !important;
          filter: drop-shadow(0 0 4px rgba(167, 139, 250, 0.6));
        }

        /* ========================================
           REALIZATION/IMPLEMENTS - Cyan dashed
           ======================================== */
        .diagram-content svg .realization path,
        .diagram-content svg path[marker-end*="lollipop"],
        .diagram-content svg .edgePath[id*="realization"] path {
          stroke: #22d3d1 !important;
          stroke-width: 3px !important;
          stroke-dasharray: 8, 4 !important;
          animation: dashFlow 1.5s linear infinite !important;
          filter: drop-shadow(0 0 4px rgba(34, 211, 209, 0.6));
        }

        /* ========================================
           ASSOCIATION - White/Gray solid
           ======================================== */
        .diagram-content svg .association path {
          stroke: #94a3b8 !important;
          stroke-width: 2.5px !important;
          filter: drop-shadow(0 0 3px rgba(148, 163, 184, 0.5));
        }

        /* ========================================
           EDGE LABELS - Better visibility
           ======================================== */
        .diagram-content svg .edgeLabel {
          background-color: rgba(30, 41, 59, 0.95) !important;
          padding: 4px 8px !important;
          border-radius: 6px !important;
          border: 1px solid rgba(71, 85, 105, 0.5) !important;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3) !important;
        }

        .diagram-content svg .edgeLabel span,
        .diagram-content svg .edgeLabel text {
          color: #e2e8f0 !important;
          fill: #e2e8f0 !important;
          font-size: 12px !important;
          font-weight: 500 !important;
        }

        /* Cardinality labels (1, *, 0..1, etc) */
        .diagram-content svg .edgeLabel .cardinality,
        .diagram-content svg text.cardinality {
          fill: #fbbf24 !important;
          font-weight: 600 !important;
          font-size: 13px !important;
        }

        /* ========================================
           CLASS BOXES - Modern styling
           ======================================== */
        .diagram-content svg .classGroup rect,
        .diagram-content svg .node rect {
          stroke-width: 2px !important;
          rx: 10px !important;
          ry: 10px !important;
          filter: drop-shadow(0 4px 12px rgba(0, 0, 0, 0.4));
          transition: filter 0.2s ease !important;
        }

        /* Hover effect on class boxes */
        .diagram-content svg .classGroup:hover rect,
        .diagram-content svg .node:hover rect {
          filter: drop-shadow(0 6px 20px rgba(99, 102, 241, 0.4)) !important;
          stroke: #6366f1 !important;
        }

        /* Class name labels */
        .diagram-content svg .classGroup text,
        .diagram-content svg .classLabel text,
        .diagram-content svg .nodeLabel {
          fill: #f1f5f9 !important;
          font-size: 14px !important;
          font-weight: 600 !important;
        }

        /* Stereotype labels <<interface>>, <<abstract>> */
        .diagram-content svg text[class*="stereotype"],
        .diagram-content svg .classTitle,
        .diagram-content svg .stereotype {
          fill: #c084fc !important;
          font-style: italic !important;
          font-size: 11px !important;
        }

        /* Method/property text */
        .diagram-content svg .classText,
        .diagram-content svg .member {
          font-size: 12px !important;
          fill: #cbd5e1 !important;
          font-family: 'JetBrains Mono', 'Fira Code', monospace !important;
        }

        /* Divider lines in class boxes */
        .diagram-content svg .classGroup line,
        .diagram-content svg .divider {
          stroke: #475569 !important;
          stroke-width: 1px !important;
        }

        /* ========================================
           INTERFACE MARKER (Lollipop)
           ======================================== */
        .diagram-content svg circle.interface {
          fill: none !important;
          stroke: #22d3d1 !important;
          stroke-width: 2px !important;
        }

        /* ========================================
           NOTES AND COMMENTS
           ======================================== */
        .diagram-content svg .note rect {
          fill: #fef3c7 !important;
          stroke: #f59e0b !important;
          stroke-width: 1px !important;
        }

        .diagram-content svg .note text {
          fill: #78350f !important;
        }

        /* ========================================
           SEQUENCE DIAGRAM SPECIFIC
           ======================================== */
        .diagram-content svg .activation0,
        .diagram-content svg .activation1 {
          fill: #334155 !important;
          stroke: #6366f1 !important;
        }

        .diagram-content svg .actor-line {
          stroke: #475569 !important;
          stroke-dasharray: 4, 4 !important;
        }

        /* ========================================
           FLOWCHART SPECIFIC
           ======================================== */
        .diagram-content svg .cluster rect {
          fill: rgba(30, 41, 59, 0.5) !important;
          stroke: #475569 !important;
          stroke-dasharray: 5, 5 !important;
          rx: 12px !important;
          ry: 12px !important;
        }

        .diagram-content svg .cluster text {
          fill: #94a3b8 !important;
          font-weight: 500 !important;
        }
      `}</style>
    </div>
  );
};

export default MermaidDiagram;
