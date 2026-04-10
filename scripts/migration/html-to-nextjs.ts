#!/usr/bin/env tsx
/**
 * HTML/CSS/JS → Next.js 마이그레이션 도구
 * 
 * 사용법:
 *   tsx scripts/migration/html-to-nextjs.ts <input-dir> <output-dir>
 * 
 * 기능:
 *   1. HTML 파일을 React 컴포넌트로 변환
 *   2. CSS를 Tailwind 클래스로 변환 (기본 매핑)
 *   3. 인라인 스타일을 JSX props로 변환
 *   4. 이미지 경로를 Next.js Image 컴포넌트로 변환
 *   5. 컴포넌트 구조 자동 생성
 */

import fs from 'fs';
import path from 'path';
import { parse } from 'node-html-parser';
import { glob } from 'glob';

interface MigrationConfig {
  inputDir: string;
  outputDir: string;
  componentStyle: 'functional' | 'arrow';
  useTypeScript: boolean;
  useTailwind: boolean;
  useFramerMotion: boolean;
}

interface ComponentInfo {
  name: string;
  html: string;
  css?: string;
  js?: string;
  dependencies: string[];
  isClientComponent: boolean;
}

class HTMLToNextJSConverter {
  private config: MigrationConfig;
  private componentCounter = 0;
  private cssMapping: Map<string, string> = new Map();

  constructor(config: MigrationConfig) {
    this.config = config;
  }

  /**
   * HTML 파일을 React 컴포넌트로 변환
   */
  convertHTMLToComponent(htmlContent: string, fileName: string): ComponentInfo {
    const root = parse(htmlContent);
    const componentName = this.generateComponentName(fileName);
    
    // 클라이언트 컴포넌트 여부 확인 (인터랙션 요소 검사)
    const hasInteractivity = this.hasInteractivity(root);
    
    // CSS 클래스 추출 및 Tailwind 변환
    const tailwindClasses = this.convertCSSToTailwind(root);
    
    // JSX 변환
    const jsx = this.convertToJSX(root, tailwindClasses);
    
    // 의존성 추출
    const dependencies = this.extractDependencies(root);
    
    return {
      name: componentName,
      html: jsx,
      dependencies,
      isClientComponent: hasInteractivity,
    };
  }

