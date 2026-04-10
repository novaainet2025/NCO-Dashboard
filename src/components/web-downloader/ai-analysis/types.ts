/**
 * AI Advanced Analysis Dashboard Types
 * VIBE-2: AIAdvancedAnalysisDashboard 컴포넌트 분리
 */

export interface PageAnalysis {
  id: string;
  taskId?: string;
  file?: string;
  url: string;
  title: string;
  downloadedAt: number;
  htmlFiles: unknown[];
  cssFiles: unknown[];
  jsFiles: unknown[];
  assets: unknown[];
  skills: unknown[];
  components: ExtractedComponent[];
  animations: unknown[];
  designTokens: DesignTokens;
  screenshot?: string;
}

export interface ExtractedComponent {
  id: string;
  name: string;
  type: string;
  selector: string;
  html: string;
  css: string;
  js?: string;
  preview?: string;
  variants: unknown[];
  states: unknown[];
  responsive: unknown[];
  aiPrompt?: string;
  file?: string;
  metadata?: ComponentMetadata;
  computedStyles?: Record<string, string>;
}

export interface ComponentMetadata {
  pageCount?: number;
  appearsOn?: string[];
  [key: string]: unknown;
}

export interface DesignTokens {
  colors?: ColorToken[];
  typography?: TypographyToken[];
  spacing?: SpacingToken[];
}

export interface ColorToken {
  name?: string;
  value: string;
}

export interface TypographyToken {
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string | number;
}

export interface SpacingToken {
  name?: string;
  value: string;
}

export interface AIAdvancedAnalysisDashboardProps {
  taskId?: string;
  onClose: () => void;
}

export type TabType = 'project' | 'canvas' | 'components' | 'design' | 'prompt' | 'json';

export type ComponentSubTab = 'preview' | 'code' | 'prompt' | 'json' | 'md' | 'aipreview';

export interface ElementSelection {
  tagName: string;
  selector: string;
  breadcrumbs?: Array<{ tagName: string }>;
}
