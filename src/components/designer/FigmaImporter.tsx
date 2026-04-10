/**
 * Figma Importer
 *
 * Import designs from Figma files (.fig) and Figma API
 * Supports: frames, components, variants, auto layout, constraints
 */

import React, { useState, useCallback, useRef } from 'react';
import {
  Upload, Link, FileUp, Loader2, Check, X,
  AlertCircle, Download, ChevronRight,
  Folder, Frame, Component, Layers
} from 'lucide-react';
import type {
  DesignElement,
  Fill,
  Stroke,
  Effect,
  RGBAColor,
  TextStyle,
  CornerRadius,
  AutoLayout,
} from '@/types/designer';
import { createDefaultElement } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

interface FigmaImporterProps {
  onImport: (elements: DesignElement[]) => void;
  onClose: () => void;
}

interface FigmaNode {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  locked?: boolean;
  children?: FigmaNode[];
  absoluteBoundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  fills?: FigmaFill[];
  strokes?: FigmaStroke[];
  effects?: FigmaEffect[];
  cornerRadius?: number;
  rectangleCornerRadii?: number[];
  opacity?: number;
  rotation?: number;
  characters?: string;
  style?: FigmaTextStyle;
  constraints?: {
    horizontal: string;
    vertical: string;
  };
  layoutMode?: 'NONE' | 'HORIZONTAL' | 'VERTICAL';
  primaryAxisSizingMode?: string;
  counterAxisSizingMode?: string;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  itemSpacing?: number;
  primaryAxisAlignItems?: string;
  counterAxisAlignItems?: string;
  strokeWeight?: number;
}

interface FigmaFill {
  type: 'SOLID' | 'GRADIENT_LINEAR' | 'GRADIENT_RADIAL' | 'IMAGE';
  visible?: boolean;
  opacity?: number;
  color?: { r: number; g: number; b: number; a?: number };
  gradientStops?: Array<{
    color: { r: number; g: number; b: number; a?: number };
    position: number;
  }>;
  gradientHandlePositions?: Array<{ x: number; y: number }>;
}

interface FigmaStroke {
  type: string;
  visible?: boolean;
  color?: { r: number; g: number; b: number; a?: number };
}

interface FigmaEffect {
  type: 'DROP_SHADOW' | 'INNER_SHADOW' | 'LAYER_BLUR' | 'BACKGROUND_BLUR';
  visible?: boolean;
  color?: { r: number; g: number; b: number; a?: number };
  offset?: { x: number; y: number };
  radius?: number;
  spread?: number;
}

interface FigmaTextStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeightPx?: number;
  letterSpacing?: number;
  textAlignHorizontal?: string;
  textDecoration?: string;
  fontStyle?: string;
}

interface FigmaFile {
  document: FigmaNode;
  components: Record<string, FigmaNode>;
  styles: Record<string, unknown>;
  name: string;
  lastModified: string;
  version: string;
}

// ============================================================================
// Figma Color Converter
// ============================================================================

function figmaColorToRGBA(color: { r: number; g: number; b: number; a?: number }): RGBAColor {
  return {
    r: color.r, // Figma uses 0-1 range
    g: color.g,
    b: color.b,
    a: color.a ?? 1,
  };
}

// ============================================================================
// Helper: Create CornerRadius
// ============================================================================

function createCornerRadius(value: number | number[] | undefined): CornerRadius {
  if (Array.isArray(value)) {
    return {
      topLeft: value[0] || 0,
      topRight: value[1] || 0,
      bottomRight: value[2] || 0,
      bottomLeft: value[3] || 0,
      smoothing: 0,
    };
  }
  const radius = value || 0;
  return {
    topLeft: radius,
    topRight: radius,
    bottomRight: radius,
    bottomLeft: radius,
    smoothing: 0,
  };
}

// ============================================================================
// Figma Node Converter
// ============================================================================

