/**
import { Image, Import } from 'lucide-react';

 * Performance Optimizer - Phase 4-3
 *
 * Next.js 성능 최적화
 * - 번들 크기 분석
 * - 코드 스플리팅 제안
 * - 이미지 최적화
 * - 캐싱 전략
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================
// Types
// ============================================

export interface OptimizationResult {
  bundleAnalysis?: BundleAnalysis;
  recommendations: Recommendation[];
  optimizations: AppliedOptimization[];
  score: number; // 0-100
}

export interface BundleAnalysis {
  totalSize: number;
  chunks: ChunkInfo[];
  largeModules: ModuleInfo[];
  duplicates: string[];
}

export interface ChunkInfo {
  name: string;
  size: number;
  modules: string[];
  isLarge: boolean;
}

export interface ModuleInfo {
  name: string;
  size: number;
  importedBy: string[];
}

export interface Recommendation {
  type: RecommendationType;
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  impact: string;
  implementation?: string;
}

export type RecommendationType =
  | 'code-splitting'
  | 'lazy-loading'
  | 'image-optimization'
  | 'caching'
  | 'tree-shaking'
  | 'bundle-size'
  | 'font-optimization'
  | 'third-party';

export interface AppliedOptimization {
  type: string;
  file: string;
  description: string;
  before?: string;
  after?: string;
}

export interface OptimizerOptions {
  analyzeBundles?: boolean;
  autoApply?: boolean;
  dryRun?: boolean;
  onProgress?: (stage: string, message: string) => void;
}

// ============================================
// Optimization Rules
// ============================================

const OPTIMIZATION_RULES: {
  name: string;
  type: RecommendationType;
  check: (content: string, filePath: string) => boolean;
  recommendation: Recommendation;
  autoFix?: (content: string) => string;
}[] = [
  // 1. 이미지 최적화
  {
    name: 'use-next-image',
    type: 'image-optimization',
    check: (content) => /<img\s+/.test(content) && !content.includes('next/image'),
    recommendation: {
      type: 'image-optimization',
      priority: 'high',
      title: 'next/image 사용',
      description: '<img> 태그를 next/image로 변경하여 이미지 최적화',
      impact: '이미지 로딩 속도 40-70% 개선',
      implementation: `import Image from 'next/image';

// Before
<img src="/photo.jpg" alt="Photo" />

// After
<Image src="/photo.jpg" alt="Photo" width={500} height={300} />`,
    },
  },

  // 2. 동적 Import
  {
    name: 'use-dynamic-import',
    type: 'lazy-loading',
    check: (content) => {
      const hasHeavyImport = /import\s+.*(?:chart|editor|pdf|monaco|codemirror)/i.test(content);
      const hasDynamic = /dynamic\s*\(|React\.lazy/.test(content);
      return hasHeavyImport && !hasDynamic;
    },
    recommendation: {
      type: 'lazy-loading',
      priority: 'high',
      title: '무거운 컴포넌트 동적 로딩',
      description: '차트, 에디터 등 큰 라이브러리를 dynamic import로 분리',
      impact: '초기 로딩 시간 30-50% 감소',
      implementation: `import dynamic from 'next/dynamic';

const HeavyComponent = dynamic(() => import('./HeavyComponent'), {
  loading: () => <p>Loading...</p>,
  ssr: false,
});`,
    },
  },

  // 3. 불필요한 Import
  {
    name: 'remove-unused-imports',
    type: 'tree-shaking',
    check: (content) => /import\s+\{[^}]+\}\s+from\s+['"]lodash['"]/.test(content),
    recommendation: {
      type: 'tree-shaking',
      priority: 'medium',
      title: 'Lodash 개별 import 사용',
      description: 'lodash 전체 import 대신 개별 함수 import',
      impact: '번들 크기 20-40KB 감소',
      implementation: `// Before
import { map, filter } from 'lodash';

// After
import map from 'lodash/map';
import filter from 'lodash/filter';`,
    },
  },

  // 4. 폰트 최적화
  {
    name: 'use-next-font',
    type: 'font-optimization',
    check: (content) => {
      const hasGoogleFonts = /fonts\.googleapis\.com|fonts\.gstatic\.com/.test(content);
      const hasNextFont = /@next\/font|next\/font/.test(content);
      return hasGoogleFonts && !hasNextFont;
    },
    recommendation: {
      type: 'font-optimization',
      priority: 'medium',
      title: 'next/font 사용',
      description: 'Google Fonts를 next/font로 변경하여 FOUT 제거',
      impact: 'CLS 개선, 폰트 로딩 최적화',
      implementation: `import { Inter } from 'next/font/google';

const inter = Inter({ subsets: ['latin'] });

export default function Layout({ children }) {
  return <div className={inter.className}>{children}</div>;
}`,
    },
  },

  // 5. Third-party 스크립트
  {
    name: 'use-next-script',
    type: 'third-party',
    check: (content) => /<script\s+src=/.test(content) && !content.includes('next/script'),
    recommendation: {
      type: 'third-party',
      priority: 'medium',
      title: 'next/script 사용',
      description: '외부 스크립트를 next/script로 최적화',
      impact: '페이지 로딩 차단 방지',
      implementation: `import Script from 'next/script';

<Script
  src="https://example.com/script.js"
  strategy="lazyOnload"
/>`,
    },
  },

  // 6. 메타데이터 최적화
  {
    name: 'use-metadata-api',
    type: 'caching',
    check: (content, filePath) => {
      const isPage = /app\/.*\/page\.(tsx?|jsx?)$/.test(filePath);
      const hasOldHead = /<Head>|import.*Head.*from.*next\/head/.test(content);
      return isPage && hasOldHead;
    },
    recommendation: {
      type: 'caching',
      priority: 'low',
      title: 'Metadata API 사용',
      description: 'next/head 대신 Metadata API 사용 (App Router)',
      impact: '정적 메타데이터 최적화',
      implementation: `export const metadata = {
  title: 'Page Title',
  description: 'Page description',
};`,
    },
  },
];

// ============================================
// Performance Optimizer Class
// ============================================

export class PerformanceOptimizer {
  private options: Required<OptimizerOptions>;

  constructor(options: OptimizerOptions = {}) {
    this.options = {
      analyzeBundles: options.analyzeBundles ?? false,
      autoApply: options.autoApply ?? false,
      dryRun: options.dryRun ?? true,
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * 프로젝트 분석 및 최적화
   */
  async optimize(projectPath: string): Promise<OptimizationResult> {
    this.options.onProgress('analyze', '프로젝트 분석 중...');

    const files = this.collectFiles(projectPath);
    const recommendations: Recommendation[] = [];
    const optimizations: AppliedOptimization[] = [];

    // 각 파일 분석
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf-8');
      const relativePath = path.relative(projectPath, file);

      for (const rule of OPTIMIZATION_RULES) {
        if (rule.check(content, relativePath)) {
          // 중복 제거
          if (!recommendations.some(r => r.title === rule.recommendation.title)) {
            recommendations.push({
              ...rule.recommendation,
              description: `${rule.recommendation.description}\n파일: ${relativePath}`,
            });
          }

          // 자동 수정 적용
          if (this.options.autoApply && rule.autoFix && !this.options.dryRun) {
            const fixed = rule.autoFix(content);
            if (fixed !== content) {
              fs.writeFileSync(file, fixed);
              optimizations.push({
                type: rule.type,
                file: relativePath,
                description: rule.recommendation.title,
              });
            }
          }
        }
      }
    }

    // 번들 분석 (옵션)
    let bundleAnalysis: BundleAnalysis | undefined;
    if (this.options.analyzeBundles) {
      bundleAnalysis = await this.analyzeBundles(projectPath);
    }

    // 점수 계산
    const score = this.calculateScore(recommendations, bundleAnalysis);

    this.options.onProgress('complete', `분석 완료. 점수: ${score}/100`);

    return {
      bundleAnalysis,
      recommendations: recommendations.sort((a, b) => {
        const priority = { high: 0, medium: 1, low: 2 };
        return priority[a.priority] - priority[b.priority];
      }),
      optimizations,
      score,
    };
  }

  /**
   * 번들 분석
   */
  private async analyzeBundles(projectPath: string): Promise<BundleAnalysis> {
    const nextDir = path.join(projectPath, '.next');
    const buildManifestPath = path.join(nextDir, 'build-manifest.json');

    if (!fs.existsSync(buildManifestPath)) {
      return {
        totalSize: 0,
        chunks: [],
        largeModules: [],
        duplicates: [],
      };
    }

    const manifest = JSON.parse(fs.readFileSync(buildManifestPath, 'utf-8'));
    const chunks: ChunkInfo[] = [];
    const LARGE_THRESHOLD = 100 * 1024; // 100KB

    // 청크 분석
    const staticDir = path.join(nextDir, 'static', 'chunks');
    if (fs.existsSync(staticDir)) {
      const chunkFiles = fs.readdirSync(staticDir).filter(f => f.endsWith('.js'));

      for (const file of chunkFiles) {
        const filePath = path.join(staticDir, file);
        const stats = fs.statSync(filePath);
        chunks.push({
          name: file,
          size: stats.size,
          modules: [],
          isLarge: stats.size > LARGE_THRESHOLD,
        });
      }
    }

    const totalSize = chunks.reduce((sum, c) => sum + c.size, 0);
    const largeModules = chunks.filter(c => c.isLarge).map(c => ({
      name: c.name,
      size: c.size,
      importedBy: [],
    }));

    return {
      totalSize,
      chunks,
      largeModules,
      duplicates: [],
    };
  }

  /**
   * 점수 계산
   */
  private calculateScore(
    recommendations: Recommendation[],
    bundleAnalysis?: BundleAnalysis
  ): number {
    let score = 100;

    // 권장사항별 감점
    for (const rec of recommendations) {
      switch (rec.priority) {
        case 'high':
          score -= 15;
          break;
        case 'medium':
          score -= 8;
          break;
        case 'low':
          score -= 3;
          break;
      }
    }

    // 큰 번들 감점
    if (bundleAnalysis) {
      const largeChunks = bundleAnalysis.chunks.filter(c => c.isLarge).length;
      score -= largeChunks * 5;
    }

    return Math.max(0, Math.min(100, score));
  }

  /**
   * 파일 수집
   */
  private collectFiles(dirPath: string): string[] {
    const files: string[] = [];

    const traverse = (currentPath: string) => {
      if (!fs.existsSync(currentPath)) return;

      const stat = fs.statSync(currentPath);
      if (stat.isDirectory()) {
        if (['node_modules', '.next', '.git', 'dist', 'build'].includes(path.basename(currentPath))) {
          return;
        }
        const entries = fs.readdirSync(currentPath);
        for (const entry of entries) {
          traverse(path.join(currentPath, entry));
        }
      } else if (stat.isFile()) {
        const ext = path.extname(currentPath);
        if (['.js', '.jsx', '.ts', '.tsx'].includes(ext)) {
          files.push(currentPath);
        }
      }
    };

    traverse(dirPath);
    return files;
  }
}

