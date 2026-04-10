/**
import { Component, Layout } from 'lucide-react';

 * 통합 자산 타입 시스템
 *
 * ComponentExtractor + SkillExtractor를 통합하는 새로운 타입 시스템
 * NCO AI 토론 결과를 바탕으로 설계됨
 */

// ============================================================================
// Asset Types
// ============================================================================

export type AssetType =
  | 'component'    // 재사용 가능한 UI 컴포넌트
  | 'skill'        // 디자인 시스템 요소 (색상, 타이포그래피 등)
  | 'pattern'      // 레이아웃 패턴
  | 'animation';   // 애니메이션

export type AssetCategory =
  // Component 카테고리 (ComponentExtractor)
  | 'hero' | 'navigation' | 'footer' | 'features'
  | 'testimonials' | 'pricing' | 'cta' | 'card'
  | 'list' | 'form' | 'gallery' | 'layout' | 'utility'
  // Style 카테고리 (SkillExtractor)
  | 'color-palette' | 'typography' | 'spacing' | 'shadow' | 'border' | 'gradient'
  // Animation 카테고리
  | 'transition' | 'keyframes' | 'hover-effect' | 'scroll-animation'
  | 'entrance' | 'exit' | 'attention'
  // Layout 카테고리
  | 'flexbox' | 'grid' | 'container' | 'responsive' | 'section'
  // UI Pattern 카테고리
  | 'button' | 'input' | 'modal' | 'dropdown' | 'tooltip'
  | 'badge' | 'alert' | 'avatar' | 'progress' | 'skeleton'
  | 'accordion' | 'tabs'
  // 기타
  | 'unknown' | 'other';

// ============================================================================
// Core Interfaces
// ============================================================================

/**
 * 통합된 ExtractedAsset 인터페이스
 */
export interface ExtractedAsset {
  // === 기본 식별 정보 ===
  id: string;
  name: string;
  type: AssetType;
  category: AssetCategory;
  description: string;

  // === 소스 코드 ===
  source: AssetSource;

  // === 메타데이터 ===
  metadata: AssetMetadata;

  // === AI 학습용 정보 ===
  learning: LearningMetadata;

  // === 추출 정보 ===
  extraction: ExtractionInfo;

  // === 원본 URL (Preview용) ===
  sourceUrl?: string;

  // === 품질 정보 (Optional) ===
  quality?: number;  // Quality score 0-100
}

/**
 * 소스 코드 정보
 */
export interface AssetSource {
  html?: string;
  css?: string;
  js?: string;
  reactCode?: string;
  selector?: string;
  structureHash?: string;
  xpath?: string;
}

/**
 * 메타데이터
 */
export interface AssetMetadata {
  complexity: number;            // 1-10 복잡도
  dependencies: string[];
  tags: string[];
  variants?: AssetVariant[];
  breakpoints?: ResponsiveBreakpoint[];
  accessibility: AccessibilityInfo;
  performance: PerformanceInfo;
  props?: PropVariable[];
}

/**
 * Props 변수 (컴포넌트 자동 추출용)
 */
export interface PropVariable {
  name: string;
  type: 'text' | 'image' | 'link' | 'color' | 'number' | 'boolean' | 'array';
  defaultValue?: string;
  required: boolean;
  description?: string;
}

// ============================================================================
// Learning Metadata
// ============================================================================

/**
 * AI 학습용 메타데이터
 */
export interface LearningMetadata {
  // === 추출 신뢰도 ===
  confidence: number;            // 0.0 ~ 1.0
  extractionMethod: ExtractionMethod;

  // === 패턴 정보 ===
  patternSignature: string;
  isRepeating: boolean;
  repeatCount?: number;

  // === 사용 정보 ===
  usageContext: UsageContext;

  // === 사이트 정보 ===
  sourceInfo: SourceSiteInfo;

  // === 품질 점수 ===
  qualityScore: QualityScore;

