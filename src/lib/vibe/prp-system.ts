/**
 * PRP (Product Requirements Prompt) System
 * Based on context-engineering-intro pattern by coleam00
 *
 * Generates comprehensive blueprint prompts that guide AI to produce
 * higher quality code by providing structured requirements.
 *
 * PRP flow:
 *   User prompt → analyzeIntent() → selectTemplate() → generatePRP() → Enhanced prompt
 *
 * Templates cover: landing pages, dashboards, e-commerce, portfolios, SaaS apps,
 * admin panels, and custom apps.
 */

// ============================================================================
// Types
// ============================================================================

export type PRPTemplate =
  | 'landing-page'
  | 'dashboard'
  | 'ecommerce'
  | 'portfolio'
  | 'saas'
  | 'admin-panel'
  | 'blog'
  | 'custom';

export interface PRPSection {
  title: string;
  content: string;
  required: boolean;
}

export interface PRPDocument {
  template: PRPTemplate;
  title: string;
  sections: PRPSection[];
  generatedPrompt: string;
  metadata: {
    estimatedComplexity: 'low' | 'medium' | 'high';
    estimatedComponents: number;
    suggestedPhases: string[];
    createdAt: number;
  };
}

export interface PRPConfig {
  /** Include technical constraints section */
  includeTechnicalConstraints: boolean;
  /** Include design system section */
  includeDesignSystem: boolean;
  /** Include accessibility requirements */
  includeA11y: boolean;
  /** Target framework */
  framework: string;
  /** Language for output (auto-detected from input) */
  language: 'en' | 'ko' | 'auto';
}

// ============================================================================
// Template Definitions
// ============================================================================

const TEMPLATE_SECTIONS: Record<PRPTemplate, Array<{ title: string; prompt: string; required: boolean }>> = {
  'landing-page': [
    { title: 'Hero Section', prompt: 'Full-viewport hero with headline, subtitle, CTA buttons, and background effects', required: true },
    { title: 'Features/Benefits', prompt: '3-4 column grid showcasing key features with icons and descriptions', required: true },
    { title: 'Social Proof', prompt: 'Testimonials, stats counters, or partner logos', required: true },
    { title: 'Product/Service Details', prompt: 'Detailed showcase of the main offering', required: false },
    { title: 'Pricing', prompt: 'Pricing tiers with feature comparison', required: false },
    { title: 'CTA Section', prompt: 'Final call-to-action with compelling copy', required: true },
    { title: 'Footer', prompt: 'Multi-column footer with links, social icons, newsletter', required: true },
  ],
  'dashboard': [
    { title: 'Navigation', prompt: 'Sidebar or top nav with route links and user menu', required: true },
    { title: 'Overview Cards', prompt: 'Summary metric cards with KPIs', required: true },
    { title: 'Data Tables', prompt: 'Sortable, filterable data table with pagination', required: true },
    { title: 'Charts', prompt: 'Visual data representations (bar, line, pie charts)', required: false },
    { title: 'Action Panels', prompt: 'Quick actions and recent activity feed', required: false },
    { title: 'Settings', prompt: 'User preferences and configuration', required: false },
  ],
  'ecommerce': [
    { title: 'Product Grid', prompt: 'Responsive product cards with images, prices, ratings', required: true },
    { title: 'Navigation & Search', prompt: 'Category nav, search bar, cart indicator', required: true },
    { title: 'Product Detail', prompt: 'Single product view with gallery, description, add-to-cart', required: true },
    { title: 'Cart', prompt: 'Shopping cart with quantity controls and total', required: true },
    { title: 'Promotions', prompt: 'Banner/slider for deals and promotions', required: false },
    { title: 'Footer', prompt: 'Payment methods, shipping info, customer service', required: true },
  ],
  'portfolio': [
    { title: 'Hero/Intro', prompt: 'Personal introduction with name, title, brief bio', required: true },
    { title: 'Project Gallery', prompt: 'Grid of project cards with hover previews and filters', required: true },
    { title: 'Skills', prompt: 'Skills/tech stack visualization', required: true },
    { title: 'Experience', prompt: 'Timeline or card-based work history', required: false },
    { title: 'Contact', prompt: 'Contact form and social links', required: true },
  ],
  'saas': [
    { title: 'Hero', prompt: 'Product value proposition with demo/screenshot', required: true },
    { title: 'Features', prompt: 'Feature grid with detailed descriptions', required: true },
    { title: 'How It Works', prompt: 'Step-by-step usage guide', required: true },
    { title: 'Pricing', prompt: 'Pricing plans with feature matrix', required: true },
    { title: 'Testimonials', prompt: 'Customer success stories', required: false },
    { title: 'FAQ', prompt: 'Frequently asked questions accordion', required: false },
    { title: 'CTA', prompt: 'Sign-up or free trial CTA', required: true },
  ],
  'admin-panel': [
    { title: 'Sidebar Navigation', prompt: 'Collapsible sidebar with menu groups', required: true },
    { title: 'Dashboard Overview', prompt: 'Quick stats and recent activity', required: true },
    { title: 'CRUD Table', prompt: 'Data table with create/read/update/delete actions', required: true },
    { title: 'Form Builder', prompt: 'Dynamic form with validation', required: false },
    { title: 'User Management', prompt: 'User list with roles and permissions', required: false },
  ],
  'blog': [
    { title: 'Header', prompt: 'Blog name, nav links, search', required: true },
    { title: 'Post List', prompt: 'Blog post cards with featured images and excerpts', required: true },
    { title: 'Post Detail', prompt: 'Full article view with rich content', required: true },
    { title: 'Sidebar', prompt: 'Categories, tags, recent posts, about', required: false },
    { title: 'Footer', prompt: 'Links, newsletter subscription', required: true },
  ],
  'custom': [
    { title: 'Layout', prompt: 'Overall page layout and navigation structure', required: true },
    { title: 'Primary Content', prompt: 'Main content area based on user requirements', required: true },
    { title: 'Secondary Content', prompt: 'Supporting content or sidebar', required: false },
    { title: 'Interactive Elements', prompt: 'Forms, modals, or dynamic features', required: false },
  ],
};

