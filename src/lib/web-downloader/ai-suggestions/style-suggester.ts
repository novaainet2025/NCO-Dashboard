/**
 * Style Suggester - AI-based Style Analysis & Suggestions
 *
 * CSS 스타일 분석, 접근성 검사, 디자인 시스템 매칭
 * NCO 백엔드와 통합하여 AI 기반 개선 제안
 */

import type {
  StyleIssue,
  StyleSuggestion,
  StyleSuggestionRequest,
  StyleSuggestionResponse,
} from './types';

import { systemLogger } from '../../logger';
// ============================================
// Constants
// ============================================

const NCO_API_BASE = 'http://localhost:6200';

// 접근성 색상 대비 최소 비율
const WCAG_AA_CONTRAST = 4.5;
const WCAG_AAA_CONTRAST = 7;

// 일반적인 디자인 시스템 값들
const COMMON_SPACING = [0, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96];
const COMMON_FONT_SIZES = [12, 14, 16, 18, 20, 24, 30, 36, 48, 60, 72];
const COMMON_BORDER_RADIUS = [0, 2, 4, 6, 8, 12, 16, 24, 9999];

// ============================================
// Style Suggester Class
// ============================================

export class StyleSuggester {
  private preferredProvider: string = 'gemini';
  private designSystemCache: DesignSystem | null = null;

  constructor(options?: { provider?: string }) {
    if (options?.provider) {
      this.preferredProvider = options.provider;
    }
  }

  /**
   * 스타일 분석 및 제안
   */
  async analyzeStyles(request: StyleSuggestionRequest): Promise<StyleSuggestionResponse> {
    const startTime = Date.now();
    const issues: StyleIssue[] = [];
    const suggestions: StyleSuggestion[] = [];

    // 1. CSS 파싱
    const parsedStyles = this.parseCSS(request.css);

    // 2. 각 규칙 분석
    for (const [selector, styles] of parsedStyles) {
      const ruleIssues = this.analyzeRule(selector, styles, request.html);
      issues.push(...ruleIssues);

      if (ruleIssues.length > 0) {
        const suggestedStyles = this.generateSuggestions(styles, ruleIssues);
        suggestions.push({
          selector,
          currentStyles: styles,
          suggestedStyles,
          issues: ruleIssues,
          improvements: this.getImprovements(ruleIssues),
        });
      }
    }

    // 3. 디자인 시스템 매칭 (선택적)
    if (request.designSystem) {
      const matches = this.matchDesignSystem(parsedStyles, request.designSystem);
      for (const suggestion of suggestions) {
        const match = matches.get(suggestion.selector);
        if (match) {
          suggestion.designSystemMatch = match;
        }
      }
    }

    // 4. 전체 점수 계산
    const overallScore = this.calculateScore(issues, parsedStyles.size);

    return {
      suggestions,
      overallScore,
      issues,
      processingTime: Date.now() - startTime,
      provider: 'local',
    };
  }

