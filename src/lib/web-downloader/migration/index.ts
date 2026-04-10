/**
import { Import, Router } from 'lucide-react';

 * Next.js Migration - Hybrid System
 *
 * NCO AI 토론 합의 결과에 따른 하이브리드 마이그레이션 시스템
 * - 스크립트: 70-80% (반복적/정형 변환)
 * - AI: 20-30% (복잡한 문제 해결)
 */

// Phase 1: 분석
export {
  FileClassifier,
  classifyProject,
  classifyFile,
  groupByCategory,
  getAIRequiredFiles as getAIRequiredFilesFromClassification,
  getScriptConvertibleFiles,
  type FileCategory,
  type ClassifiedFile,
  type ClassificationResult,
  type ClassifierOptions,
} from './file-classifier';

export {
  DependencyGraphBuilder,
  buildDependencyGraph,
  serializeGraph,
  deserializeGraph,
  getConversionOrder,
  getAffectedFiles,
  type DependencyNode,
  type ImportInfo,
  type ExportInfo,
  type DependencyGraph,
  type GraphOptions,
} from './dependency-graph';

export {
  FeasibilityEvaluator,
  evaluateProject,
  getAutoConvertibleFiles,
  getAIRequiredFiles,
  getManualRequiredFiles,
  generateEvaluationReport,
  type ConversionMethod,
  type FeasibilityScore,
  type EvaluatedFile,
  type TransformationPlan,
  type EvaluationResult,
  type ExecutionPhase,
  type EvaluatorOptions,
} from './feasibility-evaluator';

// Phase 2: 스크립트 변환
export {
  ImportTransformer,
  transformImports,
  transformProjectImports,
  generateImportReport,
  type ImportTransformResult,
  type ImportChange,
  type TransformerOptions as ImportTransformerOptions,
} from './import-transformer';

export {
  AppRouterConverter,
  convertToAppRouter,
  generateAppRouterReport,
  type ConversionResult as AppRouterConvertResult,
  type AppRouterStructure,
  type PageInfo as RouteConfig,
  type ConverterOptions,
} from './app-router-converter';

export {
  JSXPatternTransformer,
  transformJSX,
  transformJSXContent,
  transformProjectJSX,
  generateJSXReport,
  generatePatternDocs,
  cssPropertyToCamelCase,
  JSX_PATTERNS,
  type JSXTransformResult,
  type JSXChange,
  type JSXPattern,
  type JSXPatternCategory,
  type TransformerOptions as JSXTransformerOptions,
} from './jsx-pattern-transformer';

// Phase 3: AI 정밀 변환
export {
  GSAPConverter,
  convertGSAP,
  convertProjectGSAP,
  generateGSAPConversionPrompt,
  generateGSAPReport,
  generateUseGSAPHook,
  type GSAPConvertResult,
  type GSAPChange,
  type GSAPChangeType,
  type GSAPConverterOptions,
} from './gsap-converter';

export {
  DynamicImportHandler,
  convertDynamicImports,
  convertProjectDynamicImports,
  generateDynamicLoading,
  generateDynamicWithErrorBoundary,
  generateDynamicImportReport,
  type DynamicImportResult,
  type DynamicImportChange,
  type DynamicImportChangeType,
  type DynamicImportOptions,
} from './dynamic-import-handler';

export {
  CSSInJSMigrator,
  migrateCSSInJS,
  migrateProjectCSSInJS,
  generateCSSModuleConversionPrompt,
  generateTailwindConversionPrompt,
  generateCSSInJSReport,
  STYLED_COMPONENTS_REGISTRY,
  EMOTION_REGISTRY,
  type CSSInJSResult,
  type CSSInJSChange,
  type CSSInJSChangeType,
  type CSSInJSLibrary,
  type CSSInJSMigratorOptions,
} from './css-in-js-migrator';

export {
  MinifiedRewriter,
  analyzeMinifiedFile,
  processMinifiedFile,
  analyzeProjectMinified,
  generateMinifiedReport,
  basicBeautify,
  type MinifiedAnalysis,
  type MinifiedFileType,
  type RewriteResult,
  type MinifiedRewriterOptions,
} from './minified-rewriter';

// Phase 4: 검증 & 최적화
export {
  BuildValidator,
  validateBuild,
  validateTypeScript,
  validateLint,
  runFullValidation,
  generateErrorReport,
  type BuildResult,
  type BuildError,
  type BuildWarning,
  type BuildStats,
  type BuildErrorType,
  type ValidatorOptions,
} from './build-validator';

