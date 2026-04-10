/**
 * DesignerPage - NCO Designer Full Design Tool
 *
 * Figma-style full design tool with:
 * - Left sidebar: Pages & Layers panels
 * - Center: Design Canvas with toolbar
 * - Right sidebar: Property panel, AI assistant, Export
 * - NCO AI integration for design generation
 */

import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  Figma,
  Code2,
  Sparkles,
  Layers,
  Palette,
  Wand2,
  FileCode,
  Layout,
  Type,
  Box,
  RefreshCw,
  ExternalLink,
  Copy,
  Check,
  Settings,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Eye,
  Download,
  PenTool,
  Plus,
  Save,
  FolderOpen,
  Upload,
  Grid3X3,
  Ruler,
  Magnet,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  MoreVertical,
  File,
  Trash2,
  Edit3,
  Play,
  Component,
  Globe,
  Brush,
  Monitor,
  MessageSquare,
  Zap,
  Variable,
  MousePointer2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { FigmaIntegration } from '@/components/designer/FigmaIntegration';
import { FigmaImporter } from '@/components/designer/FigmaImporter';
import { NCODesignCanvas, DesignToolbar } from '@/components/designer/canvas';
import {
  PropertyPanel, LayersPanel, ColorPicker, PrototypePanel,
  DesignTokensPanel, ComponentVariantsPanel,
  VariablesPanel, DevModePanel, ResponsivePreviewPanel,
  AssetLibraryPanel, CommentsPanel,
  FigmaMakePanel, FigmaSitesPanel, FigmaDrawPanel, LivePreviewPanel
} from '@/components/designer/panels';
import { PrototypePlayer } from '@/components/designer/prototype';
import { EnhancedAIDesignAssistant } from '@/components/designer/ai';
import { ExportDialog } from '@/components/designer/export';
import { useFigma } from '@/hooks/useFigma';
import { useFigmaKeyboard } from '@/hooks/useFigmaKeyboard';
import { useDesignerStore, selectSelectedElements, selectCanUndo, selectCanRedo } from '@/stores/designer-store';
import type { NCODesignSystem, FigmaNode, FigmaToCodeResult } from '@/types/figma';
import type { DesignElement, RGBAColor } from '@/types/designer';
import type { DesignVariable, VariableCollection } from '@/components/designer/panels';
import type { Comment } from '@/components/designer/panels';

import { componentLogger } from '@/lib/logger';
type LeftTab = 'pages' | 'layers' | 'assets' | 'draw';
type RightTab = 'design' | 'prototype' | 'ai' | 'code' | 'tokens' | 'components' | 'variables' | 'dev' | 'responsive' | 'comments' | 'make' | 'sites' | 'preview';
type WorkMode = 'design' | 'make' | 'sites' | 'draw';

// Tab configurations with icons and labels
const RIGHT_PANEL_TABS = {
  design: [
    { id: 'design' as RightTab, label: 'Design', icon: MousePointer2 },
    { id: 'prototype' as RightTab, label: 'Prototype', icon: Play },
    { id: 'variables' as RightTab, label: 'Variables', icon: Variable },
    { id: 'components' as RightTab, label: 'Components', icon: Component },
  ],
  tools: [
    { id: 'ai' as RightTab, label: 'AI Design', icon: Sparkles },
    { id: 'make' as RightTab, label: 'Make', icon: Zap },
    { id: 'sites' as RightTab, label: 'Sites', icon: Globe },
    { id: 'preview' as RightTab, label: 'Preview', icon: Eye },
  ],
  dev: [
    { id: 'code' as RightTab, label: 'Code', icon: Code2 },
    { id: 'dev' as RightTab, label: 'Dev Mode', icon: Monitor },
    { id: 'tokens' as RightTab, label: 'Tokens', icon: Palette },
    { id: 'comments' as RightTab, label: 'Comments', icon: MessageSquare },
  ],
};

