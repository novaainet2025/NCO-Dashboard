/**
 * FigmaIntegration - NCO Designer Vibe Tool Figma Panel
 *
 * Figma 파일 연결, 디자인 토큰 추출, 코드 생성을 위한 통합 UI
 */

import React, { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Figma,
  RefreshCw,
  Key,
  Check,
  X,
  AlertCircle,
  Loader2,
  FileCode,
  Palette,
  Type,
  Layers,
  Box,
  Code,
  Copy,
  Download,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Eye,
  ExternalLink,
  Wand2,
  Settings,
  FolderOpen,
  Hash,
  Square,
  Circle,
} from 'lucide-react';
import { useFigma } from '@/hooks/useFigma';
import type { FigmaNode, NCODesignToken, NCODesignSystem } from '@/types/figma';
import { cn } from '@/lib/utils';

import { componentLogger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

interface FigmaIntegrationProps {
  onCodeGenerated?: (code: string, nodeName: string) => void;
  onTokensExtracted?: (tokens: NCODesignSystem) => void;
  onNodeSelected?: (node: FigmaNode) => void;
  className?: string;
}

type TabType = 'connect' | 'browse' | 'tokens' | 'code' | 'ai';

// ============================================================================
// Sub Components
// ============================================================================

function TokenBadge({ token, type }: { token: NCODesignToken; type: string }) {
  const getPreview = () => {
    if (type === 'color') {
      return (
        <div
          className="w-4 h-4 rounded border border-white/20"
          style={{ backgroundColor: String(token.value) }}
        />
      );
    }
    if (type === 'borderRadius') {
      return <Square className="w-4 h-4 text-gray-400" style={{ borderRadius: Number(token.value) / 4 }} />;
    }
    if (type === 'spacing') {
      return <Hash className="w-4 h-4 text-gray-400" />;
    }
    if (type === 'shadow') {
      return <Circle className="w-4 h-4 text-gray-400 drop-shadow-md" />;
    }
    if (type === 'typography') {
      return <Type className="w-4 h-4 text-gray-400" />;
    }
    return null;
  };

  return (
    <div className="flex items-center gap-2 px-2 py-1 bg-card rounded border border-border text-xs">
      {getPreview()}
      <span className="text-gray-300 truncate max-w-[100px]">{token.name}</span>
      {token.cssVariable && (
        <code className="text-[9px] text-gray-500 truncate max-w-[80px]">{token.cssVariable}</code>
      )}
    </div>
  );
}

function NodeTree({
  node,
  depth = 0,
  selectedId,
  onSelect,
}: {
  node: FigmaNode;
  depth?: number;
  selectedId?: string;
  onSelect: (node: FigmaNode) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 2);
  const hasChildren = node.children && node.children.length > 0;
  const isSelected = node.id === selectedId;

  const typeIcon: Record<string, React.ReactNode> = {
    FRAME: <Box className="w-3 h-3 text-blue-400" />,
    COMPONENT: <Layers className="w-3 h-3 text-purple-400" />,
    INSTANCE: <Layers className="w-3 h-3 text-green-400" />,
    TEXT: <Type className="w-3 h-3 text-yellow-400" />,
    RECTANGLE: <Square className="w-3 h-3 text-gray-400" />,
    GROUP: <FolderOpen className="w-3 h-3 text-orange-400" />,
    VECTOR: <Circle className="w-3 h-3 text-pink-400" />,
  };

  return (
    <div>
      <div
        className={cn(
          'flex items-center gap-1 px-2 py-1 rounded cursor-pointer transition-colors',
          isSelected ? 'bg-blue-600/30 text-white' : 'hover:bg-card text-gray-300'
        )}
        style={{ paddingLeft: depth * 12 + 8 }}
        onClick={() => onSelect(node)}
      >
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            className="p-0.5 hover:bg-white/10 rounded"
          >
            {expanded ? (
              <ChevronDown className="w-3 h-3" />
            ) : (
              <ChevronRight className="w-3 h-3" />
            )}
          </button>
        ) : (
          <span className="w-4" />
        )}
        {typeIcon[node.type] || <Box className="w-3 h-3 text-gray-500" />}
        <span className="text-xs truncate">{node.name}</span>
        <span className="text-[9px] text-gray-500 ml-auto">{node.type}</span>
      </div>

      {hasChildren && expanded && (
        <div>
          {node.children!.map((child) => (
            <NodeTree
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function FigmaIntegration({
  onCodeGenerated,
  onTokensExtracted,
  onNodeSelected,
  className,
}: FigmaIntegrationProps) {
  const {
    status,
    setAccessToken,
    checkConnection,
    loadFile,
    loadedFile,
    loadedFileInfo,
    selectedNode,
    selectNode,
    extractTokens,
    designSystem,
    generateCode,
    generatedCode,
    analyzeWithAI,
    aiAnalysis,
    isLoading,
    error,
    clearError,
  } = useFigma();

  const [activeTab, setActiveTab] = useState<TabType>('connect');
  const [tokenInput, setTokenInput] = useState('');
  const [fileKeyInput, setFileKeyInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  // --------------------------------------------------------------------------
  // Handlers
  // --------------------------------------------------------------------------

  const handleSetToken = async () => {
    if (!tokenInput.trim()) return;
    const success = await setAccessToken(tokenInput.trim());
    if (success) {
      setTokenInput('');
      setActiveTab('browse');
    }
  };

  // Get parsed file key (ensures URL is converted to key)
  const getParsedFileKey = (): string => {
    return parseFileKey(fileKeyInput);
  };

  const handleLoadFile = async () => {
    const fileKey = getParsedFileKey();
    if (!fileKey) return;
    componentLogger.info('[FigmaIntegration] Loading file with key:', fileKey);
    const file = await loadFile(fileKey, { depth: 3 });
    if (file) {
      setActiveTab('browse');
    }
  };

  const handleExtractTokens = async () => {
    const fileKey = getParsedFileKey();
    if (!fileKey) return;
    const tokens = await extractTokens(fileKey);
    if (tokens) {
      onTokensExtracted?.(tokens);
      setActiveTab('tokens');
    }
  };

  const handleGenerateCode = async () => {
    const fileKey = getParsedFileKey();
    if (!fileKey || !selectedNode) return;
    const result = await generateCode(fileKey, selectedNode.id);
    if (result) {
      onCodeGenerated?.(result.code, result.nodeName);
      setActiveTab('code');
    }
  };

  const handleSelectNode = (node: FigmaNode) => {
    selectNode(node);
    onNodeSelected?.(node);
  };

  const handleAIAnalyze = async () => {
    const fileKey = getParsedFileKey();
    if (!fileKey) return;
    await analyzeWithAI(fileKey, selectedNode?.id, 'structure');
    setActiveTab('ai');
  };

  const handleCopyCode = () => {
    if (generatedCode?.code) {
      navigator.clipboard.writeText(generatedCode.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  // Parse file key from URL
  const parseFileKey = (input: string): string => {
    if (!input) return '';
    const trimmed = input.trim();

    // Handle full Figma URLs - multiple patterns
    // Format: /file/{key}, /design/{key}, /community/file/{id}
    const patterns = [
      /figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/,
      /figma\.com\/community\/file\/(\d+)/,
      /figma\.com\/proto\/([a-zA-Z0-9]+)/,
    ];

    for (const pattern of patterns) {
      const match = trimmed.match(pattern);
      if (match) return match[1];
    }

    // If no URL pattern matched, treat as raw file key
    // Remove any URL parts if present
    if (trimmed.includes('/')) {
      // Try to get the last segment that looks like a file key
      const segments = trimmed.split('/').filter(s => s.length > 0);
      const lastAlphanumeric = segments.find(s => /^[a-zA-Z0-9]+$/.test(s));
      if (lastAlphanumeric) return lastAlphanumeric;
    }

    return trimmed;
  };

  // --------------------------------------------------------------------------
  // Render
  // --------------------------------------------------------------------------

  const tabs: Array<{ id: TabType; label: string; icon: React.ReactNode; disabled?: boolean }> = [
    { id: 'connect', label: 'Connect', icon: <Key className="w-3 h-3" /> },
    { id: 'browse', label: 'Browse', icon: <FolderOpen className="w-3 h-3" />, disabled: !status.hasToken },
    { id: 'tokens', label: 'Tokens', icon: <Palette className="w-3 h-3" />, disabled: !designSystem },
    { id: 'code', label: 'Code', icon: <Code className="w-3 h-3" />, disabled: !generatedCode },
    { id: 'ai', label: 'AI', icon: <Sparkles className="w-3 h-3" />, disabled: !status.hasToken },
  ];

  return (
    <div className={cn('flex flex-col h-full bg-background', className)}>
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
        <Figma className="w-5 h-5 text-[#F24E1E]" />
        <h2 className="text-sm font-semibold text-white">Figma Integration</h2>
        <div className="flex-1" />
        <div className="flex items-center gap-2">
          {status.connected ? (
            <span className="flex items-center gap-1 text-xs text-green-400">
              <Check className="w-3 h-3" />
              Connected
            </span>
          ) : (
            <span className="flex items-center gap-1 text-xs text-gray-500">
              <X className="w-3 h-3" />
              Not connected
            </span>
          )}
          <button
            onClick={checkConnection}
            disabled={isLoading}
            className="p-1.5 hover:bg-card rounded transition-colors"
          >
            <RefreshCw className={cn('w-4 h-4 text-gray-400', isLoading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => !tab.disabled && setActiveTab(tab.id)}
            disabled={tab.disabled}
            className={cn(
              'flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors border-b-2',
              activeTab === tab.id
                ? 'text-white border-blue-500 bg-blue-500/10'
                : tab.disabled
                ? 'text-gray-600 border-transparent cursor-not-allowed'
                : 'text-gray-400 border-transparent hover:text-white hover:bg-card'
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Error Banner */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-red-900/30 border-b border-red-800 px-4 py-2 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 text-red-400" />
            <span className="text-xs text-red-300 flex-1">{error}</span>
            <button onClick={clearError} className="p-1 hover:bg-red-800/30 rounded">
              <X className="w-3 h-3 text-red-400" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Connect Tab */}
        {activeTab === 'connect' && (
          <div className="space-y-4">
            <div className="p-4 bg-card rounded-lg border border-border">
              <h3 className="text-sm font-medium text-white mb-2">Figma Access Token</h3>
              <p className="text-xs text-gray-400 mb-3">
                Get your personal access token from{' '}
                <a
                  href="https://www.figma.com/developers/api#access-tokens"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-400 hover:underline"
                >
                  Figma Settings
                  <ExternalLink className="w-3 h-3 inline ml-1" />
                </a>
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  onPaste={(e) => {
                    e.preventDefault();
                    const pastedText = e.clipboardData.getData('text');
                    setTokenInput(pastedText);
                  }}
                  placeholder="figd_xxxxxxxxxx..."
                  className="flex-1 px-3 py-2 bg-background border border-border rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
                <button
                  onClick={handleSetToken}
                  disabled={isLoading || !tokenInput.trim()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm font-medium rounded transition-colors flex items-center gap-2"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
                  Set Token
                </button>
              </div>
            </div>

            <div className="p-4 bg-card rounded-lg border border-border">
              <h3 className="text-sm font-medium text-white mb-2">Load Figma File</h3>
              <p className="text-xs text-gray-400 mb-2">
                Paste a Figma file URL from your account (e.g., figma.com/file/xxxxx or figma.com/design/xxxxx)
              </p>
              <p className="text-xs text-yellow-500/80 mb-3">
                Note: Community files must be duplicated to your account first before they can be loaded.
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={fileKeyInput}
                  onChange={(e) => setFileKeyInput(e.target.value)}
                  onPaste={(e) => {
                    // Let default paste happen, onChange will handle it
                  }}
                  placeholder="File key or Figma URL..."
                  className="flex-1 px-3 py-2 bg-background border border-border rounded text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                />
                <button
                  onClick={handleLoadFile}
                  disabled={isLoading || !getParsedFileKey() || !status.hasToken}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-700 disabled:cursor-not-allowed text-white text-sm font-medium rounded transition-colors flex items-center gap-2"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderOpen className="w-4 h-4" />}
                  Load
                </button>
              </div>
              {fileKeyInput && getParsedFileKey() !== fileKeyInput && (
                <p className="text-xs text-blue-400 mt-2">
                  File key: <code className="bg-blue-900/30 px-1 rounded">{getParsedFileKey()}</code>
                </p>
              )}
            </div>

            {loadedFileInfo && (
              <div className="p-4 bg-green-900/20 border border-green-800 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Check className="w-4 h-4 text-green-400" />
                  <span className="text-sm font-medium text-green-400">File Loaded</span>
                </div>
                <div className="text-xs text-gray-300">
                  <p><strong>Name:</strong> {loadedFileInfo.name}</p>
                  <p><strong>Version:</strong> {loadedFileInfo.version}</p>
                  <p><strong>Last Modified:</strong> {new Date(loadedFileInfo.lastModified).toLocaleString()}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Browse Tab */}
        {activeTab === 'browse' && (
          <div className="space-y-4">
            {loadedFile ? (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium text-white">{loadedFile.name}</h3>
                  <div className="flex gap-2">
                    <button
                      onClick={handleExtractTokens}
                      disabled={isLoading}
                      className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-medium rounded flex items-center gap-1.5"
                    >
                      <Palette className="w-3 h-3" />
                      Extract Tokens
                    </button>
                    <button
                      onClick={handleGenerateCode}
                      disabled={isLoading || !selectedNode}
                      className="px-3 py-1.5 bg-green-600 hover:bg-green-500 disabled:bg-gray-700 text-white text-xs font-medium rounded flex items-center gap-1.5"
                    >
                      <Code className="w-3 h-3" />
                      Generate Code
                    </button>
                  </div>
                </div>

                <div className="bg-card rounded-lg border border-border overflow-hidden max-h-[400px] overflow-y-auto">
                  <NodeTree
                    node={loadedFile.document}
                    selectedId={selectedNode?.id}
                    onSelect={handleSelectNode}
                  />
                </div>

                {selectedNode && (
                  <div className="p-3 bg-blue-900/20 border border-blue-800 rounded-lg">
                    <div className="flex items-center gap-2 mb-2">
                      <Layers className="w-4 h-4 text-blue-400" />
                      <span className="text-sm font-medium text-blue-300">Selected: {selectedNode.name}</span>
                    </div>
                    <div className="text-[10px] text-gray-400 grid grid-cols-2 gap-1">
                      <span>Type: {selectedNode.type}</span>
                      <span>ID: {selectedNode.id}</span>
                      {selectedNode.absoluteBoundingBox && (
                        <>
                          <span>W: {Math.round(selectedNode.absoluteBoundingBox.width)}px</span>
                          <span>H: {Math.round(selectedNode.absoluteBoundingBox.height)}px</span>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <FolderOpen className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No file loaded</p>
                <p className="text-xs mt-1">Go to Connect tab to load a Figma file</p>
              </div>
            )}
          </div>
        )}

        {/* Tokens Tab */}
        {activeTab === 'tokens' && designSystem && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">Design System: {designSystem.name}</h3>
              <button
                onClick={() => {
                  const css = generateCSSVariables(designSystem);
                  navigator.clipboard.writeText(css);
                }}
                className="px-3 py-1.5 bg-card hover:bg-gray-700 text-white text-xs font-medium rounded flex items-center gap-1.5"
              >
                <Copy className="w-3 h-3" />
                Copy CSS
              </button>
            </div>

            {/* Colors */}
            {designSystem.colors.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-400 mb-2 flex items-center gap-1">
                  <Palette className="w-3 h-3" />
                  Colors ({designSystem.colors.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {designSystem.colors.slice(0, 20).map((token) => (
                    <TokenBadge key={token.id} token={token} type="color" />
                  ))}
                  {designSystem.colors.length > 20 && (
                    <span className="text-xs text-gray-500">+{designSystem.colors.length - 20} more</span>
                  )}
                </div>
              </div>
            )}

            {/* Typography */}
            {designSystem.typography.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-400 mb-2 flex items-center gap-1">
                  <Type className="w-3 h-3" />
                  Typography ({designSystem.typography.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {designSystem.typography.map((token) => (
                    <TokenBadge key={token.id} token={token} type="typography" />
                  ))}
                </div>
              </div>
            )}

            {/* Spacing */}
            {designSystem.spacing.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-400 mb-2 flex items-center gap-1">
                  <Hash className="w-3 h-3" />
                  Spacing ({designSystem.spacing.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {designSystem.spacing.map((token) => (
                    <TokenBadge key={token.id} token={token} type="spacing" />
                  ))}
                </div>
              </div>
            )}

            {/* Border Radius */}
            {designSystem.borderRadius.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-400 mb-2 flex items-center gap-1">
                  <Square className="w-3 h-3" />
                  Border Radius ({designSystem.borderRadius.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {designSystem.borderRadius.map((token) => (
                    <TokenBadge key={token.id} token={token} type="borderRadius" />
                  ))}
                </div>
              </div>
            )}

            {/* Shadows */}
            {designSystem.shadows.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-400 mb-2 flex items-center gap-1">
                  <Circle className="w-3 h-3" />
                  Shadows ({designSystem.shadows.length})
                </h4>
                <div className="flex flex-wrap gap-2">
                  {designSystem.shadows.map((token) => (
                    <TokenBadge key={token.id} token={token} type="shadow" />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Code Tab */}
        {activeTab === 'code' && generatedCode && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-white">
                Generated: {generatedCode.componentName || generatedCode.nodeName}
              </h3>
              <div className="flex gap-2">
                <button
                  onClick={handleCopyCode}
                  className="px-3 py-1.5 bg-card hover:bg-gray-700 text-white text-xs font-medium rounded flex items-center gap-1.5"
                >
                  {copiedCode ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  {copiedCode ? 'Copied!' : 'Copy'}
                </button>
                <button
                  onClick={() => {
                    const blob = new Blob([generatedCode.code], { type: 'text/typescript' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${generatedCode.componentName || 'Component'}.tsx`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="px-3 py-1.5 bg-green-600 hover:bg-green-500 text-white text-xs font-medium rounded flex items-center gap-1.5"
                >
                  <Download className="w-3 h-3" />
                  Download
                </button>
              </div>
            </div>

            <div className="bg-card rounded-lg border border-border overflow-hidden">
              <pre className="p-4 text-xs text-gray-300 overflow-x-auto max-h-[400px]">
                <code>{generatedCode.code}</code>
              </pre>
            </div>

            {generatedCode.cssVariables && Object.keys(generatedCode.cssVariables).length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-gray-400 mb-2">CSS Variables</h4>
                <div className="bg-card rounded-lg border border-border overflow-hidden">
                  <pre className="p-4 text-xs text-gray-300 overflow-x-auto max-h-[200px]">
                    <code>{Object.entries(generatedCode.cssVariables).map(([key, value]) => `${key}: ${value};`).join('\n')}</code>
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}

        {/* AI Tab */}
        {activeTab === 'ai' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-400" />
                AI Design Analysis
              </h3>
              <button
                onClick={handleAIAnalyze}
                disabled={isLoading || !fileKeyInput.trim()}
                className="px-3 py-1.5 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-700 text-white text-xs font-medium rounded flex items-center gap-1.5"
              >
                {isLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
                Analyze
              </button>
            </div>

            {aiAnalysis ? (
              <div className="bg-card rounded-lg border border-border p-4">
                <pre className="text-xs text-gray-300 whitespace-pre-wrap">
                  {typeof aiAnalysis === 'string' ? aiAnalysis : JSON.stringify(aiAnalysis, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No analysis yet</p>
                <p className="text-xs mt-1">Click Analyze to get AI-powered design insights</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer - Loading Indicator */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-border px-4 py-2 flex items-center gap-2 bg-blue-900/20"
          >
            <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
            <span className="text-xs text-blue-300">Processing...</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// Utility Functions
// ============================================================================

function generateCSSVariables(designSystem: NCODesignSystem): string {
  let css = ':root {\n';
  css += '  /* Colors */\n';
  for (const token of designSystem.colors) {
    css += `  ${token.cssVariable}: ${token.value};\n`;
  }
  css += '\n  /* Spacing */\n';
  for (const token of designSystem.spacing) {
    css += `  ${token.cssVariable}: ${token.value}px;\n`;
  }
  css += '\n  /* Border Radius */\n';
  for (const token of designSystem.borderRadius) {
    css += `  ${token.cssVariable}: ${token.value}px;\n`;
  }
  css += '\n  /* Shadows */\n';
  for (const token of designSystem.shadows) {
    css += `  ${token.cssVariable}: ${token.value};\n`;
  }
  css += '}\n';
  return css;
}

export default FigmaIntegration;