export {
  ErrorAutoFixer,
  autoFixErrors,
  preemptiveAutoFix,
  generateFixReport,
  type FixResult,
  type FixerOptions,
  type FixPattern,
} from './error-auto-fixer';

export {
  PerformanceOptimizer,
  optimizeProject,
  generateOptimizedNextConfig,
  generateOptimizationReport,
  type OptimizationResult,
  type BundleAnalysis,
  type ChunkInfo,
  type Recommendation,
  type RecommendationType,
  type AppliedOptimization,
  type OptimizerOptions,
} from './performance-optimizer';

export {
  FullMigrationPipeline,
  runFullMigration,
  runQuickMigration,
  runAnalysisOnly,
  saveMigrationResult,
  checkMigrationStatus,
  type MigrationPipelineResult,
  type PipelineOptions,
  type MigrationStage as FullMigrationStage,
} from './full-migration-pipeline';

// 기존 마이그레이션 파이프라인
export {
  MigrationPipeline,
  migrate,
  migrateFromString,
  type MigrationOptions,
  type MigrationResult,
  type MigrationStats,
  type MigrationProgress,
  type MigrationStage,
} from '../migration-pipeline';

// ============================================
// Phase 1 통합 실행
// ============================================

import { FileClassifier, classifyProject, ClassificationResult } from './file-classifier';
import { DependencyGraphBuilder, buildDependencyGraph, DependencyGraph } from './dependency-graph';
import { FeasibilityEvaluator, evaluateProject, EvaluationResult, generateEvaluationReport } from './feasibility-evaluator';

export interface Phase1Result {
  classification: ClassificationResult;
  dependencyGraph: DependencyGraph;
  evaluation: EvaluationResult;
  report: string;
  duration: number;
}

export interface Phase1Options {
  onProgress?: (phase: string, current: number, total: number, message: string) => void;
}

/**
 * Phase 1 전체 실행: 분석
 */
export async function runPhase1(
  projectPath: string,
  options: Phase1Options = {}
): Promise<Phase1Result> {
  const startTime = Date.now();
  const onProgress = options.onProgress || (() => {});

  // 1-1. 파일 분류
  onProgress('classification', 0, 3, '파일 분류 시작...');
  const classification = await classifyProject(projectPath, {
    onProgress: (current, total, file) => {
      onProgress('classification', current, total, `분류 중: ${file}`);
    },
  });
  onProgress('classification', 1, 3, `파일 분류 완료: ${classification.totalFiles}개`);

  // 1-2. 의존성 그래프
  onProgress('dependency', 1, 3, '의존성 분석 시작...');
  const dependencyGraph = await buildDependencyGraph(projectPath, {
    onProgress: (current, total, file) => {
      onProgress('dependency', current, total, `분석 중: ${file}`);
    },
  });
  onProgress('dependency', 2, 3, `의존성 분석 완료: ${dependencyGraph.stats.totalNodes}개 노드`);

  // 1-3. 변환 가능성 평가
  onProgress('evaluation', 2, 3, '변환 가능성 평가 시작...');
  const evaluation = await evaluateProject(projectPath, classification, dependencyGraph, {
    onProgress: (current, total, file) => {
      onProgress('evaluation', current, total, `평가 중: ${file}`);
    },
  });
  onProgress('evaluation', 3, 3, '평가 완료');

  // 리포트 생성
  const report = generateEvaluationReport(evaluation);

  return {
    classification,
    dependencyGraph,
    evaluation,
    report,
    duration: Date.now() - startTime,
  };
}

/**
 * Phase 1 결과 요약
 */
