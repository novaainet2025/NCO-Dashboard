/**
 * Python to TypeScript Code Converter
 * Python 코드를 TypeScript로 자동 변환
 */

import type { CodeConversionResult, LibraryMapping } from './types';

// Python → TypeScript 라이브러리 매핑
const LIBRARY_MAPPINGS: LibraryMapping[] = [
  // HTTP 클라이언트
  {
    python: 'requests',
    typescript: 'axios',
    importStatement: "import axios from 'axios';",
    notes: 'HTTP client',
  },
  {
    python: 'urllib',
    typescript: 'axios',
    importStatement: "import axios from 'axios';",
    notes: 'URL handling',
  },
  {
    python: 'urllib3',
    typescript: 'axios',
    importStatement: "import axios from 'axios';",
    notes: 'HTTP library',
  },

  // HTML 파싱
  {
    python: 'bs4',
    typescript: 'cheerio',
    importStatement: "import * as cheerio from 'cheerio';",
    notes: 'HTML parsing',
  },
  {
    python: 'BeautifulSoup',
    typescript: 'cheerio',
    importStatement: "import * as cheerio from 'cheerio';",
    notes: 'HTML parsing',
  },
  {
    python: 'lxml',
    typescript: 'cheerio',
    importStatement: "import * as cheerio from 'cheerio';",
    notes: 'XML/HTML parsing',
  },
  {
    python: 'html5lib',
    typescript: 'cheerio',
    importStatement: "import * as cheerio from 'cheerio';",
    notes: 'HTML5 parsing',
  },

  // 브라우저 자동화
  {
    python: 'selenium',
    typescript: 'playwright',
    importStatement: "import { chromium, Browser, Page } from 'playwright';",
    notes: 'Browser automation',
  },
  {
    python: 'webdriver',
    typescript: 'playwright',
    importStatement: "import { chromium } from 'playwright';",
    notes: 'WebDriver',
  },

  // 파일 시스템
  {
    python: 'os',
    typescript: 'fs/path',
    importStatement: "import * as fs from 'fs/promises';\nimport * as path from 'path';",
    notes: 'File system',
  },
  {
    python: 'os.path',
    typescript: 'path',
    importStatement: "import * as path from 'path';",
    notes: 'Path utilities',
  },
  {
    python: 'glob',
    typescript: 'glob',
    importStatement: "import { glob } from 'glob';",
    notes: 'File globbing',
  },
  {
    python: 'shutil',
    typescript: 'fs-extra',
    importStatement: "import * as fs from 'fs-extra';",
    notes: 'File operations',
  },

  // 데이터 처리
  {
    python: 'json',
    typescript: 'native',
    importStatement: '// JSON is built-in',
    notes: 'JSON handling',
  },
  {
    python: 're',
    typescript: 'native',
    importStatement: '// RegExp is built-in',
    notes: 'Regular expressions',
  },
  {
    python: 'hashlib',
    typescript: 'crypto',
    importStatement: "import * as crypto from 'crypto';",
    notes: 'Cryptographic hashing',
  },

  // 비동기/동시성
  {
    python: 'asyncio',
    typescript: 'native',
    importStatement: '// async/await is built-in',
    notes: 'Async operations',
  },
  {
    python: 'concurrent.futures',
    typescript: 'native',
    importStatement: '// Promise.all() is built-in',
    notes: 'Concurrency',
  },
  {
    python: 'threading',
    typescript: 'worker_threads',
    importStatement: "import { Worker } from 'worker_threads';",
    notes: 'Threading',
  },

  // 시간/날짜
  {
    python: 'datetime',
    typescript: 'date-fns',
    importStatement: "import { format, parseISO } from 'date-fns';",
    notes: 'Date utilities',
  },
  {
    python: 'time',
    typescript: 'native',
    importStatement: '// setTimeout/Date is built-in',
    notes: 'Time functions',
  },

  // 로깅
  {
    python: 'logging',
    typescript: 'winston',
    importStatement: "import winston from 'winston';",
    notes: 'Logging',
  },

  // 진행률
  {
    python: 'tqdm',
    typescript: 'cli-progress',
    importStatement: "import cliProgress from 'cli-progress';",
    notes: 'Progress bars',
  },

  // 코드 정리
  {
    python: 'jsbeautifier',
    typescript: 'prettier',
    importStatement: "import prettier from 'prettier';",
    notes: 'Code formatting',
  },
  {
    python: 'cssbeautifier',
    typescript: 'prettier',
    importStatement: "import prettier from 'prettier';",
    notes: 'CSS formatting',
  },
  {
    python: 'cssmin',
    typescript: 'cssnano',
    importStatement: "import cssnano from 'cssnano';",
    notes: 'CSS minification',
  },
  {
    python: 'jsmin',
    typescript: 'terser',
    importStatement: "import { minify } from 'terser';",
    notes: 'JS minification',
  },

  // 압축
  {
    python: 'gzip',
    typescript: 'zlib',
    importStatement: "import * as zlib from 'zlib';",
    notes: 'Gzip compression',
  },
  {
    python: 'brotli',
    typescript: 'zlib',
    importStatement: "import * as zlib from 'zlib';",
    notes: 'Brotli compression',
  },

  // URL 처리
  {
    python: 'urllib.parse',
    typescript: 'url',
    importStatement: "import { URL, URLSearchParams } from 'url';",
    notes: 'URL parsing',
  },

  // 환경 변수
  {
    python: 'dotenv',
    typescript: 'dotenv',
    importStatement: "import dotenv from 'dotenv';\ndotenv.config();",
    notes: 'Environment variables',
  },

  // 타입 힌트
  {
    python: 'typing',
    typescript: 'native',
    importStatement: '// TypeScript types are built-in',
    notes: 'Type hints',
  },
];

