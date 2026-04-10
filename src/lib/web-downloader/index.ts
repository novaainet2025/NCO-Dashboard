/**
import { Code, Component, Download, Framer, Link } from 'lucide-react';

 * Web Downloader Module
 * NCO 통합 웹사이트 다운로더
 *
 * 기능:
 * - Playwright 기반 동적 웹사이트 다운로드
 * - 모든 리소스 수집 (HTML, CSS, JS, 이미지, 폰트, 비디오)
 * - 시각적 비교 (0.5% 허용오차 - Python 다운로더 기준)
 * - Python → TypeScript 코드 자동 변환
 * - 3단계 파이프라인: Analyze → Download → Convert
 * - 서버사이드 URL (PHP/ASP/JSP) → HTML 자동 변환
 * - 사이트 타입 감지 (Framer, Webflow, WordPress 등)
 */

// Types
export * from './types';

// Core Downloader
export { WebsiteDownloader, createDownloadTask } from './downloader';

// Visual Comparator (0.5% threshold)
export {
  VisualComparator,
  createComparator,
  createComparatorWithMode,
  COMPARISON_THRESHOLDS,
} from './visual-comparator';
export type { ComparisonMode } from './visual-comparator';

// ===== Python 다운로더 이식 모듈 =====

// Retry Manager - 지수 백오프 재시도
export { RetryManager, HttpError, Semaphore, createRetryManager, withRetry } from './retry-manager';
export type { RetryConfig, RetryAttempt, RetryResult } from './retry-manager';

// Server-Side Converter - PHP/ASP URL → HTML 변환
export {
  ServerSideConverter,
  createServerSideConverter,
  convertServerSideUrl,
  isServerSideUrl,
  SERVER_SIDE_EXTENSIONS,
  SERVER_SIDE_EXT_LIST,
} from './server-side-converter';
export type { ServerSideConversion, ConversionConfig } from './server-side-converter';

// Link Converter - 절대 URL → 상대 경로 변환
export {
  LinkConverter,
  createLinkConverter,
  convertToRelativePath,
  convertHtmlLinks,
  convertCssLinks,
  URL_ATTRIBUTES,
  CSS_URL_PATTERN,
  CSS_IMPORT_PATTERN,
  SRCSET_PATTERN,
} from './link-converter';
export type { ConversionEntry, LinkConversionResult, LinkConverterConfig } from './link-converter';

// Site Analyzer - 사이트 타입 감지
export {
  SiteAnalyzer,
  createSiteAnalyzer,
  detectSiteType,
  getRecommendedSettings,
  DETECTION_PATTERNS,
  DEFAULT_SETTINGS,
  SITE_SETTINGS,
} from './site-analyzer';
export type {
  SiteType,
  SiteFeatures,
  RecommendedSettings,
  ResourceUrls,
  SiteAnalysis,
} from './site-analyzer';

// Download Orchestrator - 3단계 파이프라인
export {
  DownloadOrchestrator,
  createOrchestrator,
  downloadWebsite,
  triggerAICollaboration,
} from './download-orchestrator';
export type {
  PipelinePhase,
  DownloadItem,
  AnalysisResult,
  DownloadResult as OrchestratorDownloadResult,
  ConversionResult,
  ValidationResult,
  OrchestratorResult,
  OrchestratorConfig,
} from './download-orchestrator';

// Code Converter
export {
  PythonToTypeScriptConverter,
  createCodeConverter,
  convertPythonFile,
} from './code-converter';

// Srcset Fixer
export {
  fixSrcsetUrls,
  parseSrcset,
  buildSrcset,
  extractSrcsetUrls,
  validateSrcset,
  resolveSrcsetUrls,
  filterSrcset,
} from './srcset-fixer';

// Font Processor - Extract and Download @font-face Fonts
export { FontProcessor, processFonts, extractFontFaces, validateFontFile } from './font-processor';

// CSS Asset Processor - Handle all CSS-embedded assets
export { CssAssetProcessor, processCssAssets, extractCssAssets } from './css-asset-processor';

