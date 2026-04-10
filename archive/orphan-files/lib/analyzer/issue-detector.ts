/**
 * Issue Detector - 코드베이스 이슈 탐지 라이브러리
 *
 * 탐지 기능:
 * - 고아 파일 (Orphan Files)
 * - 중복 코드 (Duplicate Code)
 * - 병목 지점 (Bottlenecks)
 * - 충돌 위험 (Conflict Risks)
 * - Mock 데이터/하드코딩 (Mock Data)
 */

export interface OrphanFile {
  path: string;
  reason: string;
  reasonKo: string;
  suggestion: string;
  suggestionKo: string;
}

export interface DuplicateGroup {
  files: string[];
  similarity: number;
  type: 'exact' | 'similar' | 'pattern';
  suggestion: string;
  suggestionKo: string;
}

export interface BottleneckInfo {
  path: string;
  type: 'high-dependency' | 'single-point-of-failure' | 'circular';
  dependencyCount: number;
  suggestion: string;
  suggestionKo: string;
}

export interface ConflictRisk {
  files: string[];
  reason: string;
  reasonKo: string;
  riskLevel: 'low' | 'medium' | 'high';
}

export interface MockDataLocation {
  path: string;
  line: number;
  pattern: string;
  content: string;
  suggestion: string;
  suggestionKo: string;
}

export interface IssueDetectionResult {
  orphans: OrphanFile[];
  duplicates: DuplicateGroup[];
  bottlenecks: BottleneckInfo[];
  conflicts: ConflictRisk[];
  mockData: MockDataLocation[];
  healthScore: number;
  timestamp: number;
}

export interface DependencyNode {
  path: string;
  imports: string[];
  exports: string[];
  importedBy: string[];
}

export type DependencyGraph = Map<string, DependencyNode>;

