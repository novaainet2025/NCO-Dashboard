/**
 * AI Design Generator
 *
 * Generates complete designs from natural language prompts using NCO AI
 * Supports: landing pages, forms, cards, navigation, dashboards, etc.
 */

import type { DesignElement, Fill, RGBAColor, TextStyle, SolidFill, DropShadow, Stroke } from '@/types/designer';
import { createDefaultElement } from '@/types/designer';

import { logger } from '../logger';
// ============================================================================
// Types
// ============================================================================

export interface AIDesignPrompt {
  prompt: string;
  style?: 'modern' | 'minimal' | 'playful' | 'corporate' | 'dark' | 'light';
  colorScheme?: string[];
  targetWidth?: number;
  targetHeight?: number;
}

export interface AIDesignResult {
  elements: DesignElement[];
  designSystem?: {
    colors: RGBAColor[];
    typography: TextStyle[];
    spacing: number[];
  };
  metadata?: {
    prompt: string;
    generatedAt: string;
    provider: string;
  };
}

export interface DesignTemplate {
  name: string;
  description: string;
  elements: Partial<DesignElement>[];
}

// ============================================================================
// Design Templates
// ============================================================================

// Helper to convert 0-255 color to 0-1 range
const c = (v: number) => v / 255;

// Helper to create a solid fill
const solidFill = (r: number, g: number, b: number, a = 1): SolidFill => ({
  type: 'solid',
  color: { r: c(r), g: c(g), b: c(b), a },
  opacity: 1,
  visible: true,
  blendMode: 'normal',
});

// Helper to create a drop shadow effect
const dropShadow = (r: number, g: number, b: number, a: number, x: number, y: number, blur: number, spread = 0): DropShadow => ({
  type: 'drop-shadow',
  color: { r: c(r), g: c(g), b: c(b), a },
  offsetX: x,
  offsetY: y,
  blur,
  spread,
  visible: true,
  blendMode: 'normal',
});

// Helper to create a stroke
const stroke = (r: number, g: number, b: number, a: number, width: number): Stroke => ({
  color: { r: c(r), g: c(g), b: c(b), a },
  width,
  opacity: 1,
  visible: true,
  align: 'inside',
  cap: 'none',
  join: 'miter',
  dashPattern: [],
  blendMode: 'normal',
});

// Helper to create text style (without color - use fills for text color)
const textStyle = (fontSize: number, fontWeight: number, textAlign: 'left' | 'center' | 'right' = 'left', lineHeight?: number): TextStyle => ({
  fontFamily: 'Inter',
  fontSize,
  fontWeight,
  fontStyle: 'normal',
  lineHeight: lineHeight || Math.round(fontSize * 1.4),
  letterSpacing: 0,
  textAlign,
  textVerticalAlign: 'top',
  textDecoration: 'none',
  textCase: 'original',
  paragraphSpacing: 0,
  paragraphIndent: 0,
});

