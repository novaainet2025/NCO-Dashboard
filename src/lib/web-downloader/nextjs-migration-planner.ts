/**
import { Accessibility, Baseline, Component, Framer } from 'lucide-react';

 * Next.js Migration Planner
 *
 * Generates structured migration plans for converting
 * downloaded HTML/CSS/JS to Next.js projects with 100% visual fidelity
 */

export interface MigrationAsset {
  type: 'font' | 'image' | 'icon' | 'script' | 'style' | 'video' | 'audio';
  originalPath: string;
  targetPath: string;
  size?: number;
  mimeType?: string;
  status: 'pending' | 'migrated' | 'failed';
  error?: string;
}

export interface AnimationSpec {
  selector: string;
  type: 'css' | 'framer' | 'lottie' | 'gsap' | 'scroll-trigger';
  properties: {
    name?: string;
    duration?: string;
    timing?: string;
    delay?: string;
    trigger?: string;
  };
  originalCode?: string;
  framerMotionCode?: string;
  status: 'analyzed' | 'converted' | 'verified';
}

export interface ComponentSpec {
  name: string;
  type: 'page' | 'layout' | 'section' | 'component' | 'island';
  sourceFile: string;
  targetFile: string;
  dependencies: string[];
  props: { name: string; type: string; required: boolean }[];
  hasAnimation: boolean;
  hasInteractivity: boolean;
  isClientComponent: boolean;
  status: 'planned' | 'created' | 'tested' | 'verified';
}

export interface MigrationPlan {
  id: string;
  projectName: string;
  sourceDir: string;
  targetDir: string;
  sourceUrl: string;
  createdAt: string;
  updatedAt: string;
  status: 'planning' | 'in_progress' | 'completed' | 'failed';

  // Phase 1: Analysis
  analysis: {
    pageCount: number;
    componentCount: number;
    assetCount: number;
    animationCount: number;
    totalSize: number;
    complexity: 'simple' | 'medium' | 'complex';
    frameworks: string[];
    cssStrategy: 'tailwind' | 'css-modules' | 'styled-components' | 'css-in-js';
  };

  // Phase 2: Assets
  assets: MigrationAsset[];

  // Phase 3: Components
  components: ComponentSpec[];

  // Phase 4: Animations
  animations: AnimationSpec[];

  // Phase 5: Verification
  verification: {
    baselineCaptured: boolean;
    visualTestsPassed: boolean;
    functionalTestsPassed: boolean;
    performanceScore: number;
    accessibilityScore: number;
    seoScore: number;
  };

  // Recommendations from AI discussion
  recommendations: {
    source: string;
    category: string;
    priority: 'critical' | 'high' | 'medium' | 'low';
    description: string;
    implemented: boolean;
  }[];
}

export interface MigrationStep {
  id: string;
  phase: number;
  name: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'skipped' | 'failed';
  dependencies: string[];
  estimatedDuration?: string;
  command?: string;
  output?: string;
  error?: string;
}

/**
 * Generate a Next.js migration plan from downloaded site analysis
 */