export function summarizePhase1(result: Phase1Result): string {
  const { classification, dependencyGraph, evaluation } = result;

  return `
## Phase 1 분석 완료

### 파일 분류 결과
- 총 파일: ${classification.totalFiles}개
- Minified: ${classification.summary.minified}개
- GSAP: ${classification.summary.gsap}개
- CSS-in-JS: ${classification.summary.cssInJs}개
- 동적 Import: ${classification.summary.dynamicImport}개
- 브라우저 API: ${classification.summary.browserApi}개
- 일반: ${classification.summary.normal}개

### 의존성 분석 결과
- 노드: ${dependencyGraph.stats.totalNodes}개
- 엣지: ${dependencyGraph.stats.totalEdges}개
- 최대 깊이: ${dependencyGraph.stats.maxDepth}
- 순환 의존성: ${dependencyGraph.circularDependencies.length}개
- 외부 패키지: ${dependencyGraph.externalDependencies.size}개

### 변환 가능성 평가
- 자동 변환: ${evaluation.summary.auto}개 (${(evaluation.summary.auto / classification.totalFiles * 100).toFixed(1)}%)
- AI 변환: ${evaluation.summary.ai}개 (${(evaluation.summary.ai / classification.totalFiles * 100).toFixed(1)}%)
- 수동 작업: ${evaluation.summary.manual}개 (${(evaluation.summary.manual / classification.totalFiles * 100).toFixed(1)}%)
- 평균 복잡도: ${evaluation.summary.avgComplexity.toFixed(1)}/10

### 소요 시간
${result.duration}ms
`;
}

// ============================================
// Phase 2 통합 실행
// ============================================

import { ImportTransformer, ImportTransformResult, generateImportReport } from './import-transformer';
import { AppRouterConverter, type AppRouterStructure } from './app-router-converter';
import { JSXPatternTransformer, JSXTransformResult, JSXPatternCategory, generateJSXReport } from './jsx-pattern-transformer';

export interface Phase2Result {
  importTransform: {
    results: ImportTransformResult[];
    summary: { total: number; success: number; failed: number; totalChanges: number };
  };
  jsxTransform: {
    results: JSXTransformResult[];
    summary: {
      total: number;
      success: number;
      failed: number;
      totalChanges: number;
      byCategory: Record<JSXPatternCategory, number>;
    };
  };
  appRouter?: AppRouterStructure;
  report: string;
  duration: number;
}

export interface Phase2Options {
  outputPath?: string;
  dryRun?: boolean;
  skipImportTransform?: boolean;
  skipJSXTransform?: boolean;
  skipAppRouter?: boolean;
  onProgress?: (phase: string, current: number, total: number, message: string) => void;
}

/**
 * Phase 2 전체 실행: 스크립트 기반 변환
 */
export async function runPhase2(
  projectPath: string,
  options: Phase2Options = {}
): Promise<Phase2Result> {
  const startTime = Date.now();
  const onProgress = options.onProgress || (() => {});
  const outputPath = options.outputPath || projectPath.replace(/\/?$/, '-nextjs');

  let importResults: ImportTransformResult[] = [];
  let importSummary = { total: 0, success: 0, failed: 0, totalChanges: 0 };

  let jsxResults: JSXTransformResult[] = [];
  let jsxSummary: Phase2Result['jsxTransform']['summary'] = {
    total: 0,
    success: 0,
    failed: 0,
    totalChanges: 0,
    byCategory: {
      'html-attribute': 0,
      'event-handler': 0,
      style: 0,
      svg: 0,
      accessibility: 0,
      'react-specific': 0,
      deprecated: 0,
      'boolean-attribute': 0,
    },
  };

  let appRouterResult: AppRouterStructure | undefined;

  // 2-1. Import 변환
  if (!options.skipImportTransform) {
    onProgress('import', 0, 3, 'Import 경로 변환 시작...');
    const importTransformer = new ImportTransformer({
      onProgress: (file, changes) => {
        onProgress('import', 0, 3, `변환 중: ${file} (${changes}건)`);
      },
    });
    const importResult = await importTransformer.transformProject(projectPath, {
      dryRun: options.dryRun,
    });
    importResults = importResult.results;
    importSummary = importResult.summary;
    onProgress('import', 1, 3, `Import 변환 완료: ${importSummary.totalChanges}건`);
  }

  // 2-2. JSX 패턴 변환
  if (!options.skipJSXTransform) {
    onProgress('jsx', 1, 3, 'JSX 패턴 변환 시작...');
    const jsxTransformer = new JSXPatternTransformer({
      onProgress: (file, changes) => {
        onProgress('jsx', 1, 3, `변환 중: ${file} (${changes}건)`);
      },
    });
    const jsxResult = await jsxTransformer.transformProject(projectPath, {
      dryRun: options.dryRun,
    });
    jsxResults = jsxResult.results;
    jsxSummary = jsxResult.summary;
    onProgress('jsx', 2, 3, `JSX 변환 완료: ${jsxSummary.totalChanges}건`);
  }

  // 2-3. App Router 구조 변환
  if (!options.skipAppRouter) {
    onProgress('app-router', 2, 3, 'App Router 구조 변환 시작...');
    const appRouterConverter = new AppRouterConverter({
      onProgress: (file: string, status: string) => {
        onProgress('app-router', 2, 3, `${status}: ${file}`);
      },
    });
    appRouterResult = await appRouterConverter.convertProject(projectPath, outputPath);
    onProgress('app-router', 3, 3, `App Router 변환 완료: ${appRouterResult.pages.size}개 라우트`);
  }

  // 리포트 생성
  const report = generatePhase2Report({
    importTransform: { results: importResults, summary: importSummary },
    jsxTransform: { results: jsxResults, summary: jsxSummary },
    appRouter: appRouterResult,
    report: '',
    duration: Date.now() - startTime,
  });

  return {
    importTransform: { results: importResults, summary: importSummary },
    jsxTransform: { results: jsxResults, summary: jsxSummary },
    appRouter: appRouterResult,
    report,
    duration: Date.now() - startTime,
  };
}

