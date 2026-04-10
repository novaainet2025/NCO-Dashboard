/**
 * AI Prompt Generator for Web Reconstruction
 *
 * 다운로드된 웹페이지를 AI가 99% 동일하게 재현할 수 있도록
 * 최적화된 프롬프트를 생성합니다.
 *
 * 지원 타겟:
 * - Cursor
 * - Claude Code
 * - GPT-4
 * - Gemini
 */

import type { ExtractedSkill, ExtractionResult } from './skill-extractor/types';

// ============================================
// Types
// ============================================

export interface PageAnalysisData {
  url: string;
  title: string;
  htmlFiles: Array<{ name: string; path: string; content?: string }>;
  cssFiles: Array<{ name: string; path: string; content?: string }>;
  jsFiles: Array<{ name: string; path: string; content?: string }>;
  skills: ExtractedSkill[];
  components: ExtractedComponent[];
  animations: ExtractedAnimation[];
  designTokens: DesignTokens;
  screenshot?: string;
}

export interface ExtractedComponent {
  id: string;
  name: string;
  type: string;
  selector: string;
  html: string;
  css: string;
  js?: string;
  variants: Array<{ id: string; name: string; css: string }>;
  states: Array<{ state: string; css: string }>;
  responsive: Array<{ name: string; minWidth: number; css: string }>;
}

export interface ExtractedAnimation {
  id: string;
  name: string;
  type: string;
  css: string;
  duration: string;
  timing: string;
}

export interface DesignTokens {
  colors: Array<{ name: string; value: string; usage: string[] }>;
  typography: Array<{ name: string; fontFamily: string; fontSize: string; fontWeight: string; lineHeight: string }>;
  spacing: Array<{ name: string; value: string; pixelValue: number }>;
  shadows: Array<{ name: string; value: string; usage: string }>;
  borders: Array<{ name: string; radius: string; width: string; style: string }>;
}

export interface PromptOptions {
  /** 타겟 AI 플랫폼 */
  target: 'cursor' | 'claude-code' | 'gpt-4' | 'gemini' | 'generic';
  /** 프레임워크 선택 */
  framework: 'react' | 'vue' | 'svelte' | 'nextjs' | 'vanilla';
  /** CSS 방식 */
  cssApproach: 'tailwind' | 'css-modules' | 'styled-components' | 'inline' | 'vanilla';
  /** TypeScript 사용 여부 */
  useTypeScript: boolean;
  /** 애니메이션 라이브러리 */
  animationLib: 'framer-motion' | 'gsap' | 'css' | 'none';
  /** 상세 수준 */
  detailLevel: 'minimal' | 'standard' | 'detailed' | 'exhaustive';
  /** 포함할 섹션 */
  includeSections: {
    designSystem: boolean;
    components: boolean;
    animations: boolean;
    responsive: boolean;
    interactions: boolean;
    accessibility: boolean;
  };
}

const DEFAULT_OPTIONS: PromptOptions = {
  target: 'generic',
  framework: 'react',
  cssApproach: 'tailwind',
  useTypeScript: true,
  animationLib: 'framer-motion',
  detailLevel: 'detailed',
  includeSections: {
    designSystem: true,
    components: true,
    animations: true,
    responsive: true,
    interactions: true,
    accessibility: true,
  },
};

// ============================================
// Main Generator Class
// ============================================

export class AIPromptGenerator {
  private options: PromptOptions;

