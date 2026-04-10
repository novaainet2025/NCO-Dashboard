/**
import { Server } from 'lucide-react';

 * CSS-in-JS Migrator - Phase 3-3
 *
 * CSS-in-JS 라이브러리를 Next.js 호환 패턴으로 변환
 * - styled-components → Server Component 호환
 * - emotion → App Router 지원
 * - inline styles → Tailwind/CSS Modules
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================
// Types
// ============================================

export interface CSSInJSResult {
  filePath: string;
  originalContent: string;
  convertedContent: string;
  changes: CSSInJSChange[];
  warnings: string[];
  detectedLibrary: CSSInJSLibrary | null;
  success: boolean;
  error?: string;
}

export interface CSSInJSChange {
  line: number;
  type: CSSInJSChangeType;
  original: string;
  converted: string;
  description: string;
}

export type CSSInJSChangeType =
  | 'use-client-directive'
  | 'styled-import'
  | 'emotion-import'
  | 'style-registry'
  | 'css-module-convert'
  | 'tailwind-convert'
  | 'inline-style-fix';

export type CSSInJSLibrary =
  | 'styled-components'
  | 'emotion'
  | '@emotion/react'
  | '@emotion/styled'
  | 'linaria'
  | 'stitches'
  | 'vanilla-extract'
  | 'unknown';

export interface CSSInJSMigratorOptions {
  targetFormat?: 'keep' | 'css-modules' | 'tailwind';
  addClientDirective?: boolean;
  generateRegistry?: boolean;
  onProgress?: (file: string, status: string) => void;
}

// ============================================
// CSS-in-JS 패턴
// ============================================

const CSS_IN_JS_PATTERNS = {
  // styled-components
  styledComponents: {
    import: /import\s+(?:styled|\{[^}]*styled[^}]*\})\s+from\s+['"]styled-components['"]/g,
    usage: /styled\.(\w+)`[^`]*`|styled\([^)]+\)`[^`]*`/g,
    createGlobalStyle: /createGlobalStyle`[^`]*`/g,
    css: /css`[^`]*`/g,
  },

  // Emotion
  emotion: {
    import: /import\s+(?:\{[^}]*\})\s+from\s+['"]@emotion\/(react|styled|css)['"]/g,
    styled: /styled\.(\w+)`[^`]*`|styled\([^)]+\)`[^`]*`/g,
    css: /css`[^`]*`/g,
    jsx: /jsx`[^`]*`/g,
    Global: /<Global\s+styles=\{[^}]+\}\s*\/>/g,
  },

  // Linaria
  linaria: {
    import: /import\s+(?:\{[^}]*\})\s+from\s+['"]linaria['"]/g,
    styled: /styled\.(\w+)`[^`]*`/g,
    css: /css`[^`]*`/g,
  },

  // Stitches
  stitches: {
    import: /import\s+(?:\{[^}]*\})\s+from\s+['"]@stitches\/react['"]/g,
    styled: /styled\(['"](\w+)['"],\s*\{[^}]*\}\)/g,
    css: /css\(\{[^}]*\}\)/g,
  },

  // Vanilla Extract
  vanillaExtract: {
    import: /import\s+(?:\{[^}]*\})\s+from\s+['"]@vanilla-extract\/(css|recipes)['"]/g,
    style: /style\(\{[^}]*\}\)/g,
  },
};

// ============================================
// styled-components Registry Template
// ============================================

const STYLED_COMPONENTS_REGISTRY = `'use client';

import React, { useState } from 'react';
import { useServerInsertedHTML } from 'next/navigation';
import { ServerStyleSheet, StyleSheetManager } from 'styled-components';

export default function StyledComponentsRegistry({
  children,
}: {
  children: React.ReactNode;
}) {
  const [styledComponentsStyleSheet] = useState(() => new ServerStyleSheet());

  useServerInsertedHTML(() => {
    const styles = styledComponentsStyleSheet.getStyleElement();
    styledComponentsStyleSheet.instance.clearTag();
    return <>{styles}</>;
  });

  if (typeof window !== 'undefined') return <>{children}</>;

  return (
    <StyleSheetManager sheet={styledComponentsStyleSheet.instance}>
      {children}
    </StyleSheetManager>
  );
}
`;

// ============================================
// Emotion Registry Template
// ============================================

const EMOTION_REGISTRY = `'use client';

import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { useServerInsertedHTML } from 'next/navigation';
import { useState } from 'react';

export default function EmotionRegistry({
  children,
}: {
  children: React.ReactNode;
}) {
  const [cache] = useState(() => {
    const cache = createCache({ key: 'css' });
    cache.compat = true;
    return cache;
  });

  useServerInsertedHTML(() => {
    return (
      <style
        data-emotion={\`\${cache.key} \${Object.keys(cache.inserted).join(' ')}\`}
        dangerouslySetInnerHTML={{
          __html: Object.values(cache.inserted).join(' '),
        }}
      />
    );
  });

  return <CacheProvider value={cache}>{children}</CacheProvider>;
}
`;

// ============================================
// CSS-in-JS Migrator Class
// ============================================

export class CSSInJSMigrator {
  private options: Required<CSSInJSMigratorOptions>;

  constructor(options: CSSInJSMigratorOptions = {}) {
    this.options = {
      targetFormat: options.targetFormat ?? 'keep',
      addClientDirective: options.addClientDirective ?? true,
      generateRegistry: options.generateRegistry ?? true,
      onProgress: options.onProgress || (() => {}),
    };
  }

  /**
   * CSS-in-JS 라이브러리 감지
   */
  detectLibrary(content: string): CSSInJSLibrary | null {
    if (CSS_IN_JS_PATTERNS.styledComponents.import.test(content)) {
      return 'styled-components';
    }
    if (CSS_IN_JS_PATTERNS.emotion.import.test(content)) {
      return '@emotion/react';
    }
    if (CSS_IN_JS_PATTERNS.linaria.import.test(content)) {
      return 'linaria';
    }
    if (CSS_IN_JS_PATTERNS.stitches.import.test(content)) {
      return 'stitches';
    }
    if (CSS_IN_JS_PATTERNS.vanillaExtract.import.test(content)) {
      return 'vanilla-extract';
    }
    return null;
  }

  /**
   * 단일 파일 변환
   */
  convertFile(filePath: string): CSSInJSResult {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const library = this.detectLibrary(content);

      if (!library) {
        return {
          filePath,
          originalContent: content,
          convertedContent: content,
          changes: [],
          warnings: [],
          detectedLibrary: null,
          success: true,
        };
      }

      const changes: CSSInJSChange[] = [];
      const warnings: string[] = [];
      let converted = content;

      // 1. 'use client' 추가
      if (this.options.addClientDirective && !content.includes("'use client'")) {
        converted = "'use client';\n\n" + converted;
        changes.push({
          line: 1,
          type: 'use-client-directive',
          original: '',
          converted: "'use client';",
          description: 'Client component 지시자 추가',
        });
      }

      // 2. 라이브러리별 변환
      switch (library) {
        case 'styled-components':
          converted = this.convertStyledComponents(converted, changes, warnings);
          break;
        case '@emotion/react':
          converted = this.convertEmotion(converted, changes, warnings);
          break;
        case 'linaria':
          // Linaria는 제로 런타임이므로 별도 처리 불필요
          warnings.push('Linaria는 제로 런타임입니다. 대부분 호환됩니다.');
          break;
        case 'vanilla-extract':
          // Vanilla Extract는 빌드 타임 CSS이므로 호환
          warnings.push('Vanilla Extract는 빌드 타임 CSS입니다. 별도 변환 불필요.');
          break;
        default:
          warnings.push(`${library}는 수동 검토가 필요합니다.`);
      }

      this.options.onProgress(filePath, 'converted');

      return {
        filePath,
        originalContent: content,
        convertedContent: converted,
        changes,
        warnings,
        detectedLibrary: library,
        success: true,
      };
    } catch (error) {
      return {
        filePath,
        originalContent: '',
        convertedContent: '',
        changes: [],
        warnings: [],
        detectedLibrary: null,
        success: false,
        error: String(error),
      };
    }
  }

  /**
   * styled-components 변환
   */
  private convertStyledComponents(
    content: string,
    changes: CSSInJSChange[],
    warnings: string[]
  ): string {
    const result = content;

    // createGlobalStyle 경고
    if (CSS_IN_JS_PATTERNS.styledComponents.createGlobalStyle.test(content)) {
      warnings.push('createGlobalStyle 발견 - layout.tsx에서 StyledComponentsRegistry로 래핑 필요');
    }

    // ServerStyleSheet 사용 확인
    if (!content.includes('StyledComponentsRegistry')) {
      warnings.push('styled-components 사용 시 StyledComponentsRegistry 래핑 필요');
    }

    return result;
  }

  /**
   * Emotion 변환
   */
  private convertEmotion(
    content: string,
    changes: CSSInJSChange[],
    warnings: string[]
  ): string {
    const result = content;

    // Global 컴포넌트 경고
    if (CSS_IN_JS_PATTERNS.emotion.Global.test(content)) {
      warnings.push('Global 컴포넌트 발견 - layout.tsx에서 EmotionRegistry로 래핑 필요');
    }

    // CacheProvider 사용 확인
    if (!content.includes('CacheProvider') && !content.includes('EmotionRegistry')) {
      warnings.push('Emotion 사용 시 EmotionRegistry/CacheProvider 래핑 필요');
    }

    return result;
  }

  /**
   * 프로젝트 전체 변환
   */
  async convertProject(
    projectPath: string,
    options?: { dryRun?: boolean }
  ): Promise<{
    results: CSSInJSResult[];
    summary: {
      total: number;
      converted: number;
      failed: number;
      byLibrary: Record<string, number>;
    };
    registryFiles: string[];
  }> {
    const files = this.collectFiles(projectPath);
    const results: CSSInJSResult[] = [];
    const byLibrary: Record<string, number> = {};
    const detectedLibraries = new Set<CSSInJSLibrary>();

    for (const file of files) {
      const result = this.convertFile(file);
      results.push(result);

      if (result.detectedLibrary) {
        detectedLibraries.add(result.detectedLibrary);
        byLibrary[result.detectedLibrary] = (byLibrary[result.detectedLibrary] || 0) + 1;
      }

      if (!options?.dryRun && result.success && result.changes.length > 0) {
        fs.writeFileSync(file, result.convertedContent);
      }
    }

    // Registry 파일 생성
    const registryFiles: string[] = [];
    if (this.options.generateRegistry && !options?.dryRun) {
      if (detectedLibraries.has('styled-components')) {
        const registryPath = path.join(projectPath, 'app', 'registry.tsx');
        fs.mkdirSync(path.dirname(registryPath), { recursive: true });
        fs.writeFileSync(registryPath, STYLED_COMPONENTS_REGISTRY);
        registryFiles.push(registryPath);
      }
      if (detectedLibraries.has('@emotion/react')) {
        const registryPath = path.join(projectPath, 'app', 'emotion-registry.tsx');
        fs.mkdirSync(path.dirname(registryPath), { recursive: true });
        fs.writeFileSync(registryPath, EMOTION_REGISTRY);
        registryFiles.push(registryPath);
      }
    }

    return {
      results,
      summary: {
        total: results.length,
        converted: results.filter(r => r.success && r.changes.length > 0).length,
        failed: results.filter(r => !r.success).length,
        byLibrary,
      },
      registryFiles,
    };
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
// CSS-in-JS → CSS Modules 변환 유틸리티
// ============================================

/**
 * styled-components → CSS Modules 변환 프롬프트 생성
 */
export function generateCSSModuleConversionPrompt(
  content: string,
  filePath: string
): string {
  return `
# styled-components → CSS Modules 변환 요청

## 파일: ${filePath}

## 변환 요구사항:
1. styled.xxx\`...\` → CSS Module 클래스로 변환
2. 동적 스타일 → className 조건부 적용
3. 테마 변수 → CSS 변수로 변환
4. 미디어 쿼리 보존

## 원본 코드:
\`\`\`javascript
${content}
\`\`\`

## 출력 형식:
1. ComponentName.module.css 파일 내용
2. 변환된 React 컴포넌트 코드
`;
}

/**
 * CSS-in-JS → Tailwind 변환 프롬프트 생성
 */
export function generateTailwindConversionPrompt(
  content: string,
  filePath: string
): string {
  return `
# styled-components → Tailwind CSS 변환 요청

## 파일: ${filePath}

## 변환 요구사항:
1. styled.xxx\`...\` → Tailwind 클래스로 변환
2. 복잡한 스타일 → @apply 또는 인라인 클래스
3. 동적 스타일 → clsx/cn 조건부 클래스
4. 반응형 스타일 → Tailwind 반응형 접두사

## 원본 코드:
\`\`\`javascript
${content}
\`\`\`

## 변환된 Tailwind 코드를 작성해주세요.
`;
}

// ============================================
// Convenience Functions
// ============================================

export function migrateCSSInJS(
  filePath: string,
  options?: CSSInJSMigratorOptions
): CSSInJSResult {
  const migrator = new CSSInJSMigrator(options);
  return migrator.convertFile(filePath);
}

export async function migrateProjectCSSInJS(
  projectPath: string,
  options?: CSSInJSMigratorOptions & { dryRun?: boolean }
): Promise<{
  results: CSSInJSResult[];
  summary: {
    total: number;
    converted: number;
    failed: number;
    byLibrary: Record<string, number>;
  };
  registryFiles: string[];
}> {
  const migrator = new CSSInJSMigrator(options);
  return migrator.convertProject(projectPath, { dryRun: options?.dryRun });
}

/**
 * 변환 리포트 생성
 */
export function generateCSSInJSReport(
  results: CSSInJSResult[],
  registryFiles: string[]
): string {
  let report = `# CSS-in-JS 마이그레이션 리포트\n\n`;

  const converted = results.filter(r => r.success && r.detectedLibrary);
  const failed = results.filter(r => !r.success);

  report += `## 요약\n\n`;
  report += `- 총 파일: ${results.length}개\n`;
  report += `- CSS-in-JS 감지: ${converted.length}개\n`;
  report += `- 실패: ${failed.length}개\n\n`;

  // 라이브러리별 통계
  const byLibrary = new Map<string, number>();
  for (const result of converted) {
    if (result.detectedLibrary) {
      byLibrary.set(result.detectedLibrary, (byLibrary.get(result.detectedLibrary) || 0) + 1);
    }
  }

  if (byLibrary.size > 0) {
    report += `## 감지된 라이브러리\n\n`;
    for (const [lib, count] of Array.from(byLibrary.entries())) {
      report += `- ${lib}: ${count}개 파일\n`;
    }
    report += '\n';
  }

  if (registryFiles.length > 0) {
    report += `## 생성된 Registry 파일\n\n`;
    for (const file of registryFiles) {
      report += `- ${file}\n`;
    }
    report += '\n';
  }

  // 경고 모음
  const allWarnings: string[] = [];
  for (const result of converted) {
    allWarnings.push(...result.warnings);
  }

  if (allWarnings.length > 0) {
    report += `## 경고 사항\n\n`;
    const uniqueWarnings = [...new Set(allWarnings)];
    for (const warning of uniqueWarnings) {
      report += `- ${warning}\n`;
    }
  }

  return report;
}

// Export Registry Templates
export { STYLED_COMPONENTS_REGISTRY, EMOTION_REGISTRY };