/**
 * Phase 2 리포트 생성
 */
function generatePhase2Report(result: Phase2Result): string {
  let report = `# Phase 2 스크립트 변환 리포트\n\n`;

  report += `## 요약\n\n`;
  report += `- 소요 시간: ${result.duration}ms\n\n`;

  // Import 변환
  report += `### Import 변환\n\n`;
  report += `- 총 파일: ${result.importTransform.summary.total}개\n`;
  report += `- 성공: ${result.importTransform.summary.success}개\n`;
  report += `- 실패: ${result.importTransform.summary.failed}개\n`;
  report += `- 총 변경: ${result.importTransform.summary.totalChanges}건\n\n`;

  // JSX 변환
  report += `### JSX 패턴 변환\n\n`;
  report += `- 총 파일: ${result.jsxTransform.summary.total}개\n`;
  report += `- 성공: ${result.jsxTransform.summary.success}개\n`;
  report += `- 실패: ${result.jsxTransform.summary.failed}개\n`;
  report += `- 총 변경: ${result.jsxTransform.summary.totalChanges}건\n\n`;

  report += `#### 카테고리별\n\n`;
  for (const [category, count] of Object.entries(result.jsxTransform.summary.byCategory)) {
    if (count > 0) {
      report += `- ${category}: ${count}건\n`;
    }
  }
  report += '\n';

  // App Router
  if (result.appRouter) {
    report += `### App Router 변환\n\n`;
    report += `- 라우트: ${result.appRouter.pages.size}개\n`;
    report += `- 레이아웃: ${result.appRouter.layouts.size}개\n`;
    report += `- 로딩 상태: ${result.appRouter.loadings.size}개\n`;
    if (result.appRouter.errors.size > 0) {
      report += `- 에러 핸들러: ${result.appRouter.errors.size}건\n`;
    }
  }

  return report;
}

/**
 * Phase 2 결과 요약
 */
export function summarizePhase2(result: Phase2Result): string {
  const totalChanges =
    result.importTransform.summary.totalChanges +
    result.jsxTransform.summary.totalChanges;

  return `
## Phase 2 스크립트 변환 완료

### Import 변환
- ${result.importTransform.summary.totalChanges}건 변경

### JSX 패턴 변환
- ${result.jsxTransform.summary.totalChanges}건 변경
- 주요 카테고리: html-attribute(${result.jsxTransform.summary.byCategory['html-attribute']}), event-handler(${result.jsxTransform.summary.byCategory['event-handler']}), style(${result.jsxTransform.summary.byCategory.style})

${result.appRouter ? `### App Router 변환
- ${result.appRouter.pages.size}개 라우트 생성
- ${result.appRouter.layouts.size}개 레이아웃` : ''}

### 총 변경
- ${totalChanges}건 (${result.duration}ms)
`;
}

// ============================================
// Phase 3 통합 실행
// ============================================

import { GSAPConverter, GSAPConvertResult } from './gsap-converter';
import { DynamicImportHandler, DynamicImportResult } from './dynamic-import-handler';
import { CSSInJSMigrator, CSSInJSResult } from './css-in-js-migrator';
import { MinifiedRewriter, RewriteResult } from './minified-rewriter';

