/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck - 임시: 복잡한 타입 문제 해결 필요
/**
import { Component, Factory, File, Files, Group, Library, Section, Signature, Table, Type } from 'lucide-react';

 * Auto Documentation Generator - World-Class UML System
 * Task 3-3: Automatically generates documentation from UML analysis
 *
 * Features:
 * - API documentation generation
 * - Class documentation with methods/properties
 * - Dependency documentation
 * - Mermaid diagram export
 * - Markdown documentation
 * - HTML documentation
 * - Architecture overview
 */

import type { ExtractedFunction, ExtractedClass, ExtractedInterface } from './ast-parser';
import type { DependencyGraph, DependencyConnection } from './deep-dependency-analyzer';
import type { CallGraph, CallChain, EventFlow, APIConnection } from './call-graph-generator';
import type { AIExplanation } from './ai-explainer';
import type { DetectedPattern, PatternAnalysisResult } from './pattern-detector';

// ============================================================================
// Types
// ============================================================================

export interface DocumentationConfig {
  title: string;
  version: string;
  description?: string;
  author?: string;
  outputFormat: OutputFormat;
  includePrivate: boolean;
  includeExamples: boolean;
  includePatterns: boolean;
  includeDiagrams: boolean;
  diagramFormat: DiagramFormat;
  theme: 'light' | 'dark';
  language: 'en' | 'ko';
}

export type OutputFormat = 'markdown' | 'html' | 'json' | 'docx';
export type DiagramFormat = 'mermaid' | 'plantuml' | 'svg';

export interface GeneratedDocument {
  title: string;
  content: string;
  format: OutputFormat;
  sections: DocumentSection[];
  metadata: DocumentMetadata;
  diagrams: GeneratedDiagram[];
}

export interface DocumentSection {
  id: string;
  title: string;
  content: string;
  level: number;
  subsections: DocumentSection[];
  anchor: string;
}

export interface DocumentMetadata {
  generatedAt: Date;
  totalClasses: number;
  totalInterfaces: number;
  totalFunctions: number;
  totalDependencies: number;
  patterns: string[];
  coverage: number;
}

export interface GeneratedDiagram {
  id: string;
  title: string;
  type: 'class' | 'sequence' | 'dependency' | 'architecture' | 'component';
  format: DiagramFormat;
  content: string;
}

// ============================================================================
// Documentation Generator Class
// ============================================================================

export class DocumentationGenerator {
  private config: DocumentationConfig;

  constructor(config: Partial<DocumentationConfig> = {}) {
    this.config = {
      title: 'API Documentation',
      version: '1.0.0',
      outputFormat: 'markdown',
      includePrivate: false,
      includeExamples: true,
      includePatterns: true,
      includeDiagrams: true,
      diagramFormat: 'mermaid',
      theme: 'dark',
      language: 'en',
      ...config,
    };
  }

  /**
   * Generate complete documentation
   */
  generate(
    classes: ExtractedClass[],
    interfaces: ExtractedInterface[],
    functions: ExtractedFunction[],
    dependencyGraph?: DependencyGraph,
    callGraph?: CallGraph,
    patterns?: PatternAnalysisResult,
    explanations?: Map<string, AIExplanation>
  ): GeneratedDocument {
    const sections: DocumentSection[] = [];
    const diagrams: GeneratedDiagram[] = [];

    // Overview section
    sections.push(this.generateOverview(classes, interfaces, functions, patterns));

    // Architecture section (if patterns available)
    if (this.config.includePatterns && patterns) {
      sections.push(this.generateArchitectureSection(patterns));
    }

    // Classes section
    if (classes.length > 0) {
      sections.push(this.generateClassesSection(classes, explanations));
    }

    // Interfaces section
    if (interfaces.length > 0) {
      sections.push(this.generateInterfacesSection(interfaces, explanations));
    }

    // Functions section
    if (functions.length > 0) {
      sections.push(this.generateFunctionsSection(functions, explanations));
    }

    // Dependencies section
    if (dependencyGraph) {
      sections.push(this.generateDependenciesSection(dependencyGraph));
    }

    // Events section
    if (callGraph?.events && callGraph.events.length > 0) {
      sections.push(this.generateEventsSection(callGraph.events));
    }

    // API section
    if (callGraph?.apis && callGraph.apis.length > 0) {
      sections.push(this.generateAPISection(callGraph.apis));
    }

    // Generate diagrams
    if (this.config.includeDiagrams) {
      diagrams.push(...this.generateDiagrams(classes, interfaces, dependencyGraph, callGraph));
    }

    // Build final content
    const content = this.renderDocument(sections, diagrams);

    return {
      title: this.config.title,
      content,
      format: this.config.outputFormat,
      sections,
      metadata: {
        generatedAt: new Date(),
        totalClasses: classes.length,
        totalInterfaces: interfaces.length,
        totalFunctions: functions.length,
        totalDependencies:
          dependencyGraph?.connections?.length || dependencyGraph?.edges?.length || 0,
        patterns: patterns?.patterns.map((p) => p.name) || [],
        coverage: this.calculateCoverage(classes, interfaces, functions),
      },
      diagrams,
    };
  }

