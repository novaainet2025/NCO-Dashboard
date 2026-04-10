/**
import { Check, Image, Link, Tags } from 'lucide-react';

 * HTML to React Converter
 *
 * Converts downloaded HTML files to React/Next.js components
 * with Tailwind CSS styling
 */

import * as fs from 'fs/promises';
import * as path from 'path';

// Note: Install dependencies:
// npm install htmlparser2 dom-serializer domhandler css-what

export interface ConversionOptions {
  useTypeScript?: boolean;
  useTailwind?: boolean;
  useNextImage?: boolean;
  useNextLink?: boolean;
  extractComponents?: boolean;
  componentPrefix?: string;
  outputDir?: string;
}

export interface ConvertedComponent {
  name: string;
  type: 'page' | 'component' | 'layout';
  sourceFile: string;
  outputFile: string;
  code: string;
  imports: string[];
  dependencies: string[];
  isClientComponent: boolean;
  hasInteractivity: boolean;
  warnings: string[];
}

export interface ConversionResult {
  success: boolean;
  components: ConvertedComponent[];
  totalFiles: number;
  convertedFiles: number;
  warnings: string[];
  errors: string[];
}

// HTML attribute to React prop mapping
const ATTR_MAP: Record<string, string> = {
  class: 'className',
  for: 'htmlFor',
  tabindex: 'tabIndex',
  readonly: 'readOnly',
  maxlength: 'maxLength',
  minlength: 'minLength',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
  cellpadding: 'cellPadding',
  cellspacing: 'cellSpacing',
  usemap: 'useMap',
  frameborder: 'frameBorder',
  contenteditable: 'contentEditable',
  crossorigin: 'crossOrigin',
  datetime: 'dateTime',
  enctype: 'encType',
  formaction: 'formAction',
  formenctype: 'formEncType',
  formmethod: 'formMethod',
  formnovalidate: 'formNoValidate',
  formtarget: 'formTarget',
  hreflang: 'hrefLang',
  inputmode: 'inputMode',
  srcdoc: 'srcDoc',
  srclang: 'srcLang',
  srcset: 'srcSet',
};

// Self-closing HTML tags
const VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

// Tags that typically need client-side interactivity
const INTERACTIVE_TAGS = new Set([
  'button',
  'input',
  'select',
  'textarea',
  'form',
  'video',
  'audio',
  'canvas',
  'details',
  'dialog',
]);

// Event attributes that require client component
const EVENT_ATTRS = [
  'onclick',
  'onchange',
  'onsubmit',
  'oninput',
  'onfocus',
  'onblur',
  'onmouseover',
  'onmouseout',
  'onkeydown',
  'onkeyup',
  'onscroll',
];

const DEFAULT_OPTIONS: Required<ConversionOptions> = {
  useTypeScript: true,
  useTailwind: true,
  useNextImage: true,
  useNextLink: true,
  extractComponents: true,
  componentPrefix: '',
  outputDir: './src/components/converted',
};

/**
 * Convert HTML string to React component code
 */
export function htmlToReact(
  html: string,
  componentName: string,
  options: ConversionOptions = {}
): ConvertedComponent {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const warnings: string[] = [];
  const imports: Set<string> = new Set();
  const dependencies: Set<string> = new Set();
  let hasInteractivity = false;
  let isClientComponent = false;

  // Check for interactive elements and event handlers
  const lowerHtml = html.toLowerCase();
  INTERACTIVE_TAGS.forEach((tag) => {
    if (lowerHtml.includes(`<${tag}`)) {
      hasInteractivity = true;
    }
  });

  EVENT_ATTRS.forEach((attr) => {
    if (lowerHtml.includes(attr)) {
      isClientComponent = true;
      warnings.push(`Found ${attr} - requires client component`);
    }
  });

  // Transform HTML to JSX
  let jsx = html;

  // Convert attributes
  Object.entries(ATTR_MAP).forEach(([htmlAttr, reactProp]) => {
    const regex = new RegExp(`\\s${htmlAttr}=`, 'gi');
    jsx = jsx.replace(regex, ` ${reactProp}=`);
  });

  // Convert inline styles to objects
  jsx = jsx.replace(/style="([^"]*)"/g, (match, styleStr) => {
    const styleObj = parseInlineStyle(styleStr);
    return `style={${JSON.stringify(styleObj)}}`;
  });

  // Convert boolean attributes
  jsx = jsx.replace(
    /\s(disabled|checked|selected|readonly|required|hidden|multiple)(?=[\s>])/gi,
    (match, attr) => ` ${attr}={true}`
  );

  // Self-closing tags
  VOID_ELEMENTS.forEach((tag) => {
    const regex = new RegExp(`<${tag}([^>]*)>`, 'gi');
    jsx = jsx.replace(regex, `<${tag}$1 />`);
  });

  // Convert img to Next.js Image
  if (opts.useNextImage) {
    const imgRegex = /<img([^>]*)\/?\s*>/gi;
    if (imgRegex.test(jsx)) {
      imports.add("import Image from 'next/image';");
      jsx = jsx.replace(imgRegex, (match, attrs) => {
        // Extract src and alt
        const srcMatch = attrs.match(/src=["']([^"']*)["']/i);
        const altMatch = attrs.match(/alt=["']([^"']*)["']/i);
        const src = srcMatch ? srcMatch[1] : '/placeholder.png';
        const alt = altMatch ? altMatch[1] : '';

        // Keep other attributes
        const otherAttrs = attrs
          .replace(/src=["'][^"']*["']/i, '')
          .replace(/alt=["'][^"']*["']/i, '')
          .trim();

        return `<Image src="${src}" alt="${alt}" width={800} height={600} ${otherAttrs} />`;
      });
      warnings.push('Images converted to next/image - verify width/height');
    }
  }

  // Convert a[href] to Next.js Link
  if (opts.useNextLink) {
    const linkRegex = /<a([^>]*href=["']([^"']*)["'][^>]*)>([\s\S]*?)<\/a>/gi;
    if (linkRegex.test(jsx)) {
      imports.add("import Link from 'next/link';");
      jsx = jsx.replace(linkRegex, (match, attrs, href, content) => {
        // Check if external link
        if (href.startsWith('http') || href.startsWith('//')) {
          return match; // Keep as regular anchor
        }
        const otherAttrs = attrs.replace(/href=["'][^"']*["']/i, '').trim();
        return `<Link href="${href}" ${otherAttrs}>${content}</Link>`;
      });
    }
  }

  // Clean up comments
  jsx = jsx.replace(/<!--[\s\S]*?-->/g, '{/* $& */}');

  // Generate component code
  const ext = opts.useTypeScript ? 'tsx' : 'jsx';
  const propsType = opts.useTypeScript ? ': React.ComponentProps<"div">' : '';

  const importsStr = Array.from(imports).join('\n');
  const clientDirective = isClientComponent ? "'use client';\n\n" : '';

  const code = `${clientDirective}${importsStr}${importsStr ? '\n\n' : ''}export default function ${componentName}(props${propsType}) {
  return (
    <>
${indentJsx(jsx, 6)}
    </>
  );
}
`;

  return {
    name: componentName,
    type: 'component',
    sourceFile: '',
    outputFile: `${componentName}.${ext}`,
    code,
    imports: Array.from(imports),
    dependencies: Array.from(dependencies),
    isClientComponent,
    hasInteractivity,
    warnings,
  };
}

