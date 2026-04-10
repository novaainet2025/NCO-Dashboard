/**
 * JSX Pattern Transformer - Phase 2-3
 *
 * 50+ JSX 패턴 자동 변환
 * - HTML → JSX 속성 변환
 * - 이벤트 핸들러 변환
 * - 스타일 객체 변환
 * - SVG 속성 변환
 * - 접근성 속성 변환
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================
// Types
// ============================================

export interface JSXTransformResult {
  filePath: string;
  originalContent: string;
  transformedContent: string;
  changes: JSXChange[];
  success: boolean;
  error?: string;
}

export interface JSXChange {
  line: number;
  column?: number;
  original: string;
  transformed: string;
  pattern: string;
  category: JSXPatternCategory;
}

export type JSXPatternCategory =
  | 'html-attribute'
  | 'event-handler'
  | 'style'
  | 'svg'
  | 'accessibility'
  | 'react-specific'
  | 'deprecated'
  | 'boolean-attribute';

export interface JSXPattern {
  name: string;
  category: JSXPatternCategory;
  pattern: RegExp;
  replacement: string | ((match: string, ...groups: string[]) => string);
  description: string;
}

export interface TransformerOptions {
  patterns?: JSXPattern[];
  skipPatterns?: string[];
  onProgress?: (file: string, changes: number) => void;
}

// ============================================
// 50+ JSX 변환 패턴
// ============================================

export const JSX_PATTERNS: JSXPattern[] = [
  // ============================================
  // HTML → JSX 속성 변환 (15개)
  // ============================================
  {
    name: 'class-to-className',
    category: 'html-attribute',
    pattern: /\bclass=/g,
    replacement: 'className=',
    description: 'HTML class → React className',
  },
  {
    name: 'for-to-htmlFor',
    category: 'html-attribute',
    pattern: /\bfor=/g,
    replacement: 'htmlFor=',
    description: 'HTML for → React htmlFor',
  },
  {
    name: 'tabindex-to-tabIndex',
    category: 'html-attribute',
    pattern: /\btabindex=/g,
    replacement: 'tabIndex=',
    description: 'HTML tabindex → React tabIndex',
  },
  {
    name: 'readonly-to-readOnly',
    category: 'html-attribute',
    pattern: /\breadonly(?=[\s/>])/gi,
    replacement: 'readOnly',
    description: 'HTML readonly → React readOnly',
  },
  {
    name: 'maxlength-to-maxLength',
    category: 'html-attribute',
    pattern: /\bmaxlength=/gi,
    replacement: 'maxLength=',
    description: 'HTML maxlength → React maxLength',
  },
  {
    name: 'minlength-to-minLength',
    category: 'html-attribute',
    pattern: /\bminlength=/gi,
    replacement: 'minLength=',
    description: 'HTML minlength → React minLength',
  },
  {
    name: 'cellpadding-to-cellPadding',
    category: 'html-attribute',
    pattern: /\bcellpadding=/gi,
    replacement: 'cellPadding=',
    description: 'HTML cellpadding → React cellPadding',
  },
  {
    name: 'cellspacing-to-cellSpacing',
    category: 'html-attribute',
    pattern: /\bcellspacing=/gi,
    replacement: 'cellSpacing=',
    description: 'HTML cellspacing → React cellSpacing',
  },
  {
    name: 'colspan-to-colSpan',
    category: 'html-attribute',
    pattern: /\bcolspan=/gi,
    replacement: 'colSpan=',
    description: 'HTML colspan → React colSpan',
  },
  {
    name: 'rowspan-to-rowSpan',
    category: 'html-attribute',
    pattern: /\browspan=/gi,
    replacement: 'rowSpan=',
    description: 'HTML rowspan → React rowSpan',
  },
  {
    name: 'charset-to-charSet',
    category: 'html-attribute',
    pattern: /\bcharset=/gi,
    replacement: 'charSet=',
    description: 'HTML charset → React charSet',
  },
  {
    name: 'datetime-to-dateTime',
    category: 'html-attribute',
    pattern: /\bdatetime=/gi,
    replacement: 'dateTime=',
    description: 'HTML datetime → React dateTime',
  },
  {
    name: 'enctype-to-encType',
    category: 'html-attribute',
    pattern: /\benctype=/gi,
    replacement: 'encType=',
    description: 'HTML enctype → React encType',
  },
  {
    name: 'formaction-to-formAction',
    category: 'html-attribute',
    pattern: /\bformaction=/gi,
    replacement: 'formAction=',
    description: 'HTML formaction → React formAction',
  },
  {
    name: 'formenctype-to-formEncType',
    category: 'html-attribute',
    pattern: /\bformenctype=/gi,
    replacement: 'formEncType=',
    description: 'HTML formenctype → React formEncType',
  },

  // ============================================
  // 이벤트 핸들러 변환 (12개)
  // ============================================
  {
    name: 'onclick-to-onClick',
    category: 'event-handler',
    pattern: /\bonclick=/gi,
    replacement: 'onClick=',
    description: 'HTML onclick → React onClick',
  },
  {
    name: 'onchange-to-onChange',
    category: 'event-handler',
    pattern: /\bonchange=/gi,
    replacement: 'onChange=',
    description: 'HTML onchange → React onChange',
  },
  {
    name: 'onsubmit-to-onSubmit',
    category: 'event-handler',
    pattern: /\bonsubmit=/gi,
    replacement: 'onSubmit=',
    description: 'HTML onsubmit → React onSubmit',
  },
  {
    name: 'onfocus-to-onFocus',
    category: 'event-handler',
    pattern: /\bonfocus=/gi,
    replacement: 'onFocus=',
    description: 'HTML onfocus → React onFocus',
  },
  {
    name: 'onblur-to-onBlur',
    category: 'event-handler',
    pattern: /\bonblur=/gi,
    replacement: 'onBlur=',
    description: 'HTML onblur → React onBlur',
  },
  {
    name: 'onkeydown-to-onKeyDown',
    category: 'event-handler',
    pattern: /\bonkeydown=/gi,
    replacement: 'onKeyDown=',
    description: 'HTML onkeydown → React onKeyDown',
  },
  {
    name: 'onkeyup-to-onKeyUp',
    category: 'event-handler',
    pattern: /\bonkeyup=/gi,
    replacement: 'onKeyUp=',
    description: 'HTML onkeyup → React onKeyUp',
  },
  {
    name: 'onkeypress-to-onKeyPress',
    category: 'event-handler',
    pattern: /\bonkeypress=/gi,
    replacement: 'onKeyPress=',
    description: 'HTML onkeypress → React onKeyPress',
  },
  {
    name: 'onmouseover-to-onMouseOver',
    category: 'event-handler',
    pattern: /\bonmouseover=/gi,
    replacement: 'onMouseOver=',
    description: 'HTML onmouseover → React onMouseOver',
  },
  {
    name: 'onmouseout-to-onMouseOut',
    category: 'event-handler',
    pattern: /\bonmouseout=/gi,
    replacement: 'onMouseOut=',
    description: 'HTML onmouseout → React onMouseOut',
  },
  {
    name: 'onmouseenter-to-onMouseEnter',
    category: 'event-handler',
    pattern: /\bonmouseenter=/gi,
    replacement: 'onMouseEnter=',
    description: 'HTML onmouseenter → React onMouseEnter',
  },
  {
    name: 'onmouseleave-to-onMouseLeave',
    category: 'event-handler',
    pattern: /\bonmouseleave=/gi,
    replacement: 'onMouseLeave=',
    description: 'HTML onmouseleave → React onMouseLeave',
  },

  // ============================================
  // 스타일 변환 (8개)
  // ============================================
  {
    name: 'inline-style-string-to-object',
    category: 'style',
    pattern: /style="([^"]+)"/g,
    replacement: (match: string, styleString: string) => {
      try {
        const styleObj = parseInlineStyle(styleString);
        return `style={${JSON.stringify(styleObj)}}`;
      } catch {
        return match;
      }
    },
    description: 'Inline style string → style object',
  },
  {
    name: 'background-color-to-backgroundColor',
    category: 'style',
    pattern: /background-color:/g,
    replacement: 'backgroundColor:',
    description: 'CSS background-color → camelCase',
  },
  {
    name: 'font-size-to-fontSize',
    category: 'style',
    pattern: /font-size:/g,
    replacement: 'fontSize:',
    description: 'CSS font-size → camelCase',
  },
  {
    name: 'font-weight-to-fontWeight',
    category: 'style',
    pattern: /font-weight:/g,
    replacement: 'fontWeight:',
    description: 'CSS font-weight → camelCase',
  },
  {
    name: 'text-align-to-textAlign',
    category: 'style',
    pattern: /text-align:/g,
    replacement: 'textAlign:',
    description: 'CSS text-align → camelCase',
  },
  {
    name: 'margin-top-to-marginTop',
    category: 'style',
    pattern: /margin-top:/g,
    replacement: 'marginTop:',
    description: 'CSS margin-top → camelCase',
  },
  {
    name: 'padding-bottom-to-paddingBottom',
    category: 'style',
    pattern: /padding-bottom:/g,
    replacement: 'paddingBottom:',
    description: 'CSS padding-bottom → camelCase',
  },
  {
    name: 'border-radius-to-borderRadius',
    category: 'style',
    pattern: /border-radius:/g,
    replacement: 'borderRadius:',
    description: 'CSS border-radius → camelCase',
  },

  // ============================================
  // SVG 속성 변환 (10개)
  // ============================================
  {
    name: 'stroke-width-to-strokeWidth',
    category: 'svg',
    pattern: /\bstroke-width=/g,
    replacement: 'strokeWidth=',
    description: 'SVG stroke-width → strokeWidth',
  },
  {
    name: 'stroke-linecap-to-strokeLinecap',
    category: 'svg',
    pattern: /\bstroke-linecap=/g,
    replacement: 'strokeLinecap=',
    description: 'SVG stroke-linecap → strokeLinecap',
  },
  {
    name: 'stroke-linejoin-to-strokeLinejoin',
    category: 'svg',
    pattern: /\bstroke-linejoin=/g,
    replacement: 'strokeLinejoin=',
    description: 'SVG stroke-linejoin → strokeLinejoin',
  },
  {
    name: 'stroke-dasharray-to-strokeDasharray',
    category: 'svg',
    pattern: /\bstroke-dasharray=/g,
    replacement: 'strokeDasharray=',
    description: 'SVG stroke-dasharray → strokeDasharray',
  },
  {
    name: 'stroke-dashoffset-to-strokeDashoffset',
    category: 'svg',
    pattern: /\bstroke-dashoffset=/g,
    replacement: 'strokeDashoffset=',
    description: 'SVG stroke-dashoffset → strokeDashoffset',
  },
  {
    name: 'fill-rule-to-fillRule',
    category: 'svg',
    pattern: /\bfill-rule=/g,
    replacement: 'fillRule=',
    description: 'SVG fill-rule → fillRule',
  },
  {
    name: 'clip-path-to-clipPath',
    category: 'svg',
    pattern: /\bclip-path=/g,
    replacement: 'clipPath=',
    description: 'SVG clip-path → clipPath',
  },
  {
    name: 'clip-rule-to-clipRule',
    category: 'svg',
    pattern: /\bclip-rule=/g,
    replacement: 'clipRule=',
    description: 'SVG clip-rule → clipRule',
  },
  {
    name: 'xlink-href-to-xlinkHref',
    category: 'svg',
    pattern: /\bxlink:href=/g,
    replacement: 'xlinkHref=',
    description: 'SVG xlink:href → xlinkHref',
  },
  {
    name: 'xmlns-xlink-to-xmlnsXlink',
    category: 'svg',
    pattern: /\bxmlns:xlink=/g,
    replacement: 'xmlnsXlink=',
    description: 'SVG xmlns:xlink → xmlnsXlink',
  },

  // ============================================
  // 접근성 속성 변환 (5개)
  // ============================================
  {
    name: 'aria-label-to-ariaLabel',
    category: 'accessibility',
    pattern: /\baria-label=/g,
    replacement: 'aria-label=', // Keep as-is in React
    description: 'aria-label (preserved)',
  },
  {
    name: 'aria-hidden-to-ariaHidden',
    category: 'accessibility',
    pattern: /\baria-hidden=/g,
    replacement: 'aria-hidden=',
    description: 'aria-hidden (preserved)',
  },
  {
    name: 'aria-describedby-to-ariaDescribedby',
    category: 'accessibility',
    pattern: /\baria-describedby=/g,
    replacement: 'aria-describedby=',
    description: 'aria-describedby (preserved)',
  },
  {
    name: 'aria-labelledby-to-ariaLabelledby',
    category: 'accessibility',
    pattern: /\baria-labelledby=/g,
    replacement: 'aria-labelledby=',
    description: 'aria-labelledby (preserved)',
  },
  {
    name: 'role-attribute',
    category: 'accessibility',
    pattern: /\brole=/g,
    replacement: 'role=',
    description: 'role attribute (preserved)',
  },

  // ============================================
  // Boolean 속성 변환 (5개)
  // ============================================
  {
    name: 'checked-boolean',
    category: 'boolean-attribute',
    pattern: /\bchecked(?=[\s/>])/g,
    replacement: 'checked={true}',
    description: 'checked → checked={true}',
  },
  {
    name: 'disabled-boolean',
    category: 'boolean-attribute',
    pattern: /\bdisabled(?=[\s/>])/g,
    replacement: 'disabled={true}',
    description: 'disabled → disabled={true}',
  },
  {
    name: 'selected-boolean',
    category: 'boolean-attribute',
    pattern: /\bselected(?=[\s/>])/g,
    replacement: 'selected={true}',
    description: 'selected → selected={true}',
  },
  {
    name: 'required-boolean',
    category: 'boolean-attribute',
    pattern: /\brequired(?=[\s/>])/g,
    replacement: 'required={true}',
    description: 'required → required={true}',
  },
  {
    name: 'autofocus-to-autoFocus',
    category: 'boolean-attribute',
    pattern: /\bautofocus(?=[\s/>])/gi,
    replacement: 'autoFocus={true}',
    description: 'autofocus → autoFocus={true}',
  },

  // ============================================
  // React Specific 변환 (5개)
  // ============================================
  {
    name: 'dangerouslySetInnerHTML',
    category: 'react-specific',
    pattern: /innerHTML="([^"]+)"/g,
    replacement: 'dangerouslySetInnerHTML={{__html: "$1"}}',
    description: 'innerHTML → dangerouslySetInnerHTML',
  },
  {
    name: 'self-closing-void-elements',
    category: 'react-specific',
    pattern: /<(br|hr|img|input|meta|link)([^>]*)(?<!\/)>/gi,
    replacement: '<$1$2 />',
    description: 'Self-closing void elements',
  },
  {
    name: 'comment-to-jsx-comment',
    category: 'react-specific',
    pattern: /<!--(.+?)-->/g,
    replacement: '{/* $1 */}',
    description: 'HTML comment → JSX comment',
  },
  {
    name: 'value-defaultValue',
    category: 'react-specific',
    pattern: /\bvalue="([^"]+)"(?=[^}]*<\/(?:textarea|select)>)/gi,
    replacement: 'defaultValue="$1"',
    description: 'value → defaultValue for uncontrolled',
  },
  {
    name: 'contenteditable-to-contentEditable',
    category: 'react-specific',
    pattern: /\bcontenteditable=/gi,
    replacement: 'contentEditable=',
    description: 'contenteditable → contentEditable',
  },
];