  // ============================================================================
  // Section Generators
  // ============================================================================

  private generateOverview(
    classes: ExtractedClass[],
    interfaces: ExtractedInterface[],
    functions: ExtractedFunction[],
    patterns?: PatternAnalysisResult
  ): DocumentSection {
    const stats = {
      classes: classes.length,
      interfaces: interfaces.length,
      functions: functions.length,
      exportedClasses: classes.filter((c) => c.isExported).length,
      exportedFunctions: functions.filter((f) => f.isExported).length,
      asyncFunctions: functions.filter((f) => f.isAsync).length,
    };

    let content = `# ${this.config.title}\n\n`;
    content += `Version: ${this.config.version}\n\n`;

    if (this.config.description) {
      content += `${this.config.description}\n\n`;
    }

    content += `## Overview\n\n`;
    content += `| Metric | Count |\n`;
    content += `|--------|-------|\n`;
    content += `| Classes | ${stats.classes} |\n`;
    content += `| Interfaces | ${stats.interfaces} |\n`;
    content += `| Functions | ${stats.functions} |\n`;
    content += `| Exported Classes | ${stats.exportedClasses} |\n`;
    content += `| Exported Functions | ${stats.exportedFunctions} |\n`;
    content += `| Async Functions | ${stats.asyncFunctions} |\n\n`;

    if (patterns) {
      content += `### Architecture Type\n\n`;
      content += `${this.formatArchitectureType(patterns.architectureType)}\n\n`;

      content += `### Detected Patterns\n\n`;
      content +=
        patterns.patterns
          .map((p) => `- **${p.name}** (${(p.confidence * 100).toFixed(0)}% confidence)`)
          .join('\n') + '\n\n';
    }

    return {
      id: 'overview',
      title: 'Overview',
      content,
      level: 1,
      subsections: [],
      anchor: 'overview',
    };
  }

  private generateArchitectureSection(patterns: PatternAnalysisResult): DocumentSection {
    let content = `## Architecture\n\n`;

    // Architecture type
    content += `### Architecture Type: ${this.formatArchitectureType(patterns.architectureType)}\n\n`;

    // Layer analysis
    if (patterns.layerAnalysis.layers.length > 0) {
      content += `### Layers\n\n`;
      content += `| Layer | Type | Files |\n`;
      content += `|-------|------|-------|\n`;
      patterns.layerAnalysis.layers.forEach((layer) => {
        content += `| ${layer.name} | ${layer.type} | ${layer.files.length} |\n`;
      });
      content += '\n';

      content += `**Cohesion:** ${(patterns.layerAnalysis.cohesion * 100).toFixed(0)}%\n`;
      content += `**Coupling:** ${(patterns.layerAnalysis.coupling * 100).toFixed(0)}%\n\n`;
    }

    // Patterns by category
    content += `### Patterns by Category\n\n`;

    const patternsByCategory = new Map<string, typeof patterns.patterns>();
    patterns.patterns.forEach((p) => {
      if (!patternsByCategory.has(p.category)) {
        patternsByCategory.set(p.category, []);
      }
      patternsByCategory.get(p.category)!.push(p);
    });

    patternsByCategory.forEach((categoryPatterns, category) => {
      content += `#### ${this.capitalize(category)} Patterns\n\n`;
      categoryPatterns.forEach((pattern) => {
        content += `##### ${pattern.name}\n\n`;
        content += `${pattern.description}\n\n`;
        content += `**Confidence:** ${(pattern.confidence * 100).toFixed(0)}%\n\n`;

        if (pattern.participants.length > 0) {
          content += `**Participants:**\n`;
          pattern.participants.forEach((p) => {
            content += `- \`${p.name}\` (${p.role})\n`;
          });
          content += '\n';
        }

        if (pattern.benefits.length > 0) {
          content += `**Benefits:**\n`;
          pattern.benefits.forEach((b) => {
            content += `- ${b}\n`;
          });
          content += '\n';
        }
      });
    });

    // Recommendations
    if (patterns.recommendations.length > 0) {
      content += `### Recommendations\n\n`;
      patterns.recommendations.forEach((rec) => {
        content += `- **${rec.pattern}** (${rec.priority} priority, ${rec.effort} effort)\n`;
        content += `  ${rec.reason}\n\n`;
      });
    }

    return {
      id: 'architecture',
      title: 'Architecture',
      content,
      level: 1,
      subsections: [],
      anchor: 'architecture',
    };
  }

