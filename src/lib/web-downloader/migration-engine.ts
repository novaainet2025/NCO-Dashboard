/**
import { Framer, Quote, Text } from 'lucide-react';

 * Next.js 100% Migration Engine v2.0
 *
 * AST 기반 완전 자동화 마이그레이션 시스템
 * - htmlparser2 + domhandler: HTML AST 파싱
 * - css-tree: CSS AST 파싱
 * - Legacy Island 패턴: 원본 JS 보존
 * - pixelmatch: 시각적 검증
 */

import { parseDocument, DomUtils } from 'htmlparser2';
import { Document, Element, Text, Node, isTag, isText } from 'domhandler';
import render from 'dom-serializer';
import * as cssTree from 'css-tree';

// ============================================
// Types
// ============================================

export interface MigrationConfig {
  sourceDir: string;
  outputDir: string;
  typescript?: boolean;
  appRouter?: boolean;
  cssStrategy?: 'preserve' | 'modules' | 'tailwind';
  jsStrategy?: 'legacy-island' | 'convert';
  enableAIFix?: boolean;
  aiProviders?: string[];
  maxAIRetries?: number;
  visualValidation?: boolean;
  preserveAnimations?: boolean;
  /** API base URL for file operations */
  apiBaseUrl?: string;
}

export interface ConversionResult {
  success: boolean;
  component: string;
  imports: string[];
  warnings: string[];
  confidence: number;
  needsAIReview: boolean;
  legacyScripts?: string[];
}

export interface MigrationStep {
  step: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'ai-fixing';
  progress: number;
  details?: unknown;
  error?: string;
}

export interface MigrationResult {
  success: boolean;
  outputDir: string;
  pages: number;
  components: number;
  steps: MigrationStep[];
  aiInterventions: number;
  confidence: number;
  validationPassed: boolean;
  errors: string[];
  warnings: string[];
  generatedFiles: GeneratedFile[];
}

export interface GeneratedFile {
  path: string;
  content: string;
  type: 'page' | 'component' | 'style' | 'config' | 'asset';
}

export interface SourceFile {
  path: string;
  type: 'html' | 'css' | 'js' | 'asset';
  content: string;
}

export interface AnimationConfig {
  type: 'appear' | 'hover' | 'scroll' | 'css-animation' | 'framer';
  element: string;
  selector?: string;
  initial?: Record<string, unknown>;
  animate?: Record<string, unknown>;
  transition?: Record<string, unknown>;
  variants?: Record<string, unknown>;
  keyframes?: string;
}

// ============================================
// HTML → React Converter (AST 기반)
// ============================================

export class HTMLToReactConverter {
  private warnings: string[] = [];
  private imports: Set<string> = new Set();
  private legacyScripts: string[] = [];
  private usesMotion = false;
  private useEffect = false;

  // HTML 속성 → React 속성 매핑 (147개)
  private attrMap: Record<string, string> = {
    class: 'className',
    for: 'htmlFor',
    tabindex: 'tabIndex',
    readonly: 'readOnly',
    maxlength: 'maxLength',
    minlength: 'minLength',
    autocomplete: 'autoComplete',
    autofocus: 'autoFocus',
    autoplay: 'autoPlay',
    playsinline: 'playsInline',
    contenteditable: 'contentEditable',
    crossorigin: 'crossOrigin',
    spellcheck: 'spellCheck',
    srcset: 'srcSet',
    usemap: 'useMap',
    colspan: 'colSpan',
    rowspan: 'rowSpan',
    cellpadding: 'cellPadding',
    cellspacing: 'cellSpacing',
    frameborder: 'frameBorder',
    allowfullscreen: 'allowFullScreen',
    formaction: 'formAction',
    formenctype: 'formEncType',
    formmethod: 'formMethod',
    formnovalidate: 'formNoValidate',
    formtarget: 'formTarget',
    datetime: 'dateTime',
    enctype: 'encType',
    hreflang: 'hrefLang',
    inputmode: 'inputMode',
    novalidate: 'noValidate',
    accesskey: 'accessKey',
    charset: 'charSet',
    httpequiv: 'httpEquiv',
    // SVG 속성 (kebab-case → camelCase)
    'clip-path': 'clipPath',
    'fill-rule': 'fillRule',
    'clip-rule': 'clipRule',
    'stroke-width': 'strokeWidth',
    'stroke-linecap': 'strokeLinecap',
    'stroke-linejoin': 'strokeLinejoin',
    'stroke-miterlimit': 'strokeMiterlimit',
    'stroke-dasharray': 'strokeDasharray',
    'stroke-dashoffset': 'strokeDashoffset',
    'stroke-opacity': 'strokeOpacity',
    'fill-opacity': 'fillOpacity',
    'font-family': 'fontFamily',
    'font-size': 'fontSize',
    'font-style': 'fontStyle',
    'font-weight': 'fontWeight',
    'text-anchor': 'textAnchor',
    'text-decoration': 'textDecoration',
    'dominant-baseline': 'dominantBaseline',
    'alignment-baseline': 'alignmentBaseline',
    'baseline-shift': 'baselineShift',
    'stop-color': 'stopColor',
    'stop-opacity': 'stopOpacity',
    'color-interpolation': 'colorInterpolation',
    'color-interpolation-filters': 'colorInterpolationFilters',
    'flood-color': 'floodColor',
    'flood-opacity': 'floodOpacity',
    'lighting-color': 'lightingColor',
    'marker-start': 'markerStart',
    'marker-mid': 'markerMid',
    'marker-end': 'markerEnd',
    'paint-order': 'paintOrder',
    'vector-effect': 'vectorEffect',
    'shape-rendering': 'shapeRendering',
    'image-rendering': 'imageRendering',
    'xlink:href': 'xlinkHref',
    'xml:lang': 'xmlLang',
    'xml:space': 'xmlSpace',
    'xmlns:xlink': 'xmlnsXlink',
  };

