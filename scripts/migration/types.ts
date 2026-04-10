/**
 * Migration System Types
 */

export interface MigrationConfig {
  sourcePath: string;
  outputPath: string;
  aiProviders: Array<'gemini' | 'codex' | 'ollama' | 'claude-code' | 'copilot' | 'cursor-agent'>;
  validation: {
    visualThreshold: number;
    performanceThresholds: {
      domContentLoaded: number;
      loadComplete: number;
      firstPaint: number;
    };
  };
  options?: {
    preserveComments?: boolean;
    optimizeImages?: boolean;
    optimizeFonts?: boolean;
    generateTypes?: boolean;
  };
}

export interface MigrationStage {
  name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: number;
  endTime?: number;
  error?: string;
  data?: any;
}

export interface MigrationResult {
  success: boolean;
  stages: {
    analysis?: MigrationStage;
    conversion?: MigrationStage;
    validation?: MigrationStage;
    optimization?: MigrationStage;
  };
  errors: string[];
  warnings: string[];
  aiInterventions: AIIntervention[];
  outputPath?: string;
  duration?: number;
}

export interface AIIntervention {
  stage: string;
  aiProvider: string;
  success: boolean;
  fixes?: Fix[];
  explanation?: string;
  confidence?: number;
  timestamp: number;
}

export interface Fix {
  file: string;
  line: number;
  action: 'replace' | 'insert' | 'delete';
  code: string;
  explanation: string;
}

export interface ParsedHTML {
  structure: ComponentNode;
  styles: CSSRule[];
  scripts: ScriptNode[];
  assets: Asset[];
}

export interface ComponentNode {
  tag: string;
  attributes: Record<string, string>;
  children: ComponentNode[];
  text?: string;
  componentName?: string;
}

export interface CSSRule {
  selector: string;
  properties: Record<string, string>;
  source: string;
}

export interface ScriptNode {
  type: 'inline' | 'external';
  content?: string;
  src?: string;
  events?: Record<string, string>;
}

export interface Asset {
  type: 'image' | 'font' | 'video' | 'other';
  originalPath: string;
  optimizedPath?: string;
  size: number;
  mimeType: string;
}
