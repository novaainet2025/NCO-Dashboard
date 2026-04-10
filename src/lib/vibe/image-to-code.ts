/**
 * Image-to-Code (awesome-vibe-coding pattern)
 *
 * Converts screenshots, wireframes, and design mockups to code prompts.
 * Uses AI vision capabilities to extract layout, colors, and structure.
 */

// ============================================================================
// Types
// ============================================================================

export type ImageSourceType = 'screenshot' | 'wireframe' | 'mockup' | 'sketch' | 'unknown';

export interface ImageAnalysis {
  /** Detected source type */
  sourceType: ImageSourceType;
  /** Layout structure */
  layout: LayoutDescription;
  /** Detected colors */
  colors: string[];
  /** Detected text elements */
  textElements: TextElement[];
  /** Detected interactive elements */
  interactiveElements: InteractiveElement[];
  /** Generated prompt for code generation */
  codePrompt: string;
  /** Estimated complexity (1-10) */
  complexity: number;
  /** Confidence in analysis (0-1) */
  confidence: number;
}

export interface LayoutDescription {
  type: 'single-column' | 'two-column' | 'grid' | 'dashboard' | 'hero-sections' | 'card-list' | 'form' | 'other';
  sections: string[];
  hasNavbar: boolean;
  hasFooter: boolean;
  hasSidebar: boolean;
  isResponsive: boolean;
}

export interface TextElement {
  type: 'heading' | 'subheading' | 'body' | 'label' | 'button-text' | 'caption';
  content: string;
  approximate: boolean;
}

export interface InteractiveElement {
  type: 'button' | 'input' | 'dropdown' | 'checkbox' | 'toggle' | 'link' | 'card' | 'tab';
  label: string;
  position: 'header' | 'hero' | 'content' | 'sidebar' | 'footer';
}

// ============================================================================
// Image-to-Code Pipeline
// ============================================================================

/**
 * Detect source type from image characteristics
 */
export function detectSourceType(dataUrl: string): ImageSourceType {
  // Basic heuristic based on data URL
  if (!dataUrl.startsWith('data:image/')) return 'unknown';

  // Size heuristic: wireframes tend to be smaller
  const sizeEstimate = Math.ceil(dataUrl.length * 0.75); // base64 overhead
  if (sizeEstimate < 50_000) return 'wireframe';
  if (sizeEstimate < 200_000) return 'mockup';
  return 'screenshot';
}

/**
 * Build an AI prompt for image-to-code generation
 */
export function buildImagePrompt(
  imageDescription: string,
  options: {
    framework?: 'react' | 'vue' | 'html';
    styling?: 'tailwind' | 'css' | 'styled-components';
    includeInteractions?: boolean;
    targetDevice?: 'desktop' | 'mobile' | 'responsive';
  } = {}
): string {
  const {
    framework = 'react',
    styling = 'tailwind',
    includeInteractions = true,
    targetDevice = 'responsive',
  } = options;

  const lines: string[] = [];

  lines.push('Generate code that recreates the following UI design:');
  lines.push('');
  lines.push(`Design description: ${imageDescription}`);
  lines.push('');
  lines.push('Requirements:');
  lines.push(`- Framework: ${framework === 'react' ? 'React with TypeScript' : framework}`);
  lines.push(`- Styling: ${styling === 'tailwind' ? 'Tailwind CSS' : styling}`);
  lines.push(`- Target: ${targetDevice === 'responsive' ? 'Responsive (mobile-first)' : targetDevice}`);

  if (includeInteractions) {
    lines.push('- Include hover states and transitions');
    lines.push('- Add click handlers for interactive elements');
  }

  lines.push('- Use semantic HTML elements');
  lines.push('- No external images (use gradient/color placeholders)');
  lines.push('- Complete, production-ready code');
  lines.push('- No TODOs or placeholder comments');
  lines.push('- Export default at end of file');

  return lines.join('\n');
}

/**
 * Generate a structured analysis prompt for AI vision
 */