// ============================================
// Helper Functions
// ============================================

/**
 * 인라인 스타일 문자열을 객체로 파싱
 */
function parseInlineStyle(styleString: string): Record<string, string> {
  const styleObj: Record<string, string> = {};
  const declarations = styleString.split(';').filter(d => d.trim());

  for (const declaration of declarations) {
    const [property, value] = declaration.split(':').map(s => s.trim());
    if (property && value) {
      // kebab-case to camelCase
      const camelProperty = property.replace(/-([a-z])/g, (_, letter) =>
        letter.toUpperCase()
      );
      styleObj[camelProperty] = value;
    }
  }

  return styleObj;
}

/**
 * CSS 속성을 camelCase로 변환
 */
export function cssPropertyToCamelCase(property: string): string {
  return property.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

// ============================================
// JSX Pattern Transformer Class
// ============================================

export class JSXPatternTransformer {
  private patterns: JSXPattern[];
  private skipPatterns: Set<string>;
  private onProgress: (file: string, changes: number) => void;

  constructor(options: TransformerOptions = {}) {
    this.patterns = options.patterns || JSX_PATTERNS;
    this.skipPatterns = new Set(options.skipPatterns || []);
    this.onProgress = options.onProgress || (() => {});
  }

  /**
   * 단일 파일 변환
   */
  transformFile(filePath: string): JSXTransformResult {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const changes: JSXChange[] = [];
      let transformed = content;

      for (const pattern of this.patterns) {
        if (this.skipPatterns.has(pattern.name)) continue;

        const matches = content.matchAll(new RegExp(pattern.pattern.source, 'g'));
        for (const match of matches) {
          const original = match[0];
          const replacement =
            typeof pattern.replacement === 'function'
              ? pattern.replacement(match[0], ...match.slice(1))
              : match[0].replace(pattern.pattern, pattern.replacement);

          if (original !== replacement) {
            const lineNumber = this.getLineNumber(content, match.index || 0);
            changes.push({
              line: lineNumber,
              original,
              transformed: replacement,
              pattern: pattern.name,
              category: pattern.category,
            });
          }
        }

        // 실제 변환 적용
        if (typeof pattern.replacement === 'function') {
          transformed = transformed.replace(
            pattern.pattern,
            pattern.replacement as (...args: string[]) => string
          );
        } else {
          transformed = transformed.replace(pattern.pattern, pattern.replacement);
        }
      }

      this.onProgress(filePath, changes.length);

      return {
        filePath,
        originalContent: content,
        transformedContent: transformed,
        changes,
        success: true,
      };
    } catch (error) {
      return {
        filePath,
        originalContent: '',
        transformedContent: '',
        changes: [],
        success: false,
        error: String(error),
      };
    }
  }

  /**
   * 문자열 직접 변환 (파일 없이)
   */
  transformContent(content: string): {
    transformed: string;
    changes: JSXChange[];
  } {
    const changes: JSXChange[] = [];
    let transformed = content;

    for (const pattern of this.patterns) {
      if (this.skipPatterns.has(pattern.name)) continue;

      const regex = new RegExp(pattern.pattern.source, pattern.pattern.flags);
      const matches = Array.from(content.matchAll(regex));

      for (const match of matches) {
        const original = match[0];
        const replacement =
          typeof pattern.replacement === 'function'
            ? pattern.replacement(match[0], ...match.slice(1))
            : match[0].replace(pattern.pattern, pattern.replacement);

        if (original !== replacement) {
          changes.push({
            line: this.getLineNumber(content, match.index || 0),
            original,
            transformed: replacement,
            pattern: pattern.name,
            category: pattern.category,
          });
        }
      }

      // 적용
      if (typeof pattern.replacement === 'function') {
        transformed = transformed.replace(
          pattern.pattern,
          pattern.replacement as (...args: string[]) => string
        );
      } else {
        transformed = transformed.replace(pattern.pattern, pattern.replacement);
      }
    }

    return { transformed, changes };
  }

  /**
   * 프로젝트 전체 변환
   */
  async transformProject(
    projectPath: string,
    options?: { dryRun?: boolean; extensions?: string[] }
  ): Promise<{
    results: JSXTransformResult[];
    summary: {
      total: number;
      success: number;
      failed: number;
      totalChanges: number;
      byCategory: Record<JSXPatternCategory, number>;
    };
  }> {
    const extensions = options?.extensions || ['.jsx', '.tsx', '.js', '.ts'];
    const files = this.collectFiles(projectPath, extensions);
    const results: JSXTransformResult[] = [];
    const byCategory: Record<JSXPatternCategory, number> = {
      'html-attribute': 0,
      'event-handler': 0,
      style: 0,
      svg: 0,
      accessibility: 0,
      'react-specific': 0,
      deprecated: 0,
      'boolean-attribute': 0,
    };

    for (const file of files) {
      const result = this.transformFile(file);
      results.push(result);

      // 카테고리별 집계
      for (const change of result.changes) {
        byCategory[change.category]++;
      }

      // 변경사항 저장
      if (!options?.dryRun && result.success && result.changes.length > 0) {
        fs.writeFileSync(file, result.transformedContent);
      }
    }

    return {
      results,
      summary: {
        total: results.length,
        success: results.filter(r => r.success).length,
        failed: results.filter(r => !r.success).length,
        totalChanges: results.reduce((sum, r) => sum + r.changes.length, 0),
        byCategory,
      },
    };
  }

  /**
   * 라인 번호 계산
   */
  private getLineNumber(content: string, index: number): number {
    return content.substring(0, index).split('\n').length;
  }

  /**
   * 파일 수집
   */
  private collectFiles(dirPath: string, extensions: string[]): string[] {
    const files: string[] = [];

    const traverse = (currentPath: string) => {
      if (!fs.existsSync(currentPath)) return;

      const stat = fs.statSync(currentPath);
      if (stat.isDirectory()) {
        if (
          ['node_modules', '.next', '.git', 'dist', 'build'].includes(
            path.basename(currentPath)
          )
        ) {
          return;
        }
        const entries = fs.readdirSync(currentPath);
        for (const entry of entries) {
          traverse(path.join(currentPath, entry));
        }
      } else if (stat.isFile()) {
        const ext = path.extname(currentPath);
        if (extensions.includes(ext)) {
          files.push(currentPath);
        }
      }
    };

    traverse(dirPath);
    return files;
  }

  /**
   * 패턴 추가
   */
  addPattern(pattern: JSXPattern): void {
    this.patterns.push(pattern);
  }

  /**
   * 패턴 제거
   */
  removePattern(name: string): void {
    this.patterns = this.patterns.filter(p => p.name !== name);
  }

  /**
   * 패턴 목록 조회
   */
  getPatterns(): JSXPattern[] {
    return [...this.patterns];
  }

  /**
   * 카테고리별 패턴 조회
   */
  getPatternsByCategory(category: JSXPatternCategory): JSXPattern[] {
    return this.patterns.filter(p => p.category === category);
  }
}

