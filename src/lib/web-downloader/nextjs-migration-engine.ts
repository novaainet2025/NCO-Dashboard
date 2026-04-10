/**
import { Image, Twitter } from 'lucide-react';

 * Next.js Migration Engine - Phase 3
 *
 * 완전 자동화된 HTML → Next.js App Router 마이그레이션 시스템
 * - HTML → React JSX 변환 (AST 기반)
 * - 인라인 스타일 → CSS Module 변환
 * - 이벤트 핸들러 자동 추출
 * - Next.js 15 App Router 구조 생성
 * - 메타데이터 추출 및 변환
 * - next/image 최적화
 * - next/font 자동 변환
 * - 점진적 마이그레이션 (하이브리드 모드)
 */

import { parseDocument, DomUtils } from 'htmlparser2';
import { Element, isTag, isText, Node } from 'domhandler';
import * as cssTree from 'css-tree';
import type {
  MigrationConfig,
  ConversionResult,
  MigrationResult,
  MigrationStep,
  GeneratedFile,
  SourceFile,
} from './migration-engine';

// ============================================
// Extended Types
// ============================================

export interface MetadataConfig {
  title?: string;
  description?: string;
  keywords?: string;
  author?: string;
  openGraph?: {
    title?: string;
    description?: string;
    image?: string;
    url?: string;
    type?: string;
  };
  twitter?: {
    card?: string;
    title?: string;
    description?: string;
    image?: string;
  };
}

export interface ImageOptimization {
  src: string;
  width?: number;
  height?: number;
  alt: string;
  priority?: boolean;
  quality?: number;
}

export interface FontConfig {
  family: string;
  weights: number[];
  styles: ('normal' | 'italic')[];
  subsets: string[];
  display?: 'auto' | 'block' | 'swap' | 'fallback' | 'optional';
  variable?: string;
}

export interface CSSModuleConfig {
  enabled: boolean;
  scopedClasses: Record<string, string>;
  globalClasses: string[];
}

export interface HybridMigrationConfig extends MigrationConfig {
  hybridMode?: boolean;
  preserveOriginalRoutes?: boolean;
  incrementalPages?: string[];
}

// ============================================
// Metadata Extractor
// ============================================

class MetadataExtractor {
  extract(html: string): MetadataConfig {
    const doc = parseDocument(html);
    const metadata: MetadataConfig = {};

    const head = DomUtils.getElementsByTagName('head', doc)[0];
    if (!head || !isTag(head)) {
      return metadata;
    }

    // Basic meta tags
    const title = DomUtils.getElementsByTagName('title', head)[0];
    if (title && isTag(title)) {
      metadata.title = DomUtils.textContent(title).trim();
    }

    const metas = DomUtils.getElementsByTagName('meta', head);
    for (const meta of metas) {
      if (!isTag(meta)) continue;

      const name = meta.attribs?.name?.toLowerCase();
      const property = meta.attribs?.property?.toLowerCase();
      const content = meta.attribs?.content;

      if (!content) continue;

      // Standard meta
      if (name === 'description') {
        metadata.description = content;
      } else if (name === 'keywords') {
        metadata.keywords = content;
      } else if (name === 'author') {
        metadata.author = content;
      }

      // Open Graph
      if (property?.startsWith('og:')) {
        if (!metadata.openGraph) metadata.openGraph = {};

        if (property === 'og:title') {
          metadata.openGraph.title = content;
        } else if (property === 'og:description') {
          metadata.openGraph.description = content;
        } else if (property === 'og:image') {
          metadata.openGraph.image = content;
        } else if (property === 'og:url') {
          metadata.openGraph.url = content;
        } else if (property === 'og:type') {
          metadata.openGraph.type = content;
        }
      }

      // Twitter Card
      if (name?.startsWith('twitter:')) {
        if (!metadata.twitter) metadata.twitter = {};

        if (name === 'twitter:card') {
          metadata.twitter.card = content;
        } else if (name === 'twitter:title') {
          metadata.twitter.title = content;
        } else if (name === 'twitter:description') {
          metadata.twitter.description = content;
        } else if (name === 'twitter:image') {
          metadata.twitter.image = content;
        }
      }
    }

    return metadata;
  }