// Re-export commonly used types for convenience
export type {
  DownloadOptions,
  DownloadProgress,
  DownloadResult,
  DownloadedResource,
  CrawledPage,
  ComparisonResult,
  DomDifference,
  DownloadTask,
  CodeConversionResult,
  LibraryMapping,
  ResourceType,
  DownloaderWebSocketEvent,
} from './types';

// Font Processor Types
export type { FontFormat, FontProcessorResult, ProcessedFont } from './font-processor';

// URL Mapper - CDN URL to Local Path Mapping
export { UrlMapper, createUrlMapper, createUrlMapperFromResources } from './url-mapper';

// URL Mapper Types
export type {
  URLMapping,
  MapperStats,
  ReplacementResult,
  BatchProcessingResult,
} from './url-mapper';

// ===== Next.js 99% 마이그레이션 모듈 =====

// Animation Runtime - Framer/GSAP/Lenis 애니메이션 추출 및 런타임 생성
export {
  extractAnimationData,
  generateAnimationRuntime,
  prepareAnimationInjection,
} from './animation-runtime';
export type {
  AnimationData,
  AnimationVariant,
  Breakpoint,
  AnimationInjectionResult,
} from './animation-runtime';

// JSX Converter - HTML → JSX 변환
export {
  convertHTMLToJSX,
  parseStyleString,
  convertAttributes,
  convertComments,
  ATTRIBUTE_MAP,
  SVG_ATTRIBUTE_MAP,
  EVENT_HANDLER_MAP,
  BOOLEAN_ATTRIBUTES,
} from './jsx-converter';
export type { ConversionResult as JSXConversionResult, JSXConvertOptions } from './jsx-converter';

// CSS Brace Balancer - CSS 중괄호 균형 및 Framer CSS 정리
export {
  checkBraceBalance,
  balanceBraces,
  cleanupFramerCSS,
  validateCSS,
  processCSS,
  FRAMER_EDITOR_PATTERNS,
  FRAMER_TRACKING_PATTERNS,
} from './css-brace-balancer';
export type {
  BraceBalanceResult,
  CSSCleanupResult,
  CSSValidationResult,
  CSSError,
  CSSProcessResult,
} from './css-brace-balancer';

// Migration Pipeline - 99% 커버리지 마이그레이션 파이프라인
export { MigrationPipeline } from './migration-pipeline';
export type {
  MigrationStage,
  MigrationOptions,
  MigrationResult,
  MigrationProgress,
  MigrationStats,
} from './migration-pipeline';

// ===== 강화된 리소스 추출 및 링크 재작성 모듈 =====

// Enhanced Resource Extractor - 모든 리소스 100% 추출
export {
  EnhancedResourceExtractor,
  extractCssUrls,
  parseGoogleFontsUrl,
} from './enhanced-resource-extractor';
export type { ExtractedResource as EnhancedExtractedResource } from './enhanced-resource-extractor';

// Enhanced CSS Processor - @import, Google Fonts 로컬화
export {
  EnhancedCSSProcessor,
  processCSSFiles,
  localizeGoogleFonts,
} from './enhanced-css-processor';

// Comprehensive Link Rewriter - 모든 URL 로컬화
export {
  ComprehensiveLinkRewriter,
  rewriteAllHtmlFiles,
} from './comprehensive-link-rewriter';

// ===== NCO AI 합의 기반 신규 모듈 =====

// Skill/Component Extractor - 재사용 가능한 컴포넌트 추출
export {
  SkillExtractor,
  extractSkills,
  skillToJSON,
} from './skill-extractor';
export type {
  ExtractedSkill,
  SkillProp,
  SkillMetadata,
} from './skill-extractor';

// Next.js Migrator - 정적 HTML → Next.js 변환
export {
  NextJsMigrator,
  migrateToNextJs,
  generateNextJsProjectFiles,
} from './nextjs-migrator';
export type {
  MigrationResult as NextJsMigrationResult,
  PageFile,
  ComponentFile,
  AssetFile,
  RouteInfo,
  MigrationStats as NextJsMigrationStats,
} from './nextjs-migrator';

// ===== 코드 포맷팅 및 정리 모듈 =====

// Code Formatter - HTML/CSS/JS 포맷팅 및 정리
export {
  formatHTML,
  formatCSS,
  formatJS,
  formatFile,
  formatDownloadedProject,
  validatePaths,
} from './code-formatter';
export type {
  FormatOptions,
  FormatResult,
  PathValidationResult,
} from './code-formatter';

