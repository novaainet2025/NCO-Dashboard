import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  X, RefreshCw, Layers, Palette, Type, Code, Eye, FileJson, 
  ChevronRight, ChevronDown, Monitor, Smartphone, Tablet,
  Box, Sparkles, Wand2, Copy, Check, Info, MousePointer, 
  Layout, Search, Filter, Terminal, Component, Zap, Globe, FileCode
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AIReadyWebSnapshot, AIComponentNode, ComponentType } from '../../lib/web-downloader/types/ai-snapshot.schema';
import { cn } from '@/lib/utils';

interface AIUnifiedAnalysisViewerProps {
  taskId?: string;
  onClose: () => void;
}

type TabType = 'design' | 'component' | 'skills' | 'animation' | 'preview' | 'prompt' | 'json';

function generatePreviewHTML(component: AIComponentNode, snapshot: AIReadyWebSnapshot | null, forceResponsive: boolean): string {
  const cssVars = Object.entries(snapshot?.designTokens.colors || {})
    .map(([k, v]) => `--${k}: ${v.value};`)
    .join('\n');

  const componentStyles = component.props.classes
    .map(c => `.${c} { /* Tailwind class placeholder */ }`)
    .join('\n');

  const inlineStyles = Object.entries(component.styles.computed)
    .filter(([k]) => !['width', 'height', 'position', 'left', 'top', 'margin'].includes(k))
    .map(([k, v]) => `${k}: ${v}`)
    .join(';');

  const responsiveCSS = forceResponsive ? `
    * { max-width: 100% !important; box-sizing: border-box; }
    html, body { width: 100%; overflow-x: hidden; }
  ` : '';

  const content = component.props.text || (component.props.src ? `<img src="${component.props.src}" alt="Preview" />` : '');

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <script src="https://cdn.tailwindcss.com"></script>
        <style>
          body { margin: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: transparent; }
          :root { ${cssVars} }
          ${componentStyles}
          ${responsiveCSS}
        </style>
      </head>
      <body>
        <${component.props.tagName} 
          class="${component.props.classes.join(' ')}"
          style="${inlineStyles}"
        >
          ${content}
        </${component.props.tagName}>
      </body>
    </html>
  `;
}

export default function AIUnifiedAnalysisViewer({ taskId, onClose }: AIUnifiedAnalysisViewerProps) {
  const [data, setData] = useState<any | null>(null);
  const [snapshot, setSnapshot] = useState<AIReadyWebSnapshot | null>(null);
  const [pages, setPages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('design');
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [hoveredComponentId, setHoveredComponentId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [canvasScale, setCanvasScale] = useState(1);
  const [showOverlays, setShowOverlays] = useState(true);
  const [copied, setCopied] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);

  const canvasRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const fetchSnapshot = async () => {
    setLoading(true);
    setError(null);
    try {
      const url = taskId 
        ? `/api/downloader/tasks/${taskId}/analysis` 
        : '/api/web-downloader/analysis/all';
        
      const res = await fetch(url);
      if (!res.ok) throw new Error('No analysis data found');
      const json = await res.json();
      
      setData(json);
      
      if (json.pages && Array.isArray(json.pages)) {
         setPages(json.pages);
         if (json.pages.length > 0) {
            setSnapshot(json.pages[0].snapshot);
         } else {
            setError("No analyzed pages found. Please run analysis first.");
         }
      } else {
         setPages([{ id: 'root', snapshot: json }]);
         setSnapshot(json); 
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSnapshot();
  }, [taskId]);

  const handlePageChange = (index: number) => {
     if (!pages[index]) return;
     setCurrentPageIndex(index);
     setSnapshot(pages[index].snapshot);
     setSelectedComponentId(null);
  };

  const selectedComponent = useMemo(() => {
    if (!snapshot || !selectedComponentId) return null;
    return snapshot.components.find(c => c.id === selectedComponentId) || null;
  }, [snapshot, selectedComponentId]);

  useEffect(() => {
    if (selectedComponentId) {
      // 1. Scroll Canvas Overlay into View
      const overlayEl = document.getElementById(`overlay-${selectedComponentId}`);
      if (overlayEl) {
        overlayEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      }

      // 2. Scroll Sidebar Tree Item into View
      const treeItemEl = document.getElementById(`tree-item-${selectedComponentId}`);
      if (treeItemEl) {
        treeItemEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [selectedComponentId]);

  const filteredComponents = useMemo(() => {
    if (!snapshot) return [];
    if (!searchTerm) return snapshot.components.filter(c => !c.parentId);
    return snapshot.components.filter(c => 
      c.type.toLowerCase().includes(searchTerm.toLowerCase()) || 
      c.props.tagName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.id.includes(searchTerm)
    );
  }, [snapshot, searchTerm]);

  const componentsByType = useMemo(() => {
    if (!snapshot) return {};
    const groups: Record<string, AIComponentNode[]> = {};
    snapshot.components.forEach(c => {
      if (!groups[c.type]) groups[c.type] = [];
      groups[c.type].push(c);
    });
    return groups;
  }, [snapshot]);

  const skillsAnalysis = useMemo(() => {
    if (!snapshot) return null;
    const skills = new Set<string>();
    const classes = new Set<string>();
    
    snapshot.components.forEach(c => {
      // 1. Analyze Classes
      if (c.props.classes && Array.isArray(c.props.classes)) {
        c.props.classes.forEach(cls => {
          classes.add(cls);
          if (cls.includes('grid')) skills.add('CSS Grid');
          if (cls.includes('flex')) skills.add('Flexbox');
          if (cls.startsWith('animate-') || cls.includes('transition')) skills.add('CSS Animations');
          if (cls.startsWith('text-')) skills.add('Tailwind Typography');
          if (cls.startsWith('bg-') || cls.startsWith('border-')) skills.add('Tailwind Colors');
          if (cls.includes('shadow')) skills.add('CSS Shadows');
        });
      }

      // 2. Analyze Computed Styles (Fallback)
      const computed = c.styles.computed;
      if (computed.display === 'grid') skills.add('CSS Grid');
      if (computed.display === 'flex') skills.add('Flexbox');
      if (computed.position === 'sticky') skills.add('Sticky Positioning');
      if (computed.backgroundImage?.includes('gradient')) skills.add('CSS Gradients');
      
      // 3. Analyze Attributes
      if (c.props.tagName === 'canvas') skills.add('Canvas API');
      if (c.props.tagName === 'svg') skills.add('SVG');
      if (c.props.tagName === 'video') skills.add('HTML5 Video');
      if (c.props.attributes['data-aos']) skills.add('AOS Animation');
      if (c.props.attributes['data-framer-name']) skills.add('Framer Motion');
      
      // 4. Existing Animation Data
      if (c.animations && c.animations.length > 0) skills.add('Web Animations API');
    });

    return {
      totalClasses: classes.size,
      detectedSkills: Array.from(skills).sort(),
      topClasses: Array.from(classes).slice(0, 20)
    };
  }, [snapshot]);

  const sortedComponentsForOverlays = useMemo(() => {
    if (!snapshot) return [];
    // Sort by area (descending) so smaller elements appear on top in DOM order (if z-index matches)
    // Actually, simply relying on DOM order: Last one paints on top.
    // So we want Big First, Small Last.
    return [...snapshot.components].sort((a, b) => {
      const areaA = a.styles.boxModel.width * a.styles.boxModel.height;
      const areaB = b.styles.boxModel.width * b.styles.boxModel.height;
      return areaA - areaB ? -1 : 1; // descending? No.
      // If we render Big first, Small last. Small covers Big.
      // AreaA > AreaB => return -1 (A comes first).
      return areaB - areaA;
    });
  }, [snapshot]);

  // Viewport State for Preview
  const [previewViewport, setPreviewViewport] = useState<{ width: string; height: string; label: string }>({ width: '100%', height: '100%', label: 'Full' });
  const [forceResponsive, setForceResponsive] = useState(false);

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!snapshot || !canvasRef.current) return;
    
    // Calculate click coordinates relative to the unscaled image
    const rect = canvasRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / canvasScale;
    const y = (e.clientY - rect.top) / canvasScale;

    // Find smallest component containing the point
    let bestMatch: AIComponentNode | null = null;
    let minArea = Infinity;

    snapshot.components.forEach(comp => {
      const box = comp.styles.boxModel;
      if (x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height) {
        const area = box.width * box.height;
        if (area < minArea) {
          minArea = area;
          bestMatch = comp;
        }
      }
    });

    if (bestMatch) {
      setSelectedComponentId((bestMatch as AIComponentNode).id);
    }
  };

  const hasExplicitAnimations = useMemo(() => 
    snapshot?.components.some(c => c.animations && c.animations.length > 0) ?? false, 
  [snapshot]);

  const hasInferredAnimations = useMemo(() => 
    snapshot?.components.some(c => c.props.classes.some(cls => cls.startsWith('animate-') || cls.includes('transition'))) ?? false, 
  [snapshot]);

  const handleCopyAIPrompt = () => {
    if (!selectedComponent || !snapshot) return;

    const prompt = generateAIPrompt(selectedComponent, snapshot);
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyFullProject = () => {
    if (!snapshot) return;
    const prompt = generateFullProjectPrompt(snapshot, pages);
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading && !snapshot) {
    return (
      <div className="fixed inset-0 z-50 bg-[#0a0a0c] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="w-12 h-12 text-blue-500 animate-spin" />
          <p className="text-gray-400 animate-pulse">Analyzing Web Structure...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0a0c] text-gray-200 flex flex-col font-sans">
      <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-[#0f0f12]">
        <div className="flex items-center gap-4">
          <div className="p-2 bg-blue-600/20 rounded-lg">
            <Sparkles className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold flex items-center gap-2">
              AI Web Discovery <span className="text-xs px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-full">v2.3</span>
            </h1>
            <p className="text-xs text-gray-500 truncate max-w-md">
              {snapshot?.metadata.url || 'Loading...'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {pages.length > 1 && (
            <div className="flex bg-white/5 rounded-lg p-1 mr-4">
              {pages.map((p, idx) => (
                 <button
                   key={idx}
                   onClick={() => handlePageChange(idx)}
                   className={cn(
                     "px-3 py-1.5 rounded text-xs transition",
                     currentPageIndex === idx ? "bg-blue-600 text-white" : "text-gray-400 hover:text-white"
                   )}
                 >
                   Page {idx + 1}
                 </button>
              ))}
            </div>
          )}

          <div className="flex bg-white/5 rounded-lg p-1">
             <button className="p-1.5 hover:bg-white/10 rounded transition text-gray-400" title="Desktop View"><Monitor className="w-4 h-4" /></button>
             <button className="p-1.5 hover:bg-white/10 rounded transition text-gray-400" title="Tablet View"><Tablet className="w-4 h-4" /></button>
             <button className="p-1.5 hover:bg-white/10 rounded transition text-gray-400" title="Mobile View"><Smartphone className="w-4 h-4" /></button>
          </div>
          <div className="w-px h-6 bg-white/10 mx-1" />
          <button 
            onClick={fetchSnapshot}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition text-sm font-medium"
          >
            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            Refresh
          </button>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        <aside className="w-72 border-r border-white/10 flex flex-col bg-[#0f0f12]">
          <div className="p-4 border-b border-white/10">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input 
                type="text" 
                placeholder="Search components..." 
                className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
            <div className="mb-4">
              <h3 className="text-xs font-bold text-gray-500 px-2 mb-2 uppercase tracking-wider">Categories</h3>
              <div className="space-y-1">
                {Object.entries(componentsByType).map(([type, comps]) => (
                  <details key={type} className="group">
                    <summary className="flex items-center justify-between px-2 py-1.5 hover:bg-white/5 rounded cursor-pointer text-sm text-gray-400 group-open:text-blue-400">
                      <span className="flex items-center gap-2">
                        <ComponentIcon type={type} />
                        <span className="capitalize">{type}s</span>
                      </span>
                      <span className="text-xs bg-white/5 px-1.5 rounded">{comps.length}</span>
                    </summary>
                    <div className="pl-6 mt-1 space-y-0.5 border-l border-white/10 ml-3">
                      {comps.map(c => (
                        <div 
                          key={c.id}
                          onClick={() => setSelectedComponentId(c.id)}
                          className={cn(
                            "px-2 py-1 text-xs cursor-pointer rounded hover:bg-white/5 truncate",
                            selectedComponentId === c.id ? "text-blue-400 bg-blue-500/10" : "text-gray-500"
                          )}
                        >
                          #{c.id.slice(0,6)} {c.props.text ? `- ${c.props.text.slice(0,10)}...` : ''}
                        </div>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              <h3 className="text-xs font-bold text-gray-500 px-2 mb-2 uppercase tracking-wider">DOM Tree</h3>
              <div className="space-y-1">
                {snapshot?.components.filter(c => !c.parentId || searchTerm).map(comp => (
                  <ComponentTreeItem 
                    key={comp.id} 
                    component={comp} 
                    snapshot={snapshot}
                    selectedId={selectedComponentId}
                    hoveredId={hoveredComponentId}
                    onSelect={setSelectedComponentId}
                    onHover={setHoveredComponentId}
                    searchTerm={searchTerm}
                  />
                ))}
              </div>
            </div>
          </div>
        </aside>

        <section className="flex-1 relative bg-[#141418] overflow-hidden flex flex-col">
          <div className="absolute top-4 left-4 z-20 flex gap-2">
            <button 
              onClick={() => setShowOverlays(!showOverlays)}
              className={cn(
                "px-3 py-1.5 rounded-full text-xs font-medium border flex items-center gap-2 transition",
                showOverlays ? "bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/20" : "bg-white/5 border-white/10 text-gray-400"
              )}
            >
              <MousePointer className="w-3 h-3" />
              {showOverlays ? "Hide Overlays" : "Show Overlays"}
            </button>
            <div className="px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-mono text-gray-500 flex items-center">
              SCALE: {Math.round(canvasScale * 100)}%
            </div>
          </div>

          <div className="flex-1 overflow-auto flex items-start justify-center p-12 scrollbar-hide">
            <div 
              ref={canvasRef}
              className="relative shadow-2xl bg-black transition-transform duration-200 ease-out cursor-crosshair"
              onClick={handleCanvasClick}
              style={{ 
                width: snapshot?.metadata.viewport.width || 1920,
                transform: `scale(${canvasScale})`,
                transformOrigin: 'top center',
                marginTop: '20px',
                marginBottom: '100px' // Add space for scrolling
              }}
            >
              <img 
                ref={imgRef}
                src={taskId ? `/api/downloader/tasks/${taskId}/analysis/image` : "/api/web-downloader/latest/image"}
                alt="Full Page"
                className="w-full h-auto block"
                onLoad={(e) => {
                   if (canvasRef.current && canvasRef.current.parentElement) {
                      const containerWidth = canvasRef.current.parentElement.clientWidth;
                      const imageWidth = e.currentTarget.naturalWidth || 1920;
                      // Fit to width by default, but max 1.0
                      const fitScale = (containerWidth - 80) / imageWidth; // 80px padding
                      setCanvasScale(Math.min(1, Math.max(0.1, fitScale)));
                   }
                }}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  e.currentTarget.parentElement!.style.height = '1080px';
                  e.currentTarget.parentElement!.style.backgroundColor = '#1a1a1a';
                }}
              />
              
              <AnimatePresence>
                {showOverlays && sortedComponentsForOverlays.map(comp => {
                  const isSelected = selectedComponentId === comp.id;
                  const isHovered = hoveredComponentId === comp.id;
                  const box = comp.styles.boxModel;

                  if (box.width < 1 && box.height < 1) return null;

                  return (
                    <div 
                      key={comp.id}
                      id={`overlay-${comp.id}`}
                      className={cn(
                        "absolute transition-all duration-150 cursor-crosshair",
                        isSelected ? "z-50 ring-4 ring-magenta-500 bg-magenta-500/10 shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]" : 
                        isHovered ? "z-40 ring-2 ring-cyan-400 bg-cyan-400/10" : "z-10 hover:ring-1 hover:ring-cyan-400/50 border border-white/5"
                      )}
                      style={{
                        left: box.x,
                        top: box.y,
                        width: box.width,
                        height: box.height
                      }}
                      onMouseEnter={(e) => {
                        e.stopPropagation();
                        setHoveredComponentId(comp.id);
                      }}
                      onMouseLeave={(e) => {
                        e.stopPropagation();
                        setHoveredComponentId(null);
                      }}
                      onClick={(e) => {
                        e.stopPropagation(); // Stop bubbling to prevent parent selection
                        setSelectedComponentId(comp.id);
                      }}
                    >
                      {(isSelected || isHovered) && (
                        <div className={cn(
                          "absolute top-0 left-0 -translate-y-full px-2 py-0.5 text-[10px] font-bold rounded-t whitespace-nowrap shadow-lg z-50",
                          isSelected ? "bg-magenta-600 text-white" : "bg-cyan-600 text-white"
                        )}>
                          &lt;{comp.type}&gt; #{comp.id.slice(0, 6)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </AnimatePresence>
            </div>
          </div>

          <div className="h-10 border-t border-white/10 bg-[#0f0f12] px-4 flex items-center justify-between text-[10px] text-gray-500">
             <div className="flex gap-4">
                <span className="flex items-center gap-1"><Info className="w-3 h-3" /> Click elements on the canvas to inspect structure</span>
             </div>
             <div className="flex gap-2 items-center">
                <span>ZOOM</span>
                <input 
                  type="range" 
                  min="0.1" max="1.5" step="0.05" 
                  value={canvasScale} 
                  onChange={(e) => setCanvasScale(parseFloat(e.target.value))}
                  className="w-24 accent-blue-500"
                />
             </div>
          </div>
        </section>

        <aside className="w-[500px] border-l border-white/10 flex flex-col bg-[#0f0f12]">
          <div className="flex border-b border-white/10 bg-black/20 overflow-x-auto">
            {[
              { id: 'design', label: 'Design', icon: Palette },
              { id: 'component', label: 'Structure', icon: Layout },
              { id: 'skills', label: 'Skills', icon: Zap },
              { id: 'animation', label: 'Animation', icon: Sparkles },
              { id: 'prompt', label: 'AI Prompt', icon: Wand2 },
              { id: 'json', label: 'JSON', icon: FileJson },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as TabType)}
                className={cn(
                  "flex-1 py-3 px-3 text-xs font-medium flex items-center justify-center gap-2 transition-all border-b-2 whitespace-nowrap",
                  activeTab === tab.id ? "text-blue-400 border-blue-500 bg-blue-500/5" : "text-gray-500 border-transparent hover:text-gray-300 hover:bg-white/5"
                )}
              >
                <tab.icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            {activeTab === 'design' && snapshot && (
              <DesignTokensPanel snapshot={snapshot} />
            )}

            {activeTab === 'component' && (
              <ComponentStructurePanel selectedComponent={selectedComponent} />
            )}

            {activeTab === 'skills' && skillsAnalysis && (
              <div className="p-6 space-y-6">
                <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg">
                  <h3 className="text-sm font-bold text-blue-400 mb-2 flex items-center gap-2">
                    <Zap className="w-4 h-4" /> Detected Frontend Skills
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {skillsAnalysis.detectedSkills.map(skill => (
                      <span key={skill} className="px-2 py-1 bg-blue-500/20 text-blue-300 rounded text-xs border border-blue-500/30">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'animation' && (
              <div className="p-6 space-y-4">
                <h3 className="text-sm font-bold text-purple-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" /> Detected Animations
                </h3>
                
                {/* 1. Explicit Animations (from Extractor) */}
                {hasExplicitAnimations && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-gray-500">Keyframe Animations</h4>
                    {(snapshot?.components || []).filter(c => c.animations && c.animations.length > 0).map(c => (
                       <div key={c.id} className="p-3 bg-white/5 rounded-lg border border-white/10 cursor-pointer hover:bg-white/10" onClick={() => setSelectedComponentId(c.id)}>
                          <div className="flex justify-between mb-1">
                            <span className="text-xs font-bold text-gray-300">{c.type}</span>
                            <span className="text-[10px] text-purple-400">{c.animations![0].type}</span>
                          </div>
                          <div className="text-[10px] font-mono text-gray-500">
                            Trigger: {c.animations![0].trigger}
                          </div>
                       </div>
                    ))}
                  </div>
                )}

                {/* 2. Inferred Animations (CSS/Class based) */}
                <div className="space-y-2">
                   <h4 className="text-xs font-bold text-gray-500">Inferred Transitions & Effects</h4>
                   {(snapshot?.components || [])
                      .filter(c => c.props.classes.some(cls => cls.startsWith('animate-') || cls.includes('transition') || cls.includes('hover:')))
                      .slice(0, 10) // Limit to top 10 to avoid lag
                      .map(c => (
                        <div key={`inferred-${c.id}`} className="p-2 bg-white/5 rounded border border-white/5 flex justify-between items-center cursor-pointer hover:bg-white/10" onClick={() => setSelectedComponentId(c.id)}>
                           <span className="text-xs text-gray-400">{c.type} #{c.id.slice(0,4)}</span>
                           <div className="flex gap-1">
                              {c.props.classes.filter(cls => cls.startsWith('animate-')).map(cls => (
                                <span key={cls} className="text-[9px] px-1 bg-purple-500/20 text-purple-300 rounded">{cls}</span>
                              ))}
                              {c.props.classes.filter(cls => cls.includes('transition')).length > 0 && (
                                <span className="text-[9px] px-1 bg-blue-500/20 text-blue-300 rounded">transition</span>
                              )}
                           </div>
                        </div>
                      ))
                   }
                </div>

                {!hasExplicitAnimations && !hasInferredAnimations && (
                  <div className="text-center text-gray-500 py-8 border border-dashed border-white/10 rounded-lg">
                    No animations detected via Keyframes or Tailwind classes.
                  </div>
                )}
              </div>
            )}

            {activeTab === 'preview' && selectedComponent && (
              <div className="flex-1 flex flex-col bg-[#1e1e1e] h-full">
                <div className="p-2 border-b border-white/10 flex justify-between items-center bg-[#252526]">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-gray-400">Live Preview (Isolated)</span>
                    <div className="flex bg-black/50 rounded-lg p-0.5 border border-white/10">
                      <button 
                        onClick={() => setPreviewViewport({ width: '100%', height: '100%', label: 'Full' })}
                        className={cn("p-1.5 rounded hover:bg-white/10 transition", previewViewport.label === 'Full' && "bg-blue-600 text-white")}
                        title="Full Width"
                      >
                        <Monitor className="w-3 h-3" />
                      </button>
                      <button 
                        onClick={() => setPreviewViewport({ width: '768px', height: '100%', label: 'Tablet' })}
                        className={cn("p-1.5 rounded hover:bg-white/10 transition", previewViewport.label === 'Tablet' && "bg-blue-600 text-white")}
                        title="Tablet (768px)"
                      >
                        <Tablet className="w-3 h-3" />
                      </button>
                      <button 
                        onClick={() => setPreviewViewport({ width: '375px', height: '100%', label: 'Mobile' })}
                        className={cn("p-1.5 rounded hover:bg-white/10 transition", previewViewport.label === 'Mobile' && "bg-blue-600 text-white")}
                        title="Mobile (375px)"
                      >
                        <Smartphone className="w-3 h-3" />
                      </button>
                    </div>
                    <button
                      onClick={() => setForceResponsive(!forceResponsive)}
                      className={cn(
                        "px-2 py-1 text-xs rounded border transition",
                        forceResponsive ? "bg-green-600 border-green-500 text-white" : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10"
                      )}
                      title="Force components to fit width (max-width: 100%)"
                    >
                      Fit Width
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <div className="px-2 py-0.5 rounded bg-black/50 text-[10px] text-gray-500 font-mono">
                      {selectedComponent.styles.boxModel.width}px x {selectedComponent.styles.boxModel.height}px
                    </div>
                  </div>
                </div>
                <div className="flex-1 p-8 flex items-start justify-center bg-[url('https://transparent-textures.patterns.s3.amazonaws.com/carbon_fibre.png')] overflow-auto">
                  <div 
                    className="bg-white shadow-2xl transition-all duration-300 ease-in-out border border-white/20"
                    style={{ width: previewViewport.width, height: previewViewport.height, minHeight: '400px' }}
                  >
                    <iframe
                      title="Component Preview"
                      className="w-full h-full border-0"
                      srcDoc={generatePreviewHTML(selectedComponent, snapshot, forceResponsive)}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'prompt' && (
              <div className="p-4 space-y-3">
                {selectedComponent ? (
                  <button
                    onClick={handleCopyAIPrompt}
                    className="w-full py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition shadow-lg shadow-purple-900/20"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? "Copied!" : "Copy Component Prompt"}
                  </button>
                ) : (
                  <button
                    onClick={handleCopyFullProject}
                    className="w-full py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-sm font-bold flex items-center justify-center gap-2 transition"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Layers className="w-4 h-4" />}
                    {copied ? "Copied!" : "Copy Full Project Context"}
                  </button>
                )}
                
                <p className="text-xs text-center text-gray-500 mt-2">
                  {selectedComponent 
                    ? "Optimized for AI tools: Includes computed styles & tokens." 
                    : "Select a component to generate a specific reconstruction prompt."}
                </p>
              </div>
            )}

            {activeTab === 'json' && (
              <div className="p-4 h-full bg-black/40">
                <pre className="font-mono text-[10px] text-green-500 leading-tight h-full overflow-auto">
                  {JSON.stringify(selectedComponent || snapshot, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}

function ComponentStructurePanel({ selectedComponent }: { selectedComponent: AIComponentNode | null }) {
  if (!selectedComponent) {
    return <EmptyInspectorState message="Select a component on the canvas to view structure" icon={MousePointer} />;
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Box className="w-4 h-4 text-blue-400" />
          Component Structure
        </h3>
        <span className="text-[10px] font-mono px-2 py-0.5 bg-white/5 rounded border border-white/10">ID: {selectedComponent.id.slice(0, 8)}</span>
      </div>

      <div className="space-y-4">
        <section>
          <h4 className="text-[10px] font-bold text-gray-500 mb-2 uppercase tracking-wider">Properties</h4>
          <div className="bg-black/40 rounded-lg border border-white/5 p-3 space-y-2">
            <PropItem label="Tag" value={selectedComponent.props.tagName} color="text-purple-400" />
            {selectedComponent.props.text && <PropItem label="Text" value={selectedComponent.props.text} />}
            {selectedComponent.props.src && <PropItem label="Source" value={selectedComponent.props.src} color="text-blue-400 underline" />}
            {selectedComponent.props.href && <PropItem label="Link" value={selectedComponent.props.href} color="text-green-400" />}
          </div>
        </section>

        <section>
          <h4 className="text-[10px] font-bold text-gray-500 mb-2 uppercase tracking-wider">Computed Styles</h4>
          <div className="bg-black/40 rounded-lg border border-white/5 p-3 space-y-1 font-mono text-[10px]">
            {Object.entries(selectedComponent.styles.computed).slice(0, 15).map(([key, val]) => (
              <div key={key} className="flex justify-between border-b border-white/5 py-1 last:border-0">
                <span className="text-gray-500">{key}:</span>
                <span className="text-blue-300">{val}</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h4 className="text-[10px] font-bold text-gray-500 mb-2 uppercase tracking-wider">Tailwind / Classes</h4>
          <div className="flex flex-wrap gap-1">
            {selectedComponent.props.classes.map((cls, i) => (
              <span key={i} className="px-2 py-1 bg-blue-500/10 text-blue-400 rounded text-[10px] border border-blue-500/20">{cls}</span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function ComponentTreeItem({ 
  component, 
  snapshot, 
  selectedId, 
  hoveredId,
  onSelect, 
  onHover,
  level = 0,
  searchTerm
}: { 
  component: AIComponentNode, 
  snapshot: AIReadyWebSnapshot,
  selectedId: string | null,
  hoveredId: string | null,
  onSelect: (id: string) => void,
  onHover: (id: string | null) => void,
  level?: number,
  searchTerm?: string
}) {
  const [expanded, setExpanded] = useState(level < 2 || !!searchTerm);
  const isSelected = selectedId === component.id;
  const isHovered = hoveredId === component.id;
  
  const children = useMemo(() => {
    return snapshot.components.filter(c => c.parentId === component.id);
  }, [snapshot, component.id]);

  const hasChildren = children.length > 0;

  return (
    <div className="select-none">
      <div 
        id={`tree-item-${component.id}`}
        className={cn(
          "group flex items-center gap-1 px-2 py-1 cursor-pointer rounded transition",
          isSelected ? "bg-blue-600 text-white" : isHovered ? "bg-white/10 text-blue-300" : "hover:bg-white/5 text-gray-400"
        )}
        style={{ paddingLeft: `${(level * 12) + 8}px` }}
        onClick={() => onSelect(component.id)}
        onMouseEnter={() => onHover(component.id)}
        onMouseLeave={() => onHover(null)}
      >
        <button 
          onClick={(e) => {
            e.stopPropagation();
            setExpanded(!expanded);
          }}
          className={cn("p-0.5 hover:bg-white/10 rounded transition", !hasChildren && "opacity-0 cursor-default")}
        >
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
        <div className={cn("p-1 rounded bg-black/40", isSelected ? "text-blue-200" : "text-gray-500")}>
           <ComponentIcon type={component.type} />
        </div>
        <span className="text-xs truncate font-medium flex-1">
          {component.type} <span className="text-[9px] opacity-40 font-mono">#{component.id.slice(0, 4)}</span>
        </span>
        {component.props.text && (
          <span className="text-[9px] opacity-30 truncate max-w-[60px] italic">"{component.props.text.slice(0, 10)}"</span>
        )}
      </div>
      
      {hasChildren && (expanded || searchTerm) && (
        <div className="mt-0.5">
          {children.map(child => (
            <ComponentTreeItem 
              key={child.id} 
              component={child} 
              snapshot={snapshot}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onSelect={onSelect}
              onHover={onHover}
              level={level + 1}
              searchTerm={searchTerm}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ComponentIcon({ type }: { type: string }) {
  switch(type) {
    case 'nav': return <Layout className="w-3 h-3" />;
    case 'hero': return <Sparkles className="w-3 h-3" />;
    case 'button': return <MousePointer className="w-3 h-3" />;
    case 'input': return <Terminal className="w-3 h-3" />;
    case 'card': return <Box className="w-3 h-3" />;
    case 'image': return <Eye className="w-3 h-3" />;
    default: return <Component className="w-3 h-3" />;
  }
}

function DesignTokensPanel({ snapshot }: { snapshot: AIReadyWebSnapshot }) {
  return (
    <div className="p-6 space-y-8">
      <section>
        <h3 className="text-xs font-bold text-gray-500 mb-4 uppercase tracking-widest flex items-center gap-2">
          <Palette className="w-3.5 h-3.5 text-blue-400" />
          Color Palette
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(snapshot.designTokens.colors).map(([id, color]) => (
            <div key={id} className="p-2 bg-black/40 rounded-lg border border-white/5 flex items-center gap-3">
              <div 
                className="w-8 h-8 rounded-md shadow-inner border border-white/10" 
                style={{ backgroundColor: color.value }} 
              />
              <div className="min-w-0">
                <div className="text-[10px] font-mono text-gray-300 truncate">{color.value}</div>
                <div className="text-[9px] text-gray-600">{color.usageCount} usages</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h3 className="text-xs font-bold text-gray-500 mb-4 uppercase tracking-widest flex items-center gap-2">
          <Type className="w-3.5 h-3.5 text-purple-400" />
          Typography
        </h3>
        <div className="space-y-3">
          {Object.entries(snapshot.designTokens.typography).slice(0, 5).map(([id, font]) => (
            <div key={id} className="p-3 bg-black/40 rounded-lg border border-white/5">
              <div className="text-[9px] text-gray-600 mb-1 font-mono">{font.fontFamily} • {font.fontSize}</div>
              <div style={{ fontFamily: font.fontFamily, fontSize: '14px' }} className="text-white truncate">
                Sphinx of black quartz, judge my vow.
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function PropItem({ label, value, color = "text-gray-300" }: { label: string, value: string, color?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[9px] text-gray-600 font-bold uppercase">{label}</span>
      <span className={cn("text-[11px] truncate font-mono", color)} title={value}>{value}</span>
    </div>
  );
}

function EmptyInspectorState({ message, icon: Icon }: { message: string, icon: any }) {
  return (
    <div className="h-[400px] flex flex-col items-center justify-center text-center p-8 opacity-40">
      <Icon className="w-12 h-12 mb-4 text-gray-600" />
      <p className="text-sm">{message}</p>
    </div>
  );
}

function generateAIPrompt(component: AIComponentNode, snapshot: AIReadyWebSnapshot): string {
  const designTokens = snapshot.designTokens;
  
  return `### AI / CURSOR TASK: RECONSTRUCT COMPONENT
I need you to recreate a specific UI component from an existing website with 100% pixel-perfect accuracy.
Target Framework: React 19 + Tailwind CSS + Framer Motion + Lucide React.

## 1. COMPONENT IDENTITY
- Type: ${component.type}
- HTML Tag: ${component.props.tagName}
- ID: ${component.id}
- Dimensions: ${component.styles.boxModel.width}px x ${component.styles.boxModel.height}px

## 2. DESIGN SYSTEM CONTEXT (Strict Compliance)
Colors:
${Object.entries(designTokens.colors).map(([id, c]) => `- ${id}: ${c.value} (Used ${c.usageCount} times)`).join('\n')}

Typography:
${Object.entries(designTokens.typography).slice(0, 3).map(([id, t]) => `- ${t.fontFamily} ${t.fontSize} ${t.fontWeight}`).join('\n')}

## 3. EXACT STYLING (Tailwind Only)
The component MUST use these exact Tailwind classes if possible, or arbitrary values (e.g., \`w-[350px]\`) if no utility matches.
Classes Found: ${component.props.classes.join(' ')}

### CRITICAL: COMPUTED STYLES (Source of Truth)
Use these values to verify the visual result. If Tailwind classes don't match these values, use custom CSS or arbitrary values.
${Object.entries(component.styles.computed)
  .filter(([k]) => ['background-color', 'color', 'font-size', 'font-weight', 'border-radius', 'box-shadow', 'padding', 'margin', 'display', 'flex-direction', 'justify-content', 'align-items', 'gap'].includes(k))
  .map(([k, v]) => `${k}: ${v}`).join('\n')}

## 4. CONTENT & ATTRIBUTES
Text Content: "${component.props.text || ''}"
Attributes:
${Object.entries(component.props.attributes).map(([k, v]) => `- ${k}="${v}"`).join('\n')}

## 5. INTERACTIVITY & ANIMATION
- Hover State: ${component.states.hover?.hasChanges ? 'YES - Implement hover styles (scale, color change, shadow)' : 'None'}
- Animations: ${component.animations && component.animations.length > 0 ? component.animations.map(a => `${a.type} on ${a.trigger}`).join(', ') : 'None detected (Check for framer-motion patterns)'}

## 6. INSTRUCTIONS
1. **Component Name**: '${component.type.charAt(0).toUpperCase() + component.type.slice(1)}_${component.id.slice(0,4)}'
2. **Styling**: Use ONLY Tailwind CSS. Do not use external CSS files.
3. **Icons**: Use 'lucide-react' for any icons inferred from structure.
4. **Layout**: Strictly follow the 'display', 'gap', and 'padding' from computed styles.
5. **Responsiveness**: Ensure the component handles width changes gracefully (use flex/grid).
6. **Output**: Return the full, runnable React component code.
`;
}

function generateFullProjectPrompt(snapshot: AIReadyWebSnapshot, pages: any[]): string {
  return `### AI / CURSOR TASK: RECONSTRUCT FULL WEBSITE
I need you to rebuild this entire website based on the analyzed snapshots. 
Target Stack: React 19 (Vite), Tailwind CSS, Framer Motion.

## 1. PROJECT SCOPE
Pages: ${pages.length}
1. ${snapshot.metadata.title} (URL: ${snapshot.metadata.url})
... (and ${pages.length - 1} other pages)

## 2. DESIGN SYSTEM (Global)
${Object.entries(snapshot.designTokens.colors).map(([id, c]) => `--${id}: ${c.value}`).join('\n')}

## 3. CORE COMPONENTS
I have analyzed ${snapshot.components.length} components. 
Key components to implement first:
- Navigation
- Hero Section
- Footer
- Cards

## 4. INSTRUCTIONS
1. Initialize a Vite + React project.
2. Setup Tailwind config with the colors provided above.
3. Create 'components/ui' for atomic elements (Buttons, Inputs).
4. Implement the Main Layout (Nav + Footer).
5. Implement the pages using the component structure provided in separate prompts.

I will provide specific component details in subsequent messages. Start by setting up the project structure and global styles.
`;
}
