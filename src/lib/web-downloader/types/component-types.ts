/**
import { Component, Type } from 'lucide-react';

 * Component Extractor Type Definitions
 *
 * Shared types for component extraction and registry
 */

import type {
  ExtractedComponent,
  ComponentCategory,
  ComponentProps,
  PropVariable,
  PropStructure,
  ComponentMetadata,
  ExtractionOptions,
  ExtractionResult,
  DetectedPattern,
} from '../component-extractor';

import type {
  ComponentRegistryEntry,
  ComponentUsage,
  ComponentQuality,
  RegistryFilter,
  RegistryExport,
  ThumbnailOptions,
} from '../component-registry';

/**
 * Re-export all types for convenience
 */
export type {
  // Extractor types
  ExtractedComponent,
  ComponentCategory,
  ComponentProps,
  PropVariable,
  PropStructure,
  ComponentMetadata,
  ExtractionOptions,
  ExtractionResult,
  DetectedPattern,

  // Registry types
  ComponentRegistryEntry,
  ComponentUsage,
  ComponentQuality,
  RegistryFilter,
  RegistryExport,
  ThumbnailOptions,
};

/**
 * Component template for code generation
 */
export interface ComponentTemplate {
  name: string;
  framework: 'react' | 'vue' | 'svelte' | 'angular';
  typescript: boolean;
  styling: 'css-modules' | 'styled-components' | 'tailwind' | 'emotion';
  props: ComponentProps;
  html: string;
  css: string;
}

/**
 * Component generation options
 */
export interface GenerationOptions {
  framework?: 'react' | 'vue' | 'svelte' | 'angular';
  typescript?: boolean;
  styling?: 'css-modules' | 'styled-components' | 'tailwind' | 'emotion';
  includeTests?: boolean;
  includeStorybook?: boolean;
  prettify?: boolean;
}

/**
 * Component analysis result
 */
export interface ComponentAnalysis {
  component: ExtractedComponent;
  suggestions: string[];
  optimizations: string[];
  warnings: string[];
  score: {
    accessibility: number;
    performance: number;
    maintainability: number;
    reusability: number;
  };
}

/**
 * Batch extraction job
 */
export interface BatchExtractionJob {
  id: string;
  urls: string[];
  options: ExtractionOptions;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: {
    total: number;
    completed: number;
    failed: number;
  };
  results: Map<string, ExtractionResult>;
  errors: Map<string, Error>;
  startedAt?: number;
  completedAt?: number;
}

/**
 * Component similarity result
 */
export interface ComponentSimilarity {
  component1: ExtractedComponent;
  component2: ExtractedComponent;
  score: number; // 0-1
  matches: {
    structure: number;
    props: number;
    styling: number;
  };
}

/**
 * Component merge options
 */
export interface ComponentMergeOptions {
  preferFirst?: boolean;
  mergeTags?: boolean;
  mergeProps?: boolean;
  mergeStyles?: boolean;
}

/**
 * Component optimization result
 */
export interface ComponentOptimization {
  original: ExtractedComponent;
  optimized: ExtractedComponent;
  changes: {
    type: 'removed' | 'simplified' | 'merged';
    description: string;
    impact: 'low' | 'medium' | 'high';
  }[];
  metrics: {
    sizeBefore: number;
    sizeAfter: number;
    complexityBefore: number;
    complexityAfter: number;
    reductionPercentage: number;
  };
}

/**
 * Component variant
 */
export interface ComponentVariant {
  id: string;
  baseComponentId: string;
  name: string;
  description?: string;
  props: Partial<ComponentProps>;
  modifiedAt: number;
}

/**
 * Component library
 */
export interface ComponentLibrary {
  name: string;
  version: string;
  description?: string;
  components: ExtractedComponent[];
  metadata: {
    createdAt: number;
    updatedAt: number;
    author?: string;
    license?: string;
    tags: string[];
  };
}

/**
 * Component preview options
 */
export interface ComponentPreviewOptions {
  width?: number;
  height?: number;
  zoom?: number;
  darkMode?: boolean;
  showGrid?: boolean;
  showRulers?: boolean;
}

/**
 * Component documentation
 */
export interface ComponentDocumentation {
  componentId: string;
  name: string;
  description: string;
  usage: string;
  examples: {
    title: string;
    code: string;
    description?: string;
  }[];
  props: {
    name: string;
    type: string;
    required: boolean;
    default?: any;
    description: string;
  }[];
  notes?: string[];
}

/**
 * Component validation result
 */
export interface ComponentValidation {
  valid: boolean;
  errors: {
    type: 'syntax' | 'semantic' | 'accessibility' | 'performance';
    severity: 'error' | 'warning' | 'info';
    message: string;
    location?: string;
  }[];
  warnings: string[];
  suggestions: string[];
}

/**
 * Component diff result
 */
export interface ComponentDiff {
  component1: ExtractedComponent;
  component2: ExtractedComponent;
  changes: {
    type: 'added' | 'removed' | 'modified';
    path: string;
    oldValue?: any;
    newValue?: any;
  }[];
  summary: {
    additions: number;
    removals: number;
    modifications: number;
  };
}