export default function DesignerPage() {
  const figma = useFigma({ autoConnect: true });

  // UI State
  const [leftTab, setLeftTab] = useState<LeftTab>('layers');
  const [rightTab, setRightTab] = useState<RightTab>('design');
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [copiedItem, setCopiedItem] = useState<string | null>(null);
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showFigmaImporter, setShowFigmaImporter] = useState(false);
  const [showPrototypePlayer, setShowPrototypePlayer] = useState(false);

  // Variables state
  const [variables, setVariables] = useState<DesignVariable[]>([]);
  const [variableCollections, setVariableCollections] = useState<VariableCollection[]>([
    { id: 'default', name: 'Default', modes: [{ id: 'light', name: 'Light' }, { id: 'dark', name: 'Dark' }], defaultModeId: 'light', variables: [] }
  ]);
  const [currentMode, setCurrentMode] = useState('light');

  // Comments state
  const [comments, setComments] = useState<Comment[]>([]);
  const [currentUserId] = useState('user-1');
  const [currentUserName] = useState('Designer');

  // Responsive preview state
  const [responsiveWidth, setResponsiveWidth] = useState(1440);
  const [responsiveHeight, setResponsiveHeight] = useState(900);

  // Designer store
  const {
    currentFile,
    isDirty,
    elements,
    selection,
    viewport,
    activeTool,
    showGrid,
    showRulers,
    snapToGrid,
    snapToElements,
    newFile,
    saveFile,
    setFileName,
    updateElement,
    deleteElements,
    duplicateElements,
    groupElements,
    ungroupElements,
    moveElementForward,
    moveElementBackward,
    select,
    undo,
    redo,
    toggleGrid,
    toggleRulers,
    toggleSnapToGrid,
    toggleSnapToElements,
    zoomIn,
    zoomOut,
    zoomToFit,
    setZoom,
    importElements,
    setActiveTool,
    copy: copyToStoreClipboard,
    paste: pasteFromStoreClipboard,
    cut: cutToStoreClipboard,
    selectAll,
    deselectAll,
  } = useDesignerStore();

  const selectedElements = useDesignerStore(selectSelectedElements);
  const canUndo = useDesignerStore(selectCanUndo);
  const canRedo = useDesignerStore(selectCanRedo);

  // Initialize new file on mount if none exists
  useEffect(() => {
    if (!currentFile) {
      newFile('Untitled Design');
    }
  }, [currentFile, newFile]);

  // Copy to clipboard
  const copyToClipboard = useCallback(async (text: string, id: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedItem(id);
    setTimeout(() => setCopiedItem(null), 2000);
  }, []);

  // Handle element property change
  const handlePropertyChange = useCallback((property: string, value: unknown) => {
    if (selectedElements.length === 0) return;

    selectedElements.forEach((element) => {
      // Handle nested properties like position.x, size.width
      if (property.includes('.')) {
        const [parent, child] = property.split('.');
        const parentValue = element[parent as keyof DesignElement];
        if (typeof parentValue === 'object' && parentValue !== null) {
          updateElement(element.id, {
            [parent]: { ...parentValue, [child]: value },
          });
        }
      } else {
        updateElement(element.id, { [property]: value });
      }
    });
  }, [selectedElements, updateElement]);

  // Handle save
  const handleSave = useCallback(() => {
    const file = saveFile();
    if (file) {
      componentLogger.info('File saved:', file);
    }
  }, [saveFile]);

  // Handle Figma import
  const handleFigmaImport = useCallback((importedElements: DesignElement[]) => {
    importElements(importedElements);
    setShowFigmaImporter(false);
  }, [importElements]);

  // Handle AI design generation
  const handleAIDesign = useCallback((generatedElements: DesignElement[]) => {
    importElements(generatedElements);
    setRightTab('design');
  }, [importElements]);

  // Handle element reorder in layers panel
  const handleReorder = useCallback((dragId: string, targetId: string, position: 'before' | 'after' | 'inside') => {
    // For now, just move forward or backward
    // A full implementation would properly reorder elements
    if (position === 'before') {
      moveElementForward(dragId);
    } else if (position === 'after') {
      moveElementBackward(dragId);
    }
    // 'inside' would handle nesting which requires parent-child logic
  }, [moveElementForward, moveElementBackward]);

  // Handle export
  const handleExport = useCallback((format: string, code?: string) => {
    componentLogger.info('Export:', format, code?.substring(0, 100));
    setShowExportDialog(false);
  }, []);

  // Register Figma Keyboard Shortcuts
  useFigmaKeyboard({
    enabled: true,
    // Tools
    onSelectTool: () => setActiveTool('select'),
    onMoveTool: () => setActiveTool('select'),
    onFrameTool: () => setActiveTool('frame'),
    onRectangleTool: () => setActiveTool('rectangle'),
    onTextTool: () => setActiveTool('text'),
    onHandTool: () => setActiveTool('hand'),
    onPenTool: () => setActiveTool('pen'),
    
    // View
    onZoomIn: zoomIn,
    onZoomOut: zoomOut,
    onZoomToFit: zoomToFit,
    onZoom100: () => setZoom(1),
    onToggleGrid: toggleGrid,
    onToggleRulers: toggleRulers,
    onToggleUI: () => {
      setShowLeftPanel((prev) => !prev);
      setShowRightPanel((prev) => !prev);
    },

    // Edit
    onUndo: undo,
    onRedo: redo,
    onCopy: copyToStoreClipboard,
    onPaste: () => pasteFromStoreClipboard(),
    onCut: cutToStoreClipboard,
    onDuplicate: () => duplicateElements(selection.selectedIds),
    onDelete: () => deleteElements(selection.selectedIds),
    onSelectAll: selectAll,
    onSelectNone: deselectAll,

    // Object
    onGroup: () => groupElements(selection.selectedIds),
    // onUngroup: () => ungroupElements(selection.selectedIds[0]), // Needs single group ID

    // File
    onSave: handleSave,
    onNewFile: () => newFile(),
    onExport: () => setShowExportDialog(true),
    onImport: () => setShowFigmaImporter(true),
  });

  // Pages for left panel
  const pages = useMemo(() => [
    { id: 'page-1', name: 'Page 1', selected: true },
  ], []);

  return (
    <div className="h-full flex flex-col bg-[#1e1e1e]">
      {/* Header - Figma Style */}
      <div className="flex-none h-12 border-b border-[#2c2c2c] bg-[#2c2c2c] px-2 flex items-center justify-between">
        {/* Left: Logo & File */}
        <div className="flex items-center gap-2">
          <button className="p-2 hover:bg-white/5 rounded">
            <Figma className="w-5 h-5 text-white" />
          </button>

          <div className="h-6 w-px bg-[#444]" />

          <div className="flex items-center gap-1">
            <button
              onClick={() => newFile()}
              className="p-1.5 hover:bg-white/5 rounded text-gray-400 hover:text-white"
              title="New File (Ctrl+N)"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowFigmaImporter(true)}
              className="p-1.5 hover:bg-white/5 rounded text-gray-400 hover:text-white"
              title="Import Figma (Ctrl+I)"
            >
              <Upload className="w-4 h-4" />
            </button>
            <button
              onClick={handleSave}
              disabled={!isDirty}
              className="p-1.5 hover:bg-white/5 rounded text-gray-400 hover:text-white disabled:opacity-30"
              title="Save (Ctrl+S)"
            >
              <Save className={`w-4 h-4 ${isDirty ? 'text-yellow-400' : ''}`} />
            </button>
          </div>

          <div className="h-6 w-px bg-[#444]" />

          {/* File Name */}
          <div className="flex items-center gap-2 px-2">
            <FileCode className="w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={currentFile?.name || 'Untitled'}
              onChange={(e) => setFileName(e.target.value)}
              className="bg-transparent text-sm text-white focus:outline-none focus:bg-white/5 px-1 rounded w-40"
            />
            {isDirty && <span className="text-yellow-400 text-xs">*</span>}
          </div>
        </div>

        {/* Center: Tools */}
        <DesignToolbar orientation="horizontal" className="flex-none" />

        {/* Right: Actions */}
        <div className="flex items-center gap-1">
          {/* Undo/Redo */}
          <button
            onClick={undo}
            disabled={!canUndo}
            className="p-1.5 hover:bg-white/5 rounded text-gray-400 hover:text-white disabled:opacity-30"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            className="p-1.5 hover:bg-white/5 rounded text-gray-400 hover:text-white disabled:opacity-30"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="h-6 w-px bg-[#444]" />

          {/* View options */}
          <button
            onClick={toggleGrid}
            className={`p-1.5 hover:bg-white/5 rounded ${showGrid ? 'text-blue-400' : 'text-gray-400'}`}
            title="Toggle Grid"
          >
            <Grid3X3 className="w-4 h-4" />
          </button>
          <button
            onClick={toggleRulers}
            className={`p-1.5 hover:bg-white/5 rounded ${showRulers ? 'text-blue-400' : 'text-gray-400'}`}
            title="Toggle Rulers"
          >
            <Ruler className="w-4 h-4" />
          </button>
          <button
            onClick={toggleSnapToElements}
            className={`p-1.5 hover:bg-white/5 rounded ${snapToElements ? 'text-blue-400' : 'text-gray-400'}`}
            title="Snap to Elements"
          >
            <Magnet className="w-4 h-4" />
          </button>

          <div className="h-6 w-px bg-[#444]" />

          {/* Zoom */}
          <div className="flex items-center gap-1 bg-[#333] rounded px-2 py-1">
            <button onClick={zoomOut} className="text-gray-400 hover:text-white">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs text-gray-300 w-12 text-center">
              {Math.round(viewport.zoom * 100)}%
            </span>
            <button onClick={zoomIn} className="text-gray-400 hover:text-white">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            onClick={zoomToFit}
            className="p-1.5 hover:bg-white/5 rounded text-gray-400 hover:text-white"
            title="Zoom to Fit (Ctrl+0)"
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <div className="h-6 w-px bg-[#444]" />

          {/* Export */}
          <button
            onClick={() => setShowExportDialog(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-500 hover:bg-blue-600 rounded text-white text-sm"
          >
            <Download className="w-4 h-4" />
            Export
          </button>

          {/* Panel toggles */}
          <button
            onClick={() => setShowLeftPanel(!showLeftPanel)}
            className={`p-1.5 hover:bg-white/5 rounded ${showLeftPanel ? 'text-white' : 'text-gray-500'}`}
            title="Toggle Left Panel"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowRightPanel(!showRightPanel)}
            className={`p-1.5 hover:bg-white/5 rounded ${showRightPanel ? 'text-white' : 'text-gray-500'}`}
            title="Toggle Right Panel"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Pages & Layers */}
        <AnimatePresence initial={false}>
          {showLeftPanel && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 240, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex-none border-r border-[#2c2c2c] bg-[#252525] flex flex-col overflow-hidden"
            >
              {/* Tabs - Improved with Icons */}
              <div className="flex-none flex border-b border-[#2c2c2c] p-1.5 gap-1">
                {([
                  { id: 'layers' as LeftTab, label: 'Layers', icon: Layers },
                  { id: 'pages' as LeftTab, label: 'Pages', icon: File },
                  { id: 'assets' as LeftTab, label: 'Assets', icon: Box },
                  { id: 'draw' as LeftTab, label: 'Draw', icon: Brush },
                ]).map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setLeftTab(tab.id)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-all ${
                      leftTab === tab.id
                        ? 'bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/50'
                        : 'text-gray-400 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <tab.icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="flex-1 overflow-hidden">
                {leftTab === 'pages' && (
                  <div className="p-2 space-y-1">
                    {pages.map((page) => (
                      <div
                        key={page.id}
                        className={`flex items-center gap-2 px-2 py-1.5 rounded text-sm cursor-pointer ${
                          page.selected
                            ? 'bg-blue-500/20 text-blue-400'
                            : 'text-gray-300 hover:bg-white/5'
                        }`}
                      >
                        <File className="w-4 h-4" />
                        <span className="flex-1 truncate">{page.name}</span>
                      </div>
                    ))}
                    <button className="flex items-center gap-2 px-2 py-1.5 text-sm text-gray-500 hover:text-white hover:bg-white/5 rounded w-full">
                      <Plus className="w-4 h-4" />
                      Add Page
                    </button>
                  </div>
                )}

                {leftTab === 'layers' && (
                  <LayersPanel
                    elements={Object.values(elements)}
                    selectedIds={selection.selectedIds}
                    onSelect={(ids) => select(ids)}
                    onUpdate={updateElement}
                    onReorder={handleReorder}
                    onDelete={deleteElements}
                    onDuplicate={duplicateElements}
                    onGroup={groupElements}
                    onUngroup={ungroupElements}
                  />
                )}

                {leftTab === 'assets' && (
                  <AssetLibraryPanel
                    components={[]}
                    libraries={[]}
                    onInsertAsset={(asset) => {
                      componentLogger.info('Insert asset:', asset);
                      // TODO: Create and insert asset element
                    }}
                    onUploadImage={(file) => {
                      componentLogger.info('Upload image:', file.name);
                      // TODO: Upload and insert image
                    }}
                    onCreateComponent={(element) => {
                      componentLogger.info('Create component:', element);
                      // TODO: Create component from element
                    }}
                    onImportLibrary={(libraryId) => {
                      componentLogger.info('Import library:', libraryId);
                      // TODO: Import component library
                    }}
                  />
                )}

                {leftTab === 'draw' && (
                  <FigmaDrawPanel
                    selectedElement={selectedElements[0] || null}
                    onUpdateElement={updateElement}
                    onCreateShape={(type, options) => {
                      componentLogger.info('Create shape:', type, options);
                      // TODO: Create shape element
                    }}
                    onApplyEffect={(effect, options) => {
                      componentLogger.info('Apply effect:', effect, options);
                      // TODO: Apply effect to element
                    }}
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Canvas Area */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#1a1a1a]">
          <NCODesignCanvas
            className="flex-1"
            onElementSelect={() => setRightTab('design')}
          />
        </div>

        {/* Right Panel - Properties & AI */}
        <AnimatePresence initial={false}>
          {showRightPanel && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex-none border-l border-[#2c2c2c] bg-[#252525] flex flex-col overflow-hidden"
            >
              {/* Improved Tabs - Grouped with Icons */}
              <div className="flex-none border-b border-[#2c2c2c]">
                {/* Design Tools Row */}
                <div className="flex p-1.5 gap-1 bg-[#1e1e1e]">
                  {RIGHT_PANEL_TABS.design.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setRightTab(tab.id)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-medium transition-all ${
                        rightTab === tab.id
                          ? 'bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/50'
                          : 'text-gray-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <tab.icon className="w-4 h-4" />
                      <span className="hidden lg:inline">{tab.label}</span>
                    </button>
                  ))}
                </div>
                {/* AI & Tools Row */}
                <div className="flex p-1.5 gap-1 bg-gradient-to-r from-purple-900/20 to-pink-900/20">
                  {RIGHT_PANEL_TABS.tools.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setRightTab(tab.id)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-medium transition-all ${
                        rightTab === tab.id
                          ? 'bg-purple-500/20 text-purple-400 ring-1 ring-purple-500/50'
                          : 'text-gray-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <tab.icon className="w-4 h-4" />
                      <span className="hidden lg:inline">{tab.label}</span>
                    </button>
                  ))}
                </div>
                {/* Dev & Code Row */}
                <div className="flex p-1.5 gap-1 bg-gradient-to-r from-green-900/20 to-cyan-900/20">
                  {RIGHT_PANEL_TABS.dev.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setRightTab(tab.id)}
                      className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs font-medium transition-all ${
                        rightTab === tab.id
                          ? 'bg-green-500/20 text-green-400 ring-1 ring-green-500/50'
                          : 'text-gray-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      <tab.icon className="w-4 h-4" />
                      <span className="hidden lg:inline">{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab Content */}
              <div className="flex-1 overflow-y-auto">
                {rightTab === 'design' && (
                  <PropertyPanel
                    element={selectedElements[0] || null}
                    elements={Object.values(elements)}
                    onUpdate={updateElement}
                  />
                )}

                {rightTab === 'prototype' && (
                  <PrototypePanel
                    element={selectedElements[0] || null}
                    elements={Object.values(elements)}
                    onUpdate={updateElement}
                  />
                )}

                {rightTab === 'ai' && (
                  <EnhancedAIDesignAssistant
                    elements={Object.values(elements)}
                    selectedIds={selection.selectedIds}
                    onAddElements={handleAIDesign}
                    onUpdateElement={updateElement}
                    onReplaceElements={(newElements) => {
                      // Clear and import new elements
                      deleteElements(Object.keys(elements));
                      importElements(newElements);
                    }}
                  />
                )}

                {rightTab === 'code' && (
                  <div className="p-4 space-y-4">
                    <div className="text-sm text-gray-300">
                      <h3 className="font-medium mb-2 flex items-center gap-2">
                        <Code2 className="w-4 h-4 text-green-400" />
                        Code Generation
                      </h3>
                      <p className="text-xs text-gray-500 mb-4">
                        Generate React, Vue, or HTML code from your design
                      </p>
                    </div>

                    {selectedElements.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs text-gray-400">
                          {selectedElements.length} element(s) selected
                        </p>
                        <button
                          onClick={() => setShowExportDialog(true)}
                          className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-500/20 text-blue-400 rounded hover:bg-blue-500/30 text-sm"
                        >
                          <Code2 className="w-4 h-4" />
                          Generate Code
                        </button>
                      </div>
                    ) : (
                      <div className="text-center py-4">
                        <p className="text-xs text-gray-500">
                          Select elements to generate code
                        </p>
                      </div>
                    )}

                    {/* Figma Integration */}
                    <div className="pt-4 border-t border-[#2c2c2c]">
                      <h3 className="text-sm font-medium text-gray-300 mb-2 flex items-center gap-2">
                        <Figma className="w-4 h-4 text-purple-400" />
                        Figma Integration
                      </h3>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-gray-400">Status</span>
                          <span className={figma.status.connected ? 'text-green-400' : 'text-gray-500'}>
                            {figma.status.connected ? 'Connected' : 'Not connected'}
                          </span>
                        </div>
                        <button
                          onClick={() => setShowFigmaImporter(true)}
                          className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-purple-500/20 text-purple-400 rounded hover:bg-purple-500/30 text-sm"
                        >
                          <Upload className="w-4 h-4" />
                          Import from Figma
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {rightTab === 'tokens' && (
                  <DesignTokensPanel
                    designSystem={{
                      name: 'Default',
                      colors: [],
                      typography: [],
                      spacing: [],
                      shadows: [],
                      cornerRadius: [],
                    }}
                    onUpdate={(system) => {
                      componentLogger.info('Design system updated:', system);
                      // TODO: Integrate with designer store
                    }}
                  />
                )}

                {rightTab === 'components' && (
                  <ComponentVariantsPanel
                    element={selectedElements[0] || null}
                    elements={Object.values(elements)}
                    components={[]}
                    onCreateComponent={(element, name) => {
                      componentLogger.info('Create component:', name, element);
                      // TODO: Integrate with designer store
                    }}
                    onUpdateComponent={(component) => {
                      componentLogger.info('Update component:', component);
                    }}
                    onDeleteComponent={(componentId) => {
                      componentLogger.info('Delete component:', componentId);
                    }}
                    onApplyVariant={(elementId, componentId, variantId) => {
                      componentLogger.info('Apply variant:', elementId, componentId, variantId);
                    }}
                  />
                )}

                {rightTab === 'variables' && (
                  <VariablesPanel
                    variables={variables}
                    collections={variableCollections}
                    activeCollectionId={variableCollections[0]?.id || null}
                    activeModeId={currentMode}
                    onAddVariable={(variable) => {
                      const newVar: DesignVariable = {
                        id: `var-${Date.now()}`,
                        ...variable
                      };
                      setVariables(prev => [...prev, newVar]);
                    }}
                    onUpdateVariable={(id, updates) => {
                      setVariables(prev => prev.map(v => v.id === id ? { ...v, ...updates } : v));
                    }}
                    onDeleteVariable={(id) => {
                      setVariables(prev => prev.filter(v => v.id !== id));
                    }}
                    onAddCollection={(collection) => {
                      const newCol: VariableCollection = {
                        id: `col-${Date.now()}`,
                        variables: [],
                        ...collection
                      };
                      setVariableCollections(prev => [...prev, newCol]);
                    }}
                    onUpdateCollection={(id, updates) => {
                      setVariableCollections(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
                    }}
                    onDeleteCollection={(id) => {
                      setVariableCollections(prev => prev.filter(c => c.id !== id));
                    }}
                    onSetActiveCollection={() => {}}
                    onSetActiveMode={(id) => {
                      if (id) setCurrentMode(id);
                    }}
                  />
                )}

                {rightTab === 'dev' && (
                  <DevModePanel
                    element={selectedElements[0] || null}
                    elements={Object.values(elements)}
                    onExport={(elementId, format, scale) => {
                      componentLogger.info('Export:', elementId, format, scale);
                    }}
                  />
                )}

                {rightTab === 'responsive' && (
                  <ResponsivePreviewPanel
                    elements={Object.values(elements)}
                    onPreviewDevice={(device) => {
                      setResponsiveWidth(device.width);
                      setResponsiveHeight(device.height);
                      componentLogger.info('Preview device:', device.name);
                    }}
                    onClose={() => setRightTab('design')}
                  />
                )}

                {rightTab === 'comments' && (
                  <CommentsPanel
                    comments={comments}
                    currentUser={{
                      id: currentUserId,
                      name: currentUserName,
                      color: '#3B82F6'
                    }}
                    elements={Object.values(elements)}
                    selectedElementId={selectedElements[0]?.id || null}
                    onAddComment={(comment) => {
                      const newComment: Comment = {
                        id: `comment-${Date.now()}`,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        replies: [],
                        ...comment
                      };
                      setComments(prev => [...prev, newComment]);
                    }}
                    onUpdateComment={(id, updates) => {
                      setComments(prev => prev.map(c => c.id === id ? { ...c, ...updates, updatedAt: new Date() } : c));
                    }}
                    onDeleteComment={(id) => {
                      setComments(prev => prev.filter(c => c.id !== id));
                    }}
                    onReply={(parentId, reply) => {
                      const newReply: Comment = {
                        id: `reply-${Date.now()}`,
                        createdAt: new Date(),
                        updatedAt: new Date(),
                        replies: [],
                        ...reply
                      };
                      setComments(prev => prev.map(c =>
                        c.id === parentId ? { ...c, replies: [...c.replies, newReply] } : c
                      ));
                    }}
                    onResolve={(id) => {
                      setComments(prev => prev.map(c =>
                        c.id === id ? { ...c, resolved: true } : c
                      ));
                    }}
                    onSelectElement={(elementId) => {
                      select([elementId]);
                    }}
                  />
                )}

                {/* Figma 2025 New Panels */}
                {rightTab === 'make' && (
                  <FigmaMakePanel
                    elements={Object.values(elements)}
                    selectedIds={selection.selectedIds}
                    onGeneratePrototype={(code, framework) => {
                      componentLogger.info('Generated prototype:', framework, code.substring(0, 100));
                    }}
                    onPreview={(url) => {
                      componentLogger.info('Preview URL:', url);
                    }}
                  />
                )}

                {rightTab === 'sites' && (
                  <FigmaSitesPanel
                    elements={Object.values(elements)}
                    onExportSite={(options) => {
                      componentLogger.info('Export site:', options);
                    }}
                    onPreview={(breakpoint) => {
                      componentLogger.info('Preview breakpoint:', breakpoint);
                    }}
                    onPublish={() => {
                      componentLogger.info('Publishing site...');
                    }}
                  />
                )}

                {rightTab === 'preview' && (
                  <LivePreviewPanel
                    elements={Object.values(elements)}
                    framework="react"
                    onCodeChange={(code) => {
                      componentLogger.info('Code changed:', code.substring(0, 100));
                    }}
                  />
                )}
              </div>

              {/* Bottom Actions */}
              <div className="flex-none border-t border-[#2c2c2c] p-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                    <span className="text-xs font-medium text-gray-300">NCO Designer v3.0</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500">Figma 2025 Ready</span>
                    <span className={`text-xs font-medium ${isDirty ? 'text-yellow-400' : 'text-green-400'}`}>
                      {isDirty ? 'Unsaved' : 'Saved'}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Export Dialog */}
      <AnimatePresence>
        {showExportDialog && (
          <ExportDialog
            elements={selectedElements.length > 0 ? selectedElements : Object.values(elements)}
            selectedIds={selection.selectedIds}
            onClose={() => setShowExportDialog(false)}
          />
        )}
      </AnimatePresence>

      {/* Figma Importer */}
      <AnimatePresence>
        {showFigmaImporter && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
            onClick={() => setShowFigmaImporter(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl max-h-[80vh] overflow-auto"
            >
              <FigmaImporter
                onImport={handleFigmaImport}
                onClose={() => setShowFigmaImporter(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Prototype Player */}
      <AnimatePresence>
        {showPrototypePlayer && (
          <PrototypePlayer
            elements={Object.values(elements)}
            startingFrameId={selectedElements.find(e => e.type === 'frame')?.id}
            onClose={() => setShowPrototypePlayer(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