// ===== NCO AI 합의 기반 성능 최적화 모듈 (2026-01-04) =====

// Turbo Downloader - 고속 병렬 다운로드 (maxConcurrency 25)
export {
  TurboDownloader,
  createTurboDownloader,
  turboDownload,
  TURBO_CONFIG,
} from './turbo-downloader';
export type {
  TurboDownloadOptions,
  TurboStats,
  DownloadTask as TurboDownloadTask,
} from './turbo-downloader';

// Auto Registrar - 스킬/컴포넌트 자동 등록
export {
  AutoRegistrar,
  createAutoRegistrar,
  autoRegister,
  REGISTRAR_CONFIG,
} from './auto-registrar';
export type {
  RegisteredSkill,
  ComponentRegistryEntry,
  ComponentRegistry,
  RegistrationResult,
} from './auto-registrar';

// Event-Based Auto Registrar - 이벤트 기반 자동 등록 (SSE 스트리밍)
export {
  EventBasedAutoRegistrar,
  FingerprintGenerator,
  getEventBasedRegistrar,
  autoRegisterFromDownload,
} from './event-based-registrar';
export type {
  RegistrationStage,
  RegistrationProgress,
  ComponentFingerprint,
  EnhancedSkill,
  AIGeneratedMetadata,
  RegistrationResult as EventBasedRegistrationResult,
  RegistrationEvent,
} from './event-based-registrar';

// AI Metadata Generator - NCO AI 기반 메타데이터 자동 생성
export {
  AIMetadataGenerator,
  createMetadataGenerator,
  generateSkillMetadata,
  generateBatchMetadata,
} from './ai-metadata-generator';
export type {
  AIGeneratedMetadata as AIMetadata,
  MetadataGenerationOptions,
} from './ai-metadata-generator';

// Thumbnail Generator - Playwright 기반 썸네일 자동 생성
export {
  ThumbnailGenerator,
  getThumbnailGenerator,
  generateComponentThumbnail,
  generateThumbnailFromFile,
  generateProjectThumbnail,
} from './thumbnail-generator';
export type {
  ThumbnailOptions,
  ThumbnailResult,
  ComponentThumbnailInput,
} from './thumbnail-generator';

// Visual Diff - 원본 vs 다운로드 비교
export {
  VisualDiff,
  createVisualDiff,
  quickCompare,
  fullResponsiveCompare,
  VISUAL_DIFF_CONFIG,
} from './visual-diff';
export type {
  PixelDiffResult,
  DOMDiffResult,
  StyleDiffResult,
  ResponsiveDiffResult,
  ComprehensiveComparisonResult,
  ComparisonOptions as VisualDiffOptions,
} from './visual-diff';

// Next.js App Router - App Router 마이그레이션 (Next.js 13+)
export {
  NextJsAppRouter,
  createAppRouterMigrator,
  migrateToAppRouter,
  APP_ROUTER_CONFIG,
} from './nextjs-app-router';
export type {
  AppRouterFile,
  RouteSegment,
  AppRouterMigrationResult,
  MigrationOptions as AppRouterMigrationOptions,
} from './nextjs-app-router';

// [P14-A] Parallel Extraction Orchestrator - 스킬/컴포넌트 병렬 추출 및 AI 분석
export {
  ParallelExtractionOrchestrator,
  getParallelExtractionOrchestrator,
  extractParallelFromDownload,
} from './parallel-extraction-orchestrator';
export type {
  ParallelExtractionStage,
  ParallelExtractionProgress,
  AIAnalysisResult,
  UnifiedExtractedItem,
  ParallelExtractionResult,
} from './parallel-extraction-orchestrator';

// Component Extractor - 컴포넌트 추출 (컴포넌트 추출기)
export {
  ComponentExtractor,
  extractComponents,
} from './component-extractor';
export type {
  ExtractedComponent,
  ComponentCategory,
  ComponentProps,
  PropVariable,
  PropStructure,
  ComponentMetadata,
  ExtractionOptions,
  ExtractionResult,
  DetectedPattern,
} from './component-extractor';
