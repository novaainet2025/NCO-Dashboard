/**
 * NCO Designer Types
 *
 * Figma-like design tool을 위한 타입 정의
 */

// ============================================================================
// Core Types
// ============================================================================

export type DesignToolType =
  | 'select'
  | 'frame'
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'text'
  | 'pen'
  | 'hand'
  | 'image';

export type DesignElementType =
  | 'frame'
  | 'rectangle'
  | 'ellipse'
  | 'line'
  | 'text'
  | 'group'
  | 'component'
  | 'image'
  | 'path';

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion';

// ============================================================================
// Color & Fill Types
// ============================================================================

export interface RGBAColor {
  r: number;  // 0-1
  g: number;  // 0-1
  b: number;  // 0-1
  a: number;  // 0-1
}

export interface GradientStop {
  position: number;  // 0-1
  color: RGBAColor;
}

export interface LinearGradient {
  type: 'linear';
  angle: number;  // degrees
  stops: GradientStop[];
}

export interface RadialGradient {
  type: 'radial';
  centerX: number;  // 0-1
  centerY: number;  // 0-1
  radius: number;   // 0-1
  stops: GradientStop[];
}

export type Gradient = LinearGradient | RadialGradient;

export interface SolidFill {
  type: 'solid';
  color: RGBAColor;
  opacity: number;
  visible: boolean;
  blendMode: BlendMode;
}

export interface GradientFill {
  type: 'gradient';
  gradient: Gradient;
  opacity: number;
  visible: boolean;
  blendMode: BlendMode;
}

export interface ImageFill {
  type: 'image';
  imageUrl: string;
  scaleMode: 'fill' | 'fit' | 'crop' | 'tile';
  opacity: number;
  visible: boolean;
  blendMode: BlendMode;
}

export type Fill = SolidFill | GradientFill | ImageFill;

// ============================================================================
// Stroke Types
// ============================================================================

export type StrokeAlign = 'inside' | 'outside' | 'center';
export type StrokeCap = 'none' | 'round' | 'square';
export type StrokeJoin = 'miter' | 'bevel' | 'round';

export interface Stroke {
  color: RGBAColor;
  width: number;
  opacity: number;
  visible: boolean;
  align: StrokeAlign;
  cap: StrokeCap;
  join: StrokeJoin;
  dashPattern: number[];  // e.g., [5, 5] for dashed
  blendMode: BlendMode;
}

// ============================================================================
// Effect Types
// ============================================================================

export interface DropShadow {
  type: 'drop-shadow';
  color: RGBAColor;
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
  visible: boolean;
  blendMode: BlendMode;
}

export interface InnerShadow {
  type: 'inner-shadow';
  color: RGBAColor;
  offsetX: number;
  offsetY: number;
  blur: number;
  spread: number;
  visible: boolean;
  blendMode: BlendMode;
}

export interface LayerBlur {
  type: 'layer-blur';
  radius: number;
  visible: boolean;
}

export interface BackgroundBlur {
  type: 'background-blur';
  radius: number;
  visible: boolean;
}

export type Effect = DropShadow | InnerShadow | LayerBlur | BackgroundBlur;

// ============================================================================
// Text Types
// ============================================================================

export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type TextVerticalAlign = 'top' | 'middle' | 'bottom';
export type TextDecoration = 'none' | 'underline' | 'line-through';
export type TextCase = 'original' | 'uppercase' | 'lowercase' | 'capitalize';

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: number;  // 100-900
  fontStyle: 'normal' | 'italic';
  lineHeight: number | 'auto';  // percentage or auto
  letterSpacing: number;  // percentage
  textAlign: TextAlign;
  textVerticalAlign: TextVerticalAlign;
  textDecoration: TextDecoration;
  textCase: TextCase;
  paragraphSpacing: number;
  paragraphIndent: number;
}

// ============================================================================
// Constraint Types
// ============================================================================

