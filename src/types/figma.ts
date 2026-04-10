/**
 * Figma Types for NCO Designer Vibe Tool
 *
 * Figma API 및 MCP 연동을 위한 타입 정의
 * 참조: https://www.figma.com/developers/api
 */

// ============================================================================
// Figma API Response Types
// ============================================================================

export interface FigmaFile {
  document: FigmaNode;
  components: Record<string, FigmaComponent>;
  componentSets: Record<string, FigmaComponentSet>;
  schemaVersion: number;
  styles: Record<string, FigmaStyle>;
  name: string;
  lastModified: string;
  thumbnailUrl: string;
  version: string;
  role: 'owner' | 'editor' | 'viewer';
}

export interface FigmaNode {
  id: string;
  name: string;
  type: FigmaNodeType;
  visible?: boolean;
  locked?: boolean;
  children?: FigmaNode[];

  // Layout properties
  absoluteBoundingBox?: FigmaRectangle;
  constraints?: FigmaConstraints;
  layoutMode?: 'NONE' | 'HORIZONTAL' | 'VERTICAL';
  primaryAxisSizingMode?: 'FIXED' | 'AUTO';
  counterAxisSizingMode?: 'FIXED' | 'AUTO';
  primaryAxisAlignItems?: 'MIN' | 'MAX' | 'CENTER' | 'SPACE_BETWEEN';
  counterAxisAlignItems?: 'MIN' | 'MAX' | 'CENTER' | 'BASELINE';
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  itemSpacing?: number;

  // Visual properties
  fills?: FigmaPaint[];
  strokes?: FigmaPaint[];
  strokeWeight?: number;
  strokeAlign?: 'INSIDE' | 'OUTSIDE' | 'CENTER';
  cornerRadius?: number;
  rectangleCornerRadii?: [number, number, number, number];
  effects?: FigmaEffect[];
  opacity?: number;
  blendMode?: FigmaBlendMode;

  // Text properties (for TEXT nodes)
  characters?: string;
  style?: FigmaTypeStyle;
  characterStyleOverrides?: number[];
  styleOverrideTable?: Record<string, FigmaTypeStyle>;

  // Component properties
  componentId?: string;
  componentProperties?: Record<string, FigmaComponentProperty>;
  overrides?: FigmaOverride[];
}

export type FigmaNodeType =
  | 'DOCUMENT'
  | 'CANVAS'
  | 'FRAME'
  | 'GROUP'
  | 'VECTOR'
  | 'BOOLEAN_OPERATION'
  | 'STAR'
  | 'LINE'
  | 'ELLIPSE'
  | 'REGULAR_POLYGON'
  | 'RECTANGLE'
  | 'TEXT'
  | 'SLICE'
  | 'COMPONENT'
  | 'COMPONENT_SET'
  | 'INSTANCE'
  | 'STICKY'
  | 'SHAPE_WITH_TEXT'
  | 'CONNECTOR'
  | 'SECTION';

export interface FigmaRectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FigmaConstraints {
  vertical: 'TOP' | 'BOTTOM' | 'CENTER' | 'TOP_BOTTOM' | 'SCALE';
  horizontal: 'LEFT' | 'RIGHT' | 'CENTER' | 'LEFT_RIGHT' | 'SCALE';
}

export interface FigmaPaint {
  type: 'SOLID' | 'GRADIENT_LINEAR' | 'GRADIENT_RADIAL' | 'GRADIENT_ANGULAR' | 'GRADIENT_DIAMOND' | 'IMAGE' | 'EMOJI';
  visible?: boolean;
  opacity?: number;
  color?: FigmaColor;
  blendMode?: FigmaBlendMode;
  gradientHandlePositions?: FigmaVector[];
  gradientStops?: FigmaColorStop[];
  scaleMode?: 'FILL' | 'FIT' | 'TILE' | 'STRETCH';
  imageRef?: string;
}

export interface FigmaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

export interface FigmaVector {
  x: number;
  y: number;
}

export interface FigmaColorStop {
  position: number;
  color: FigmaColor;
}

