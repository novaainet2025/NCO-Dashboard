/**
 * Element Drawing Tool (onlook + december pattern)
 *
 * Draw rectangles on the preview to create new JSX elements.
 * Converts drawn rectangles to positioned div/section elements.
 */

// ============================================================================
// Types
// ============================================================================

export type DrawingTool = 'select' | 'rectangle' | 'text' | 'image' | 'button';

export interface DrawingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DrawnElement {
  id: string;
  tool: DrawingTool;
  rect: DrawingRect;
  /** Generated JSX tag */
  tag: string;
  /** Tailwind classes */
  className: string;
  /** Inner content */
  content: string;
  /** Timestamp */
  createdAt: number;
}

export interface DrawingState {
  tool: DrawingTool;
  isDrawing: boolean;
  startPoint: { x: number; y: number } | null;
  currentRect: DrawingRect | null;
  drawnElements: DrawnElement[];
}

// ============================================================================
// Element Templates
// ============================================================================

const ELEMENT_TEMPLATES: Record<DrawingTool, {
  tag: string;
  baseClasses: string;
  content: string;
}> = {
  select: { tag: 'div', baseClasses: '', content: '' },
  rectangle: {
    tag: 'div',
    baseClasses: 'bg-gray-100 rounded-lg border border-gray-200',
    content: '',
  },
  text: {
    tag: 'p',
    baseClasses: 'text-base text-gray-800',
    content: 'Text content',
  },
  image: {
    tag: 'div',
    baseClasses: 'bg-gradient-to-br from-gray-200 to-gray-300 rounded-lg flex items-center justify-center text-gray-400',
    content: 'Image',
  },
  button: {
    tag: 'button',
    baseClasses: 'px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium',
    content: 'Button',
  },
};

// ============================================================================
// Drawing Manager
// ============================================================================

export class DrawingManager {
  private state: DrawingState = {
    tool: 'select',
    isDrawing: false,
    startPoint: null,
    currentRect: null,
    drawnElements: [],
  };

  private onChange?: (state: DrawingState) => void;

  constructor(onChange?: (state: DrawingState) => void) {
    this.onChange = onChange;
  }

  private emit(): void {
    this.onChange?.({ ...this.state });
  }

  /** Set the active drawing tool */
  setTool(tool: DrawingTool): void {
    this.state.tool = tool;
    this.state.isDrawing = false;
    this.state.startPoint = null;
    this.state.currentRect = null;
    this.emit();
  }

  /** Start drawing at a point */
  startDrawing(x: number, y: number): void {
    if (this.state.tool === 'select') return;

    this.state.isDrawing = true;
    this.state.startPoint = { x, y };
    this.state.currentRect = { x, y, width: 0, height: 0 };
    this.emit();
  }

  /** Update drawing as mouse moves */
  updateDrawing(x: number, y: number): void {
    if (!this.state.isDrawing || !this.state.startPoint) return;

    const start = this.state.startPoint;
    this.state.currentRect = {
      x: Math.min(start.x, x),
      y: Math.min(start.y, y),
      width: Math.abs(x - start.x),
      height: Math.abs(y - start.y),
    };
    this.emit();
  }

  /** Finish drawing and create element */
  finishDrawing(): DrawnElement | null {
    if (!this.state.isDrawing || !this.state.currentRect) {
      this.state.isDrawing = false;
      this.state.startPoint = null;
      this.state.currentRect = null;
      this.emit();
      return null;
    }

    const rect = this.state.currentRect;

    // Minimum size check
    if (rect.width < 10 || rect.height < 10) {
      this.state.isDrawing = false;
      this.state.startPoint = null;
      this.state.currentRect = null;
      this.emit();
      return null;
    }

    const template = ELEMENT_TEMPLATES[this.state.tool];
    const element: DrawnElement = {
      id: `drawn-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      tool: this.state.tool,
      rect,
      tag: template.tag,
      className: template.baseClasses,
      content: template.content,
      createdAt: Date.now(),
    };

    this.state.drawnElements.push(element);
    this.state.isDrawing = false;
    this.state.startPoint = null;
    this.state.currentRect = null;
    this.emit();

    return element;
  }

  /** Cancel current drawing */
  cancelDrawing(): void {
    this.state.isDrawing = false;
    this.state.startPoint = null;
    this.state.currentRect = null;
    this.emit();
  }

  /** Remove a drawn element */
  removeElement(id: string): void {
    this.state.drawnElements = this.state.drawnElements.filter(e => e.id !== id);
    this.emit();
  }

  /** Clear all drawn elements */
  clearAll(): void {
    this.state.drawnElements = [];
    this.emit();
  }

  /** Get current state */
  getState(): DrawingState {
    return { ...this.state };
  }

  /**
   * Convert a drawn element to JSX code string
   */
  toJSX(element: DrawnElement): string {
    const { tag, className, content, rect } = element;
    const style = `style={{ position: 'absolute', left: ${Math.round(rect.x)}, top: ${Math.round(rect.y)}, width: ${Math.round(rect.width)}, height: ${Math.round(rect.height)} }}`;

    if (content) {
      return `<${tag} className="${className}" ${style}>${content}</${tag}>`;
    }
    return `<${tag} className="${className}" ${style} />`;
  }

  /**
   * Convert all drawn elements to JSX
   */
  toJSXAll(): string {
    return this.state.drawnElements.map(e => this.toJSX(e)).join('\n      ');
  }
}

// ============================================================================
// Singleton
// ============================================================================

let drawingManagerInstance: DrawingManager | null = null;

export function getDrawingManager(onChange?: (state: DrawingState) => void): DrawingManager {
  if (!drawingManagerInstance) {
    drawingManagerInstance = new DrawingManager(onChange);
  }
  return drawingManagerInstance;
}

export default getDrawingManager;