export type HorizontalConstraint = 'left' | 'right' | 'left-right' | 'center' | 'scale';
export type VerticalConstraint = 'top' | 'bottom' | 'top-bottom' | 'center' | 'scale';

export interface Constraints {
  horizontal: HorizontalConstraint;
  vertical: VerticalConstraint;
}

// ============================================================================
// Layout Types
// ============================================================================

export type LayoutMode = 'none' | 'horizontal' | 'vertical';
export type LayoutAlign = 'start' | 'center' | 'end' | 'space-between';
export type LayoutWrap = 'no-wrap' | 'wrap';

export interface AutoLayout {
  mode: LayoutMode;
  primaryAxisAlign: LayoutAlign;
  counterAxisAlign: 'start' | 'center' | 'end' | 'stretch';
  gap: number;
  paddingTop: number;
  paddingRight: number;
  paddingBottom: number;
  paddingLeft: number;
  wrap: LayoutWrap;
}

// ============================================================================
// Corner Radius Types
// ============================================================================

export interface CornerRadius {
  topLeft: number;
  topRight: number;
  bottomRight: number;
  bottomLeft: number;
  smoothing: number;  // 0-1 for iOS-style smooth corners
}

// ============================================================================
// Transform Types
// ============================================================================

export interface Position {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Transform {
  position: Position;
  size: Size;
  rotation: number;  // degrees
  skewX: number;
  skewY: number;
}

// ============================================================================
// Path Types (for Pen Tool)
// ============================================================================

export type PathCommandType = 'M' | 'L' | 'C' | 'Q' | 'Z';

export interface PathCommand {
  type: PathCommandType;
  x?: number;
  y?: number;
  x1?: number;  // control point 1
  y1?: number;
  x2?: number;  // control point 2
  y2?: number;
}

export interface PathData {
  commands: PathCommand[];
  closed: boolean;
}

// ============================================================================
// Image Filter Types (Figma-style image adjustments)
// ============================================================================

export interface ImageFilters {
  exposure: number;      // -100 to 100
  contrast: number;      // -100 to 100
  saturation: number;    // -100 to 100
  temperature: number;   // -100 to 100 (warm to cool)
  tint: number;          // -100 to 100
  highlights: number;    // -100 to 100
  shadows: number;       // -100 to 100
}

export const defaultImageFilters: ImageFilters = {
  exposure: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
};

// ============================================================================
// Image Crop Types
// ============================================================================

export interface ImageCrop {
  x: number;      // 0-1 percentage from left
  y: number;      // 0-1 percentage from top
  width: number;  // 0-1 percentage of width
  height: number; // 0-1 percentage of height
}

// ============================================================================
// Main Design Element Type
// ============================================================================

export interface DesignElement {
  id: string;
  type: DesignElementType;
  name: string;

  // Transform
  position: Position;
  size: Size;
  rotation: number;

  // Appearance
  opacity: number;
  fills: Fill[];
  strokes: Stroke[];
  effects: Effect[];
  blendMode: BlendMode;

  // Corner radius (for rectangles and frames)
  cornerRadius: CornerRadius;

  // Constraints (responsive)
  constraints: Constraints;

  // Auto Layout (for frames)
  autoLayout?: AutoLayout;

  // Text (for text elements)
  textContent?: string;
  textStyle?: TextStyle;

  // Path (for pen tool shapes)
  pathData?: PathData;

  // Image
  imageUrl?: string;
  imageFilters?: ImageFilters;
  imageCrop?: ImageCrop;

  // Hierarchy
  parentId: string | null;
  children: string[];  // child element IDs

  // State
  locked: boolean;
  visible: boolean;
  expanded: boolean;  // for layer panel tree

  // Prototype interactions
  interactions?: PrototypeInteraction[];
  isStartingPoint?: boolean;  // Mark as starting frame in prototype flow

