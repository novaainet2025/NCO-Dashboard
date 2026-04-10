/**
import { Component, Image, Link } from 'lucide-react';

 * Next.js Migration Pipeline
 * NCO AI 합의 기반 설계:
 * - pages/ 구조 생성
 * - getStaticProps 자동 생성
 * - next/image 변환
 * - 라우팅 구조 변환
 */

import * as cheerio from 'cheerio';
import * as path from 'path';

// 마이그레이션 결과 인터페이스
export interface MigrationResult {
  pages: PageFile[];
  components: ComponentFile[];
  publicAssets: AssetFile[];
  routes: RouteInfo[];
  warnings: string[];
  stats: MigrationStats;
}

export interface PageFile {
  path: string;
  content: string;
  hasGetStaticProps: boolean;
  hasGetStaticPaths: boolean;
}

export interface ComponentFile {
  name: string;
  path: string;
  content: string;
}

export interface AssetFile {
  originalPath: string;
  newPath: string;
  type: 'css' | 'js' | 'image' | 'font' | 'other';
}

export interface RouteInfo {
  path: string;
  isDynamic: boolean;
  params?: string[];
}

export interface MigrationStats {
  totalPages: number;
  totalComponents: number;
  totalAssets: number;
  imagesConverted: number;
  linksConverted: number;
}

/**
 * HTML 파일 정보
 */
interface HtmlFileInfo {
  path: string;
  content: string;
  title?: string;
  meta?: Record<string, string>;
}

/**
 * Next.js 마이그레이터
 */
export class NextJsMigrator {
  private htmlFiles: HtmlFileInfo[];
  private baseUrl: string;
  private projectName: string;
  private warnings: string[] = [];

  constructor(htmlFiles: HtmlFileInfo[], baseUrl: string, projectName: string = 'migrated-site') {
    this.htmlFiles = htmlFiles;
    this.baseUrl = baseUrl;
    this.projectName = projectName;
  }

  /**
   * 전체 마이그레이션 실행
   */
  migrate(): MigrationResult {
    const pages: PageFile[] = [];
    const components: ComponentFile[] = [];
    const publicAssets: AssetFile[] = [];
    const routes: RouteInfo[] = [];

    let imagesConverted = 0;
    let linksConverted = 0;

    // 공통 컴포넌트 추출 (헤더, 푸터)
    const commonComponents = this.extractCommonComponents();
    components.push(...commonComponents);

    // 각 HTML 파일을 Next.js 페이지로 변환
    for (const htmlFile of this.htmlFiles) {
      const result = this.convertHtmlToPage(htmlFile);
      pages.push(result.page);
      routes.push(result.route);
      imagesConverted += result.imagesConverted;
      linksConverted += result.linksConverted;
    }

    // 정적 자산 목록 생성
    publicAssets.push(...this.collectAssets());

    return {
      pages,
      components,
      publicAssets,
      routes,
      warnings: this.warnings,
      stats: {
        totalPages: pages.length,
        totalComponents: components.length,
        totalAssets: publicAssets.length,
        imagesConverted,
        linksConverted,
      },
    };
  }

  /**
   * HTML을 Next.js 페이지로 변환
   */
  private convertHtmlToPage(htmlFile: HtmlFileInfo): {
    page: PageFile;
    route: RouteInfo;
    imagesConverted: number;
    linksConverted: number;
  } {
    const $ = cheerio.load(htmlFile.content);
    let imagesConverted = 0;
    let linksConverted = 0;

    // 메타 정보 추출
    const title = $('title').text() || 'Untitled Page';
    const description = $('meta[name="description"]').attr('content') || '';

    // Body 콘텐츠 추출
    let bodyContent = $('body').html() || '';

    // 1. 이미지를 next/image로 변환
    $('img').each((_, img) => {
      const $img = $(img);
      const src = $img.attr('src');
      const alt = $img.attr('alt') || '';
      const width = $img.attr('width') || '500';
      const height = $img.attr('height') || '300';

      if (src && !src.startsWith('data:')) {
        const newSrc = this.convertToPublicPath(src);
        const imageTag = `<Image src="${newSrc}" alt="${alt}" width={${width}} height={${height}} />`;
        $img.replaceWith(imageTag);
        imagesConverted++;
      }
    });

    // 2. 내부 링크를 next/link로 변환
    $('a').each((_, anchor) => {
      const $a = $(anchor);
      const href = $a.attr('href');

      if (href && !href.startsWith('http') && !href.startsWith('mailto:') && !href.startsWith('#')) {
        const newHref = this.convertToNextRoute(href);
        const linkContent = $a.html() || '';
        $a.replaceWith(`<Link href="${newHref}">${linkContent}</Link>`);
        linksConverted++;
      }
    });

    // 3. 외부 스크립트/스타일 경로 변환
    $('script[src]').each((_, script) => {
      const src = $(script).attr('src');
      if (src && !src.startsWith('http')) {
        $(script).attr('src', this.convertToPublicPath(src));
      }
    });

    $('link[href]').each((_, link) => {
      const href = $(link).attr('href');
      if (href && !href.startsWith('http')) {
        $(link).attr('href', this.convertToPublicPath(href));
      }
    });

    bodyContent = $('body').html() || '';

    // 페이지 경로 결정
    const pagePath = this.htmlPathToPagePath(htmlFile.path);
    const isDynamic = this.isDynamicRoute(htmlFile.path);

    // React 컴포넌트 생성
    const componentName = this.pathToComponentName(pagePath);
    const pageContent = this.generatePageComponent(componentName, title, description, bodyContent, isDynamic);

    return {
      page: {
        path: pagePath,
        content: pageContent,
        hasGetStaticProps: true,
        hasGetStaticPaths: isDynamic,
      },
      route: {
        path: pagePath.replace(/\.tsx$/, '').replace(/\/index$/, '') || '/',
        isDynamic,
        params: isDynamic ? this.extractRouteParams(pagePath) : undefined,
      },
      imagesConverted,
      linksConverted,
    };
  }

