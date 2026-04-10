/**
import { Component, Router } from 'lucide-react';

 * Feasibility Evaluator - Phase 1-3
 *
 * 각 파일의 변환 가능성 평가
 * - auto: 스크립트로 자동 변환 가능
 * - ai: AI 개입 필요
 * - manual: 수동 작업 필요
 */

import * as fs from 'fs';
import * as path from 'path';
import { ClassifiedFile, ClassificationResult, FileCategory } from './file-classifier';
import { DependencyGraph, DependencyNode } from './dependency-graph';

// ============================================
// Types
// ============================================

export type ConversionMethod = 'auto' | 'ai' | 'manual';

export interface FeasibilityScore {
  method: ConversionMethod;
  confidence: number;        // 0-1
  complexity: number;        // 1-10
  estimatedEffort: 'low' | 'medium' | 'high';
  risks: string[];
  recommendations: string[];
}

export interface EvaluatedFile {
  path: string;
  relativePath: string;
  category: FileCategory;
  feasibility: FeasibilityScore;
  transformations: TransformationPlan[];
  priority: number;          // 변환 우선순위 (높을수록 먼저)
}

export interface TransformationPlan {
  type: string;
  description: string;
  executor: 'script' | 'ai';
  phase: number;             // 1-4
  estimatedChanges: number;
}

export interface EvaluationResult {
  projectPath: string;
  evaluatedFiles: EvaluatedFile[];
  summary: {
    auto: number;
    ai: number;
    manual: number;
    totalComplexity: number;
    avgComplexity: number;
  };
  executionPlan: ExecutionPhase[];
  warnings: string[];
}

export interface ExecutionPhase {
  phase: number;
  name: string;
  executor: 'script' | 'ai' | 'hybrid';
  files: string[];
  estimatedTime: string;
}

export interface EvaluatorOptions {
  classificationResult?: ClassificationResult;
  dependencyGraph?: DependencyGraph;
  strictMode?: boolean;      // true면 불확실한 것은 manual로
  onProgress?: (current: number, total: number, file: string) => void;
}

// ============================================
// Scoring Rules
// ============================================

const CATEGORY_BASE_SCORES: Record<FileCategory, { method: ConversionMethod; complexity: number }> = {
  'normal': { method: 'auto', complexity: 1 },
  'dynamic-import': { method: 'auto', complexity: 3 },
  'browser-api': { method: 'auto', complexity: 4 },
  'css-in-js': { method: 'ai', complexity: 5 },
  'gsap': { method: 'ai', complexity: 7 },
  'minified': { method: 'ai', complexity: 9 },
};

const COMPLEXITY_FACTORS = {
  // 파일 크기
  largeFile: 2,              // 1000줄 이상
  veryLargeFile: 3,          // 3000줄 이상

  // 의존성
  manyDependencies: 1,       // 10개 이상 import
  circularDependency: 2,     // 순환 의존성
  manyDependents: 1,         // 10개 이상에서 import됨

  // 특수 패턴
  classComponent: 2,         // React 클래스 컴포넌트
  hoc: 2,                    // Higher-Order Component
  renderProps: 1,            // Render props 패턴
  contextApi: 1,             // Context API 사용
  redux: 2,                  // Redux 사용
  mobx: 2,                   // MobX 사용

  // 브라우저 API
  multipleApiUsage: 1,       // 여러 브라우저 API 사용
  criticalApi: 2,            // window.location 등 중요 API
};

const TRANSFORMATION_TEMPLATES: Record<string, TransformationPlan> = {
  'class-to-classname': {
    type: 'jsx-attribute',
    description: 'class → className 변환',
    executor: 'script',
    phase: 2,
    estimatedChanges: 0,
  },
  'for-to-htmlfor': {
    type: 'jsx-attribute',
    description: 'for → htmlFor 변환',
    executor: 'script',
    phase: 2,
    estimatedChanges: 0,
  },
  'import-alias': {
    type: 'import-path',
    description: 'import 경로 알리아스 적용',
    executor: 'script',
    phase: 2,
    estimatedChanges: 0,
  },
  'dynamic-to-nextdynamic': {
    type: 'dynamic-import',
    description: 'import() → next/dynamic 변환',
    executor: 'script',
    phase: 2,
    estimatedChanges: 0,
  },
  'browser-api-guard': {
    type: 'ssr-safety',
    description: '브라우저 API SSR 가드 추가',
    executor: 'script',
    phase: 2,
    estimatedChanges: 0,
  },
  'gsap-to-usegsap': {
    type: 'animation',
    description: 'GSAP → useGSAP + next/dynamic 변환',
    executor: 'ai',
    phase: 3,
    estimatedChanges: 0,
  },
  'css-in-js-ssr': {
    type: 'styling',
    description: 'CSS-in-JS SSR 설정 추가',
    executor: 'ai',
    phase: 3,
    estimatedChanges: 0,
  },
  'minified-rewrite': {
    type: 'code-rewrite',
    description: 'Minified 코드 재작성',
    executor: 'ai',
    phase: 3,
    estimatedChanges: 0,
  },
};

