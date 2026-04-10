/**
import { Import } from 'lucide-react';

 * Full Migration Pipeline - Phase 4-4
 *
 * 전체 마이그레이션 파이프라인 통합
 * Phase 1 → Phase 2 → Phase 3 → Phase 4 자동 실행
 */

import * as fs from 'fs';
import * as path from 'path';
import { runPhase1, Phase1Result } from './index';
import { runPhase2, Phase2Result } from './index';
import { runPhase3, Phase3Result } from './index';
import { BuildValidator, BuildResult, validateBuild } from './build-validator';
import { ErrorAutoFixer, autoFixErrors, preemptiveAutoFix, FixResult } from './error-auto-fixer';
import { PerformanceOptimizer, optimizeProject, OptimizationResult } from './performance-optimizer';

// ============================================
// Types
// ============================================

export interface MigrationPipelineResult {
  phase1: Phase1Result;
  phase2: Phase2Result;
  phase3: Phase3Result;
  phase4: {
    validation: BuildResult;
    fixes: { results: FixResult[]; summary: { total: number; autoFixed: number; aiNeeded: number; manualNeeded: number } };
    optimization: OptimizationResult;
    finalValidation?: BuildResult;
  };
  success: boolean;
  totalDuration: number;
  report: string;
}

export interface PipelineOptions {
  outputPath?: string;
  maxRetries?: number;
  skipOptimization?: boolean;
  dryRun?: boolean;
  onProgress?: (phase: string, stage: string, progress: number, message: string) => void;
}

export type MigrationStage =
  | 'init'
  | 'phase1-analyze'
  | 'phase2-transform'
  | 'phase3-ai-convert'
  | 'phase4-validate'
  | 'phase4-fix'
  | 'phase4-optimize'
  | 'phase4-final'
  | 'complete';

// ============================================
// Full Migration Pipeline Class
// ============================================

export class FullMigrationPipeline {
  private options: Required<PipelineOptions>;
  private currentStage: MigrationStage = 'init';

