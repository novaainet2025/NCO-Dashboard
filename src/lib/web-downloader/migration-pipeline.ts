/**
 * Migration Pipeline - Framer/Webflow to Next.js 99% Coverage
 *
 * 전체 마이그레이션 파이프라인 통합
 * - 다운로드 → 분석 → 변환 → 검증
 */

import * as path from 'path';
import * as fs from 'fs/promises';
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'fs';

// Internal imports
import {
  extractAnimationData,
  generateInitialCSS,
  generateAnimationRuntime,
  generateCSSKeyframes,
  prepareAnimationInjection,
  type ExtractedAnimationData,
  type AnimationInjectionResult,
} from './animation-runtime';

import {
  convertHTMLToJSX,
  extractAndConvertBody,
  parseStyleString,
  type JSXConvertOptions,
  type ConversionResult,
} from './jsx-converter';

import {
  processCSS,
  cleanupFramerCSS,
  balanceBraces,
  validateCSS,
  type CSSProcessResult,
} from './css-brace-balancer';

import { systemLogger } from '../logger';
// ============================================
// Types
// ============================================

export interface MigrationOptions {
  /** 프로젝트 이름 */
  projectName: string;
  /** 소스 HTML 경로 */
  sourceHtml: string;
  /** 출력 디렉토리 */
  outputDir: string;
  /** TypeScript 사용 */
  typescript?: boolean;
  /** App Router 사용 (vs Pages Router) */
  appRouter?: boolean;
  /** 이미지 최적화 */
  optimizeImages?: boolean;
  /** 폰트 최적화 */
  optimizeFonts?: boolean;
  /** 애니메이션 보존 */
  preserveAnimations?: boolean;
  /** 디버그 모드 */
  debug?: boolean;
  /** 기존 썸네일 경로 */
  thumbnailPath?: string;
}

export interface MigrationResult {
  /** 성공 여부 */
  success: boolean;
  /** 출력 디렉토리 */
  outputDir: string;
  /** 생성된 파일 목록 */
  generatedFiles: string[];
  /** 변환 통계 */
  stats: MigrationStats;
  /** 경고 목록 */
  warnings: string[];
  /** 에러 목록 */
  errors: string[];
  /** 소요 시간 (ms) */
  duration: number;
}

export interface MigrationStats {
  /** JSX 변환 통계 */
  jsx: ConversionResult['stats'];
  /** CSS 처리 통계 */
  css: {
    originalSize: number;
    processedSize: number;
    removedRules: number;
    bracesFixes: number;
  };
  /** 애니메이션 통계 */
  animations: {
    appearElements: number;
    gsapTimelines: number;
    hasLenis: boolean;
  };
  /** 에셋 통계 */
  assets: {
    images: number;
    fonts: number;
    scripts: number;
  };
}

export interface MigrationProgress {
  stage: MigrationStage;
  progress: number;
  message: string;
}

export type MigrationStage =
  | 'init'
  | 'analyze'
  | 'extract-html'
  | 'convert-jsx'
  | 'process-css'
  | 'process-animations'
  | 'generate-files'
  | 'validate'
  | 'complete';

// ============================================
// Migration Pipeline Class
// ============================================

export class MigrationPipeline {
  private options: Required<MigrationOptions>;
  private progress: MigrationProgress = {
    stage: 'init',
    progress: 0,
    message: 'Initializing...',
  };
  private onProgress?: (progress: MigrationProgress) => void;

  constructor(
    options: MigrationOptions,
    onProgress?: (progress: MigrationProgress) => void
  ) {
    this.options = {
      typescript: true,
      appRouter: true,
      optimizeImages: true,
      optimizeFonts: true,
      preserveAnimations: true,
      debug: false,
      thumbnailPath: '',
      ...options,
    };
    this.onProgress = onProgress;
  }

  private updateProgress(
    stage: MigrationStage,
    progress: number,
    message: string
  ): void {
    this.progress = { stage, progress, message };
    this.onProgress?.(this.progress);
    if (this.options.debug) {
      systemLogger.info(`[Migration] ${stage}: ${progress}% - ${message}`);
    }
  }