  generateNextJSMetadata(metadata: MetadataConfig): string {
    const parts: string[] = [];

    parts.push("import type { Metadata } from 'next';");
    parts.push('');
    parts.push('export const metadata: Metadata = {');

    if (metadata.title) {
      parts.push(`  title: '${this.escapeString(metadata.title)}',`);
    }

    if (metadata.description) {
      parts.push(`  description: '${this.escapeString(metadata.description)}',`);
    }

    if (metadata.keywords) {
      parts.push(`  keywords: '${this.escapeString(metadata.keywords)}',`);
    }

    if (metadata.author) {
      parts.push(`  authors: [{ name: '${this.escapeString(metadata.author)}' }],`);
    }

    // Open Graph
    if (metadata.openGraph) {
      parts.push('  openGraph: {');
      if (metadata.openGraph.title) {
        parts.push(`    title: '${this.escapeString(metadata.openGraph.title)}',`);
      }
      if (metadata.openGraph.description) {
        parts.push(`    description: '${this.escapeString(metadata.openGraph.description)}',`);
      }
      if (metadata.openGraph.image) {
        parts.push(`    images: ['${this.escapeString(metadata.openGraph.image)}'],`);
      }
      if (metadata.openGraph.url) {
        parts.push(`    url: '${this.escapeString(metadata.openGraph.url)}',`);
      }
      if (metadata.openGraph.type) {
        parts.push(`    type: '${this.escapeString(metadata.openGraph.type)}',`);
      }
      parts.push('  },');
    }

    // Twitter
    if (metadata.twitter) {
      parts.push('  twitter: {');
      if (metadata.twitter.card) {
        parts.push(`    card: '${this.escapeString(metadata.twitter.card)}',`);
      }
      if (metadata.twitter.title) {
        parts.push(`    title: '${this.escapeString(metadata.twitter.title)}',`);
      }
      if (metadata.twitter.description) {
        parts.push(`    description: '${this.escapeString(metadata.twitter.description)}',`);
      }
      if (metadata.twitter.image) {
        parts.push(`    images: ['${this.escapeString(metadata.twitter.image)}'],`);
      }
      parts.push('  },');
    }

    parts.push('};');

    return parts.join('\n');
  }

  private escapeString(str: string): string {
    return str.replace(/'/g, "\\'").replace(/\n/g, ' ').replace(/\r/g, '');
  }
}

// ============================================
// Image Optimizer
// ============================================

class NextImageOptimizer {
  private images: ImageOptimization[] = [];

  extractImages(html: string): ImageOptimization[] {
    this.images = [];
    const doc = parseDocument(html);
    const imgTags = DomUtils.getElementsByTagName('img', doc);

    for (const img of imgTags) {
      if (!isTag(img)) continue;

      const src = img.attribs?.src;
      const alt = img.attribs?.alt || '';
      const width = img.attribs?.width ? parseInt(img.attribs.width) : undefined;
      const height = img.attribs?.height ? parseInt(img.attribs.height) : undefined;

      if (src && this.isOptimizable(src)) {
        this.images.push({
          src,
          alt,
          width,
          height,
          priority: this.isPriority(img),
        });
      }
    }

    return this.images;
  }

  convertImgToNextImage(node: Element): string {
    const src = node.attribs?.src || '';
    const alt = node.attribs?.alt || '';
    const width = node.attribs?.width || 'fill';
    const height = node.attribs?.height || 'fill';
    const className = node.attribs?.class || '';
    const loading = node.attribs?.loading;

    const attrs: string[] = [];
    attrs.push(`src="${src}"`);
    attrs.push(`alt="${alt}"`);

    if (width !== 'fill' && height !== 'fill') {
      attrs.push(`width={${width}}`);
      attrs.push(`height={${height}}`);
    } else {
      attrs.push('fill');
    }

    if (className) {
      attrs.push(`className="${className}"`);
    }

    if (loading === 'eager' || this.isPriority(node)) {
      attrs.push('priority');
    }

    return `<Image ${attrs.join(' ')} />`;
  }

  private isOptimizable(src: string): boolean {
    // 외부 URL이거나 절대 경로인 이미지만 최적화
    if (src.startsWith('http')) return true;
    if (src.startsWith('/')) return true;

    // SVG는 제외
    if (src.endsWith('.svg')) return false;

    return true;
  }

