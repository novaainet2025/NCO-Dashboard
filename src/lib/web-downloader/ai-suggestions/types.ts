/**
import { Component } from 'lucide-react';

 * AI Suggestions Module - Types
 *
 * AI 기반 컴포넌트/스타일 제안 및 자동 채우기 타입 정의
 */

// ============================================
// Component Suggestion Types
// ============================================

export interface ComponentMatch {
  componentId: string;
  componentName: string;
  similarity: number; // 0-1
  matchReasons: string[];
  thumbnail?: string;
  category: string;
  tags: string[];
}

export interface ComponentSuggestion {
  targetSelector: string;
  targetHtml: string;
  matches: ComponentMatch[];
  aiReasoning?: string;
  confidence: number;
}

export interface ComponentSuggestionRequest {
  html: string;
  css?: string;
  context?: {
    pageType?: string;
    existingComponents?: string[];
  };
}

export interface ComponentSuggestionResponse {
  suggestions: ComponentSuggestion[];
  processingTime: number;
  provider: string;
}

// ============================================
// Style Suggestion Types
// ============================================

export interface StyleIssue {
  type: 'accessibility' | 'consistency' | 'performance' | 'best-practice';
  severity: 'error' | 'warning' | 'info';
  selector: string;
  property: string;
  currentValue: string;
  suggestedValue: string;
  reason: string;
}

export interface StyleSuggestion {
  selector: string;
  currentStyles: Record<string, string>;
  suggestedStyles: Record<string, string>;
  issues: StyleIssue[];
  improvements: string[];
  designSystemMatch?: {
    name: string;
    similarity: number;
    colors: string[];
    typography: string[];
  };
}

export interface StyleSuggestionRequest {
  css: string;
  html?: string;
  designSystem?: {
    colors?: string[];
    fonts?: string[];
    spacing?: number[];
  };
}

export interface StyleSuggestionResponse {
  suggestions: StyleSuggestion[];
  overallScore: number;
  issues: StyleIssue[];
  processingTime: number;
  provider: string;
}

// ============================================
// Auto-Fill Types
// ============================================

export interface PropValue {
  name: string;
  type: 'text' | 'image' | 'link' | 'color' | 'number' | 'boolean';
  currentValue: string | null;
  suggestedValue: string;
  confidence: number;
  source: 'context' | 'ai' | 'default';
}

export interface AutoFillResult {
  selector: string;
  props: PropValue[];
  html: string;
  preview?: string;
}

export interface AutoFillRequest {
  componentHtml: string;
  componentName?: string;
  context?: {
    pageContent?: string;
    siteTheme?: string;
    existingContent?: Record<string, string>;
  };
  options?: {
    generateImages?: boolean;
    generateText?: boolean;
    generateLinks?: boolean;
  };
}

export interface AutoFillResponse {
  results: AutoFillResult[];
  filledHtml: string;
  processingTime: number;
  provider: string;
}

// ============================================
// NCO Integration Types
// ============================================

import type { AIProvider } from '@/types/ai-provider';

export interface NCOAIRequest {
  provider: AIProvider;
  prompt: string;
  context?: Record<string, unknown>;
  maxTokens?: number;
  temperature?: number;
}

export interface NCOAIResponse {
  success: boolean;
  response: string;
  provider: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  error?: string;
}

// ============================================
// Suggestion Engine Types
// ============================================

export interface SuggestionEngineConfig {
  ncoBaseUrl: string;
  preferredProvider: string;
  fallbackProviders: string[];
  cacheEnabled: boolean;
  cacheTTL: number; // seconds
}

export interface SuggestionCache {
  key: string;
  value: unknown;
  timestamp: number;
  ttl: number;
}

export type SuggestionType = 'component' | 'style' | 'auto-fill';

export interface SuggestionEvent {
  type: SuggestionType;
  status: 'started' | 'completed' | 'failed';
  timestamp: number;
  data?: unknown;
  error?: string;
}
