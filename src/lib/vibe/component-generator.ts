/**
 * Component Generator (openv0 pattern)
 *
 * Specialized single-component generation mode.
 * Generates isolated React components with proper props, types, and exports.
 */

// ============================================================================
// Types
// ============================================================================

export type ComponentStyle = 'functional' | 'class';
export type ComponentFramework = 'react' | 'vue' | 'svelte';

export interface ComponentSpec {
  /** Component name (PascalCase) */
  name: string;
  /** Description of what the component does */
  description: string;
  /** Props specification */
  props?: PropSpec[];
  /** Whether to include state management */
  hasState?: boolean;
  /** Whether to include animations */
  hasAnimations?: boolean;
  /** Whether to include responsive design */
  isResponsive?: boolean;
  /** Framework (default: react) */
  framework?: ComponentFramework;
  /** Additional styling requirements */
  styling?: string;
}

export interface PropSpec {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface GeneratedComponent {
  name: string;
  code: string;
  types: string;
  testCode?: string;
  storyCode?: string;
  dependencies: string[];
  estimatedTokens: number;
}

// ============================================================================
// Component Generator
// ============================================================================

export class ComponentGenerator {
  /**
   * Generate a prompt for single-component generation
   */
  generatePrompt(spec: ComponentSpec): string {
    const framework = spec.framework || 'react';
    const lines: string[] = [];

    lines.push(`Generate a complete ${framework} component:\n`);
    lines.push(`Component Name: ${spec.name}`);
    lines.push(`Description: ${spec.description}\n`);

    // Props
    if (spec.props && spec.props.length > 0) {
      lines.push('Props:');
      for (const prop of spec.props) {
        const req = prop.required ? '(required)' : '(optional)';
        const def = prop.defaultValue ? ` = ${prop.defaultValue}` : '';
        lines.push(`  - ${prop.name}: ${prop.type} ${req}${def}${prop.description ? ` // ${prop.description}` : ''}`);
      }
      lines.push('');
    }

    // Requirements
    lines.push('Requirements:');
    lines.push('- Complete, production-ready implementation');
    lines.push('- TypeScript types for all props');
    lines.push('- Tailwind CSS for styling');
    if (spec.hasState) lines.push('- Include appropriate state management (useState/useReducer)');
    if (spec.hasAnimations) lines.push('- Include Framer Motion animations');
    if (spec.isResponsive) lines.push('- Responsive design (mobile-first with Tailwind breakpoints)');
    if (spec.styling) lines.push(`- Styling: ${spec.styling}`);
    lines.push('- memo() wrapper for performance');
    lines.push('- displayName set for debugging');
    lines.push('- export default at the end');
    lines.push('- No TODOs, no placeholders');

    return lines.join('\n');
  }

  /**
   * Parse a generated component from AI output
   */
  parseComponent(code: string, spec: ComponentSpec): GeneratedComponent {
    // Extract dependencies from imports
    const dependencies: string[] = [];
    const importPattern = /from\s+['"]([^'"./][^'"]*)['"]/g;
    let match;
    while ((match = importPattern.exec(code)) !== null) {
      const pkg = match[1].split('/')[0];
      if (pkg && !dependencies.includes(pkg)) {
        dependencies.push(pkg);
      }
    }

    // Estimate tokens
    const estimatedTokens = Math.ceil(code.length / 4);

    // Extract types section
    const typesMatch = code.match(/((?:export\s+)?(?:interface|type)\s+\w+[\s\S]*?(?:}|;))/g);
    const types = typesMatch ? typesMatch.join('\n\n') : '';

    return {
      name: spec.name,
      code,
      types,
      dependencies,
      estimatedTokens,
    };
  }

  /**
   * Generate component skeleton (without AI)
   */
  generateSkeleton(spec: ComponentSpec): string {
    const props = spec.props || [];
    const propsInterface = props.length > 0
      ? `interface ${spec.name}Props {\n${props.map(p =>
          `  ${p.name}${p.required ? '' : '?'}: ${p.type};`
        ).join('\n')}\n}`
      : '';

    const propsType = props.length > 0 ? `${spec.name}Props` : '{}';
    const propsDestructure = props.length > 0
      ? `{ ${props.map(p => p.defaultValue ? `${p.name} = ${p.defaultValue}` : p.name).join(', ')} }`
      : '_props';

    return `import { memo${spec.hasState ? ', useState' : ''} } from 'react';
${spec.hasAnimations ? "import { motion } from 'framer-motion';\n" : ''}
${propsInterface ? `${propsInterface}\n` : ''}
export const ${spec.name} = memo(function ${spec.name}(${propsDestructure}: ${propsType}) {
  ${spec.hasState ? 'const [state, setState] = useState(null);\n' : ''}
  return (
    <div className="p-4">
      {/* ${spec.description} */}
      <h2>${spec.name}</h2>
    </div>
  );
});

${spec.name}.displayName = '${spec.name}';
export default ${spec.name};
`;
  }
}

// ============================================================================
// Singleton
// ============================================================================

export const componentGenerator = new ComponentGenerator();
export default componentGenerator;