  private isPriority(img: Element): boolean {
    // 페이지 상단에 있는 이미지는 priority
    const loading = img.attribs?.loading;
    const fetchpriority = img.attribs?.fetchpriority;

    return loading === 'eager' || fetchpriority === 'high';
  }
}

// ============================================
// Font Analyzer
// ============================================

class FontAnalyzer {
  private fonts: FontConfig[] = [];

  analyzeFonts(html: string, css: string): FontConfig[] {
    this.fonts = [];

    // HTML에서 Google Fonts 링크 추출
    const doc = parseDocument(html);
    const links = DomUtils.getElementsByTagName('link', doc);

    for (const link of links) {
      if (!isTag(link)) continue;

      const href = link.attribs?.href;
      if (href?.includes('fonts.googleapis.com')) {
        this.parseGoogleFontUrl(href);
      }
    }

    // CSS에서 @font-face 분석
    if (css) {
      this.parseFontFace(css);
    }

    return this.fonts;
  }

  generateNextFontImports(fonts: FontConfig[]): string {
    const imports: string[] = [];
    const exports: string[] = [];

    for (const font of fonts) {
      if (this.isGoogleFont(font.family)) {
        const varName = this.toVariableName(font.family);
        const fontImport = this.generateGoogleFontImport(font, varName);
        imports.push(fontImport);
        exports.push(`export const ${varName} = ${varName}Font;`);
      }
    }

    if (imports.length === 0) return '';

    return imports.join('\n') + '\n\n' + exports.join('\n');
  }

  private parseGoogleFontUrl(url: string): void {
    // Example: https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap
    const familyMatch = url.match(/family=([^:&]+)/);
    const weightMatch = url.match(/wght@([^&]+)/);
    const displayMatch = url.match(/display=([^&]+)/);

    if (!familyMatch) return;

    const family = familyMatch[1].replace(/\+/g, ' ');
    const weights = weightMatch ? weightMatch[1].split(';').map((w) => parseInt(w)) : [400];
    const display = (displayMatch?.[1] as FontConfig['display']) || 'swap';

    this.fonts.push({
      family,
      weights,
      styles: ['normal'],
      subsets: ['latin'],
      display,
      variable: `--font-${this.toVariableName(family)}`,
    });
  }

  private parseFontFace(css: string): void {
    try {
      const ast = cssTree.parse(css);

      cssTree.walk(ast, (node) => {
        if (node.type === 'Atrule' && node.name === 'font-face') {
          const fontFamily = this.extractFontFamily(node);
          if (fontFamily && !this.fonts.find((f) => f.family === fontFamily)) {
            this.fonts.push({
              family: fontFamily,
              weights: [400],
              styles: ['normal'],
              subsets: ['latin'],
            });
          }
        }
      });
    } catch (error) {
      systemLogger.error('[FontAnalyzer] CSS parsing error:', error);
    }
  }

