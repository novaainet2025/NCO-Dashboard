#!/usr/bin/env ts-node
/**
 * 전체 마이그레이션 파이프라인
 * 
 * Framer/Webflow 다운로드 → Next.js 변환의 전체 프로세스 관리
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { glob } from 'glob';
import { HTMLToReactConverter } from './html-to-react-converter';
import { ncoClient } from '../../src/lib/nco-client';

interface MigrationOptions {
  preserveAnimations?: boolean;
  optimizeImages?: boolean;
  enableTypeScript?: boolean;
  useAppRouter?: boolean;
  tailwindConfig?: 'minimal' | 'full' | 'custom';
  outputDir?: string;
}

interface SiteAnalysis {
  taskId: string;
  sourceDir: string;
  structure: FileStructure;
  html: HTMLFile[];
  css: CSSFile[];
  js: JSFile[];
  assets: AssetFile[];
  originalSite: string;
}

interface FileStructure {
  htmlFiles: string[];
  cssFiles: string[];
  jsFiles: string[];
  imageFiles: string[];
  fontFiles: string[];
}

interface HTMLFile {
  path: string;
  name: string;
  size: number;
}

interface CSSFile {
  path: string;
  name: string;
  size: number;
}

interface JSFile {
  path: string;
  name: string;
  size: number;
}

interface AssetFile {
  path: string;
  name: string;
  type: 'image' | 'font' | 'other';
  size: number;
}

interface NextJSConversion {
  outputDir: string;
  components: any[];
  pages: string[];
  tailwindConfig: any;
  animations: any[];
  assets: AssetFile[];
}

interface MigrationResult {
  success: boolean;
  nextjsProject: string;
  validation?: any;
  checkpoints: string[];
  errors?: string[];
}

/**
 * 체크포인트 관리자
 */
class CheckpointManager {
  private taskId: string;
  private checkpoints: string[] = [];
  private checkpointDir: string;

  constructor(taskId: string) {
    this.taskId = taskId;
    this.checkpointDir = path.join(
      process.cwd(),
      '.nco-workspace',
      'migration-checkpoints',
      taskId
    );
  }

  async save(name: string): Promise<void> {
    this.checkpoints.push(name);
    const checkpointPath = path.join(this.checkpointDir, `${name}.json`);
    await fs.mkdir(path.dirname(checkpointPath), { recursive: true });
    await fs.writeFile(
      checkpointPath,
      JSON.stringify({ name, timestamp: Date.now() }, null, 2)
    );
  }

  getAll(): string[] {
    return [...this.checkpoints];
  }

  async recover(): Promise<any> {
    // 마지막 체크포인트에서 복구
    if (this.checkpoints.length === 0) return null;
    
    const lastCheckpoint = this.checkpoints[this.checkpoints.length - 1];
    const checkpointPath = path.join(this.checkpointDir, `${lastCheckpoint}.json`);
    
    try {
      const data = await fs.readFile(checkpointPath, 'utf-8');
      return JSON.parse(data);
    } catch {
      return null;
    }
  }
}

/**
 * 전체 마이그레이션 파이프라인
 */
export class MigrationPipeline {
  private readonly DOWNLOADS_DIR = path.join(process.cwd(), 'downloads');

