/**
 * PreviewEditor Types
 * VIBE-1: PreviewEditor 컴포넌트 분리
 */

import type { StoredComponent } from '@/types/component-system';

export interface PreviewEditorProps {
  taskId: string;
  htmlFiles: Array<{ name: string; path: string; size: number }>;
  onClose: () => void;
  onSkillRegister?: (skill: ExtractedSkill) => void;
}

export interface SelectedElement {
  selector: string;
  tagName: string;
  className: string;
  id: string;
  text: string;
  innerHTML: string;
  outerHTML: string;
  styles: Record<string, string>;
  rect: { x: number; y: number; width: number; height: number };
  path: string[]; // DOM path for accurate selection
  ncoElementId?: string;
  isNewId?: boolean;
  domPathSelector?: string;
  // ★ Interactive styles (hover, animations, transitions)
  interactiveStyles?: InteractiveStyles;
}

/**
 * Interactive styles extracted from CSS stylesheets
 * Includes :hover, :active, :focus, animations, transitions
 */
export interface InteractiveStyles {
  // Pseudo-class styles
  hover?: Record<string, string>;
  active?: Record<string, string>;
  focus?: Record<string, string>;
  // Animations
  animations?: ExtractedAnimation[];
  // Transitions
  transitions?: ExtractedTransition[];
  // Raw CSS rules that apply to this element
  cssRules?: ExtractedCSSRule[];
}

export interface ExtractedAnimation {
  name: string;
  duration: string;
  timingFunction: string;
  delay: string;
  iterationCount: string;
  direction: string;
  fillMode: string;
  keyframes: string; // Full @keyframes CSS text
}

export interface ExtractedTransition {
  property: string;
  duration: string;
  timingFunction: string;
  delay: string;
}

export interface ExtractedCSSRule {
  selector: string;
  cssText: string;
  pseudoClass?: string; // :hover, :active, :focus, etc.
}

export interface ElementModification {
  id: string;
  selector: string;
  type: 'text' | 'style' | 'attribute' | 'delete' | 'html' | 'animation';
  property?: string;
  oldValue?: string;
  newValue?: string;
  scope: 'current' | 'all';
  affectedFiles?: string[];
  timestamp: number;
}

export interface HistoryEntry {
  id: string;
  modification: ElementModification;
  previousHtml?: string;
  canUndo: boolean;
}

export interface AnimationPreset {
  id: string;
  name: string;
  description: string;
  css: string;
  keyframes?: string;
  duration: string;
  timingFunction: string;
  category: 'entrance' | 'exit' | 'attention' | 'hover';
}

export interface BrokenLink {
  file: string;
  type: 'src' | 'href' | 'background';
  originalUrl: string;
  element: string;
  status: 'missing' | 'invalid' | 'external';
  suggestedFix?: string;
  selected?: boolean;
}

export interface ExtractedSkill {
  id: string;
  name: string;
  type: 'style' | 'animation' | 'component' | 'layout';
  description: string;
  css?: string;
  html?: string;
  preview?: string;
  tags: string[];
}

export type EditMode = 'select' | 'text' | 'image' | 'style' | 'animation';
export type EditScope = 'current' | 'all';
export type ViewMode = 'preview' | 'code' | 'split';
export type CodeTab = 'html' | 'css';
export type ViewportSize = 'mobile' | 'tablet' | 'laptop' | 'desktop';
export type InteractionMode = 'edit' | 'preview';

export interface PreviewEditorState {
  selectedFile: string | null;
  htmlContent: string;
  cssContent: string;
  selectedElement: SelectedElement | null;
  editMode: EditMode;
  editScope: EditScope;
  viewMode: ViewMode;
  codeTab: CodeTab;
  viewportSize: ViewportSize;
  isFullscreen: boolean;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  history: HistoryEntry[];
  historyIndex: number;
  brokenLinks: BrokenLink[];
  extractedSkills: ExtractedSkill[];
}

export interface ComponentDragState {
  isDragging: boolean;
  component: StoredComponent | null;
}