const DESIGN_TEMPLATES: Record<string, DesignTemplate> = {
  'landing-hero': {
    name: 'Landing Hero',
    description: '랜딩 페이지 히어로 섹션',
    elements: [
      { type: 'frame', name: 'Hero Section', size: { width: 1440, height: 800 }, fills: [solidFill(17, 24, 39)] },
      { type: 'text', name: 'Headline', position: { x: 120, y: 280 }, textContent: '혁신적인 솔루션으로\n비즈니스를 성장시키세요', textStyle: textStyle(64, 700, 'left', 76), fills: [solidFill(255, 255, 255)] },
      { type: 'text', name: 'Subheadline', position: { x: 120, y: 460 }, textContent: '최신 기술과 AI를 활용한 스마트한 비즈니스 플랫폼', textStyle: textStyle(24, 400, 'left', 32), fills: [solidFill(156, 163, 175)] },
      { type: 'rectangle', name: 'CTA Button', position: { x: 120, y: 540 }, size: { width: 200, height: 56 }, fills: [solidFill(59, 130, 246)] },
      { type: 'text', name: 'CTA Text', position: { x: 152, y: 556 }, textContent: '시작하기 →', textStyle: textStyle(18, 600, 'center', 24), fills: [solidFill(255, 255, 255)] },
    ],
  },
  'login-form': {
    name: 'Login Form',
    description: '로그인 폼',
    elements: [
      { type: 'frame', name: 'Login Card', size: { width: 400, height: 500 }, fills: [solidFill(255, 255, 255)], effects: [dropShadow(0, 0, 0, 0.1, 0, 4, 24)] },
      { type: 'text', name: 'Title', position: { x: 40, y: 48 }, textContent: '로그인', textStyle: textStyle(28, 700, 'left', 36), fills: [solidFill(17, 24, 39)] },
      { type: 'text', name: 'Subtitle', position: { x: 40, y: 88 }, textContent: '계정에 로그인하세요', textStyle: textStyle(14, 400, 'left', 20), fills: [solidFill(107, 114, 128)] },
      { type: 'text', name: 'Email Label', position: { x: 40, y: 140 }, textContent: '이메일', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(55, 65, 81)] },
      { type: 'rectangle', name: 'Email Input', position: { x: 40, y: 164 }, size: { width: 320, height: 48 }, fills: [solidFill(249, 250, 251)], strokes: [stroke(209, 213, 219, 1, 1)] },
      { type: 'text', name: 'Password Label', position: { x: 40, y: 232 }, textContent: '비밀번호', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(55, 65, 81)] },
      { type: 'rectangle', name: 'Password Input', position: { x: 40, y: 256 }, size: { width: 320, height: 48 }, fills: [solidFill(249, 250, 251)], strokes: [stroke(209, 213, 219, 1, 1)] },
      { type: 'rectangle', name: 'Login Button', position: { x: 40, y: 340 }, size: { width: 320, height: 48 }, fills: [solidFill(59, 130, 246)] },
      { type: 'text', name: 'Login Button Text', position: { x: 160, y: 354 }, textContent: '로그인', textStyle: textStyle(16, 600, 'center', 24), fills: [solidFill(255, 255, 255)] },
      { type: 'text', name: 'Forgot Password', position: { x: 40, y: 410 }, textContent: '비밀번호를 잊으셨나요?', textStyle: textStyle(14, 400, 'left', 20), fills: [solidFill(59, 130, 246)] },
    ],
  },
  'navbar': {
    name: 'Navigation Bar',
    description: '상단 네비게이션 바',
    elements: [
      { type: 'frame', name: 'Navbar', size: { width: 1440, height: 72 }, fills: [solidFill(255, 255, 255)], effects: [dropShadow(0, 0, 0, 0.05, 0, 1, 3)] },
      { type: 'text', name: 'Logo', position: { x: 80, y: 22 }, textContent: 'Logo', textStyle: textStyle(24, 700, 'left', 32), fills: [solidFill(17, 24, 39)] },
      { type: 'text', name: 'Nav Item 1', position: { x: 600, y: 26 }, textContent: '제품', textStyle: textStyle(16, 500, 'center', 24), fills: [solidFill(55, 65, 81)] },
      { type: 'text', name: 'Nav Item 2', position: { x: 680, y: 26 }, textContent: '기능', textStyle: textStyle(16, 500, 'center', 24), fills: [solidFill(55, 65, 81)] },
      { type: 'text', name: 'Nav Item 3', position: { x: 760, y: 26 }, textContent: '가격', textStyle: textStyle(16, 500, 'center', 24), fills: [solidFill(55, 65, 81)] },
      { type: 'text', name: 'Nav Item 4', position: { x: 840, y: 26 }, textContent: '문의', textStyle: textStyle(16, 500, 'center', 24), fills: [solidFill(55, 65, 81)] },
      { type: 'rectangle', name: 'CTA', position: { x: 1240, y: 16 }, size: { width: 120, height: 40 }, fills: [solidFill(59, 130, 246)] },
      { type: 'text', name: 'CTA Text', position: { x: 1265, y: 26 }, textContent: '시작하기', textStyle: textStyle(14, 600, 'center', 20), fills: [solidFill(255, 255, 255)] },
    ],
  },
  'card': {
    name: 'Card',
    description: '기본 카드 컴포넌트',
    elements: [
      { type: 'frame', name: 'Card', size: { width: 320, height: 400 }, fills: [solidFill(255, 255, 255)], effects: [dropShadow(0, 0, 0, 0.08, 0, 4, 16)] },
      { type: 'rectangle', name: 'Image Placeholder', position: { x: 0, y: 0 }, size: { width: 320, height: 180 }, fills: [solidFill(229, 231, 235)] },
      { type: 'text', name: 'Title', position: { x: 20, y: 200 }, textContent: '카드 제목', textStyle: textStyle(20, 600, 'left', 28), fills: [solidFill(17, 24, 39)] },
      { type: 'text', name: 'Description', position: { x: 20, y: 232 }, size: { width: 280, height: 60 }, textContent: '카드 설명이 여기에 들어갑니다. 최대 3줄까지 표시됩니다.', textStyle: textStyle(14, 400, 'left', 20), fills: [solidFill(107, 114, 128)] },
      { type: 'rectangle', name: 'Button', position: { x: 20, y: 320 }, size: { width: 280, height: 44 }, fills: [solidFill(59, 130, 246)] },
      { type: 'text', name: 'Button Text', position: { x: 115, y: 332 }, textContent: '자세히 보기', textStyle: textStyle(14, 600, 'center', 20), fills: [solidFill(255, 255, 255)] },
    ],
  },
  'dashboard-stats': {
    name: 'Dashboard Stats',
    description: '대시보드 통계 카드 그리드',
    elements: [
      { type: 'frame', name: 'Stats Grid', size: { width: 1200, height: 140 }, fills: [solidFill(249, 250, 251)] },
      // Stat Card 1
      { type: 'rectangle', name: 'Stat Card 1', position: { x: 0, y: 0 }, size: { width: 280, height: 120 }, fills: [solidFill(255, 255, 255)], effects: [dropShadow(0, 0, 0, 0.05, 0, 1, 3)] },
      { type: 'text', name: 'Stat Label 1', position: { x: 20, y: 20 }, textContent: '총 사용자', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(107, 114, 128)] },
      { type: 'text', name: 'Stat Value 1', position: { x: 20, y: 50 }, textContent: '24,521', textStyle: textStyle(32, 700, 'left', 40), fills: [solidFill(17, 24, 39)] },
      { type: 'text', name: 'Stat Change 1', position: { x: 20, y: 92 }, textContent: '+12.5% ↑', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(16, 185, 129)] },
      // Stat Card 2
      { type: 'rectangle', name: 'Stat Card 2', position: { x: 300, y: 0 }, size: { width: 280, height: 120 }, fills: [solidFill(255, 255, 255)], effects: [dropShadow(0, 0, 0, 0.05, 0, 1, 3)] },
      { type: 'text', name: 'Stat Label 2', position: { x: 320, y: 20 }, textContent: '월간 매출', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(107, 114, 128)] },
      { type: 'text', name: 'Stat Value 2', position: { x: 320, y: 50 }, textContent: '₩125.4M', textStyle: textStyle(32, 700, 'left', 40), fills: [solidFill(17, 24, 39)] },
      { type: 'text', name: 'Stat Change 2', position: { x: 320, y: 92 }, textContent: '+8.2% ↑', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(16, 185, 129)] },
      // Stat Card 3
      { type: 'rectangle', name: 'Stat Card 3', position: { x: 600, y: 0 }, size: { width: 280, height: 120 }, fills: [solidFill(255, 255, 255)], effects: [dropShadow(0, 0, 0, 0.05, 0, 1, 3)] },
      { type: 'text', name: 'Stat Label 3', position: { x: 620, y: 20 }, textContent: '전환율', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(107, 114, 128)] },
      { type: 'text', name: 'Stat Value 3', position: { x: 620, y: 50 }, textContent: '3.24%', textStyle: textStyle(32, 700, 'left', 40), fills: [solidFill(17, 24, 39)] },
      { type: 'text', name: 'Stat Change 3', position: { x: 620, y: 92 }, textContent: '-2.1% ↓', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(239, 68, 68)] },
      // Stat Card 4
      { type: 'rectangle', name: 'Stat Card 4', position: { x: 900, y: 0 }, size: { width: 280, height: 120 }, fills: [solidFill(255, 255, 255)], effects: [dropShadow(0, 0, 0, 0.05, 0, 1, 3)] },
      { type: 'text', name: 'Stat Label 4', position: { x: 920, y: 20 }, textContent: '활성 세션', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(107, 114, 128)] },
      { type: 'text', name: 'Stat Value 4', position: { x: 920, y: 50 }, textContent: '1,429', textStyle: textStyle(32, 700, 'left', 40), fills: [solidFill(17, 24, 39)] },
      { type: 'text', name: 'Stat Change 4', position: { x: 920, y: 92 }, textContent: '+5.7% ↑', textStyle: textStyle(14, 500, 'left', 20), fills: [solidFill(16, 185, 129)] },
    ],
  },
};