function convertFigmaNode(node: FigmaNode, parentId: string | null = null): DesignElement | null {
  // Map Figma types to our types
  const typeMap: Record<string, DesignElement['type']> = {
    FRAME: 'frame',
    GROUP: 'group',
    RECTANGLE: 'rectangle',
    ELLIPSE: 'ellipse',
    LINE: 'line',
    TEXT: 'text',
    VECTOR: 'path',
    COMPONENT: 'component',
    COMPONENT_SET: 'frame',
    INSTANCE: 'component',
  };

  const elementType = typeMap[node.type];
  if (!elementType) return null;

  // Get position from bounding box or default
  const position = node.absoluteBoundingBox
    ? { x: node.absoluteBoundingBox.x, y: node.absoluteBoundingBox.y }
    : { x: 0, y: 0 };

  const element = createDefaultElement(elementType, position);
  element.id = `figma_${node.id}_${Date.now()}`;
  element.name = node.name;
  element.visible = node.visible !== false;
  element.locked = node.locked === true;
  element.parentId = parentId;

  // Size
  if (node.absoluteBoundingBox) {
    element.size = {
      width: node.absoluteBoundingBox.width,
      height: node.absoluteBoundingBox.height,
    };
  }

  // Rotation
  if (node.rotation) {
    element.rotation = node.rotation;
  }

  // Opacity
  if (node.opacity !== undefined) {
    element.opacity = node.opacity;
  }

  // Corner radius
  if (node.rectangleCornerRadii) {
    element.cornerRadius = createCornerRadius(node.rectangleCornerRadii);
  } else if (node.cornerRadius) {
    element.cornerRadius = createCornerRadius(node.cornerRadius);
  }

  // Fills
  if (node.fills && Array.isArray(node.fills)) {
    element.fills = node.fills
      .filter((fill) => fill.visible !== false)
      .map((fill): Fill => {
        if (fill.type === 'SOLID' && fill.color) {
          return {
            type: 'solid',
            color: figmaColorToRGBA(fill.color),
            opacity: fill.opacity ?? 1,
            visible: true,
            blendMode: 'normal',
          };
        } else if (fill.type === 'GRADIENT_LINEAR' && fill.gradientStops) {
          return {
            type: 'gradient',
            gradient: {
              type: 'linear',
              angle: 0, // Would calculate from gradientHandlePositions
              stops: fill.gradientStops.map((stop) => ({
                position: stop.position,
                color: figmaColorToRGBA(stop.color),
              })),
            },
            opacity: fill.opacity ?? 1,
            visible: true,
            blendMode: 'normal',
          };
        }
        // Default solid fill
        return {
          type: 'solid',
          color: { r: 0.78, g: 0.78, b: 0.78, a: 1 },
          opacity: 1,
          visible: true,
          blendMode: 'normal',
        };
      });
  }

  // Strokes
  if (node.strokes && Array.isArray(node.strokes)) {
    element.strokes = node.strokes
      .filter((stroke) => stroke.visible !== false && stroke.color)
      .map((stroke): Stroke => ({
        color: figmaColorToRGBA(stroke.color!),
        width: node.strokeWeight ?? 1,
        opacity: 1,
        visible: true,
        align: 'center',
        cap: 'round',
        join: 'round',
        dashPattern: [],
        blendMode: 'normal',
      }));
  }

  // Effects
  if (node.effects && Array.isArray(node.effects)) {
    element.effects = node.effects
      .filter((effect) => effect.visible !== false)
      .map((effect): Effect => {
        const color = effect.color ? figmaColorToRGBA(effect.color) : { r: 0, g: 0, b: 0, a: 0.25 };
        const offsetX = effect.offset?.x ?? 0;
        const offsetY = effect.offset?.y ?? 0;
        const blur = effect.radius ?? 0;
        const spread = effect.spread ?? 0;

        if (effect.type === 'DROP_SHADOW') {
          return {
            type: 'drop-shadow',
            color,
            offsetX,
            offsetY,
            blur,
            spread,
            visible: true,
            blendMode: 'normal',
          };
        } else if (effect.type === 'INNER_SHADOW') {
          return {
            type: 'inner-shadow',
            color,
            offsetX,
            offsetY,
            blur,
            spread,
            visible: true,
            blendMode: 'normal',
          };
        } else if (effect.type === 'LAYER_BLUR') {
          return {
            type: 'layer-blur',
            radius: blur,
            visible: true,
          };
        }
        // BACKGROUND_BLUR
        return {
          type: 'background-blur',
          radius: blur,
          visible: true,
        };
      });
  }

  // Text
  if (node.type === 'TEXT') {
    element.textContent = node.characters ?? '';
    if (node.style) {
      const textStyle: TextStyle = {
        fontFamily: node.style.fontFamily ?? 'Inter',
        fontSize: node.style.fontSize ?? 16,
        fontWeight: node.style.fontWeight ?? 400,
        fontStyle: (node.style.fontStyle?.toLowerCase() as 'normal' | 'italic') ?? 'normal',
        lineHeight: node.style.lineHeightPx ?? 'auto',
        letterSpacing: node.style.letterSpacing ?? 0,
        textAlign: (node.style.textAlignHorizontal?.toLowerCase() as TextStyle['textAlign']) ?? 'left',
        textVerticalAlign: 'top',
        textDecoration: (node.style.textDecoration?.toLowerCase() as TextStyle['textDecoration']) ?? 'none',
        textCase: 'original',
        paragraphSpacing: 0,
        paragraphIndent: 0,
      };
      element.textStyle = textStyle;
    }
  }

  // Constraints
  if (node.constraints) {
    const horizontalMap: Record<string, DesignElement['constraints']['horizontal']> = {
      MIN: 'left',
      MAX: 'right',
      CENTER: 'center',
      SCALE: 'scale',
      STRETCH: 'left-right',
    };
    const verticalMap: Record<string, DesignElement['constraints']['vertical']> = {
      MIN: 'top',
      MAX: 'bottom',
      CENTER: 'center',
      SCALE: 'scale',
      STRETCH: 'top-bottom',
    };

    element.constraints = {
      horizontal: horizontalMap[node.constraints.horizontal] ?? 'left',
      vertical: verticalMap[node.constraints.vertical] ?? 'top',
    };
  }

  // Auto Layout
  if (node.layoutMode && node.layoutMode !== 'NONE') {
    const autoLayout: AutoLayout = {
      mode: node.layoutMode === 'HORIZONTAL' ? 'horizontal' : 'vertical',
      primaryAxisAlign: mapPrimaryAlign(node.primaryAxisAlignItems),
      counterAxisAlign: mapCounterAlign(node.counterAxisAlignItems),
      gap: node.itemSpacing ?? 0,
      paddingTop: node.paddingTop ?? 0,
      paddingRight: node.paddingRight ?? 0,
      paddingBottom: node.paddingBottom ?? 0,
      paddingLeft: node.paddingLeft ?? 0,
      wrap: 'no-wrap',
    };
    element.autoLayout = autoLayout;
  }

  return element;
}