export interface Phase3Result {
  gsap: {
    results: GSAPConvertResult[];
    summary: { total: number; converted: number; requiresAI: number; failed: number };
  };
  dynamicImport: {
    results: DynamicImportResult[];
    summary: { total: number; converted: number; failed: number; totalChanges: number };
  };
  cssInJS: {
    results: CSSInJSResult[];
    summary: { total: number; converted: number; failed: number; byLibrary: Record<string, number> };
    registryFiles: string[];
  };
  minified: {
    results: RewriteResult[];
    summary: { total: number; minified: number; toRewrite: number; skipped: number };
    aiPrompts: { filePath: string; prompt: string; priority: number }[];
  };
  report: string;
  duration: number;
}

export interface Phase3Options {
  dryRun?: boolean;
  skipGSAP?: boolean;
  skipDynamicImport?: boolean;
  skipCSSInJS?: boolean;
  skipMinified?: boolean;
  onProgress?: (phase: string, current: number, total: number, message: string) => void;
}

/**
 * Phase 3 전체 실행: AI 기반 정밀 변환
 */
export async function runPhase3(
  projectPath: string,
  options: Phase3Options = {}
): Promise<Phase3Result> {
  const startTime = Date.now();
  const onProgress = options.onProgress || (() => {});

  // GSAP 변환
  let gsapResults: GSAPConvertResult[] = [];
  let gsapSummary = { total: 0, converted: 0, requiresAI: 0, failed: 0 };

  if (!options.skipGSAP) {
    onProgress('gsap', 0, 4, 'GSAP 변환 시작...');
    const gsapConverter = new GSAPConverter({
      onProgress: (file, status) => {
        onProgress('gsap', 0, 4, `GSAP 변환: ${file}`);
      },
    });
    const gsapResult = await gsapConverter.convertProject(projectPath, { dryRun: options.dryRun });
    gsapResults = gsapResult.results;
    gsapSummary = gsapResult.summary;
    onProgress('gsap', 1, 4, `GSAP 변환 완료: ${gsapSummary.converted}개`);
  }

  // 동적 Import 변환
  let dynamicResults: DynamicImportResult[] = [];
  let dynamicSummary = { total: 0, converted: 0, failed: 0, totalChanges: 0 };

  if (!options.skipDynamicImport) {
    onProgress('dynamic-import', 1, 4, '동적 Import 변환 시작...');
    const dynamicHandler = new DynamicImportHandler({
      onProgress: (file, status) => {
        onProgress('dynamic-import', 1, 4, `동적 Import: ${file}`);
      },
    });
    const dynamicResult = await dynamicHandler.convertProject(projectPath, { dryRun: options.dryRun });
    dynamicResults = dynamicResult.results;
    dynamicSummary = dynamicResult.summary;
    onProgress('dynamic-import', 2, 4, `동적 Import 완료: ${dynamicSummary.converted}개`);
  }

  // CSS-in-JS 변환
  let cssResults: CSSInJSResult[] = [];
  let cssSummary = { total: 0, converted: 0, failed: 0, byLibrary: {} as Record<string, number> };
  let registryFiles: string[] = [];

  if (!options.skipCSSInJS) {
    onProgress('css-in-js', 2, 4, 'CSS-in-JS 변환 시작...');
    const cssMigrator = new CSSInJSMigrator({
      onProgress: (file, status) => {
        onProgress('css-in-js', 2, 4, `CSS-in-JS: ${file}`);
      },
    });
    const cssResult = await cssMigrator.convertProject(projectPath, { dryRun: options.dryRun });
    cssResults = cssResult.results;
    cssSummary = cssResult.summary;
    registryFiles = cssResult.registryFiles;
    onProgress('css-in-js', 3, 4, `CSS-in-JS 완료: ${cssSummary.converted}개`);
  }

  // Minified 분석
  let minifiedResults: RewriteResult[] = [];
  let minifiedSummary = { total: 0, minified: 0, toRewrite: 0, skipped: 0, byType: {} as Record<string, number> };
  const aiPrompts: { filePath: string; prompt: string; priority: number }[] = [];

  if (!options.skipMinified) {
    onProgress('minified', 3, 4, 'Minified 파일 분석 시작...');
    const minifiedRewriter = new MinifiedRewriter({
      onProgress: (file, status) => {
        onProgress('minified', 3, 4, `Minified: ${file}`);
      },
    });
    const minifiedResult = await minifiedRewriter.analyzeProject(projectPath);
    minifiedResults = minifiedResult.results;
    minifiedSummary = minifiedResult.summary;

    // AI 프롬프트 수집
    for (const result of minifiedResults) {
      if (result.aiPrompt) {
        aiPrompts.push({
          filePath: result.filePath,
          prompt: result.aiPrompt,
          priority: result.analysis.rewritePriority,
        });
      }
    }
    aiPrompts.sort((a, b) => b.priority - a.priority);

    onProgress('minified', 4, 4, `Minified 분석 완료: ${minifiedSummary.toRewrite}개 재작성 필요`);
  }

  const report = generatePhase3Report({
    gsap: { results: gsapResults, summary: gsapSummary },
    dynamicImport: { results: dynamicResults, summary: dynamicSummary },
    cssInJS: { results: cssResults, summary: cssSummary, registryFiles },
    minified: { results: minifiedResults, summary: minifiedSummary, aiPrompts },
    report: '',
    duration: Date.now() - startTime,
  });

  return {
    gsap: { results: gsapResults, summary: gsapSummary },
    dynamicImport: { results: dynamicResults, summary: dynamicSummary },
    cssInJS: { results: cssResults, summary: cssSummary, registryFiles },
    minified: { results: minifiedResults, summary: minifiedSummary, aiPrompts },
    report,
    duration: Date.now() - startTime,
  };
}