  /**
   * 마이그레이션 실행
   */
  async run(): Promise<MigrationResult> {
    const startTime = Date.now();
    const generatedFiles: string[] = [];
    const warnings: string[] = [];
    const errors: string[] = [];

    const stats: MigrationStats = {
      jsx: {
        totalElements: 0,
        classToClassName: 0,
        styleStringToObject: 0,
        eventHandlers: 0,
        svgAttributes: 0,
        commentsConverted: 0,
        booleanAttributes: 0,
      },
      css: {
        originalSize: 0,
        processedSize: 0,
        removedRules: 0,
        bracesFixes: 0,
      },
      animations: {
        appearElements: 0,
        gsapTimelines: 0,
        hasLenis: false,
      },
      assets: {
        images: 0,
        fonts: 0,
        scripts: 0,
      },
    };

    try {
      // 1. 초기화
      this.updateProgress('init', 5, 'Creating output directory...');
      await this.ensureOutputDir();

      // 2. HTML 분석
      this.updateProgress('analyze', 10, 'Analyzing source HTML...');
      const html = await this.readSourceHtml();
      if (!html) {
        throw new Error('Failed to read source HTML');
      }

      // 3. 애니메이션 데이터 추출
      this.updateProgress('extract-html', 20, 'Extracting animation data...');
      const animationData = extractAnimationData(html);
      stats.animations.appearElements = animationData.appearElements.length;
      stats.animations.gsapTimelines = animationData.gsapTimelines.length;
      stats.animations.hasLenis = animationData.lenisConfig !== null;

      // 4. JSX 변환
      this.updateProgress('convert-jsx', 40, 'Converting HTML to JSX...');
      const jsxResult = await this.convertToJSX(html);
      stats.jsx = jsxResult.stats;
      warnings.push(...jsxResult.warnings);
      errors.push(...jsxResult.errors);

      // 5. CSS 처리
      this.updateProgress('process-css', 60, 'Processing CSS...');
      const cssResult = await this.processStyles(html);
      stats.css = {
        originalSize: html.length,
        processedSize: cssResult.css.length,
        removedRules: cssResult.cleanupResult.removedRules,
        bracesFixes: cssResult.balanceResult.addedBraces + cssResult.balanceResult.removedBraces,
      };
      warnings.push(...cssResult.balanceResult.warnings);
      warnings.push(...cssResult.validationResult.warnings);

      // 6. 애니메이션 처리
      this.updateProgress('process-animations', 70, 'Generating animation runtime...');
      const animationResult = this.options.preserveAnimations
        ? prepareAnimationInjection(html)
        : null;

      // 7. 파일 생성
      this.updateProgress('generate-files', 80, 'Generating Next.js files...');
      const files = await this.generateNextJSFiles(
        jsxResult,
        cssResult,
        animationResult,
        animationData
      );
      generatedFiles.push(...files);

      // 8. package.json 생성
      this.updateProgress('generate-files', 90, 'Generating package.json...');
      const packageJsonPath = await this.generatePackageJson();
      generatedFiles.push(packageJsonPath);

      // 9. 설정 파일 생성
      const configFiles = await this.generateConfigFiles();
      generatedFiles.push(...configFiles);

      // 10. 검증
      this.updateProgress('validate', 95, 'Validating output...');
      const validationErrors = await this.validateOutput();
      errors.push(...validationErrors);

      // 완료
      this.updateProgress('complete', 100, 'Migration complete!');

      return {
        success: errors.length === 0,
        outputDir: this.options.outputDir,
        generatedFiles,
        stats,
        warnings,
        errors,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      errors.push(String(error));
      return {
        success: false,
        outputDir: this.options.outputDir,
        generatedFiles,
        stats,
        warnings,
        errors,
        duration: Date.now() - startTime,
      };
    }
  }

  // ============================================
  // Private Methods
  // ============================================

  private async ensureOutputDir(): Promise<void> {
    const dirs = [
      this.options.outputDir,
      path.join(this.options.outputDir, 'app'),
      path.join(this.options.outputDir, 'public'),
      path.join(this.options.outputDir, 'public', 'js'),
      path.join(this.options.outputDir, 'public', 'images'),
      path.join(this.options.outputDir, 'public', 'fonts'),
      path.join(this.options.outputDir, 'public', 'static'),
    ];

    for (const dir of dirs) {
      if (!existsSync(dir)) {
        mkdirSync(dir, { recursive: true });
      }
    }
  }

  private async readSourceHtml(): Promise<string | null> {
    try {
      if (existsSync(this.options.sourceHtml)) {
        return readFileSync(this.options.sourceHtml, 'utf-8');
      }
      return null;
    } catch {
      return null;
    }
  }

  private async convertToJSX(html: string): Promise<ConversionResult> {
    const options: JSXConvertOptions = {
      componentName: 'Page',
      typescript: this.options.typescript,
      useClient: true,
      optimizeImages: this.options.optimizeImages,
      optimizeFonts: this.options.optimizeFonts,
      debug: this.options.debug,
    };

    return extractAndConvertBody(html, options);
  }

  private async processStyles(html: string): Promise<CSSProcessResult> {
    // HTML에서 모든 style 태그 추출
    const styleMatches = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || [];
    let allCSS = '';

    for (const match of styleMatches) {
      const content = match.replace(/<style[^>]*>|<\/style>/gi, '');
      allCSS += content + '\n';
    }

    // CSS 처리
    return processCSS(allCSS, {
      balance: true,
      cleanup: true,
      validate: true,
    });
  }

  private async generateNextJSFiles(
    jsxResult: ConversionResult,
    cssResult: CSSProcessResult,
    animationResult: AnimationInjectionResult | null,
    animationData: ExtractedAnimationData
  ): Promise<string[]> {
    const files: string[] = [];
    const ext = this.options.typescript ? 'tsx' : 'jsx';

    // 1. layout.tsx
    const layoutPath = path.join(this.options.outputDir, 'app', `layout.${ext}`);
    const layoutContent = this.generateLayout(animationResult);
    writeFileSync(layoutPath, layoutContent);
    files.push(layoutPath);

    // 2. page.tsx
    const pagePath = path.join(this.options.outputDir, 'app', `page.${ext}`);
    writeFileSync(pagePath, jsxResult.code);
    files.push(pagePath);

    // 3. globals.css
    const globalsPath = path.join(this.options.outputDir, 'app', 'globals.css');
    let globalsCss = cssResult.css;

    // 애니메이션 초기 CSS 추가
    if (animationResult) {
      globalsCss = animationResult.initialCSS + '\n\n' + globalsCss;
    }

    writeFileSync(globalsPath, globalsCss);
    files.push(globalsPath);

    // 4. 애니메이션 런타임 스크립트
    if (animationResult?.hasAnimations) {
      const runtimePath = path.join(
        this.options.outputDir,
        'public',
        'js',
        'animation-runtime.js'
      );
      writeFileSync(runtimePath, animationResult.runtimeScript);
      files.push(runtimePath);

      // CSS fallback
      if (animationResult.fallbackCSS) {
        const fallbackPath = path.join(
          this.options.outputDir,
          'public',
          'css',
          'animation-fallback.css'
        );
        if (!existsSync(path.dirname(fallbackPath))) {
          mkdirSync(path.dirname(fallbackPath), { recursive: true });
        }
        writeFileSync(fallbackPath, animationResult.fallbackCSS);
        files.push(fallbackPath);
      }
    }

    // 5. 원본 HTML을 static에 복사 (폴백용)
    const staticHtmlPath = path.join(
      this.options.outputDir,
      'public',
      'static',
      'index.html'
    );
    if (existsSync(this.options.sourceHtml)) {
      const sourceContent = readFileSync(this.options.sourceHtml, 'utf-8');
      writeFileSync(staticHtmlPath, sourceContent);
      files.push(staticHtmlPath);
    }

    return files;
  }

  private generateLayout(animationResult: AnimationInjectionResult | null): string {
    const hasAnimations = animationResult?.hasAnimations ?? false;
    const ext = this.options.typescript ? 'tsx' : 'jsx';

    const typeAnnotation = this.options.typescript
      ? `
  children,
}: {
  children: React.ReactNode;
})`
      : `
  children,
})`;

    const scriptImport = hasAnimations
      ? "import Script from 'next/script';\n"
      : '';

    const scriptComponent = hasAnimations
      ? `
        <Script
          id="animation-runtime"
          src="/js/animation-runtime.js"
          strategy="afterInteractive"
        />`
      : '';

    return `import type { Metadata } from 'next';
${scriptImport}import './globals.css';

export const metadata: Metadata = {
  title: '${this.options.projectName}',
  description: 'Migrated from Framer/Webflow by NCO',
  openGraph: {
    title: '${this.options.projectName}',
    description: 'Migrated from Framer/Webflow by NCO',
    images: ['/images/og-image.png'],
  },
};

export default function RootLayout({${typeAnnotation} {
  return (
    <html lang="ko">
      <body style={{ margin: 0, padding: 0 }}>
        {children}${scriptComponent}
      </body>
    </html>
  );
}
`;
  }

  private async generatePackageJson(): Promise<string> {
    const packageJson = {
      name: this.options.projectName.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
      version: '1.0.0',
      private: true,
      scripts: {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
        lint: 'next lint',
      },
      dependencies: {
        next: '^14.2.0',
        react: '^18.3.0',
        'react-dom': '^18.3.0',
      },
      devDependencies: {
        ...(this.options.typescript
          ? {
              typescript: '^5.0.0',
              '@types/node': '^20.0.0',
              '@types/react': '^18.0.0',
              '@types/react-dom': '^18.0.0',
            }
          : {}),
        autoprefixer: '^10.4.0',
        postcss: '^8.4.0',
      },
    };

    const packageJsonPath = path.join(this.options.outputDir, 'package.json');
    writeFileSync(packageJsonPath, JSON.stringify(packageJson, null, 2));
    return packageJsonPath;
  }

  private async generateConfigFiles(): Promise<string[]> {
    const files: string[] = [];

    // next.config.js
    const nextConfigPath = path.join(this.options.outputDir, 'next.config.js');
    const nextConfig = `/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  images: {
    unoptimized: true,
    domains: ['framerusercontent.com', 'images.unsplash.com'],
  },
  experimental: {
    largePageDataBytes: 512 * 1000,
  },
};

module.exports = nextConfig;
`;
    writeFileSync(nextConfigPath, nextConfig);
    files.push(nextConfigPath);

    // postcss.config.js
    const postcssPath = path.join(this.options.outputDir, 'postcss.config.js');
    const postcssConfig = `module.exports = {
  plugins: {
    autoprefixer: {},
  },
};
`;
    writeFileSync(postcssPath, postcssConfig);
    files.push(postcssPath);

    // tsconfig.json (if TypeScript)
    if (this.options.typescript) {
      const tsconfigPath = path.join(this.options.outputDir, 'tsconfig.json');
      const tsconfig = {
        compilerOptions: {
          target: 'ES2017',
          lib: ['dom', 'dom.iterable', 'esnext'],
          allowJs: true,
          skipLibCheck: true,
          strict: true,
          noEmit: true,
          esModuleInterop: true,
          module: 'esnext',
          moduleResolution: 'bundler',
          resolveJsonModule: true,
          isolatedModules: true,
          jsx: 'preserve',
          incremental: true,
          plugins: [{ name: 'next' }],
          paths: {
            '@/*': ['./*'],
          },
        },
        include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
        exclude: ['node_modules'],
      };
      writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2));
      files.push(tsconfigPath);
    }