  /**
   * 마이그레이션 실행
   */
  async migrate(
    downloadTaskId: string,
    options: MigrationOptions = {}
  ): Promise<MigrationResult> {
    const checkpoint = new CheckpointManager(downloadTaskId);
    const errors: string[] = [];

    try {
      console.log(`🚀 Starting migration for task: ${downloadTaskId}`);

      // Phase 1: 분석
      console.log('📊 Phase 1: Analyzing downloaded site...');
      checkpoint.save('phase1-analysis');
      const analysis = await this.analyzeDownloadedSite(downloadTaskId);
      console.log(`✅ Found ${analysis.html.length} HTML files, ${analysis.css.length} CSS files`);

      // Phase 2: 변환
      console.log('🔄 Phase 2: Converting to Next.js...');
      checkpoint.save('phase2-conversion');
      const conversion = await this.convertToNextJS(analysis, options);
      console.log(`✅ Created Next.js project at: ${conversion.outputDir}`);

      // Phase 3: 최적화
      console.log('⚡ Phase 3: Optimizing...');
      checkpoint.save('phase3-optimization');
      const optimized = await this.optimizeNextJS(conversion, options);
      console.log('✅ Optimization complete');

      // Phase 4: 검증 (간단한 파일 존재 확인)
      console.log('✅ Phase 4: Validating...');
      checkpoint.save('phase4-validation');
      const validation = await this.validateBasic(optimized);
      
      if (!validation.passed) {
        console.log('⚠️  Validation issues found, attempting AI fix...');
        checkpoint.save('phase5-ai-fix');
        const fixed = await this.aiAutoFix(validation, optimized);
        
        // 재검증
        const revalidation = await this.validateBasic(fixed);
        
        if (revalidation.passed) {
          return {
            success: true,
            nextjsProject: fixed.outputDir,
            validation: revalidation,
            checkpoints: checkpoint.getAll(),
          };
        } else {
          errors.push(...revalidation.errors || []);
        }
      }

      return {
        success: validation.passed,
        nextjsProject: optimized.outputDir,
        validation,
        checkpoints: checkpoint.getAll(),
        errors: errors.length > 0 ? errors : undefined,
      };

    } catch (error: any) {
      console.error('❌ Migration failed:', error);
      errors.push(error.message);

      // 에러를 AI에게 보고
      await this.reportErrorToAI(error, await checkpoint.recover());

      return {
        success: false,
        nextjsProject: '',
        checkpoints: checkpoint.getAll(),
        errors,
      };
    }
  }

  /**
   * 다운로드된 사이트 분석
   */
  private async analyzeDownloadedSite(taskId: string): Promise<SiteAnalysis> {
    const taskDir = path.join(this.DOWNLOADS_DIR, taskId);

    // 디렉토리 존재 확인
    try {
      await fs.access(taskDir);
    } catch {
      throw new Error(`Download directory not found: ${taskDir}`);
    }

    // 파일 구조 분석
    const htmlFiles = await glob('**/*.html', { cwd: taskDir });
    const cssFiles = await glob('**/*.css', { cwd: taskDir });
    const jsFiles = await glob('**/*.js', { cwd: taskDir });
    const imageFiles = await glob('**/*.{png,jpg,jpeg,webp,svg,gif}', { cwd: taskDir });
    const fontFiles = await glob('**/*.{woff,woff2,ttf,otf}', { cwd: taskDir });

    // HTML 파일 상세 분석
    const htmlAnalysis = await Promise.all(
      htmlFiles.map(async (file) => {
        const fullPath = path.join(taskDir, file);
        const stats = await fs.stat(fullPath);
        return {
          path: fullPath,
          name: file,
          size: stats.size,
        };
      })
    );

    // CSS 파일 분석
    const cssAnalysis = await Promise.all(
      cssFiles.map(async (file) => {
        const fullPath = path.join(taskDir, file);
        const stats = await fs.stat(fullPath);
        return {
          path: fullPath,
          name: file,
          size: stats.size,
        };
      })
    );

    // JS 파일 분석
    const jsAnalysis = await Promise.all(
      jsFiles.map(async (file) => {
        const fullPath = path.join(taskDir, file);
        const stats = await fs.stat(fullPath);
        return {
          path: fullPath,
          name: file,
          size: stats.size,
        };
      })
    );

    // 에셋 분석
    const assets: AssetFile[] = [
      ...imageFiles.map(file => ({
        path: path.join(taskDir, file),
        name: file,
        type: 'image' as const,
        size: 0, // 나중에 계산
      })),
      ...fontFiles.map(file => ({
        path: path.join(taskDir, file),
        name: file,
        type: 'font' as const,
        size: 0,
      })),
    ];

    // 에셋 크기 계산
    for (const asset of assets) {
      try {
        const stats = await fs.stat(asset.path);
        asset.size = stats.size;
      } catch {
        // 파일이 없으면 스킵
      }
    }

    return {
      taskId,
      sourceDir: taskDir,
      structure: {
        htmlFiles,
        cssFiles,
        jsFiles,
        imageFiles,
        fontFiles,
      },
      html: htmlAnalysis,
      css: cssAnalysis,
      js: jsAnalysis,
      assets,
      originalSite: this.getOriginalURL(taskId),
    };
  }

