/**
import { Container, Grid, Layout, Tag, Type, Weight } from 'lucide-react';

 * NCO Web Downloader - Skill Extractor Types
 *
 * Comprehensive type definitions for the skill extraction system
 */

// ============================================
// Version Constants
// ============================================

/**
 * 추출기 버전 (Semantic Versioning)
 * - Major: 호환성 깨지는 변경
 * - Minor: 새 기능 추가
 * - Patch: 버그 수정
 */
export const EXTRACTOR_VERSION = '1.0.0';

/**
 * 기본 스킬 버전 (새로 추출된 스킬)
 */
export const DEFAULT_SKILL_VERSION = '1.0.0';

// Base skill interface
export interface ExtractedSkill {
  id: string;
  name: string;
  type: SkillType;
  category: SkillCategory;
  description: string;
  css?: string;
  html?: string;
  js?: string;
  preview?: string; // Base64 thumbnail
  tags: string[];
  metadata: SkillMetadata;
  variants?: SkillVariant[];
  sourceSelector?: string;
  sourceText?: string; // 추출된 원본 텍스트 조각
  sourceUrl?: string; // 추출 원본 URL
  confidence?: number; // 추출 신뢰도 (0.0 ~ 1.0), 기본값 0.8
  createdAt: number;
}

// ============================================
// Type Guards for Runtime Validation
// ============================================

/**
 * 타입 가드: ExtractedSkill 검증
 */
export function isExtractedSkill(obj: unknown): obj is ExtractedSkill {
  if (!obj || typeof obj !== 'object') return false;
  const skill = obj as Record<string, unknown>;

  // confidence는 옵셔널, 있으면 0-1 사이 숫자여야 함
  const hasValidConfidence =
    skill.confidence === undefined ||
    (typeof skill.confidence === 'number' &&
      skill.confidence >= 0 &&
      skill.confidence <= 1);

  return (
    typeof skill.id === 'string' &&
    typeof skill.name === 'string' &&
    typeof skill.type === 'string' &&
    typeof skill.category === 'string' &&
    typeof skill.description === 'string' &&
    hasValidConfidence &&
    Array.isArray(skill.tags) &&
    typeof skill.metadata === 'object' &&
    typeof skill.createdAt === 'number'
  );
}

/**
 * confidence 값을 0-1 범위로 클램프
 */