// ============================================
// next.config.js 최적화 생성
// ============================================

export function generateOptimizedNextConfig(): string {
  return `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // 이미지 최적화
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },

  // 번들 분석 (개발 시)
  // webpack: (config, { isServer }) => {
  //   if (process.env.ANALYZE === 'true') {
  //     const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');
  //     config.plugins.push(
  //       new BundleAnalyzerPlugin({
  //         analyzerMode: 'static',
  //         openAnalyzer: false,
  //       })
  //     );
  //   }
  //   return config;
  // },

  // 실험적 기능
  experimental: {
    optimizeCss: true,
  },

  // 헤더 최적화
  async headers() {
    return [
      {
        source: '/:all*(svg|jpg|png|webp|avif)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
`;
}

// ============================================
// Convenience Functions
// ============================================

export async function optimizeProject(
  projectPath: string,
  options?: OptimizerOptions
): Promise<OptimizationResult> {
  const optimizer = new PerformanceOptimizer(options);
  return optimizer.optimize(projectPath);
}

/**
 * 최적화 리포트 생성
 */
export function generateOptimizationReport(result: OptimizationResult): string {
  let report = `# 성능 최적화 리포트\n\n`;

  report += `## 점수: ${result.score}/100\n\n`;

  if (result.bundleAnalysis) {
    report += `## 번들 분석\n\n`;
    report += `- 총 크기: ${(result.bundleAnalysis.totalSize / 1024).toFixed(1)}KB\n`;
    report += `- 청크 수: ${result.bundleAnalysis.chunks.length}개\n`;
    report += `- 큰 청크: ${result.bundleAnalysis.largeModules.length}개\n\n`;
  }

  if (result.recommendations.length > 0) {
    report += `## 권장 사항 (${result.recommendations.length}개)\n\n`;

    const byPriority = {
      high: result.recommendations.filter(r => r.priority === 'high'),
      medium: result.recommendations.filter(r => r.priority === 'medium'),
      low: result.recommendations.filter(r => r.priority === 'low'),
    };

    if (byPriority.high.length > 0) {
      report += `### 높은 우선순위\n\n`;
      for (const rec of byPriority.high) {
        report += `#### ${rec.title}\n`;
        report += `${rec.description}\n\n`;
        report += `**효과:** ${rec.impact}\n\n`;
        if (rec.implementation) {
          report += `**구현:**\n\`\`\`javascript\n${rec.implementation}\n\`\`\`\n\n`;
        }
      }
    }

    if (byPriority.medium.length > 0) {
      report += `### 중간 우선순위\n\n`;
      for (const rec of byPriority.medium) {
        report += `- **${rec.title}**: ${rec.description}\n`;
      }
      report += '\n';
    }

    if (byPriority.low.length > 0) {
      report += `### 낮은 우선순위\n\n`;
      for (const rec of byPriority.low) {
        report += `- ${rec.title}\n`;
      }
    }
  }

  if (result.optimizations.length > 0) {
    report += `## 적용된 최적화 (${result.optimizations.length}개)\n\n`;
    for (const opt of result.optimizations) {
      report += `- ${opt.file}: ${opt.description}\n`;
    }
  }

  return report;
}