// ============================================================================
// Intent Analysis
// ============================================================================

const INTENT_PATTERNS: Array<{ pattern: RegExp; template: PRPTemplate }> = [
  { pattern: /랜딩|landing|홈페이지|homepage|웹사이트|website|마케팅|marketing/i, template: 'landing-page' },
  { pattern: /대시보드|dashboard|admin.*panel|관리.*패널|analytics/i, template: 'dashboard' },
  { pattern: /쇼핑|shop|ecommerce|e-commerce|상품|product|스토어|store|장바구니|cart/i, template: 'ecommerce' },
  { pattern: /포트폴리오|portfolio|작품|gallery|personal.*site/i, template: 'portfolio' },
  { pattern: /saas|서비스.*플랫폼|subscription|구독/i, template: 'saas' },
  { pattern: /어드민|admin|관리자|management.*system|CMS/i, template: 'admin-panel' },
  { pattern: /블로그|blog|게시판|board|article|포스트/i, template: 'blog' },
];

/**
 * Analyze user intent to determine the best PRP template
 */
export function analyzeIntent(prompt: string): {
  template: PRPTemplate;
  confidence: number;
  matchedPattern: string;
} {
  for (const { pattern, template } of INTENT_PATTERNS) {
    const match = prompt.match(pattern);
    if (match) {
      return {
        template,
        confidence: 0.8,
        matchedPattern: match[0],
      };
    }
  }

  return {
    template: 'custom',
    confidence: 0.5,
    matchedPattern: '',
  };
}

// ============================================================================
// PRP Generator
// ============================================================================

const DEFAULT_PRP_CONFIG: PRPConfig = {
  includeTechnicalConstraints: true,
  includeDesignSystem: true,
  includeA11y: true,
  framework: 'React',
  language: 'auto',
};

export class PRPGenerator {
  private config: PRPConfig;

  constructor(config: Partial<PRPConfig> = {}) {
    this.config = { ...DEFAULT_PRP_CONFIG, ...config };
  }

  /**
   * Generate a complete PRP document from a user prompt
   */
  generate(prompt: string, template?: PRPTemplate): PRPDocument {
    const intent = template ? { template, confidence: 1, matchedPattern: '' } : analyzeIntent(prompt);
    const isKorean = this.config.language === 'ko' || (this.config.language === 'auto' && /[가-힣]/.test(prompt));
    const sections: PRPSection[] = [];

    // Section 1: User Requirements (always first)
    sections.push({
      title: isKorean ? '사용자 요구사항' : 'User Requirements',
      content: prompt,
      required: true,
    });

    // Section 2: Template-specific sections
    const templateSections = TEMPLATE_SECTIONS[intent.template] || TEMPLATE_SECTIONS.custom;
    for (const ts of templateSections) {
      sections.push({
        title: ts.title,
        content: ts.prompt,
        required: ts.required,
      });
    }

    // Section 3: Design System
    if (this.config.includeDesignSystem) {
      sections.push({
        title: isKorean ? '디자인 시스템' : 'Design System',
        content: this.getDesignSystemSection(isKorean),
        required: true,
      });
    }

    // Section 4: Technical Constraints
    if (this.config.includeTechnicalConstraints) {
      sections.push({
        title: isKorean ? '기술 제약사항' : 'Technical Constraints',
        content: this.getTechnicalConstraints(isKorean),
        required: true,
      });
    }

    // Section 5: Accessibility
    if (this.config.includeA11y) {
      sections.push({
        title: isKorean ? '접근성 요구사항' : 'Accessibility Requirements',
        content: this.getA11yRequirements(isKorean),
        required: false,
      });
    }

    // Generate the combined prompt
    const generatedPrompt = this.buildPrompt(sections, intent.template, isKorean);

    // Estimate complexity
    const estimatedComponents = templateSections.filter(s => s.required).length + 2;
    const estimatedComplexity: 'low' | 'medium' | 'high' =
      estimatedComponents <= 4 ? 'low' :
      estimatedComponents <= 7 ? 'medium' : 'high';

    return {
      template: intent.template,
      title: this.extractTitle(prompt, intent.template),
      sections,
      generatedPrompt,
      metadata: {
        estimatedComplexity,
        estimatedComponents,
        suggestedPhases: this.getSuggestedPhases(estimatedComplexity),
        createdAt: Date.now(),
      },
    };
  }