// ============================================
// Feasibility Evaluator
// ============================================

export class FeasibilityEvaluator {
  private options: EvaluatorOptions & { strictMode: boolean; onProgress: NonNullable<EvaluatorOptions['onProgress']> };
  private classification?: ClassificationResult;
  private graph?: DependencyGraph;

  constructor(options: EvaluatorOptions = {}) {
    this.options = {
      classificationResult: options.classificationResult,
      dependencyGraph: options.dependencyGraph,
      strictMode: options.strictMode ?? false,
      onProgress: options.onProgress || (() => {}),
    };
    this.classification = options.classificationResult;
    this.graph = options.dependencyGraph;
  }

  /**
   * 프로젝트 전체 평가
   */
  async evaluate(projectPath: string): Promise<EvaluationResult> {
    const warnings: string[] = [];
    const evaluatedFiles: EvaluatedFile[] = [];

    if (!this.classification) {
      warnings.push('Classification result not provided. Using default evaluation.');
    }

    const files = this.classification?.classifiedFiles || [];
    const total = files.length;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      this.options.onProgress(i + 1, total, file.relativePath);

      const evaluated = this.evaluateFile(file);
      evaluatedFiles.push(evaluated);
    }

    // 우선순위 계산
    this.calculatePriorities(evaluatedFiles);

    // 요약 생성
    const summary = this.generateSummary(evaluatedFiles);

    // 실행 계획 생성
    const executionPlan = this.generateExecutionPlan(evaluatedFiles);