export interface FigmaEffect {
  type: 'INNER_SHADOW' | 'DROP_SHADOW' | 'LAYER_BLUR' | 'BACKGROUND_BLUR';
  visible?: boolean;
  radius: number;
  color?: FigmaColor;
  blendMode?: FigmaBlendMode;
  offset?: FigmaVector;
  spread?: number;
}

export type FigmaBlendMode =
  | 'PASS_THROUGH'
  | 'NORMAL'
  | 'DARKEN'
  | 'MULTIPLY'
  | 'LINEAR_BURN'
  | 'COLOR_BURN'
  | 'LIGHTEN'
  | 'SCREEN'
  | 'LINEAR_DODGE'
  | 'COLOR_DODGE'
  | 'OVERLAY'
  | 'SOFT_LIGHT'
  | 'HARD_LIGHT'
  | 'DIFFERENCE'
  | 'EXCLUSION'
  | 'HUE'
  | 'SATURATION'
  | 'COLOR'
  | 'LUMINOSITY';

export interface FigmaTypeStyle {
  fontFamily?: string;
  fontPostScriptName?: string;
  fontWeight?: number;
  fontSize?: number;
  textAlignHorizontal?: 'LEFT' | 'RIGHT' | 'CENTER' | 'JUSTIFIED';
  textAlignVertical?: 'TOP' | 'CENTER' | 'BOTTOM';
  letterSpacing?: number;
  lineHeightPx?: number;
  lineHeightPercent?: number;
  lineHeightPercentFontSize?: number;
  lineHeightUnit?: 'PIXELS' | 'FONT_SIZE_%' | 'INTRINSIC_%';
  textCase?: 'ORIGINAL' | 'UPPER' | 'LOWER' | 'TITLE';
  textDecoration?: 'NONE' | 'STRIKETHROUGH' | 'UNDERLINE';
  fills?: FigmaPaint[];
}

export interface FigmaComponent {
  key: string;
  name: string;
  description: string;
  componentSetId?: string;
  documentationLinks?: string[];
}

export interface FigmaComponentSet {
  key: string;
  name: string;
  description: string;
}

export interface FigmaStyle {
  key: string;
  name: string;
  styleType: 'FILL' | 'TEXT' | 'EFFECT' | 'GRID';
  description: string;
}

export interface FigmaComponentProperty {
  type: 'BOOLEAN' | 'TEXT' | 'INSTANCE_SWAP' | 'VARIANT';
  value: string | boolean;
  preferredValues?: Array<{ type: string; key: string }>;
}

export interface FigmaOverride {
  id: string;
  overriddenFields: string[];
}

// ============================================================================
// NCO Designer Types (Extended)
// ============================================================================

export interface NCODesignToken {
  id: string;
  name: string;
  type: 'color' | 'typography' | 'spacing' | 'shadow' | 'borderRadius' | 'opacity';
  value: string | number | object;
  figmaStyleKey?: string;
  cssVariable?: string;
  tailwindClass?: string;
}

export interface NCODesignSystem {
  name: string;
  version: string;
  colors: NCODesignToken[];
  typography: NCODesignToken[];
  spacing: NCODesignToken[];
  shadows: NCODesignToken[];
  borderRadius: NCODesignToken[];
  figmaFileKey?: string;
  lastSyncedAt?: number;
}

export interface NCOComponentMapping {
  figmaNodeId: string;
  figmaComponentKey?: string;
  ncoComponentId: string;
  reactComponentPath?: string;
  props: Record<string, unknown>;
  variants: Array<{
    name: string;
    figmaVariantId: string;
    props: Record<string, unknown>;
  }>;
  lastSyncedAt: number;
}

export interface FigmaImportOptions {
  fileKey: string;
  nodeIds?: string[];
  includeComponents?: boolean;
  includeStyles?: boolean;
  generateCode?: boolean;
  codeFormat?: 'react-tsx' | 'react-jsx' | 'html' | 'vue' | 'svelte';
  cssFormat?: 'tailwind' | 'css' | 'scss' | 'css-modules' | 'styled-components';
  includeAssets?: boolean;
  assetScale?: 1 | 2 | 3 | 4;
}