    return files;
  }

  private async validateOutput(): Promise<string[]> {
    const errors: string[] = [];

    // 필수 파일 확인
    const requiredFiles = [
      'app/layout.tsx',
      'app/page.tsx',
      'app/globals.css',
      'package.json',
      'next.config.js',
    ].map(f => path.join(this.options.outputDir, f.replace('.tsx', this.options.typescript ? '.tsx' : '.jsx')));

    for (const file of requiredFiles) {
      if (!existsSync(file)) {
        errors.push(`Missing required file: ${file}`);
      }
    }

    return errors;
  }
}

// ============================================
// Convenience Functions
// ============================================

/**
 * 빠른 마이그레이션 실행
 */
export async function migrate(
  sourceHtml: string,
  outputDir: string,
  options: Partial<MigrationOptions> = {}
): Promise<MigrationResult> {
  const pipeline = new MigrationPipeline({
    projectName: path.basename(outputDir),
    sourceHtml,
    outputDir,
    ...options,
  });

  return pipeline.run();
}

/**
 * HTML 문자열에서 직접 마이그레이션
 */
export async function migrateFromString(
  html: string,
  outputDir: string,
  options: Partial<MigrationOptions> = {}
): Promise<MigrationResult> {
  // 임시 파일 생성
  const tempDir = path.join(outputDir, '.temp');
  if (!existsSync(tempDir)) {
    mkdirSync(tempDir, { recursive: true });
  }

  const tempHtmlPath = path.join(tempDir, 'source.html');
  writeFileSync(tempHtmlPath, html);

  const result = await migrate(tempHtmlPath, outputDir, options);

  // 임시 파일 정리
  try {
    await fs.rm(tempDir, { recursive: true });
  } catch {
    // ignore cleanup errors
  }

  return result;
}

// ============================================
// Export
// ============================================

// MigrationPipeline is already exported at class declaration
// MigrationStage is exported as a type alias above
