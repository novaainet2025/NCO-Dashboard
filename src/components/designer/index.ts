/**
 * NCO Designer Components
 *
 * Design + Code + AI 통합 도구 컴포넌트
 * Figma-style full design tool
 */

// Canvas Components (Phase 1)
export * from './canvas';
export { NCODesignCanvas, DesignToolbar, ElementRenderer, SelectionBox, SmartGuides } from './canvas';

// Panel Components (Phase 2)
export * from './panels';
export { PropertyPanel, LayersPanel, ColorPicker, GradientEditor } from './panels';

// AI Components (Phase 3)
export * from './ai';
export { AIDesignAssistant } from './ai';

// Export Components (Phase 4)
export * from './export';
export { ExportDialog } from './export';

// Figma Integration
export { FigmaIntegration } from './FigmaIntegration';
export { default as FigmaIntegrationDefault } from './FigmaIntegration';
export { LiveEditorWithFigma } from './LiveEditorWithFigma';
export { default as LiveEditorWithFigmaDefault } from './LiveEditorWithFigma';
export { FigmaImporter } from './FigmaImporter';
export { default as FigmaImporterDefault } from './FigmaImporter';

// Re-export types
export type {
  FigmaFile,
  FigmaNode,
  NCODesignSystem,
  NCODesignToken,
  FigmaImportOptions,
  FigmaExportResult,
  FigmaToCodeResult,
} from '@/types/figma';

// Re-export hooks
export { useFigma } from '@/hooks/useFigma';
