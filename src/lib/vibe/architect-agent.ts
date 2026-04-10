/**
 * Architect Agent v1.0
 *
 * Architecture & Rules Generation Agent:
 * - .cursorrules auto-generation
 * - Project structure analysis
 * - Architecture diagram generation (Mermaid)
 * - Tech stack recommendations
 * - File tree optimization for context
 */

import type { AIProvider } from '@/types/ai-provider';
import type { PRDDocument } from './spec-agent';

// ============================================
// Types
// ============================================

export interface ProjectAnalysis {
  id: string;
  analyzedAt: number;

  // Structure
  fileTree: FileNode[];
  totalFiles: number;
  totalTokens: number;

  // Patterns detected
  patterns: DetectedPattern[];
  conventions: CodeConvention[];

  // Recommendations
  recommendations: ArchitectureRecommendation[];
}

export interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  tokenCount?: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  children?: FileNode[];
}

export interface DetectedPattern {
  name: string;
  type: 'architectural' | 'design' | 'coding';
  description: string;
  files: string[];
  confidence: number; // 0-100
}

export interface CodeConvention {
  category: 'naming' | 'structure' | 'imports' | 'exports' | 'comments';
  rule: string;
  examples: string[];
}

export interface ArchitectureRecommendation {
  type: 'improvement' | 'warning' | 'info';
  area: string;
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
}

export interface CursorRules {
  version: string;
  generatedAt: number;

  // Core rules
  projectContext: string;
  codeStyle: CodeStyleRules;
  architecture: ArchitectureRules;
  conventions: ConventionRules;
  aiGuidelines: AIGuidelines;

  // Raw text
  rawContent: string;
}

export interface CodeStyleRules {
  language: string;
  framework: string;
  formatting: string[];
  naming: NamingRules;
  imports: string[];
}

export interface NamingRules {
  components: string;
  functions: string;
  variables: string;
  constants: string;
  files: string;
  directories: string;
}

export interface ArchitectureRules {
  patterns: string[];
  layers: string[];
  dependencies: string[];
  stateManagement: string;
  dataFlow: string;
}

export interface ConventionRules {
  errorHandling: string[];
  logging: string[];
  testing: string[];
  documentation: string[];
}

export interface AIGuidelines {
  doList: string[];
  dontList: string[];
  codeGeneration: string[];
  refactoring: string[];
}

export interface ArchitectureDiagram {
  type: 'component' | 'sequence' | 'dataflow' | 'deployment';
  title: string;
  mermaidCode: string;
}

export interface ArchitectAgentConfig {
  aiProvider: AIProvider;
  maxTokensPerFile: number;
  priorityExtensions: string[];
  excludePatterns: string[];
}

// ============================================
// Default Configuration
// ============================================

const DEFAULT_CONFIG: ArchitectAgentConfig = {
  aiProvider: 'claude-code',
  maxTokensPerFile: 4000,
  priorityExtensions: [
    '.ts', '.tsx', '.js', '.jsx',
    '.json', '.md',
    '.css', '.scss',
    '.py', '.go', '.rs',
  ],
  excludePatterns: [
    'node_modules', '.git', 'dist', 'build',
    '.next', '.cache', 'coverage',
    '*.min.js', '*.map', '*.lock',
  ],
};

// ============================================
// Architect Agent Class
// ============================================

export class ArchitectAgent {
  private config: ArchitectAgentConfig;
  private analysis: ProjectAnalysis | null = null;
  private cursorRules: CursorRules | null = null;
  private sendToAI: ((provider: AIProvider, prompt: string) => Promise<string>) | null = null;