/**
 * Convert HTML file to React component
 */
export async function convertHtmlFile(
  htmlPath: string,
  options: ConversionOptions = {}
): Promise<ConvertedComponent> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const html = await fs.readFile(htmlPath, 'utf-8');

  // Extract component name from filename
  const filename = path.basename(htmlPath, '.html');
  const componentName = opts.componentPrefix + toPascalCase(filename);

  // Extract body content
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  const content = bodyMatch ? bodyMatch[1] : html;

  const component = htmlToReact(content.trim(), componentName, opts);
  component.sourceFile = htmlPath;
  component.type = filename === 'index' ? 'page' : 'component';

  return component;
}

/**
 * Convert entire downloaded site to React components
 */
export async function convertSite(
  siteDir: string,
  options: ConversionOptions = {}
): Promise<ConversionResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const result: ConversionResult = {
    success: false,
    components: [],
    totalFiles: 0,
    convertedFiles: 0,
    warnings: [],
    errors: [],
  };

  try {
    // Find all HTML files
    const files = await fs.readdir(siteDir, { recursive: true });
    const htmlFiles = files
      .filter((f) => typeof f === 'string' && f.endsWith('.html'))
      .map((f) => path.join(siteDir, f as string));

    result.totalFiles = htmlFiles.length;

    // Create output directory
    await fs.mkdir(opts.outputDir, { recursive: true });

    // Convert each file
    for (const htmlFile of htmlFiles) {
      try {
        const component = await convertHtmlFile(htmlFile, opts);
        component.outputFile = path.join(opts.outputDir, component.outputFile);

        // Write component file
        await fs.writeFile(component.outputFile, component.code);

        result.components.push(component);
        result.convertedFiles++;
        result.warnings.push(...component.warnings.map((w) => `${component.name}: ${w}`));
      } catch (err) {
        result.errors.push(`Failed to convert ${htmlFile}: ${(err as Error).message}`);
      }
    }

    result.success = result.errors.length === 0;
  } catch (err) {
    result.errors.push((err as Error).message);
  }

  return result;
}

/**
 * Generate index file exporting all components
 */
export async function generateIndexFile(
  components: ConvertedComponent[],
  outputDir: string,
  useTypeScript: boolean = true
): Promise<string> {
  const ext = useTypeScript ? 'ts' : 'js';
  const exports = components
    .map((c) => `export { default as ${c.name} } from './${c.name}';`)
    .join('\n');

  const indexPath = path.join(outputDir, `index.${ext}`);
  await fs.writeFile(indexPath, exports);
  return indexPath;
}

// ============= Helper Functions =============

function parseInlineStyle(styleStr: string): Record<string, string> {
  const result: Record<string, string> = {};

  styleStr.split(';').forEach((rule) => {
    const [prop, value] = rule.split(':').map((s) => s.trim());
    if (prop && value) {
      // Convert kebab-case to camelCase
      const camelProp = prop.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
      result[camelProp] = value;
    }
  });

  return result;
}

function toPascalCase(str: string): string {
  return str
    .replace(/[-_](.)/g, (_, char) => char.toUpperCase())
    .replace(/^(.)/, (_, char) => char.toUpperCase());
}

function indentJsx(jsx: string, spaces: number): string {
  const indent = ' '.repeat(spaces);
  return jsx
    .split('\n')
    .map((line) => indent + line)
    .join('\n');
}

export default {
  htmlToReact,
  convertHtmlFile,
  convertSite,
  generateIndexFile,
};