// ============================================
// Convenience Functions
// ============================================

/**
 * 단일 파일 JSX 변환
 */
export function transformJSX(
  filePath: string,
  options?: TransformerOptions
): JSXTransformResult {
  const transformer = new JSXPatternTransformer(options);
  return transformer.transformFile(filePath);
}

/**
 * 문자열 JSX 변환
 */
export function transformJSXContent(
  content: string,
  options?: TransformerOptions
): { transformed: string; changes: JSXChange[] } {
  const transformer = new JSXPatternTransformer(options);
  return transformer.transformContent(content);
}

/**
 * 프로젝트 전체 JSX 변환
 */
export async function transformProjectJSX(
  projectPath: string,
  options?: TransformerOptions & { dryRun?: boolean }
): Promise<{
  results: JSXTransformResult[];
  summary: {
    total: number;
    success: number;
    failed: number;
    totalChanges: number;
    byCategory: Record<JSXPatternCategory, number>;
  };
}> {
  const transformer = new JSXPatternTransformer(options);
  return transformer.transformProject(projectPath, { dryRun: options?.dryRun });
}

/**
 * 변환 리포트 생성
 */
export function generateJSXReport(results: JSXTransformResult[]): string {
  let report = `# JSX 패턴 변환 리포트\n\n`;

  const successful = results.filter(r => r.success && r.changes.length > 0);
  const failed = results.filter(r => !r.success);
  const totalChanges = results.reduce((sum, r) => sum + r.changes.length, 0);

  // 카테고리별 집계
  const byCategory: Record<string, number> = {};
  for (const result of results) {
    for (const change of result.changes) {
      byCategory[change.category] = (byCategory[change.category] || 0) + 1;
    }
  }

  report += `## 요약\n\n`;
  report += `- 총 파일: ${results.length}개\n`;
  report += `- 변환됨: ${successful.length}개\n`;
  report += `- 실패: ${failed.length}개\n`;
  report += `- 총 변경: ${totalChanges}건\n\n`;

  report += `## 카테고리별 변환\n\n`;
  for (const [category, count] of Object.entries(byCategory)) {
    report += `- ${category}: ${count}건\n`;
  }
  report += '\n';

  if (successful.length > 0) {
    report += `## 변환된 파일 (상위 20개)\n\n`;
    for (const result of successful.slice(0, 20)) {
      report += `### ${result.filePath}\n\n`;
      report += `변경: ${result.changes.length}건\n\n`;
      for (const change of result.changes.slice(0, 10)) {
        report += `- Line ${change.line}: \`${change.pattern}\`\n`;
        report += `  - Before: \`${change.original}\`\n`;
        report += `  - After: \`${change.transformed}\`\n`;
      }
      if (result.changes.length > 10) {
        report += `  ... 외 ${result.changes.length - 10}건\n`;
      }
      report += '\n';
    }
  }

  if (failed.length > 0) {
    report += `## 실패한 파일\n\n`;
    for (const result of failed) {
      report += `- ${result.filePath}: ${result.error}\n`;
    }
  }

  return report;
}

/**
 * 패턴 문서 생성
 */
export function generatePatternDocs(): string {
  let docs = `# JSX 패턴 변환 문서\n\n`;
  docs += `총 ${JSX_PATTERNS.length}개 패턴\n\n`;

  const byCategory = new Map<JSXPatternCategory, JSXPattern[]>();
  for (const pattern of JSX_PATTERNS) {
    const patterns = byCategory.get(pattern.category) || [];
    patterns.push(pattern);
    byCategory.set(pattern.category, patterns);
  }

  for (const [category, patterns] of Array.from(byCategory.entries())) {
    docs += `## ${category} (${patterns.length}개)\n\n`;
    docs += `| 패턴명 | 설명 |\n`;
    docs += `|--------|------|\n`;
    for (const pattern of patterns) {
      docs += `| ${pattern.name} | ${pattern.description} |\n`;
    }
    docs += '\n';
  }

  return docs;
}