  constructor(config: Partial<ArchitectAgentConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Set AI communication function
   */
  setAIFunction(fn: (provider: AIProvider, prompt: string) => Promise<string>): void {
    this.sendToAI = fn;
  }

  /**
   * Analyze project structure
   */
  async analyzeProject(fileTree: FileNode[]): Promise<ProjectAnalysis> {
    if (!this.sendToAI) {
      throw new Error('AI function not set. Call setAIFunction first.');
    }

    // Calculate token counts
    const processedTree = this.processFileTree(fileTree);
    const totalFiles = this.countFiles(processedTree);
    const totalTokens = this.sumTokens(processedTree);

    // Detect patterns using AI
    const patterns = await this.detectPatterns(processedTree);
    const conventions = await this.detectConventions(processedTree);
    const recommendations = await this.generateRecommendations(processedTree, patterns);

    this.analysis = {
      id: `analysis_${Date.now()}`,
      analyzedAt: Date.now(),
      fileTree: processedTree,
      totalFiles,
      totalTokens,
      patterns,
      conventions,
      recommendations,
    };

    return this.analysis;
  }

  /**
   * Process file tree with priority and token estimation
   */
  private processFileTree(tree: FileNode[]): FileNode[] {
    return tree.map(node => this.processNode(node));
  }

  private processNode(node: FileNode): FileNode {
    const processed: FileNode = { ...node };

    // Estimate token count (rough: ~4 chars per token)
    if (node.type === 'file' && node.size) {
      processed.tokenCount = Math.ceil(node.size / 4);
    }

    // Assign priority
    processed.priority = this.calculatePriority(node);

    // Process children
    if (node.children) {
      processed.children = node.children.map(child => this.processNode(child));
    }

    return processed;
  }

  /**
   * Calculate file priority for context inclusion
   */
  private calculatePriority(node: FileNode): FileNode['priority'] {
    const name = node.name.toLowerCase();
    const path = node.path.toLowerCase();

    // Critical files
    if (
      name.includes('package.json') ||
      name.includes('tsconfig') ||
      name.includes('.cursorrules') ||
      name.includes('claude.md') ||
      path.includes('src/index') ||
      path.includes('src/app')
    ) {
      return 'critical';
    }

    // High priority
    if (
      path.includes('src/lib') ||
      path.includes('src/hooks') ||
      path.includes('src/components') ||
      path.includes('src/types') ||
      name.includes('config')
    ) {
      return 'high';
    }

    // Medium priority
    if (
      path.includes('src/pages') ||
      path.includes('src/stores') ||
      path.includes('test')
    ) {
      return 'medium';
    }

    return 'low';
  }

  /**
   * Count total files
   */
  private countFiles(tree: FileNode[]): number {
    let count = 0;
    for (const node of tree) {
      if (node.type === 'file') count++;
      if (node.children) count += this.countFiles(node.children);
    }
    return count;
  }

  /**
   * Sum token counts
   */
  private sumTokens(tree: FileNode[]): number {
    let sum = 0;
    for (const node of tree) {
      if (node.tokenCount) sum += node.tokenCount;
      if (node.children) sum += this.sumTokens(node.children);
    }
    return sum;
  }

  /**
   * Detect architectural patterns using AI
   */
  private async detectPatterns(tree: FileNode[]): Promise<DetectedPattern[]> {
    if (!this.sendToAI) return [];

    const treeStr = this.serializeTreeForAI(tree);

    const prompt = `Analyze this project file structure and identify architectural patterns.

File Structure:
${treeStr}

Identify patterns like:
- Component-based architecture
- Feature-based structure
- Layer-based architecture
- MVC/MVVM patterns
- Microservices patterns
- Hooks pattern
- Store pattern

Return JSON array:
[
  {
    "name": "Pattern Name",
    "type": "architectural|design|coding",
    "description": "Brief description",
    "files": ["path1", "path2"],
    "confidence": 85
  }
]`;

    try {
      const response = await this.sendToAI(this.config.aiProvider, prompt);
      const parsed = this.parseJSONResponse(response);
      return (parsed as unknown as DetectedPattern[]) || [];
    } catch {
      return [];
    }
  }

  /**
   * Detect coding conventions using AI
   */
  private async detectConventions(tree: FileNode[]): Promise<CodeConvention[]> {
    if (!this.sendToAI) return [];

    const criticalFiles = this.getFilesByPriority(tree, ['critical', 'high']);
    const fileNames = criticalFiles.slice(0, 20).map(f => f.name).join(', ');

    const prompt = `Based on these file names, infer coding conventions:

Files: ${fileNames}

Identify conventions for:
- Naming (camelCase, PascalCase, kebab-case)
- File structure (feature-based, type-based)
- Import style
- Export style

Return JSON array:
[
  {
    "category": "naming|structure|imports|exports|comments",
    "rule": "Rule description",
    "examples": ["Example1", "Example2"]
  }
]`;

    try {
      const response = await this.sendToAI(this.config.aiProvider, prompt);
      const parsed = this.parseJSONResponse(response);
      return (parsed as unknown as CodeConvention[]) || [];
    } catch {
      return [];
    }
  }

  /**
   * Generate architecture recommendations
   */
  private async generateRecommendations(
    tree: FileNode[],
    patterns: DetectedPattern[]
  ): Promise<ArchitectureRecommendation[]> {
    if (!this.sendToAI) return [];

    const prompt = `Based on the project structure and detected patterns, provide architecture recommendations.

Detected Patterns:
${patterns.map(p => `- ${p.name}: ${p.description}`).join('\n')}

Total Files: ${this.countFiles(tree)}

Provide recommendations for:
- Code organization improvements
- Performance optimizations
- Maintainability improvements
- Security considerations

Return JSON array:
[
  {
    "type": "improvement|warning|info",
    "area": "Area (e.g., 'State Management')",
    "title": "Short title",
    "description": "Detailed description",
    "impact": "high|medium|low"
  }
]`;

    try {
      const response = await this.sendToAI(this.config.aiProvider, prompt);
      const parsed = this.parseJSONResponse(response);
      return (parsed as unknown as ArchitectureRecommendation[]) || [];
    } catch {
      return [];
    }
  }

  /**
   * Generate .cursorrules file
   */
  async generateCursorRules(prd?: PRDDocument): Promise<CursorRules> {
    if (!this.sendToAI) {
      throw new Error('AI function not set. Call setAIFunction first.');
    }

    if (!this.analysis) {
      throw new Error('Project not analyzed. Call analyzeProject first.');
    }

    const prdContext = prd ? `
PRD Overview:
- Problem: ${prd.overview.problem}
- Solution: ${prd.overview.solution}
- Tech Stack: ${prd.technicalStack.frontend.join(', ')} | ${prd.technicalStack.backend.join(', ')}
` : '';

    const prompt = `Generate a comprehensive .cursorrules file for this project.

Project Analysis:
- Total Files: ${this.analysis.totalFiles}
- Patterns: ${this.analysis.patterns.map(p => p.name).join(', ')}
- Conventions: ${this.analysis.conventions.map(c => c.rule).join(', ')}
${prdContext}

Create a .cursorrules file with:
1. Project context and goals
2. Code style guidelines
3. Architecture rules
4. Naming conventions
5. File organization rules
6. AI coding guidelines (do's and don'ts)
7. Testing requirements
8. Documentation standards

Output the complete .cursorrules file content as plain text (not JSON):`;

    const rawContent = await this.sendToAI(this.config.aiProvider, prompt);

    // Parse the raw content into structured rules
    this.cursorRules = {
      version: '1.0.0',
      generatedAt: Date.now(),
      projectContext: this.extractSection(rawContent, 'Project Context') || '',
      codeStyle: this.extractCodeStyle(rawContent),
      architecture: this.extractArchitectureRules(rawContent),
      conventions: this.extractConventionRules(rawContent),
      aiGuidelines: this.extractAIGuidelines(rawContent),
      rawContent: this.cleanCursorRulesContent(rawContent),
    };

    return this.cursorRules;
  }

  /**
   * Extract section from raw content
   */
  private extractSection(content: string, sectionName: string): string | null {
    const regex = new RegExp(`#+\\s*${sectionName}[\\s\\S]*?(?=#+|$)`, 'i');
    const match = content.match(regex);
    return match ? match[0].trim() : null;
  }

  /**
   * Extract code style rules
   */
  private extractCodeStyle(content: string): CodeStyleRules {
    return {
      language: content.includes('TypeScript') ? 'TypeScript' : 'JavaScript',
      framework: content.includes('React') ? 'React' : 'Unknown',
      formatting: this.extractListItems(content, 'formatting'),
      naming: {
        components: 'PascalCase',
        functions: 'camelCase',
        variables: 'camelCase',
        constants: 'UPPER_SNAKE_CASE',
        files: 'kebab-case or PascalCase for components',
        directories: 'kebab-case',
      },
      imports: this.extractListItems(content, 'import'),
    };
  }

  /**
   * Extract architecture rules
   */
  private extractArchitectureRules(content: string): ArchitectureRules {
    return {
      patterns: this.analysis?.patterns.map(p => p.name) || [],
      layers: ['UI/Components', 'Hooks', 'Services', 'Types'],
      dependencies: this.extractListItems(content, 'dependenc'),
      stateManagement: content.includes('Redux') ? 'Redux' :
                        content.includes('Zustand') ? 'Zustand' :
                        content.includes('Context') ? 'React Context' : 'Unknown',
      dataFlow: 'Unidirectional',
    };
  }

  /**
   * Extract convention rules
   */
  private extractConventionRules(content: string): ConventionRules {
    return {
      errorHandling: this.extractListItems(content, 'error'),
      logging: this.extractListItems(content, 'log'),
      testing: this.extractListItems(content, 'test'),
      documentation: this.extractListItems(content, 'document'),
    };
  }

  /**
   * Extract AI guidelines
   */
  private extractAIGuidelines(content: string): AIGuidelines {
    const doSection = this.extractSection(content, 'Do') || this.extractSection(content, "Do's");
    const dontSection = this.extractSection(content, "Don't") || this.extractSection(content, "Don'ts");

    return {
      doList: doSection ? this.extractListFromSection(doSection) : [
        'Write complete, working code',
        'Follow existing patterns',
        'Add proper error handling',
        'Include TypeScript types',
      ],
      dontList: dontSection ? this.extractListFromSection(dontSection) : [
        'Leave TODO comments',
        'Use any type unnecessarily',
        'Skip error handling',
        'Break existing functionality',
      ],
      codeGeneration: [
        'Generate complete files',
        'Match existing code style',
        'Include necessary imports',
      ],
      refactoring: [
        'Preserve functionality',
        'Improve readability',
        'Reduce complexity',
      ],
    };
  }

  /**
   * Extract list items containing keyword
   */
  private extractListItems(content: string, keyword: string): string[] {
    const lines = content.split('\n');
    return lines
      .filter(line => line.toLowerCase().includes(keyword.toLowerCase()))
      .filter(line => line.trim().startsWith('-') || line.trim().startsWith('*'))
      .map(line => line.replace(/^[\s\-*]+/, '').trim())
      .slice(0, 10);
  }

  /**
   * Extract list from section
   */
  private extractListFromSection(section: string): string[] {
    return section
      .split('\n')
      .filter(line => line.trim().startsWith('-') || line.trim().startsWith('*'))
      .map(line => line.replace(/^[\s\-*]+/, '').trim())
      .filter(item => item.length > 0);
  }

  /**
   * Clean cursor rules content
   */
  private cleanCursorRulesContent(content: string): string {
    // Remove code fences if present
    let cleaned = content
      .replace(/```[\w]*\n?/g, '')
      .replace(/```/g, '')
      .trim();

    // Ensure proper markdown structure
    if (!cleaned.startsWith('#')) {
      cleaned = `# Project Rules\n\n${cleaned}`;
    }

    return cleaned;
  }

  /**
   * Generate architecture diagrams
   */
  async generateDiagrams(): Promise<ArchitectureDiagram[]> {
    if (!this.sendToAI || !this.analysis) {
      return [];
    }

    const diagrams: ArchitectureDiagram[] = [];

    // Component diagram
    const componentPrompt = `Generate a Mermaid component diagram for this project structure:

Patterns: ${this.analysis.patterns.map(p => p.name).join(', ')}
File count: ${this.analysis.totalFiles}

Create a simple, clean component diagram showing main layers/modules.
Output only the Mermaid code (no explanation):`;

    try {
      const componentMermaid = await this.sendToAI(this.config.aiProvider, componentPrompt);
      diagrams.push({
        type: 'component',
        title: 'Component Architecture',
        mermaidCode: this.cleanMermaidCode(componentMermaid),
      });
    } catch {
      // Skip on error
    }

    // Data flow diagram
    const dataFlowPrompt = `Generate a Mermaid data flow diagram showing how data moves through the application.

Patterns: ${this.analysis.patterns.map(p => p.name).join(', ')}

Create a simple flowchart showing: User → UI → State → API → Backend
Output only the Mermaid code:`;

    try {
      const dataFlowMermaid = await this.sendToAI(this.config.aiProvider, dataFlowPrompt);
      diagrams.push({
        type: 'dataflow',
        title: 'Data Flow',
        mermaidCode: this.cleanMermaidCode(dataFlowMermaid),
      });
    } catch {
      // Skip on error
    }

    return diagrams;
  }

  /**
   * Clean Mermaid code from AI response
   */
  private cleanMermaidCode(response: string): string {
    // Extract from code fence
    const match = response.match(/```mermaid\s*([\s\S]*?)```/) ||
                  response.match(/```\s*([\s\S]*?)```/);

    if (match) {
      return match[1].trim();
    }

    // If no fence, check if it looks like mermaid code
    if (response.includes('graph ') || response.includes('flowchart ') ||
        response.includes('sequenceDiagram') || response.includes('classDiagram')) {
      return response.trim();
    }

    // Default fallback diagram
    return `graph TD
    A[UI Layer] --> B[State Management]
    B --> C[API Layer]
    C --> D[Backend]`;
  }

  /**
   * Get files by priority
   */
  private getFilesByPriority(tree: FileNode[], priorities: FileNode['priority'][]): FileNode[] {
    const files: FileNode[] = [];

    const traverse = (nodes: FileNode[]) => {
      for (const node of nodes) {
        if (node.type === 'file' && priorities.includes(node.priority)) {
          files.push(node);
        }
        if (node.children) {
          traverse(node.children);
        }
      }
    };

    traverse(tree);
    return files;
  }

  /**
   * Serialize file tree for AI context
   */
  private serializeTreeForAI(tree: FileNode[], indent = 0): string {
    let result = '';
    const prefix = '  '.repeat(indent);

    for (const node of tree) {
      const icon = node.type === 'directory' ? '📁' : '📄';
      const priority = node.priority !== 'low' ? ` [${node.priority}]` : '';
      result += `${prefix}${icon} ${node.name}${priority}\n`;

      if (node.children && node.children.length > 0) {
        result += this.serializeTreeForAI(node.children, indent + 1);
      }
    }

    return result;
  }

  /**
   * Get optimized context for AI (token budget aware)
   */
  getOptimizedContext(maxTokens: number): string {
    if (!this.analysis) {
      return '';
    }

    let context = '';
    let tokenCount = 0;

    // Start with critical files
    const priorities: FileNode['priority'][] = ['critical', 'high', 'medium', 'low'];

    for (const priority of priorities) {
      const files = this.getFilesByPriority(this.analysis.fileTree, [priority]);

      for (const file of files) {
        const fileTokens = file.tokenCount || 0;
        if (tokenCount + fileTokens > maxTokens) {
          break;
        }

        context += `\n// File: ${file.path}\n`;
        tokenCount += fileTokens + 10; // +10 for header
      }

      if (tokenCount >= maxTokens) break;
    }

    return context;
  }

  /**
   * Parse JSON from AI response
   */
  private parseJSONResponse(response: string): Array<Record<string, unknown>> | null {
    try {
      const jsonMatch = response.match(/```json\s*([\s\S]*?)```/) ||
                        response.match(/```\s*([\s\S]*?)```/) ||
                        [null, response];

      let jsonStr = jsonMatch[1] || response;

      // Find array
      const firstBracket = jsonStr.indexOf('[');
      const lastBracket = jsonStr.lastIndexOf(']');
      if (firstBracket !== -1 && lastBracket > firstBracket) {
        jsonStr = jsonStr.substring(firstBracket, lastBracket + 1);
      }

      return JSON.parse(jsonStr);
    } catch {
      return null;
    }
  }

  /**
   * Export .cursorrules file content
   */
  exportCursorRules(): string {
    if (!this.cursorRules) {
      throw new Error('Cursor rules not generated. Call generateCursorRules first.');
    }

    return this.cursorRules.rawContent;
  }

  /**
   * Get current analysis
   */
  getAnalysis(): ProjectAnalysis | null {
    return this.analysis;
  }

  /**
   * Get current cursor rules
   */
  getCursorRules(): CursorRules | null {
    return this.cursorRules;
  }

  /**
   * Reset agent
   */
  reset(): void {
    this.analysis = null;
    this.cursorRules = null;
  }
}

// ============================================
// Singleton Instance
// ============================================

export const architectAgent = new ArchitectAgent();

export default architectAgent;
