/**
 * AI Analysis Utilities
 * VIBE-2: AIAdvancedAnalysisDashboard 컴포넌트 분리
 */

export { classifyElementType, MEANINGFUL_TYPES, type ElementType } from './classifyElement';
export { simpleHash, normalizeHtml, deduplicateComponents } from './deduplication';
export { groupComponentsByType, DEFAULT_EXPANDED_GROUPS } from './grouping';
export { formatHtmlCode, formatCssCode, formatJsCode, getMonacoLanguage } from './formatters';