export interface FigmaExportResult {
  success: boolean;
  fileKey: string;
  nodes: Array<{
    id: string;
    name: string;
    type: FigmaNodeType;
    code?: string;
    css?: string;
    designTokens?: NCODesignToken[];
    childComponents?: string[];
  }>;
  designSystem?: NCODesignSystem;
  assets?: Array<{
    nodeId: string;
    url: string;
    format: 'png' | 'svg' | 'jpg' | 'pdf';
    scale: number;
  }>;
  errors?: string[];
  processingTimeMs: number;
}

// ============================================================================
// WebSocket Event Types
// ============================================================================

export type FigmaWebSocketEvent =
  | 'figma:connected'
  | 'figma:disconnected'
  | 'figma:file_loaded'
  | 'figma:component_imported'
  | 'figma:style_synced'
  | 'figma:node_selected'
  | 'figma:design_token_extracted'
  | 'figma:code_generated'
  | 'figma:error';

export interface FigmaWebSocketMessage {
  type: FigmaWebSocketEvent;
  payload: {
    fileKey?: string;
    nodeId?: string;
    componentKey?: string;
    designTokens?: NCODesignToken[];
    code?: string;
    error?: string;
    timestamp: number;
  };
}

// ============================================================================
// AI Integration Types
// ============================================================================

export interface FigmaAIAnalysisRequest {
  fileKey: string;
  nodeIds?: string[];
  analysisType: 'structure' | 'design-system' | 'accessibility' | 'responsive' | 'full';
  targetAIs?: string[];
}

export interface FigmaAIAnalysisResult {
  fileKey: string;
  analysisType: string;
  results: Array<{
    ai: string;
    analysis: {
      structure?: {
        components: string[];
        hierarchy: object;
        suggestions: string[];
      };
      designSystem?: {
        colors: NCODesignToken[];
        typography: NCODesignToken[];
        spacing: NCODesignToken[];
        consistency: number;
        issues: string[];
      };
      accessibility?: {
        score: number;
        issues: Array<{
          severity: 'critical' | 'serious' | 'moderate' | 'minor';
          message: string;
          nodeId: string;
        }>;
        suggestions: string[];
      };
      responsive?: {
        breakpoints: string[];
        issues: string[];
        suggestions: string[];
      };
    };
    confidence: number;
    processingTimeMs: number;
  }>;
  consensus?: {
    agreed: string[];
    disagreed: string[];
    finalRecommendation: string;
  };
}

// ============================================================================
// Code Generation Types
// ============================================================================

export interface FigmaToCodeRequest {
  fileKey: string;
  nodeId: string;
  options: {
    framework: 'react' | 'vue' | 'svelte' | 'html';
    styling: 'tailwind' | 'css' | 'scss' | 'css-modules' | 'styled-components' | 'emotion';
    typescript: boolean;
    includeProps: boolean;
    includeAnimations: boolean;
    responsive: boolean;
  };
  aiProvider?: string;
}

export interface FigmaToCodeResult {
  nodeId: string;
  nodeName: string;
  componentName?: string;
  code: string;
  styles?: string;
  types?: string;
  props?: Array<{
    name: string;
    type: string;
    defaultValue?: unknown;
    description?: string;
  }>;
  dependencies?: string[];
  preview?: string;
  aiExplanation?: string;
  cssVariables?: Record<string, string>;
  tailwindClasses?: string[];
}

// ============================================================================
// Utility Types
// ============================================================================

export function figmaColorToHex(color: FigmaColor): string {
  const toHex = (n: number) => Math.round(n * 255).toString(16).padStart(2, '0');
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

export function figmaColorToRgba(color: FigmaColor): string {
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);
  return `rgba(${r}, ${g}, ${b}, ${color.a.toFixed(2)})`;
}

export function figmaColorToTailwind(color: FigmaColor): string | null {
  // Common Tailwind color mappings (simplified)
  const hex = figmaColorToHex(color).toLowerCase();
  const tailwindColors: Record<string, string> = {
    '#000000': 'black',
    '#ffffff': 'white',
    '#ef4444': 'red-500',
    '#f97316': 'orange-500',
    '#eab308': 'yellow-500',
    '#22c55e': 'green-500',
    '#3b82f6': 'blue-500',
    '#8b5cf6': 'violet-500',
    '#ec4899': 'pink-500',
    '#6b7280': 'gray-500',
  };
  return tailwindColors[hex] || null;
}