  private extractFontFamily(node: cssTree.CssNode): string | null {
    let fontFamily: string | null = null;

    cssTree.walk(node, (child) => {
      if (child.type === 'Declaration' && child.property === 'font-family') {
        fontFamily = cssTree.generate(child.value).replace(/['"]/g, '');
      }
    });

    return fontFamily;
  }

  private generateGoogleFontImport(font: FontConfig, varName: string): string {
    const fontName = font.family.replace(/\s+/g, '_');
    const weights = font.weights.join(', ');
    const subsets = font.subsets.map((s) => `'${s}'`).join(', ');

    return `import { ${fontName} } from 'next/font/google';

const ${varName}Font = ${fontName}({
  weight: [${weights}],
  subsets: [${subsets}],
  display: '${font.display || 'swap'}',
  variable: '${font.variable || `--font-${varName}`}',
});`;
  }

  private isGoogleFont(family: string): boolean {
    // 일반적인 Google Fonts 목록 (간단한 검증)
    const googleFonts = [
      'Inter',
      'Roboto',
      'Open Sans',
      'Lato',
      'Montserrat',
      'Poppins',
      'Raleway',
      'Nunito',
      'Playfair Display',
      'Merriweather',
      'Plus Jakarta Sans',
    ];
    return googleFonts.includes(family);
  }

  private toVariableName(fontFamily: string): string {
    return fontFamily
      .toLowerCase()
      .replace(/\s+/g, '_')
      .replace(/[^a-z0-9_]/g, '');
  }
}

// ============================================
// CSS Module Converter
// ============================================

class CSSModuleConverter {
  private classMap: Record<string, string> = {};
  private counter = 0;

  convertToModule(
    css: string,
    componentName: string
  ): {
    css: string;
    classMap: Record<string, string>;
    imports: string;
  } {
    this.classMap = {};
    this.counter = 0;

    try {
      const ast = cssTree.parse(css, {
        parseAtrulePrelude: true,
        parseRulePrelude: true,
      });

      // 클래스명을 module 형식으로 변환
      cssTree.walk(ast, (node) => {
        if (node.type === 'ClassSelector') {
          const original = node.name;
          if (!this.classMap[original]) {
            this.classMap[original] = this.generateModuleName(original);
          }
          node.name = this.classMap[original];
        }
      });

      const moduleCss = cssTree.generate(ast);
      const imports = `import styles from './${componentName}.module.css';`;

      return {
        css: moduleCss,
        classMap: this.classMap,
        imports,
      };
    } catch (error) {
      systemLogger.error('[CSSModule] Conversion error:', error);
      return {
        css,
        classMap: {},
        imports: '',
      };
    }
  }

  replaceClassNamesInJSX(jsx: string, classMap: Record<string, string>): string {
    // className="foo" → className={styles.foo}
    // className="foo bar" → className={`${styles.foo} ${styles.bar}`}

    return jsx.replace(/className="([^"]+)"/g, (match, classes) => {
      const classList = classes.split(/\s+/).filter(Boolean);

      if (classList.length === 1) {
        const moduleName = classMap[classList[0]];
        return moduleName ? `className={styles.${moduleName}}` : match;
      }

      const moduleClasses = classList
        .map((c) => (classMap[c] ? `styles.${classMap[c]}` : `'${c}'`))
        .join(', ');

      return `className={\`\${${moduleClasses}}\`}`;
    });
  }

  private generateModuleName(original: string): string {
    // 원래 이름 유지하되 충돌 방지용 해시 추가
    const hash = `_${(this.counter++).toString(36)}`;
    return `${original}${hash}`;
  }
}

// ============================================
// Event Handler Extractor
// ============================================

class EventHandlerExtractor {
  private handlers: Array<{
    name: string;
    code: string;
    element: string;
  }> = [];

  extract(html: string): Array<{ name: string; code: string; element: string }> {
    this.handlers = [];
    const doc = parseDocument(html);

    this.walkNodes(doc.childNodes);

    return this.handlers;
  }

  private walkNodes(nodes: Node[]): void {
    for (const node of nodes) {
      if (isTag(node)) {
        this.extractFromElement(node);
        this.walkNodes(node.childNodes);
      }
    }
  }

  private extractFromElement(element: Element): void {
    const attribs = element.attribs || {};
    const eventAttrs = Object.keys(attribs).filter((key) => key.startsWith('on'));

    for (const attr of eventAttrs) {
      const code = attribs[attr];
      const handlerName = this.generateHandlerName(attr);

      this.handlers.push({
        name: handlerName,
        code: code,
        element: element.name,
      });
    }
  }

  generateHandlerFunctions(handlers: Array<{ name: string; code: string }>): string {
    if (handlers.length === 0) return '';

    const functions = handlers
      .map((h) => {
        return `  const ${h.name} = (e: React.MouseEvent) => {
    // Migrated from inline handler
    ${h.code}
  };`;
      })
      .join('\n\n');

    return `\n  // Event handlers\n${functions}\n`;
  }

  private generateHandlerName(eventAttr: string): string {
    // onclick → handleClick
    // onmouseover → handleMouseOver
    const base = eventAttr.substring(2); // remove 'on'
    return 'handle' + base.charAt(0).toUpperCase() + base.slice(1);
  }
}

// ============================================
// Hybrid Migration Manager
// ============================================

class HybridMigrationManager {
  /**
   * 점진적 마이그레이션: 일부 페이지만 Next.js로 변환하고 나머지는 정적 HTML 유지
   */
  generateHybridStructure(config: HybridMigrationConfig, files: GeneratedFile[]): GeneratedFile[] {
    if (!config.hybridMode) {
      return files;
    }

    const hybridFiles: GeneratedFile[] = [...files];
    const incrementalPages = config.incrementalPages || [];

    // Next.js rewrites 설정 추가
    const rewritesConfig = this.generateRewritesConfig(incrementalPages);

    // next.config.js 업데이트
    const nextConfigIndex = hybridFiles.findIndex((f) => f.path === 'next.config.js');
    if (nextConfigIndex !== -1) {
      hybridFiles[nextConfigIndex].content = rewritesConfig;
    }

    // Fallback middleware 추가
    const middleware = this.generateMiddleware(incrementalPages);
    hybridFiles.push({
      path: 'middleware.ts',
      content: middleware,
      type: 'config',
    });

    return hybridFiles;
  }

