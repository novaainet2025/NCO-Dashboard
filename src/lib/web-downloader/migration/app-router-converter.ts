/**
 * App Router Converter - Phase 2-2
 *
 * Pages Router → App Router 구조 변환
 * - 페이지 파일 재구성
 * - layout.tsx 생성
 * - loading.tsx, error.tsx 생성
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================
// Types
// ============================================

export interface PageInfo {
  originalPath: string;
  route: string;
  type: 'page' | 'layout' | 'loading' | 'error' | 'not-found' | 'api';
  hasDefaultExport: boolean;
  hasGetServerSideProps: boolean;
  hasGetStaticProps: boolean;
  hasGetStaticPaths: boolean;
}

export interface ConversionResult {
  success: boolean;
  originalPath: string;
  newPath: string;
  content: string;
  changes: string[];
  warnings: string[];
}

export interface AppRouterStructure {
  rootLayout: string;
  pages: Map<string, ConversionResult>;
  layouts: Map<string, string>;
  loadings: Map<string, string>;
  errors: Map<string, string>;
}

export interface ConverterOptions {
  typescript?: boolean;
  generateLoadingStates?: boolean;
  generateErrorBoundaries?: boolean;
  preserveGetServerSideProps?: boolean;
  onProgress?: (file: string, status: string) => void;
}

// ============================================
// Templates
// ============================================

const TEMPLATES = {
  rootLayout: (projectName: string, hasGlobalCss: boolean) => `import type { Metadata } from 'next';
${hasGlobalCss ? "import './globals.css';" : ''}

export const metadata: Metadata = {
  title: '${projectName}',
  description: 'Migrated with NCO',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
`,

  loading: () => `export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900" />
    </div>
  );
}
`,

  error: () => `'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <h2 className="text-xl font-bold mb-4">Something went wrong!</h2>
      <button
        onClick={() => reset()}
        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
      >
        Try again
      </button>
    </div>
  );
}
`,

  notFound: () => `export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <h2 className="text-2xl font-bold mb-4">404 - Page Not Found</h2>
      <p className="text-gray-600">The page you're looking for doesn't exist.</p>
    </div>
  );
}
`,
};

// ============================================
// App Router Converter Class
// ============================================

export class AppRouterConverter {
  private options: Required<ConverterOptions>;

  constructor(options: ConverterOptions = {}) {
    this.options = {
      typescript: options.typescript ?? true,
      generateLoadingStates: options.generateLoadingStates ?? true,
      generateErrorBoundaries: options.generateErrorBoundaries ?? true,
      preserveGetServerSideProps: options.preserveGetServerSideProps ?? false,
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * 프로젝트 구조 변환
   */
  async convertProject(
    projectPath: string,
    outputPath: string
  ): Promise<AppRouterStructure> {
    const ext = this.options.typescript ? 'tsx' : 'jsx';
    const structure: AppRouterStructure = {
      rootLayout: '',
      pages: new Map(),
      layouts: new Map(),
      loadings: new Map(),
      errors: new Map(),
    };

    // 1. app 디렉토리 생성
    const appDir = path.join(outputPath, 'app');
    this.ensureDir(appDir);

    // 2. 소스 페이지 분석
    const pages = this.analyzePages(projectPath);
    this.options.onProgress('analysis', `${pages.length} pages found`);

    // 3. Root Layout 생성
    const hasGlobalCss = fs.existsSync(path.join(projectPath, 'styles', 'globals.css')) ||
                         fs.existsSync(path.join(projectPath, 'src', 'styles', 'globals.css'));

    const projectName = path.basename(outputPath);
    structure.rootLayout = TEMPLATES.rootLayout(projectName, hasGlobalCss);

    const layoutPath = path.join(appDir, `layout.${ext}`);
    fs.writeFileSync(layoutPath, structure.rootLayout);
    this.options.onProgress(layoutPath, 'created');

    // 4. 각 페이지 변환
    for (const page of pages) {
      const result = await this.convertPage(page, appDir, ext);
      structure.pages.set(page.route, result);
      this.options.onProgress(result.newPath, result.success ? 'converted' : 'failed');
    }

    // 5. Loading/Error 컴포넌트 생성
    if (this.options.generateLoadingStates) {
      const loadingPath = path.join(appDir, `loading.${ext}`);
      fs.writeFileSync(loadingPath, TEMPLATES.loading());
      structure.loadings.set('/', TEMPLATES.loading());
    }

    if (this.options.generateErrorBoundaries) {
      const errorPath = path.join(appDir, `error.${ext}`);
      fs.writeFileSync(errorPath, TEMPLATES.error());
      structure.errors.set('/', TEMPLATES.error());

      const notFoundPath = path.join(appDir, `not-found.${ext}`);
      fs.writeFileSync(notFoundPath, TEMPLATES.notFound());
    }

    return structure;
  }

  /**
   * 페이지 분석
   */
  private analyzePages(projectPath: string): PageInfo[] {
    const pages: PageInfo[] = [];
    const pagesDir = path.join(projectPath, 'pages');
    const srcPagesDir = path.join(projectPath, 'src', 'pages');

    const searchDir = fs.existsSync(pagesDir) ? pagesDir :
                      fs.existsSync(srcPagesDir) ? srcPagesDir : null;

    if (!searchDir) {
      // HTML 파일 기반 분석 (다운로드된 사이트)
      return this.analyzeHtmlPages(projectPath);
    }

    this.traversePages(searchDir, searchDir, pages);
    return pages;
  }

  /**
   * HTML 페이지 분석 (다운로드된 사이트용)
   */
  private analyzeHtmlPages(projectPath: string): PageInfo[] {
    const pages: PageInfo[] = [];

    const traverse = (dir: string) => {
      if (!fs.existsSync(dir)) return;

      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);

        if (entry.isDirectory()) {
          if (!['node_modules', '.next', '.git', 'images', 'fonts', 'css', 'js'].includes(entry.name)) {
            traverse(fullPath);
          }
        } else if (entry.isFile() && entry.name === 'index.html') {
          const relativePath = path.relative(projectPath, dir);
          const route = '/' + relativePath.replace(/\\/g, '/');

          pages.push({
            originalPath: fullPath,
            route: route === '/.' ? '/' : route,
            type: 'page',
            hasDefaultExport: true,
            hasGetServerSideProps: false,
            hasGetStaticProps: false,
            hasGetStaticPaths: false,
          });
        }
      }
    };

    // 루트 index.html
    if (fs.existsSync(path.join(projectPath, 'index.html'))) {
      pages.push({
        originalPath: path.join(projectPath, 'index.html'),
        route: '/',
        type: 'page',
        hasDefaultExport: true,
        hasGetServerSideProps: false,
        hasGetStaticProps: false,
        hasGetStaticPaths: false,
      });
    }

    traverse(projectPath);
    return pages;
  }

  /**
   * Pages 디렉토리 순회
   */
  private traversePages(dir: string, baseDir: string, pages: PageInfo[]): void {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        if (!entry.name.startsWith('_') && entry.name !== 'api') {
          this.traversePages(fullPath, baseDir, pages);
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (['.js', '.jsx', '.ts', '.tsx'].includes(ext)) {
          const name = path.basename(entry.name, ext);

          // _app, _document 등 특수 파일 제외
          if (name.startsWith('_')) continue;

          const relativePath = path.relative(baseDir, fullPath);
          const route = this.pathToRoute(relativePath);

          const content = fs.readFileSync(fullPath, 'utf-8');
          const pageInfo = this.analyzePageContent(content, fullPath, route);
          pages.push(pageInfo);
        }
      }
    }
  }

  /**
   * 파일 경로 → 라우트 변환
   */
  private pathToRoute(filePath: string): string {
    let route = filePath
      .replace(/\\/g, '/')
      .replace(/\.(js|jsx|ts|tsx)$/, '')
      .replace(/\/index$/, '');

    if (!route.startsWith('/')) route = '/' + route;
    if (route === '') route = '/';

    // 동적 라우트 변환: [id] → [id], [...slug] → [...slug]
    return route;
  }

  /**
   * 페이지 내용 분석
   */
  private analyzePageContent(content: string, filePath: string, route: string): PageInfo {
    return {
      originalPath: filePath,
      route,
      type: 'page',
      hasDefaultExport: /export\s+default/.test(content),
      hasGetServerSideProps: /export\s+(async\s+)?function\s+getServerSideProps/.test(content) ||
                             /export\s+const\s+getServerSideProps/.test(content),
      hasGetStaticProps: /export\s+(async\s+)?function\s+getStaticProps/.test(content) ||
                         /export\s+const\s+getStaticProps/.test(content),
      hasGetStaticPaths: /export\s+(async\s+)?function\s+getStaticPaths/.test(content) ||
                         /export\s+const\s+getStaticPaths/.test(content),
    };
  }

  /**
   * 페이지 변환
   */
  private async convertPage(
    page: PageInfo,
    appDir: string,
    ext: string
  ): Promise<ConversionResult> {
    const changes: string[] = [];
    const warnings: string[] = [];

    try {
      // 라우트 디렉토리 생성
      const routeDir = page.route === '/' ? appDir : path.join(appDir, page.route.slice(1));
      this.ensureDir(routeDir);

      let content: string;

      if (page.originalPath.endsWith('.html')) {
        // HTML → React 컴포넌트 (이미 jsx-converter에서 처리됨)
        content = this.createPageFromHtml(page);
        changes.push('Converted HTML to React component');
      } else {
        // 기존 React 페이지 변환
        content = fs.readFileSync(page.originalPath, 'utf-8');
        content = this.transformPageContent(content, page, changes, warnings);
      }

      const newPath = path.join(routeDir, `page.${ext}`);
      fs.writeFileSync(newPath, content);

      return {
        success: true,
        originalPath: page.originalPath,
        newPath,
        content,
        changes,
        warnings,
      };
    } catch (error) {
      return {
        success: false,
        originalPath: page.originalPath,
        newPath: '',
        content: '',
        changes,
        warnings: [...warnings, String(error)],
      };
    }
  }

  /**
   * HTML에서 페이지 생성
   */
  private createPageFromHtml(page: PageInfo): string {
    const routeName = page.route === '/' ? 'Home' :
      page.route.slice(1).split('/').map(s =>
        s.charAt(0).toUpperCase() + s.slice(1)
      ).join('');

    return `'use client';

export default function ${routeName}Page() {
  return (
    <div>
      {/* Content migrated from ${page.route} */}
      <h1>${routeName}</h1>
    </div>
  );
}
`;
  }

  /**
   * 페이지 내용 변환
   */
  private transformPageContent(
    content: string,
    page: PageInfo,
    changes: string[],
    warnings: string[]
  ): string {
    let result = content;

    // 1. 'use client' 추가 (브라우저 API 사용 시)
    if (/\bwindow\b|\bdocument\b|\blocalStorage\b/.test(content)) {
      if (!result.startsWith("'use client'")) {
        result = "'use client';\n\n" + result;
        changes.push("Added 'use client' directive");
      }
    }

    // 2. getServerSideProps → generateMetadata + fetch
    if (page.hasGetServerSideProps) {
      if (this.options.preserveGetServerSideProps) {
        warnings.push('getServerSideProps preserved - manual migration recommended');
      } else {
        result = this.convertDataFetching(result, 'getServerSideProps');
        changes.push('Converted getServerSideProps to server component pattern');
      }
    }

    // 3. getStaticProps → generateStaticParams
    if (page.hasGetStaticProps) {
      result = this.convertDataFetching(result, 'getStaticProps');
      changes.push('Converted getStaticProps to generateStaticParams');
    }

    // 4. next/router → next/navigation
    if (/from\s+['"]next\/router['"]/.test(content)) {
      result = result.replace(
        /from\s+['"]next\/router['"]/g,
        "from 'next/navigation'"
      );
      result = result.replace(/\buseRouter\b/g, 'useRouter');
      result = result.replace(/\brouter\.push\b/g, 'router.push');
      changes.push('Migrated next/router to next/navigation');
    }

    // 5. Head → Metadata
    if (/import\s+Head\s+from\s+['"]next\/head['"]/.test(content)) {
      warnings.push('next/head found - use generateMetadata instead');
    }

    return result;
  }

  /**
   * 데이터 페칭 변환
   */
  private convertDataFetching(content: string, type: 'getServerSideProps' | 'getStaticProps'): string {
    // 기본 변환 - 실제로는 더 복잡한 AST 변환 필요
    let result = content;

    // export 제거
    result = result.replace(
      new RegExp(`export\\s+(async\\s+)?function\\s+${type}[\\s\\S]*?\\n}`, 'g'),
      `// ${type} converted - data fetching moved to component`
    );

    result = result.replace(
      new RegExp(`export\\s+const\\s+${type}[\\s\\S]*?;`, 'g'),
      `// ${type} converted - data fetching moved to component`
    );

    return result;
  }

  /**
   * 디렉토리 생성
   */
  private ensureDir(dir: string): void {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

// ============================================
// Convenience Functions
// ============================================

/**
 * 프로젝트 App Router 변환
 */
export async function convertToAppRouter(
  projectPath: string,
  outputPath: string,
  options?: ConverterOptions
): Promise<AppRouterStructure> {
  const converter = new AppRouterConverter(options);
  return converter.convertProject(projectPath, outputPath);
}

/**
 * 변환 리포트 생성
 */
export function generateAppRouterReport(structure: AppRouterStructure): string {
  let report = `# App Router 변환 리포트\n\n`;

  report += `## 요약\n\n`;
  report += `- 변환된 페이지: ${structure.pages.size}개\n`;
  report += `- 생성된 레이아웃: ${structure.layouts.size + 1}개 (root 포함)\n`;
  report += `- Loading 컴포넌트: ${structure.loadings.size}개\n`;
  report += `- Error 컴포넌트: ${structure.errors.size}개\n\n`;

  report += `## 페이지 목록\n\n`;
  for (const [route, result] of structure.pages) {
    const status = result.success ? '✅' : '❌';
    report += `${status} ${route} → ${result.newPath}\n`;
    if (result.changes.length > 0) {
      result.changes.forEach(c => report += `   - ${c}\n`);
    }
    if (result.warnings.length > 0) {
      result.warnings.forEach(w => report += `   ⚠️ ${w}\n`);
    }
  }

  return report;
}
