/**
 * Code Generator
 *
 * Converts design elements to production-ready code
 * Supports: React, Vue, Svelte, HTML, CSS, Tailwind
 */

import type { DesignElement, Fill, RGBAColor, TextStyle, CornerRadius } from '@/types/designer';
import { rgbaToCss, rgbaToHex } from '@/types/designer';

// ============================================================================
// Types
// ============================================================================

export type CodeFramework = 'react' | 'vue' | 'svelte' | 'html';
export type StyleFormat = 'tailwind' | 'css' | 'scss' | 'styled-components' | 'inline';

export interface CodeGeneratorOptions {
  framework: CodeFramework;
  styleFormat: StyleFormat;
  includeComments?: boolean;
  componentName?: string;
  responsive?: boolean;
  typescript?: boolean;
}

export interface GeneratedCode {
  code: string;
  styles?: string;
  language: string;
  framework: CodeFramework;
}

// ============================================================================
// Utility Functions
// ============================================================================

function toPascalCase(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9]/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

function toCamelCase(str: string): string {
  const pascal = toPascalCase(str);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

function toKebabCase(str: string): string {
  return str
    .replace(/[^a-zA-Z0-9]/g, '-')
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function rgbaToTailwindColor(color: RGBAColor): string {
  // Convert 0-1 range to 0-255 for matching
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);

  // Common color mappings (0-255 values)
  const colorMap: Record<string, string> = {
    '255,255,255': 'white',
    '0,0,0': 'black',
    '239,68,68': 'red-500',
    '59,130,246': 'blue-500',
    '16,185,129': 'green-500',
    '245,158,11': 'yellow-500',
    '147,51,234': 'purple-500',
    '236,72,153': 'pink-500',
    '107,114,128': 'gray-500',
    '17,24,39': 'gray-900',
    '249,250,251': 'gray-50',
  };

  const key = `${r},${g},${b}`;
  return colorMap[key] || `[${rgbaToHex(color)}]`;
}

function generateTailwindClasses(element: DesignElement): string[] {
  const classes: string[] = [];

  // Size
  if (element.size.width) classes.push(`w-[${element.size.width}px]`);
  if (element.size.height) classes.push(`h-[${element.size.height}px]`);

  // Position (for absolute positioning)
  if (element.position.x || element.position.y) {
    classes.push('absolute');
    if (element.position.x) classes.push(`left-[${element.position.x}px]`);
    if (element.position.y) classes.push(`top-[${element.position.y}px]`);
  }

  // Corner radius (use topLeft as representative value)
  const cornerRadius = element.cornerRadius?.topLeft || 0;
  if (cornerRadius) {
    if (cornerRadius >= 9999) {
      classes.push('rounded-full');
    } else {
      classes.push(`rounded-[${cornerRadius}px]`);
    }
  }

  // Opacity
  if (element.opacity < 1) {
    classes.push(`opacity-${Math.round(element.opacity * 100)}`);
  }

  // Fills (background)
  if (element.fills.length > 0) {
    const fill = element.fills[0];
    if (fill.visible && fill.type === 'solid' && fill.color) {
      const color = rgbaToTailwindColor(fill.color);
      classes.push(`bg-${color}`);
    }
  }

  // Strokes (border)
  if (element.strokes.length > 0) {
    const stroke = element.strokes[0];
    if (stroke.visible) {
      classes.push(`border-${stroke.width || 1}`);
      const color = rgbaToTailwindColor(stroke.color);
      classes.push(`border-${color}`);
    }
  }

  // Effects (shadows)
  const shadowEffect = element.effects.find(
    (e) => e.visible && (e.type === 'drop-shadow' || e.type === 'inner-shadow')
  );
  if (shadowEffect) {
    classes.push('shadow-lg');
  }

  // Text styles
  if (element.type === 'text' && element.textStyle) {
    const ts = element.textStyle;

    // Font size
    const fontSizeMap: Record<number, string> = {
      12: 'text-xs',
      14: 'text-sm',
      16: 'text-base',
      18: 'text-lg',
      20: 'text-xl',
      24: 'text-2xl',
      30: 'text-3xl',
      36: 'text-4xl',
      48: 'text-5xl',
      60: 'text-6xl',
    };
    classes.push(fontSizeMap[ts.fontSize] || `text-[${ts.fontSize}px]`);

    // Font weight
    const weightMap: Record<number, string> = {
      100: 'font-thin',
      200: 'font-extralight',
      300: 'font-light',
      400: 'font-normal',
      500: 'font-medium',
      600: 'font-semibold',
      700: 'font-bold',
      800: 'font-extrabold',
      900: 'font-black',
    };
    classes.push(weightMap[ts.fontWeight] || 'font-normal');

    // Text color (from fills, not textStyle - textStyle doesn't have color)
    if (element.fills.length > 0) {
      const fill = element.fills[0];
      if (fill.visible && fill.type === 'solid' && fill.color) {
        const color = rgbaToTailwindColor(fill.color);
        classes.push(`text-${color}`);
      }
    }

    // Text alignment
    if (ts.textAlign) {
      classes.push(`text-${ts.textAlign}`);
    }
  }

  return classes;
}

function generateCSSStyles(element: DesignElement): Record<string, string> {
  const styles: Record<string, string> = {};

  // Size
  styles.width = `${element.size.width}px`;
  styles.height = `${element.size.height}px`;

  // Position
  if (element.position.x || element.position.y) {
    styles.position = 'absolute';
    styles.left = `${element.position.x}px`;
    styles.top = `${element.position.y}px`;
  }

  // Corner radius (use topLeft as representative or all corners)
  const cr = element.cornerRadius;
  if (cr && cr.topLeft) {
    if (cr.topLeft === cr.topRight && cr.topLeft === cr.bottomRight && cr.topLeft === cr.bottomLeft) {
      styles.borderRadius = `${cr.topLeft}px`;
    } else {
      styles.borderRadius = `${cr.topLeft}px ${cr.topRight}px ${cr.bottomRight}px ${cr.bottomLeft}px`;
    }
  }

  // Opacity
  if (element.opacity < 1) {
    styles.opacity = String(element.opacity);
  }

  // Rotation
  if (element.rotation) {
    styles.transform = `rotate(${element.rotation}deg)`;
  }

  // Fills
  if (element.fills.length > 0) {
    const fill = element.fills[0];
    if (fill.visible) {
      if (fill.type === 'solid' && fill.color) {
        styles.backgroundColor = rgbaToCss(fill.color);
      } else if (fill.type === 'gradient' && fill.gradient) {
        const stops = fill.gradient.stops
          .map((s) => `${rgbaToCss(s.color)} ${s.position * 100}%`)
          .join(', ');
        if (fill.gradient.type === 'linear') {
          styles.background = `linear-gradient(${fill.gradient.angle || 0}deg, ${stops})`;
        } else if (fill.gradient.type === 'radial') {
          styles.background = `radial-gradient(circle, ${stops})`;
        }
      }
    }
  }

  // Strokes
  if (element.strokes.length > 0) {
    const stroke = element.strokes[0];
    if (stroke.visible) {
      styles.border = `${stroke.width}px solid ${rgbaToCss(stroke.color)}`;
    }
  }

  // Effects
  const shadows: string[] = [];
  element.effects.forEach((effect) => {
    if (!effect.visible) return;
    if (effect.type === 'drop-shadow' || effect.type === 'inner-shadow') {
      const offsetX = 'offsetX' in effect ? effect.offsetX : 0;
      const offsetY = 'offsetY' in effect ? effect.offsetY : 0;
      const blur = 'blur' in effect ? effect.blur : 0;
      const spread = 'spread' in effect ? effect.spread : 0;
      const color = effect.color || { r: 0, g: 0, b: 0, a: 0.25 };
      const inset = effect.type === 'inner-shadow' ? 'inset ' : '';
      shadows.push(`${inset}${offsetX}px ${offsetY}px ${blur}px ${spread}px ${rgbaToCss(color)}`);
    }
  });
  if (shadows.length > 0) {
    styles.boxShadow = shadows.join(', ');
  }

  // Text styles
  if (element.type === 'text' && element.textStyle) {
    const ts = element.textStyle;
    styles.fontFamily = ts.fontFamily;
    styles.fontSize = `${ts.fontSize}px`;
    styles.fontWeight = String(ts.fontWeight);
    if (ts.lineHeight) styles.lineHeight = `${ts.lineHeight}px`;
    if (ts.letterSpacing) styles.letterSpacing = `${ts.letterSpacing}px`;
    if (ts.textAlign) styles.textAlign = ts.textAlign;
    // Text color comes from fills, not textStyle
    if (element.fills.length > 0) {
      const fill = element.fills[0];
      if (fill.visible && fill.type === 'solid' && fill.color) {
        styles.color = rgbaToCss(fill.color);
      }
    }
    if (ts.fontStyle) styles.fontStyle = ts.fontStyle;
    if (ts.textDecoration && ts.textDecoration !== 'none') styles.textDecoration = ts.textDecoration;
  }

  return styles;
}

// ============================================================================
// Code Generator Class
// ============================================================================

export class CodeGenerator {
  private options: CodeGeneratorOptions;

  constructor(options: Partial<CodeGeneratorOptions> = {}) {
    this.options = {
      framework: options.framework || 'react',
      styleFormat: options.styleFormat || 'tailwind',
      includeComments: options.includeComments ?? true,
      componentName: options.componentName || 'GeneratedDesign',
      responsive: options.responsive ?? false,
      typescript: options.typescript ?? true,
    };
  }

  /**
   * Generate code from design elements
   */
  generate(elements: DesignElement[]): GeneratedCode {
    switch (this.options.framework) {
      case 'react':
        return this.generateReact(elements);
      case 'vue':
        return this.generateVue(elements);
      case 'svelte':
        return this.generateSvelte(elements);
      case 'html':
        return this.generateHTML(elements);
      default:
        return this.generateReact(elements);
    }
  }

  /**
   * Generate React component
   */
  private generateReact(elements: DesignElement[]): GeneratedCode {
    const componentName = this.options.componentName || 'GeneratedDesign';
    const useTailwind = this.options.styleFormat === 'tailwind';
    const useTypescript = this.options.typescript;

    let code = '';
    let styles = '';

    // Imports
    if (this.options.includeComments) {
      code += `/**\n * ${componentName}\n * Generated by NCO Designer\n */\n\n`;
    }

    code += `import React from 'react';\n`;
    if (!useTailwind && this.options.styleFormat === 'css') {
      code += `import './${componentName}.css';\n`;
    }
    code += '\n';

    // Component
    const propsType = useTypescript ? `: React.FC` : '';
    code += `export const ${componentName}${propsType} = () => {\n`;
    code += `  return (\n`;
    code += `    <div className="relative">\n`;

    // Generate elements
    elements.forEach((element) => {
      code += this.generateReactElement(element, 3);
    });

    code += `    </div>\n`;
    code += `  );\n`;
    code += `};\n\n`;
    code += `export default ${componentName};\n`;

    // Generate CSS if not using Tailwind
    if (!useTailwind) {
      styles = this.generateCSS(elements);
    }

    return {
      code,
      styles: styles || undefined,
      language: useTypescript ? 'typescript' : 'javascript',
      framework: 'react',
    };
  }

  /**
   * Generate React element
   */
  private generateReactElement(element: DesignElement, indent: number): string {
    const spaces = '  '.repeat(indent);
    const useTailwind = this.options.styleFormat === 'tailwind';

    let tag = 'div';
    if (element.type === 'text') tag = 'span';
    if (element.type === 'ellipse') tag = 'div';

    const className = useTailwind
      ? generateTailwindClasses(element).join(' ')
      : toKebabCase(element.name);

    let code = `${spaces}<${tag}`;

    if (useTailwind) {
      code += ` className="${className}"`;
    } else if (this.options.styleFormat === 'inline') {
      const styles = generateCSSStyles(element);
      const styleString = Object.entries(styles)
        .map(([key, value]) => `${toCamelCase(key)}: '${value}'`)
        .join(', ');
      code += ` style={{ ${styleString} }}`;
    } else {
      code += ` className="${className}"`;
    }

    code += `>\n`;

    // Text content
    if (element.type === 'text' && element.textContent) {
      code += `${spaces}  ${element.textContent.replace(/\n/g, '<br />')}\n`;
    }

    // Children (would be implemented for frames/groups)
    // For now, we're flattening

    code += `${spaces}</${tag}>\n`;

    return code;
  }

  /**
   * Generate Vue component
   */
  private generateVue(elements: DesignElement[]): GeneratedCode {
    const componentName = this.options.componentName || 'GeneratedDesign';
    const useTailwind = this.options.styleFormat === 'tailwind';

    let code = '';

    if (this.options.includeComments) {
      code += `<!--\n  ${componentName}\n  Generated by NCO Designer\n-->\n\n`;
    }

    code += `<template>\n`;
    code += `  <div class="relative">\n`;

    elements.forEach((element) => {
      code += this.generateVueElement(element, 2);
    });

    code += `  </div>\n`;
    code += `</template>\n\n`;

    code += `<script setup>\n`;
    code += `// Component logic here\n`;
    code += `</script>\n\n`;

    if (!useTailwind) {
      code += `<style scoped>\n`;
      code += this.generateCSS(elements);
      code += `</style>\n`;
    }

    return {
      code,
      language: 'vue',
      framework: 'vue',
    };
  }

  /**
   * Generate Vue element
   */
  private generateVueElement(element: DesignElement, indent: number): string {
    const spaces = '  '.repeat(indent);
    const useTailwind = this.options.styleFormat === 'tailwind';

    const tag = element.type === 'text' ? 'span' : 'div';
    const className = useTailwind
      ? generateTailwindClasses(element).join(' ')
      : toKebabCase(element.name);

    let code = `${spaces}<${tag} class="${className}">\n`;

    if (element.type === 'text' && element.textContent) {
      code += `${spaces}  ${element.textContent}\n`;
    }

    code += `${spaces}</${tag}>\n`;

    return code;
  }

  /**
   * Generate Svelte component
   */
  private generateSvelte(elements: DesignElement[]): GeneratedCode {
    const componentName = this.options.componentName || 'GeneratedDesign';
    const useTailwind = this.options.styleFormat === 'tailwind';

    let code = '';

    if (this.options.includeComments) {
      code += `<!--\n  ${componentName}\n  Generated by NCO Designer\n-->\n\n`;
    }

    code += `<script>\n`;
    code += `  // Component logic here\n`;
    code += `</script>\n\n`;

    code += `<div class="relative">\n`;

    elements.forEach((element) => {
      const tag = element.type === 'text' ? 'span' : 'div';
      const className = useTailwind
        ? generateTailwindClasses(element).join(' ')
        : toKebabCase(element.name);

      code += `  <${tag} class="${className}">\n`;
      if (element.type === 'text' && element.textContent) {
        code += `    ${element.textContent}\n`;
      }
      code += `  </${tag}>\n`;
    });

    code += `</div>\n\n`;

    if (!useTailwind) {
      code += `<style>\n`;
      code += this.generateCSS(elements);
      code += `</style>\n`;
    }

    return {
      code,
      language: 'svelte',
      framework: 'svelte',
    };
  }

  /**
   * Generate plain HTML
   */
  private generateHTML(elements: DesignElement[]): GeneratedCode {
    const useTailwind = this.options.styleFormat === 'tailwind';

    let code = '';

    if (this.options.includeComments) {
      code += `<!-- Generated by NCO Designer -->\n\n`;
    }

    code += `<!DOCTYPE html>\n`;
    code += `<html lang="ko">\n`;
    code += `<head>\n`;
    code += `  <meta charset="UTF-8">\n`;
    code += `  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n`;
    code += `  <title>${this.options.componentName || 'Design'}</title>\n`;

    if (useTailwind) {
      code += `  <script src="https://cdn.tailwindcss.com"></script>\n`;
    } else {
      code += `  <style>\n`;
      code += this.generateCSS(elements).split('\n').map(line => `    ${line}`).join('\n');
      code += `\n  </style>\n`;
    }

    code += `</head>\n`;
    code += `<body>\n`;
    code += `  <div class="relative">\n`;

    elements.forEach((element) => {
      const tag = element.type === 'text' ? 'span' : 'div';
      const className = useTailwind
        ? generateTailwindClasses(element).join(' ')
        : toKebabCase(element.name);

      code += `    <${tag} class="${className}">\n`;
      if (element.type === 'text' && element.textContent) {
        code += `      ${element.textContent}\n`;
      }
      code += `    </${tag}>\n`;
    });

    code += `  </div>\n`;
    code += `</body>\n`;
    code += `</html>\n`;

    return {
      code,
      language: 'html',
      framework: 'html',
    };
  }

  /**
   * Generate CSS
   */
  private generateCSS(elements: DesignElement[]): string {
    let css = '';

    elements.forEach((element) => {
      const className = toKebabCase(element.name);
      const styles = generateCSSStyles(element);

      css += `.${className} {\n`;
      Object.entries(styles).forEach(([key, value]) => {
        const cssKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
        css += `  ${cssKey}: ${value};\n`;
      });
      css += `}\n\n`;
    });

    return css;
  }
}

// ============================================================================
// Export singleton instance
// ============================================================================

export const codeGenerator = new CodeGenerator();