  // Metadata
  createdAt: number;
  updatedAt: number;
}

// ============================================================================
// Canvas State Types
// ============================================================================

export interface ViewportState {
  zoom: number;       // 0.1 - 10 (10% - 1000%)
  panX: number;
  panY: number;
}

export interface SelectionState {
  selectedIds: string[];
  hoveredId: string | null;
}

export interface HistoryEntry {
  id: string;
  timestamp: number;
  description: string;
  elements: Record<string, DesignElement>;
  selection: string[];
}

export interface CanvasState {
  elements: Record<string, DesignElement>;
  viewport: ViewportState;
  selection: SelectionState;
  activeTool: DesignToolType;
  history: HistoryEntry[];
  historyIndex: number;
  clipboard: DesignElement[];
}

// ============================================================================
// Smart Guide Types
// ============================================================================

export type GuideType = 'horizontal' | 'vertical';
export type GuideSnapType = 'edge' | 'center' | 'spacing';

export interface SmartGuide {
  type: GuideType;
  position: number;
  snapType: GuideSnapType;
  sourceElementId: string;
  targetElementId?: string;
}

// ============================================================================
// Export Types
// ============================================================================

export type ExportFormat = 'png' | 'jpg' | 'svg' | 'pdf';
export type CodeFramework = 'react' | 'vue' | 'svelte' | 'html';
export type CodeStyling = 'tailwind' | 'css' | 'scss' | 'css-modules' | 'styled-components' | 'emotion';

export interface ExportSettings {
  format: ExportFormat;
  scale: number;  // 1x, 2x, 3x, etc.
  quality: number;  // 0-100 for jpg
  includeBackground: boolean;
}

export interface CodeGenerationSettings {
  framework: CodeFramework;
  styling: CodeStyling;
  typescript: boolean;
  includeProps: boolean;
  includeAnimations: boolean;
  responsive: boolean;
}

// ============================================================================
// Prototype / Interaction Types
// ============================================================================

export type InteractionTrigger = 'click' | 'hover' | 'drag' | 'press' | 'mouseEnter' | 'mouseLeave' | 'keyDown';
export type InteractionAction = 'navigate' | 'overlay' | 'swap' | 'scroll' | 'openUrl' | 'setVariable';
export type TransitionType = 'instant' | 'dissolve' | 'smartAnimate' | 'moveIn' | 'moveOut' | 'push' | 'slideIn' | 'slideOut';
export type TransitionEasing = 'linear' | 'ease' | 'easeIn' | 'easeOut' | 'easeInOut' | 'spring';

export interface TransitionConfig {
  type: TransitionType;
  duration: number;       // milliseconds
  easing: TransitionEasing;
  direction?: 'left' | 'right' | 'top' | 'bottom';
}

export interface PrototypeInteraction {
  id: string;
  trigger: InteractionTrigger;
  action: InteractionAction;
  targetFrameId?: string;   // for navigate, overlay, swap
  transition?: TransitionConfig;
  url?: string;             // for openUrl
  scrollOffset?: { x: number; y: number };  // for scroll
  variable?: { name: string; value: unknown };  // for setVariable
}

export interface PrototypeConnection {
  sourceElementId: string;
  targetFrameId: string;
  interaction: PrototypeInteraction;
}

export interface PrototypeFlow {
  id: string;
  name: string;
  startingFrameId: string;
  connections: PrototypeConnection[];
}

// ============================================================================
// Design System Types
// ============================================================================

export interface ColorToken {
  name: string;
  value: RGBAColor;
  description?: string;
}

export interface TypographyToken {
  name: string;
  style: TextStyle;
  description?: string;
}

export interface SpacingToken {
  name: string;
  value: number;
  description?: string;
}

export interface ShadowToken {
  name: string;
  value: DropShadow | InnerShadow;
  description?: string;
}

export interface DesignSystem {
  name: string;
  colors: ColorToken[];
  typography: TypographyToken[];
  spacing: SpacingToken[];
  shadows: ShadowToken[];
  cornerRadius: { name: string; value: number }[];
}

// ============================================================================
// Component Variants Types
// ============================================================================

export type VariantPropertyType = 'boolean' | 'enum' | 'instance-swap';

export interface VariantProperty {
  name: string;
  type: VariantPropertyType;
  defaultValue: string | boolean;
  options?: string[];  // for enum type
}

export interface ComponentVariant {
  id: string;
  name: string;
  properties: Record<string, string | boolean>;
  overrides: Partial<DesignElement>;
}

export interface ComponentDefinition {
  id: string;
  name: string;
  description?: string;
  masterElementId: string;
  variantProperties: VariantProperty[];
  variants: ComponentVariant[];
  publishedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface ComponentInstance {
  componentId: string;
  variantId?: string;
  overrides: Record<string, Partial<DesignElement>>;
}

export interface ComponentLibrary {
  id: string;
  name: string;
  description?: string;
  components: ComponentDefinition[];
  publishedAt?: number;
}

// ============================================================================
// AI Integration Types
// ============================================================================

export interface AIDesignRequest {
  type: 'text-to-design' | 'image-to-design' | 'modify' | 'suggest';
  prompt: string;
  targetElementIds?: string[];
  imageData?: string;  // base64 for image-to-design
  context?: {
    designSystem?: DesignSystem;
    existingElements?: DesignElement[];
  };
}

export interface AIDesignResponse {
  success: boolean;
  elements?: DesignElement[];
  suggestions?: string[];
  error?: string;
}

// ============================================================================
// Collaboration Types
// ============================================================================

export interface CursorPosition {
  userId: string;
  userName: string;
  color: string;
  x: number;
  y: number;
  lastUpdated: number;
}

export interface CollaborationState {
  sessionId: string;
  participants: {
    userId: string;
    userName: string;
    color: string;
    isActive: boolean;
  }[];
  cursors: CursorPosition[];
  lockedElements: Record<string, string>;  // elementId -> userId
}

// ============================================================================
// File Types
// ============================================================================

export interface DesignFile {
  id: string;
  name: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  createdBy: string;
  canvas: CanvasState;
  designSystem?: DesignSystem;
  thumbnail?: string;  // base64
}

// ============================================================================
// Helper Functions
// ============================================================================

export function createDefaultElement(type: DesignElementType, position: Position): DesignElement {
  const id = `elem_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = Date.now();

  const baseElement: DesignElement = {
    id,
    type,
    name: `${type.charAt(0).toUpperCase() + type.slice(1)} ${id.slice(-4)}`,
    position,
    size: { width: 100, height: 100 },
    rotation: 0,
    opacity: 1,
    fills: [{
      type: 'solid',
      color: { r: 0.85, g: 0.85, b: 0.85, a: 1 },
      opacity: 1,
      visible: true,
      blendMode: 'normal',
    }],
    strokes: [],
    effects: [],
    blendMode: 'normal',
    cornerRadius: { topLeft: 0, topRight: 0, bottomRight: 0, bottomLeft: 0, smoothing: 0 },
    constraints: { horizontal: 'left', vertical: 'top' },
    parentId: null,
    children: [],
    locked: false,
    visible: true,
    expanded: true,
    interactions: [],
    createdAt: now,
    updatedAt: now,
  };

  // Type-specific defaults
  switch (type) {
    case 'frame':
      baseElement.fills = [{
        type: 'solid',
        color: { r: 1, g: 1, b: 1, a: 1 },
        opacity: 1,
        visible: true,
        blendMode: 'normal',
      }];
      baseElement.autoLayout = {
        mode: 'none',
        primaryAxisAlign: 'start',
        counterAxisAlign: 'start',
        gap: 0,
        paddingTop: 0,
        paddingRight: 0,
        paddingBottom: 0,
        paddingLeft: 0,
        wrap: 'no-wrap',
      };
      break;

    case 'ellipse':
      baseElement.cornerRadius = { topLeft: 9999, topRight: 9999, bottomRight: 9999, bottomLeft: 9999, smoothing: 0 };
      break;

    case 'text':
      baseElement.textContent = 'Text';
      baseElement.textStyle = {
        fontFamily: 'Inter',
        fontSize: 16,
        fontWeight: 400,
        fontStyle: 'normal',
        lineHeight: 'auto',
        letterSpacing: 0,
        textAlign: 'left',
        textVerticalAlign: 'top',
        textDecoration: 'none',
        textCase: 'original',
        paragraphSpacing: 0,
        paragraphIndent: 0,
      };
      baseElement.fills = [{
        type: 'solid',
        color: { r: 0, g: 0, b: 0, a: 1 },
        opacity: 1,
        visible: true,
        blendMode: 'normal',
      }];
      baseElement.size = { width: 100, height: 24 };
      break;

    case 'line':
      baseElement.fills = [];
      baseElement.strokes = [{
        color: { r: 0, g: 0, b: 0, a: 1 },
        width: 2,
        opacity: 1,
        visible: true,
        align: 'center',
        cap: 'round',
        join: 'round',
        dashPattern: [],
        blendMode: 'normal',
      }];
      baseElement.size = { width: 100, height: 0 };
      break;
  }

  return baseElement;
}

export function rgbaToHex(color: RGBAColor): string {
  const r = Math.round(color.r * 255).toString(16).padStart(2, '0');
  const g = Math.round(color.g * 255).toString(16).padStart(2, '0');
  const b = Math.round(color.b * 255).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

export function hexToRgba(hex: string, alpha: number = 1): RGBAColor {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) {
    return { r: 0, g: 0, b: 0, a: alpha };
  }
  return {
    r: parseInt(result[1], 16) / 255,
    g: parseInt(result[2], 16) / 255,
    b: parseInt(result[3], 16) / 255,
    a: alpha,
  };
}

export function rgbaToCss(color: RGBAColor): string {
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);
  if (color.a === 1) {
    return `rgb(${r}, ${g}, ${b})`;
  }
  return `rgba(${r}, ${g}, ${b}, ${color.a})`;
}

// ============================================================================
// Compatibility Types (for 0-255 color values)
// ============================================================================

/**
 * RGBA with 0-255 color values (for UI components)
 */
export interface RGBA {
  r: number;  // 0-255
  g: number;  // 0-255
  b: number;  // 0-255
  a: number;  // 0-1
}

/**
 * Convert RGBA (0-255) to RGBAColor (0-1)
 */
export function rgbaToRGBAColor(rgba: RGBA): RGBAColor {
  return {
    r: rgba.r / 255,
    g: rgba.g / 255,
    b: rgba.b / 255,
    a: rgba.a,
  };
}

/**
 * Convert RGBAColor (0-1) to RGBA (0-255)
 */
export function rgbaColorToRGBA(color: RGBAColor): RGBA {
  return {
    r: Math.round(color.r * 255),
    g: Math.round(color.g * 255),
    b: Math.round(color.b * 255),
    a: color.a,
  };
}

/**
 * Convert RGBA (0-255) to CSS string
 */
export function rgba255ToCss(color: RGBA): string {
  if (color.a === 1) {
    return `rgb(${color.r}, ${color.g}, ${color.b})`;
  }
  return `rgba(${color.r}, ${color.g}, ${color.b}, ${color.a})`;
}

/**
 * Convert RGBA (0-255) to hex
 */
export function rgba255ToHex(color: RGBA): string {
  const r = color.r.toString(16).padStart(2, '0');
  const g = color.g.toString(16).padStart(2, '0');
  const b = color.b.toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}

/**
 * Convert hex to RGBA (0-255)
 */
export function hexToRgba255(hex: string, alpha: number = 1): RGBA {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) {
    return { r: 0, g: 0, b: 0, a: alpha };
  }
  return {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16),
    a: alpha,
  };
}