/**
 * Phase 3 리포트 생성
 */
function generatePhase3Report(result: Phase3Result): string {
  let report = `# Phase 3 AI 정밀 변환 리포트\n\n`;

  report += `## 요약\n\n`;
  report += `- 소요 시간: ${result.duration}ms\n\n`;

  // GSAP
  report += `### GSAP/ScrollTrigger\n\n`;
  report += `- 총 파일: ${result.gsap.summary.total}개\n`;
  report += `- 변환됨: ${result.gsap.summary.converted}개\n`;
  report += `- AI 필요: ${result.gsap.summary.requiresAI}개\n`;
  report += `- 실패: ${result.gsap.summary.failed}개\n\n`;

  // Dynamic Import
  report += `### 동적 Import\n\n`;
  report += `- 총 파일: ${result.dynamicImport.summary.total}개\n`;
  report += `- 변환됨: ${result.dynamicImport.summary.converted}개\n`;
  report += `- 총 변경: ${result.dynamicImport.summary.totalChanges}건\n\n`;

  // CSS-in-JS
  report += `### CSS-in-JS\n\n`;
  report += `- 총 파일: ${result.cssInJS.summary.total}개\n`;
  report += `- 변환됨: ${result.cssInJS.summary.converted}개\n`;
  if (Object.keys(result.cssInJS.summary.byLibrary).length > 0) {
    report += `- 라이브러리:\n`;
    for (const [lib, count] of Object.entries(result.cssInJS.summary.byLibrary)) {
      report += `  - ${lib}: ${count}개\n`;
    }
  }
  if (result.cssInJS.registryFiles.length > 0) {
    report += `- 생성된 Registry: ${result.cssInJS.registryFiles.length}개\n`;
  }
  report += '\n';

  // Minified
  report += `### Minified 파일\n\n`;
  report += `- 총 파일: ${result.minified.summary.total}개\n`;
  report += `- Minified: ${result.minified.summary.minified}개\n`;
  report += `- AI 재작성 필요: ${result.minified.summary.toRewrite}개\n`;
  report += `- 스킵: ${result.minified.summary.skipped}개\n\n`;

  if (result.minified.aiPrompts.length > 0) {
    report += `#### AI 재작성 대상 (우선순위순)\n\n`;
    for (const item of result.minified.aiPrompts.slice(0, 10)) {
      report += `- ${item.filePath} (우선순위: ${item.priority}/10)\n`;
    }
  }

  return report;
}

/**
 * Phase 3 결과 요약
 */
export function summarizePhase3(result: Phase3Result): string {
  const totalAINeeded =
    result.gsap.summary.requiresAI + result.minified.summary.toRewrite;

  return `
## Phase 3 AI 정밀 변환 완료

### GSAP/ScrollTrigger
- ${result.gsap.summary.converted}개 변환
- ${result.gsap.summary.requiresAI}개 AI 필요

### 동적 Import
- ${result.dynamicImport.summary.converted}개 변환

### CSS-in-JS
- ${result.cssInJS.summary.converted}개 변환
- ${result.cssInJS.registryFiles.length}개 Registry 생성

### Minified 재작성
- ${result.minified.summary.toRewrite}개 AI 재작성 필요

### AI 작업 필요
- 총 ${totalAINeeded}개 파일에 AI 변환 필요
- 소요 시간: ${result.duration}ms
`;
}