  /**
   * 페이지 컴포넌트 생성
   */
  private generatePageComponent(
    componentName: string,
    title: string,
    description: string,
    bodyContent: string,
    isDynamic: boolean
  ): string {
    const escapedContent = bodyContent
      .replace(/\\/g, '\\\\')
      .replace(/`/g, '\\`')
      .replace(/\${/g, '\\${');

    let component = `/**
 * ${componentName}
 * Auto-generated by NCO Next.js Migrator
 */

import React from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
${isDynamic ? "import { GetStaticPaths, GetStaticProps } from 'next';" : "import { GetStaticProps } from 'next';"}

interface ${componentName}Props {
  content: string;
${isDynamic ? '  slug?: string;' : ''}
}

export default function ${componentName}({ content${isDynamic ? ', slug' : ''} }: ${componentName}Props) {
  return (
    <>
      <Head>
        <title>${title.replace(/'/g, "\\'")}</title>
        <meta name="description" content="${description.replace(/"/g, '\\"')}" />
      </Head>
      <div dangerouslySetInnerHTML={{ __html: content }} />
    </>
  );
}

export const getStaticProps: GetStaticProps = async (${isDynamic ? '{ params }' : ''}) => {
  // 정적 콘텐츠 반환
  const content = \`${escapedContent}\`;

  return {
    props: {
      content,
${isDynamic ? '      slug: params?.slug as string,' : ''}
    },
  };
};
`;

    if (isDynamic) {
      component += `
export const getStaticPaths: GetStaticPaths = async () => {
  // 동적 경로 목록
  const paths = [
    // TODO: 동적 경로 추가
  ];

  return {
    paths,
    fallback: false,
  };
};
`;
    }

    return component;
  }

  /**
   * 공통 컴포넌트 추출 (헤더, 푸터)
   */
  private extractCommonComponents(): ComponentFile[] {
    const components: ComponentFile[] = [];

    if (this.htmlFiles.length === 0) return components;

    const $ = cheerio.load(this.htmlFiles[0].content);

    // 헤더 추출
    const header = $('header').first().html();
    if (header) {
      components.push({
        name: 'Header',
        path: 'components/Header.tsx',
        content: this.generateSimpleComponent('Header', header),
      });
    }

    // 푸터 추출
    const footer = $('footer').first().html();
    if (footer) {
      components.push({
        name: 'Footer',
        path: 'components/Footer.tsx',
        content: this.generateSimpleComponent('Footer', footer),
      });
    }

    // 네비게이션 추출
    const nav = $('nav').first().html();
    if (nav) {
      components.push({
        name: 'Navigation',
        path: 'components/Navigation.tsx',
        content: this.generateSimpleComponent('Navigation', nav),
      });
    }

    return components;
  }

  /**
   * 간단한 컴포넌트 생성
   */
  private generateSimpleComponent(name: string, content: string): string {
    const escapedContent = content
      .replace(/\\/g, '\\\\')
      .replace(/`/g, '\\`')
      .replace(/\${/g, '\\${');

    return `/**
 * ${name} Component
 * Auto-generated by NCO Next.js Migrator
 */

import React from 'react';

export const ${name}: React.FC = () => {
  return (
    <div dangerouslySetInnerHTML={{ __html: \`${escapedContent}\` }} />
  );
};

export default ${name};
`;
  }

  /**
   * 정적 자산 수집
   */
  private collectAssets(): AssetFile[] {
    const assets: AssetFile[] = [];
    const seenPaths = new Set<string>();

    for (const htmlFile of this.htmlFiles) {
      const $ = cheerio.load(htmlFile.content);

      // 이미지
      $('img[src]').each((_, img) => {
        const src = $(img).attr('src');
        if (src && !src.startsWith('http') && !src.startsWith('data:') && !seenPaths.has(src)) {
          seenPaths.add(src);
          assets.push({
            originalPath: src,
            newPath: this.convertToPublicPath(src),
            type: 'image',
          });
        }
      });

      // CSS
      $('link[rel="stylesheet"]').each((_, link) => {
        const href = $(link).attr('href');
        if (href && !href.startsWith('http') && !seenPaths.has(href)) {
          seenPaths.add(href);
          assets.push({
            originalPath: href,
            newPath: this.convertToPublicPath(href),
            type: 'css',
          });
        }
      });

      // JavaScript
      $('script[src]').each((_, script) => {
        const src = $(script).attr('src');
        if (src && !src.startsWith('http') && !seenPaths.has(src)) {
          seenPaths.add(src);
          assets.push({
            originalPath: src,
            newPath: this.convertToPublicPath(src),
            type: 'js',
          });
        }
      });
    }

    return assets;
  }

  /**
   * HTML 경로를 pages 경로로 변환
   */
  private htmlPathToPagePath(htmlPath: string): string {
    const pagePath = htmlPath
      .replace(/\.html?$/i, '.tsx')
      .replace(/\\/g, '/');

    // index.html -> index.tsx
    if (pagePath === 'index.tsx') {
      return 'pages/index.tsx';
    }

    // about.html -> pages/about.tsx 또는 pages/about/index.tsx
    return `pages/${pagePath}`;
  }

  /**
   * 경로에서 컴포넌트 이름 생성
   */
  private pathToComponentName(pagePath: string): string {
    const name = path.basename(pagePath, '.tsx')
      .replace(/[^a-zA-Z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');

    return name.charAt(0).toUpperCase() + name.slice(1) + 'Page';
  }

  /**
   * 동적 라우트 여부 확인
   */
  private isDynamicRoute(htmlPath: string): boolean {
    // 숫자로 끝나거나 패턴이 있는 파일
    return /\d+\.html?$/i.test(htmlPath) ||
           /\[.*\]/.test(htmlPath);
  }

  /**
   * 라우트 파라미터 추출
   */
  private extractRouteParams(pagePath: string): string[] {
    const matches = pagePath.match(/\[([^\]]+)\]/g) || [];
    return matches.map(m => m.replace(/\[|\]/g, ''));
  }

  /**
   * 경로를 public/ 경로로 변환
   */
  private convertToPublicPath(originalPath: string): string {
    // 상대 경로 정리
    const cleanPath = originalPath
      .replace(/^\.\.\/+/g, '')
      .replace(/^\.\/+/g, '')
      .replace(/^\/+/g, '');

    return `/${cleanPath}`;
  }

  /**
   * HTML 링크를 Next.js 라우트로 변환
   */
  private convertToNextRoute(href: string): string {
    // .html 확장자 제거
    let route = href.replace(/\.html?$/i, '');

    // 상대 경로 정리
    route = route
      .replace(/^\.\.\/+/g, '/')
      .replace(/^\.\/+/g, '/');

    // index 제거
    route = route.replace(/\/index$/, '');

    // 시작 슬래시 확인
    if (!route.startsWith('/')) {
      route = '/' + route;
    }

    return route || '/';
  }
}

/**
 * HTML 파일 목록에서 Next.js 프로젝트 생성
 */
export function migrateToNextJs(
  htmlFiles: Array<{ path: string; content: string }>,
  baseUrl: string,
  projectName?: string
): MigrationResult {
  const migrator = new NextJsMigrator(htmlFiles, baseUrl, projectName);
  return migrator.migrate();
}

/**
 * Next.js 프로젝트 구조 생성을 위한 파일 목록
 */
export function generateNextJsProjectFiles(result: MigrationResult): Array<{ path: string; content: string }> {
  const files: Array<{ path: string; content: string }> = [];

  // pages 추가
  for (const page of result.pages) {
    files.push({ path: page.path, content: page.content });
  }

  // components 추가
  for (const component of result.components) {
    files.push({ path: component.path, content: component.content });
  }

  // package.json
  files.push({
    path: 'package.json',
    content: JSON.stringify({
      name: 'migrated-nextjs-site',
      version: '1.0.0',
      private: true,
      scripts: {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
        lint: 'next lint',
      },
      dependencies: {
        next: '^14.0.0',
        react: '^18.2.0',
        'react-dom': '^18.2.0',
      },
      devDependencies: {
        '@types/node': '^20.0.0',
        '@types/react': '^18.2.0',
        typescript: '^5.0.0',
      },
    }, null, 2),
  });

  // next.config.js
  files.push({
    path: 'next.config.js',
    content: `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true, // 정적 export 시 필요
  },
};

module.exports = nextConfig;
`,
  });

  // tsconfig.json
  files.push({
    path: 'tsconfig.json',
    content: JSON.stringify({
      compilerOptions: {
        target: 'es5',
        lib: ['dom', 'dom.iterable', 'esnext'],
        allowJs: true,
        skipLibCheck: true,
        strict: true,
        forceConsistentCasingInFileNames: true,
        noEmit: true,
        esModuleInterop: true,
        module: 'esnext',
        moduleResolution: 'node',
        resolveJsonModule: true,
        isolatedModules: true,
        jsx: 'preserve',
        incremental: true,
        paths: {
          '@/*': ['./*'],
        },
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx'],
      exclude: ['node_modules'],
    }, null, 2),
  });

  return files;
}