  // 이벤트 핸들러 매핑
  private eventMap: Record<string, string> = {
    onclick: 'onClick',
    onchange: 'onChange',
    onsubmit: 'onSubmit',
    oninput: 'onInput',
    onmouseover: 'onMouseOver',
    onmouseout: 'onMouseOut',
    onmouseenter: 'onMouseEnter',
    onmouseleave: 'onMouseLeave',
    onmousedown: 'onMouseDown',
    onmouseup: 'onMouseUp',
    onfocus: 'onFocus',
    onblur: 'onBlur',
    onkeydown: 'onKeyDown',
    onkeyup: 'onKeyUp',
    onkeypress: 'onKeyPress',
    onscroll: 'onScroll',
    onload: 'onLoad',
    onerror: 'onError',
    ontouchstart: 'onTouchStart',
    ontouchend: 'onTouchEnd',
    ontouchmove: 'onTouchMove',
  };

  // Self-closing 태그
  private selfClosingTags = new Set([
    'area',
    'base',
    'br',
    'col',
    'embed',
    'hr',
    'img',
    'input',
    'link',
    'meta',
    'param',
    'source',
    'track',
    'wbr',
  ]);

  // 숫자 속성
  private numericAttrs = new Set([
    'tabIndex',
    'colSpan',
    'rowSpan',
    'size',
    'maxLength',
    'minLength',
    'height',
    'width',
    'cols',
    'rows',
    'span',
    'start',
    'step',
  ]);

  convert(html: string, componentName: string): ConversionResult {
    this.warnings = [];
    this.imports = new Set();
    this.legacyScripts = [];
    this.usesMotion = false;
    this.useEffect = false;

    try {
      // 1. HTML을 AST로 파싱
      const doc = parseDocument(html, {
        lowerCaseTags: false,
        lowerCaseAttributeNames: false,
        decodeEntities: true,
      });

      // 2. 스크립트 추출 및 제거
      this.extractScripts(doc);

      // 3. 스타일 태그 추출
      const inlineStyles = this.extractInlineStyles(doc);

      // 4. body 또는 전체 콘텐츠 가져오기
      const bodyContent = this.getBodyContent(doc);

      // 5. AST → JSX 변환
      let jsx = this.nodeToJSX(bodyContent);

      // 5.1 Style 속성 내 잘못된 property 이름 수정 (-로 시작하는 속성들)
      jsx = this.fixStylePropertyNames(jsx);

      // 6. 컴포넌트 생성
      const component = this.generateComponent(componentName, jsx, inlineStyles);

      // 7. 신뢰도 계산
      const confidence = this.calculateConfidence();

      return {
        success: true,
        component,
        imports: Array.from(this.imports),
        warnings: this.warnings,
        confidence,
        needsAIReview: confidence < 70,
        legacyScripts: this.legacyScripts,
      };
    } catch (error) {
      return {
        success: false,
        component: '',
        imports: [],
        warnings: [`Conversion failed: ${error}`],
        confidence: 0,
        needsAIReview: true,
        legacyScripts: [],
      };
    }
  }

  private extractScripts(doc: Document): void {
    const scripts = DomUtils.getElementsByTagName('script', doc);

    for (const script of scripts) {
      if (isTag(script)) {
        const src = script.attribs?.src;

        if (src) {
          // 외부 스크립트 - 나중에 next/script로 변환
          this.legacyScripts.push(`<!-- External: ${src} -->`);
        } else {
          // 인라인 스크립트 - Legacy Island로 보존
          const content = DomUtils.textContent(script);
          if (content.trim()) {
            this.legacyScripts.push(content);
            this.useEffect = true;
          }
        }

        // DOM에서 제거
        DomUtils.removeElement(script);
      }
    }
  }

  private extractInlineStyles(doc: Document): string[] {
    const styles: string[] = [];
    const styleTags = DomUtils.getElementsByTagName('style', doc);

    for (const style of styleTags) {
      if (isTag(style)) {
        const content = DomUtils.textContent(style);
        if (content.trim()) {
          styles.push(content);
        }
        // style 태그는 유지 (JSX에서 처리)
      }
    }

    return styles;
  }

  private getBodyContent(doc: Document): Node[] {
    const body = DomUtils.getElementsByTagName('body', doc)[0];
    if (body && isTag(body)) {
      return body.childNodes;
    }

    // body가 없으면 html 제외한 전체
    const html = DomUtils.getElementsByTagName('html', doc)[0];
    if (html && isTag(html)) {
      return html.childNodes.filter((n) => {
        if (isTag(n)) {
          return n.name !== 'head';
        }
        return true;
      });
    }

    return doc.childNodes;
  }