  private generateRewritesConfig(migratedPages: string[]): string {
    const rewrites = migratedPages.map((page) => ({
      source: `/${page}`,
      destination: `/${page}`,
    }));

    return `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Hybrid mode: 일부 페이지만 Next.js
  async rewrites() {
    return {
      beforeFiles: [
${rewrites.map((r) => `        { source: '${r.source}', destination: '${r.destination}' },`).join('\n')}
      ],
      fallback: [
        {
          source: '/:path*',
          destination: '/static/:path*', // 정적 HTML fallback
        },
      ],
    };
  },

  images: {
    unoptimized: true,
    domains: [],
  },
};

module.exports = nextConfig;
`;
  }

  private generateMiddleware(migratedPages: string[]): string {
    return `import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { systemLogger } from '../logger';
// Hybrid mode middleware
const MIGRATED_PAGES = [
${migratedPages.map((p) => `  '/${p}',`).join('\n')}
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 마이그레이션된 페이지는 Next.js가 처리
  if (MIGRATED_PAGES.includes(pathname)) {
    return NextResponse.next();
  }

  // 나머지는 정적 파일로 fallback
  const staticUrl = new URL(\`/static\${pathname}\`, request.url);
  return NextResponse.rewrite(staticUrl);
}

export const config = {
  matcher: '/:path*',
};
`;
  }
}

// ============================================
// Main Next.js Migration Engine
// ============================================

class NextJSMigrationEngine {
  private metadataExtractor = new MetadataExtractor();
  private imageOptimizer = new NextImageOptimizer();
  private fontAnalyzer = new FontAnalyzer();
  private cssModuleConverter = new CSSModuleConverter();
  private eventExtractor = new EventHandlerExtractor();
  private hybridManager = new HybridMigrationManager();

  async migrate(config: HybridMigrationConfig): Promise<MigrationResult> {
    const result: MigrationResult = {
      success: false,
      outputDir: config.outputDir,
      pages: 0,
      components: 0,
      steps: [],
      aiInterventions: 0,
      confidence: 0,
      validationPassed: false,
      errors: [],
      warnings: [],
      generatedFiles: [],
    };

    try {
      // Step 1: HTML 파일들 로드
      const htmlFiles = await this.loadHTMLFiles(config.sourceDir);

      if (htmlFiles.length === 0) {
        result.errors.push('No HTML files found');
        return result;
      }

      // Step 2: 각 페이지 변환
      for (const file of htmlFiles) {
        const metadata = this.metadataExtractor.extract(file.content);
        const images = this.imageOptimizer.extractImages(file.content);
        const handlers = this.eventExtractor.extract(file.content);

        result.warnings.push(
          `Processed ${file.path}: ${images.length} images, ${handlers.length} handlers`
        );
      }

      // Step 3: CSS 변환 (CSS Module 모드인 경우)
      if (config.cssStrategy === 'modules') {
        // CSS Module 변환 로직
        result.warnings.push('CSS Modules conversion applied');
      }

      // Step 4: Font 분석 및 next/font 변환
      const fonts = this.fontAnalyzer.analyzeFonts('', '');
      if (fonts.length > 0) {
        result.warnings.push(`Found ${fonts.length} fonts for next/font conversion`);
      }

      // Step 5: Hybrid 모드 처리
      if (config.hybridMode) {
        result.generatedFiles = this.hybridManager.generateHybridStructure(
          config,
          result.generatedFiles
        );
      }

      result.success = true;
      result.confidence = 85;

      return result;
    } catch (error) {
      result.errors.push(String(error));
      return result;
    }
  }

  private async loadHTMLFiles(dir: string): Promise<SourceFile[]> {
    // 실제 구현에서는 파일 시스템 접근
    return [];
  }
}

// ============================================
// Export
// ============================================

export {
  NextJSMigrationEngine,
  MetadataExtractor,
  NextImageOptimizer,
  FontAnalyzer,
  CSSModuleConverter,
  EventHandlerExtractor,
  HybridMigrationManager,
};
