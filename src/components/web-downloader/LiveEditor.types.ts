/**
 * LiveEditor Type Definitions
 *
 * TypeScript 타입 정의
 */

import type { ElementStyles } from './property-panel/types';

/**
 * LiveEditor Props
 */
export interface LiveEditorProps {
  /** 다운로드 작업 ID */
  taskId: string;
  /** 편집할 HTML 파일 목록 */
  htmlFiles: Array<{ name: string; path: string; size: number }>;
  /** 에디터 닫기 콜백 */
  onClose: () => void;
  /** 초기 선택 파일 (선택사항) */
  initialFile?: string;
  /** 자동 저장 활성화 (선택사항) */
  enableAutoSave?: boolean;
  /** 자동 저장 간격 (밀리초, 기본값: 30000) */
  autoSaveInterval?: number;
  /** 저장 성공 콜백 (선택사항) */
  onSaveSuccess?: (fileName: string) => void;
  /** 저장 실패 콜백 (선택사항) */
  onSaveError?: (error: Error) => void;
}

/**
 * Selected Element Information
 */
export interface SelectedElement {
  /** 고유 ID (타임스탬프 기반) */
  id: string;
  /** CSS 선택자 */
  selector: string;
  /** HTML 태그명 */
  tagName: string;
  /** CSS 클래스 */
  className: string;
  /** DOM element의 id 속성 */
  elementId: string;
  /** 요소의 텍스트 내용 */
  text: string;
  /** innerHTML */
  innerHTML: string;
  /** outerHTML */
  outerHTML: string;
  /** Computed styles */
  styles: ElementStyles;
  /** 요소의 위치 및 크기 */
  rect: DOMRect;
  /** DOM path for accurate selection */
  path: number[];
}

/**
 * History Entry
 */
export interface HistoryEntry {
  /** 고유 ID */
  id: string;
  /** 변경 타입 */
  type: 'style' | 'content' | 'structure' | 'delete' | 'add' | 'move';
  /** 타임스탬프 */
  timestamp: number;
  /** 변경된 요소 */
  element: SelectedElement | null;
  /** 이전 값 */
  previousValue: any;
  /** 새 값 */
  newValue: any;
  /** 전체 HTML 스냅샷 */
  html: string;
}

/**
 * Drag State
 */
export interface DragState {
  /** 드래그 중 여부 */
  isDragging: boolean;
  /** 시작 X 좌표 */
  startX: number;
  /** 시작 Y 좌표 */
  startY: number;
  /** 드래그 중인 요소 ID */
  elementId: string;
  /** 초기 rect */
  initialRect: DOMRect | null;
  /** 현재 X 오프셋 */
  offsetX?: number;
  /** 현재 Y 오프셋 */
  offsetY?: number;
}

/**
 * Resize Handle Direction
 */
export type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

/**
 * Resize State
 */
export interface ResizeState {
  /** 리사이즈 중 여부 */
  isResizing: boolean;
  /** 리사이즈 핸들 방향 */
  handle: ResizeHandle | null;
  /** 시작 X 좌표 */
  startX: number;
  /** 시작 Y 좌표 */
  startY: number;
  /** 리사이즈 중인 요소 ID */
  elementId: string;
  /** 초기 rect */
  initialRect: DOMRect | null;
  /** 종횡비 고정 여부 */
  lockAspectRatio?: boolean;
}

/**
 * Editor Mode
 */
export type EditorMode = 'select' | 'drag' | 'pan';

/**
 * Notification Type
 */
export interface Notification {
  /** 알림 타입 */
  type: 'success' | 'error' | 'info' | 'warning';
  /** 알림 메시지 */
  message: string;
  /** 타임스탬프 */
  timestamp: number;
}

/**
 * iframe Message Types (Parent → iframe)
 */
export type IframeMessageToChild =
  | {
      type: 'updateStyle';
      property: string;
      value: string;
    }
  | {
      type: 'deleteElement';
    }
  | {
      type: 'duplicateElement';
    }
  | {
      type: 'restoreHTML';
      html: string;
    }
  | {
      type: 'getHTMLSnapshot';
    }
  | {
      type: 'moveElement';
      offsetX: number;
      offsetY: number;
    }
  | {
      type: 'resizeElement';
      width: string;
      height: string;
    };

/**
 * iframe Message Types (iframe → Parent)
 */
export type IframeMessageToParent =
  | {
      type: 'elementSelected';
      element: SelectedElement;
    }
  | {
      type: 'elementHovered';
      element: SelectedElement;
    }
  | {
      type: 'elementUnhovered';
    }
  | {
      type: 'htmlSnapshot';
      html: string;
    }
  | {
      type: 'elementMoved';
      element: SelectedElement;
    }
  | {
      type: 'elementResized';
      element: SelectedElement;
    };

/**
 * Save HTML Request
 */
export interface SaveHTMLRequest {
  /** 작업 ID */
  taskId: string;
  /** 파일명 */
  fileName: string;
  /** HTML 내용 */
  html: string;
}

/**
 * Save HTML Response
 */
export interface SaveHTMLResponse {
  /** 성공 여부 */
  success: boolean;
  /** 저장된 파일 경로 */
  path?: string;
  /** 에러 메시지 */
  error?: string;
}

/**
 * Element Info for Property Panel
 */
export interface ElementInfo {
  /** HTML 태그명 */
  tagName: string;
  /** CSS 클래스 */
  className?: string;
  /** DOM element의 id 속성 */
  id?: string;
  /** CSS 선택자 */
  selector?: string;
  /** outerHTML */
  outerHTML?: string;
  /** innerHTML */
  innerHTML?: string;
  /** 텍스트 내용 */
  text?: string;
}

/**
 * Canvas Options
 */
export interface CanvasOptions {
  /** 줌 레벨 (%) */
  zoom: number;
  /** 그리드 표시 여부 */
  showGrid: boolean;
  /** 눈금자 표시 여부 */
  showRulers: boolean;
  /** 오버레이 표시 여부 */
  showOverlay: boolean;
  /** 그리드 크기 (px) */
  gridSize?: number;
  /** 그리드 색상 */
  gridColor?: string;
}

/**
 * Tool Options
 */
export interface ToolOptions {
  /** 선택 도구 활성화 */
  enableSelect: boolean;
  /** 드래그 도구 활성화 */
  enableDrag: boolean;
  /** 리사이즈 도구 활성화 */
  enableResize: boolean;
  /** 삭제 도구 활성화 */
  enableDelete: boolean;
  /** 복제 도구 활성화 */
  enableDuplicate: boolean;
}

/**
 * Editor Settings
 */
export interface EditorSettings {
  /** 자동 저장 활성화 */
  autoSave: boolean;
  /** 자동 저장 간격 (밀리초) */
  autoSaveInterval: number;
  /** 히스토리 최대 크기 */
  maxHistorySize: number;
  /** 요소 잠금 기본값 */
  defaultLocked: boolean;
  /** 스냅 활성화 */
  enableSnap: boolean;
  /** 스냅 거리 (px) */
  snapDistance: number;
}

/**
 * Export all types
 */
export type {
  LiveEditorProps as default,
};
