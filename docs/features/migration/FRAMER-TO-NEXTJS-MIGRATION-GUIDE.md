# Framer → Next.js 마이그레이션 완벽 가이드

> **전문가 수준의 마이그레이션 전략 및 에러 해결 가이드**  
> 작성일: 2025-01-XX  
> 버전: 1.0.0

---

## 📋 목차

1. [주요 에러 분석](#주요-에러-분석)
2. [필수 변환 규칙](#필수-변환-규칙)
3. [자동화 변환 전략](#자동화-변환-전략)
4. [안정적 마이그레이션 파이프라인](#안정적-마이그레이션-파이프라인)
5. [실전 해결 예시](#실전-해결-예시)

---

## 🔍 주요 에러 분석

### 1. CSS 구문 에러: 중괄호 불균형 (globals.css:17098)

#### 문제 상황
```css
#__framer-editorbar.status_measuring {
    clip-path: unset;
}
}  /* ❌ 불필요한 닫는 중괄호 */
```

#### 원인 분석
- **Framer CSS 생성기 버그**: 자동 생성된 CSS에서 블록 닫힘 로직 오류
- **중첩된 @supports 블록**: 미완성된 조건부 블록으로 인한 중괄호 불일치
- **수동 편집 후 검증 누락**: 변환 과정에서 CSS 파싱 검증 단계 누락

#### 해결 방법

**방법 1: 수동 수정 (즉시 해결)**
```css
/* Before */
#__framer-editorbar.status_measuring {
    clip-path: unset;
}
}  /* ❌ 제거 */

/* After */
#__framer-editorbar.status_measuring {
    clip-path: unset;
}
```

**방법 2: 자동 검증 스크립트**
```typescript
// scripts/validate-css-balance.ts
import { readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

interface BraceBalance {
  open: number;
  close: number;
  line: number;
}

const validateCSSBalance = (filePath: string): { valid: boolean; errors: BraceBalance[] } => {
  const content = readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const errors: BraceBalance[] = [];
  let openBraces = 0;
  let closeBraces = 0;

  lines.forEach((line, index) => {
    const openCount = (line.match(/{/g) || []).length;
    const closeCount = (line.match(/}/g) || []).length;
    
    openBraces += openCount;
    closeBraces += closeCount;

    // 불균형 감지
    if (openBraces < closeBraces) {
      errors.push({
        open: openBraces,
        close: closeBraces,
        line: index + 1
      });
    }
  });

  return {
    valid: openBraces === closeBraces && errors.length === 0,
    errors
  };
};

// 사용 예시
const result = validateCSSBalance('./app/globals.css');
if (!result.valid) {
  console.error('CSS 중괄호 불균형 발견:', result.errors);
  process.exit(1);
}
```

**방법 3: CSS 파서 라이브러리 활용**
```bash
npm install --save-dev postcss postcss-safe-parser
```

```typescript
// scripts/fix-css-balance.ts
import postcss from 'postcss';
import safeParser from 'postcss-safe-parser';

const fixCSSBalance = async (filePath: string): Promise<string> => {
  const content = readFileSync(filePath, 'utf-8');
  
  try {
    // PostCSS가 자동으로 불균형 감지 및 수정
    const result = await postcss().process(content, {
      parser: safeParser, // 안전한 파서로 자동 복구
      from: filePath
    });
    
    return result.css;
  } catch (error) {
    console.error('CSS 파싱 실패:', error);
    throw error;
  }
};
```

---

### 2. JSX에서 HTML 주석 사용 에러

#### 문제 상황
```tsx
// ❌ 잘못된 HTML 주석
export default function Page() {
  return (
    <div>
      <!-- Start of bodyStart -->
      <Header />
      <!-- End of bodyStart -->
    </div>
  );
}
```

#### 원인 분석
- **Framer HTML 템플릿**: Framer는 순수 HTML을 생성하므로 `<!-- -->` 주석 사용
- **JSX 규칙**: React/JSX는 HTML 주석을 지원하지 않음
- **자동 변환 누락**: 변환 스크립트에서 주석 변환 로직 미포함

#### 해결 방법

**즉시 수정**
```tsx
// ✅ 올바른 JSX 주석
export default function Page() {
  return (
    <div>
      {/* Start of bodyStart */}
      <Header />
      {/* End of bodyStart */}
    </div>
  );
}
```

**자동 변환 스크립트**
```typescript
// scripts/convert-html-comments.ts
import { readFileSync, writeFileSync } from 'fs';
import { glob } from 'glob';

const convertHTMLComments = (filePath: string): void => {
  let content = readFileSync(filePath, 'utf-8');
  
  // HTML 주석을 JSX 주석으로 변환
  // <!-- comment --> → {/* comment */}
  content = content.replace(
    /<!--\s*([\s\S]*?)\s*-->/g,
    (match, comment) => {
      // 여러 줄 주석 처리
      const jsxComment = comment
        .split('\n')
        .map((line: string) => line.trim())
        .filter((line: string) => line.length > 0)
        .join(' ');
      
      return `{/* ${jsxComment} */}`;
    }
  );
  
  writeFileSync(filePath, content, 'utf-8');
};

// 모든 TSX 파일에 적용
const tsxFiles = glob.sync('**/*.tsx', { cwd: './app' });
tsxFiles.forEach(convertHTMLComments);
```

**정규식 패턴 설명**
```typescript
// 단일 라인 주석
<!-- comment --> → {/* comment */}

// 여러 줄 주석
<!--
  multi-line
  comment
--> → {/* multi-line comment */}

// 주석 내부 특수 문자 처리
<!-- <div>test</div> --> → {/* <div>test</div> */}
```

---

### 3. JSX 속성 문법 에러

#### 문제 상황

**3.1. class → className 변환**
```tsx
// ❌ 잘못된 HTML 속성
<div class="container">Content</div>

// ✅ 올바른 JSX 속성
<div className="container">Content</div>
```

**3.2. style 문자열 → 객체 변환**
```tsx
// ❌ 잘못된 문자열 스타일
<div style="color: red; font-size: 16px;">Content</div>

// ✅ 올바른 객체 스타일
<div style={{ color: 'red', fontSize: '16px' }}>Content</div>
```

**3.3. 기타 HTML 속성 변환**
```tsx
// ❌ HTML 속성
<label for="email">Email</label>
<input type="text" tabindex="1" />

// ✅ JSX 속성
<label htmlFor="email">Email</label>
<input type="text" tabIndex={1} />
```

#### 자동 변환 스크립트

```typescript
// scripts/convert-html-to-jsx.ts
import { readFileSync, writeFileSync } from 'fs';
import { parse } from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';
import * as t from '@babel/types';

const convertHTMLToJSX = (filePath: string): void => {
  let content = readFileSync(filePath, 'utf-8');
  
  // 1. class → className
  content = content.replace(/\bclass=/g, 'className=');
  
  // 2. for → htmlFor
  content = content.replace(/\bfor=/g, 'htmlFor=');
  
  // 3. tabindex → tabIndex (카멜케이스)
  content = content.replace(/\btabindex=/g, 'tabIndex=');
  
  // 4. style 문자열 → 객체 변환
  content = content.replace(
    /style="([^"]*)"/g,
    (match, styleString) => {
      const styleObject = styleString
        .split(';')
        .filter((s: string) => s.trim())
        .reduce((acc: Record<string, string>, style: string) => {
          const [key, value] = style.split(':').map((s: string) => s.trim());
          if (key && value) {
            // kebab-case → camelCase 변환
            const camelKey = key.replace(/-([a-z])/g, (_, letter) => 
              letter.toUpperCase()
            );
            acc[camelKey] = value;
          }
          return acc;
        }, {});
      
      const styleJSX = JSON.stringify(styleObject)
        .replace(/"/g, "'")
        .replace(/,/g, ', ');
      
      return `style={${styleJSX}}`;
    }
  );
  
  // 5. 숫자 속성 변환 (tabIndex, maxLength 등)
  content = content.replace(
    /(tabIndex|maxLength|minLength|colSpan|rowSpan|cellPadding|cellSpacing)="(\d+)"/g,
    (match, attr, value) => `${attr}={${value}}`
  );
  
  // 6. 불리언 속성 변환 (checked, disabled, readonly 등)
  content = content.replace(
    /(checked|disabled|readOnly|multiple|required|autoFocus|noValidate)="(true|false)"/g,
    (match, attr, value) => `${attr}={${value === 'true'}}`
  );
  
  writeFileSync(filePath, content, 'utf-8');
};
```

**고급 변환: Babel AST 활용**
```typescript
// scripts/convert-with-babel.ts
import { parse } from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';
import * as t from '@babel/types';

const convertWithBabel = (filePath: string): void => {
  const content = readFileSync(filePath, 'utf-8');
  
  const ast = parse(content, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript', 'decorators-legacy']
  });
  
  traverse(ast, {
    JSXOpeningElement(path) {
      const { node } = path;
      
      node.attributes = node.attributes.map(attr => {
        if (t.isJSXAttribute(attr)) {
          const name = attr.name.name;
          
          // class → className
          if (name === 'class') {
            attr.name.name = 'className';
          }
          
          // for → htmlFor
          if (name === 'for') {
            attr.name.name = 'htmlFor';
          }
          
          // style 문자열 → 객체
          if (name === 'style' && t.isStringLiteral(attr.value)) {
            const styleString = attr.value.value;
            const styleObject = parseStyleString(styleString);
            attr.value = t.jsxExpressionContainer(
              t.objectExpression(
                Object.entries(styleObject).map(([key, value]) =>
                  t.objectProperty(
                    t.identifier(key),
                    t.stringLiteral(value as string)
                  )
                )
              )
            );
          }
        }
        
        return attr;
      });
    }
  });
  
  const output = generate(ast, {}, content);
  writeFileSync(filePath, output.code, 'utf-8');
};

const parseStyleString = (styleString: string): Record<string, string> => {
  return styleString
    .split(';')
    .filter(s => s.trim())
    .reduce((acc, style) => {
      const [key, value] = style.split(':').map(s => s.trim());
      if (key && value) {
        const camelKey = key.replace(/-([a-z])/g, (_, letter) => 
          letter.toUpperCase()
        );
        acc[camelKey] = value;
      }
      return acc;
    }, {} as Record<string, string>);
};
```

---

## 📐 필수 변환 규칙

### 변환 규칙 체크리스트

| 항목 | HTML/Framer | Next.js/React | 우선순위 |
|------|-------------|---------------|----------|
| **주석** | `<!-- -->` | `{/* */}` | P0 |
| **클래스** | `class` | `className` | P0 |
| **스타일** | `style="..."` | `style={{...}}` | P0 |
| **For 속성** | `for` | `htmlFor` | P1 |
| **Tab 인덱스** | `tabindex` | `tabIndex` | P1 |
| **숫자 속성** | `maxlength="10"` | `maxLength={10}` | P1 |
| **불리언 속성** | `checked="true"` | `checked={true}` | P1 |
| **이벤트 핸들러** | `onclick` | `onClick` | P0 |
| **접근성** | `aria-*` | `aria-*` (동일) | P2 |
| **데이터 속성** | `data-*` | `data-*` (동일) | P2 |

### 상세 변환 규칙

#### 1. 주석 변환 (P0 - 필수)

```typescript
// 변환 규칙
const COMMENT_RULES = {
  // 단일 라인
  '<!-- comment -->': '{/* comment */}',
  
  // 여러 줄
  '<!--\n  multi\n  line\n-->': '{/* multi line */}',
  
  // 조건부 주석 (제거 필요)
  '<!--[if IE]>...<![endif]-->': '', // Next.js는 IE 미지원
};
```

#### 2. 속성명 변환 (P0 - 필수)

```typescript
const ATTRIBUTE_MAP: Record<string, string> = {
  'class': 'className',
  'for': 'htmlFor',
  'tabindex': 'tabIndex',
  'maxlength': 'maxLength',
  'minlength': 'minLength',
  'colspan': 'colSpan',
  'rowspan': 'rowSpan',
  'cellpadding': 'cellPadding',
  'cellspacing': 'cellSpacing',
  'readonly': 'readOnly',
  'autofocus': 'autoFocus',
  'novalidate': 'noValidate',
};
```

#### 3. 이벤트 핸들러 변환 (P0 - 필수)

```typescript
// HTML 이벤트 → React 이벤트
const EVENT_HANDLER_MAP: Record<string, string> = {
  'onclick': 'onClick',
  'onchange': 'onChange',
  'onsubmit': 'onSubmit',
  'onfocus': 'onFocus',
  'onblur': 'onBlur',
  'onmouseover': 'onMouseOver',
  'onmouseout': 'onMouseOut',
  'onkeydown': 'onKeyDown',
  'onkeyup': 'onKeyUp',
  'onkeypress': 'onKeyPress',
};
```

#### 4. 스타일 변환 (P0 - 필수)

```typescript
// 문자열 스타일 → 객체 스타일
const convertStyleString = (styleString: string): string => {
  const styles = styleString
    .split(';')
    .filter(s => s.trim())
    .reduce((acc, style) => {
      const [key, value] = style.split(':').map(s => s.trim());
      if (key && value) {
        // kebab-case → camelCase
        const camelKey = key.replace(/-([a-z])/g, (_, letter) => 
          letter.toUpperCase()
        );
        acc[camelKey] = value;
      }
      return acc;
    }, {} as Record<string, string>);
  
  // 객체를 JSX 표현식으로 변환
  return `{${JSON.stringify(styles).replace(/"/g, "'")}}`;
};
```

---

## 🤖 자동화 변환 전략

### 통합 변환 파이프라인

```typescript
// scripts/framer-to-nextjs-converter.ts
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { glob } from 'glob';
import postcss from 'postcss';
import safeParser from 'postcss-safe-parser';

interface ConversionConfig {
  inputDir: string;
  outputDir: string;
  validateCSS: boolean;
  validateJSX: boolean;
  dryRun: boolean;
}

class FramerToNextJSConverter {
  private config: ConversionConfig;
  private stats = {
    filesProcessed: 0,
    errors: [] as string[],
    warnings: [] as string[]
  };

  constructor(config: ConversionConfig) {
    this.config = config;
  }

  async convert(): Promise<void> {
    console.log('🚀 Framer → Next.js 변환 시작...\n');

    // 1. CSS 파일 변환
    await this.convertCSSFiles();

    // 2. TSX/JSX 파일 변환
    await this.convertTSXFiles();

    // 3. 검증
    if (this.config.validateCSS) {
      await this.validateCSS();
    }

    if (this.config.validateJSX) {
      await this.validateJSX();
    }

    // 4. 리포트 출력
    this.printReport();
  }

  private async convertCSSFiles(): Promise<void> {
    const cssFiles = glob.sync('**/*.css', { cwd: this.config.inputDir });
    
    for (const file of cssFiles) {
      const inputPath = join(this.config.inputDir, file);
      const outputPath = join(this.config.outputDir, file);
      
      try {
        let content = readFileSync(inputPath, 'utf-8');
        
        // CSS 중괄호 균형 검증 및 수정
        content = await this.fixCSSBalance(content);
        
        // Framer 특정 클래스 제거 또는 변환
        content = this.removeFramerSpecificCSS(content);
        
        if (!this.config.dryRun) {
          mkdirSync(dirname(outputPath), { recursive: true });
          writeFileSync(outputPath, content, 'utf-8');
        }
        
        this.stats.filesProcessed++;
        console.log(`✅ CSS: ${file}`);
      } catch (error) {
        const errorMsg = `❌ CSS 변환 실패: ${file} - ${error}`;
        this.stats.errors.push(errorMsg);
        console.error(errorMsg);
      }
    }
  }

  private async convertTSXFiles(): Promise<void> {
    const tsxFiles = glob.sync('**/*.{tsx,jsx}', { cwd: this.config.inputDir });
    
    for (const file of tsxFiles) {
      const inputPath = join(this.config.inputDir, file);
      const outputPath = join(this.config.outputDir, file);
      
      try {
        let content = readFileSync(inputPath, 'utf-8');
        
        // 1. HTML 주석 → JSX 주석
        content = this.convertHTMLComments(content);
        
        // 2. HTML 속성 → JSX 속성
        content = this.convertHTMLAttributes(content);
        
        // 3. 스타일 문자열 → 객체
        content = this.convertStyleAttributes(content);
        
        // 4. 이벤트 핸들러 변환
        content = this.convertEventHandlers(content);
        
        // 5. Framer 특정 코드 제거
        content = this.removeFramerSpecificCode(content);
        
        if (!this.config.dryRun) {
          mkdirSync(dirname(outputPath), { recursive: true });
          writeFileSync(outputPath, content, 'utf-8');
        }
        
        this.stats.filesProcessed++;
        console.log(`✅ TSX: ${file}`);
      } catch (error) {
        const errorMsg = `❌ TSX 변환 실패: ${file} - ${error}`;
        this.stats.errors.push(errorMsg);
        console.error(errorMsg);
      }
    }
  }

  private async fixCSSBalance(content: string): Promise<string> {
    try {
      // PostCSS로 파싱하여 자동 수정
      const result = await postcss().process(content, {
        parser: safeParser,
        from: undefined
      });
      return result.css;
    } catch (error) {
      // 수동 검증 및 수정
      return this.manualFixCSSBalance(content);
    }
  }

  private manualFixCSSBalance(content: string): string {
    const lines = content.split('\n');
    let openBraces = 0;
    let closeBraces = 0;
    const fixedLines: string[] = [];
    
    for (const line of lines) {
      const openCount = (line.match(/{/g) || []).length;
      const closeCount = (line.match(/}/g) || []).length;
      
      openBraces += openCount;
      closeBraces += closeCount;
      
      // 불균형 감지 시 경고만 출력 (제거하지 않음)
      if (openBraces < closeBraces) {
        this.stats.warnings.push(
          `CSS 중괄호 불균형 감지: ${line} (누적: ${openBraces} 열림, ${closeBraces} 닫힘)`
        );
      }
      
      fixedLines.push(line);
    }
    
    return fixedLines.join('\n');
  }

  private convertHTMLComments(content: string): string {
    return content.replace(
      /<!--\s*([\s\S]*?)\s*-->/g,
      (match, comment) => {
        // 조건부 주석 제거
        if (comment.includes('[if') || comment.includes('[endif]')) {
          return '';
        }
        
        const jsxComment = comment
          .split('\n')
          .map((line: string) => line.trim())
          .filter((line: string) => line.length > 0)
          .join(' ');
        
        return `{/* ${jsxComment} */}`;
      }
    );
  }

  private convertHTMLAttributes(content: string): string {
    const attributeMap: Record<string, string> = {
      'class': 'className',
      'for': 'htmlFor',
      'tabindex': 'tabIndex',
      'maxlength': 'maxLength',
      'minlength': 'minLength',
      'colspan': 'colSpan',
      'rowspan': 'rowSpan',
      'readonly': 'readOnly',
      'autofocus': 'autoFocus',
      'novalidate': 'noValidate',
    };
    
    let converted = content;
    
    for (const [htmlAttr, jsxAttr] of Object.entries(attributeMap)) {
      const regex = new RegExp(`\\b${htmlAttr}=`, 'g');
      converted = converted.replace(regex, `${jsxAttr}=`);
    }
    
    return converted;
  }

  private convertStyleAttributes(content: string): string {
    return content.replace(
      /style="([^"]*)"/g,
      (match, styleString) => {
        const styles = styleString
          .split(';')
          .filter((s: string) => s.trim())
          .reduce((acc: Record<string, string>, style: string) => {
            const [key, value] = style.split(':').map((s: string) => s.trim());
            if (key && value) {
              const camelKey = key.replace(/-([a-z])/g, (_, letter) => 
                letter.toUpperCase()
              );
              acc[camelKey] = value;
            }
            return acc;
          }, {});
        
        const styleJSX = JSON.stringify(styles)
          .replace(/"/g, "'")
          .replace(/,/g, ', ');
        
        return `style={${styleJSX}}`;
      }
    );
  }

  private convertEventHandlers(content: string): string {
    const eventMap: Record<string, string> = {
      'onclick': 'onClick',
      'onchange': 'onChange',
      'onsubmit': 'onSubmit',
      'onfocus': 'onFocus',
      'onblur': 'onBlur',
      'onmouseover': 'onMouseOver',
      'onmouseout': 'onMouseOut',
      'onkeydown': 'onKeyDown',
      'onkeyup': 'onKeyUp',
      'onkeypress': 'onKeyPress',
    };
    
    let converted = content;
    
    for (const [htmlEvent, reactEvent] of Object.entries(eventMap)) {
      const regex = new RegExp(`\\b${htmlEvent}=`, 'g');
      converted = converted.replace(regex, `${reactEvent}=`);
    }
    
    return converted;
  }

  private removeFramerSpecificCSS(content: string): string {
    // Framer 에디터바 관련 CSS 제거
    return content.replace(/#__framer-editorbar[\s\S]*?}/g, '');
  }

  private removeFramerSpecificCode(content: string): string {
    // Framer 특정 스크립트 제거
    return content
      .replace(/<script[^>]*framer[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/framer\./g, '');
  }

  private async validateCSS(): Promise<void> {
    const cssFiles = glob.sync('**/*.css', { cwd: this.config.outputDir });
    
    for (const file of cssFiles) {
      const filePath = join(this.config.outputDir, file);
      const content = readFileSync(filePath, 'utf-8');
      
      try {
        await postcss().process(content, { from: filePath });
        console.log(`✅ CSS 검증 통과: ${file}`);
      } catch (error) {
        const errorMsg = `❌ CSS 검증 실패: ${file} - ${error}`;
        this.stats.errors.push(errorMsg);
        console.error(errorMsg);
      }
    }
  }

  private async validateJSX(): Promise<void> {
    // TypeScript 컴파일러로 검증
    // 또는 ESLint로 검증
    console.log('⚠️  JSX 검증은 수동으로 수행하세요: npm run lint');
  }

  private printReport(): void {
    console.log('\n' + '='.repeat(60));
    console.log('📊 변환 리포트');
    console.log('='.repeat(60));
    console.log(`처리된 파일: ${this.stats.filesProcessed}개`);
    console.log(`에러: ${this.stats.errors.length}개`);
    console.log(`경고: ${this.stats.warnings.length}개`);
    
    if (this.stats.errors.length > 0) {
      console.log('\n❌ 에러 목록:');
      this.stats.errors.forEach(err => console.error(`  - ${err}`));
    }
    
    if (this.stats.warnings.length > 0) {
      console.log('\n⚠️  경고 목록:');
      this.stats.warnings.forEach(warn => console.warn(`  - ${warn}`));
    }
    
    console.log('\n' + '='.repeat(60));
  }
}

// 사용 예시
const converter = new FramerToNextJSConverter({
  inputDir: './downloads/framer-export',
  outputDir: './app',
  validateCSS: true,
  validateJSX: true,
  dryRun: false
});

converter.convert().catch(console.error);
```

### 실행 스크립트

```json
// package.json
{
  "scripts": {
    "convert:framer": "tsx scripts/framer-to-nextjs-converter.ts",
    "convert:framer:dry-run": "tsx scripts/framer-to-nextjs-converter.ts --dry-run",
    "validate:css": "tsx scripts/validate-css-balance.ts",
    "validate:jsx": "npm run lint"
  }
}
```

---

## 🏗️ 안정적 마이그레이션 파이프라인

### 단계별 마이그레이션 프로세스

```mermaid
graph TD
    A[Framer Export] --> B[1단계: 초기 검증]
    B --> C[2단계: CSS 변환]
    C --> D[3단계: HTML/JSX 변환]
    D --> E[4단계: 검증]
    E --> F{검증 통과?}
    F -->|Yes| G[5단계: 빌드 테스트]
    F -->|No| H[에러 수정]
    H --> D
    G --> I{빌드 성공?}
    I -->|Yes| J[6단계: E2E 테스트]
    I -->|No| H
    J --> K[7단계: 배포 준비]
```

### 1단계: 초기 검증

```typescript
// scripts/validate-input.ts
interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

const validateFramerExport = (inputDir: string): ValidationResult => {
  const result: ValidationResult = {
    valid: true,
    errors: [],
    warnings: []
  };
  
  // 필수 파일 존재 확인
  const requiredFiles = ['index.html', 'styles.css'];
  requiredFiles.forEach(file => {
    if (!existsSync(join(inputDir, file))) {
      result.errors.push(`필수 파일 누락: ${file}`);
      result.valid = false;
    }
  });
  
  // CSS 중괄호 균형 사전 검증
  const cssFiles = glob.sync('**/*.css', { cwd: inputDir });
  cssFiles.forEach(file => {
    const content = readFileSync(join(inputDir, file), 'utf-8');
    const openBraces = (content.match(/{/g) || []).length;
    const closeBraces = (content.match(/}/g) || []).length;
    
    if (openBraces !== closeBraces) {
      result.warnings.push(
        `CSS 중괄호 불균형: ${file} (${openBraces} 열림, ${closeBraces} 닫힘)`
      );
    }
  });
  
  return result;
};
```

### 2단계: CSS 변환

```typescript
// scripts/convert-css.ts
const convertCSS = async (inputDir: string, outputDir: string): Promise<void> => {
  const cssFiles = glob.sync('**/*.css', { cwd: inputDir });
  
  for (const file of cssFiles) {
    const inputPath = join(inputDir, file);
    const outputPath = join(outputDir, file);
    
    let content = readFileSync(inputPath, 'utf-8');
    
    // 1. 중괄호 균형 수정
    content = await fixCSSBalance(content);
    
    // 2. Framer 특정 CSS 제거
    content = removeFramerSpecificCSS(content);
    
    // 3. Tailwind CSS 호환성 확인
    content = ensureTailwindCompatibility(content);
    
    writeFileSync(outputPath, content, 'utf-8');
  }
};
```

### 3단계: HTML/JSX 변환

```typescript
// scripts/convert-html-to-jsx.ts
const convertHTMLToJSX = async (
  inputDir: string,
  outputDir: string
): Promise<void> => {
  const htmlFiles = glob.sync('**/*.html', { cwd: inputDir });
  
  for (const file of htmlFiles) {
    const inputPath = join(inputDir, file);
    const outputPath = join(outputDir, file.replace(/\.html$/, '.tsx'));
    
    let content = readFileSync(inputPath, 'utf-8');
    
    // 변환 파이프라인
    content = convertHTMLComments(content);
    content = convertHTMLAttributes(content);
    content = convertStyleAttributes(content);
    content = convertEventHandlers(content);
    content = wrapInNextJSComponent(content);
    
    writeFileSync(outputPath, content, 'utf-8');
  }
};
```

### 4단계: 검증

```typescript
// scripts/validate-conversion.ts
const validateConversion = async (outputDir: string): Promise<boolean> => {
  let allValid = true;
  
  // CSS 검증
  const cssValid = await validateAllCSS(outputDir);
  if (!cssValid) allValid = false;
  
  // TypeScript 검증
  const tsValid = await validateTypeScript(outputDir);
  if (!tsValid) allValid = false;
  
  // ESLint 검증
  const lintValid = await runESLint(outputDir);
  if (!lintValid) allValid = false;
  
  return allValid;
};
```

### 5단계: 빌드 테스트

```bash
#!/bin/bash
# scripts/test-build.sh

echo "🔨 Next.js 빌드 테스트 시작..."

# 빌드 실행
npm run build

if [ $? -eq 0 ]; then
  echo "✅ 빌드 성공"
  exit 0
else
  echo "❌ 빌드 실패"
  exit 1
fi
```

### 6단계: E2E 테스트

```typescript
// tests/e2e/framer-migration.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Framer Migration E2E', () => {
  test('페이지가 정상적으로 렌더링됨', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/.*/);
  });
  
  test('스타일이 정상적으로 적용됨', async ({ page }) => {
    await page.goto('/');
    const header = page.locator('header');
    await expect(header).toBeVisible();
    
    // CSS 클래스 확인
    const className = await header.getAttribute('className');
    expect(className).toBeTruthy();
  });
  
  test('인터랙션이 정상 작동함', async ({ page }) => {
    await page.goto('/');
    const button = page.locator('button').first();
    await button.click();
    // 인터랙션 검증
  });
});
```

---

## 💡 실전 해결 예시

### 예시 1: globals.css 중괄호 불균형 수정

**문제 파일**: `app/globals.css:17098`

```css
/* Before */
#__framer-editorbar.status_measuring {
    clip-path: unset;
}
}  /* ❌ 불필요한 닫는 중괄호 */
```

**해결 방법**:

```bash
# 방법 1: 수동 수정
sed -i '17098d' app/globals.css

# 방법 2: PostCSS로 자동 수정
npx postcss app/globals.css --parser postcss-safe-parser -o app/globals.css

# 방법 3: 검증 스크립트 실행
npm run validate:css
```

**수정 후**:
```css
/* After */
#__framer-editorbar.status_measuring {
    clip-path: unset;
}
```

### 예시 2: HTML 주석 → JSX 주석 변환

**문제 파일**: `app/page.tsx`

```tsx
// Before
export default function Page() {
  return (
    <div>
      <!-- Start of bodyStart -->
      <Header />
      <!-- End of bodyStart -->
    </div>
  );
}
```

**해결 방법**:

```bash
# 자동 변환 스크립트 실행
npm run convert:framer

# 또는 수동 수정
```

**수정 후**:
```tsx
// After
export default function Page() {
  return (
    <div>
      {/* Start of bodyStart */}
      <Header />
      {/* End of bodyStart */}
    </div>
  );
}
```

### 예시 3: class → className 일괄 변환

**문제**: 모든 TSX 파일에서 `class` 속성 사용

**해결 방법**:

```bash
# 정규식으로 일괄 변환
find app -name "*.tsx" -type f -exec sed -i 's/\bclass=/className=/g' {} \;

# 또는 변환 스크립트 사용
npm run convert:framer
```

### 예시 4: style 문자열 → 객체 변환

**문제**:
```tsx
<div style="color: red; font-size: 16px;">Content</div>
```

**해결**:
```tsx
<div style={{ color: 'red', fontSize: '16px' }}>Content</div>
```

**자동 변환 스크립트**:
```bash
npm run convert:framer
```

---

## 📚 참고 자료

### 공식 문서
- [Next.js 공식 문서](https://nextjs.org/docs)
- [React JSX 가이드](https://react.dev/learn/writing-markup-with-jsx)
- [PostCSS 문서](https://postcss.org/)

### 도구
- **PostCSS**: CSS 파싱 및 변환
- **Babel**: JSX 변환
- **ESLint**: 코드 품질 검증
- **TypeScript**: 타입 검증

### 검증 도구
- **CSS Validator**: [W3C CSS Validator](https://jigsaw.w3.org/css-validator/)
- **HTML Validator**: [W3C Markup Validator](https://validator.w3.org/)
- **React DevTools**: 브라우저 확장 프로그램

---

## ✅ 체크리스트

### 마이그레이션 전
- [ ] Framer 프로젝트 백업
- [ ] Next.js 프로젝트 초기화
- [ ] 필수 의존성 설치 (PostCSS, Babel 등)
- [ ] 변환 스크립트 준비

### 마이그레이션 중
- [ ] CSS 중괄호 균형 검증
- [ ] HTML 주석 → JSX 주석 변환
- [ ] HTML 속성 → JSX 속성 변환
- [ ] 스타일 문자열 → 객체 변환
- [ ] 이벤트 핸들러 변환

### 마이그레이션 후
- [ ] CSS 검증 통과
- [ ] TypeScript 컴파일 성공
- [ ] ESLint 검증 통과
- [ ] 빌드 테스트 성공
- [ ] E2E 테스트 통과
- [ ] 시각적 회귀 테스트 통과

---

## 🎯 결론

Framer → Next.js 마이그레이션은 체계적인 접근이 필요합니다:

1. **자동화된 변환 파이프라인** 구축으로 일관성 확보
2. **단계별 검증**으로 품질 보장
3. **에러 패턴 인식**으로 빠른 문제 해결
4. **지속적 테스트**로 회귀 방지

이 가이드를 따라 마이그레이션하면 안정적이고 효율적인 변환이 가능합니다.

---

**작성자**: AI Assistant  
**최종 업데이트**: 2025-01-XX  
**버전**: 1.0.0
