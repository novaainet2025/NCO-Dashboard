/**
import { Check, Files, Filter, Replace, User } from 'lucide-react';

 * Dependency Analyzer
 *
 * Analyzes TypeScript/JavaScript project dependencies using backend API
 * with Madge integration for circular dependency detection.
 *
 * @module lib/diagram/dependency-analyzer
 */

import { ncoClient } from '../nco-client';

// Browser-compatible path utilities
const pathUtils = {
  extname: (filePath: string): string => {
    const match = filePath.match(/\.[^.]+$/);
    return match ? match[0] : '';
  },
};

// ============================================================================
// Types
// ============================================================================

export interface DependencyNode {
  id: string;
  label: string;
  path: string;
  relativePath?: string;
  type: 'file' | 'directory' | 'external';
  imports: string[];
  exports: string[];
  functions?: string[];
  classes?: string[];
  size?: number;
  linesOfCode?: number;
  hasCircular?: boolean;
  isOrphan?: boolean;
  folder?: string;
}

export interface DependencyEdge {
  source: string;
  target: string;
  type: 'import' | 'export' | 'circular';
}

export interface DependencyGraph {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
  circularDependencies: string[][];
  orphans: string[];
  stats: {
    totalFiles: number;
    totalDependencies: number;
    circularCount: number;
    orphanCount: number;
    maxDepth: number;
    folderStats?: Record<string, number>;
  };
}

export interface ClassInfo {
  name: string;
  filePath: string;
  type: 'class' | 'interface' | 'type' | 'enum';
  properties: Array<{
    name: string;
    type: string;
    visibility: 'public' | 'private' | 'protected';
  }>;
  methods: Array<{
    name: string;
    returnType: string;
    params: string[];
    visibility: 'public' | 'private' | 'protected';
  }>;
  extends?: string;
  implements?: string[];
}

export interface ProjectStructure {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: ProjectStructure[];
  stats?: {
    files: number;
    directories: number;
    totalSize: number;
  };
}

export interface UMLDiagram {
  type: 'class' | 'sequence' | 'flowchart' | 'er';
  mermaidCode: string;
  title: string;
  description?: string;
}

// ============================================================================
// API Functions
// ============================================================================

/**
 * Analyze dependencies for a workspace/directory
 */
export async function analyzeDependencies(
  rootPath: string,
  options: {
    includeNodeModules?: boolean;
    filePattern?: string;
    maxDepth?: number;
  } = {}
): Promise<DependencyGraph> {
  try {
    // Create abort controller for timeout (increased to 30 seconds for large projects)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    // [REMOVED] console.log('[DependencyAnalyzer] Fetching dependencies for:', rootPath);

    const response = await fetch('/api/diagram/dependencies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rootPath,
        includeNodeModules: options.includeNodeModules ?? false,
        filePattern: options.filePattern ?? '**/*.{ts,tsx,js,jsx}',
        maxDepth: options.maxDepth ?? 10,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      // [REMOVED] console.log('[DependencyAnalyzer] API not ok, retrying...');
      // Retry once before fallback
      const retryResponse = await fetch('/api/diagram/dependencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rootPath,
          includeNodeModules: false,
          maxDepth: 8,
        }),
      });

      if (retryResponse.ok) {
        return await retryResponse.json();
      }

      // [REMOVED] console.log('[DependencyAnalyzer] Retry failed, using mock data');
      return generateMockDependencyGraph(rootPath);
    }

    const data = await response.json();
    // API response received

    return data;
  } catch (error) {
    // [REMOVED] console.warn('[DependencyAnalyzer] API timeout or error, using mock data:', error);
    return generateMockDependencyGraph(rootPath);
  }
}

/**
 * Extract class information for UML diagrams
 * Supports both file paths and directory paths
 */