  // === 학습 피드백 ===
  feedback?: LearningFeedback;
}

/**
 * 추출 방법
 */
export type ExtractionMethod =
  | 'semantic-detection'
  | 'class-pattern'
  | 'structure-analysis'
  | 'repetition-detection'
  | 'css-parsing'
  | 'js-analysis'
  | 'ai-assisted';

/**
 * 사용 맥락
 */
export interface UsageContext {
  position: 'header' | 'main' | 'sidebar' | 'footer' | 'modal' | 'unknown';
  parentCategory?: AssetCategory;
  siblingCategories?: AssetCategory[];
  depth: number;
}

/**
 * 원본 사이트 정보
 */
export interface SourceSiteInfo {
  url: string;
  domain: string;
  platform?: 'wordpress' | 'shopify' | 'webflow' | 'framer' | 'squarespace' | 'wix' | 'custom';
  extractedAt: number;
  pageTitle?: string;
  pageType?: 'landing' | 'product' | 'blog' | 'portfolio' | 'ecommerce' | 'saas' | 'other';
}

/**
 * 품질 점수
 */
export interface QualityScore {
  overall: number;               // 0-100
  accessibility: number;
  performance: number;
  maintainability: number;
  reusability: number;
  issues: QualityIssue[];
}

export interface QualityIssue {
  severity: 'critical' | 'warning' | 'info';
  category: 'accessibility' | 'performance' | 'maintainability' | 'reusability';
  message: string;
  suggestion?: string;
}

/**
 * 학습 피드백
 */
export interface LearningFeedback {
  userRating?: 1 | 2 | 3 | 4 | 5;
  usageCount: number;
  lastUsed?: number;
  corrections?: CategoryCorrection[];
  notes?: string[];
}

export interface CategoryCorrection {
  originalCategory: AssetCategory;
  correctedCategory: AssetCategory;
  reason?: string;
  timestamp: number;
}

// ============================================================================
// Extraction Info
// ============================================================================

/**
 * 추출 정보
 */
export interface ExtractionInfo {
  extractedAt: number;
  extractorVersion: string;
  extractionTime: number;        // ms
  sourceFile?: string;
  warnings?: string[];
  errors?: string[];
}

// ============================================================================
// Supporting Types
// ============================================================================

/**
 * 변형 버전
 */
export interface AssetVariant {
  id: string;
  name: string;
  description?: string;
  modifier?: string;
  css?: string;
  html?: string;
  trigger?: 'hover' | 'focus' | 'active' | 'disabled' | 'dark-mode' | 'responsive';
}

/**
 * 반응형 브레이크포인트
 */
export interface ResponsiveBreakpoint {
  name: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  minWidth?: number;
  maxWidth?: number;
  css: string;
}

/**
 * 접근성 정보
 */
export interface AccessibilityInfo {
  hasAltTexts: boolean;
  hasAriaLabels: boolean;
  hasSemanticHTML: boolean;
  colorContrast?: number;
  focusVisible?: boolean;
  keyboardNavigable?: boolean;
  wcagLevel?: 'A' | 'AA' | 'AAA' | 'none';
}

/**
 * 성능 정보
 */
export interface PerformanceInfo {
  estimatedRenderTime?: number;
  cssRulesCount?: number;
  domNodesCount?: number;
  hasHeavyAnimations?: boolean;
  usesGPUAcceleration?: boolean;
  lazyLoadable?: boolean;
}

// ============================================================================
// Extraction Options
// ============================================================================

/**
 * 통합 추출 옵션
 */
export interface UnifiedExtractionOptions {
  // 추출 대상
  extractComponents?: boolean;
  extractSkills?: boolean;
  extractAnimations?: boolean;
  extractPatterns?: boolean;

  // 필터링
  includeCategories?: AssetCategory[];
  excludeCategories?: AssetCategory[];
  minComplexity?: number;
  maxComplexity?: number;
  minConfidence?: number;