  private generateClassesSection(
    classes: ExtractedClass[],
    explanations?: Map<string, AIExplanation>
  ): DocumentSection {
    let content = `## Classes\n\n`;

    const sortedClasses = [...classes].sort((a, b) => a.name.localeCompare(b.name));

    sortedClasses.forEach((cls) => {
      if (!this.config.includePrivate && !cls.isExported) return;

      content += `### ${cls.name}\n\n`;

      // File location
      content += `📁 \`${cls.location.filePath}:${cls.location.startLine}\`\n\n`;

      // Type badges
      const badges: string[] = [];
      if (cls.isAbstract) badges.push('`abstract`');
      if (cls.isExported) badges.push('`exported`');
      if (badges.length > 0) {
        content += badges.join(' ') + '\n\n';
      }

      // AI explanation if available
      const explanation = explanations?.get(`class-${cls.name}`);
      if (explanation) {
        content += `> ${explanation.summary}\n\n`;
      }

      // Inheritance
      if (cls.extends) {
        content += `**Extends:** \`${cls.extends}\`\n\n`;
      }

      if (cls.implements && cls.implements.length > 0) {
        content += `**Implements:** ${cls.implements.map((i) => `\`${i}\``).join(', ')}\n\n`;
      }

      // Properties
      const visibleProps = this.config.includePrivate
        ? cls.properties
        : cls.properties.filter((p) => p.visibility !== 'private');

      if (visibleProps.length > 0) {
        content += `#### Properties\n\n`;
        content += `| Name | Type | Visibility | Static | Description |\n`;
        content += `|------|------|------------|--------|-------------|\n`;
        visibleProps.forEach((prop) => {
          const staticBadge = prop.isStatic ? '✓' : '';
          content += `| ${prop.name} | \`${prop.type}\` | ${prop.visibility} | ${staticBadge} | |\n`;
        });
        content += '\n';
      }

      // Methods
      const visibleMethods = this.config.includePrivate
        ? cls.methods
        : cls.methods.filter((m) => m.visibility !== 'private');

      if (visibleMethods.length > 0) {
        content += `#### Methods\n\n`;
        visibleMethods.forEach((method) => {
          const asyncBadge = method.isAsync ? ' `async`' : '';
          const staticBadge = method.isStatic ? ' `static`' : '';
          const abstractBadge = method.isAbstract ? ' `abstract`' : '';

          content += `##### ${method.name}${asyncBadge}${staticBadge}${abstractBadge}\n\n`;

          // Signature
          const params = method.parameters
            .map((p) => `${p.name}${p.isOptional ? '?' : ''}: ${p.type}`)
            .join(', ');
          content += `\`\`\`typescript\n${method.name}(${params}): ${method.returnType}\n\`\`\`\n\n`;

          // Parameters table
          if (method.parameters.length > 0) {
            content += `| Parameter | Type | Optional | Description |\n`;
            content += `|-----------|------|----------|-------------|\n`;
            method.parameters.forEach((param) => {
              const optional = param.isOptional ? '✓' : '';
              content += `| ${param.name} | \`${param.type}\` | ${optional} | |\n`;
            });
            content += '\n';
          }

          // JSDoc
          if (method.jsDoc) {
            content += `${method.jsDoc}\n\n`;
          }
        });
      }

      content += '---\n\n';
    });

    return {
      id: 'classes',
      title: 'Classes',
      content,
      level: 1,
      subsections: [],
      anchor: 'classes',
    };
  }

  private generateInterfacesSection(
    interfaces: ExtractedInterface[],
    explanations?: Map<string, AIExplanation>
  ): DocumentSection {
    let content = `## Interfaces\n\n`;

    const sortedInterfaces = [...interfaces].sort((a, b) => a.name.localeCompare(b.name));

    sortedInterfaces.forEach((iface) => {
      if (!this.config.includePrivate && !iface.isExported) return;

      content += `### ${iface.name}\n\n`;

      content += `📁 \`${iface.location.filePath}:${iface.location.startLine}\`\n\n`;

      if (iface.isExported) {
        content += '`exported`\n\n';
      }

      // AI explanation
      const explanation = explanations?.get(`interface-${iface.name}`);
      if (explanation) {
        content += `> ${explanation.summary}\n\n`;
      }

      // Extends
      if (iface.extends && iface.extends.length > 0) {
        content += `**Extends:** ${iface.extends.map((e) => `\`${e}\``).join(', ')}\n\n`;
      }

      // Properties
      if (iface.properties.length > 0) {
        content += `#### Properties\n\n`;
        content += `| Name | Type | Optional | Readonly | Description |\n`;
        content += `|------|------|----------|----------|-------------|\n`;
        iface.properties.forEach((prop) => {
          const optional = prop.isOptional ? '✓' : '';
          const readonly = prop.isReadonly ? '✓' : '';
          content += `| ${prop.name} | \`${prop.type}\` | ${optional} | ${readonly} | |\n`;
        });
        content += '\n';
      }

      // Methods
      if (iface.methods.length > 0) {
        content += `#### Methods\n\n`;
        iface.methods.forEach((method) => {
          const params = method.parameters
            .map((p) => `${p.name}${p.isOptional ? '?' : ''}: ${p.type}`)
            .join(', ');
          content += `- \`${method.name}(${params}): ${method.returnType}\`\n`;
        });
        content += '\n';
      }

      content += '---\n\n';
    });

    return {
      id: 'interfaces',
      title: 'Interfaces',
      content,
      level: 1,
      subsections: [],
      anchor: 'interfaces',
    };
  }

  private generateFunctionsSection(
    functions: ExtractedFunction[],
    explanations?: Map<string, AIExplanation>
  ): DocumentSection {
    let content = `## Functions\n\n`;

    // Group by file
    const functionsByFile = new Map<string, ExtractedFunction[]>();
    functions.forEach((fn) => {
      if (!this.config.includePrivate && !fn.isExported) return;

      const file = fn.location.filePath;
      if (!functionsByFile.has(file)) {
        functionsByFile.set(file, []);
      }
      functionsByFile.get(file)!.push(fn);
    });

    functionsByFile.forEach((fileFunctions, file) => {
      const fileName = file.split('/').pop() || file;
      content += `### ${fileName}\n\n`;

      fileFunctions.forEach((fn) => {
        const asyncBadge = fn.isAsync ? ' `async`' : '';
        const exportedBadge = fn.isExported ? ' `exported`' : '';

        content += `#### ${fn.name}${asyncBadge}${exportedBadge}\n\n`;

        // AI explanation
        const explanation = explanations?.get(`fn-${fn.name}`);
        if (explanation) {
          content += `> ${explanation.summary}\n\n`;
        }

        // Signature
        const params = fn.parameters
          .map((p) => `${p.name}${p.isOptional ? '?' : ''}: ${p.type}`)
          .join(', ');
        content += `\`\`\`typescript\n`;
        content += `${fn.isAsync ? 'async ' : ''}function ${fn.name}(${params}): ${fn.returnType}\n`;
        content += `\`\`\`\n\n`;

        // Parameters
        if (fn.parameters.length > 0) {
          content += `**Parameters:**\n\n`;
          content += `| Name | Type | Optional | Default | Description |\n`;
          content += `|------|------|----------|---------|-------------|\n`;
          fn.parameters.forEach((param) => {
            const optional = param.isOptional ? '✓' : '';
            const defaultVal = param.defaultValue || '-';
            content += `| ${param.name} | \`${param.type}\` | ${optional} | ${defaultVal} | |\n`;
          });
          content += '\n';
        }

        // Returns
        content += `**Returns:** \`${fn.returnType}\`\n\n`;

        // Complexity
        if (fn.complexity && fn.complexity > 1) {
          const complexityClass = fn.complexity > 10 ? '🔴' : fn.complexity > 5 ? '🟡' : '🟢';
          content += `**Complexity:** ${complexityClass} ${fn.complexity}\n\n`;
        }

        // JSDoc
        if (fn.jsDoc) {
          content += `${fn.jsDoc}\n\n`;
        }

        // Example
        if (this.config.includeExamples && explanation?.suggestions?.length) {
          const exampleSuggestion = explanation.suggestions.find((s) => s.codeExample);
          if (exampleSuggestion) {
            content += `**Example:**\n\n`;
            content += `\`\`\`typescript\n${exampleSuggestion.codeExample}\n\`\`\`\n\n`;
          }
        }
      });
    });

    return {
      id: 'functions',
      title: 'Functions',
      content,
      level: 1,
      subsections: [],
      anchor: 'functions',
    };
  }

  private generateDependenciesSection(graph: DependencyGraph): DocumentSection {
    let content = `## Dependencies\n\n`;

    // Summary
    content += `### Summary\n\n`;
    const connections = graph.connections || graph.edges || [];
    content += `- Total Dependencies: ${connections.length}\n`;
    content += `- Files Analyzed: ${graph.nodes.size}\n\n`;

    // Dependency types
    const typeCount = new Map<string, number>();
    connections.forEach((conn) => {
      typeCount.set(conn.type, (typeCount.get(conn.type) || 0) + 1);
    });

    content += `### Dependency Types\n\n`;
    content += `| Type | Count |\n`;
    content += `|------|-------|\n`;
    typeCount.forEach((count, type) => {
      content += `| ${type} | ${count} |\n`;
    });
    content += '\n';

    // Hotspots
    if (
      graph.analysis &&
      Array.isArray((graph as any).analysis?.hotspots) &&
      (graph as any).analysis.hotspots.length > 0
    ) {
      content += `### Dependency Hotspots\n\n`;
      content += `These files have the highest number of dependencies:\n\n`;
      (graph as any).analysis.hotspots.slice(0, 10).forEach((hotspot: any) => {
        content += `- **${hotspot.file}**: ${hotspot.inDegree} incoming, ${hotspot.outDegree} outgoing\n`;
      });
      content += '\n';
    }

    // Circular dependencies
    if (
      graph.analysis &&
      Array.isArray((graph as any).analysis?.circularDependencies) &&
      (graph as any).analysis.circularDependencies.length > 0
    ) {
      content += `### ⚠️ Circular Dependencies\n\n`;
      (graph as any).analysis.circularDependencies.forEach((cycle: string[]) => {
        content += `- ${cycle.join(' → ')}\n`;
      });
      content += '\n';
    }

    // Dependencies by file
    content += `### Dependencies by File\n\n`;

    const fileConnections = new Map<string, DependencyConnection[]>();
    connections.forEach((conn) => {
      const sourceFile = conn.location?.file || 'unknown';
      if (!fileConnections.has(sourceFile)) {
        fileConnections.set(sourceFile, []);
      }
      fileConnections.get(sourceFile)!.push(conn);
    });

    fileConnections.forEach((connections, file) => {
      const fileName = file.split('/').pop() || file;
      content += `#### ${fileName}\n\n`;

      connections.slice(0, 20).forEach((conn) => {
        content += `- \`${conn.source}\` **${conn.type}** \`${conn.target}\`\n`;
      });

      if (connections.length > 20) {
        content += `- ... and ${connections.length - 20} more\n`;
      }
      content += '\n';
    });

    return {
      id: 'dependencies',
      title: 'Dependencies',
      content,
      level: 1,
      subsections: [],
      anchor: 'dependencies',
    };
  }

  private generateEventsSection(events: EventFlow[]): DocumentSection {
    let content = `## Events\n\n`;

    content += `Total Events: ${events.length}\n\n`;

    events.forEach((event) => {
      content += `### ${event.eventName}\n\n`;

      content += `**Type:** ${event.isCustomEvent ? 'Custom Event' : 'Standard Event'}\n\n`;

      // Emitters
      content += `**Emitters (${event.emitters.length}):**\n`;
      event.emitters.forEach((emitter) => {
        content += `- \`${emitter.nodeId}\` via \`${emitter.method}()\` at ${emitter.filePath}:${emitter.line}\n`;
      });
      content += '\n';

      // Listeners
      content += `**Listeners (${event.listeners.length}):**\n`;
      event.listeners.forEach((listener) => {
        content += `- \`${listener.handler}\` via \`${listener.method}()\` at ${listener.filePath}:${listener.line}\n`;
      });
      content += '\n';

      content += '---\n\n';
    });

    return {
      id: 'events',
      title: 'Events',
      content,
      level: 1,
      subsections: [],
      anchor: 'events',
    };
  }

  private generateAPISection(apis: APIConnection[]): DocumentSection {
    let content = `## API Endpoints\n\n`;

    // Group by internal/external
    const internal = apis.filter((a) => !a.isExternal);
    const external = apis.filter((a) => a.isExternal);

    if (internal.length > 0) {
      content += `### Internal APIs\n\n`;
      content += `| Method | Endpoint | Callers |\n`;
      content += `|--------|----------|--------|\n`;
      internal.forEach((api) => {
        content += `| \`${api.method}\` | \`${api.endpoint}\` | ${api.callers.length} |\n`;
      });
      content += '\n';
    }

    if (external.length > 0) {
      content += `### External APIs\n\n`;
      content += `| Method | Endpoint | Library | Callers |\n`;
      content += `|--------|----------|---------|--------|\n`;
      external.forEach((api) => {
        const library = api.callers[0]?.library || 'unknown';
        content += `| \`${api.method}\` | \`${api.endpoint}\` | ${library} | ${api.callers.length} |\n`;
      });
      content += '\n';
    }

    // Detailed API documentation
    content += `### API Details\n\n`;

    apis.forEach((api) => {
      content += `#### \`${api.method}\` ${api.endpoint}\n\n`;

      if (api.authentication) {
        content += `**Authentication:** ${api.authentication}\n\n`;
      }

      content += `**Callers:**\n`;
      api.callers.forEach((caller) => {
        const errorHandling = caller.errorHandling ? '✓' : '✗';
        content += `- \`${caller.nodeId}\` (${caller.library}) - Error handling: ${errorHandling}\n`;
      });
      content += '\n';

      if (api.handlers && api.handlers.length > 0) {
        content += `**Handlers:**\n`;
        api.handlers.forEach((handler) => {
          content += `- \`${handler.nodeId}\` (${handler.framework})\n`;
          if (handler.middleware.length > 0) {
            content += `  Middleware: ${handler.middleware.join(', ')}\n`;
          }
        });
        content += '\n';
      }
    });

    return {
      id: 'api',
      title: 'API Endpoints',
      content,
      level: 1,
      subsections: [],
      anchor: 'api',
    };
  }

  // ============================================================================
  // Diagram Generation
  // ============================================================================

  private generateDiagrams(
    classes: ExtractedClass[],
    interfaces: ExtractedInterface[],
    dependencyGraph?: DependencyGraph,
    callGraph?: CallGraph
  ): GeneratedDiagram[] {
    const diagrams: GeneratedDiagram[] = [];

    // Class diagram
    if (classes.length > 0 || interfaces.length > 0) {
      diagrams.push(this.generateClassDiagram(classes, interfaces));
    }

    // Dependency diagram
    if (dependencyGraph && dependencyGraph.connections.length > 0) {
      diagrams.push(this.generateDependencyDiagram(dependencyGraph));
    }

    // Sequence diagram (for call chains)
    if (callGraph && callGraph.chains.length > 0) {
      diagrams.push(this.generateSequenceDiagram(callGraph));
    }

    // Component diagram
    if (dependencyGraph) {
      diagrams.push(this.generateComponentDiagram(dependencyGraph));
    }

    return diagrams;
  }

  private generateClassDiagram(
    classes: ExtractedClass[],
    interfaces: ExtractedInterface[]
  ): GeneratedDiagram {
    let content = '```mermaid\nclassDiagram\n';

    // Add interfaces
    interfaces.forEach((iface) => {
      content += `    class ${this.sanitizeName(iface.name)} {\n`;
      content += `        <<interface>>\n`;
      iface.properties.forEach((prop) => {
        const optional = prop.isOptional ? '?' : '';
        content += `        +${prop.name}${optional}: ${this.sanitizeType(prop.type)}\n`;
      });
      iface.methods.forEach((method) => {
        const params = method.parameters
          .map((p) => `${p.name}: ${this.sanitizeType(p.type)}`)
          .join(', ');
        content += `        +${method.name}(${params}) ${this.sanitizeType(method.returnType)}\n`;
      });
      content += `    }\n`;
    });

    // Add classes
    classes.forEach((cls) => {
      content += `    class ${this.sanitizeName(cls.name)} {\n`;
      if (cls.isAbstract) {
        content += `        <<abstract>>\n`;
      }

      // Properties (limited)
      const visibleProps = cls.properties.slice(0, 5);
      visibleProps.forEach((prop) => {
        const visibility = this.getVisibilitySymbol(prop.visibility);
        content += `        ${visibility}${prop.name}: ${this.sanitizeType(prop.type)}\n`;
      });
      if (cls.properties.length > 5) {
        content += `        ...\n`;
      }

      // Methods (limited)
      const visibleMethods = cls.methods.slice(0, 5);
      visibleMethods.forEach((method) => {
        const visibility = this.getVisibilitySymbol(method.visibility);
        const params = method.parameters.length > 0 ? '...' : '';
        content += `        ${visibility}${method.name}(${params}) ${this.sanitizeType(method.returnType)}\n`;
      });
      if (cls.methods.length > 5) {
        content += `        ...\n`;
      }

      content += `    }\n`;

      // Relationships
      if (cls.extends) {
        content += `    ${this.sanitizeName(cls.extends)} <|-- ${this.sanitizeName(cls.name)}\n`;
      }
      cls.implements?.forEach((impl) => {
        content += `    ${this.sanitizeName(impl)} <|.. ${this.sanitizeName(cls.name)}\n`;
      });
    });

    content += '```\n';

    return {
      id: 'class-diagram',
      title: 'Class Diagram',
      type: 'class',
      format: this.config.diagramFormat,
      content,
    };
  }

  private generateDependencyDiagram(graph: DependencyGraph): GeneratedDiagram {
    let content = '```mermaid\ngraph LR\n';

    const connections = graph.connections || graph.edges || [];
    // Limit connections for readability
    const limitedConnections = connections.slice(0, 30);

    limitedConnections.forEach((conn, idx) => {
      const sourceName = this.sanitizeName(conn.source.split('/').pop() || conn.source);
      const targetName = this.sanitizeName(conn.target.split('/').pop() || conn.target);
      const arrow = this.getDependencyArrow(conn.type);

      content += `    ${sourceName}_${idx} ${arrow} ${targetName}_${idx}\n`;
    });

    if (connections.length > 30) {
      content += `    note[... and ${connections.length - 30} more dependencies]\n`;
    }

    content += '```\n';

    return {
      id: 'dependency-diagram',
      title: 'Dependency Graph',
      type: 'dependency',
      format: this.config.diagramFormat,
      content,
    };
  }

  private generateSequenceDiagram(callGraph: CallGraph): GeneratedDiagram {
    let content = '```mermaid\nsequenceDiagram\n';

    // Take first few chains
    const limitedChains = callGraph.chains.slice(0, 3);

    limitedChains.forEach((chain) => {
      if (chain.nodes.length < 2) return;

      chain.edges.slice(0, 5).forEach((edgeId) => {
        const edge = callGraph.edges.get(edgeId);
        if (!edge) return;

        const source = callGraph.nodes.get(edge.source);
        const target = callGraph.nodes.get(edge.target);

        if (source && target) {
          const sourceName = this.sanitizeName(source.name);
          const targetName = this.sanitizeName(target.name);
          const arrow = edge.isAsync ? '-->>' : '->>';

          content += `    ${sourceName}${arrow}${targetName}: ${edge.type}\n`;
        }
      });
    });

    content += '```\n';

    return {
      id: 'sequence-diagram',
      title: 'Sequence Diagram',
      type: 'sequence',
      format: this.config.diagramFormat,
      content,
    };
  }

  private generateComponentDiagram(graph: DependencyGraph): GeneratedDiagram {
    let content = '```mermaid\ngraph TB\n';

    // Group by directory/module
    const modules = new Map<string, string[]>();

    graph.nodes.forEach((node, filePath) => {
      const parts = filePath.split('/');
      const module = parts.length > 2 ? parts.slice(-2, -1)[0] : 'root';

      if (!modules.has(module)) {
        modules.set(module, []);
      }
      modules.get(module)!.push(node.name);
    });

    // Create subgraphs for modules
    modules.forEach((files, module) => {
      content += `    subgraph ${this.sanitizeName(module)}\n`;
      files.slice(0, 5).forEach((file) => {
        content += `        ${this.sanitizeName(file)}\n`;
      });
      content += `    end\n`;
    });

    content += '```\n';

    return {
      id: 'component-diagram',
      title: 'Component Diagram',
      type: 'component',
      format: this.config.diagramFormat,
      content,
    };
  }

  // ============================================================================
  // Rendering
  // ============================================================================

  private renderDocument(sections: DocumentSection[], diagrams: GeneratedDiagram[]): string {
    switch (this.config.outputFormat) {
      case 'html':
        return this.renderHTML(sections, diagrams);
      case 'json':
        return this.renderJSON(sections, diagrams);
      default:
        return this.renderMarkdown(sections, diagrams);
    }
  }

  private renderMarkdown(sections: DocumentSection[], diagrams: GeneratedDiagram[]): string {
    let content = '';

    // Table of contents
    content += `## Table of Contents\n\n`;
    sections.forEach((section) => {
      content += `- [${section.title}](#${section.anchor})\n`;
    });
    content += '\n---\n\n';

    // Sections
    sections.forEach((section) => {
      content += section.content;
    });

    // Diagrams section
    if (diagrams.length > 0) {
      content += `## Diagrams\n\n`;
      diagrams.forEach((diagram) => {
        content += `### ${diagram.title}\n\n`;
        content += diagram.content;
        content += '\n';
      });
    }

    // Footer
    content += `\n---\n\n`;
    content += `*Generated on ${new Date().toISOString()}*\n`;

    return content;
  }

  private renderHTML(sections: DocumentSection[], diagrams: GeneratedDiagram[]): string {
    const isDark = this.config.theme === 'dark';
    const bgColor = isDark ? '#1e293b' : '#ffffff';
    const textColor = isDark ? '#e2e8f0' : '#1e293b';

    let html = `<!DOCTYPE html>
<html lang="${this.config.language}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${this.config.title}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background-color: ${bgColor};
            color: ${textColor};
            line-height: 1.6;
            max-width: 1200px;
            margin: 0 auto;
            padding: 2rem;
        }
        pre {
            background-color: ${isDark ? '#0f172a' : '#f1f5f9'};
            padding: 1rem;
            border-radius: 0.5rem;
            overflow-x: auto;
        }
        code {
            background-color: ${isDark ? '#334155' : '#e2e8f0'};
            padding: 0.2rem 0.4rem;
            border-radius: 0.25rem;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 1rem 0;
        }
        th, td {
            border: 1px solid ${isDark ? '#475569' : '#cbd5e1'};
            padding: 0.5rem;
            text-align: left;
        }
        th {
            background-color: ${isDark ? '#334155' : '#f1f5f9'};
        }
        h1, h2, h3, h4, h5, h6 {
            margin-top: 2rem;
        }
        a {
            color: #3b82f6;
        }
        blockquote {
            border-left: 4px solid #3b82f6;
            margin: 1rem 0;
            padding-left: 1rem;
            color: ${isDark ? '#94a3b8' : '#64748b'};
        }
        .toc {
            background-color: ${isDark ? '#334155' : '#f1f5f9'};
            padding: 1rem;
            border-radius: 0.5rem;
            margin-bottom: 2rem;
        }
    </style>
</head>
<body>
`;

    // TOC
    html += `<nav class="toc"><h2>Table of Contents</h2><ul>`;
    sections.forEach((section) => {
      html += `<li><a href="#${section.anchor}">${section.title}</a></li>`;
    });
    html += `</ul></nav>`;

    // Convert markdown sections to HTML
    sections.forEach((section) => {
      html += `<section id="${section.anchor}">`;
      html += this.markdownToHTML(section.content);
      html += `</section>`;
    });

    // Diagrams
    if (diagrams.length > 0) {
      html += `<section id="diagrams"><h2>Diagrams</h2>`;
      diagrams.forEach((diagram) => {
        html += `<h3>${diagram.title}</h3>`;
        html += `<pre>${this.escapeHTML(diagram.content)}</pre>`;
      });
      html += `</section>`;
    }

    html += `<footer><p><em>Generated on ${new Date().toISOString()}</em></p></footer>`;
    html += `</body></html>`;

    return html;
  }

  private renderJSON(sections: DocumentSection[], diagrams: GeneratedDiagram[]): string {
    return JSON.stringify(
      {
        title: this.config.title,
        version: this.config.version,
        generatedAt: new Date().toISOString(),
        sections: sections.map((s) => ({
          id: s.id,
          title: s.title,
          anchor: s.anchor,
          content: s.content,
        })),
        diagrams: diagrams.map((d) => ({
          id: d.id,
          title: d.title,
          type: d.type,
          format: d.format,
          content: d.content,
        })),
      },
      null,
      2
    );
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  private calculateCoverage(
    classes: ExtractedClass[],
    interfaces: ExtractedInterface[],
    functions: ExtractedFunction[]
  ): number {
    const total = classes.length + interfaces.length + functions.length;
    if (total === 0) return 0;

    let documented = 0;

    classes.forEach((cls) => {
      if (cls.jsDoc) documented++;
      cls.methods.forEach((m) => {
        if (m.jsDoc) documented++;
      });
    });

    interfaces.forEach((iface) => {
      if (iface.jsDoc) documented++;
    });

    functions.forEach((fn) => {
      if (fn.jsDoc) documented++;
    });

    const potential =
      classes.length +
      classes.reduce((sum, c) => sum + c.methods.length, 0) +
      interfaces.length +
      functions.length;

    return potential > 0 ? documented / potential : 0;
  }

  private formatArchitectureType(type: string): string {
    const descriptions: Record<string, string> = {
      monolithic: 'Monolithic - Single unified codebase',
      layered: 'Layered Architecture - Organized in horizontal layers',
      microservices: 'Microservices - Independent services',
      'event-driven': 'Event-Driven - Communication via events',
      'clean-architecture': 'Clean Architecture - Dependency rule compliant',
      hexagonal: 'Hexagonal (Ports & Adapters)',
      mixed: 'Mixed - Multiple patterns in use',
      unknown: 'Unknown - Could not determine architecture type',
    };
    return descriptions[type] || type;
  }

  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  private sanitizeName(name: string): string {
    return name.replace(/[^a-zA-Z0-9]/g, '_');
  }

  private sanitizeType(type: string): string {
    return type.replace(/[<>]/g, '').replace(/\|/g, ' or ');
  }

  private getVisibilitySymbol(visibility: string): string {
    switch (visibility) {
      case 'private':
        return '-';
      case 'protected':
        return '#';
      default:
        return '+';
    }
  }

  private getDependencyArrow(type: string): string {
    switch (type) {
      case 'extends':
        return '--|>';
      case 'implements':
        return '..|>';
      case 'imports':
        return '-->';
      case 'uses':
        return '-..->';
      default:
        return '-->';
    }
  }

  private markdownToHTML(markdown: string): string {
    // Simple markdown to HTML conversion
    return markdown
      .replace(/^### (.*$)/gm, '<h3>$1</h3>')
      .replace(/^## (.*$)/gm, '<h2>$1</h2>')
      .replace(/^# (.*$)/gm, '<h1>$1</h1>')
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>')
      .replace(/^- (.*$)/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>\n)+/g, '<ul>$&</ul>')
      .replace(/\n\n/g, '</p><p>')
      .replace(/^(.+)$/gm, '<p>$1</p>')
      .replace(/<p><h/g, '<h')
      .replace(/<\/h(\d)><\/p>/g, '</h$1>')
      .replace(/<p><ul>/g, '<ul>')
      .replace(/<\/ul><\/p>/g, '</ul>')
      .replace(/<p><pre>/g, '<pre>')
      .replace(/<\/pre><\/p>/g, '</pre>')
      .replace(/\|(.+)\|/g, (match, content) => {
        const cells = content
          .split('|')
          .map((c: string) => `<td>${c.trim()}</td>`)
          .join('');
        return `<tr>${cells}</tr>`;
      });
  }

  private escapeHTML(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createDocumentationGenerator(
  config?: Partial<DocumentationConfig>
): DocumentationGenerator {
  return new DocumentationGenerator(config);
}

export default DocumentationGenerator;