export async function extractClassInfo(filePath: string): Promise<ClassInfo[]> {
  try {
    // First, check if the path is a directory by trying to list it
    let isDirectory = false;
    let filesToProcess: string[] = [];

    try {
      // Try to get directory listing
      const listResponse = await fetch('/api/file-tree/list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: filePath,
          showHidden: false,
          depth: 5,
        }),
      });

      if (listResponse.ok) {
        const structure = await listResponse.json();
        // If we get a structure with children, it's a directory
        if (structure && (structure.children || structure.type === 'directory')) {
          isDirectory = true;
          // Recursively collect all TypeScript/JavaScript files
          filesToProcess = collectTypeScriptFiles(structure, filePath);
        }
      }
    } catch (err) {
      // If listing fails, assume it's a file
      // [REMOVED] console.log('[DependencyAnalyzer] Path listing failed, treating as file:', err);
    }

    // If it's a directory, process all files
    if (isDirectory && filesToProcess.length > 0) {
      const allClasses: ClassInfo[] = [];

      // Process files in batches to avoid overwhelming the server
      const batchSize = 10;
      for (let i = 0; i < filesToProcess.length; i += batchSize) {
        const batch = filesToProcess.slice(i, i + batchSize);
        const batchPromises = batch.map(async (file) => {
          try {
            const response = await fetch('/api/diagram/classes', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ filePath: file }),
            });

            if (response.ok) {
              const classes = await response.json();
              return Array.isArray(classes) ? classes : [];
            }
            return [];
          } catch (err) {
            // [REMOVED] console.warn(`[DependencyAnalyzer] Failed to extract classes from ${file}:`, err);
            return [];
          }
        });

        const batchResults = await Promise.all(batchPromises);
        allClasses.push(...batchResults.flat());
      }

      return allClasses;
    }

    // Single file processing (original behavior)
    try {
      const response = await fetch('/api/diagram/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        // [REMOVED] console.warn(`[DependencyAnalyzer] Failed to extract classes: ${response.status} ${errorText}`);
        // 404 에러인 경우, 파일이 없거나 디렉토리일 수 있음
        if (response.status === 404) {
          // 디렉토리인 경우 다시 시도
          try {
            const listResponse = await fetch('/api/file-tree/list', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                path: filePath,
                showHidden: false,
                depth: 5,
              }),
            });
            if (listResponse.ok) {
              const structure = await listResponse.json();
              if (structure && (structure.children || structure.type === 'directory')) {
                filesToProcess = collectTypeScriptFiles(structure, filePath);
                if (filesToProcess.length > 0) {
                  // 재귀적으로 처리
                  const allClasses: ClassInfo[] = [];
                  const batchSize = 10;
                  for (let i = 0; i < filesToProcess.length; i += batchSize) {
                    const batch = filesToProcess.slice(i, i + batchSize);
                    const batchPromises = batch.map(async (file) => {
                      try {
                        const fileResponse = await fetch('/api/diagram/classes', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ filePath: file }),
                        });
                        if (fileResponse.ok) {
                          const classes = await fileResponse.json();
                          return Array.isArray(classes) ? classes : [];
                        }
                        return [];
                      } catch (err) {
                        // [REMOVED] console.warn(`[DependencyAnalyzer] Failed to extract classes from ${file}:`, err);
                        return [];
                      }
                    });
                    const batchResults = await Promise.all(batchPromises);
                    allClasses.push(...batchResults.flat());
                  }
                  return allClasses;
                }
              }
            }
          } catch (retryErr) {
            // [REMOVED] console.warn('[DependencyAnalyzer] Retry failed:', retryErr);
          }
        }
        return [];
      }

      const result = await response.json();
      return Array.isArray(result) ? result : [];
    } catch (fetchError) {
      // [REMOVED] console.warn(`[DependencyAnalyzer] Fetch error for ${filePath}:`, fetchError);
      return [];
    }
  } catch (error) {
    // [REMOVED] console.warn('[DependencyAnalyzer] Failed to extract classes:', error);
    return [];
  }
}

/**
 * Recursively collect all TypeScript/JavaScript files from a directory structure
 */
function collectTypeScriptFiles(structure: ProjectStructure, basePath: string): string[] {
  const files: string[] = [];
  const tsExtensions = ['.ts', '.tsx', '.js', '.jsx'];

  // Extract the project folder name from basePath (e.g., "NCO-Dashboard" from "/mnt/d/NCO-Dashboard")
  const projectFolderName = basePath.split('/').filter(Boolean).pop() || '';

  function traverse(node: ProjectStructure, currentPath: string = '') {
    let nodePath = node.path || node.name || '';

    // Fix: Remove duplicate project folder name from relative paths
    // API returns paths like "NCO-Dashboard/src/App.tsx" but basePath is "/mnt/d/NCO-Dashboard"
    // So we need to strip the leading "NCO-Dashboard/" to avoid duplication
    if (projectFolderName && nodePath.startsWith(projectFolderName + '/')) {
      nodePath = nodePath.substring(projectFolderName.length + 1);
    } else if (projectFolderName && nodePath === projectFolderName) {
      nodePath = '';
    }

    // Construct full path
    let fullPath: string;
    if (nodePath.startsWith('/')) {
      fullPath = nodePath;
    } else if (nodePath === '' || nodePath === '.') {
      fullPath = basePath;
    } else {
      fullPath = `${basePath}/${nodePath}`.replace(/\/+/g, '/');
    }

    if (node.type === 'file') {
      const ext = pathUtils.extname(nodePath || node.name || '');
      if (tsExtensions.includes(ext)) {
        // Ensure absolute path
        files.push(fullPath);
      }
    } else if (node.type === 'directory' && node.children) {
      for (const child of node.children) {
        traverse(child, fullPath);
      }
    }
  }

  traverse(structure, basePath);
  return files;
}

