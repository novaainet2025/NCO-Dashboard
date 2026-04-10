#!/usr/bin/env tsx
/**
 * Framer → Next.js 마이그레이션 에러 자동 수정 스크립트
 * 
 * 주요 기능:
 * 1. CSS 중괄호 불균형 수정
 * 2. HTML 주석 → JSX 주석 변환
 * 3. HTML 속성 → JSX 속성 변환
 * 4. 스타일 문자열 → 객체 변환
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { glob } from 'glob';
import postcss from 'postcss';
import safeParser from 'postcss-safe-parser';

interface FixStats {
  filesFixed: number;
  cssBalanceFixed: number;
  commentsConverted: number;
  attributesConverted: number;
  stylesConverted: number;
  errors: string[];
}

class FramerMigrationFixer {
  private stats: FixStats = {
    filesFixed: 0,
    cssBalanceFixed: 0,
    commentsConverted: 0,
    attributesConverted: 0,
    stylesConverted: 0,
    errors: []
  };

  /**
   * CSS 중괄호 불균형 수정
   */
  async fixCSSBalance(filePath: string): Promise<string> {
    try {
      const content = readFileSync(filePath, 'utf-8');
      
      // PostCSS로 파싱하여 자동 수정
      const result = await postcss().process(content, {
        parser: safeParser,
        from: filePath
      });
      
      // 변경사항이 있으면 카운트
      if (result.css !== content) {
        this.stats.cssBalanceFixed++;
      }
      
      return result.css;
    } catch (error) {
      // PostCSS 실패 시 수동 검증 및 수정
      return this.manualFixCSSBalance(filePath);
    }
  }

  /**
   * 수동 CSS 중괄호 균형 수정
   */
  private manualFixCSSBalance(filePath: string): string {
    const content = readFileSync(filePath, 'utf-8');
    const lines = content.split('\n');
    const fixedLines: string[] = [];
    let openBraces = 0;
    let closeBraces = 0;
    let fixed = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const openCount = (line.match(/{/g) || []).length;
      const closeCount = (line.match(/}/g) || []).length;
      
      const prevOpen = openBraces;
      const prevClose = closeBraces;
      
      openBraces += openCount;
      closeBraces += closeCount;
      
      // 불균형 감지: 닫는 중괄호가 열린 중괄호보다 많으면 해당 라인 제거
      if (prevOpen < prevClose && closeCount > 0) {
        // 불필요한 닫는 중괄호 라인 건너뛰기
        fixed = true;
        continue;
      }
      
      fixedLines.push(line);
    }
    
    if (fixed) {
      this.stats.cssBalanceFixed++;
    }
    
    return fixedLines.join('\n');
  }

  /**
   * HTML 주석 → JSX 주석 변환
   */
  convertHTMLComments(content: string): string {
    let converted = content;
    let count = 0;
    
    // HTML 주석을 JSX 주석으로 변환
    converted = content.replace(
      /<!--\s*([\s\S]*?)\s*-->/g,
      (match, comment) => {
        count++;
        
        // 조건부 주석 제거 (IE 등)
        if (comment.includes('[if') || comment.includes('[endif]')) {
          return '';
        }
        
        // 여러 줄 주석을 단일 라인으로 변환
        const jsxComment = comment
          .split('\n')
          .map((line: string) => line.trim())
          .filter((line: string) => line.length > 0)
          .join(' ');
        
        return `{/* ${jsxComment} */}`;
      }
    );
    
    if (count > 0) {
      this.stats.commentsConverted += count;
    }
    
    return converted;
  }

  /**
   * HTML 속성 → JSX 속성 변환
   */
  convertHTMLAttributes(content: string): string {
    const attributeMap: Record<string, string> = {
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
    
    let converted = content;
    let count = 0;
    
    for (const [htmlAttr, jsxAttr] of Object.entries(attributeMap)) {
      const regex = new RegExp(`\\b${htmlAttr}=`, 'g');
      const matches = converted.match(regex);
      if (matches) {
        count += matches.length;
        converted = converted.replace(regex, `${jsxAttr}=`);
      }
    }
    
    if (count > 0) {
      this.stats.attributesConverted += count;
    }
    
    return converted;
  }

  /**
   * 스타일 문자열 → 객체 변환
   */
  convertStyleAttributes(content: string): string {
    let converted = content;
    let count = 0;
    
    converted = content.replace(
      /style="([^"]*)"/g,
      (match, styleString) => {
        count++;
        
        const styles = styleString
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
        
        // 객체를 JSX 표현식으로 변환
        const styleEntries = Object.entries(styles)
          .map(([key, value]) => `'${key}': '${value}'`)
          .join(', ');
        
        return `style={{${styleEntries}}}`;
      }
    );
    
    if (count > 0) {
      this.stats.stylesConverted += count;
    }
    
    return converted;
  }

  /**
   * 이벤트 핸들러 변환
   */
  convertEventHandlers(content: string): string {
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

  /**
   * TSX 파일 수정
   */
  async fixTSXFile(filePath: string): Promise<void> {
    try {
      let content = readFileSync(filePath, 'utf-8');
      const originalContent = content;
      
      // 변환 파이프라인
      content = this.convertHTMLComments(content);
      content = this.convertHTMLAttributes(content);
      content = this.convertStyleAttributes(content);
      content = this.convertEventHandlers(content);
      
      // 변경사항이 있으면 파일 저장
      if (content !== originalContent) {
        writeFileSync(filePath, content, 'utf-8');
        this.stats.filesFixed++;
      }
    } catch (error) {
      this.stats.errors.push(`TSX 수정 실패: ${filePath} - ${error}`);
    }
  }

  /**
   * CSS 파일 수정
   */
  async fixCSSFile(filePath: string): Promise<void> {
    try {
      const fixedContent = await this.fixCSSBalance(filePath);
      writeFileSync(filePath, fixedContent, 'utf-8');
      this.stats.filesFixed++;
    } catch (error) {
      this.stats.errors.push(`CSS 수정 실패: ${filePath} - ${error}`);
    }
  }

  /**
   * 디렉토리 내 모든 파일 수정
   */
  async fixDirectory(dirPath: string): Promise<void> {
    console.log(`🔧 마이그레이션 에러 수정 시작: ${dirPath}\n`);
    
    // CSS 파일 수정
    const cssFiles = glob.sync('**/*.css', { cwd: dirPath });
    console.log(`📄 CSS 파일 ${cssFiles.length}개 발견`);
    
    for (const file of cssFiles) {
      const filePath = join(dirPath, file);
      await this.fixCSSFile(filePath);
      console.log(`  ✅ ${file}`);
    }
    
    // TSX/JSX 파일 수정
    const tsxFiles = glob.sync('**/*.{tsx,jsx}', { cwd: dirPath });
    console.log(`\n📄 TSX/JSX 파일 ${tsxFiles.length}개 발견`);
    
    for (const file of tsxFiles) {
      const filePath = join(dirPath, file);
      await this.fixTSXFile(filePath);
      console.log(`  ✅ ${file}`);
    }
    
    // 리포트 출력
    this.printReport();
  }

  /**
   * 리포트 출력
   */
  private printReport(): void {
    console.log('\n' + '='.repeat(60));
    console.log('📊 수정 리포트');
    console.log('='.repeat(60));
    console.log(`수정된 파일: ${this.stats.filesFixed}개`);
    console.log(`CSS 중괄호 균형 수정: ${this.stats.cssBalanceFixed}개`);
    console.log(`주석 변환: ${this.stats.commentsConverted}개`);
    console.log(`속성 변환: ${this.stats.attributesConverted}개`);
    console.log(`스타일 변환: ${this.stats.stylesConverted}개`);
    
    if (this.stats.errors.length > 0) {
      console.log(`\n❌ 에러: ${this.stats.errors.length}개`);
      this.stats.errors.forEach(err => console.error(`  - ${err}`));
    } else {
      console.log('\n✅ 모든 파일이 성공적으로 수정되었습니다!');
    }
    
    console.log('='.repeat(60) + '\n');
  }
}

// CLI 실행
const main = async () => {
  const args = process.argv.slice(2);
  const targetDir = args[0] || './downloads/fizens-framer-ai-nextjs/app';
  
  if (!existsSync(targetDir)) {
    console.error(`❌ 디렉토리를 찾을 수 없습니다: ${targetDir}`);
    process.exit(1);
  }
  
  const fixer = new FramerMigrationFixer();
  await fixer.fixDirectory(targetDir);
};

if (require.main === module) {
  main().catch(console.error);
}

export { FramerMigrationFixer };