  constructor(options: Partial<PromptOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * 전체 프로젝트 재구성 프롬프트 생성
   */
  generateFullProjectPrompt(pages: PageAnalysisData[]): string {
    const { target, framework, cssApproach, useTypeScript, animationLib } = this.options;

    const mainPage = pages[0];
    if (!mainPage) return '# Error: No pages to analyze';

    const allComponents = pages.flatMap(p => p.components);
    const allAnimations = pages.flatMap(p => p.animations);
    const primaryDesignTokens = mainPage.designTokens;

    const prompt = `# AI WEB RECONSTRUCTION TASK

## OBJECTIVE
Recreate the following website with 99% visual accuracy.
Target: ${target.toUpperCase()}
Framework: ${framework}${useTypeScript ? ' + TypeScript' : ''}
Styling: ${cssApproach}${animationLib !== 'none' ? ` + ${animationLib}` : ''}

## SOURCE WEBSITE
- URL: ${mainPage.url}
- Title: ${mainPage.title}
- Total Pages: ${pages.length}
- Total Components: ${allComponents.length}
- Total Animations: ${allAnimations.length}

---

## 1. PROJECT SETUP

### Initialize Project
\`\`\`bash
${this.getProjectSetupCommand(framework, cssApproach, useTypeScript, animationLib)}
\`\`\`

### File Structure
\`\`\`
${this.generateFileStructure(pages, framework)}
\`\`\`

---

## 2. DESIGN SYSTEM

### 2.1 Color Palette
\`\`\`${cssApproach === 'tailwind' ? 'javascript' : 'css'}
${this.generateColorTokens(primaryDesignTokens.colors, cssApproach)}
\`\`\`

### 2.2 Typography Scale
\`\`\`${cssApproach === 'tailwind' ? 'javascript' : 'css'}
${this.generateTypographyTokens(primaryDesignTokens.typography, cssApproach)}
\`\`\`

### 2.3 Spacing System
\`\`\`${cssApproach === 'tailwind' ? 'javascript' : 'css'}
${this.generateSpacingTokens(primaryDesignTokens.spacing, cssApproach)}
\`\`\`

### 2.4 Shadow Definitions
\`\`\`css
${this.generateShadowTokens(primaryDesignTokens.shadows)}
\`\`\`

### 2.5 Border Radius
\`\`\`css
${this.generateBorderTokens(primaryDesignTokens.borders)}
\`\`\`

---

## 3. COMPONENTS (${allComponents.length} total)

${this.generateComponentsSection(allComponents, framework, cssApproach)}

---

## 4. ANIMATIONS (${allAnimations.length} total)

${this.generateAnimationsSection(allAnimations, animationLib)}

---

## 5. PAGE IMPLEMENTATIONS

${pages.map((page, i) => `### Page ${i + 1}: ${page.title || page.url}
URL: ${page.url}
Components Used: ${page.components.map(c => c.name).join(', ') || 'None extracted'}
`).join('\n')}

---

## 6. CRITICAL REQUIREMENTS

1. **Visual Fidelity**: Match the exact colors, spacing, and typography
2. **Responsive Design**: Implement all breakpoints (mobile, tablet, desktop)
3. **Interactions**: Recreate all hover, focus, and click states
4. **Animations**: Match timing and easing functions exactly
5. **Accessibility**: Maintain semantic HTML and ARIA labels

## 7. VERIFICATION CHECKLIST

- [ ] Colors match design tokens
- [ ] Typography scales correctly
- [ ] Spacing is consistent
- [ ] All components render correctly
- [ ] Animations work smoothly
- [ ] Responsive breakpoints function
- [ ] Hover states implemented
- [ ] Focus states implemented
- [ ] Keyboard navigation works

---

Generated by NCO AI Prompt Generator v2.0
Timestamp: ${new Date().toISOString()}
`;

    return prompt;
  }

  /**
   * 단일 컴포넌트 재구성 프롬프트 생성
   */
  generateComponentPrompt(
    component: ExtractedComponent,
    designTokens: DesignTokens
  ): string {
    const { target, framework, cssApproach, useTypeScript, animationLib } = this.options;

    const componentName = this.toPascalCase(component.name || component.type);

    return `# COMPONENT RECONSTRUCTION: ${componentName}

## TARGET
- Platform: ${target}
- Framework: ${framework}${useTypeScript ? ' + TypeScript' : ''}
- Styling: ${cssApproach}

## COMPONENT IDENTITY
- Name: ${componentName}
- Type: ${component.type}
- Selector: ${component.selector}

---

## 1. HTML STRUCTURE

\`\`\`html
${component.html}
\`\`\`

---

## 2. CSS STYLES

### Base Styles
\`\`\`css
${component.css}
\`\`\`

### State Variations
${component.states.map(s => `
#### ${s.state.toUpperCase()}
\`\`\`css
${s.css}
\`\`\`
`).join('')}

### Responsive Breakpoints
${component.responsive.map(r => `
#### @${r.name} (min-width: ${r.minWidth}px)
\`\`\`css
${r.css}
\`\`\`
`).join('')}

---

## 3. DESIGN CONTEXT

### Color References
${designTokens.colors.slice(0, 10).map(c => `- ${c.name}: ${c.value}`).join('\n')}

### Typography References
${designTokens.typography.slice(0, 5).map(t => `- ${t.name}: ${t.fontFamily} ${t.fontSize}`).join('\n')}

---

## 4. ${framework.toUpperCase()} IMPLEMENTATION

\`\`\`${useTypeScript ? 'tsx' : 'jsx'}
${this.generateComponentCode(component, framework, cssApproach, useTypeScript)}
\`\`\`

---

## 5. USAGE EXAMPLE

\`\`\`${useTypeScript ? 'tsx' : 'jsx'}
import ${componentName} from './components/${componentName}';

export default function Example() {
  return (
    <${componentName}
      // Add appropriate props
    />
  );
}
\`\`\`

---

## VERIFICATION REQUIREMENTS
- [ ] Visual appearance matches source
- [ ] All states (hover, focus, active) work
- [ ] Responsive behavior correct
- [ ] No accessibility issues
`;
  }

  /**
   * CLI용 간결한 프롬프트 생성
   */
  generateCLIPrompt(pages: PageAnalysisData[]): string {
    const mainPage = pages[0];
    if (!mainPage) return '# Error: No data';

    const allComponents = pages.flatMap(p => p.components);

    return `# WEB CLONE TASK

URL: ${mainPage.url}
Components: ${allComponents.length}
Colors: ${mainPage.designTokens.colors.length}
Animations: ${mainPage.animations.length}

## DESIGN TOKENS

### Colors
${mainPage.designTokens.colors.slice(0, 20).map(c => `${c.name}: ${c.value}`).join('\n')}

### Typography
${mainPage.designTokens.typography.slice(0, 10).map(t => `${t.fontFamily} ${t.fontSize} ${t.fontWeight}`).join('\n')}

## COMPONENTS

${allComponents.slice(0, 30).map(c => `### ${c.name} (${c.type})
Selector: ${c.selector}
HTML:
\`\`\`html
${c.html.slice(0, 500)}${c.html.length > 500 ? '...' : ''}
\`\`\`
CSS:
\`\`\`css
${c.css.slice(0, 500)}${c.css.length > 500 ? '...' : ''}
\`\`\`
`).join('\n---\n')}

