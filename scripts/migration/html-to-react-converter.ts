#!/usr/bin/env ts-node
/**
 * HTML → React 컴포넌트 변환기
 * 
 * Framer/Webflow HTML을 React/Next.js 컴포넌트로 자동 변환
 * 복잡한 경우 NCO AI에 위임하여 처리
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import * as cheerio from 'cheerio';
import { ncoClient } from '../../src/lib/nco-client';

interface ConversionContext {
  taskId: string;
  sourceDir: string;
  outputDir: string;
  componentMap: Map<string, string>; // className → ComponentName
  styleMap: Map<string, string>; // className → Tailwind classes
}

interface ComponentBoundary {
  name: string;
  selector: string;
  html: string;
  className: string;
  attributes: Record<string, string>;
}

interface ReactComponent {
  name: string;
  code: string;
  imports: string[];
  dependencies: string[];
}

export class HTMLToReactConverter {
  private context: ConversionContext;
  private componentCounter = 0;

  constructor(context: ConversionContext) {
    this.context = context;
  }

  /**
   * HTML 파일을 React 컴포넌트로 변환
   */
  async convertFile(htmlPath: string): Promise<ReactComponent[]> {
    const htmlContent = await fs.readFile(htmlPath, 'utf-8');
    const $ = cheerio.load(htmlContent);

    // 1. 컴포넌트 경계 감지
    const components = this.detectComponents($);

    // 2. 각 컴포넌트를 React로 변환
    const reactComponents = await Promise.all(
      components.map(comp => this.convertComponent(comp, $))
    );

    return reactComponents;
  }

  /**
   * 컴포넌트 경계 감지
   */
  private detectComponents($: cheerio.CheerioAPI): ComponentBoundary[] {
    const components: ComponentBoundary[] = [];

    // Framer 패턴: data-component 속성
    $('[data-component]').each((i, elem) => {
      const $elem = $(elem);
      const componentName = $elem.attr('data-component') || `Component${i}`;
      
      components.push({
        name: this.sanitizeComponentName(componentName),
        selector: `[data-component="${componentName}"]`,
        html: $elem.html() || '',
        className: $elem.attr('class') || '',
        attributes: this.extractAttributes($elem),
      });
    });

    // Webflow 패턴: w-* 클래스 기반 섹션
    $('[class*="w-"]').each((i, elem) => {
      const $elem = $(elem);
      const classes = $elem.attr('class') || '';
      
      // 주요 섹션 감지
      if (this.isMajorSection($elem, classes)) {
        components.push({
          name: this.generateComponentName($elem, i),
          selector: this.generateSelector($elem),
          html: $elem.html() || '',
          className: classes,
          attributes: this.extractAttributes($elem),
        });
      }
    });

    // 시맨틱 HTML 섹션
    const semanticSections = ['header', 'footer', 'nav', 'main', 'section'];
    semanticSections.forEach((section, i) => {
      const $section = $(section).first();
      if ($section.length > 0) {
        components.push({
          name: this.capitalize(section),
          selector: section,
          html: $section.html() || '',
          className: $section.attr('class') || '',
          attributes: this.extractAttributes($section),
        });
      }
    });

    return components;
  }

  /**
   * 단일 컴포넌트를 React로 변환
   */
  private async convertComponent(
    component: ComponentBoundary,
    $: cheerio.CheerioAPI
  ): Promise<ReactComponent> {
    // 간단한 컴포넌트는 자동 변환
    if (this.isSimpleComponent(component)) {
      return this.autoConvertComponent(component, $);
    }

    // 복잡한 컴포넌트는 NCO AI에 위임
    return this.aiConvertComponent(component);
  }

  /**
   * NCO AI를 사용한 컴포넌트 변환
   */
  private async aiConvertComponent(
    component: ComponentBoundary
  ): Promise<ReactComponent> {
    const prompt = `다음 HTML을 React/Next.js 컴포넌트로 변환해주세요.

요구사항:
1. TypeScript 사용
2. Tailwind CSS 클래스 유지
3. Framer Motion 애니메이션 보존 (있는 경우)
4. 접근성 속성 유지 (aria-*, role 등)
5. 반응형 디자인 보존
6. Next.js App Router 사용 (서버 컴포넌트 우선)

HTML:
\`\`\`html
${component.html}
\`\`\`

컴포넌트명: ${component.name}
클래스명: ${component.className}
속성: ${JSON.stringify(component.attributes, null, 2)}

변환된 코드만 반환해주세요. 코드 블록으로 감싸주세요.`;

    try {
      // NCO AI에 병렬 요청
      const [geminiTask, claudeTask] = await Promise.allSettled([
        ncoClient.submitTask({
          ai: 'gemini',
          prompt,
          task_name: `Convert ${component.name} to React (Gemini)`,
          metadata: {
            source: 'Migration Pipeline',
            mode: 'parallel',
          },
        }),
        ncoClient.submitTask({
          ai: 'claude-code',
          prompt,
          task_name: `Convert ${component.name} to React (Claude)`,
          metadata: {
            source: 'Migration Pipeline',
            mode: 'parallel',
          },
        }),
      ]);

      // 결과 선택 (성공한 것 중 하나 선택)
      let bestResult: any = null;
      
      if (geminiTask.status === 'fulfilled') {
        const geminiResult = await ncoClient.waitForTask(
          geminiTask.value.taskId,
          'gemini'
        );
        if (geminiResult.status === 'completed' && geminiResult.result?.response) {
          bestResult = geminiResult.result.response;
        }
      }
      
      if (!bestResult && claudeTask.status === 'fulfilled') {
        const claudeResult = await ncoClient.waitForTask(
          claudeTask.value.taskId,
          'claude-code'
        );
        if (claudeResult.status === 'completed' && claudeResult.result?.response) {
          bestResult = claudeResult.result.response;
        }
      }

      if (!bestResult) {
        throw new Error('AI conversion failed');
      }

      return this.parseAIResponse(bestResult, component.name);
      
    } catch (error) {
      console.error(`AI conversion failed for ${component.name}:`, error);
      // 폴백: 기본 변환
      return this.autoConvertComponent(component, cheerio.load(''));
    }
  }

  /**
   * 간단한 컴포넌트 자동 변환
   */
  private autoConvertComponent(
    component: ComponentBoundary,
    $: cheerio.CheerioAPI
  ): ReactComponent {
    const props = this.extractProps(component);
    const children = this.convertChildren(component.html);
    const className = component.className;

    const code = `import React from 'react';

interface ${component.name}Props {
  className?: string;
  children?: React.ReactNode;
}

export function ${component.name}({ className = '', children }: ${component.name}Props) {
  return (
    <div className={\`${className} \${className}\`}>
      ${children}
    </div>
  );
}
`;

    return {
      name: component.name,
      code,
      imports: ['react'],
      dependencies: [],
    };
  }

  /**
   * AI 응답 파싱
   */
  private parseAIResponse(
    aiResponse: string,
    componentName: string
  ): ReactComponent {
    // 코드 블록 추출
    const codeMatch = aiResponse.match(/```(?:tsx?|jsx?|typescript|javascript)?\n([\s\S]*?)```/);
    
    if (!codeMatch) {
      throw new Error('No code block found in AI response');
    }

    const code = codeMatch[1].trim();
    
    // imports 추출
    const imports: string[] = [];
    const importRegex = /import\s+.*?\s+from\s+['"](.*?)['"]/g;
    let match;
    while ((match = importRegex.exec(code)) !== null) {
      imports.push(match[1]);
    }

    // dependencies 추출 (일반적인 라이브러리)
    const dependencies: string[] = [];
    if (code.includes('framer-motion')) dependencies.push('framer-motion');
    if (code.includes('next/image')) dependencies.push('next');
    if (code.includes('next/link')) dependencies.push('next');

    return {
      name: componentName,
      code,
      imports,
      dependencies,
    };
  }

  // 헬퍼 메서드들
  private sanitizeComponentName(name: string): string {
    return name
      .replace(/[^a-zA-Z0-9]/g, '')
      .replace(/^[0-9]/, 'C$&')
      .replace(/^[a-z]/, (char) => char.toUpperCase());
  }

  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  private extractAttributes($elem: cheerio.Cheerio<cheerio.Element>): Record<string, string> {
    const attrs: Record<string, string> = {};
    const elem = $elem[0];
    
    if (elem && elem.type === 'tag') {
      Object.keys(elem.attribs || {}).forEach(key => {
        attrs[key] = elem.attribs[key];
      });
    }
    
    return attrs;
  }

  private isMajorSection($elem: cheerio.Cheerio<cheerio.Element>, classes: string): boolean {
    // 주요 섹션 패턴 감지
    const majorPatterns = [
      /hero/i,
      /header/i,
      /footer/i,
      /nav/i,
      /section/i,
      /container/i,
    ];
    
    return majorPatterns.some(pattern => 
      pattern.test(classes) || pattern.test($elem.prop('tagName') || '')
    );
  }

  private generateComponentName($elem: cheerio.Cheerio<cheerio.Element>, index: number): string {
    const tagName = $elem.prop('tagName') || 'div';
    const classes = $elem.attr('class') || '';
    
    // 클래스명에서 컴포넌트 이름 추출 시도
    const classMatch = classes.match(/(?:^|\s)([A-Z][a-z]+)(?:-|$)/);
    if (classMatch) {
      return this.sanitizeComponentName(classMatch[1]);
    }
    
    return `${this.capitalize(tagName)}${index}`;
  }

  private generateSelector($elem: cheerio.Cheerio<cheerio.Element>): string {
    const tagName = $elem.prop('tagName') || 'div';
    const id = $elem.attr('id');
    const className = $elem.attr('class');
    
    if (id) return `#${id}`;
    if (className) return `.${className.split(' ')[0]}`;
    return tagName.toLowerCase();
  }

  private isSimpleComponent(component: ComponentBoundary): boolean {
    // 간단한 컴포넌트 판단 기준
    const htmlLength = component.html.length;
    const hasComplexNesting = (component.html.match(/</g) || []).length > 10;
    const hasScripts = component.html.includes('<script');
    const hasComplexClasses = component.className.split(' ').length > 5;
    
    return htmlLength < 500 && !hasComplexNesting && !hasScripts && !hasComplexClasses;
  }

  private extractProps(component: ComponentBoundary): Record<string, any> {
    return {
      className: component.className,
      ...component.attributes,
    };
  }

  private convertChildren(html: string): string {
    // HTML을 JSX로 기본 변환
    return html
      .replace(/class=/g, 'className=')
      .replace(/for=/g, 'htmlFor=')
      .replace(/<!--[\s\S]*?-->/g, ''); // 주석 제거
  }
}

// CLI 실행
if (require.main === module) {
  const [htmlPath, outputDir] = process.argv.slice(2);
  
  if (!htmlPath || !outputDir) {
    console.error('Usage: html-to-react-converter.ts <html-path> <output-dir>');
    process.exit(1);
  }

  const converter = new HTMLToReactConverter({
    taskId: 'cli-' + Date.now(),
    sourceDir: path.dirname(htmlPath),
    outputDir,
    componentMap: new Map(),
    styleMap: new Map(),
  });

  converter.convertFile(htmlPath)
    .then(components => {
      console.log(`✅ Converted ${components.length} components`);
      components.forEach(comp => {
        console.log(`  - ${comp.name}`);
      });
    })
    .catch(error => {
      console.error('❌ Conversion failed:', error);
      process.exit(1);
    });
}