// Python 구문 → TypeScript 변환 규칙
const SYNTAX_RULES = [
  // 함수 정의
  {
    pattern: /def\s+(\w+)\s*\((.*?)\)\s*(?:->.*?)?\s*:/g,
    replacement: 'function $1($2) {',
  },
  // 클래스 정의
  {
    pattern: /class\s+(\w+)(?:\((.*?)\))?\s*:/g,
    replacement: 'class $1 extends $2 {',
  },
  // self → this
  { pattern: /\bself\./g, replacement: 'this.' },
  { pattern: /\bself\b/g, replacement: 'this' },
  // None → null
  { pattern: /\bNone\b/g, replacement: 'null' },
  // True/False → true/false
  { pattern: /\bTrue\b/g, replacement: 'true' },
  { pattern: /\bFalse\b/g, replacement: 'false' },
  // 문자열 포맷팅
  { pattern: /f"(.*?)"/g, replacement: '`$1`' },
  { pattern: /f'(.*?)'/g, replacement: '`$1`' },
  // 딕셔너리/객체
  { pattern: /\{([^}]*?):\s*([^}]*?)\}/g, replacement: '{ $1: $2 }' },
  // 리스트 컴프리헨션 (기본)
  {
    pattern: /\[(\w+)\s+for\s+(\w+)\s+in\s+(\w+)\]/g,
    replacement: '$3.map(($2) => $1)',
  },
  // 조건문 콜론 제거
  { pattern: /if\s+(.*?):/g, replacement: 'if ($1) {' },
  { pattern: /elif\s+(.*?):/g, replacement: '} else if ($1) {' },
  { pattern: /else\s*:/g, replacement: '} else {' },
  // 반복문
  {
    pattern: /for\s+(\w+)\s+in\s+(.*?):/g,
    replacement: 'for (const $1 of $2) {',
  },
  {
    pattern: /for\s+(\w+),\s*(\w+)\s+in\s+enumerate\((.*?)\):/g,
    replacement: 'for (const [$1, $2] of $3.entries()) {',
  },
  { pattern: /while\s+(.*?):/g, replacement: 'while ($1) {' },
  // try/except
  { pattern: /try\s*:/g, replacement: 'try {' },
  {
    pattern: /except\s+(\w+)(?:\s+as\s+(\w+))?\s*:/g,
    replacement: '} catch ($2: $1) {',
  },
  { pattern: /except\s*:/g, replacement: '} catch (error) {' },
  { pattern: /finally\s*:/g, replacement: '} finally {' },
  // with 문 → using/try-finally
  {
    pattern: /with\s+open\((.+?)\)\s+as\s+(\w+)\s*:/g,
    replacement: 'const $2 = await fs.open($1); try {',
  },
  // lambda
  { pattern: /lambda\s+(\w+):\s*(.+)/g, replacement: '($1) => $2' },
  // raise → throw
  { pattern: /raise\s+(\w+)\((.*?)\)/g, replacement: 'throw new $1($2)' },
  { pattern: /raise\s+(\w+)/g, replacement: 'throw new $1()' },
  // pass → {}
  { pattern: /\bpass\b/g, replacement: '/* pass */' },
  // print → console.log
  { pattern: /print\((.*?)\)/g, replacement: 'console.log($1)' },
  // len() → .length
  { pattern: /len\((\w+)\)/g, replacement: '$1.length' },
  // str() → String()
  { pattern: /str\((.+?)\)/g, replacement: 'String($1)' },
  // int() → parseInt()
  { pattern: /int\((.+?)\)/g, replacement: 'parseInt($1, 10)' },
  // float() → parseFloat()
  { pattern: /float\((.+?)\)/g, replacement: 'parseFloat($1)' },
  // type hints
  { pattern: /:\s*str\b/g, replacement: ': string' },
  { pattern: /:\s*int\b/g, replacement: ': number' },
  { pattern: /:\s*float\b/g, replacement: ': number' },
  { pattern: /:\s*bool\b/g, replacement: ': boolean' },
  { pattern: /:\s*list\[(\w+)\]/gi, replacement: ': $1[]' },
  { pattern: /:\s*dict\[(\w+),\s*(\w+)\]/gi, replacement: ': Record<$1, $2>' },
  { pattern: /:\s*Optional\[(\w+)\]/gi, replacement: ': $1 | null' },
  { pattern: /->\s*None/g, replacement: ': void' },
  // 문자열 메서드
  { pattern: /\.strip\(\)/g, replacement: '.trim()' },
  { pattern: /\.lstrip\(\)/g, replacement: '.trimStart()' },
  { pattern: /\.rstrip\(\)/g, replacement: '.trimEnd()' },
  { pattern: /\.startswith\((.*?)\)/g, replacement: '.startsWith($1)' },
  { pattern: /\.endswith\((.*?)\)/g, replacement: '.endsWith($1)' },
  { pattern: /\.upper\(\)/g, replacement: '.toUpperCase()' },
  { pattern: /\.lower\(\)/g, replacement: '.toLowerCase()' },
  { pattern: /\.replace\((.*?),\s*(.*?)\)/g, replacement: '.replace($1, $2)' },
  { pattern: /\.split\((.*?)\)/g, replacement: '.split($1)' },
  { pattern: /\.join\((.*?)\)/g, replacement: '.join($1)' },
  // 리스트 메서드
  { pattern: /\.append\((.*?)\)/g, replacement: '.push($1)' },
  { pattern: /\.extend\((.*?)\)/g, replacement: '.push(...$1)' },
  { pattern: /\.pop\(\)/g, replacement: '.pop()' },
  { pattern: /\.insert\((.*?),\s*(.*?)\)/g, replacement: '.splice($1, 0, $2)' },
  // 딕셔너리 메서드
  { pattern: /\.get\((.*?),\s*(.*?)\)/g, replacement: '[$1] ?? $2' },
  { pattern: /\.keys\(\)/g, replacement: 'Object.keys($1)' },
  { pattern: /\.values\(\)/g, replacement: 'Object.values($1)' },
  { pattern: /\.items\(\)/g, replacement: 'Object.entries($1)' },
  // in 연산자
  { pattern: /(\w+)\s+in\s+(\w+)/g, replacement: '$2.includes($1)' },
  { pattern: /(\w+)\s+not\s+in\s+(\w+)/g, replacement: '!$2.includes($1)' },
  // and/or/not
  { pattern: /\band\b/g, replacement: '&&' },
  { pattern: /\bor\b/g, replacement: '||' },
  { pattern: /\bnot\s+/g, replacement: '!' },
  // is None → === null
  { pattern: /is\s+None/g, replacement: '=== null' },
  { pattern: /is\s+not\s+None/g, replacement: '!== null' },
];