  /**
   * Build the final prompt from PRP sections
   */
  private buildPrompt(sections: PRPSection[], template: PRPTemplate, isKorean: boolean): string {
    const lines: string[] = [];

    // Header
    lines.push(isKorean
      ? `## PRP: ${template} 프로젝트 구현 명세서`
      : `## PRP: ${template} Project Implementation Spec`
    );
    lines.push('');

    // Each section
    for (const section of sections) {
      lines.push(`### ${section.title}${section.required ? '' : ' (optional)'}`);
      lines.push(section.content);
      lines.push('');
    }

    // Quality checklist
    lines.push(isKorean ? '### 품질 체크리스트' : '### Quality Checklist');
    lines.push(isKorean
      ? '- [ ] 모든 섹션 구현 완료\n- [ ] 반응형 디자인 (모바일/태블릿/데스크톱)\n- [ ] 애니메이션 적용 (Framer Motion)\n- [ ] 에러 처리 포함\n- [ ] export default 포함\n- [ ] TODO/placeholder 없음'
      : '- [ ] All sections implemented\n- [ ] Responsive design (mobile/tablet/desktop)\n- [ ] Animations applied (Framer Motion)\n- [ ] Error handling included\n- [ ] export default included\n- [ ] No TODOs or placeholders'
    );

    return lines.join('\n');
  }

  /**
   * Extract a title from the prompt
   */
  private extractTitle(prompt: string, template: PRPTemplate): string {
    // Try to find a brand/project name
    const brandMatch = prompt.match(/["']([^"']+)["']/);
    if (brandMatch) return brandMatch[1];

    const nameMatch = prompt.match(/(?:called|named|이름|제목)\s+(\S+)/i);
    if (nameMatch) return nameMatch[1];

    return `${template} project`;
  }

  /**
   * Get design system section content
   */
  private getDesignSystemSection(isKorean: boolean): string {
    if (isKorean) {
      return `색상: slate-900/950 배경, 글래스모피즘 (bg-white/5 backdrop-blur-xl)
타이포그래피: 시스템 폰트, 그라디언트 텍스트 강조
간격: Tailwind 기본 스케일 (p-4, gap-6, space-y-8)
컴포넌트: 둥근 모서리 (rounded-xl), 미묘한 보더 (border-white/10)
애니메이션: Framer Motion - fadeIn, slideUp, stagger, hover scale`;
    }
    return `Colors: slate-900/950 background, glassmorphism (bg-white/5 backdrop-blur-xl)
Typography: System fonts, gradient text for emphasis
Spacing: Tailwind default scale (p-4, gap-6, space-y-8)
Components: Rounded corners (rounded-xl), subtle borders (border-white/10)
Animations: Framer Motion - fadeIn, slideUp, stagger, hover scale`;
  }

  /**
   * Get technical constraints section
   */
  private getTechnicalConstraints(isKorean: boolean): string {
    const fw = this.config.framework;
    if (isKorean) {
      return `프레임워크: ${fw} + Tailwind CSS + Framer Motion
파일 형식: 단일 파일 완전한 컴포넌트
상태 관리: React hooks (useState, useEffect, useCallback)
스타일링: Tailwind CSS 클래스만 사용 (외부 CSS 금지)
이미지: 이모지, SVG, 또는 그라디언트 플레이스홀더
내보내기: export default 필수`;
    }
    return `Framework: ${fw} + Tailwind CSS + Framer Motion
File format: Single file, complete component
State: React hooks (useState, useEffect, useCallback)
Styling: Tailwind CSS classes only (no external CSS)
Images: Emoji, SVG, or gradient placeholders
Export: export default required`;
  }

  /**
   * Get accessibility requirements section
   */
  private getA11yRequirements(isKorean: boolean): string {
    if (isKorean) {
      return `시맨틱 HTML 태그 사용 (section, nav, main, footer)
키보드 네비게이션 지원
적절한 ARIA 레이블
충분한 색상 대비
포커스 표시자 유지`;
    }
    return `Use semantic HTML tags (section, nav, main, footer)
Support keyboard navigation
Proper ARIA labels
Sufficient color contrast
Maintain focus indicators`;
  }

  /**
   * Get suggested development phases
   */
  private getSuggestedPhases(complexity: 'low' | 'medium' | 'high'): string[] {
    switch (complexity) {
      case 'low':
        return ['implement', 'review'];
      case 'medium':
        return ['scaffold', 'implement', 'review', 'refactor'];
      case 'high':
        return ['spec', 'architect', 'scaffold', 'implement', 'test', 'review'];
    }
  }
}

// ============================================================================
// Singleton
// ============================================================================

export const prpGenerator = new PRPGenerator();
export default prpGenerator;