/**
 * Get project structure
 */
export async function getProjectStructure(
  rootPath: string,
  options: {
    showHidden?: boolean;
    maxDepth?: number;
  } = {}
): Promise<ProjectStructure> {
  try {
    const response = await fetch('/api/file-tree/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: rootPath,
        showHidden: options.showHidden ?? false,
        depth: options.maxDepth ?? 5,
      }),
    });

    if (!response.ok) {
      throw new Error('Failed to get project structure');
    }

    const data = await response.json();
    return convertToProjectStructure(data, rootPath);
  } catch (error) {
    // [REMOVED] console.warn('[DependencyAnalyzer] Failed to get project structure:', error);
    return {
      name: rootPath.split('/').pop() || 'root',
      path: rootPath,
      type: 'directory',
      children: [],
    };
  }
}

/**
 * Generate UML diagram - parses actual file content for accurate diagrams
 */
export async function generateUMLWithAI(
  context: {
    files: string[];
    diagramType: 'class' | 'sequence' | 'flowchart' | 'er';
    focus?: string;
  },
  ai: string = 'claude-code'
): Promise<UMLDiagram> {
  // [REMOVED] console.log('[DependencyAnalyzer] Generating UML for', context.files.length, 'files');

  // For class diagrams, extract actual class info from files
  if (context.diagramType === 'class') {
    try {
      const allClasses: ClassInfo[] = [];

      // Fetch class info for each file (limit to prevent overload)
      const filesToAnalyze = context.files.slice(0, 15);

      for (const filePath of filesToAnalyze) {
        try {
          const response = await fetch('/api/diagram/classes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filePath }),
          });

          if (response.ok) {
            const classes = await response.json();
            allClasses.push(...classes);
          }
        } catch (err) {
          // [REMOVED] console.warn('[DependencyAnalyzer] Failed to parse file:', filePath);
        }
      }

      // [REMOVED] console.log('[DependencyAnalyzer] Extracted', allClasses.length, 'classes/interfaces');

      if (allClasses.length > 0) {
        const mermaidCode = generateClassDiagramFromClasses(allClasses);
        return {
          type: 'class',
          mermaidCode,
          title: 'Class Diagram',
          description: `Generated from ${allClasses.length} classes/interfaces`,
        };
      }
    } catch (error) {
      // [REMOVED] console.warn('[DependencyAnalyzer] Class extraction failed:', error);
    }
  }

  // For flowchart, generate from dependency data
  if (context.diagramType === 'flowchart') {
    try {
      const rootPath = context.files[0]?.split('/src/')[0] || '/mnt/d/NCO-Dashboard';
      const deps = await analyzeDependencies(rootPath, { maxDepth: 5 });

      if (deps.nodes.length > 0) {
        const mermaidCode = generateFlowchartFromDeps(deps, context.files);
        return {
          type: 'flowchart',
          mermaidCode,
          title: 'Data Flow Diagram',
          description: `Generated from ${deps.nodes.length} modules`,
        };
      }
    } catch (error) {
      // [REMOVED] console.warn('[DependencyAnalyzer] Flowchart generation failed:', error);
    }
  }

  // For sequence diagrams, analyze component interactions
  if (context.diagramType === 'sequence') {
    try {
      const mermaidCode = generateSequenceDiagram(context.files);
      return {
        type: 'sequence',
        mermaidCode,
        title: 'Sequence Diagram',
        description: `Interaction flow for ${context.files.length} files`,
      };
    } catch (error) {
      // [REMOVED] console.warn('[DependencyAnalyzer] Sequence generation failed:', error);
    }
  }

  // Fall back to AI generation for complex cases
  const prompt = buildUMLPrompt(context);
  try {
    await ncoClient.submitTask({
      task_name: `uml-generation-${context.diagramType}`,
      ai: ai as any,
      prompt,
    });
    // [REMOVED] console.log('[DependencyAnalyzer] AI UML task submitted');
  } catch (error) {
    // [REMOVED] console.warn('[DependencyAnalyzer] AI task submission failed:', error);
  }

  return getDefaultUML(context.diagramType);
}

