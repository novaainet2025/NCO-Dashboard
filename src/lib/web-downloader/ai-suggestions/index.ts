/**
import { Component } from 'lucide-react';

 * AI Suggestions Module
 *
 * AI 기반 컴포넌트 매칭, 스타일 분석, 자동 채우기 기능
 * NCO 백엔드 (localhost:6200) 통합
 */

// Types
export * from './types';

// Component Suggester
export {
  ComponentSuggester,
  componentSuggester,
  default as ComponentSuggesterClass,
} from './component-suggester';

// Style Suggester
export {
  StyleSuggester,
  styleSuggester,
  default as StyleSuggesterClass,
} from './style-suggester';

// Auto-Fill
export {
  AutoFiller,
  autoFiller,
  quickTextFill,
  quickImageFill,
  quickAvatarFill,
  quickIconFill,
  default as AutoFillerClass,
} from './auto-fill';

// ============================================
// Unified AI Suggestion Service
// ============================================

import { componentSuggester } from './component-suggester';
import { styleSuggester } from './style-suggester';
import { autoFiller } from './auto-fill';
import type {
  ComponentSuggestionRequest,
  ComponentSuggestionResponse,
  StyleSuggestionRequest,
  StyleSuggestionResponse,
  AutoFillRequest,
  AutoFillResponse,
} from './types';

export interface AISuggestionService {
  /**
   * 컴포넌트 매칭 제안
   */
  suggestComponents(request: ComponentSuggestionRequest): Promise<ComponentSuggestionResponse>;

  /**
   * 스타일 분석 및 제안
   */
  analyzeStyles(request: StyleSuggestionRequest): Promise<StyleSuggestionResponse>;

  /**
   * AI 기반 심층 스타일 분석
   */
  analyzeStylesWithAI(request: StyleSuggestionRequest): Promise<StyleSuggestionResponse>;

  /**
   * 자동 채우기
   */
  autoFill(request: AutoFillRequest): Promise<AutoFillResponse>;

  /**
   * AI 기반 자동 채우기
   */
  autoFillWithAI(request: AutoFillRequest): Promise<AutoFillResponse>;

  /**
   * 통합 제안 (컴포넌트 + 스타일)
   */
  getUnifiedSuggestions(html: string, css?: string): Promise<{
    components: ComponentSuggestionResponse;
    styles: StyleSuggestionResponse;
  }>;
}

/**
 * 통합 AI 제안 서비스
 */
export const aiSuggestionService: AISuggestionService = {
  async suggestComponents(request) {
    return componentSuggester.suggestComponents(request);
  },

  async analyzeStyles(request) {
    return styleSuggester.analyzeStyles(request);
  },

  async analyzeStylesWithAI(request) {
    return styleSuggester.analyzeWithAI(request);
  },

  async autoFill(request) {
    return autoFiller.autoFill(request);
  },

  async autoFillWithAI(request) {
    return autoFiller.autoFillWithAI(request);
  },

  async getUnifiedSuggestions(html, css) {
    const [components, styles] = await Promise.all([
      componentSuggester.suggestComponents({ html, css }),
      css ? styleSuggester.analyzeStyles({ css, html }) : Promise.resolve({
        suggestions: [],
        overallScore: 100,
        issues: [],
        processingTime: 0,
        provider: 'local',
      }),
    ]);

    return { components, styles };
  },
};

export default aiSuggestionService;