export function generateMigrationPlan(
  projectName: string,
  sourceDir: string,
  sourceUrl: string,
  analysis: {
    htmlFiles: string[];
    cssFiles: string[];
    jsFiles: string[];
    imageFiles: string[];
    fontFiles: string[];
    totalSize: number;
  }
): MigrationPlan {
  const id = `migration-${projectName}-${Date.now()}`;
  const now = new Date().toISOString();

  // Determine complexity
  const complexity =
    analysis.htmlFiles.length > 10 || analysis.jsFiles.length > 20
      ? 'complex'
      : analysis.htmlFiles.length > 3 || analysis.jsFiles.length > 5
        ? 'medium'
        : 'simple';

  // Detect frameworks from file patterns
  const frameworks: string[] = [];
  const jsContent = analysis.jsFiles.join(' ').toLowerCase();
  if (jsContent.includes('framer')) frameworks.push('framer');
  if (jsContent.includes('webflow')) frameworks.push('webflow');
  if (jsContent.includes('gsap')) frameworks.push('gsap');
  if (jsContent.includes('lottie')) frameworks.push('lottie');
  if (jsContent.includes('scrolltrigger')) frameworks.push('scroll-trigger');

  // Generate assets list
  const assets: MigrationAsset[] = [
    ...analysis.imageFiles.map((f) => ({
      type: 'image' as const,
      originalPath: f,
      targetPath: f.replace(/.*\//, 'public/images/'),
      status: 'pending' as const,
    })),
    ...analysis.fontFiles.map((f) => ({
      type: 'font' as const,
      originalPath: f,
      targetPath: f.replace(/.*\//, 'public/fonts/'),
      status: 'pending' as const,
    })),
  ];

  // Generate component specs from HTML files
  const components: ComponentSpec[] = analysis.htmlFiles.map((f, i) => ({
    name: f
      .replace(/.*\//, '')
      .replace('.html', '')
      .replace(/[-_]/g, ' ')
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(''),
    type: f.includes('index') ? 'page' : 'component',
    sourceFile: f,
    targetFile: f.includes('index')
      ? 'src/app/page.tsx'
      : `src/components/${f.replace(/.*\//, '').replace('.html', '')}.tsx`,
    dependencies: [],
    props: [],
    hasAnimation: false, // Will be detected in analysis phase
    hasInteractivity: false,
    isClientComponent: false,
    status: 'planned',
  }));

  // AI-based recommendations (from discussion consensus)
  const recommendations = [
    {
      source: 'AI Consensus',
      category: 'Animation',
      priority: 'critical' as const,
      description:
        'Use Framer Motion for all animations. Start with legacy-island pattern, then migrate progressively.',
      implemented: false,
    },
    {
      source: 'AI Consensus',
      category: 'Styling',
      priority: 'high' as const,
      description:
        'Use Tailwind CSS for consistency with NCO Dashboard. Extract design tokens to CSS variables.',
      implemented: false,
    },
    {
      source: 'AI Consensus',
      category: 'Testing',
      priority: 'critical' as const,
      description:
        'Capture baseline screenshots before migration. Use Playwright + Percy for visual regression.',
      implemented: false,
    },
    {
      source: 'AI Consensus',
      category: 'Assets',
      priority: 'high' as const,
      description:
        'Use next/font for fonts, next/image for images. Preserve original srcset and DPR.',
      implemented: false,
    },
    {
      source: 'AI Consensus',
      category: 'Architecture',
      priority: 'medium' as const,
      description:
        'Use SSG/ISR for static content, client components only for interactive/animated elements.',
      implemented: false,
    },
    {
      source: 'AI Consensus',
      category: 'SEO',
      priority: 'medium' as const,
      description: 'Preserve all meta tags, structured data, and semantic HTML during migration.',
      implemented: false,
    },
  ];

  return {
    id,
    projectName,
    sourceDir,
    targetDir: `./nextjs-${projectName}`,
    sourceUrl,
    createdAt: now,
    updatedAt: now,
    status: 'planning',
    analysis: {
      pageCount: analysis.htmlFiles.length,
      componentCount: components.length,
      assetCount: assets.length,
      animationCount: 0, // Will be calculated
      totalSize: analysis.totalSize,
      complexity,
      frameworks,
      cssStrategy: 'tailwind',
    },
    assets,
    components,
    animations: [],
    verification: {
      baselineCaptured: false,
      visualTestsPassed: false,
      functionalTestsPassed: false,
      performanceScore: 0,
      accessibilityScore: 0,
      seoScore: 0,
    },
    recommendations,
  };
}

/**
 * Generate migration steps from plan
 */
export function generateMigrationSteps(plan: MigrationPlan): MigrationStep[] {
  const steps: MigrationStep[] = [];
  let stepId = 1;

  // Phase 1: Setup
  steps.push({
    id: `step-${stepId++}`,
    phase: 1,
    name: 'Create Next.js Project',
    description: 'Initialize a new Next.js project with TypeScript, Tailwind CSS, and App Router',
    status: 'pending',
    dependencies: [],
    command: `npx create-next-app@latest ${plan.targetDir} --typescript --tailwind --app --src-dir`,
  });

  steps.push({
    id: `step-${stepId++}`,
    phase: 1,
    name: 'Install Dependencies',
    description: 'Install Framer Motion, additional utilities, and testing tools',
    status: 'pending',
    dependencies: ['step-1'],
    command: 'npm install framer-motion @plaiceholder/next sharp',
  });

  // Phase 2: Baseline Capture
  steps.push({
    id: `step-${stepId++}`,
    phase: 2,
    name: 'Capture Visual Baseline',
    description: 'Take screenshots of the original site at multiple breakpoints',
    status: 'pending',
    dependencies: ['step-2'],
  });

  // Phase 3: Asset Migration
  steps.push({
    id: `step-${stepId++}`,
    phase: 3,
    name: 'Migrate Assets',
    description: `Copy ${plan.assets.length} assets (images, fonts) to public directory`,
    status: 'pending',
    dependencies: ['step-3'],
  });

  steps.push({
    id: `step-${stepId++}`,
    phase: 3,
    name: 'Configure Fonts',
    description: 'Set up next/font with local or Google fonts',
    status: 'pending',
    dependencies: ['step-4'],
  });

  // Phase 4: Component Migration
  plan.components.forEach((component, i) => {
    steps.push({
      id: `step-${stepId++}`,
      phase: 4,
      name: `Migrate ${component.name}`,
      description: `Convert ${component.sourceFile} to ${component.targetFile}`,
      status: 'pending',
      dependencies: i === 0 ? ['step-5'] : [`step-${stepId - 2}`],
    });
  });

  // Phase 5: Animation Migration
  if (plan.analysis.frameworks.length > 0) {
    steps.push({
      id: `step-${stepId++}`,
      phase: 5,
      name: 'Migrate Animations',
      description: `Convert ${plan.analysis.frameworks.join(', ')} animations to Framer Motion`,
      status: 'pending',
      dependencies: [`step-${stepId - 2}`],
    });
  }

  // Phase 6: Testing
  steps.push({
    id: `step-${stepId++}`,
    phase: 6,
    name: 'Run Visual Comparison',
    description: 'Compare migrated site against baseline screenshots',
    status: 'pending',
    dependencies: [`step-${stepId - 2}`],
  });

  steps.push({
    id: `step-${stepId++}`,
    phase: 6,
    name: 'Performance Audit',
    description: 'Run Lighthouse to check performance, accessibility, and SEO',
    status: 'pending',
    dependencies: [`step-${stepId - 2}`],
  });

  return steps;
}

/**
 * Export migration plan as markdown
 */
export function exportPlanAsMarkdown(plan: MigrationPlan, steps: MigrationStep[]): string {
  return `
# Next.js Migration Plan: ${plan.projectName}

**Source:** ${plan.sourceUrl}
**Created:** ${plan.createdAt}
**Status:** ${plan.status}

## Analysis Summary

| Metric | Value |
|--------|-------|
| Pages | ${plan.analysis.pageCount} |
| Components | ${plan.analysis.componentCount} |
| Assets | ${plan.analysis.assetCount} |
| Animations | ${plan.analysis.animationCount} |
| Complexity | ${plan.analysis.complexity} |
| Frameworks | ${plan.analysis.frameworks.join(', ') || 'None detected'} |
| CSS Strategy | ${plan.analysis.cssStrategy} |

## AI Recommendations

${plan.recommendations
  .map(
    (r) => `
### ${r.category} (${r.priority})
> ${r.description}
- Source: ${r.source}
- Status: ${r.implemented ? '✅ Implemented' : '⏳ Pending'}
`
  )
  .join('\n')}

## Migration Steps

${steps
  .map(
    (s) => `
### Phase ${s.phase}: ${s.name}
${s.description}
${s.command ? `\`\`\`bash\n${s.command}\n\`\`\`` : ''}
- Status: ${s.status}
`
  )
  .join('\n')}

## Verification Checklist

- [ ] Baseline screenshots captured
- [ ] All visual tests passing
- [ ] Functional tests passing
- [ ] Performance score > 90
- [ ] Accessibility score > 90
- [ ] SEO score > 90

---
Generated by NCO Dashboard Migration Planner
  `.trim();
}

export default {
  generateMigrationPlan,
  generateMigrationSteps,
  exportPlanAsMarkdown,
};