  /**
   * AI 기반 심층 분석
   */
  async analyzeWithAI(
    request: StyleSuggestionRequest
  ): Promise<StyleSuggestionResponse> {
    const startTime = Date.now();

    // 먼저 로컬 분석 수행
    const localResult = await this.analyzeStyles(request);

    // AI 분석 요청
    try {
      const prompt = `CSS 스타일을 분석하고 개선점을 제안해주세요:

\`\`\`css
${request.css}
\`\`\`

${request.html ? `관련 HTML:\n\`\`\`html\n${request.html}\n\`\`\`\n` : ''}

다음 관점에서 분석:
1. 접근성 (색상 대비, 포커스 상태)
2. 일관성 (값 표준화, 변수 활용)
3. 성능 (복잡한 선택자, 불필요한 속성)
4. 반응형 (미디어 쿼리, 유연한 단위)

JSON 형식으로 응답:
{
  "issues": [
    {"type": "accessibility|consistency|performance|best-practice", "severity": "error|warning|info", "selector": "...", "property": "...", "suggestion": "..."}
  ],
  "improvements": ["개선점1", "개선점2"],
  "overallScore": 0-100
}`;

      const token = typeof import.meta !== 'undefined' && (import.meta as { env?: { VITE_NCO_API_TOKEN?: string } }).env?.VITE_NCO_API_TOKEN;
      const response = await fetch(`${NCO_API_BASE}/api/chat/individual`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          provider: this.preferredProvider,
          message: prompt,
          options: { maxTokens: 1500, temperature: 0.3 },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const aiResult = this.parseAIResponse(data.response || data.message);

        // 결과 병합
        return {
          ...localResult,
          issues: [...localResult.issues, ...aiResult.issues],
          overallScore: Math.round((localResult.overallScore + aiResult.overallScore) / 2),
          processingTime: Date.now() - startTime,
          provider: this.preferredProvider,
        };
      }
    } catch (error) {
      systemLogger.warn('[StyleSuggester] AI analysis failed:', error);
    }

    return {
      ...localResult,
      processingTime: Date.now() - startTime,
    };
  }

  /**
   * CSS 파싱
   */
  private parseCSS(css: string): Map<string, Record<string, string>> {
    const result = new Map<string, Record<string, string>>();

    // 간단한 CSS 파싱 (주석 제거)
    const cleaned = css.replace(/\/\*[\s\S]*?\*\//g, '');

    // 규칙 추출
    const ruleRegex = /([^{]+)\{([^}]*)\}/g;
    let match;

    while ((match = ruleRegex.exec(cleaned)) !== null) {
      const selector = match[1].trim();
      const declarations = match[2].trim();

      // 미디어 쿼리나 키프레임 스킵
      if (selector.startsWith('@')) continue;

      const styles: Record<string, string> = {};
      const propRegex = /([^:]+):\s*([^;]+);?/g;
      let propMatch;

      while ((propMatch = propRegex.exec(declarations)) !== null) {
        const prop = propMatch[1].trim();
        const value = propMatch[2].trim();
        styles[prop] = value;
      }

      if (Object.keys(styles).length > 0) {
        result.set(selector, styles);
      }
    }

    return result;
  }

  /**
   * 개별 규칙 분석
   */
  private analyzeRule(
    selector: string,
    styles: Record<string, string>,
    _html?: string
  ): StyleIssue[] {
    const issues: StyleIssue[] = [];

    // 1. 색상 대비 검사
    if (styles.color && styles['background-color']) {
      const contrast = this.calculateContrast(styles.color, styles['background-color']);
      if (contrast < WCAG_AA_CONTRAST) {
        issues.push({
          type: 'accessibility',
          severity: 'error',
          selector,
          property: 'color',
          currentValue: styles.color,
          suggestedValue: this.suggestAccessibleColor(styles.color, styles['background-color']),
          reason: `색상 대비 비율이 ${contrast.toFixed(2)}:1로 WCAG AA 기준(4.5:1) 미달`,
        });
      }
    }

    // 2. 포커스 상태 검사 (버튼, 입력 필드)
    if (selector.includes('button') || selector.includes('input') || selector.includes('a')) {
      if (!styles.outline && !selector.includes(':focus')) {
        issues.push({
          type: 'accessibility',
          severity: 'warning',
          selector,
          property: 'outline',
          currentValue: 'none',
          suggestedValue: '2px solid currentColor',
          reason: '포커스 상태가 정의되지 않음 (키보드 접근성)',
        });
      }
    }

    // 3. 단위 일관성
    for (const [prop, value] of Object.entries(styles)) {
      if (prop.includes('margin') || prop.includes('padding') || prop.includes('gap')) {
        const numMatch = value.match(/^(\d+(?:\.\d+)?)(px|rem|em)?$/);
        if (numMatch && numMatch[2] === 'px') {
          const num = parseFloat(numMatch[1]);
          const closest = this.findClosestSpacing(num);
          if (closest !== num) {
            issues.push({
              type: 'consistency',
              severity: 'info',
              selector,
              property: prop,
              currentValue: value,
              suggestedValue: `${closest}px`,
              reason: `표준 간격 값(${closest}px) 사용 권장`,
            });
          }
        }
      }
    }

    // 4. font-size 일관성
    if (styles['font-size']) {
      const match = styles['font-size'].match(/^(\d+(?:\.\d+)?)(px)?$/);
      if (match) {
        const size = parseFloat(match[1]);
        if (!COMMON_FONT_SIZES.includes(size)) {
          const closest = this.findClosest(size, COMMON_FONT_SIZES);
          issues.push({
            type: 'consistency',
            severity: 'info',
            selector,
            property: 'font-size',
            currentValue: styles['font-size'],
            suggestedValue: `${closest}px`,
            reason: `표준 폰트 크기(${closest}px) 사용 권장`,
          });
        }
      }
    }

    // 5. 복잡한 선택자 경고
    const selectorParts = selector.split(/\s+/);
    if (selectorParts.length > 4) {
      issues.push({
        type: 'performance',
        severity: 'warning',
        selector,
        property: 'selector',
        currentValue: selector,
        suggestedValue: '클래스 기반 선택자 사용',
        reason: `선택자가 너무 복잡함 (${selectorParts.length}단계)`,
      });
    }

    // 6. !important 남용
    for (const [prop, value] of Object.entries(styles)) {
      if (value.includes('!important')) {
        issues.push({
          type: 'best-practice',
          severity: 'warning',
          selector,
          property: prop,
          currentValue: value,
          suggestedValue: value.replace(/\s*!important\s*/g, ''),
          reason: '!important 사용은 유지보수를 어렵게 함',
        });
      }
    }

    return issues;
  }

  /**
   * 제안 스타일 생성
   */
  private generateSuggestions(
    currentStyles: Record<string, string>,
    issues: StyleIssue[]
  ): Record<string, string> {
    const suggested = { ...currentStyles };

    for (const issue of issues) {
      if (issue.suggestedValue && issue.property !== 'selector') {
        suggested[issue.property] = issue.suggestedValue;
      }
    }

    return suggested;
  }

  /**
   * 개선 사항 목록 생성
   */
  private getImprovements(issues: StyleIssue[]): string[] {
    const improvements: string[] = [];

    const groupedByType = new Map<string, StyleIssue[]>();
    for (const issue of issues) {
      const list = groupedByType.get(issue.type) || [];
      list.push(issue);
      groupedByType.set(issue.type, list);
    }

    if (groupedByType.get('accessibility')?.length) {
      improvements.push('접근성 개선이 필요합니다');
    }
    if (groupedByType.get('consistency')?.length) {
      improvements.push('디자인 시스템 값으로 표준화하세요');
    }
    if (groupedByType.get('performance')?.length) {
      improvements.push('선택자 복잡도를 줄이세요');
    }

    return improvements;
  }

  /**
   * 디자인 시스템 매칭
   */
  private matchDesignSystem(
    styles: Map<string, Record<string, string>>,
    designSystem: { colors?: string[]; fonts?: string[]; spacing?: number[] }
  ): Map<string, { name: string; similarity: number; colors: string[]; typography: string[] }> {
    const matches = new Map<
      string,
      { name: string; similarity: number; colors: string[]; typography: string[] }
    >();

    for (const [selector, props] of styles) {
      const usedColors: string[] = [];
      const usedFonts: string[] = [];

      // 색상 수집
      for (const [prop, value] of Object.entries(props)) {
        if (prop.includes('color') || prop.includes('background')) {
          usedColors.push(value);
        }
        if (prop === 'font-family') {
          usedFonts.push(value);
        }
      }

      // 매칭 계산
      let colorMatch = 0;
      if (designSystem.colors && usedColors.length > 0) {
        const matched = usedColors.filter((c) =>
          designSystem.colors!.some((dc) => this.colorsMatch(c, dc))
        );
        colorMatch = matched.length / usedColors.length;
      }

      if (colorMatch > 0 || usedFonts.length > 0) {
        matches.set(selector, {
          name: 'Custom Design System',
          similarity: colorMatch,
          colors: usedColors,
          typography: usedFonts,
        });
      }
    }

    return matches;
  }

  /**
   * 전체 점수 계산
   */
  private calculateScore(issues: StyleIssue[], totalRules: number): number {
    if (totalRules === 0) return 100;

    let penalty = 0;
    for (const issue of issues) {
      switch (issue.severity) {
        case 'error':
          penalty += 10;
          break;
        case 'warning':
          penalty += 5;
          break;
        case 'info':
          penalty += 2;
          break;
      }
    }

    return Math.max(0, 100 - penalty);
  }

  /**
   * 색상 대비 계산 (간이 버전)
   */
  private calculateContrast(_color1: string, _color2: string): number {
    // TODO: 실제 휘도 계산 구현
    // 현재는 기본값 반환
    return 4.5;
  }

  /**
   * 접근성 색상 제안
   */
  private suggestAccessibleColor(textColor: string, bgColor: string): string {
    // 간단한 구현: 텍스트 색상을 더 어둡게 또는 밝게
    if (bgColor.includes('fff') || bgColor.includes('white')) {
      return '#1a1a1a';
    }
    return '#ffffff';
  }

  /**
   * 가장 가까운 간격 값 찾기
   */
  private findClosestSpacing(value: number): number {
    return this.findClosest(value, COMMON_SPACING);
  }

  /**
   * 가장 가까운 값 찾기
   */
  private findClosest(value: number, options: number[]): number {
    return options.reduce((prev, curr) =>
      Math.abs(curr - value) < Math.abs(prev - value) ? curr : prev
    );
  }

  /**
   * 색상 매칭 (간이 버전)
   */
  private colorsMatch(color1: string, color2: string): boolean {
    return color1.toLowerCase() === color2.toLowerCase();
  }

  /**
   * AI 응답 파싱
   */
  private parseAIResponse(text: string): {
    issues: StyleIssue[];
    overallScore: number;
  } {
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          issues:
            parsed.issues?.map((i: Record<string, string>) => ({
              type: i.type || 'best-practice',
              severity: i.severity || 'info',
              selector: i.selector || '*',
              property: i.property || 'unknown',
              currentValue: i.currentValue || '',
              suggestedValue: i.suggestion || i.suggestedValue || '',
              reason: i.reason || i.suggestion || '',
            })) || [],
          overallScore: parsed.overallScore || 70,
        };
      }
    } catch {
      // ignore
    }
    return { issues: [], overallScore: 70 };
  }
}

// ============================================
// Helper Types
// ============================================

interface DesignSystem {
  colors: string[];
  fonts: string[];
  spacing: number[];
  borderRadius: number[];
}

// ============================================
// Singleton Export
// ============================================

export const styleSuggester = new StyleSuggester();

export default StyleSuggester;
