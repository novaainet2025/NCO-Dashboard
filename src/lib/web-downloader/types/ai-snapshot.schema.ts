export interface AIReadyWebSnapshot {
  metadata: {
    url: string;
    timestamp: number;
    viewport: { width: number; height: number };
    title: string;
    engine: 'playwright';
    version: '2.0.0';
  };
  
  designTokens: {
    colors: { 
      [id: string]: {
        value: string;
        usageCount: number;
        cssVariable?: string;
      } 
    };
    typography: { 
      [id: string]: { 
        fontFamily: string; 
        fontSize: string; 
        fontWeight: number;
        lineHeight: string;
        usageCount: number;
      } 
    };
    spacing: number[];
    shadows: string[];
    borderRadius: string[];
    breakpoints: number[];
  };

  components: AIComponentNode[];
}

export interface AIComponentNode {
  id: string;
  type: ComponentType;
  parentId: string | null;
  childrenIds: string[];
  
  styles: {
    computed: Record<string, string>; 
    
    boxModel: { 
      x: number; 
      y: number; 
      width: number; 
      height: number; 
      margin: { top: number; right: number; bottom: number; left: number }; 
      padding: { top: number; right: number; bottom: number; left: number }; 
    };
    
    layout: {
      display: string;
      flexDirection?: string;
      justifyContent?: string;
      alignItems?: string;
      gap?: string;
      gridTemplateColumns?: string;
      position?: string;
      zIndex?: string;
    };
  };

  props: {
    tagName: string;
    text?: string;
    src?: string;
    href?: string;
    alt?: string;
    attributes: Record<string, string>;
    classes: string[];
  };

  states: {
    default: { screenshot?: string };
    hover?: { 
      hasChanges: boolean;
      changes: Record<string, string>;
      screenshot?: string; 
    };
    focus?: { 
      hasChanges: boolean;
      changes: Record<string, string>; 
    };
    active?: { 
      hasChanges: boolean;
      changes: Record<string, string>; 
    };
  };

  animations: AIAnimation[];
}

export type ComponentType = 
  | 'hero' 
  | 'card' 
  | 'nav' 
  | 'button' 
  | 'input' 
  | 'image' 
  | 'text' 
  | 'container' 
  | 'list' 
  | 'item' 
  | 'footer' 
  | 'generic';

export interface AIAnimation {
  trigger: 'load' | 'hover' | 'scroll' | 'click';
  type: 'css-transition' | 'css-animation' | 'js-animation' | 'unknown';
  
  properties?: string[];
  duration?: number;
  delay?: number;
  easing?: string;
  iterationCount?: string | number;
  
  keyframes?: Array<{ 
    percent: number; 
    styles: Record<string, string>; 
  }>;
}

export interface ExtractionResult {
  snapshot: AIReadyWebSnapshot;
  screenshots: {
    fullPage: string;
    viewport: string;
    components: Record<string, string>;
  };
  statistics: {
    nodeCount: number;
    depth: number;
    extractionTimeMs: number;
    tokenCountApprox: number;
  };
}