export function clampConfidence(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * 스킬에 기본 confidence 값 설정 (범위 클램프 적용)
 */
export function withDefaultConfidence<T extends Partial<ExtractedSkill>>(
  skill: T,
  defaultConfidence: number = 0.8
): T & { confidence: number } {
  const rawConfidence = skill.confidence ?? defaultConfidence;
  return {
    ...skill,
    confidence: clampConfidence(rawConfidence),
  };
}

/**
 * 여러 스킬에 confidence 클램프 일괄 적용
 */
export function normalizeSkillConfidences<T extends Partial<ExtractedSkill>>(
  skills: T[]
): (T & { confidence: number })[] {
  return skills.map(skill => withDefaultConfidence(skill));
}

/**
 * 타입 가드: SkillType 검증
 */
export function isSkillType(value: unknown): value is SkillType {
  return (
    value === 'style' ||
    value === 'animation' ||
    value === 'component' ||
    value === 'layout'
  );
}

/**
 * 타입 가드: SkillCategory 검증
 */
export function isSkillCategory(value: unknown): value is SkillCategory {
  const validCategories: SkillCategory[] = [
    'color-palette', 'typography', 'spacing', 'shadow', 'border', 'gradient',
    'transition', 'keyframes', 'hover-effect', 'scroll-animation', 'entrance', 'exit', 'attention',
    'flexbox', 'grid', 'container', 'responsive', 'section',
    'button', 'input', 'card', 'modal', 'navigation', 'footer', 'hero', 'form',
    'list', 'gallery', 'accordion', 'tabs', 'dropdown', 'tooltip', 'badge', 'alert', 'avatar', 'progress', 'skeleton', 'other'
  ];
  return validCategories.includes(value as SkillCategory);
}

/**
 * 스킬 배열 검증 및 필터링
 */
export function validateSkills(skills: unknown[]): ExtractedSkill[] {
  return skills.filter(isExtractedSkill);
}

// ============================================
// Metadata Normalization Functions (P1-7)
// ============================================

/**
 * Semver 형식 검증 (major.minor.patch)
 */
const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;

/**
 * 스킬 메타데이터 정규화
 *
 * 기존 스킬의 메타데이터를 ExtractedSkillMetadata 형식으로 정규화합니다.
 * 누락된 필드는 기본값으로 채워집니다.
 *
 * @param skill - 정규화할 스킬
 * @param options - 추가 옵션 (sourceUrl, extractionContext 등)
 * @returns 정규화된 메타데이터가 적용된 스킬
 */
export function normalizeMetadata(
  skill: ExtractedSkill,
  options?: {
    sourceUrl?: string;
    extractionContext?: ExtractionContext;
  }
): ExtractedSkill & { metadata: ExtractedSkillMetadata } {
  const existingMetadata = skill.metadata || { complexity: 5 };

  const normalizedMetadata: ExtractedSkillMetadata = {
    // 기존 SkillMetadata 필드 유지
    complexity: existingMetadata.complexity ?? 5,
    usageCount: existingMetadata.usageCount,
    dependencies: existingMetadata.dependencies,
    breakpoints: existingMetadata.breakpoints,
    browser: existingMetadata.browser,
    accessibility: existingMetadata.accessibility,

    // ExtractedSkillMetadata 확장 필드
    version: DEFAULT_SKILL_VERSION,
    extractedAt: skill.createdAt || Date.now(),
    sourceUrl: options?.sourceUrl || skill.sourceUrl,
    sourceSelector: skill.sourceSelector,
    confidence: clampConfidence(skill.confidence ?? 0.8),
    extractorVersion: EXTRACTOR_VERSION,
    extractionContext: options?.extractionContext,
  };

  return {
    ...skill,
    metadata: normalizedMetadata,
  };
}

/**
 * ExtractedSkillMetadata 유효성 검증
 *
 * 메타데이터가 올바른 형식인지 검증합니다.
 *
 * @param metadata - 검증할 메타데이터
 * @returns 유효성 여부
 */
export function validateMetadata(metadata: unknown): metadata is ExtractedSkillMetadata {
  if (!metadata || typeof metadata !== 'object') {
    return false;
  }

  const meta = metadata as Record<string, unknown>;

  // 필수 필드 검증
  const hasRequiredFields =
    typeof meta.complexity === 'number' &&
    typeof meta.version === 'string' &&
    typeof meta.extractedAt === 'number' &&
    typeof meta.confidence === 'number' &&
    typeof meta.extractorVersion === 'string';

  if (!hasRequiredFields) {
    return false;
  }

  // complexity 범위 검증 (1-10)
  const complexity = meta.complexity as number;
  if (complexity < 1 || complexity > 10) {
    return false;
  }

  // version semver 형식 검증
  if (!SEMVER_REGEX.test(meta.version as string)) {
    return false;
  }

  // confidence 범위 검증 (0-1)
  const confidence = meta.confidence as number;
  if (confidence < 0 || confidence > 1) {
    return false;
  }

  // extractorVersion semver 형식 검증
  if (!SEMVER_REGEX.test(meta.extractorVersion as string)) {
    return false;
  }

  // extractedAt 유효한 타임스탬프 검증
  const extractedAt = meta.extractedAt as number;
  if (extractedAt <= 0) {
    return false;
  }

  // 선택적 필드 타입 검증
  if (meta.sourceUrl !== undefined && typeof meta.sourceUrl !== 'string') {
    return false;
  }

  if (meta.sourceSelector !== undefined && typeof meta.sourceSelector !== 'string') {
    return false;
  }

  if (meta.extractionContext !== undefined) {
    if (!validateExtractionContext(meta.extractionContext)) {
      return false;
    }
  }

  return true;
}

/**
 * ExtractionContext 유효성 검증
 */
function validateExtractionContext(context: unknown): context is ExtractionContext {
  if (!context || typeof context !== 'object') {
    return false;
  }

  const ctx = context as Record<string, unknown>;

  // method 필수 필드
  const validMethods = ['auto', 'manual', 'ai-assisted'];
  if (!validMethods.includes(ctx.method as string)) {
    return false;
  }

  // 선택적 필드 타입 검증
  if (ctx.pageTitle !== undefined && typeof ctx.pageTitle !== 'string') {
    return false;
  }

  if (ctx.pageDescription !== undefined && typeof ctx.pageDescription !== 'string') {
    return false;
  }

  if (ctx.domain !== undefined && typeof ctx.domain !== 'string') {
    return false;
  }

  if (ctx.notes !== undefined && typeof ctx.notes !== 'string') {
    return false;
  }

  return true;
}

/**
 * 여러 스킬의 메타데이터를 일괄 정규화
 *
 * @param skills - 정규화할 스킬 배열
 * @param options - 공통 옵션 (sourceUrl 등)
 * @returns 정규화된 스킬 배열
 */
export function normalizeAllMetadata(
  skills: ExtractedSkill[],
  options?: {
    sourceUrl?: string;
    extractionContext?: ExtractionContext;
  }
): (ExtractedSkill & { metadata: ExtractedSkillMetadata })[] {
  return skills.map(skill => normalizeMetadata(skill, options));
}

/**
 * 타입 가드: ExtractedSkillMetadata 여부 확인
 */
export function isExtractedSkillMetadata(metadata: SkillMetadata): metadata is ExtractedSkillMetadata {
  return validateMetadata(metadata);
}

export type SkillType = 'style' | 'animation' | 'component' | 'layout';

export type SkillCategory =
  // Style categories
  | 'color-palette'
  | 'typography'
  | 'spacing'
  | 'shadow'
  | 'border'
  | 'gradient'
  // Animation categories
  | 'transition'
  | 'keyframes'
  | 'hover-effect'
  | 'scroll-animation'
  | 'entrance'
  | 'exit'
  | 'attention'
  // Layout categories
  | 'flexbox'
  | 'grid'
  | 'container'
  | 'responsive'
  | 'section'
  // UI Pattern categories
  | 'button'
  | 'input'
  | 'card'
  | 'modal'
  | 'navigation'
  | 'footer'
  | 'hero'
  | 'form'
  | 'list'
  | 'gallery'
  | 'accordion'
  | 'tabs'
  | 'dropdown'
  | 'tooltip'
  | 'badge'
  | 'alert'
  | 'avatar'
  | 'progress'
  | 'skeleton'
  | 'other';

export interface SkillMetadata {
  complexity: number; // 1-10
  usageCount?: number;
  dependencies?: string[];
  breakpoints?: Breakpoint[];
  browser?: BrowserSupport;
  accessibility?: AccessibilityInfo;
}

// ============================================
// Extended Metadata (P1-7: 메타데이터 정규화)
// ============================================

/**
 * 확장된 스킬 메타데이터 (정규화된 형식)
 *
 * 모든 추출된 스킬에 대해 일관된 메타데이터 스키마를 제공합니다.
 */
export interface ExtractedSkillMetadata extends SkillMetadata {
  /** 스킬 버전 (semver 형식: major.minor.patch) */
  version: string;

  /** 추출 시간 (Unix timestamp in milliseconds) */
  extractedAt: number;

  /** 원본 URL (스킬이 추출된 웹페이지) */
  sourceUrl?: string;

  /** 원본 CSS 셀렉터 (추출 시 사용된 셀렉터) */
  sourceSelector?: string;

  /** 추출 신뢰도 (0.0 ~ 1.0) */
  confidence: number;

  /** 추출기 버전 (추출에 사용된 extractor 버전) */
  extractorVersion: string;

  /** 추출 컨텍스트 정보 */
  extractionContext?: ExtractionContext;
}

/**
 * 추출 컨텍스트 정보
 */
export interface ExtractionContext {
  /** 페이지 제목 */
  pageTitle?: string;

  /** 페이지 설명 */
  pageDescription?: string;

  /** 원본 도메인 */
  domain?: string;

  /** 추출 방법 */
  method: 'auto' | 'manual' | 'ai-assisted';

  /** 추가 메모 */
  notes?: string;
}

export interface SkillVariant {
  id: string;
  name: string;
  description?: string;
  css?: string;
  html?: string;
  modifier?: string; // CSS class modifier
}

export interface Breakpoint {
  name: string;
  minWidth?: number;
  maxWidth?: number;
  css: string;
}

export interface BrowserSupport {
  chrome?: boolean;
  firefox?: boolean;
  safari?: boolean;
  edge?: boolean;
  ie11?: boolean;
}

export interface AccessibilityInfo {
  wcagLevel?: 'A' | 'AA' | 'AAA';
  hasAriaLabels?: boolean;
  hasAltTexts?: boolean;
  colorContrast?: number;
  focusVisible?: boolean;
}

// Style extraction specific types
export interface ColorPalette {
  primary: ColorInfo[];
  secondary: ColorInfo[];
  accent: ColorInfo[];
  neutral: ColorInfo[];
  semantic: {
    success?: ColorInfo;
    warning?: ColorInfo;
    error?: ColorInfo;
    info?: ColorInfo;
  };
}

export interface ColorInfo {
  value: string;
  format: 'hex' | 'rgb' | 'rgba' | 'hsl' | 'hsla';
  usage: ColorUsage[];
  contrastRatio?: number;
}

export type ColorUsage =
  | 'background'
  | 'text'
  | 'border'
  | 'shadow'
  | 'gradient'
  | 'accent';

export interface TypographySystem {
  fontFamilies: FontFamily[];
  fontSizes: FontSizeScale[];
  fontWeights: number[];
  lineHeights: string[];
  letterSpacings: string[];
}

export interface FontFamily {
  name: string;
  fallbacks: string[];
  category: 'serif' | 'sans-serif' | 'monospace' | 'display' | 'handwriting';
  url?: string; // Google Fonts or local URL
  weights?: number[];
}

export interface FontSizeScale {
  name: string; // xs, sm, base, lg, xl, 2xl, etc.
  value: string;
  pixelValue?: number;
}

export interface SpacingSystem {
  scale: SpacingValue[];
  containerMaxWidths: ContainerWidth[];
  gaps: string[];
}

export interface SpacingValue {
  name: string; // 0, 1, 2, 4, 8, etc.
  value: string;
  pixelValue: number;
}

export interface ContainerWidth {
  breakpoint: string;
  maxWidth: string;
  padding?: string;
}

export interface ShadowSystem {
  shadows: ShadowValue[];
}

export interface ShadowValue {
  name: string; // sm, md, lg, xl, etc.
  value: string;
  usage: 'card' | 'button' | 'modal' | 'dropdown' | 'general';
}

export interface BorderSystem {
  radii: BorderRadius[];
  widths: string[];
  styles: string[];
  colors: string[];
}

export interface BorderRadius {
  name: string;
  value: string;
  pixelValue?: number;
}

// Animation extraction specific types
export interface AnimationInfo {
  name: string;
  type: AnimationType;
  duration: string;
  timingFunction: string;
  delay?: string;
  iterationCount?: string;
  direction?: string;
  fillMode?: string;
  keyframes?: KeyframeInfo[];
  properties?: AnimatedProperty[];
}

export type AnimationType =
  | 'css-transition'
  | 'css-keyframes'
  | 'gsap'
  | 'lottie'
  | 'scroll-trigger'
  | 'intersection-observer';

export interface KeyframeInfo {
  offset: number; // 0-100
  properties: Record<string, string>;
}

export interface AnimatedProperty {
  property: string;
  from?: string;
  to?: string;
  values?: string[];
}

export interface TransitionInfo {
  property: string;
  duration: string;
  timingFunction: string;
  delay?: string;
  trigger: 'hover' | 'focus' | 'active' | 'click' | 'scroll' | 'other';
}

export interface GSAPAnimation {
  type: 'to' | 'from' | 'fromTo' | 'set' | 'timeline';
  target: string;
  properties: Record<string, any>;
  duration?: number;
  ease?: string;
  scrollTrigger?: ScrollTriggerConfig;
}

export interface ScrollTriggerConfig {
  trigger: string;
  start?: string;
  end?: string;
  scrub?: boolean | number;
  pin?: boolean | string;
  markers?: boolean;
}

export interface LottieAnimation {
  path: string;
  name: string;
  autoplay?: boolean;
  loop?: boolean;
  renderer?: 'svg' | 'canvas' | 'html';
}

// Layout extraction specific types
export interface LayoutPattern {
  type: LayoutType;
  selector: string;
  css: string;
  properties: LayoutProperties;
  children?: LayoutPattern[];
}

export type LayoutType =
  | 'flex-row'
  | 'flex-column'
  | 'flex-wrap'
  | 'grid-fixed'
  | 'grid-auto'
  | 'grid-template'
  | 'container'
  | 'section'
  | 'stack'
  | 'cluster'
  | 'sidebar'
  | 'holy-grail';

export interface LayoutProperties {
  // Display
  display?: string;
  position?: string;

  // Flexbox container properties (complete)
  flexDirection?: string;
  flexWrap?: string;
  flexFlow?: string;
  justifyContent?: string;
  alignItems?: string;
  alignContent?: string;

  // Flex item properties
  flexGrow?: string;
  flexShrink?: string;
  flexBasis?: string;
  flex?: string;
  alignSelf?: string;
  order?: string;

  // Gap properties
  gap?: string;
  rowGap?: string;
  columnGap?: string;

  // Grid container properties (complete)
  gridTemplateColumns?: string;
  gridTemplateRows?: string;
  gridTemplateAreas?: string;
  gridTemplate?: string;
  gridAutoColumns?: string;
  gridAutoRows?: string;
  gridAutoFlow?: string;
  grid?: string;
  justifyItems?: string;
  placeContent?: string;
  placeItems?: string;

  // Grid item properties
  gridColumn?: string;
  gridColumnStart?: string;
  gridColumnEnd?: string;
  gridRow?: string;
  gridRowStart?: string;
  gridRowEnd?: string;
  gridArea?: string;
  placeSelf?: string;
  justifySelf?: string;

  // Container properties
  maxWidth?: string;
  minWidth?: string;
  width?: string;
  maxHeight?: string;
  minHeight?: string;
  height?: string;
  padding?: string;
  margin?: string;

  // Nested layout context
  parentLayout?: NestedLayoutInfo;
  childLayouts?: NestedLayoutInfo[];
}

/**
 * Information about nested layout relationships
 */
export interface NestedLayoutInfo {
  /** CSS selector of the layout element */
  selector: string;
  /** Layout type (flex, grid, etc.) */
  layoutType: LayoutType;
  /** Relevant CSS properties */
  properties: Partial<LayoutProperties>;
  /** Depth level in the hierarchy */
  depth: number;
}

export interface ResponsivePattern {
  breakpoint: string;
  minWidth: number;
  css: string;
  layoutChanges: LayoutChange[];
}

export interface LayoutChange {
  property: string;
  fromValue?: string;
  toValue: string;
}

// UI Pattern extraction specific types
export interface UIPattern {
  type: UIPatternType;
  selector: string;
  html: string;
  css: string;
  variants: UIPatternVariant[];
  states: UIState[];
  props?: PropDefinition[];
}

export type UIPatternType = SkillCategory;

export interface UIPatternVariant {
  name: string;
  modifier: string;
  css: string;
  description?: string;
}

export interface UIState {
  state: 'default' | 'hover' | 'focus' | 'active' | 'disabled' | 'error' | 'success' | 'loading';
  css: string;
}

export interface PropDefinition {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'image' | 'link' | 'color' | 'children';
  selector: string;
  attribute?: string;
  defaultValue?: any;
  required?: boolean;
}

// Extraction options
export interface ExtractionOptions {
  extractStyles?: boolean;
  extractAnimations?: boolean;
  extractLayouts?: boolean;
  extractUIPatterns?: boolean;
  includeCategories?: SkillCategory[];
  excludeCategories?: SkillCategory[];
  minComplexity?: number;
  maxComplexity?: number;
  detectVariants?: boolean;
  detectResponsive?: boolean;
  limit?: number;
}

// Extraction result
export interface ExtractionResult {
  skills: ExtractedSkill[];
  styles?: {
    colors: ColorPalette;
    typography: TypographySystem;
    spacing: SpacingSystem;
    shadows: ShadowSystem;
    borders: BorderSystem;
  };
  animations?: AnimationInfo[];
  layouts?: LayoutPattern[];
  uiPatterns?: UIPattern[];
  statistics: ExtractionStatistics;
}

export interface ExtractionStatistics {
  totalSkills: number;
  byType: Partial<Record<SkillType, number>>;
  byCategory: Partial<Record<SkillCategory, number>>;
  extractionTime?: number;
  errors?: string[];
}

// Utility types
export interface CSSRuleInfo {
  selector: string;
  properties: Record<string, string>;
  mediaQuery?: string;
  specificity?: number;
}

export interface ParsedStylesheet {
  rules: CSSRuleInfo[];
  keyframes: Record<string, KeyframeInfo[]>;
  mediaQueries: MediaQueryInfo[];
  fontFaces: FontFaceInfo[];
  imports: string[];
}

export interface MediaQueryInfo {
  query: string;
  minWidth?: number;
  maxWidth?: number;
  rules: CSSRuleInfo[];
}

export interface FontFaceInfo {
  family: string;
  src: string[];
  weight?: string;
  style?: string;
}

// P0-6: Parent Layout Context
export interface LayoutContext {
  /** Parent element's display property */
  parentDisplay: string;
  /** Flex direction if parent is flex */
  parentFlexDirection?: string;
  /** Grid template if parent is grid */
  parentGridTemplate?: string;
  /** Gap value from parent */
  parentGap?: string;
  /** Justify content from parent */
  parentJustifyContent?: string;
  /** Align items from parent */
  parentAlignItems?: string;
  /** Parent's position property */
  parentPosition?: string;
  /** Depth level (1 = immediate parent, 2 = grandparent) */
  depth: number;
}

// P0-7: Parent CSS styles for context preservation
export interface ParentStyleContext {
  /** CSS properties from parent elements */
  styles: Record<string, string>;
  /** Selector of the parent */
  selector: string;
  /** Depth from target element */
  depth: number;
}

// P0-4: Selector to HTML mapping
export interface SelectorMapping {
  /** CSS selector */
  selector: string;
  /** Generated HTML for preview */
  generatedHtml: string;
  /** Context type for HTML generation */
  context: 'button' | 'card' | 'input' | 'layout' | 'navigation' | 'generic';
  /** Parent layout context */
  layoutContext?: LayoutContext;
  /** Parent style context */
  parentStyles?: ParentStyleContext[];
}

// ============================================
// P2-1: Fidelity Verification System
// ============================================

/**
 * Detailed comparison of a single property
 */
export interface FidelityDetail {
  /** CSS property name or structural element */
  property: string;
  /** Expected value from original extraction */
  expected: string;
  /** Actual value from rendered output */
  actual: string;
  /** Whether values match within tolerance */
  match: boolean;
  /** Optional tolerance percentage used for comparison */
  tolerance?: number;
  /** Category of the property (style, layout, animation) */
  category?: 'style' | 'layout' | 'animation';
}

/**
 * Overall fidelity score for comparing original vs rendered
 */
export interface FidelityScore {
  /** Layout structure match score (0-100) */
  layoutMatch: number;
  /** CSS style properties match score (0-100) */
  styleMatch: number;
  /** Animation timing and behavior match score (0-100) */
  animationMatch: number;
  /** Weighted overall score (0-100) */
  overall: number;
  /** Detailed comparison results for each property */
  details: FidelityDetail[];
  /** Timestamp of verification */
  verifiedAt: number;
  /** Summary of mismatches */
  mismatchSummary?: FidelityMismatchSummary;
}

/**
 * Summary of mismatches for quick diagnosis
 */
export interface FidelityMismatchSummary {
  /** Total number of properties compared */
  totalProperties: number;
  /** Number of matching properties */
  matchedProperties: number;
  /** Number of mismatched properties */
  mismatchedProperties: number;
  /** Critical mismatches that significantly affect appearance */
  criticalMismatches: string[];
  /** Minor mismatches that may be acceptable */
  minorMismatches: string[];
}

/**
 * Rendered skill representation for comparison
 * Used as input to fidelity checker
 */
export interface RenderedSkill {
  /** Unique identifier matching the original ExtractedSkill */
  id: string;
  /** Computed CSS properties from rendered element */
  computedStyles: Record<string, string>;
  /** Rendered HTML structure */
  renderedHtml: string;
  /** Bounding box dimensions */
  boundingBox?: BoundingBox;
  /** Animation state information */
  animationState?: RenderedAnimationState;
  /** Child element information for layout comparison */
  children?: RenderedChildInfo[];
}

/**
 * Bounding box for layout comparison
 */
export interface BoundingBox {
  width: number;
  height: number;
  x: number;
  y: number;
}

/**
 * Animation state from rendered element
 */
export interface RenderedAnimationState {
  /** Current animation name */
  animationName: string;
  /** Animation duration in ms */
  duration: number;
  /** Timing function */
  timingFunction: string;
  /** Animation delay in ms */
  delay: number;
  /** Current iteration count */
  iterationCount: string;
  /** Animation direction */
  direction: string;
  /** Fill mode */
  fillMode: string;
  /** Whether animation is currently running */
  isRunning: boolean;
}

/**
 * Child element info for layout structure comparison
 */
export interface RenderedChildInfo {
  /** Tag name of child element */
  tagName: string;
  /** CSS class names */
  classNames: string[];
  /** Computed display property */
  display: string;
  /** Position within parent */
  position: BoundingBox;
}

/**
 * Configuration for fidelity checking
 */
export interface FidelityCheckConfig {
  /** Weight for layout match in overall score (default: 0.35) */
  layoutWeight: number;
  /** Weight for style match in overall score (default: 0.40) */
  styleWeight: number;
  /** Weight for animation match in overall score (default: 0.25) */
  animationWeight: number;
  /** Default tolerance for numeric comparisons (default: 5%) */
  defaultTolerance: number;
  /** Properties to ignore in comparison */
  ignoreProperties?: string[];
  /** Properties considered critical for matching */
  criticalProperties?: string[];
  /** Whether to use strict string comparison for colors */
  strictColorMatch?: boolean;
}

/**
 * Default fidelity check configuration
 */
export const DEFAULT_FIDELITY_CONFIG: FidelityCheckConfig = {
  layoutWeight: 0.35,
  styleWeight: 0.4,
  animationWeight: 0.25,
  defaultTolerance: 5,
  ignoreProperties: [
    'pointer-events',
    'cursor',
    'user-select',
    '-webkit-user-select',
    '-moz-user-select',
  ],
  criticalProperties: [
    'display',
    'position',
    'width',
    'height',
    'background-color',
    'color',
    'font-size',
    'font-family',
    'border-radius',
    'box-shadow',
    'transform',
    'opacity',
  ],
  strictColorMatch: false,
};