  // 처리 옵션
  generateVariants?: boolean;
  generateReactCode?: boolean;
  calculateQuality?: boolean;
  deduplicateByHash?: boolean;
  limit?: number;

  // AI 학습 옵션
  enrichLearningMetadata?: boolean;
  sourceUrl?: string;
  sourcePlatform?: SourceSiteInfo['platform'];
}

/**
 * 통합 추출 결과
 */
export interface UnifiedExtractionResult {
  assets: ExtractedAsset[];
  statistics: ExtractionStatistics;
  designSystem?: DesignSystemExtract;
  warnings: string[];
  errors: string[];
}

export interface ExtractionStatistics {
  totalAssets: number;
  byType: Record<AssetType, number>;
  byCategory: Partial<Record<AssetCategory, number>>;
  duplicatesRemoved: number;
  extractionTime: number;
  averageConfidence: number;
  averageQuality: number;
}

export interface DesignSystemExtract {
  colors: ColorPaletteExtract;
  typography: TypographyExtract;
  spacing: SpacingExtract;
  shadows: ShadowExtract;
  borders: BorderExtract;
}

export interface ColorPaletteExtract {
  primary: string[];
  secondary: string[];
  accent: string[];
  neutral: string[];
  semantic: { success: string; warning: string; error: string; info: string };
}

export interface TypographyExtract {
  fontFamilies: string[];
  fontSizes: string[];
  fontWeights: number[];
  lineHeights: string[];
  letterSpacings: string[];
}

export interface SpacingExtract {
  scale: number[];
  baseUnit: number;
}

export interface ShadowExtract {
  shadows: string[];
}

export interface BorderExtract {
  radii: string[];
  widths: string[];
  styles: string[];
}

// ============================================================================
// Registry Types
// ============================================================================

/**
 * 미리보기 데이터
 */
export interface AssetPreviewData {
  thumbnail: string;       // Base64 PNG (256x256)
  fullPreview: string;     // Base64 PNG (800x600)
  iframeHtml: string;      // Sandboxed HTML for live preview
  generatedAt: number;
  method: 'client' | 'server';
}

/**
 * 레지스트리 엔트리
 */
export interface UnifiedRegistryEntry {
  asset: ExtractedAsset;
  thumbnail?: string;
  preview?: AssetPreviewData;    // NEW: Full preview data
  ncoSkillId?: string;           // NEW: NCO skill registration ID
  versions: AssetVersion[];
  usage: UsageStats;
  createdAt: number;
  updatedAt: number;
  registeredAt?: number;         // Optional: When asset was registered
  usageCount?: number;           // Optional: How many times asset was used
}

/**
 * 카테고리 그룹 (UI 탭 분류용)
 */
export type CategoryGroup =
  | 'components'    // UI 컴포넌트 (hero, navigation, card, button 등)
  | 'styles'        // 디자인 시스템 (color-palette, typography, spacing 등)
  | 'animations'    // 애니메이션 (transition, keyframes, hover-effect 등)
  | 'layouts'       // 레이아웃 (flexbox, grid, container 등)
  | 'patterns'      // 패턴 (form, modal, dropdown 등)
  | 'utilities';    // 유틸리티 (utility, helper 등)

/**
 * 카테고리 그룹 매핑
 */