// Mock data detection patterns
const MOCK_PATTERNS = [
  { pattern: /\bmock\w*/gi, name: 'mock' },
  { pattern: /\bfake\w*/gi, name: 'fake' },
  { pattern: /\bdummy\w*/gi, name: 'dummy' },
  { pattern: /\bstub\w*/gi, name: 'stub' },
  { pattern: /\bhardcode[d]?\b/gi, name: 'hardcode' },
  { pattern: /\bTODO\b/gi, name: 'TODO' },
  { pattern: /\bFIXME\b/gi, name: 'FIXME' },
  { pattern: /\bHACK\b/gi, name: 'HACK' },
  { pattern: /localhost:\d+/gi, name: 'localhost' },
  { pattern: /127\.0\.0\.1/gi, name: 'localhost-ip' },
  { pattern: /["']api[_-]?key["']\s*[:=]\s*["'][^"']+["']/gi, name: 'api-key' },
  { pattern: /["']password["']\s*[:=]\s*["'][^"']+["']/gi, name: 'password' },
  { pattern: /["']secret["']\s*[:=]\s*["'][^"']+["']/gi, name: 'secret' },
];

// Health score weights
const HEALTH_WEIGHTS = {
  orphanFile: 2,
  circularDep: 5,
  duplicate: 3,
  bottleneck: 4,
  mockData: 1,
  conflict: 3,
};

/**
 * Detect orphan files (files with no imports and not imported by others)
 */
export function detectOrphanFiles(graph: DependencyGraph): OrphanFile[] {
  const orphans: OrphanFile[] = [];

  for (const [path, node] of graph.entries()) {
    // Skip entry points and config files
    if (isEntryPoint(path) || isConfigFile(path)) {
      continue;
    }

    const hasNoImports = node.imports.length === 0;
    const notImportedByOthers = node.importedBy.length === 0;
    const hasNoExports = node.exports.length === 0;

    if (notImportedByOthers && (hasNoImports || hasNoExports)) {
      let reason = '';
      let reasonKo = '';

      if (hasNoImports && notImportedByOthers) {
        reason = 'File has no imports and is not imported by any other file';
        reasonKo = '이 파일은 다른 모듈을 가져오지 않고, 다른 파일에서도 가져오지 않습니다';
      } else if (notImportedByOthers) {
        reason = 'File is not imported by any other file';
        reasonKo = '이 파일은 다른 파일에서 가져오지 않습니다';
      }

      orphans.push({
        path,
        reason,
        reasonKo,
        suggestion: 'Consider removing this file or connecting it to the codebase',
        suggestionKo: '이 파일을 삭제하거나 코드베이스에 연결하는 것을 고려하세요',
      });
    }
  }

  return orphans;
}

/**
 * Detect duplicate code patterns
 */
export function detectDuplicates(files: { path: string; content: string }[]): DuplicateGroup[] {
  const duplicates: DuplicateGroup[] = [];
  const contentHashes = new Map<string, string[]>();

  // Simple hash-based exact duplicate detection
  for (const file of files) {
    const normalizedContent = normalizeCode(file.content);
    const hash = simpleHash(normalizedContent);

    if (!contentHashes.has(hash)) {
      contentHashes.set(hash, []);
    }
    contentHashes.get(hash)!.push(file.path);
  }

  // Find exact duplicates
  for (const [_, paths] of contentHashes.entries()) {
    if (paths.length > 1) {
      duplicates.push({
        files: paths,
        similarity: 100,
        type: 'exact',
        suggestion: 'These files are identical. Consider consolidating them.',
        suggestionKo: '이 파일들은 동일합니다. 하나로 통합하는 것을 고려하세요.',
      });
    }
  }

  // Detect similar patterns (simplified)
  const functionPatterns = new Map<string, string[]>();
  for (const file of files) {
    const functions = extractFunctionSignatures(file.content);
    for (const func of functions) {
      if (!functionPatterns.has(func)) {
        functionPatterns.set(func, []);
      }
      functionPatterns.get(func)!.push(file.path);
    }
  }

  for (const [funcSig, paths] of functionPatterns.entries()) {
    if (paths.length > 2) {
      // Only flag if in more than 2 files
      const uniquePaths = [...new Set(paths)];
      if (uniquePaths.length > 2) {
        duplicates.push({
          files: uniquePaths,
          similarity: 80,
          type: 'pattern',
          suggestion: `Similar function pattern found: ${funcSig.slice(0, 50)}...`,
          suggestionKo: `유사한 함수 패턴 발견: ${funcSig.slice(0, 50)}...`,
        });
      }
    }
  }

  return duplicates;
}

/**
 * Detect bottleneck nodes (high dependency count)
 */
export function detectBottlenecks(graph: DependencyGraph): BottleneckInfo[] {
  const bottlenecks: BottleneckInfo[] = [];
  const BOTTLENECK_THRESHOLD = 10;

  for (const [path, node] of graph.entries()) {
    const dependencyCount = node.importedBy.length;

    if (dependencyCount >= BOTTLENECK_THRESHOLD) {
      bottlenecks.push({
        path,
        type: 'high-dependency',
        dependencyCount,
        suggestion: `This file is imported by ${dependencyCount} files. Consider breaking it into smaller modules.`,
        suggestionKo: `이 파일은 ${dependencyCount}개의 파일에서 가져옵니다. 더 작은 모듈로 분리하는 것을 고려하세요.`,
      });
    }
  }

  // Detect single points of failure
  for (const [path, node] of graph.entries()) {
    if (node.importedBy.length >= 5) {
      const importers = node.importedBy;
      const uniqueDirectories = new Set(importers.map((p) => p.split('/').slice(0, -1).join('/')));

      if (uniqueDirectories.size >= 3) {
        const existing = bottlenecks.find((b) => b.path === path);
        if (existing) {
          existing.type = 'single-point-of-failure';
        } else {
          bottlenecks.push({
            path,
            type: 'single-point-of-failure',
            dependencyCount: node.importedBy.length,
            suggestion: 'This file is a single point of failure across multiple directories.',
            suggestionKo: '이 파일은 여러 디렉토리에서 사용되는 단일 장애 지점입니다.',
          });
        }
      }
    }
  }

  return bottlenecks;
}

/**
 * Detect circular dependencies
 */
export function detectCircularDependencies(graph: DependencyGraph): string[][] {
  const circles: string[][] = [];
  const visited = new Set<string>();
  const path: string[] = [];

  function dfs(node: string): void {
    if (path.includes(node)) {
      const circleStart = path.indexOf(node);
      circles.push([...path.slice(circleStart), node]);
      return;
    }

    if (visited.has(node)) return;
    visited.add(node);
    path.push(node);

    const nodeData = graph.get(node);
    if (nodeData) {
      for (const imp of nodeData.imports) {
        if (graph.has(imp)) {
          dfs(imp);
        }
      }
    }

    path.pop();
  }

  for (const node of graph.keys()) {
    visited.clear();
    path.length = 0;
    dfs(node);
  }

  return circles;
}

/**
 * Detect conflict potential
 */
export function detectConflictPotential(
  files: { path: string; content: string }[]
): ConflictRisk[] {
  const conflicts: ConflictRisk[] = [];

  // Detect files modifying same global state
  const globalStateModifiers = new Map<string, string[]>();
  const globalStatePatterns = [
    /window\.\w+\s*=/g,
    /globalThis\.\w+\s*=/g,
    /localStorage\.\w+/g,
    /sessionStorage\.\w+/g,
  ];

  for (const file of files) {
    for (const pattern of globalStatePatterns) {
      const matches = file.content.match(pattern);
      if (matches) {
        for (const match of matches) {
          if (!globalStateModifiers.has(match)) {
            globalStateModifiers.set(match, []);
          }
          globalStateModifiers.get(match)!.push(file.path);
        }
      }
    }
  }

  for (const [state, paths] of globalStateModifiers.entries()) {
    const uniquePaths = [...new Set(paths)];
    if (uniquePaths.length > 1) {
      conflicts.push({
        files: uniquePaths,
        reason: `Multiple files modify global state: ${state}`,
        reasonKo: `여러 파일이 전역 상태를 수정합니다: ${state}`,
        riskLevel: uniquePaths.length > 3 ? 'high' : 'medium',
      });
    }
  }

  return conflicts;
}

/**
 * Detect mock data and hardcoded values
 */
export function detectMockData(files: { path: string; content: string }[]): MockDataLocation[] {
  const mockLocations: MockDataLocation[] = [];

  for (const file of files) {
    // Skip test files
    if (
      file.path.includes('.test.') ||
      file.path.includes('.spec.') ||
      file.path.includes('__tests__')
    ) {
      continue;
    }

    const lines = file.content.split('\n');

    for (let lineNum = 0; lineNum < lines.length; lineNum++) {
      const line = lines[lineNum];

      for (const { pattern, name } of MOCK_PATTERNS) {
        const match = line.match(pattern);
        if (match) {
          mockLocations.push({
            path: file.path,
            line: lineNum + 1,
            pattern: name,
            content: line.trim().slice(0, 100),
            suggestion: `Consider using environment variables or configuration for: ${match[0]}`,
            suggestionKo: `환경 변수나 설정 파일을 사용하는 것을 고려하세요: ${match[0]}`,
          });
        }
      }
    }
  }

  return mockLocations;
}

/**
 * Calculate health score
 */
export function calculateHealthScore(
  result: Omit<IssueDetectionResult, 'healthScore' | 'timestamp'>
): number {
  let penalty = 0;

  penalty += result.orphans.length * HEALTH_WEIGHTS.orphanFile;
  penalty += result.duplicates.length * HEALTH_WEIGHTS.duplicate;
  penalty += result.bottlenecks.length * HEALTH_WEIGHTS.bottleneck;
  penalty += result.conflicts.length * HEALTH_WEIGHTS.conflict;
  penalty += Math.min(result.mockData.length, 20) * HEALTH_WEIGHTS.mockData; // Cap mock data penalty

  // Add circular dependency penalty
  const circularCount = result.bottlenecks.filter((b) => b.type === 'circular').length;
  penalty += circularCount * HEALTH_WEIGHTS.circularDep;

  return Math.max(0, Math.min(100, 100 - penalty));
}

/**
 * Run full analysis
 */
export async function runFullAnalysis(
  graph: DependencyGraph,
  files: { path: string; content: string }[]
): Promise<IssueDetectionResult> {
  const orphans = detectOrphanFiles(graph);
  const duplicates = detectDuplicates(files);
  const bottlenecks = detectBottlenecks(graph);
  const conflicts = detectConflictPotential(files);
  const mockData = detectMockData(files);

  const circles = detectCircularDependencies(graph);
  for (const circle of circles) {
    bottlenecks.push({
      path: circle[0],
      type: 'circular',
      dependencyCount: circle.length,
      suggestion: `Circular dependency detected: ${circle.join(' -> ')}`,
      suggestionKo: `순환 의존성 감지됨: ${circle.join(' -> ')}`,
    });
  }

  const partialResult = {
    orphans,
    duplicates,
    bottlenecks,
    conflicts,
    mockData,
  };
  const healthScore = calculateHealthScore(partialResult);

  return {
    ...partialResult,
    healthScore,
    timestamp: Date.now(),
  };
}

// Helper functions

function isEntryPoint(path: string): boolean {
  const entryPoints = ['main.ts', 'main.tsx', 'index.ts', 'index.tsx', 'App.tsx', 'app.tsx'];
  return entryPoints.some((entry) => path.endsWith(entry));
}

function isConfigFile(path: string): boolean {
  const configPatterns = [
    'config',
    'vite.config',
    'tailwind.config',
    'postcss.config',
    'tsconfig',
    'package.json',
    '.eslintrc',
  ];
  return configPatterns.some((pattern) => path.includes(pattern));
}

function normalizeCode(content: string): string {
  return content
    .replace(/\/\*[\s\S]*?\*\//g, '') // Remove block comments
    .replace(/\/\/.*/g, '') // Remove line comments
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return hash.toString(36);
}

function extractFunctionSignatures(content: string): string[] {
  const patterns = [
    /function\s+(\w+)\s*\([^)]*\)/g,
    /const\s+(\w+)\s*=\s*(?:async\s+)?(?:\([^)]*\)|[^=]+)\s*=>/g,
    /(\w+)\s*:\s*(?:async\s+)?function\s*\([^)]*\)/g,
  ];

  const signatures: string[] = [];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      signatures.push(match[0]);
    }
  }

  return signatures;
}