  constructor(options: PipelineOptions = {}) {
    this.options = {
      outputPath: options.outputPath || '',
      maxRetries: options.maxRetries ?? 3,
      skipOptimization: options.skipOptimization ?? false,
      dryRun: options.dryRun ?? false,
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * 전체 마이그레이션 실행
   */
  async run(projectPath: string): Promise<MigrationPipelineResult> {
    const startTime = Date.now();
    const outputPath = this.options.outputPath || `${projectPath}-nextjs`;

    this.updateProgress('init', 0, '마이그레이션 시작...');

    // Phase 1: 분석
    this.currentStage = 'phase1-analyze';
    this.updateProgress('phase1-analyze', 0, 'Phase 1: 프로젝트 분석 시작...');
    const phase1 = await runPhase1(projectPath, {
      onProgress: (phase, current, total, message) => {
        this.updateProgress('phase1-analyze', (current / total) * 100, message);
      },
    });
    this.updateProgress('phase1-analyze', 100, 'Phase 1 완료');

    // Phase 2: 스크립트 변환
    this.currentStage = 'phase2-transform';
    this.updateProgress('phase2-transform', 0, 'Phase 2: 스크립트 변환 시작...');
    const phase2 = await runPhase2(projectPath, {
      outputPath,
      dryRun: this.options.dryRun,
      onProgress: (phase, current, total, message) => {
        this.updateProgress('phase2-transform', (current / total) * 100, message);
      },
    });
    this.updateProgress('phase2-transform', 100, 'Phase 2 완료');

    // Phase 3: AI 변환
    this.currentStage = 'phase3-ai-convert';
    this.updateProgress('phase3-ai-convert', 0, 'Phase 3: AI 변환 시작...');
    const phase3 = await runPhase3(projectPath, {
      dryRun: this.options.dryRun,
      onProgress: (phase, current, total, message) => {
        this.updateProgress('phase3-ai-convert', (current / total) * 100, message);
      },
    });
    this.updateProgress('phase3-ai-convert', 100, 'Phase 3 완료');

    // Phase 4: 검증 & 최적화
    // 4-1: 선제적 수정
    this.currentStage = 'phase4-fix';
    this.updateProgress('phase4-fix', 0, 'Phase 4-1: 선제적 코드 수정...');
    await preemptiveAutoFix(projectPath, { dryRun: this.options.dryRun });
    this.updateProgress('phase4-fix', 50, '선제적 수정 완료');

    // 4-2: 빌드 검증
    this.currentStage = 'phase4-validate';
    this.updateProgress('phase4-validate', 0, 'Phase 4-2: 빌드 검증...');
    let validation = await validateBuild(projectPath, {
      onProgress: (stage, message) => {
        this.updateProgress('phase4-validate', 50, message);
      },
    });

    // 4-3: 에러 자동 수정 (최대 retries 횟수)
    let fixes: { results: FixResult[]; summary: { total: number; autoFixed: number; aiNeeded: number; manualNeeded: number } } = {
      results: [],
      summary: { total: 0, autoFixed: 0, aiNeeded: 0, manualNeeded: 0 },
    };

    let retries = 0;
    while (!validation.success && retries < this.options.maxRetries) {
      this.updateProgress('phase4-fix', 50 + (retries * 10), `에러 수정 시도 ${retries + 1}/${this.options.maxRetries}...`);

      const fixResult = await autoFixErrors(validation.errors, projectPath, {
        dryRun: this.options.dryRun,
      });
      fixes = fixResult;

      // 수정 후 재검증
      if (fixResult.summary.autoFixed > 0) {
        validation = await validateBuild(projectPath);
      }

      retries++;
    }
    this.updateProgress('phase4-validate', 100, '검증 완료');

    // 4-4: 성능 최적화
    let optimization: OptimizationResult = {
      recommendations: [],
      optimizations: [],
      score: 0,
    };

    if (!this.options.skipOptimization) {
      this.currentStage = 'phase4-optimize';
      this.updateProgress('phase4-optimize', 0, 'Phase 4-4: 성능 최적화...');
      optimization = await optimizeProject(projectPath, {
        dryRun: this.options.dryRun,
        onProgress: (stage, message) => {
          this.updateProgress('phase4-optimize', 50, message);
        },
      });
      this.updateProgress('phase4-optimize', 100, '최적화 완료');
    }

    // 최종 검증
    this.currentStage = 'phase4-final';
    let finalValidation: BuildResult | undefined;
    if (validation.success) {
      this.updateProgress('phase4-final', 0, '최종 검증...');
      finalValidation = await validateBuild(projectPath);
      this.updateProgress('phase4-final', 100, '최종 검증 완료');
    }

    // 결과 생성
    this.currentStage = 'complete';
    const totalDuration = Date.now() - startTime;
    const success = finalValidation?.success ?? validation.success;

    const result: MigrationPipelineResult = {
      phase1,
      phase2,
      phase3,
      phase4: {
        validation,
        fixes,
        optimization,
        finalValidation,
      },
      success,
      totalDuration,
      report: '',
    };

    result.report = this.generateReport(result);
    this.updateProgress('complete', 100, success ? '마이그레이션 성공!' : '마이그레이션 완료 (에러 있음)');

    return result;
  }

  /**
   * 진행 상황 업데이트
   */
  private updateProgress(stage: string, progress: number, message: string): void {
    this.options.onProgress(this.currentStage, stage, progress, message);
  }

  /**
   * 리포트 생성
   */
  private generateReport(result: MigrationPipelineResult): string {
    let report = `# Next.js 마이그레이션 전체 리포트\n\n`;

    report += `## 요약\n\n`;
    report += `- **결과**: ${result.success ? '성공 ✅' : '실패 ❌'}\n`;
    report += `- **총 소요 시간**: ${(result.totalDuration / 1000).toFixed(1)}초\n\n`;

    // Phase 1 요약
    report += `## Phase 1: 분석\n\n`;
    report += `- 총 파일: ${result.phase1.classification.totalFiles}개\n`;
    report += `- Minified: ${result.phase1.classification.summary.minified}개\n`;
    report += `- GSAP: ${result.phase1.classification.summary.gsap}개\n`;
    report += `- 소요 시간: ${result.phase1.duration}ms\n\n`;

    // Phase 2 요약
    report += `## Phase 2: 스크립트 변환\n\n`;
    report += `- Import 변환: ${result.phase2.importTransform.summary.totalChanges}건\n`;
    report += `- JSX 변환: ${result.phase2.jsxTransform.summary.totalChanges}건\n`;
    if (result.phase2.appRouter) {
      report += `- App Router: ${result.phase2.appRouter.pages.size}개 라우트\n`;
    }
    report += `- 소요 시간: ${result.phase2.duration}ms\n\n`;

    // Phase 3 요약
    report += `## Phase 3: AI 정밀 변환\n\n`;
    report += `- GSAP 변환: ${result.phase3.gsap.summary.converted}개\n`;
    report += `- 동적 Import: ${result.phase3.dynamicImport.summary.converted}개\n`;
    report += `- CSS-in-JS: ${result.phase3.cssInJS.summary.converted}개\n`;
    report += `- Minified AI 필요: ${result.phase3.minified.summary.toRewrite}개\n`;
    report += `- 소요 시간: ${result.phase3.duration}ms\n\n`;

    // Phase 4 요약
    report += `## Phase 4: 검증 & 최적화\n\n`;
    report += `### 빌드 검증\n`;
    report += `- 성공: ${result.phase4.validation.success ? '예' : '아니오'}\n`;
    report += `- 에러: ${result.phase4.validation.errors.length}개\n`;
    report += `- 경고: ${result.phase4.validation.warnings.length}개\n\n`;

    report += `### 에러 수정\n`;
    report += `- 자동 수정: ${result.phase4.fixes.summary.autoFixed}개\n`;
    report += `- AI 필요: ${result.phase4.fixes.summary.aiNeeded}개\n`;
    report += `- 수동 필요: ${result.phase4.fixes.summary.manualNeeded}개\n\n`;

    report += `### 성능 최적화\n`;
    report += `- 점수: ${result.phase4.optimization.score}/100\n`;
    report += `- 권장사항: ${result.phase4.optimization.recommendations.length}개\n\n`;

    // 남은 작업
    const remainingWork: string[] = [];
    if (result.phase3.minified.aiPrompts.length > 0) {
      remainingWork.push(`- Minified 파일 AI 재작성: ${result.phase3.minified.aiPrompts.length}개`);
    }
    if (result.phase4.fixes.summary.aiNeeded > 0) {
      remainingWork.push(`- 에러 AI 수정: ${result.phase4.fixes.summary.aiNeeded}개`);
    }
    if (result.phase4.optimization.recommendations.filter(r => r.priority === 'high').length > 0) {
      remainingWork.push(`- 높은 우선순위 최적화: ${result.phase4.optimization.recommendations.filter(r => r.priority === 'high').length}개`);
    }

    if (remainingWork.length > 0) {
      report += `## 남은 작업\n\n`;
      for (const work of remainingWork) {
        report += `${work}\n`;
      }
    }

    return report;
  }
}

// ============================================
// Convenience Functions
// ============================================

/**
 * 전체 마이그레이션 실행
 */
export async function runFullMigration(
  projectPath: string,
  options?: PipelineOptions
): Promise<MigrationPipelineResult> {
  const pipeline = new FullMigrationPipeline(options);
  return pipeline.run(projectPath);
}

/**
 * 빠른 마이그레이션 (Phase 1-2만)
 */
export async function runQuickMigration(
  projectPath: string,
  options?: PipelineOptions
): Promise<{ phase1: Phase1Result; phase2: Phase2Result; duration: number }> {
  const startTime = Date.now();
  const onProgress = options?.onProgress || (() => {});

  onProgress('phase1', 'start', 0, 'Phase 1 시작...');
  const phase1 = await runPhase1(projectPath);

  onProgress('phase2', 'start', 0, 'Phase 2 시작...');
  const phase2 = await runPhase2(projectPath, {
    outputPath: options?.outputPath,
    dryRun: options?.dryRun,
  });

  return {
    phase1,
    phase2,
    duration: Date.now() - startTime,
  };
}

/**
 * 분석 전용 (Phase 1만)
 */
export async function runAnalysisOnly(
  projectPath: string
): Promise<Phase1Result> {
  return runPhase1(projectPath);
}

/**
 * 마이그레이션 결과 저장
 */
export function saveMigrationResult(
  result: MigrationPipelineResult,
  outputPath: string
): void {
  const reportPath = path.join(outputPath, 'migration-report.md');
  fs.writeFileSync(reportPath, result.report);

  const jsonPath = path.join(outputPath, 'migration-result.json');
  const jsonResult = {
    success: result.success,
    totalDuration: result.totalDuration,
    phase1Summary: {
      totalFiles: result.phase1.classification.totalFiles,
      categories: result.phase1.classification.summary,
    },
    phase2Summary: {
      importChanges: result.phase2.importTransform.summary.totalChanges,
      jsxChanges: result.phase2.jsxTransform.summary.totalChanges,
    },
    phase3Summary: {
      gsapConverted: result.phase3.gsap.summary.converted,
      dynamicImportConverted: result.phase3.dynamicImport.summary.converted,
      cssInJSConverted: result.phase3.cssInJS.summary.converted,
      minifiedToRewrite: result.phase3.minified.summary.toRewrite,
    },
    phase4Summary: {
      buildSuccess: result.phase4.validation.success,
      errorsFixed: result.phase4.fixes.summary.autoFixed,
      optimizationScore: result.phase4.optimization.score,
    },
  };
  fs.writeFileSync(jsonPath, JSON.stringify(jsonResult, null, 2));
}

/**
 * 마이그레이션 상태 확인
 */
export function checkMigrationStatus(projectPath: string): {
  hasNextConfig: boolean;
  hasAppDir: boolean;
  hasPagesDir: boolean;
  hasPackageJson: boolean;
  isNextProject: boolean;
} {
  const hasNextConfig =
    fs.existsSync(path.join(projectPath, 'next.config.js')) ||
    fs.existsSync(path.join(projectPath, 'next.config.mjs')) ||
    fs.existsSync(path.join(projectPath, 'next.config.ts'));

  const hasAppDir = fs.existsSync(path.join(projectPath, 'app'));
  const hasPagesDir = fs.existsSync(path.join(projectPath, 'pages'));
  const hasPackageJson = fs.existsSync(path.join(projectPath, 'package.json'));

  let isNextProject = false;
  if (hasPackageJson) {
    try {
      const pkg = JSON.parse(fs.readFileSync(path.join(projectPath, 'package.json'), 'utf-8'));
      isNextProject = !!(pkg.dependencies?.next || pkg.devDependencies?.next);
    } catch {
      // ignore
    }
  }

  return {
    hasNextConfig,
    hasAppDir,
    hasPagesDir,
    hasPackageJson,
    isNextProject,
  };
}