export class PythonToTypeScriptConverter {
  private warnings: string[] = [];
  private errors: string[] = [];
  private mappings: CodeConversionResult['mappings'] = [];

  /**
   * 메인 변환 함수
   */
  convert(pythonCode: string, fileName: string): CodeConversionResult {
    this.warnings = [];
    this.errors = [];
    this.mappings = [];

    let convertedCode = pythonCode;
    let lineNumber = 0;

    try {
      // 1. 임포트 변환
      convertedCode = this.convertImports(convertedCode);

      // 2. 들여쓰기 기반 블록 → 중괄호 변환
      convertedCode = this.convertIndentation(convertedCode);

      // 3. 구문 변환
      for (const rule of SYNTAX_RULES) {
        const matches = convertedCode.matchAll(rule.pattern);
        for (const match of matches) {
          lineNumber = this.getLineNumber(convertedCode, match.index || 0);
          this.mappings.push({
            pythonConstruct: match[0],
            typescriptEquivalent: match[0].replace(rule.pattern, rule.replacement),
            line: lineNumber,
          });
        }
        convertedCode = convertedCode.replace(rule.pattern, rule.replacement);
      }

      // 4. 타입 추론 추가
      convertedCode = this.addTypeAnnotations(convertedCode);

      // 5. async/await 처리
      convertedCode = this.handleAsyncAwait(convertedCode);

      // 6. 코드 정리
      convertedCode = this.cleanupCode(convertedCode);

      // 7. 파일 헤더 추가
      convertedCode = this.addFileHeader(fileName, convertedCode);

      return {
        success: this.errors.length === 0,
        originalFile: fileName,
        convertedFile: fileName.replace('.py', '.ts'),
        originalCode: pythonCode,
        convertedCode,
        warnings: this.warnings,
        errors: this.errors,
        mappings: this.mappings,
      };
    } catch (error) {
      this.errors.push(
        `Conversion failed: ${error instanceof Error ? error.message : String(error)}`
      );
      return {
        success: false,
        originalFile: fileName,
        convertedFile: fileName.replace('.py', '.ts'),
        originalCode: pythonCode,
        convertedCode: '',
        warnings: this.warnings,
        errors: this.errors,
        mappings: this.mappings,
      };
    }
  }