  /**
   * 컴포넌트 이름 생성
   */
  private generateComponentName(fileName: string): string {
    const baseName = path.basename(fileName, path.extname(fileName));
    const pascalCase = baseName
      .split(/[-_]/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join('');
    
    return pascalCase || `Component${++this.componentCounter}`;
  }

  /**
   * 인터랙티브 요소 확인
   */
  private hasInteractivity(root: any): boolean {
    const interactiveSelectors = [
      'button',
      'input',
      'select',
      'textarea',
      '[onclick]',
      '[onchange]',
      '[onsubmit]',
    ];
    
    return interactiveSelectors.some(selector => 
      root.querySelector(selector) !== null
    );
  }

  /**
   * CSS를 Tailwind 클래스로 변환 (기본 매핑)
   */
  private convertCSSToTailwind(root: any): Map<string, string> {
    const mapping = new Map<string, string>();
    
    // 기본 CSS → Tailwind 매핑
    const cssToTailwind: Record<string, string> = {
      'display: flex': 'flex',
      'display: grid': 'grid',
      'flex-direction: column': 'flex-col',
      'justify-content: center': 'justify-center',
      'align-items: center': 'items-center',
      'padding: 1rem': 'p-4',
      'margin: 1rem': 'm-4',
      'width: 100%': 'w-full',
      'height: 100%': 'h-full',
      'background-color: white': 'bg-white',
      'color: black': 'text-black',
      'font-size: 1rem': 'text-base',
      'font-weight: bold': 'font-bold',
      'border-radius: 0.5rem': 'rounded-lg',
      'box-shadow: 0 1px 3px rgba(0,0,0,0.1)': 'shadow-md',
    };
    
    // 인라인 스타일 변환
    root.querySelectorAll('[style]').forEach((el: any) => {
      const style = el.getAttribute('style');
      if (style) {
        const tailwindClass = this.parseInlineStyle(style);
        if (tailwindClass) {
          mapping.set(el.toString(), tailwindClass);
        }
      }
    });
    
    return mapping;
  }

  /**
   * 인라인 스타일 파싱
   */
  private parseInlineStyle(style: string): string | null {
    const styles = style.split(';').map(s => s.trim()).filter(Boolean);
    const tailwindClasses: string[] = [];
    
    styles.forEach(styleRule => {
      const [property, value] = styleRule.split(':').map(s => s.trim());
      
      // 기본 변환 규칙
      if (property === 'display' && value === 'flex') {
        tailwindClasses.push('flex');
      } else if (property === 'padding') {
        const padding = this.parseSpacing(value);
        if (padding) tailwindClasses.push(`p-${padding}`);
      } else if (property === 'margin') {
        const margin = this.parseSpacing(value);
        if (margin) tailwindClasses.push(`m-${margin}`);
      }
      // 추가 변환 규칙...
    });
    
    return tailwindClasses.length > 0 ? tailwindClasses.join(' ') : null;
  }

  /**
   * spacing 값 파싱 (px, rem → Tailwind 숫자)
   */
  private parseSpacing(value: string): string | null {
    const match = value.match(/(\d+(?:\.\d+)?)(px|rem)/);
    if (!match) return null;
    
    const num = parseFloat(match[1]);
    const unit = match[2];
    
    // rem → Tailwind (1rem = 4px = 1 unit)
    if (unit === 'rem') {
      return Math.round(num).toString();
    }
    
    // px → Tailwind (4px = 1 unit)
    if (unit === 'px') {
      return Math.round(num / 4).toString();
    }
    
    return null;
  }

  /**
   * HTML을 JSX로 변환
   */
  private convertToJSX(root: any, tailwindMapping: Map<string, string>): string {
    const convertElement = (element: any): string => {
      const tagName = element.tagName?.toLowerCase();
      if (!tagName) return element.text || '';
      
      // 특수 태그 처리
      if (tagName === 'img') {
        return this.convertImageTag(element);
      }
      
      if (tagName === 'script') {
        return ''; // 스크립트는 별도 처리
      }
      
      if (tagName === 'style') {
        return ''; // 스타일은 별도 처리
      }
      
      // 속성 변환
      const props: string[] = [];
      const attributes = element.attributes || {};
      
      Object.entries(attributes).forEach(([key, value]) => {
        if (key === 'class') {
          props.push(`className="${value}"`);
        } else if (key === 'for') {
          props.push(`htmlFor="${value}"`);
        } else if (key.startsWith('on')) {
          // 이벤트 핸들러는 클라이언트 컴포넌트로 처리
          props.push(`${key}={() => { /* TODO: 구현 필요 */ }}`);
        } else if (key === 'style') {
          // 인라인 스타일은 Tailwind로 변환 시도
          const tailwind = tailwindMapping.get(element.toString());
          if (tailwind) {
            props.push(`className="${tailwind}"`);
          } else {
            props.push(`style={{ ${value} }}`);
          }
        } else {
          props.push(`${key}="${value}"`);
        }
      });
      
      // 클래스명 추가
      const className = element.getAttribute('class');
      if (className && !props.some(p => p.startsWith('className'))) {
        props.push(`className="${className}"`);
      }
      
      // 자식 요소 변환
      const children = element.childNodes
        .map((child: any) => {
          if (child.nodeType === 3) { // 텍스트 노드
            return child.text?.trim() || '';
          }
          return convertElement(child);
        })
        .filter(Boolean)
        .join('\n');
      
      const propsStr = props.length > 0 ? ` ${props.join(' ')}` : '';
      
      if (children) {
        return `<${tagName}${propsStr}>\n${this.indent(children)}\n</${tagName}>`;
      } else {
        return `<${tagName}${propsStr} />`;
      }
    };
    
    return convertElement(root);
  }

  /**
   * 이미지 태그를 Next.js Image 컴포넌트로 변환
   */
  private convertImageTag(element: any): string {
    const src = element.getAttribute('src') || '';
    const alt = element.getAttribute('alt') || '';
    const width = element.getAttribute('width') || '800';
    const height = element.getAttribute('height') || '600';
    
    return `<Image\n  src="${src}"\n  alt="${alt}"\n  width={${width}}\n  height={${height}}\n/>`;
  }

  /**
   * 의존성 추출
   */
  private extractDependencies(root: any): string[] {
    const dependencies: string[] = [];
    
    // 이미지 사용 확인
    if (root.querySelector('img')) {
      dependencies.push('next/image');
    }
    
    // 링크 확인
    if (root.querySelector('a')) {
      dependencies.push('next/link');
    }
    
    // 인터랙티브 요소 확인
    if (this.hasInteractivity(root)) {
      dependencies.push('react');
    }
    
    return [...new Set(dependencies)];
  }

  /**
   * 컴포넌트 코드 생성
   */
  generateComponentCode(info: ComponentInfo): string {
    const { name, html, dependencies, isClientComponent } = info;
    const ext = this.config.useTypeScript ? 'tsx' : 'jsx';
    
    const imports: string[] = [];
    
    if (isClientComponent) {
      imports.push("'use client';");
    }
    
    dependencies.forEach(dep => {
      if (dep === 'next/image') {
        imports.push("import Image from 'next/image';");
      } else if (dep === 'next/link') {
        imports.push("import Link from 'next/link';");
      } else if (dep === 'react') {
        imports.push("import React from 'react';");
      }
    });
    
    if (this.config.useFramerMotion && isClientComponent) {
      imports.push("import { motion } from 'framer-motion';");
    }
    
    const componentType = this.config.componentStyle === 'arrow' 
      ? `const ${name} = () => {`
      : `export default function ${name}() {`;
    
    const returnStatement = `
  return (
${this.indent(html, 2)}
  );
`;
    
    const closing = this.config.componentStyle === 'arrow'
      ? `};\n\nexport default ${name};`
      : `}`;
    
    return [
      ...imports,
      '',
      componentType,
      returnStatement,
      closing,
    ].join('\n');
  }

  /**
   * 들여쓰기 추가
   */
  private indent(text: string, level = 1): string {
    const spaces = '  '.repeat(level);
    return text.split('\n').map(line => `${spaces}${line}`).join('\n');
  }

  /**
   * 마이그레이션 실행
   */
  async migrate(): Promise<void> {
    const { inputDir, outputDir } = this.config;
    
    // 출력 디렉토리 생성
    const componentsDir = path.join(outputDir, 'components');
    const appDir = path.join(outputDir, 'app');
    
    fs.mkdirSync(componentsDir, { recursive: true });
    fs.mkdirSync(appDir, { recursive: true });
    
    // HTML 파일 찾기
    const htmlFiles = await glob('**/*.html', { cwd: inputDir });
    
    console.log(`Found ${htmlFiles.length} HTML files`);
    
    for (const htmlFile of htmlFiles) {
      const inputPath = path.join(inputDir, htmlFile);
      const htmlContent = fs.readFileSync(inputPath, 'utf-8');
      
      const componentInfo = this.convertHTMLToComponent(htmlContent, htmlFile);
      const componentCode = this.generateComponentCode(componentInfo);
      
      // 컴포넌트 파일 저장
      const outputPath = path.join(
        componentsDir,
        `${componentInfo.name}.${this.config.useTypeScript ? 'tsx' : 'jsx'}`
      );
      
      fs.writeFileSync(outputPath, componentCode, 'utf-8');
      console.log(`✓ Converted: ${htmlFile} → ${componentInfo.name}.tsx`);
    }
    
    // package.json 생성
    this.generatePackageJson(outputDir);
    
    // tsconfig.json 생성 (TypeScript 사용 시)
    if (this.config.useTypeScript) {
      this.generateTsConfig(outputDir);
    }
    
    // tailwind.config.js 생성
    if (this.config.useTailwind) {
      this.generateTailwindConfig(outputDir);
    }
    
    console.log('\n✅ Migration completed!');
    console.log(`\nNext steps:`);
    console.log(`1. cd ${outputDir}`);
    console.log(`2. npm install`);
    console.log(`3. npm run dev`);
  }

  /**
   * package.json 생성
   */
  private generatePackageJson(outputDir: string): void {
    const dependencies: Record<string, string> = {
      'next': '^14.0.0',
      'react': '^19.0.0',
      'react-dom': '^19.0.0',
    };
    
    if (this.config.useTailwind) {
      dependencies['tailwindcss'] = '^3.4.0';
      dependencies['autoprefixer'] = '^10.4.0';
      dependencies['postcss'] = '^8.4.0';
    }
    
    if (this.config.useFramerMotion) {
      dependencies['framer-motion'] = '^12.0.0';
    }
    
    if (this.config.useTypeScript) {
      dependencies['typescript'] = '^5.9.0';
      dependencies['@types/react'] = '^19.0.0';
      dependencies['@types/node'] = '^20.0.0';
    }
    
    const packageJson = {
      name: 'migrated-nextjs-app',
      version: '1.0.0',
      private: true,
      scripts: {
        dev: 'next dev',
        build: 'next build',
        start: 'next start',
        lint: 'next lint',
      },
      dependencies,
    };
    
    fs.writeFileSync(
      path.join(outputDir, 'package.json'),
      JSON.stringify(packageJson, null, 2),
      'utf-8'
    );
  }

  /**
   * tsconfig.json 생성
   */
  private generateTsConfig(outputDir: string): void {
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
        plugins: [
          {
            name: 'next',
          },
        ],
        paths: {
          '@/*': ['./src/*'],
        },
      },
      include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'],
      exclude: ['node_modules'],
    };
    
    fs.writeFileSync(
      path.join(outputDir, 'tsconfig.json'),
      JSON.stringify(tsconfig, null, 2),
      'utf-8'
    );
  }

  /**
   * tailwind.config.js 생성
   */
  private generateTailwindConfig(outputDir: string): void {
    const config = `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
`;
    
    fs.writeFileSync(
      path.join(outputDir, 'tailwind.config.js'),
      config,
      'utf-8'
    );
  }
}

// CLI 실행
if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  
  if (args.length < 2) {
    console.error('Usage: tsx html-to-nextjs.ts <input-dir> <output-dir>');
    process.exit(1);
  }
  
  const [inputDir, outputDir] = args;
  
  const config: MigrationConfig = {
    inputDir,
    outputDir,
    componentStyle: 'functional',
    useTypeScript: true,
    useTailwind: true,
    useFramerMotion: true,
  };
  
  const converter = new HTMLToNextJSConverter(config);
  converter.migrate().catch(console.error);
}

export { HTMLToNextJSConverter };