// ============================================================================
// AI Design Generator Class
// ============================================================================

export class AIDesignGenerator {
  private generateId(): string {
    return `el_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate design elements from a natural language prompt
   */
  async generateFromPrompt(request: AIDesignPrompt): Promise<AIDesignResult> {
    const { prompt, style = 'modern', colorScheme, targetWidth = 1440, targetHeight = 900 } = request;

    // Analyze prompt to determine design type
    const designType = this.analyzePrompt(prompt);

    // Get base template if available
    const template = DESIGN_TEMPLATES[designType];

    if (template) {
      // Use template as base and customize with AI
      const elements = await this.customizeTemplate(template, prompt, style, colorScheme);
      return {
        elements,
        metadata: {
          prompt,
          generatedAt: new Date().toISOString(),
          provider: 'nco-ai-design',
        },
      };
    }

    // Generate from scratch using NCO AI
    try {
      const aiResponse = await this.callNCOAI(prompt, style, targetWidth, targetHeight);
      return {
        elements: aiResponse.elements,
        designSystem: aiResponse.designSystem,
        metadata: {
          prompt,
          generatedAt: new Date().toISOString(),
          provider: 'nco-ai',
        },
      };
    } catch (error) {
      // Fallback to basic generation
      return this.generateBasicDesign(prompt, targetWidth, targetHeight);
    }
  }

  /**
   * Analyze prompt to determine design type
   */
  private analyzePrompt(prompt: string): string {
    const lowercasePrompt = prompt.toLowerCase();

    if (lowercasePrompt.includes('로그인') || lowercasePrompt.includes('login')) {
      return 'login-form';
    }
    if (lowercasePrompt.includes('랜딩') || lowercasePrompt.includes('hero') || lowercasePrompt.includes('landing')) {
      return 'landing-hero';
    }
    if (lowercasePrompt.includes('네비') || lowercasePrompt.includes('nav') || lowercasePrompt.includes('메뉴')) {
      return 'navbar';
    }
    if (lowercasePrompt.includes('카드') || lowercasePrompt.includes('card')) {
      return 'card';
    }
    if (lowercasePrompt.includes('대시보드') || lowercasePrompt.includes('dashboard') || lowercasePrompt.includes('통계')) {
      return 'dashboard-stats';
    }

    return 'custom';
  }

  /**
   * Customize template with AI modifications
   */
  private async customizeTemplate(
    template: DesignTemplate,
    prompt: string,
    style: string,
    colorScheme?: string[]
  ): Promise<DesignElement[]> {
    const elements: DesignElement[] = [];

    // Apply style modifications
    const styleColors = this.getStyleColors(style);

    for (const templateElement of template.elements) {
      const element = createDefaultElement(templateElement.type || 'rectangle', templateElement.position || { x: 0, y: 0 });

      // Apply template properties
      Object.assign(element, {
        ...templateElement,
        id: this.generateId(),
      });

      // Apply style colors
      if (element.fills.length > 0 && element.fills[0].type === 'solid') {
        if (element.name?.includes('Button') || element.name?.includes('CTA')) {
          element.fills[0].color = styleColors.primary;
        }
      }

      // Apply custom color scheme if provided
      if (colorScheme && colorScheme.length > 0) {
        // Override with custom colors
      }

      elements.push(element);
    }

    return elements;
  }

  /**
   * Get style-specific colors (values in 0-1 range)
   */
  private getStyleColors(style: string): { primary: RGBAColor; secondary: RGBAColor; background: RGBAColor; text: RGBAColor } {
    switch (style) {
      case 'modern':
        return {
          primary: { r: c(59), g: c(130), b: c(246), a: 1 },
          secondary: { r: c(147), g: c(51), b: c(234), a: 1 },
          background: { r: 1, g: 1, b: 1, a: 1 },
          text: { r: c(17), g: c(24), b: c(39), a: 1 },
        };
      case 'dark':
        return {
          primary: { r: c(99), g: c(102), b: c(241), a: 1 },
          secondary: { r: c(236), g: c(72), b: c(153), a: 1 },
          background: { r: c(17), g: c(24), b: c(39), a: 1 },
          text: { r: 1, g: 1, b: 1, a: 1 },
        };
      case 'minimal':
        return {
          primary: { r: 0, g: 0, b: 0, a: 1 },
          secondary: { r: c(107), g: c(114), b: c(128), a: 1 },
          background: { r: 1, g: 1, b: 1, a: 1 },
          text: { r: 0, g: 0, b: 0, a: 1 },
        };
      case 'playful':
        return {
          primary: { r: c(236), g: c(72), b: c(153), a: 1 },
          secondary: { r: c(245), g: c(158), b: c(11), a: 1 },
          background: { r: c(254), g: c(243), b: c(199), a: 1 },
          text: { r: c(55), g: c(65), b: c(81), a: 1 },
        };
      case 'corporate':
        return {
          primary: { r: c(30), g: c(64), b: c(175), a: 1 },
          secondary: { r: c(14), g: c(165), b: c(233), a: 1 },
          background: { r: c(248), g: c(250), b: c(252), a: 1 },
          text: { r: c(15), g: c(23), b: c(42), a: 1 },
        };
      default:
        return {
          primary: { r: c(59), g: c(130), b: c(246), a: 1 },
          secondary: { r: c(147), g: c(51), b: c(234), a: 1 },
          background: { r: 1, g: 1, b: 1, a: 1 },
          text: { r: c(17), g: c(24), b: c(39), a: 1 },
        };
    }
  }

  /**
   * Call NCO AI for design generation with multi-provider fallback
   */
  private async callNCOAI(
    prompt: string,
    style: string,
    width: number,
    height: number
  ): Promise<AIDesignResult> {
    const systemPrompt = `You are an expert UI/UX designer. Generate a complete design specification in JSON format.
The design should be ${style} style, optimized for ${width}x${height} canvas.
Return a JSON object with "elements" array containing design elements with these properties:
- type: 'frame' | 'rectangle' | 'ellipse' | 'text' | 'line'
- name: descriptive name
- position: { x, y }
- size: { width, height }
- fills: [{ type: 'solid', color: { r, g, b, a }, visible: true, opacity: 1, blendMode: 'normal' }]
- textContent: (for text elements)
- textStyle: { fontFamily, fontSize, fontWeight, textAlign, lineHeight, fontStyle, letterSpacing, textVerticalAlign, textDecoration, textCase, paragraphSpacing, paragraphIndent }

Important: All color values (r, g, b, a) should be in 0-1 range, not 0-255.`;

    // Try multiple providers with fallback
    const providers = ['gemini', 'claude-code', 'ollama'] as const;

    for (const provider of providers) {
      try {
        const response = await fetch('/api/chat/individual', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider,
            message: `${systemPrompt}\n\nDesign: ${prompt}`,
            workspaceId: 'NCO-Dashboard',
          }),
        });

        if (!response.ok) {
          logger.warn(`[AIDesignGenerator] ${provider} returned HTTP ${response.status}, trying next...`);
          continue;
        }

        const data = await response.json();
        const content = data.response || data.content || data.message || '';

        // Parse AI response
        const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/) ||
                          content.match(/\{[\s\S]*"elements"[\s\S]*\}/);

        if (jsonMatch) {
          const jsonStr = jsonMatch[1] || jsonMatch[0];
          const parsed = JSON.parse(jsonStr);
          const elements = this.normalizeAIElements(parsed.elements || []);

          if (elements.length > 0) {
            logger.info(`[AIDesignGenerator] Successfully generated ${elements.length} elements via ${provider}`);
            return {
              elements,
              designSystem: parsed.designSystem,
              metadata: {
                prompt,
                generatedAt: new Date().toISOString(),
                provider,
              },
            };
          }
        }
      } catch (error) {
        logger.warn(`[AIDesignGenerator] ${provider} failed:`, error);
      }
    }

    logger.error('[AIDesignGenerator] All providers failed');
    return { elements: [] };
  }

  /**
   * Normalize AI-generated elements
   */
  private normalizeAIElements(elements: unknown[]): DesignElement[] {
    return elements.map((el: unknown) => {
      const element = el as Record<string, unknown>;
      const pos = (element.position as { x: number; y: number }) || { x: 0, y: 0 };
      const base = createDefaultElement((element.type as DesignElement['type']) || 'rectangle', pos);

      return {
        ...base,
        id: this.generateId(),
        name: (element.name as string) || base.name,
        position: (element.position as { x: number; y: number }) || base.position,
        size: (element.size as { width: number; height: number }) || base.size,
        fills: (element.fills as Fill[]) || base.fills,
        textContent: element.textContent as string | undefined,
        textStyle: element.textStyle as TextStyle | undefined,
      };
    });
  }

  /**
   * Generate basic design fallback
   */
  private generateBasicDesign(prompt: string, width: number, height: number): AIDesignResult {
    const elements: DesignElement[] = [];

    // Create frame
    const frame = createDefaultElement('frame', { x: 0, y: 0 });
    frame.id = this.generateId();
    frame.name = 'Frame';
    frame.size = { width, height };
    frame.fills = [solidFill(255, 255, 255)];
    elements.push(frame);

    // Create title text
    const title = createDefaultElement('text', { x: 40, y: 40 });
    title.id = this.generateId();
    title.name = 'Title';
    title.textContent = prompt.slice(0, 50);
    title.textStyle = textStyle(32, 700, 'left', 40);
    title.fills = [solidFill(17, 24, 39)];
    elements.push(title);

    return {
      elements,
      metadata: {
        prompt,
        generatedAt: new Date().toISOString(),
        provider: 'fallback',
      },
    };
  }

  /**
   * Get available templates
   */
  getTemplates(): DesignTemplate[] {
    return Object.values(DESIGN_TEMPLATES);
  }

  /**
   * Apply template to canvas
   */
  applyTemplate(templateName: string): DesignElement[] {
    const template = DESIGN_TEMPLATES[templateName];
    if (!template) return [];

    return template.elements.map((el) => ({
      ...createDefaultElement(el.type || 'rectangle', el.position || { x: 0, y: 0 }),
      ...el,
      id: this.generateId(),
    }));
  }
}

// ============================================================================
// Export singleton instance
// ============================================================================

export const aiDesignGenerator = new AIDesignGenerator();