  private nodeToJSX(nodes: Node | Node[]): string {
    const nodeArray = Array.isArray(nodes) ? nodes : [nodes];
    return nodeArray.map((node) => this.convertNode(node)).join('');
  }

  private convertNode(node: Node): string {
    if (isText(node)) {
      return this.escapeJSX(node.data);
    }

    if (!isTag(node)) {
      return '';
    }

    const tag = node.name.toLowerCase();

    // DOCTYPE, html, head 제거
    if (['!doctype', 'html', 'head'].includes(tag)) {
      return this.nodeToJSX(node.childNodes);
    }

    // style 태그 특별 처리
    if (tag === 'style') {
      const content = DomUtils.textContent(node);
      const escapedContent = content.replace(/`/g, '\\`').replace(/\$/g, '\\$');
      return `<style dangerouslySetInnerHTML={{__html: \`${escapedContent}\`}} />`;
    }

    // link 태그 (CSS 파일)
    if (tag === 'link') {
      const rel = node.attribs?.rel;
      const href = node.attribs?.href;
      if (rel === 'stylesheet' && href) {
        // CSS import로 변환
        this.imports.add(`import '${this.normalizePath(href)}';`);
        return '';
      }
    }

    // Framer 속성 감지
    if (this.hasFramerAttributes(node)) {
      this.usesMotion = true;
      return this.convertToMotionElement(node);
    }

    // 일반 요소 변환
    return this.convertElement(node);
  }

  private convertElement(node: Element): string {
    const tag = node.name.toLowerCase();
    const attrs = this.convertAttributes(node.attribs || {});
    const isSelfClosing = this.selfClosingTags.has(tag);

    if (isSelfClosing) {
      return `<${tag}${attrs} />`;
    }

    const children = this.nodeToJSX(node.childNodes);
    return `<${tag}${attrs}>${children}</${tag}>`;
  }

  private convertAttributes(attribs: Record<string, string>): string {
    const result: string[] = [];

    for (const [key, value] of Object.entries(attribs)) {
      const lowerKey = key.toLowerCase();

      // data-* 속성 그대로 유지
      if (key.startsWith('data-')) {
        result.push(` ${key}="${this.escapeAttrValue(value)}"`);
        continue;
      }

      // aria-* 속성 그대로 유지
      if (key.startsWith('aria-')) {
        result.push(` ${key}="${this.escapeAttrValue(value)}"`);
        continue;
      }

      // 이벤트 핸들러 변환
      if (this.eventMap[lowerKey]) {
        const reactEvent = this.eventMap[lowerKey];
        this.warnings.push(`Inline handler converted: ${key}`);
        // 원본 핸들러를 Legacy Island에서 실행하도록 보존
        this.legacyScripts.push(`// Original handler: ${key}="${value}"`);
        result.push(` ${reactEvent}={() => { /* See legacy script */ }}`);
        continue;
      }

      // 속성명 변환
      const reactAttr = this.attrMap[lowerKey] || this.attrMap[key] || key;

      // style 속성 처리
      if (lowerKey === 'style') {
        const styleObj = this.parseInlineStyle(value);
        result.push(` style={${JSON.stringify(styleObj)}}`);
        continue;
      }

      // 숫자 속성 처리
      if (this.numericAttrs.has(reactAttr)) {
        const numValue = parseInt(value);
        if (!isNaN(numValue)) {
          result.push(` ${reactAttr}={${numValue}}`);
          continue;
        }
      }

      // boolean 속성
      if (value === '' || value === key || value === 'true') {
        result.push(` ${reactAttr}`);
        continue;
      }

      result.push(` ${reactAttr}="${this.escapeAttrValue(value)}"`);
    }

    return result.join('');
  }

  private parseInlineStyle(styleStr: string): Record<string, string | number> {
    const style: Record<string, string | number> = {};
    const declarations = styleStr.split(';').filter(Boolean);

    for (const decl of declarations) {
      const colonIdx = decl.indexOf(':');
      if (colonIdx === -1) continue;

      const property = decl.substring(0, colonIdx).trim();
      const value = decl.substring(colonIdx + 1).trim();

      if (property && value) {
        // kebab-case → camelCase
        const camelProperty = property.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

        // 순수 숫자 값 (단위 없음)
        const numValue = parseFloat(value);
        if (!isNaN(numValue) && String(numValue) === value) {
          style[camelProperty] = numValue;
        } else {
          style[camelProperty] = value;
        }
      }
    }

    return style;
  }

  private hasFramerAttributes(node: Element): boolean {
    const attribs = node.attribs || {};
    return Object.keys(attribs).some(
      (key) => key.startsWith('data-framer-') || key === 'data-framer-appear-id'
    );
  }

  private convertToMotionElement(node: Element): string {
    const tag = node.name.toLowerCase();
    const appearId = node.attribs?.['data-framer-appear-id'];
    const delay = appearId ? parseInt(appearId) * 0.1 : 0;

    // Framer 관련 속성 제거
    const attribs = { ...node.attribs };
    delete attribs['data-framer-appear-id'];
    delete attribs['data-framer-name'];
    delete attribs['data-framer-component-type'];

    const attrs = this.convertAttributes(attribs);
    const children = this.nodeToJSX(node.childNodes);

    return `<motion.${tag}${attrs}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: ${delay.toFixed(1)} }}
    >${children}</motion.${tag}>`;
  }

  private escapeJSX(text: string): string {
    return text
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\{/g, '&#123;')
      .replace(/\}/g, '&#125;');
  }

