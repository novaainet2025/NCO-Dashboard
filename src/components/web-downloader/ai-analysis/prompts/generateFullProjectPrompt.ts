/**
 * Full Project Prompt Generation
 * Generate comprehensive prompts for recreating an entire page
 */

import type { PageAnalysis } from '../types';

interface ProjectJson {
  page: {
    url: string;
    title: string;
    downloadedAt: number;
  };
  components: Array<{
    name: string;
    type: string;
    selector: string;
  }>;
  assets: {
    htmlFiles: number;
    cssFiles: number;
    jsFiles: number;
    images: number;
  };
  designTokens: {
    colors: unknown[];
    typography: unknown[];
    spacing: unknown[];
  };
  skills: string[];
  animations: number;
}

/**
 * Generate full project prompt for recreating an entire page
 */
export function generateFullProjectPrompt(page: PageAnalysis): string {
  const componentsSummary = page.components.map((c) => ({
    name: c.name,
    type: c.type,
    selector: c.selector,
  }));

  const designTokens = page.designTokens || {};
  const projectJson: ProjectJson = {
    page: {
      url: page.url,
      title: page.title,
      downloadedAt: page.downloadedAt,
    },
    components: componentsSummary,
    assets: {
      htmlFiles: page.htmlFiles?.length || 0,
      cssFiles: page.cssFiles?.length || 0,
      jsFiles: page.jsFiles?.length || 0,
      images: page.assets?.length || 0,
    },
    designTokens: {
      colors: designTokens.colors?.slice(0, 10) || [],
      typography: designTokens.typography?.slice(0, 5) || [],
      spacing: designTokens.spacing || [],
    },
    skills: page.skills?.map((s: unknown) => (s as { name?: string; type?: string }).name || (s as { name?: string; type?: string }).type || '') || [],
    animations: page.animations?.length || 0,
  };

  return `### AI TASK: RECONSTRUCT FULL PAGE
Rebuild the following page using React 19 + Tailwind CSS + Vite.

## PAGE INFO
- URL: ${page.url}
- Title: ${page.title}
- Downloaded: ${new Date(page.downloadedAt).toISOString()}

## EXTRACTED COMPONENTS (${page.components.length} total)
${componentsSummary.map((c, i) => `${i + 1}. ${c.name} (${c.type}) - ${c.selector}`).join('\n')}

## DESIGN TOKENS
### Colors
${
  (designTokens.colors || [])
    .slice(0, 10)
    .map((c: unknown) => {
      const color = c as { name?: string; value: string };
      return `- ${color.name || color.value}: ${color.value}`;
    })
    .join('\n') || '- No colors extracted'
}

### Typography
${
  (designTokens.typography || [])
    .slice(0, 5)
    .map((t: unknown) => {
      const typo = t as { fontFamily?: string; fontSize?: string };
      return `- ${typo.fontFamily || 'Unknown'}: ${typo.fontSize || 'N/A'}`;
    })
    .join('\n') || '- No typography extracted'
}

## COMPLETE PROJECT JSON
\`\`\`json
${JSON.stringify(projectJson, null, 2)}
\`\`\`

## INSTRUCTIONS
1. Create a complete Vite + React 19 project structure.
2. Implement each component as a separate .tsx file.
3. Use Tailwind CSS for all styling.
4. Apply the extracted design tokens as CSS variables.
5. Ensure pixel-perfect accuracy with the original design.
`;
}