## INSTRUCTIONS
1. Create React + Tailwind project
2. Implement design tokens in tailwind.config.js
3. Build each component with exact styling
4. Ensure responsive design
5. Add hover/focus states
`;
  }

  /**
   * JSON 형식의 전체 데이터 내보내기 (CLI AI용)
   */
  generateJSONExport(pages: PageAnalysisData[]): string {
    const exportData = {
      version: '2.0.0',
      generatedAt: new Date().toISOString(),
      generator: 'NCO AI Prompt Generator',
      pages: pages.map(p => ({
        url: p.url,
        title: p.title,
        components: p.components,
        animations: p.animations,
        designTokens: p.designTokens,
      })),
      summary: {
        totalPages: pages.length,
        totalComponents: pages.flatMap(p => p.components).length,
        totalAnimations: pages.flatMap(p => p.animations).length,
        totalColors: pages[0]?.designTokens.colors.length || 0,
      },
    };

    return JSON.stringify(exportData, null, 2);
  }

  // ============================================
  // Private Helper Methods
  // ============================================

  private getProjectSetupCommand(
    framework: string,
    cssApproach: string,
    useTypeScript: boolean,
    animationLib: string
  ): string {
    const ts = useTypeScript ? ' --typescript' : '';

    switch (framework) {
      case 'nextjs':
        return `npx create-next-app@latest my-project${ts} --tailwind --app
cd my-project
${animationLib === 'framer-motion' ? 'npm install framer-motion' : ''}
${animationLib === 'gsap' ? 'npm install gsap' : ''}
npm install lucide-react`;

      case 'react':
        return `npm create vite@latest my-project -- --template react${ts}
cd my-project
npm install
${cssApproach === 'tailwind' ? 'npm install -D tailwindcss postcss autoprefixer\nnpx tailwindcss init -p' : ''}
${animationLib === 'framer-motion' ? 'npm install framer-motion' : ''}
npm install lucide-react`;

      case 'vue':
        return `npm create vue@latest my-project