function mapPrimaryAlign(value?: string): AutoLayout['primaryAxisAlign'] {
  switch (value) {
    case 'MIN': return 'start';
    case 'CENTER': return 'center';
    case 'MAX': return 'end';
    case 'SPACE_BETWEEN': return 'space-between';
    default: return 'start';
  }
}

function mapCounterAlign(value?: string): AutoLayout['counterAxisAlign'] {
  switch (value) {
    case 'MIN': return 'start';
    case 'CENTER': return 'center';
    case 'MAX': return 'end';
    default: return 'start';
  }
}

function convertFigmaTree(node: FigmaNode, parentId: string | null = null): DesignElement[] {
  const elements: DesignElement[] = [];

  const element = convertFigmaNode(node, parentId);
  if (element) {
    elements.push(element);

    // Process children
    if (node.children) {
      node.children.forEach((child) => {
        const childElements = convertFigmaTree(child, element.id);
        elements.push(...childElements);
        element.children.push(...childElements.filter((e) => e.parentId === element.id).map((e) => e.id));
      });
    }
  }

  return elements;
}

// ============================================================================
// Main Component
// ============================================================================

export function FigmaImporter({ onImport, onClose }: FigmaImporterProps) {
  // State
  const [mode, setMode] = useState<'file' | 'url'>('file');
  const [figmaUrl, setFigmaUrl] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<FigmaFile | null>(null);
  const [selectedNodes, setSelectedNodes] = useState<Set<string>>(new Set());

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Handle file upload
  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setError(null);

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      if (data.document) {
        setPreview(data as FigmaFile);
      } else {
        setError('유효하지 않은 Figma 파일입니다.');
      }
    } catch {
      setError('파일을 읽는 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Handle URL import
  const handleUrlImport = useCallback(async () => {
    if (!figmaUrl || !accessToken) {
      setError('Figma URL과 Access Token이 필요합니다.');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Extract file key from URL
      const match = figmaUrl.match(/figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/);
      if (!match) {
        setError('유효하지 않은 Figma URL입니다.');
        return;
      }

      const fileKey = match[1];
      // Use local proxy to avoid CORS issues
      const response = await fetch(`/api/figma-proxy/v1/files/${fileKey}`, {
        headers: {
          'X-Figma-Token': accessToken,
        },
      });

      if (!response.ok) {
        // Handle rate limiting specifically
        if (response.status === 429) {
          const errorData = await response.json().catch(() => ({}));
          const retryAfter = errorData.retryAfter || response.headers.get('Retry-After') || 60;
          throw new Error(`Figma API 요청 한도 초과. ${retryAfter}초 후 다시 시도해 주세요.`);
        }
        if (response.status === 401) {
          throw new Error('잘못된 Access Token입니다. Figma Settings에서 새 토큰을 생성해 주세요.');
        }
        if (response.status === 403) {
          throw new Error('이 파일에 대한 접근 권한이 없습니다.');
        }
        if (response.status === 404) {
          throw new Error('Figma 파일을 찾을 수 없습니다. URL을 확인해 주세요.');
        }
        throw new Error(`Figma API 요청 실패 (${response.status})`);
      }

      const data = await response.json();
      setPreview(data as FigmaFile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Figma 파일을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, [figmaUrl, accessToken]);

  // Handle import
  const handleImport = useCallback(() => {
    if (!preview) return;

    const nodesToImport = selectedNodes.size > 0
      ? Array.from(selectedNodes)
      : ['all'];

    let elements: DesignElement[] = [];

    if (nodesToImport.includes('all')) {
      // Import entire document
      elements = convertFigmaTree(preview.document);
    } else {
      // Import selected nodes only
      const findNode = (node: FigmaNode, id: string): FigmaNode | null => {
        if (node.id === id) return node;
        if (node.children) {
          for (const child of node.children) {
            const found = findNode(child, id);
            if (found) return found;
          }
        }
        return null;
      };

      nodesToImport.forEach((nodeId) => {
        const node = findNode(preview.document, nodeId);
        if (node) {
          elements.push(...convertFigmaTree(node));
        }
      });
    }

    // Normalize positions (move to origin)
    if (elements.length > 0) {
      const minX = Math.min(...elements.map((e) => e.position.x));
      const minY = Math.min(...elements.map((e) => e.position.y));

      elements.forEach((e) => {
        e.position.x -= minX;
        e.position.y -= minY;
      });
    }

    onImport(elements);
    onClose();
  }, [preview, selectedNodes, onImport, onClose]);

  // Toggle node selection
  const toggleNodeSelection = useCallback((nodeId: string) => {
    setSelectedNodes((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  // Render node tree
  const renderNodeTree = useCallback((node: FigmaNode, depth: number = 0): React.ReactNode => {
    const hasChildren = node.children && node.children.length > 0;
    const isSelected = selectedNodes.has(node.id);

    return (
      <div key={node.id}>
        <button
          onClick={() => toggleNodeSelection(node.id)}
          className={`w-full flex items-center gap-2 px-2 py-1 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-800 rounded ${
            isSelected ? 'bg-blue-50 dark:bg-blue-900/30' : ''
          }`}
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
        >
          {hasChildren && <ChevronRight className="w-3 h-3 text-gray-400" />}
          {!hasChildren && <span className="w-3" />}
          {node.type === 'FRAME' && <Frame className="w-4 h-4 text-blue-500" />}
          {node.type === 'COMPONENT' && <Component className="w-4 h-4 text-purple-500" />}
          {node.type === 'GROUP' && <Folder className="w-4 h-4 text-yellow-500" />}
          {!['FRAME', 'COMPONENT', 'GROUP'].includes(node.type) && <Layers className="w-4 h-4 text-gray-400" />}
          <span className={`truncate ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-gray-700 dark:text-gray-300'}`}>
            {node.name}
          </span>
          <span className="text-xs text-gray-400 ml-auto">{node.type}</span>
        </button>
        {hasChildren && node.children?.map((child) => renderNodeTree(child, depth + 1))}
      </div>
    );
  }, [selectedNodes, toggleNodeSelection]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-[700px] max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200">Figma 가져오기</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-hidden flex flex-col p-6">
          {/* Mode Selector */}
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setMode('file')}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 ${
                mode === 'file'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
              }`}
            >
              <FileUp className="w-4 h-4" />
              파일 업로드
            </button>
            <button
              onClick={() => setMode('url')}
              className={`flex-1 py-2 rounded-lg flex items-center justify-center gap-2 ${
                mode === 'url'
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
              }`}
            >
              <Link className="w-4 h-4" />
              URL 가져오기
            </button>
          </div>

          {/* File Upload */}
          {mode === 'file' && !preview && (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-blue-400 transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.fig"
                onChange={handleFileUpload}
                className="hidden"
              />
              <Upload className="w-12 h-12 text-gray-300 mb-4" />
              <p className="text-gray-500 mb-2">Figma JSON 파일을 드래그하거나 클릭하여 업로드</p>
              <p className="text-xs text-gray-400">
                Figma에서 File → Export → .fig 또는 개발자 모드에서 JSON 복사
              </p>
            </div>
          )}

          {/* URL Import */}
          {mode === 'url' && !preview && (
            <div className="space-y-4">
              <div>
                <label className="text-sm text-gray-500 mb-1 block">Figma URL</label>
                <input
                  type="text"
                  value={figmaUrl}
                  onChange={(e) => setFigmaUrl(e.target.value)}
                  placeholder="https://www.figma.com/file/..."
                  className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg"
                />
              </div>
              <div>
                <label className="text-sm text-gray-500 mb-1 block">Access Token</label>
                <input
                  type="password"
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder="figd_..."
                  className="w-full px-4 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Figma → Settings → Personal Access Tokens에서 생성
                </p>
              </div>
              <button
                onClick={handleUrlImport}
                disabled={!figmaUrl || !accessToken || isLoading}
                className="w-full py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 text-white rounded-lg flex items-center justify-center gap-2"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                불러오기
              </button>
            </div>
          )}

          {/* Preview */}
          {preview && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="font-medium text-gray-800 dark:text-gray-200">{preview.name}</h3>
                  <p className="text-xs text-gray-400">
                    마지막 수정: {new Date(preview.lastModified).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => setPreview(null)}
                  className="text-sm text-gray-500 hover:text-gray-700"
                >
                  다른 파일 선택
                </button>
              </div>

              <div className="flex-1 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg">
                {preview.document.children?.map((child) => renderNodeTree(child))}
              </div>

              <p className="text-xs text-gray-400 mt-2">
                {selectedNodes.size > 0
                  ? `${selectedNodes.size}개 선택됨`
                  : '전체 문서 가져오기 (또는 특정 요소 클릭하여 선택)'}
              </p>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-lg mt-4">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          {/* Loading */}
          {isLoading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
          >
            취소
          </button>
          <button
            onClick={handleImport}
            disabled={!preview || isLoading}
            className="px-6 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg flex items-center gap-2"
          >
            <Check className="w-4 h-4" />
            가져오기
          </button>
        </div>
      </div>
    </div>
  );
}

export default FigmaImporter;