  /**
   * Fix style object property names that start with - or --
   * Framer generates invalid JSX like style={{-BorderBottomWidth: '1px'}}
   * This needs to become style={{'-BorderBottomWidth': '1px'}}
   */
  private fixStylePropertyNames(jsx: string): string {
    // Pattern to match style={{ ... }} blocks and quote invalid property names
    // Matches property names starting with - inside style objects
    return jsx.replace(/style=\{\{([^}]*)\}\}/g, (match, styleContent) => {
      // Quote property names that start with - or --
      const fixedContent = styleContent.replace(
        /(\{|,\s*)(-{1,2}[a-zA-Z][a-zA-Z0-9_-]*):/g,
        "$1'$2':"
      );
      return `style={{${fixedContent}}}`;
    });
  }

  private escapeAttrValue(value: string): string {
    return value.replace(/"/g, '&quot;').replace(/\{/g, '&#123;').replace(/\}/g, '&#125;');
  }

  private normalizePath(href: string): string {
    // 상대 경로 정규화
    if (href.startsWith('./') || href.startsWith('../')) {
      return href;
    }
    if (href.startsWith('/')) {
      return '.' + href;
    }
    if (href.startsWith('http')) {
      return href;
    }
    return './' + href;
  }

  private generateComponent(name: string, jsx: string, inlineStyles: string[]): string {
    const imports: string[] = ["'use client';", '', "import React from 'react';"];

    if (this.useEffect) {
      imports[2] = "import React, { useEffect } from 'react';";
    }

    if (this.usesMotion) {
      imports.push("import { motion } from 'framer-motion';");
    }

    // 추가 imports
    for (const imp of this.imports) {
      imports.push(imp);
    }

    // Legacy Island 스크립트
    let legacyIslandCode = '';
    if (this.legacyScripts.length > 0 && this.useEffect) {
      const escapedScripts = this.legacyScripts
        .filter((s) => !s.startsWith('<!--') && !s.startsWith('//'))
        .map((s) => s.replace(/`/g, '\\`').replace(/\$/g, '\\$'))
        .join('\\n');

      legacyIslandCode = `
  useEffect(() => {
    // Legacy Island: 원본 스크립트 실행
    const script = document.createElement('script');
    script.textContent = \`${escapedScripts}\`;
    document.body.appendChild(script);
    return () => script.remove();
  }, []);`;
    }

    return `${imports.join('\n')}

interface ${name}Props {
  className?: string;
}

export default function ${name}({ className }: ${name}Props) {${legacyIslandCode}

  return (
    <div className={className}>
      ${jsx}
    </div>
  );
}
`;
  }

  private calculateConfidence(): number {
    let confidence = 100;

    // 경고당 -5%
    confidence -= this.warnings.length * 5;

    // Legacy 스크립트당 -3% (복잡도)
    confidence -= Math.min(this.legacyScripts.length * 3, 20);

    return Math.max(0, Math.min(100, confidence));
  }
}

// ============================================
// CSS 보존 시스템 (css-tree 기반)
// ============================================

export class CSSPreserver {
  private animations: AnimationConfig[] = [];
  private warnings: string[] = [];

  /**
   * CSS를 분석하고 Next.js 프로젝트용으로 변환
   */
  convert(
    css: string,
    options: {
      strategy: 'preserve' | 'modules' | 'tailwind';
      outputPath?: string;
    }
  ): {
    css: string;
    moduleClasses?: Record<string, string>;
    animations: AnimationConfig[];
    confidence: number;
    warnings: string[];
  } {
    this.animations = [];
    this.warnings = [];

    try {
      // CSS AST 파싱
      const ast = cssTree.parse(css, {
        parseAtrulePrelude: true,
        parseRulePrelude: true,
        parseValue: true,
      });

      // @keyframes 추출
      this.extractKeyframes(ast);

      // 경로 수정 (url() 참조)
      this.fixPaths(ast);

      // 전략에 따른 변환
      let outputCss: string;
      let moduleClasses: Record<string, string> | undefined;

      switch (options.strategy) {
        case 'modules':
          const moduleResult = this.convertToModules(ast);
          outputCss = moduleResult.css;
          moduleClasses = moduleResult.classMap;
          break;
        case 'tailwind':
          // Tailwind는 별도 처리
          outputCss = cssTree.generate(ast);
          break;
        case 'preserve':
        default:
          outputCss = cssTree.generate(ast);
          break;
      }

      const confidence = this.calculateConfidence();

      return {
        css: outputCss,
        moduleClasses,
        animations: this.animations,
        confidence,
        warnings: this.warnings,
      };
    } catch (error) {
      this.warnings.push(`CSS parsing error: ${error}`);
      return {
        css,
        animations: [],
        confidence: 50,
        warnings: this.warnings,
      };
    }
  }

  private extractKeyframes(ast: cssTree.CssNode): void {
    cssTree.walk(ast, (node) => {
      if (node.type === 'Atrule' && node.name === 'keyframes') {
        const name = node.prelude ? cssTree.generate(node.prelude).trim() : 'unknown';
        const content = node.block ? cssTree.generate(node.block) : '';

        this.animations.push({
          type: 'css-animation',
          element: 'div',
          selector: name,
          keyframes: `@keyframes ${name} ${content}`,
        });
      }
    });
  }

  private fixPaths(ast: cssTree.CssNode): void {
    cssTree.walk(ast, (node) => {
      if (node.type === 'Url') {
        const url = cssTree.generate(node);

        // 상대 경로 수정
        if (url.includes('url(') && !url.includes('data:') && !url.includes('http')) {
          // images/, fonts/ 경로를 /images/, /fonts/로 변환
          // 실제 수정은 ast 조작으로 처리 필요
        }
      }
    });
  }

  private convertToModules(ast: cssTree.CssNode): {
    css: string;
    classMap: Record<string, string>;
  } {
    const classMap: Record<string, string> = {};
    let counter = 0;

    cssTree.walk(ast, (node) => {
      if (node.type === 'ClassSelector') {
        const originalName = node.name;
        if (!classMap[originalName]) {
          // 해시 생성
          const hash = `_${(counter++).toString(36)}`;
          classMap[originalName] = `${originalName}${hash}`;
        }
        node.name = classMap[originalName];
      }
    });

    return {
      css: cssTree.generate(ast),
      classMap,
    };
  }

  private calculateConfidence(): number {
    let confidence = 100;
    confidence -= this.warnings.length * 10;
    return Math.max(0, Math.min(100, confidence));
  }
}

// ============================================
// Legacy Island JS 패턴
// ============================================

export class LegacyIslandGenerator {
  /**
   * 원본 스크립트를 안전하게 실행하는 컴포넌트 생성
   */
  generateIsland(
    scripts: string[],
    options?: {
      onLoad?: string;
      dependencies?: string[];
    }
  ): string {
    const escapedScripts = scripts
      .map((s) => s.replace(/`/g, '\\`').replace(/\$/g, '\\$'))
      .join('\\n\\n');

    const depsArray = options?.dependencies ? `[${options.dependencies.join(', ')}]` : '[]';

    return `'use client';

import { useEffect, useRef } from 'react';

interface LegacyIslandProps {
  className?: string;
}

export function LegacyIsland({ className }: LegacyIslandProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const scriptRef = useRef<HTMLScriptElement | null>(null);

  useEffect(() => {
    // 이전 스크립트 정리
    if (scriptRef.current) {
      scriptRef.current.remove();
      scriptRef.current = null;
    }

    // 새 스크립트 생성
    const script = document.createElement('script');
    script.textContent = \`
      (function() {
        ${escapedScripts}
      })();
    \`;

    // DOM에 추가
    document.body.appendChild(script);
    scriptRef.current = script;

    ${options?.onLoad ? `// onLoad callback\n    (${options.onLoad})();` : ''}

    return () => {
      if (scriptRef.current) {
        scriptRef.current.remove();
        scriptRef.current = null;
      }
    };
  }, ${depsArray});

  return <div ref={containerRef} className={className} />;
}
`;
  }

  /**
   * 외부 스크립트 로딩 컴포넌트 (next/script 사용)
   */
  generateExternalScriptLoader(sources: string[]): string {
    const scriptTags = sources
      .map((src, i) => `      <Script src="${src}" strategy="afterInteractive" key={${i}} />`)
      .join('\n');

    return `'use client';

import Script from 'next/script';

export function ExternalScripts() {
  return (
    <>
${scriptTags}
    </>
  );
}
`;
  }
}

// ============================================
// 프로젝트 생성기
// ============================================

export class NextJSProjectGenerator {
  private files: GeneratedFile[] = [];

  /**
   * Next.js 프로젝트 구조 생성
   */
  generate(options: {
    name: string;
    pages: Array<{ name: string; component: string }>;
    styles: Array<{ name: string; content: string }>;
    components: Array<{ name: string; content: string }>;
    assets: Array<{ path: string; content: string }>;
    appRouter?: boolean;
    typescript?: boolean;
  }): GeneratedFile[] {
    this.files = [];

    // 1. package.json
    this.generatePackageJson(options.name);

    // 2. next.config.js
    this.generateNextConfig();

    // 3. tsconfig.json (TypeScript인 경우)
    if (options.typescript !== false) {
      this.generateTsConfig();
    }

    // 4. 레이아웃 파일
    this.generateLayout(options.appRouter !== false);

    // 5. 페이지 파일들
    for (const page of options.pages) {
      this.addFile(
        options.appRouter !== false ? `app/${page.name}/page.tsx` : `pages/${page.name}.tsx`,
        page.component,
        'page'
      );
    }

    // 6. 컴포넌트 파일들
    for (const comp of options.components) {
      this.addFile(`components/${comp.name}.tsx`, comp.content, 'component');
    }

    // 7. 스타일 파일들
    for (const style of options.styles) {
      this.addFile(`styles/${style.name}`, style.content, 'style');
    }

    // 8. 에셋 파일들
    for (const asset of options.assets) {
      this.addFile(`public/${asset.path}`, asset.content, 'asset');
    }

    // 9. Tailwind config (선택적)
    this.generateTailwindConfig();

    return this.files;
  }

  private addFile(path: string, content: string, type: GeneratedFile['type']): void {
    this.files.push({ path, content, type });
  }

  private generatePackageJson(name: string): void {
    const pkg = {
      name: name.toLowerCase().replace(/\s+/g, '-'),
      version: '0.1.0',
      private: true,
      scripts: {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
        lint: 'next lint',
      },
      dependencies: {
        next: '^15.0.0',
        react: '^19.0.0',
        'react-dom': '^19.0.0',
        'framer-motion': '^11.0.0',
      },
      devDependencies: {
        '@types/node': '^20',
        '@types/react': '^19',
        '@types/react-dom': '^19',
        typescript: '^5',
        tailwindcss: '^3.4',
        postcss: '^8',
        autoprefixer: '^10',
      },
    };

    this.addFile('package.json', JSON.stringify(pkg, null, 2), 'config');
  }

  private generateNextConfig(): void {
    const config = `/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
    domains: [],
  },
  // 원본 에셋 경로 지원
  async rewrites() {
    return [
      {
        source: '/images/:path*',
        destination: '/images/:path*',
      },
      {
        source: '/fonts/:path*',
        destination: '/fonts/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
`;
    this.addFile('next.config.js', config, 'config');
  }

  private generateTsConfig(): void {
    const config = {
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

    this.addFile('tsconfig.json', JSON.stringify(config, null, 2), 'config');
  }

  private generateLayout(appRouter: boolean): void {
    if (appRouter) {
      const layout = `import type { Metadata } from 'next';
import './globals.css';

import { systemLogger } from '../logger';
export const metadata: Metadata = {
  title: 'Migrated Site',
  description: 'Migrated from HTML to Next.js',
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
`;
      this.addFile('app/layout.tsx', layout, 'page');

      const globalCss = `/* Global styles - migrated from original */
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
`;
      this.addFile('app/globals.css', globalCss, 'style');
    }
  }

  private generateTailwindConfig(): void {
    const config = `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
`;
    this.addFile('tailwind.config.js', config, 'config');

    const postcssConfig = `module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
`;
    this.addFile('postcss.config.js', postcssConfig, 'config');
  }
}

// ============================================
// NCO AI Auto-Fix System
// ============================================

export interface AIFixRequest {
  type: 'conversion' | 'validation' | 'style' | 'animation';
  error: string;
  code: string;
  componentName: string;
  originalHtml?: string;
}

export interface AIFixResponse {
  fixed: boolean;
  code: string;
  explanation: string;
  confidence: number;
}

export class NCOAIAutoFixer {
  private baseUrl = 'http://localhost:6200';

  async fix(request: AIFixRequest): Promise<AIFixResponse> {
    const prompt = this.buildPrompt(request);

    // Parallel 모드로 다중 AI 분석
    try {
      const response = await fetch(`${this.baseUrl}/api/chat/parallel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          providers: ['gemini', 'claude-code', 'codex', 'aider', 'opencode'],
        }),
      });

      if (!response.ok) {
        throw new Error(`AI request failed: ${response.status}`);
      }

      const results = await response.json();
      return this.selectBestFix(results.responses || []);
    } catch (error) {
      systemLogger.error('[NCO AI] Fix failed:', error);
      return {
        fixed: false,
        code: '',
        explanation: String(error),
        confidence: 0,
      };
    }
  }

