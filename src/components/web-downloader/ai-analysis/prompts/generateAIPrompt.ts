/**
 * AI Prompt Generation for Single Component
 * Generate comprehensive prompts for AI code generation tools
 */

import type { ExtractedComponent } from '../types';

interface ComponentJson {
  identity: {
    name: string;
    type: string;
    selector: string;
    id: string;
  };
  styling: {
    classes: string;
    computedStyles: Record<string, string>;
    responsive: unknown[];
  };
  assets: {
    images: string[];
    fonts: string[];
  };
  structure: {
    html: string;
    css: string;
    js: string | null;
  };
  variants: unknown[];
  states: unknown[];
}

/**
 * Generate AI prompt for a single component
 */
export function generateAIPrompt(component: ExtractedComponent): string {
  const classesFound = component.html.match(/class="([^"]*)"/)?.[1] || 'None';
  const computedStyles = JSON.stringify(component.computedStyles || {}, null, 2);

  // Extract images from HTML
  const imageMatches = component.html.match(/src=["']([^"']+)["']/g) || [];
  const images = imageMatches.map((m) => m.replace(/src=["']|["']/g, ''));

  // Build comprehensive JSON structure
  const componentJson: ComponentJson = {
    identity: {
      name: component.name,
      type: component.type,
      selector: component.selector,
      id: component.id,
    },
    styling: {
      classes: classesFound,
      computedStyles: component.computedStyles || {},
      responsive: component.responsive || [],
    },
    assets: {
      images: images,
      fonts: [], // Can be extracted from CSS
    },
    structure: {
      html: component.html,
      css: component.css,
      js: component.js || null,
    },
    variants: component.variants || [],
    states: component.states || [],
  };

  return `### AI / CURSOR TASK: RECONSTRUCT COMPONENT
I need you to recreate a specific UI component from an existing website with 100% pixel-perfect accuracy.
Target Framework: React 19 + Tailwind CSS + Framer Motion.

## 1. COMPONENT IDENTITY
- Name: ${component.name}
- Type: ${component.type}
- HTML Tag: ${component.selector}
- Dimensions: Extracted from Computed Styles

## 2. EXACT STYLING (Tailwind Only)
Classes Found: ${classesFound}

## 3. COMPUTED STYLES (Source of Truth)
\`\`\`json
${computedStyles}
\`\`\`

## 4. HTML STRUCTURE
\`\`\`html
${component.html}
\`\`\`

## 5. CSS RULES (Responsive & Scoped)
\`\`\`css
${component.css}
\`\`\`

${
  component.js
    ? `## 6. JAVASCRIPT (Interactive Elements)
\`\`\`javascript
${component.js}
\`\`\``
    : ''
}

## ${component.js ? '7' : '6'}. ASSETS & IMAGES
${images.length > 0 ? images.map((img, i) => `- Image ${i + 1}: ${img}`).join('\n') : '- No images detected'}

## ${component.js ? '8' : '7'}. COMPLETE JSON STRUCTURE
\`\`\`json
${JSON.stringify(componentJson, null, 2)}
\`\`\`

## INSTRUCTIONS
1. Create a runnable React component using ONLY Tailwind CSS.
2. Follow the computed styles strictly for layout, gaps, and dimensions.
3. Preserve all animations and hover states found in the CSS rules.
4. Include all images with proper placeholder handling.
5. Return the full code for ${component.name}.tsx.
`;
}