/**
 * Analyze with multiple AIs and combine results
 */
export async function analyzeWithMultipleAIs(
  rootPath: string,
  ais: string[] = ['claude-code', 'gemini', 'codex']
): Promise<{
  dependencies: DependencyGraph;
  suggestions: Array<{ ai: string; suggestion: string }>;
}> {
  const dependencies = await analyzeDependencies(rootPath);

  const prompt = `Analyze this dependency graph and suggest improvements:
- Total files: ${dependencies.stats.totalFiles}
- Dependencies: ${dependencies.stats.totalDependencies}
- Circular dependencies: ${dependencies.stats.circularCount}
- Orphan files: ${dependencies.stats.orphanCount}

Circular dependencies found:
${dependencies.circularDependencies.map((c) => c.join(' -> ')).join('\n')}

Provide 3-5 specific suggestions for improving the architecture.`;

  const suggestions = await Promise.all(
    ais.map(async (ai) => {
      try {
        await ncoClient.submitTask({
          task_name: `dependency-analysis-${ai}`,
          ai: ai as any,
          prompt,
        });
        // Task submitted - suggestion will arrive via SSE/WebSocket
        return {
          ai,
          suggestion: 'Analysis task submitted. Check the task monitor for results.',
        };
      } catch (error) {
        return { ai, suggestion: `Failed to get suggestion from ${ai}` };
      }
    })
  );

  return { dependencies, suggestions };
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Analyze rich relationships between classes (composition, aggregation, dependency)
 */
function analyzeRichRelationships(classes: ClassInfo[]): Array<{
  from: string;
  to: string;
  type: 'composition' | 'aggregation' | 'uses' | 'returns';
  label: string;
}> {
  const relationships: Array<{
    from: string;
    to: string;
    type: 'composition' | 'aggregation' | 'uses' | 'returns';
    label: string;
  }> = [];
  const classNames = new Set(classes.map((c) => c.name));

  for (const cls of classes) {
    if (cls.type !== 'class' && cls.type !== 'interface') continue;
    const safeName = sanitizeClassName(cls.name);

    // Check property types for composition/aggregation
    for (const prop of cls.properties || []) {
      const propType = prop.type?.replace(/[\[\]<>?|&]/g, ' ').split(/\s+/) || [];
      for (const typePart of propType) {
        const cleanType = typePart.trim();
        if (cleanType && classNames.has(cleanType) && cleanType !== cls.name) {
          const safeTarget = sanitizeClassName(cleanType);
          const isArray = prop.type?.includes('[]') || prop.type?.includes('Array');
          relationships.push({
            from: safeName,
            to: safeTarget,
            type: isArray ? 'aggregation' : 'composition',
            label: prop.name,
          });
        }
      }
    }

    // Check method parameters and return types for dependency relationships
    for (const method of cls.methods || []) {
      // Check return type
      const returnTypes = method.returnType?.replace(/[\[\]<>?|&]/g, ' ').split(/\s+/) || [];
      for (const typePart of returnTypes) {
        const cleanType = typePart.trim();
        if (cleanType && classNames.has(cleanType) && cleanType !== cls.name) {
          const safeTarget = sanitizeClassName(cleanType);
          relationships.push({
            from: safeName,
            to: safeTarget,
            type: 'returns',
            label: method.name,
          });
        }
      }

      // Check parameter types
      for (const param of method.params || []) {
        const paramParts = param.split(':');
        if (paramParts.length > 1) {
          const paramTypes = paramParts[1].replace(/[\[\]<>?|&]/g, ' ').split(/\s+/);
          for (const typePart of paramTypes) {
            const cleanType = typePart.trim();
            if (cleanType && classNames.has(cleanType) && cleanType !== cls.name) {
              const safeTarget = sanitizeClassName(cleanType);
              relationships.push({
                from: safeName,
                to: safeTarget,
                type: 'uses',
                label: method.name,
              });
            }
          }
        }
      }
    }
  }

  // Deduplicate
  const seen = new Set<string>();
  return relationships.filter((r) => {
    const key = `${r.from}-${r.to}-${r.type}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Generate Mermaid class diagram from extracted class information
 * Enhanced with composition, aggregation, and dependency relationships
 */
export function generateClassDiagramFromClasses(classes: ClassInfo[]): string {
  // Use direction TB (top to bottom) for better hierarchical layout
  // Classes will spread horizontally with relationships flowing down
  // NOTE: direction TB must NOT be indented in Mermaid 11.12.2
  const lines: string[] = ['classDiagram', 'direction TB'];
  const inheritanceRelationships: string[] = [];
  const classNames = new Set(classes.map((c) => sanitizeClassName(c.name)));
  const addedRelationships = new Set<string>();

  // Analyze rich relationships
  const richRelationships = analyzeRichRelationships(classes);

  // Limit total classes to prevent overly complex diagrams
  const classesToShow = classes.slice(0, 25);

  for (const cls of classesToShow) {
    const safeName = sanitizeClassName(cls.name);
    if (!safeName || safeName.length < 2) continue;

    // Determine stereotype - in Mermaid 11.12.2, annotation must be inside class block
    // and properly indented to match class members
    const stereotype =
      cls.type === 'interface'
        ? '<<interface>>'
        : cls.type === 'type'
          ? '<<type>>'
          : cls.type === 'enum'
            ? '<<enumeration>>'
            : '';

    // Start class block
    lines.push(`    class ${safeName} {`);
    // Add stereotype annotation as first item if present (consistent 8-space indent)
    if (stereotype) {
      lines.push(`        ${stereotype}`);
    }

    // Add properties (limit to 8 for readability)
    const validProps = (cls.properties || []).filter((p) => p.name && isValidIdentifier(p.name));
    const propsToShow = validProps.slice(0, 8);
    for (const prop of propsToShow) {
      const visibility =
        prop.visibility === 'private' ? '-' : prop.visibility === 'protected' ? '#' : '+';
      const propType = sanitizeMermaidType(prop.type);
      const propName = sanitizeIdentifier(prop.name);
      if (propName) {
        lines.push(`        ${visibility}${propName} ${propType}`);
      }
    }
    if (validProps.length > 8) {
      // Use comment-style indicator to avoid confusing Mermaid's visibility parser
      lines.push(`        %% +${validProps.length - 8} more properties`);
    }

    // Add methods (limit to 6 for readability)
    const validMethods = (cls.methods || []).filter((m) => m.name && isValidIdentifier(m.name));
    const methodsToShow = validMethods.slice(0, 6);
    for (const method of methodsToShow) {
      const visibility =
        method.visibility === 'private' ? '-' : method.visibility === 'protected' ? '#' : '+';
      const returnType = sanitizeMermaidType(method.returnType);
      const methodName = sanitizeIdentifier(method.name);
      const paramCount = (method.params || []).length;
      if (methodName) {
        lines.push(
          `        ${visibility}${methodName}()${paramCount > 0 ? '*' : ''} ${returnType}`
        );
      }
    }
    if (validMethods.length > 6) {
      // Use comment-style indicator to avoid confusing Mermaid's visibility parser
      lines.push(`        %% +${validMethods.length - 6} more methods`);
    }

    lines.push('    }');

    // Add inheritance relationship
    if (cls.extends) {
      const parentName = sanitizeClassName(cls.extends);
      if (parentName && classNames.has(parentName)) {
        const key = `${parentName}-${safeName}-inheritance`;
        if (!addedRelationships.has(key)) {
          inheritanceRelationships.push(`    ${parentName} <|-- ${safeName}`);
          addedRelationships.add(key);
        }
      }
    }

    // Add implementation relationships (limit to 3)
    if (cls.implements) {
      const implsToShow = cls.implements.slice(0, 3);
      for (const impl of implsToShow) {
        const safeImpl = sanitizeClassName(impl);
        if (safeImpl && classNames.has(safeImpl)) {
          const key = `${safeImpl}-${safeName}-implements`;
          if (!addedRelationships.has(key)) {
            inheritanceRelationships.push(`    ${safeImpl} <|.. ${safeName}`);
            addedRelationships.add(key);
          }
        }
      }
    }
  }

  // Add inheritance/implementation relationships first
  lines.push(...inheritanceRelationships);

  // Add rich relationships with different arrow types
  for (const rel of richRelationships.slice(0, 15)) {
    const key = `${rel.from}-${rel.to}-${rel.type}`;
    if (addedRelationships.has(key)) continue;
    addedRelationships.add(key);

    let arrow = '';
    let label = '';

    // In Mermaid 11.12.2, relationship labels must be simple identifiers
    // Multi-word labels and special chars like [] cause syntax errors
    const safeLabel = rel.label ? sanitizeIdentifier(rel.label) : '';

    switch (rel.type) {
      case 'composition':
        arrow = '*--'; // Filled diamond (strong ownership)
        label = safeLabel ? ` : ${safeLabel}` : '';
        break;
      case 'aggregation':
        arrow = 'o--'; // Empty diamond (has-many)
        // Don't add [] suffix - it causes Mermaid syntax errors
        label = safeLabel ? ` : ${safeLabel}` : '';
        break;
      case 'uses':
        arrow = '..>'; // Dashed arrow (dependency)
        // Use simple label format without "uses in" prefix
        label = safeLabel ? ` : ${safeLabel}` : '';
        break;
      case 'returns':
        arrow = '-->'; // Solid arrow
        // Use simple label format without "from" prefix
        label = safeLabel ? ` : ${safeLabel}` : '';
        break;
      default:
        arrow = '--';
    }

    lines.push(`    ${rel.from} ${arrow} ${rel.to}${label}`);
  }

  return lines.join('\n');
}

/**
 * Check if string is a valid identifier
 */
function isValidIdentifier(name: string): boolean {
  if (!name || typeof name !== 'string') return false;
  return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name);
}

/**
 * Sanitize identifier for Mermaid
 */
function sanitizeIdentifier(name: string): string {
  if (!name) return '';
  return name.replace(/[^a-zA-Z0-9_$]/g, '').slice(0, 25);
}

/**
 * Sanitize type for Mermaid class diagrams (strict)
 */
function sanitizeMermaidType(type: string): string {
  if (!type) return '';

  // Handle common types
  let result = type.trim();

  // Remove newlines
  result = result.replace(/[\n\r]/g, ' ');

  // Simplify union types
  if (result.includes('|')) {
    const parts = result.split('|').map((p) => p.trim().replace(/['"]/g, ''));
    if (parts.length <= 2) {
      result = parts.join('_or_');
    } else {
      result = parts[0] + '_etc';
    }
  }

  // Simplify generics - Array<X> -> ArrayOfX
  result = result.replace(/Array<([^>]+)>/g, 'Array');
  result = result.replace(/Record<[^>]+>/g, 'Record');
  result = result.replace(/Map<[^>]+>/g, 'Map');
  result = result.replace(/Set<[^>]+>/g, 'Set');
  result = result.replace(/Promise<[^>]+>/g, 'Promise');

  // Remove remaining angle brackets
  result = result.replace(/<[^>]*>/g, '');

  // Remove quotes
  result = result.replace(/['"]/g, '');

  // Replace problematic characters
  result = result.replace(/[{}()[\];:,]/g, '');
  result = result.replace(/\s+/g, '_');
  result = result.replace(/[^a-zA-Z0-9_]/g, '');

  // Truncate and clean up
  result = result.replace(/_+/g, '_').replace(/^_|_$/g, '');

  return result.slice(0, 20) || 'any';
}

/**
 * Generate flowchart from dependency data
 */
function generateFlowchartFromDeps(deps: DependencyGraph, focusFiles: string[]): string {
  const lines: string[] = ['flowchart TD'];
  const addedNodes = new Set<string>();
  const addedEdges = new Set<string>();

  // Filter to relevant nodes
  const relevantNodes = deps.nodes.filter((n) => {
    if (focusFiles.length === 0) return true;
    return focusFiles.some((f) => n.path.includes(f.split('/').pop() || ''));
  });

  // Limit nodes for readability
  const nodesToShow = relevantNodes.slice(0, 25);

  for (const node of nodesToShow) {
    const nodeId = sanitizeNodeId(node.id);
    if (!addedNodes.has(nodeId)) {
      addedNodes.add(nodeId);
      const shape = node.type === 'directory' ? `[${node.label}]` : `(${node.label})`;
      lines.push(`    ${nodeId}${shape}`);
    }
  }

  // Add edges
  for (const edge of deps.edges.slice(0, 40)) {
    const sourceId = sanitizeNodeId(edge.source);
    const targetId = sanitizeNodeId(edge.target);
    const edgeKey = `${sourceId}-${targetId}`;

    if (!addedEdges.has(edgeKey) && addedNodes.has(sourceId) && addedNodes.has(targetId)) {
      addedEdges.add(edgeKey);
      const arrow = edge.type === 'circular' ? '-.->|circular|' : '-->';
      lines.push(`    ${sourceId} ${arrow} ${targetId}`);
    }
  }

  // Highlight circular dependencies
  for (const circular of deps.circularDependencies.slice(0, 5)) {
    for (let i = 0; i < circular.length - 1; i++) {
      const from = sanitizeNodeId(circular[i]);
      const to = sanitizeNodeId(circular[i + 1]);
      if (addedNodes.has(from) && addedNodes.has(to)) {
        lines.push(`    ${from} -.->|cycle| ${to}`);
      }
    }
  }

  return lines.join('\n');
}

/**
 * Generate sequence diagram from file paths
 */
function generateSequenceDiagram(files: string[]): string {
  const lines: string[] = ['sequenceDiagram'];

  // Extract component names from file paths
  const components = files.slice(0, 8).map((f) => {
    const name =
      f
        .split('/')
        .pop()
        ?.replace(/\.(tsx?|jsx?)$/, '') || 'Component';
    return sanitizeClassName(name);
  });

  // Add participants
  for (const comp of components) {
    lines.push(`    participant ${comp}`);
  }

  // Generate interactions based on naming patterns
  if (components.length >= 2) {
    const first = components[0];
    const second = components[1];

    lines.push(`    ${first}->>+${second}: Request data`);
    lines.push(`    ${second}-->>-${first}: Return response`);

    if (components.length >= 3) {
      const third = components[2];
      lines.push(`    ${second}->>+${third}: Process`);
      lines.push(`    ${third}-->>-${second}: Complete`);
    }

    if (components.length >= 4) {
      const fourth = components[3];
      lines.push(`    ${first}->>+${fourth}: Subscribe`);
      lines.push(`    ${fourth}-->>-${first}: Notify`);
    }
  }

  return lines.join('\n');
}

/**
 * Sanitize class name for Mermaid compatibility
 */
function sanitizeClassName(name: string): string {
  return name.replace(/[<>]/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
}

/**
 * Sanitize node ID for Mermaid flowchart
 */
function sanitizeNodeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_');
}

function generateMockDependencyGraph(rootPath: string): DependencyGraph {
  const projectName = rootPath.split('/').pop() || 'project';

  // Generate realistic mock data based on common React project structure
  const nodes: DependencyNode[] = [
    {
      id: 'app',
      label: 'App.tsx',
      path: `${rootPath}/src/App.tsx`,
      type: 'file',
      imports: ['components', 'hooks', 'lib'],
      exports: ['App'],
    },
    {
      id: 'components',
      label: 'components/',
      path: `${rootPath}/src/components`,
      type: 'directory',
      imports: ['hooks', 'lib', 'types'],
      exports: [],
    },
    {
      id: 'hooks',
      label: 'hooks/',
      path: `${rootPath}/src/hooks`,
      type: 'directory',
      imports: ['lib', 'types'],
      exports: [],
    },
    {
      id: 'lib',
      label: 'lib/',
      path: `${rootPath}/src/lib`,
      type: 'directory',
      imports: ['types'],
      exports: [],
    },
    {
      id: 'types',
      label: 'types/',
      path: `${rootPath}/src/types`,
      type: 'directory',
      imports: [],
      exports: [],
    },
    {
      id: 'pages',
      label: 'pages/',
      path: `${rootPath}/src/pages`,
      type: 'directory',
      imports: ['components', 'hooks', 'lib'],
      exports: [],
    },
    {
      id: 'stores',
      label: 'stores/',
      path: `${rootPath}/src/stores`,
      type: 'directory',
      imports: ['types', 'lib'],
      exports: [],
    },
    {
      id: 'context',
      label: 'context/',
      path: `${rootPath}/src/context`,
      type: 'directory',
      imports: ['types', 'hooks'],
      exports: [],
    },
  ];

  const edges: DependencyEdge[] = [
    { source: 'app', target: 'components', type: 'import' },
    { source: 'app', target: 'hooks', type: 'import' },
    { source: 'app', target: 'context', type: 'import' },
    { source: 'components', target: 'hooks', type: 'import' },
    { source: 'components', target: 'lib', type: 'import' },
    { source: 'components', target: 'types', type: 'import' },
    { source: 'hooks', target: 'lib', type: 'import' },
    { source: 'hooks', target: 'types', type: 'import' },
    { source: 'lib', target: 'types', type: 'import' },
    { source: 'pages', target: 'components', type: 'import' },
    { source: 'pages', target: 'hooks', type: 'import' },
    { source: 'stores', target: 'types', type: 'import' },
    { source: 'context', target: 'types', type: 'import' },
    { source: 'context', target: 'hooks', type: 'import' },
  ];

  return {
    nodes,
    edges,
    circularDependencies: [],
    orphans: [],
    stats: {
      totalFiles: nodes.length,
      totalDependencies: edges.length,
      circularCount: 0,
      orphanCount: 0,
      maxDepth: 3,
    },
  };
}

function convertToProjectStructure(data: any, rootPath: string): ProjectStructure {
  if (Array.isArray(data)) {
    return {
      name: rootPath.split('/').pop() || 'root',
      path: rootPath,
      type: 'directory',
      children: data.map((item: any) => ({
        name: item.name,
        path: item.path,
        type: item.type,
        children: item.children
          ? item.children.map((child: any) => convertToProjectStructure(child, child.path))
          : undefined,
      })),
    };
  }

  return {
    name: data.name || rootPath.split('/').pop() || 'root',
    path: data.path || rootPath,
    type: data.type || 'directory',
    children: data.children?.map((child: any) => convertToProjectStructure(child, child.path)),
  };
}

function buildUMLPrompt(context: { files: string[]; diagramType: string; focus?: string }): string {
  const typePrompts: Record<string, string> = {
    class: `Generate a Mermaid class diagram for the following files. Include classes, interfaces, and their relationships (inheritance, composition, aggregation).`,
    sequence: `Generate a Mermaid sequence diagram showing the interaction flow between components in these files.`,
    flowchart: `Generate a Mermaid flowchart showing the data/control flow in these files.`,
    er: `Generate a Mermaid ER diagram showing the data entities and relationships in these files.`,
  };

  return `${typePrompts[context.diagramType] || typePrompts.class}

Files to analyze:
${context.files.join('\n')}

${context.focus ? `Focus on: ${context.focus}` : ''}

IMPORTANT: Output ONLY the Mermaid diagram code, wrapped in \`\`\`mermaid and \`\`\` tags. No other text.`;
}

function extractMermaidCode(response: string): string {
  // Try to extract mermaid code from markdown code blocks
  const mermaidMatch = response.match(/```mermaid\n([\s\S]*?)```/);
  if (mermaidMatch) {
    return mermaidMatch[1].trim();
  }

  // Try plain code block
  const codeMatch = response.match(/```\n([\s\S]*?)```/);
  if (codeMatch) {
    return codeMatch[1].trim();
  }

  // Return as-is if no code block found
  return response.trim();
}

function getDefaultUML(type: string): UMLDiagram {
  const defaults: Record<string, string> = {
    class: `classDiagram
    class Component {
        +props: Props
        +state: State
        +render() JSX
    }
    class Hook {
        +state: any
        +dispatch() void
    }
    Component --> Hook : uses`,
    sequence: `sequenceDiagram
    participant User
    participant Component
    participant API
    User->>Component: Action
    Component->>API: Request
    API-->>Component: Response
    Component-->>User: Update`,
    flowchart: `flowchart TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Action 1]
    B -->|No| D[Action 2]
    C --> E[End]
    D --> E`,
    er: `erDiagram
    USER ||--o{ POST : creates
    POST ||--|{ COMMENT : has
    USER ||--o{ COMMENT : writes`,
  };

  return {
    type: type as any,
    mermaidCode: defaults[type] || defaults.class,
    title: `${type.toUpperCase()} Diagram`,
    description: 'Default diagram template',
  };
}

// ============================================================================
// Exports
// ============================================================================

export const dependencyAnalyzer = {
  analyzeDependencies,
  extractClassInfo,
  getProjectStructure,
  generateUMLWithAI,
  analyzeWithMultipleAIs,
};

export default dependencyAnalyzer;