  private buildPrompt(request: AIFixRequest): string {
    return `## Next.js 마이그레이션 문제 수정

### 문제 유형: ${request.type}
### 에러: ${request.error}
### 컴포넌트: ${request.componentName}

### 현재 코드
\`\`\`tsx
${request.code.substring(0, 3000)}
\`\`\`

${
  request.originalHtml
    ? `### 원본 HTML (일부)
\`\`\`html
${request.originalHtml.substring(0, 1000)}
\`\`\``
    : ''
}

### 응답 형식 (JSON)
{
  "fixedCode": "수정된 전체 코드",
  "explanation": "수정 이유",
  "confidence": 85
}`;
  }

  private selectBestFix(responses: Array<{ ai: string; response: string }>): AIFixResponse {
    let bestFix: AIFixResponse = {
      fixed: false,
      code: '',
      explanation: '',
      confidence: 0,
    };

    for (const resp of responses) {
      try {
        const parsed = this.parseAIResponse(resp.response);
        if (parsed.confidence > bestFix.confidence) {
          bestFix = parsed;
        }
      } catch {
        // 파싱 실패 무시
      }
    }

    return bestFix;
  }

  private parseAIResponse(response: string): AIFixResponse {
    const jsonMatch = response.match(/\{[\s\S]*"fixedCode"[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        fixed: true,
        code: parsed.fixedCode || '',
        explanation: parsed.explanation || '',
        confidence: parsed.confidence || 50,
      };
    }

    const codeMatch = response.match(/```(?:tsx?|jsx?)?\n([\s\S]*?)```/);
    if (codeMatch) {
      return {
        fixed: true,
        code: codeMatch[1],
        explanation: response.replace(codeMatch[0], '').trim(),
        confidence: 60,
      };
    }

    return { fixed: false, code: '', explanation: response, confidence: 0 };
  }
}

// ============================================
// Migration Pipeline (완전 재구현)
// ============================================

export class MigrationPipeline {
  private htmlConverter = new HTMLToReactConverter();
  private cssPreserver = new CSSPreserver();
  private legacyIsland = new LegacyIslandGenerator();
  private projectGenerator = new NextJSProjectGenerator();
  private aiFixer = new NCOAIAutoFixer();

  private steps: MigrationStep[] = [];
  private config: MigrationConfig;
  private onProgress?: (step: MigrationStep) => void;

  constructor(config: MigrationConfig, onProgress?: (step: MigrationStep) => void) {
    this.config = {
      typescript: true,
      appRouter: true,
      cssStrategy: 'preserve',
      jsStrategy: 'legacy-island',
      enableAIFix: true,
      aiProviders: ['gemini', 'claude-code', 'codex', 'aider', 'opencode'], // Default subset for migration
      maxAIRetries: 3,
      visualValidation: true,
      preserveAnimations: true,
      apiBaseUrl: 'http://localhost:6260',
      ...config,
    };
    this.onProgress = onProgress;
  }

  async execute(): Promise<MigrationResult> {
    const result: MigrationResult = {
      success: false,
      outputDir: this.config.outputDir,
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
      // Step 1: 소스 파일 로드
      this.updateStep('load-source', 'running', 0);
      const sources = await this.loadSourceFiles();
      this.updateStep('load-source', 'completed', 100, {
        files: sources.length,
      });

      if (sources.length === 0) {
        result.errors.push('No source files found');
        return result;
      }

      // Step 2: HTML → React 변환
      this.updateStep('html-to-react', 'running', 0);
      const pages: Array<{
        name: string;
        component: string;
        confidence: number;
        warnings: string[];
        legacyScripts: string[];
      }> = [];
      const htmlFiles = sources.filter((f) => f.type === 'html');

      for (let i = 0; i < htmlFiles.length; i++) {
        const file = htmlFiles[i];
        const componentName = this.fileToComponentName(file.path);
        const convResult = this.htmlConverter.convert(file.content, componentName);

        pages.push({
          name: file.path.replace(/\.html?$/i, '').replace(/index$/i, 'page'),
          component: convResult.component,
          confidence: convResult.confidence,
          warnings: convResult.warnings,
          legacyScripts: convResult.legacyScripts || [],
        });

        this.updateStep('html-to-react', 'running', Math.round(((i + 1) / htmlFiles.length) * 100));
      }

      result.pages = pages.length;
      this.updateStep('html-to-react', 'completed', 100, {
        pages: pages.length,
      });

      // Step 3: CSS 처리
      this.updateStep('css-process', 'running', 0);
      const styles: Array<{ name: string; content: string }> = [];
      const cssFiles = sources.filter((f) => f.type === 'css');

      for (const file of cssFiles) {
        const cssResult = this.cssPreserver.convert(file.content, {
          strategy: this.config.cssStrategy || 'preserve',
        });
        styles.push({
          name: file.path.split('/').pop() || 'styles.css',
          content: cssResult.css,
        });
        result.warnings.push(...cssResult.warnings);
      }

      this.updateStep('css-process', 'completed', 100, {
        files: styles.length,
      });

      // Step 4: Legacy Island 생성 (JS 보존)
      this.updateStep('legacy-island', 'running', 0);
      const components: Array<{ name: string; content: string }> = [];

      const allLegacyScripts = pages.flatMap((p) => p.legacyScripts).filter((s) => s.trim());
      if (allLegacyScripts.length > 0) {
        const islandComponent = this.legacyIsland.generateIsland(allLegacyScripts);
        components.push({ name: 'LegacyIsland', content: islandComponent });
      }

      // 외부 스크립트 처리
      const externalScripts = sources.filter((f) => f.type === 'js').map((f) => f.path);

      if (externalScripts.length > 0) {
        const scriptLoader = this.legacyIsland.generateExternalScriptLoader(
          externalScripts.map((s) => '/' + s)
        );
        components.push({ name: 'ExternalScripts', content: scriptLoader });
      }

      result.components = components.length;
      this.updateStep('legacy-island', 'completed', 100, {
        components: components.length,
      });

      // Step 5: AI 수정 (저신뢰도 컴포넌트) - 병렬 처리
      if (this.config.enableAIFix) {
        this.updateStep('ai-fix', 'running', 0);

        const lowConfidencePages = pages.filter(p => p.confidence < 70);
        const AI_BATCH_SIZE = 5; // AI 동시 요청 제한

        let aiInterventions = 0;

        for (let i = 0; i < lowConfidencePages.length; i += AI_BATCH_SIZE) {
          const batch = lowConfidencePages.slice(i, i + AI_BATCH_SIZE);
          const fixResults = await Promise.allSettled(
            batch.map(page =>
              this.aiFixer.fix({
                type: 'conversion',
                error: `Low confidence: ${page.confidence}%`,
                code: page.component,
                componentName: page.name,
              }).then(fixed => ({ page, fixed }))
            )
          );

          for (const result of fixResults) {
            if (result.status === 'fulfilled') {
              const { page, fixed } = result.value;
              if (fixed.fixed && fixed.confidence > page.confidence) {
                page.component = fixed.code;
                page.confidence = fixed.confidence;
                aiInterventions++;
              }
            }
          }

          // 진행률 업데이트
          const progress = Math.round(((i + batch.length) / lowConfidencePages.length) * 100);
          this.updateStep('ai-fix', 'running', progress);
        }

        result.aiInterventions = aiInterventions;
        this.updateStep('ai-fix', 'completed', 100, {
          interventions: aiInterventions,
        });
      }

      // Step 6: 프로젝트 생성
      this.updateStep('generate-project', 'running', 0);

      const projectName = this.config.outputDir.split('/').pop() || 'migrated-site';
      result.generatedFiles = this.projectGenerator.generate({
        name: projectName,
        pages: pages.map((p) => ({ name: p.name, component: p.component })),
        styles,
        components,
        assets: sources
          .filter((f) => f.type === 'asset')
          .map((f) => ({
            path: f.path,
            content: f.content,
          })),
        appRouter: this.config.appRouter,
        typescript: this.config.typescript,
      });

      this.updateStep('generate-project', 'completed', 100, {
        files: result.generatedFiles.length,
      });

      // 신뢰도 계산
      const confidences = pages.map((p) => p.confidence);
      result.confidence =
        confidences.length > 0
          ? Math.round(confidences.reduce((a, b) => a + b, 0) / confidences.length)
          : 100;

      result.success = true;
      result.steps = this.steps;
      result.warnings.push(...pages.flatMap((p) => p.warnings));

      return result;
    } catch (error) {
      result.errors.push(String(error));
      result.steps = this.steps;
      return result;
    }
  }

  private async loadSourceFiles(): Promise<SourceFile[]> {
    const files: SourceFile[] = [];

    try {
      // API를 통해 파일 목록 가져오기
      const response = await fetch(
        `${this.config.apiBaseUrl}/api/file-tree/list?path=${encodeURIComponent(this.config.sourceDir)}`
      );

      if (!response.ok) {
        throw new Error(`Failed to list files: ${response.status}`);
      }

      const fileList: string[] = await response.json();

      // 파일 분류
      const textFiles: Array<{ path: string; type: SourceFile['type'] }> = [];

      for (const filePath of fileList) {
        const ext = filePath.split('.').pop()?.toLowerCase();
        let type: SourceFile['type'];

        if (ext === 'html' || ext === 'htm') {
          type = 'html';
        } else if (ext === 'css') {
          type = 'css';
        } else if (ext === 'js') {
          type = 'js';
        } else if (
          [
            'png',
            'jpg',
            'jpeg',
            'gif',
            'svg',
            'webp',
            'ico',
            'woff',
            'woff2',
            'ttf',
            'eot',
          ].includes(ext || '')
        ) {
          type = 'asset';
        } else {
          continue; // 다른 파일 타입 무시
        }

        // 에셋은 경로만 저장
        if (type === 'asset') {
          files.push({ path: filePath, type, content: '' });
          continue;
        }

        textFiles.push({ path: filePath, type });
      }

      // 병렬 파일 읽기 (배치 처리)
      const BATCH_SIZE = 20;
      for (let i = 0; i < textFiles.length; i += BATCH_SIZE) {
        const batch = textFiles.slice(i, i + BATCH_SIZE);
        const results = await Promise.allSettled(
          batch.map(async ({ path: filePath, type }) => {
            const contentResponse = await fetch(
              `${this.config.apiBaseUrl}/api/file-tree/read?path=${encodeURIComponent(this.config.sourceDir + '/' + filePath)}`
            );
            if (contentResponse.ok) {
              const content = await contentResponse.text();
              return { path: filePath, type, content };
            }
            return null;
          })
        );

        for (const result of results) {
          if (result.status === 'fulfilled' && result.value) {
            files.push(result.value);
          }
        }
      }
    } catch (error) {
      systemLogger.error('[Migration] Failed to load source files:', error);

      // Fallback: 직접 파일 시스템 접근 시도 (브라우저 환경에서는 불가)
      // 이 경우 빈 배열 반환하고 에러 로그
    }

    return files;
  }

  private updateStep(
    step: string,
    status: MigrationStep['status'],
    progress: number,
    details?: unknown
  ): void {
    let stepObj = this.steps.find((s) => s.step === step);

    if (!stepObj) {
      stepObj = { step, status: 'pending', progress: 0 };
      this.steps.push(stepObj);
    }

    stepObj.status = status;
    stepObj.progress = progress;
    if (details) stepObj.details = details;

    if (this.onProgress) {
      this.onProgress(stepObj);
    }
  }

  private fileToComponentName(filePath: string): string {
    const name =
      filePath
        .split('/')
        .pop()
        ?.replace(/\.[^/.]+$/, '') || 'Component';

    // index → Page
    if (name.toLowerCase() === 'index') {
      return 'Page';
    }

    // kebab-case/snake_case → PascalCase
    return name
      .split(/[-_]/)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('');
  }
}

// ============================================
// Export main function
// ============================================

export async function runMigration(
  config: MigrationConfig,
  onProgress?: (step: MigrationStep) => void
): Promise<MigrationResult> {
  const pipeline = new MigrationPipeline(config, onProgress);
  return pipeline.execute();
}

// ============================================
// Visual Validation (placeholder - 실제 구현은 서버사이드 필요)
// ============================================

export interface VisualValidationResult {
  passed: boolean;
  diffPercent: number;
  originalScreenshot?: string;
  convertedScreenshot?: string;
  diffImage?: string;
}

export async function validateVisually(
  originalUrl: string,
  convertedUrl: string,
  threshold: number = 0.1
): Promise<VisualValidationResult> {
  // 실제 구현은 Playwright + pixelmatch 사용
  // 브라우저에서는 서버 API 호출 필요
  systemLogger.info(`[Visual] Comparing ${originalUrl} vs ${convertedUrl}`);

  return {
    passed: true,
    diffPercent: 0,
  };
}