  /**
   * Next.js로 변환
   */
  private async convertToNextJS(
    analysis: SiteAnalysis,
    options: MigrationOptions
  ): Promise<NextJSConversion> {
    const outputDir = options.outputDir || path.join(
      process.cwd(),
      'migrations',
      `nextjs-${analysis.taskId}-${Date.now()}`
    );

    // 출력 디렉토리 생성
    await fs.mkdir(outputDir, { recursive: true });

    // Next.js 프로젝트 초기화
    await this.initNextJSProject(outputDir, options);

    // HTML → React 컴포넌트 변환
    const htmlConverter = new HTMLToReactConverter({
      taskId: analysis.taskId,
      sourceDir: analysis.sourceDir,
      outputDir,
      componentMap: new Map(),
      styleMap: new Map(),
    });

    const components: any[] = [];
    for (const htmlFile of analysis.html) {
      try {
        const converted = await htmlConverter.convertFile(htmlFile.path);
        components.push(...converted);
      } catch (error) {
        console.error(`Failed to convert ${htmlFile.name}:`, error);
      }
    }

    // 컴포넌트 파일 저장
    const componentsDir = path.join(outputDir, 'src', 'components');
    await fs.mkdir(componentsDir, { recursive: true });

    for (const component of components) {
      const componentPath = path.join(componentsDir, `${component.name}.tsx`);
      await fs.writeFile(componentPath, component.code, 'utf-8');
    }

    // 페이지 생성 (간단한 구조)
    const pages: string[] = [];
    for (const htmlFile of analysis.html) {
      const pageName = path.basename(htmlFile.name, '.html');
      pages.push(pageName);
    }

    return {
      outputDir,
      components,
      pages,
      tailwindConfig: {},
      animations: [],
      assets: analysis.assets,
    };
  }

  /**
   * Next.js 프로젝트 초기화
   */
  private async initNextJSProject(
    outputDir: string,
    options: MigrationOptions
  ): Promise<void> {
    // package.json 생성
    const packageJson = {
      name: `migrated-nextjs-${Date.now()}`,
      version: '0.1.0',
      private: true,
      scripts: {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
        lint: 'next lint',
      },
      dependencies: {
        react: '^19.0.0',
        'react-dom': '^19.0.0',
        next: '^15.0.0',
        'framer-motion': '^11.0.0',
      },
      devDependencies: {
        '@types/node': '^20.0.0',
        '@types/react': '^19.0.0',
        '@types/react-dom': '^19.0.0',
        typescript: '^5.9.0',
        tailwindcss: '^3.4.0',
        autoprefixer: '^10.4.0',
        postcss: '^8.4.0',
      },
    };

    await fs.writeFile(
      path.join(outputDir, 'package.json'),
      JSON.stringify(packageJson, null, 2),
      'utf-8'
    );

    // tsconfig.json 생성
    const tsconfig = {
      compilerOptions: {
        target: 'ES2020',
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
          '@/*': ['./src/*'],
        },
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules'],
    };

    await fs.writeFile(
      path.join(outputDir, 'tsconfig.json'),
      JSON.stringify(tsconfig, null, 2),
      'utf-8'
    );

    // 기본 디렉토리 구조 생성
    await fs.mkdir(path.join(outputDir, 'src', 'app'), { recursive: true });
    await fs.mkdir(path.join(outputDir, 'src', 'components'), { recursive: true });
    await fs.mkdir(path.join(outputDir, 'public'), { recursive: true });
  }

  /**
   * Next.js 프로젝트 최적화
   */
  private async optimizeNextJS(
    conversion: NextJSConversion,
    options: MigrationOptions
  ): Promise<NextJSConversion> {
    // 이미지 최적화 (옵션)
    if (options.optimizeImages) {
      // TODO: 이미지 최적화 로직
    }

    return conversion;
  }