  /**
   * 임포트 문 변환
   */
  private convertImports(code: string): string {
    const importLines: string[] = [];
    const usedMappings = new Set<string>();

    // Python import 패턴 매칭
    const importPatterns = [
      /^from\s+(\S+)\s+import\s+(.+)$/gm,
      /^import\s+(\S+)(?:\s+as\s+(\S+))?$/gm,
    ];

    let result = code;

    for (const pattern of importPatterns) {
      result = result.replace(pattern, (match, module, imports) => {
        const mapping = LIBRARY_MAPPINGS.find(
          (m) => module.includes(m.python) || (imports && imports.includes(m.python))
        );

        if (mapping && !usedMappings.has(mapping.typescript)) {
          usedMappings.add(mapping.typescript);
          importLines.push(mapping.importStatement);
          this.mappings.push({
            pythonConstruct: match,
            typescriptEquivalent: mapping.importStatement,
            line: 0,
          });
        } else {
          this.warnings.push(`Unknown Python module: ${module}`);
        }

        return `// Converted from: ${match}`;
      });
    }

    // 임포트를 파일 상단에 추가
    return importLines.join('\n') + '\n\n' + result;
  }

  /**
   * 들여쓰기 → 중괄호 변환
   */
  private convertIndentation(code: string): string {
    const lines = code.split('\n');
    const result: string[] = [];
    const indentStack: number[] = [0];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trimStart();
      const currentIndent = line.length - trimmed.length;

      // 빈 줄이나 주석 무시
      if (!trimmed || trimmed.startsWith('#')) {
        result.push(line.replace(/^(\s*)#/, '$1//'));
        continue;
      }

      // 들여쓰기 감소 시 닫는 중괄호 추가
      while (indentStack.length > 1 && currentIndent < indentStack[indentStack.length - 1]) {
        indentStack.pop();
        result.push(' '.repeat(indentStack[indentStack.length - 1]) + '}');
      }

      // 콜론으로 끝나는 줄은 블록 시작
      if (trimmed.endsWith(':') && !trimmed.startsWith('case ')) {
        indentStack.push(currentIndent + 4);
      }

      result.push(line);
    }

    // 남은 블록 닫기
    while (indentStack.length > 1) {
      indentStack.pop();
      result.push(' '.repeat(indentStack[indentStack.length - 1]) + '}');
    }

    return result.join('\n');
  }

  /**
   * 타입 어노테이션 추가
   */
  private addTypeAnnotations(code: string): string {
    // 간단한 타입 추론 추가
    let result = code;

    // 변수 선언에 타입 추가
    result = result.replace(/^(\s*)(\w+)\s*=\s*\[\]/gm, '$1const $2: unknown[] = []');
    result = result.replace(/^(\s*)(\w+)\s*=\s*\{\}/gm, '$1const $2: Record<string, unknown> = {}');
    result = result.replace(/^(\s*)(\w+)\s*=\s*"([^"]*)"/gm, '$1const $2: string = "$3"');
    result = result.replace(/^(\s*)(\w+)\s*=\s*'([^']*)'/gm, "$1const $2: string = '$3'");
    result = result.replace(/^(\s*)(\w+)\s*=\s*(\d+)/gm, '$1const $2: number = $3');
    result = result.replace(/^(\s*)(\w+)\s*=\s*(true|false)/gm, '$1const $2: boolean = $3');