export const CATEGORY_GROUP_MAP: Record<AssetCategory, CategoryGroup> = {
  // Components
  hero: 'components',
  navigation: 'components',
  footer: 'components',
  features: 'components',
  testimonials: 'components',
  pricing: 'components',
  cta: 'components',
  card: 'components',
  list: 'components',
  gallery: 'components',
  // Styles
  'color-palette': 'styles',
  typography: 'styles',
  spacing: 'styles',
  shadow: 'styles',
  border: 'styles',
  gradient: 'styles',
  // Animations
  transition: 'animations',
  keyframes: 'animations',
  'hover-effect': 'animations',
  'scroll-animation': 'animations',
  entrance: 'animations',
  exit: 'animations',
  attention: 'animations',
  // Layouts
  flexbox: 'layouts',
  grid: 'layouts',
  container: 'layouts',
  responsive: 'layouts',
  section: 'layouts',
  layout: 'layouts',
  // Patterns
  form: 'patterns',
  button: 'patterns',
  input: 'patterns',
  modal: 'patterns',
  dropdown: 'patterns',
  tooltip: 'patterns',
  badge: 'patterns',
  alert: 'patterns',
  avatar: 'patterns',
  progress: 'patterns',
  skeleton: 'patterns',
  accordion: 'patterns',
  tabs: 'patterns',
  // Utilities
  utility: 'utilities',
  other: 'utilities',
  unknown: 'utilities',
};

export interface AssetVersion {
  version: number;
  timestamp: number;
  changes: string[];
  snapshot: ExtractedAsset;
}

export interface UsageStats {
  totalUsages: number;
  lastUsed?: number;
  usageByProject: Record<string, number>;
  averageRating?: number;
  ratingCount: number;
}

/**
 * 검색 필터
 */
export interface SearchFilter {
  query?: string;
  types?: AssetType[];
  categories?: AssetCategory[];
  tags?: string[];
  minQuality?: number;
  minConfidence?: number;
  platforms?: SourceSiteInfo['platform'][];
  domains?: string[];
  dateRange?: { from: number; to: number };
  hasVariants?: boolean;
  isRepeating?: boolean;
  sortBy?: 'quality' | 'confidence' | 'usage' | 'date' | 'name';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

// ============================================================================
// Learning Dataset Types
// ============================================================================

/**
 * 학습 데이터셋
 */
export interface LearningDataset {
  version: string;
  generatedAt: number;
  assets: ExtractedAsset[];
  patterns: PatternStatistics;
  siteAnalysis: SiteAnalysisData[];
  qualityBenchmarks: QualityBenchmark[];
  aggregatedFeedback: FeedbackAggregate;
}

export interface PatternStatistics {
  categoryFrequency: Partial<Record<AssetCategory, number>>;
  commonPatterns: CommonPattern[];
  cooccurrence: CooccurrenceData[];
  platformCharacteristics: Record<string, PlatformCharacteristic>;
}

export interface CommonPattern {
  signature: string;
  count: number;
  categories: AssetCategory[];
  exampleAssetIds: string[];
}

export interface CooccurrenceData {
  pair: [AssetCategory, AssetCategory];
  frequency: number;
  correlation: number;
}

export interface PlatformCharacteristic {
  dominantCategories: AssetCategory[];
  averageComplexity: number;
  commonTags: string[];
}

export interface SiteAnalysisData {
  domain: string;
  platform?: SourceSiteInfo['platform'];
  assetCount: number;
  extractionSuccessRate: number;
  averageAssetQuality: number;
  dominantCategories: AssetCategory[];
  uniquePatterns: string[];
  lastAnalyzed: number;
}

export interface QualityBenchmark {
  category: AssetCategory;
  percentiles: {
    p25: number;
    p50: number;
    p75: number;
    p90: number;
    p99: number;
  };
  averageScore: number;
  topPerformers: string[];
}

export interface FeedbackAggregate {
  totalFeedbacks: number;
  averageRating: number;
  categoryCorrections: CategoryCorrectionStat[];
  commonIssues: CommonIssue[];
  improvementSuggestions: ImprovementSuggestion[];
}

export interface CategoryCorrectionStat {
  from: AssetCategory;
  to: AssetCategory;
  count: number;
}

export interface CommonIssue {
  issue: string;
  count: number;
  affectedCategories: AssetCategory[];
}

export interface ImprovementSuggestion {
  suggestion: string;
  count: number;
}