  /**
   * 기본 검증
   */
  private async validateBasic(
    conversion: NextJSConversion
  ): Promise<{ passed: boolean; errors?: string[] }> {
    const errors: string[] = [];

    // 필수 파일 존재 확인
    const requiredFiles = [
      'package.json',
      'tsconfig.json',
      'src/app',
    ];

    for (const file of requiredFiles) {
      const filePath = path.join(conversion.outputDir, file);
      try {
        await fs.access(filePath);
      } catch {
        errors.push(`Required file/directory missing: ${file}`);
      }
    }

    // 컴포넌트 파일 확인
    if (conversion.components.length === 0) {
      errors.push('No components generated');
    }

    return {
      passed: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
    };
  }

  /**
   * AI 자동 수정
   */
  private async aiAutoFix(
    validation: { passed: boolean; errors?: string[] },
    conversion: NextJSConversion
  ): Promise<NextJSConversion> {
    if (!validation.errors || validation.errors.length === 0) {
      return conversion;
    }

    const prompt = `다음 Next.js 마이그레이션 문제를 해결해주세요:

문제:
${validation.errors.join('\n')}

프로젝트 경로: ${conversion.outputDir}

각 문제를 해결하는 코드를 제공해주세요.`;

    try {
      const result = await ncoClient.submitTask({
        ai: 'claude-code',
        prompt,
        task_name: 'Fix migration issues',
        metadata: {
          source: 'Migration Pipeline',
        },
      });

      const taskResult = await ncoClient.waitForTask(result.taskId, 'claude-code');
      
      if (taskResult.status === 'completed' && taskResult.result?.response) {
        console.log('AI fix suggestions:', taskResult.result.response);
        // TODO: AI 제안을 실제로 적용하는 로직
      }
    } catch (error) {
      console.error('AI fix failed:', error);
    }

    return conversion;
  }

  /**
   * 에러를 AI에게 보고
   */
  private async reportErrorToAI(error: any, checkpoint: any): Promise<void> {
    const prompt = `마이그레이션 파이프라인에서 에러가 발생했습니다:

에러 메시지: ${error.message}
스택 트레이스: ${error.stack}

체크포인트: ${JSON.stringify(checkpoint, null, 2)}

이 에러의 원인을 분석하고 해결 방법을 제시해주세요.`;

    try {
      await ncoClient.submitTask({
        ai: 'gemini',
        prompt,
        task_name: 'Analyze migration error',
        metadata: {
          source: 'Migration Pipeline',
        },
      });
    } catch {
      // 에러 보고 실패는 무시
    }
  }

  /**
   * 원본 URL 가져오기
   */
  private getOriginalURL(taskId: string): string {
    // TODO: 다운로드 태스크에서 URL 가져오기
    return `https://example.com`;
  }
}

// CLI 실행
if (require.main === module) {
  const [taskId, ...optionsArgs] = process.argv.slice(2);

  if (!taskId) {
    console.error('Usage: migration-pipeline.ts <download-task-id> [options]');
    process.exit(1);
  }

  const options: MigrationOptions = {};
  // 간단한 옵션 파싱
  optionsArgs.forEach(arg => {
    if (arg === '--preserve-animations') options.preserveAnimations = true;
    if (arg === '--optimize-images') options.optimizeImages = true;
    if (arg === '--typescript') options.enableTypeScript = true;
    if (arg === '--app-router') options.useAppRouter = true;
  });

  const pipeline = new MigrationPipeline();
  
  pipeline.migrate(taskId, options)
    .then(result => {
      if (result.success) {
        console.log(`\n✅ Migration completed successfully!`);
        console.log(`Next.js project: ${result.nextjsProject}`);
      } else {
        console.error(`\n❌ Migration failed`);
        if (result.errors) {
          result.errors.forEach(error => console.error(`  - ${error}`));
        }
        process.exit(1);
      }
    })
    .catch(error => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}