    return result;
  }

  /**
   * async/await 처리
   */
  private handleAsyncAwait(code: string): string {
    let result = code;

    // async def → async function
    result = result.replace(/async\s+function\s+(\w+)/g, 'async function $1');

    // await 추가 (IO 작업에 대해)
    const awaitPatterns = ['fetch', 'axios', 'fs.readFile', 'fs.writeFile', 'fs.open'];

    for (const pattern of awaitPatterns) {
      const regex = new RegExp(`(?<!await\\s)(${pattern}\\([^)]*\\))`, 'g');
      result = result.replace(regex, 'await $1');
    }

    return result;
  }

  /**
   * 코드 정리
   */
  private cleanupCode(code: string): string {
    let result = code;

    // 연속된 빈 줄 제거
    result = result.replace(/\n{3,}/g, '\n\n');

    // 불필요한 세미콜론 제거 (선택적)
    // result = result.replace(/;;+/g, ';');

    // 세미콜론 추가 (문장 끝)
    result = result.replace(/^([^{};/\n]+)$/gm, (match) => {
      if (match.trim() && !match.trim().startsWith('//')) {
        return match + ';';
      }
      return match;
    });

    return result;
  }

  /**
   * 파일 헤더 추가
   */
  private addFileHeader(fileName: string, code: string): string {
    const header = `/**
 * ${fileName.replace('.py', '.ts')}
 * Auto-converted from Python to TypeScript
 * Generated by NCO Web Downloader Code Converter
 *
 * WARNING: This is an auto-generated file.
 * Manual review and testing is recommended.
 */

`;
    return header + code;
  }

  /**
   * 줄 번호 계산
   */
  private getLineNumber(code: string, index: number): number {
    return code.substring(0, index).split('\n').length;
  }

  /**
   * 라이브러리 매핑 조회
   */
  getLibraryMappings(): LibraryMapping[] {
    return LIBRARY_MAPPINGS;
  }
}

/**
 * 변환기 인스턴스 생성
 */
export function createCodeConverter(): PythonToTypeScriptConverter {
  return new PythonToTypeScriptConverter();
}

/**
 * 단일 파일 변환 헬퍼
 */
export function convertPythonFile(code: string, fileName: string): CodeConversionResult {
  const converter = new PythonToTypeScriptConverter();
  return converter.convert(code, fileName);
}