    return {
      projectPath,
      evaluatedFiles,
      summary,
      executionPlan,
      warnings,
    };
  }

  /**
   * 단일 파일 평가
   */
  evaluateFile(classifiedFile: ClassifiedFile): EvaluatedFile {
    const baseScore = CATEGORY_BASE_SCORES[classifiedFile.category];
    let complexity = baseScore.complexity;
    let method = baseScore.method;
    const risks: string[] = [];
    const recommendations: string[] = [];
    const transformations: TransformationPlan[] = [];

    // 복잡도 조정
    complexity += this.calculateComplexityAdjustment(classifiedFile, risks, recommendations);

    // 메소드 결정
    if (complexity >= 8) {
      method = this.options.strictMode ? 'manual' : 'ai';
    } else if (complexity >= 5) {
      method = 'ai';
    } else {
      method = 'auto';
    }

    // 변환 계획 생성
    this.generateTransformations(classifiedFile, transformations);

    // Confidence 계산
    const confidence = this.calculateConfidence(classifiedFile, complexity);

    return {
      path: classifiedFile.path,
      relativePath: classifiedFile.relativePath,
      category: classifiedFile.category,
      feasibility: {
        method,
        confidence,
        complexity: Math.min(complexity, 10),
        estimatedEffort: this.getEffortLevel(complexity),
        risks,
        recommendations,
      },
      transformations,
      priority: 0, // 나중에 계산
    };
  }

  /**
   * 복잡도 조정 계산
   */
  private calculateComplexityAdjustment(
    file: ClassifiedFile,
    risks: string[],
    recommendations: string[]
  ): number {
    let adjustment = 0;

    // 파일 크기
    if (file.details.lineCount > 3000) {
      adjustment += COMPLEXITY_FACTORS.veryLargeFile;
      risks.push('매우 큰 파일 - 분할 검토 필요');
      recommendations.push('컴포넌트 분리를 고려하세요');
    } else if (file.details.lineCount > 1000) {
      adjustment += COMPLEXITY_FACTORS.largeFile;
      risks.push('큰 파일 - 변환 시간 증가');
    }

    // 브라우저 API
    if (file.details.hasBrowserAPI.length > 3) {
      adjustment += COMPLEXITY_FACTORS.multipleApiUsage;
      risks.push('다수의 브라우저 API 사용');
    }

    if (file.details.hasBrowserAPI.includes('location') ||
        file.details.hasBrowserAPI.includes('history')) {
      adjustment += COMPLEXITY_FACTORS.criticalApi;
      risks.push('라우팅 관련 API 사용 - Next.js Router 변환 필요');
      recommendations.push('next/router 또는 next/navigation으로 마이그레이션');
    }

    // 의존성 그래프 정보 활용
    if (this.graph) {
      const nodeId = file.relativePath.replace(/\.[^.]+$/, '').replace(/\\/g, '/');
      const node = this.graph.nodes.get(nodeId);

      if (node) {
        if (node.imports.length > 10) {
          adjustment += COMPLEXITY_FACTORS.manyDependencies;
          risks.push('많은 의존성 - 변환 순서 주의');
        }

        if (node.dependents.length > 10) {
          adjustment += COMPLEXITY_FACTORS.manyDependents;
          risks.push('많은 파일에서 참조됨 - 변경 영향 범위 큼');
        }
      }

      // 순환 의존성 체크
      const inCycle = this.graph.circularDependencies.some(cycle => cycle.includes(nodeId));
      if (inCycle) {
        adjustment += COMPLEXITY_FACTORS.circularDependency;
        risks.push('순환 의존성 포함 - 리팩토링 권장');
        recommendations.push('순환 의존성 해결 후 마이그레이션');
      }
    }

    return adjustment;
  }

  /**
   * 변환 계획 생성
   */
  private generateTransformations(
    file: ClassifiedFile,
    transformations: TransformationPlan[]
  ): void {
    // 기본 JSX 변환 (모든 파일)
    transformations.push({ ...TRANSFORMATION_TEMPLATES['class-to-classname'] });
    transformations.push({ ...TRANSFORMATION_TEMPLATES['for-to-htmlfor'] });
    transformations.push({ ...TRANSFORMATION_TEMPLATES['import-alias'] });

    // 카테고리별 추가 변환
    switch (file.category) {
      case 'dynamic-import':
        transformations.push({ ...TRANSFORMATION_TEMPLATES['dynamic-to-nextdynamic'] });
        break;

      case 'browser-api':
        transformations.push({ ...TRANSFORMATION_TEMPLATES['browser-api-guard'] });
        break;

      case 'gsap':
        transformations.push({ ...TRANSFORMATION_TEMPLATES['gsap-to-usegsap'] });
        break;

      case 'css-in-js':
        transformations.push({ ...TRANSFORMATION_TEMPLATES['css-in-js-ssr'] });
        break;

      case 'minified':
        transformations.push({ ...TRANSFORMATION_TEMPLATES['minified-rewrite'] });
        break;
    }
  }

  /**
   * Confidence 계산
   */
  private calculateConfidence(file: ClassifiedFile, complexity: number): number {
    let confidence = file.confidence;

    // 복잡도에 따른 confidence 조정
    confidence *= (10 - complexity) / 10;

    // Minified 파일은 confidence 낮음
    if (file.category === 'minified') {
      confidence *= 0.5;
    }

    return Math.max(0.1, Math.min(1, confidence));
  }

  /**
   * 우선순위 계산
   */
  private calculatePriorities(files: EvaluatedFile[]): void {
    // 우선순위 기준:
    // 1. 의존성이 적은 파일 먼저 (리프 노드)
    // 2. 복잡도가 낮은 파일 먼저
    // 3. auto 변환 가능한 파일 먼저

    for (const file of files) {
      let priority = 100;

      // 변환 메소드
      if (file.feasibility.method === 'auto') priority += 30;
      else if (file.feasibility.method === 'ai') priority += 15;

      // 복잡도 (낮을수록 높은 우선순위)
      priority += (10 - file.feasibility.complexity) * 5;

      // 의존성 (적을수록 높은 우선순위)
      if (this.graph) {
        const nodeId = file.relativePath.replace(/\.[^.]+$/, '').replace(/\\/g, '/');
        const node = this.graph.nodes.get(nodeId);
        if (node) {
          priority += Math.max(0, 20 - node.dependencies.length);
        }
      }

      file.priority = priority;
    }

    // 정렬
    files.sort((a, b) => b.priority - a.priority);
  }

  /**
   * 요약 생성
   */
  private generateSummary(files: EvaluatedFile[]): EvaluationResult['summary'] {
    const autoFiles = files.filter(f => f.feasibility.method === 'auto');
    const aiFiles = files.filter(f => f.feasibility.method === 'ai');
    const manualFiles = files.filter(f => f.feasibility.method === 'manual');

    const totalComplexity = files.reduce((sum, f) => sum + f.feasibility.complexity, 0);

    return {
      auto: autoFiles.length,
      ai: aiFiles.length,
      manual: manualFiles.length,
      totalComplexity,
      avgComplexity: files.length > 0 ? totalComplexity / files.length : 0,
    };
  }

  /**
   * 실행 계획 생성
   */
  private generateExecutionPlan(files: EvaluatedFile[]): ExecutionPhase[] {
    const phases: ExecutionPhase[] = [];

    // Phase 1: 분석 (이미 완료)
    phases.push({
      phase: 1,
      name: '분석',
      executor: 'script',
      files: [],
      estimatedTime: '완료',
    });

    // Phase 2: 기계적 변환 (auto 파일)
    const autoFiles = files.filter(f => f.feasibility.method === 'auto');
    phases.push({
      phase: 2,
      name: '기계적 변환',
      executor: 'script',
      files: autoFiles.map(f => f.relativePath),
      estimatedTime: this.estimateTime(autoFiles.length, 'auto'),
    });

    // Phase 3: AI 변환
    const aiFiles = files.filter(f => f.feasibility.method === 'ai');
    phases.push({
      phase: 3,
      name: 'AI 정밀 변환',
      executor: 'ai',
      files: aiFiles.map(f => f.relativePath),
      estimatedTime: this.estimateTime(aiFiles.length, 'ai'),
    });

    // Phase 4: 검증
    phases.push({
      phase: 4,
      name: '검증 & 최적화',
      executor: 'hybrid',
      files: files.map(f => f.relativePath),
      estimatedTime: this.estimateTime(files.length, 'verify'),
    });

    return phases;
  }

  /**
   * 시간 추정
   */
  private estimateTime(fileCount: number, type: 'auto' | 'ai' | 'verify'): string {
    const perFile = {
      auto: 0.5,   // 초
      ai: 30,      // 초
      verify: 2,   // 초
    };

    const totalSeconds = fileCount * perFile[type];

    if (totalSeconds < 60) return `${Math.ceil(totalSeconds)}초`;
    if (totalSeconds < 3600) return `${Math.ceil(totalSeconds / 60)}분`;
    return `${(totalSeconds / 3600).toFixed(1)}시간`;
  }

  /**
   * 노력 수준 결정
   */
  private getEffortLevel(complexity: number): 'low' | 'medium' | 'high' {
    if (complexity <= 3) return 'low';
    if (complexity <= 6) return 'medium';
    return 'high';
  }
}