cd my-project
npm install
${cssApproach === 'tailwind' ? 'npm install -D tailwindcss postcss autoprefixer\nnpx tailwindcss init -p' : ''}`;

      default:
        return `# Create project manually for ${framework}`;
    }
  }

  private generateFileStructure(pages: PageAnalysisData[], framework: string): string {
    const allComponents = pages.flatMap(p => p.components);
    const componentTypes = [...new Set(allComponents.map(c => c.type))];

    if (framework === 'nextjs') {
      return `src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   └── globals.css
├── components/
│   ├── ui/
${componentTypes.map(t => `│   │   └── ${this.toPascalCase(t)}.tsx`).join('\n')}
│   └── layout/
│       ├── Header.tsx
│       └── Footer.tsx
├── lib/
│   └── utils.ts
└── styles/
    └── tokens.css`;
    }

    return `src/
├── components/
│   └── ui/
${componentTypes.map(t => `│       └── ${this.toPascalCase(t)}.tsx`).join('\n')}
├── styles/
│   └── globals.css
├── App.tsx
└── main.tsx`;
  }

  private generateColorTokens(
    colors: DesignTokens['colors'],
    approach: string
  ): string {
    if (approach === 'tailwind') {
      const colorObj = colors.reduce((acc, c, i) => {
        const key = c.name.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase() || `color-${i}`;
        acc[key] = c.value;
        return acc;
      }, {} as Record<string, string>);

      return `// tailwind.config.js extend.colors
${JSON.stringify(colorObj, null, 2)}`;
    }

    return colors.map(c => `--${c.name || `color-${colors.indexOf(c)}`}: ${c.value};`).join('\n');
  }

  private generateTypographyTokens(
    typography: DesignTokens['typography'],
    approach: string
  ): string {
    if (approach === 'tailwind') {
      const fontFamilies = [...new Set(typography.map(t => t.fontFamily))];
      return `// tailwind.config.js extend.fontFamily
{
  ${fontFamilies.map(f => `'${f.replace(/['"]/g, '')}': ['${f}', 'sans-serif']`).join(',\n  ')}
}`;
    }

    return typography.map(t => `
.${t.name || 'text-base'} {
  font-family: ${t.fontFamily};
  font-size: ${t.fontSize};
  font-weight: ${t.fontWeight};
  line-height: ${t.lineHeight};
}`).join('\n');
  }

  private generateSpacingTokens(
    spacing: DesignTokens['spacing'],
    approach: string
  ): string {
    if (approach === 'tailwind') {
      const spaceObj = spacing.reduce((acc, s) => {
        acc[s.name] = s.value;
        return acc;
      }, {} as Record<string, string>);

      return `// tailwind.config.js extend.spacing
${JSON.stringify(spaceObj, null, 2)}`;
    }

    return spacing.map(s => `--spacing-${s.name}: ${s.value};`).join('\n');
  }

  private generateShadowTokens(shadows: DesignTokens['shadows']): string {
    return shadows.map(s => `--shadow-${s.name}: ${s.value};`).join('\n');
  }

  private generateBorderTokens(borders: DesignTokens['borders']): string {
    return borders.map(b => `--radius-${b.name}: ${b.radius};`).join('\n');
  }

  private generateComponentsSection(
    components: ExtractedComponent[],
    framework: string,
    cssApproach: string
  ): string {
    // Group by type
    const grouped = components.reduce((acc, c) => {
      if (!acc[c.type]) acc[c.type] = [];
      acc[c.type].push(c);
      return acc;
    }, {} as Record<string, ExtractedComponent[]>);

    return Object.entries(grouped).map(([type, comps]) => `
### ${this.toPascalCase(type)} (${comps.length})

${comps.slice(0, 5).map((c, i) => `
#### ${i + 1}. ${c.name || c.selector}
- Selector: \`${c.selector}\`
- States: ${c.states.map(s => s.state).join(', ') || 'none'}
- Responsive: ${c.responsive.map(r => r.name).join(', ') || 'none'}

\`\`\`html
${c.html.slice(0, 300)}${c.html.length > 300 ? '\n<!-- truncated -->' : ''}
\`\`\`

\`\`\`css
${c.css.slice(0, 300)}${c.css.length > 300 ? '\n/* truncated */' : ''}
\`\`\`
`).join('\n---\n')}
`).join('\n');
  }

  private generateAnimationsSection(
    animations: ExtractedAnimation[],
    animationLib: string
  ): string {
    if (animations.length === 0) {
      return 'No animations detected.';
    }

    return animations.slice(0, 15).map(a => `
### ${a.name} (${a.type})
- Duration: ${a.duration}
- Timing: ${a.timing}

\`\`\`css
${a.css}
\`\`\`
${animationLib === 'framer-motion' ? `
**Framer Motion equivalent:**
\`\`\`tsx
<motion.div
  initial={{ opacity: 0 }}
  animate={{ opacity: 1 }}
  transition={{ duration: ${parseFloat(a.duration) || 0.3} }}
>
  Content
</motion.div>
\`\`\`` : ''}
`).join('\n---\n');
  }

  private generateComponentCode(
    component: ExtractedComponent,
    framework: string,
    cssApproach: string,
    useTypeScript: boolean
  ): string {
    const name = this.toPascalCase(component.name || component.type);
    const propsType = useTypeScript ? `interface ${name}Props {\n  className?: string;\n  children?: React.ReactNode;\n}\n\n` : '';

    if (framework === 'react' || framework === 'nextjs') {
      return `${propsType}export default function ${name}(${useTypeScript ? `{ className, children }: ${name}Props` : '{ className, children }'}) {
  return (
    <div className={\`${this.extractTailwindClasses(component.css)} \${className || ''}\`}>
      {children}
    </div>
  );
}`;
    }

    return `// Component code for ${framework}`;
  }

  private extractTailwindClasses(css: string): string {
    // Simple extraction - in real implementation, would use more sophisticated mapping
    const classes: string[] = [];

    if (css.includes('display: flex')) classes.push('flex');
    if (css.includes('display: grid')) classes.push('grid');
    if (css.includes('justify-content: center')) classes.push('justify-center');
    if (css.includes('align-items: center')) classes.push('items-center');
    if (css.includes('text-align: center')) classes.push('text-center');
    if (css.includes('position: relative')) classes.push('relative');
    if (css.includes('position: absolute')) classes.push('absolute');

    // Padding
    const paddingMatch = css.match(/padding:\s*(\d+)px/);
    if (paddingMatch) {
      const px = parseInt(paddingMatch[1]);
      classes.push(`p-${Math.round(px / 4)}`);
    }

    // Margin
    const marginMatch = css.match(/margin:\s*(\d+)px/);
    if (marginMatch) {
      const px = parseInt(marginMatch[1]);
      classes.push(`m-${Math.round(px / 4)}`);
    }

    // Border radius
    if (css.includes('border-radius')) {
      classes.push('rounded-lg');
    }

    // Background
    if (css.includes('background')) {
      classes.push('bg-primary');
    }

    return classes.join(' ') || 'block';
  }

  private toPascalCase(str: string): string {
    return str
      .replace(/[^a-zA-Z0-9]+(.)/g, (_, chr) => chr.toUpperCase())
      .replace(/^./, str => str.toUpperCase())
      .replace(/[^a-zA-Z0-9]/g, '');
  }
}