export function buildAnalysisPrompt(): string {
  return `Analyze this UI design image and extract:

1. **Layout Type**: single-column, two-column, grid, dashboard, hero-sections, card-list, form
2. **Sections**: List each distinct section (e.g., "hero with large text", "3-column features grid")
3. **Colors**: List the main colors used (hex values if possible)
4. **Text Elements**: Key headings and body text visible
5. **Interactive Elements**: Buttons, inputs, links, cards with their labels
6. **Navigation**: Has navbar? Has footer? Has sidebar?
7. **Design Style**: Modern, minimal, corporate, playful, etc.
8. **Complexity**: Rate 1-10

Respond in JSON format:
{
  "layoutType": "...",
  "sections": ["..."],
  "colors": ["#..."],
  "textElements": [{"type": "heading", "content": "..."}],
  "interactiveElements": [{"type": "button", "label": "..."}],
  "hasNavbar": true/false,
  "hasFooter": true/false,
  "hasSidebar": true/false,
  "designStyle": "...",
  "complexity": 1-10
}`;
}

/**
 * Parse AI vision analysis result into ImageAnalysis
 */
export function parseAnalysisResult(
  json: Record<string, unknown>,
  sourceType: ImageSourceType = 'unknown'
): ImageAnalysis {
  const layoutType = (json.layoutType as string) || 'other';
  const sections = (json.sections as string[]) || [];
  const colors = (json.colors as string[]) || [];
  const textElements = ((json.textElements as Array<{ type: string; content: string }>) || []).map(t => ({
    type: t.type as TextElement['type'],
    content: t.content,
    approximate: true,
  }));
  const interactiveElements = ((json.interactiveElements as Array<{ type: string; label: string }>) || []).map(e => ({
    type: e.type as InteractiveElement['type'],
    label: e.label,
    position: 'content' as const,
  }));

  const complexity = Math.min(10, Math.max(1, (json.complexity as number) || 5));

  const layout: LayoutDescription = {
    type: layoutType as LayoutDescription['type'],
    sections,
    hasNavbar: (json.hasNavbar as boolean) || false,
    hasFooter: (json.hasFooter as boolean) || false,
    hasSidebar: (json.hasSidebar as boolean) || false,
    isResponsive: true,
  };

  // Build code generation prompt from analysis
  const promptParts: string[] = [];
  promptParts.push(`Create a ${layoutType} layout with the following sections:`);
  for (const section of sections) {
    promptParts.push(`- ${section}`);
  }
  if (colors.length > 0) {
    promptParts.push(`\nColor palette: ${colors.join(', ')}`);
  }
  if (textElements.length > 0) {
    promptParts.push(`\nKey text elements:`);
    for (const t of textElements.slice(0, 10)) {
      promptParts.push(`- ${t.type}: "${t.content}"`);
    }
  }
  if (interactiveElements.length > 0) {
    promptParts.push(`\nInteractive elements:`);
    for (const e of interactiveElements.slice(0, 10)) {
      promptParts.push(`- ${e.type}: "${e.label}"`);
    }
  }
  if (layout.hasNavbar) promptParts.push('\nInclude a navigation bar');
  if (layout.hasFooter) promptParts.push('Include a footer');
  if (layout.hasSidebar) promptParts.push('Include a sidebar');

  const codePrompt = buildImagePrompt(promptParts.join('\n'));

  return {
    sourceType,
    layout,
    colors,
    textElements,
    interactiveElements,
    codePrompt,
    complexity,
    confidence: 0.7, // Default confidence for parsed results
  };
}

/**
 * Quick image-to-prompt conversion (without AI vision)
 * Uses heuristics based on image metadata
 */
export function quickImageToPrompt(
  dataUrl: string,
  userDescription?: string
): string {
  const sourceType = detectSourceType(dataUrl);

  const description = userDescription || (
    sourceType === 'wireframe'
      ? 'a wireframe/sketch layout'
      : sourceType === 'mockup'
        ? 'a UI mockup design'
        : 'a website screenshot'
  );

  return buildImagePrompt(
    `Based on the attached image showing ${description}. ` +
    'Recreate the layout, spacing, and visual hierarchy as closely as possible. ' +
    'Use gradient placeholders for any images.',
    {
      framework: 'react',
      styling: 'tailwind',
      includeInteractions: true,
      targetDevice: 'responsive',
    }
  );
}