// ============================================
// Convenience Functions
// ============================================

/**
 * 프로젝트 평가 (간편 함수)
 */
export async function evaluateProject(
  projectPath: string,
  classificationResult?: ClassificationResult,
  dependencyGraph?: DependencyGraph,
  options?: Partial<EvaluatorOptions>
): Promise<EvaluationResult> {
  const evaluator = new FeasibilityEvaluator({
    classificationResult,
    dependencyGraph,
    ...options,
  });
  return evaluator.evaluate(projectPath);
}

/**
 * 자동 변환 가능 파일 필터링
 */
export function getAutoConvertibleFiles(result: EvaluationResult): EvaluatedFile[] {
  return result.evaluatedFiles.filter(f => f.feasibility.method === 'auto');
}

/**
 * AI 필요 파일 필터링
 */
export function getAIRequiredFiles(result: EvaluationResult): EvaluatedFile[] {
  return result.evaluatedFiles.filter(f => f.feasibility.method === 'ai');
}

/**
 * 수동 작업 필요 파일 필터링
 */
export function getManualRequiredFiles(result: EvaluationResult): EvaluatedFile[] {
  return result.evaluatedFiles.filter(f => f.feasibility.method === 'manual');
}

/**
 * 평가 리포트 생성 (마크다운)
 */
export function generateEvaluationReport(result: EvaluationResult): string {
  const { summary, executionPlan, evaluatedFiles } = result;

  let report = `# Next.js 마이그레이션 평가 리포트

## 요약

| 변환 방법 | 파일 수 | 비율 |
|----------|--------|------|
| 자동 변환 (Script) | ${summary.auto} | ${(summary.auto / evaluatedFiles.length * 100).toFixed(1)}% |
| AI 변환 | ${summary.ai} | ${(summary.ai / evaluatedFiles.length * 100).toFixed(1)}% |
| 수동 작업 | ${summary.manual} | ${(summary.manual / evaluatedFiles.length * 100).toFixed(1)}% |

**평균 복잡도**: ${summary.avgComplexity.toFixed(1)}/10

## 실행 계획

`;

  for (const phase of executionPlan) {
    report += `### Phase ${phase.phase}: ${phase.name}
- **실행자**: ${phase.executor}
- **파일 수**: ${phase.files.length}
- **예상 시간**: ${phase.estimatedTime}

`;
  }

  report += `## 파일 상세

| 파일 | 카테고리 | 변환 방법 | 복잡도 | 신뢰도 |
|------|---------|----------|--------|-------|
`;

  for (const file of evaluatedFiles.slice(0, 20)) {
    report += `| ${file.relativePath} | ${file.category} | ${file.feasibility.method} | ${file.feasibility.complexity}/10 | ${(file.feasibility.confidence * 100).toFixed(0)}% |\n`;
  }

  if (evaluatedFiles.length > 20) {
    report += `\n*... 외 ${evaluatedFiles.length - 20}개 파일*\n`;
  }

  return report;
}