// ============================================
// Factory Functions
// ============================================

/**
 * Generic 프롬프트 생성 (React + Tailwind)
 */
export function generateGenericPrompt(pages: PageAnalysisData[]): string {
  const generator = new AIPromptGenerator({
    target: 'generic',
    framework: 'react',
    cssApproach: 'tailwind',
    useTypeScript: true,
    animationLib: 'framer-motion',
  });
  return generator.generateFullProjectPrompt(pages);
}

/**
 * Cursor용 프롬프트 생성
 */
export function generateCursorPrompt(pages: PageAnalysisData[]): string {
  const generator = new AIPromptGenerator({
    target: 'cursor',
    framework: 'nextjs',
    cssApproach: 'tailwind',
    useTypeScript: true,
    animationLib: 'framer-motion',
  });
  return generator.generateFullProjectPrompt(pages);
}

/**
 * Claude Code용 프롬프트 생성
 */
export function generateClaudeCodePrompt(pages: PageAnalysisData[]): string {
  const generator = new AIPromptGenerator({
    target: 'claude-code',
    framework: 'react',
    cssApproach: 'tailwind',
    useTypeScript: true,
    animationLib: 'framer-motion',
    detailLevel: 'exhaustive',
  });
  return generator.generateFullProjectPrompt(pages);
}

/**
 * CLI용 간결한 프롬프트 생성
 */
export function generateCLIPrompt(pages: PageAnalysisData[]): string {
  const generator = new AIPromptGenerator();
  return generator.generateCLIPrompt(pages);
}

/**
 * JSON 데이터 내보내기
 */
export function exportToJSON(pages: PageAnalysisData[]): string {
  const generator = new AIPromptGenerator();
  return generator.generateJSONExport(pages);
}

export default AIPromptGenerator;
