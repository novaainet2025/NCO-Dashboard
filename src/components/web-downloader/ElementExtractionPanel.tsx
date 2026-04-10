/**
 * ElementExtractionPanel v2.0
 *
 * 선택한 요소의 완전한 구성 요소 추출 및 저장 패널
 * - 원본 페이지에서 직접 CSS 추출 (외부 스타일시트 포함)
 * - 리사이즈 가능한 패널
 * - 원본과 동일한 미리보기
 * - NCO AI 추출 지원
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  X, Save, Copy, Check, Eye, Layers, Package,
  ChevronRight, RefreshCw, Download, Sparkles,
  FileCode, Palette, Box, Zap, Monitor, Tablet, Smartphone,
  Camera, Split, CheckCircle2, XCircle, AlertTriangle,
  GripVertical, Cpu, Wand2
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Extended element data from iframe selection
export interface ExtractedElementData {
  selector: string;
  tagName: string;
  className: string;
  id: string;
  text: string;
  outerHTML: string;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
    top: number;
    left: number;
  };
  category: 'navigation' | 'hero' | 'footer' | 'card' | 'button' | 'generic';
  computed: Record<string, string>;
  breadcrumbs: Array<{ tagName: string; selector: string }>;
  // Full extraction data
  fullCSS?: string;
  parentStyles?: string;
  externalCSS?: string;
  animations?: string[];
  fonts?: string[];
  dependencies?: string[];
  screenshot?: string;
  // Complete CSS extraction (P0 - hover, animations, etc.)
  completeCSS?: {
    baseStyles: string;
    hoverStyles: string;
    focusStyles: string;
    activeStyles: string;
    keyframes: Array<{ name: string; css: string }>;
    transitions: Array<{ property: string; duration: string; timing: string }>;
    cssVariables: string;
    mediaQueries: Array<{ query: string; css: string }>;
    fullCSS: string;
  };
}

interface ElementExtractionPanelProps {
  element: ExtractedElementData | null;
  taskId: string;
  onClose: () => void;
  onSaveToLibrary?: (component: SavedComponent) => void;
  /** 원본 페이지가 로드된 iframe 참조 - 정확한 원본 캡처에 사용 */
  sourceIframeRef?: React.RefObject<HTMLIFrameElement | null>;
}

export interface SavedComponent {
  id: string;
  name: string;
  category: string;
  tags: string[];
  html: string;
  css: string;
  js?: string;
  reactCode?: string;
  typescript?: string;
  screenshot?: string;
  animations?: string[];
  fonts?: string[];
  dependencies?: string[];
  metadata: {
    selector: string;
    sourceTaskId: string;
    extractedAt: number;
    dimensions: { width: number; height: number };
  };
}

type TabType = 'preview' | 'html' | 'css' | 'js' | 'react' | 'deps';

// Resizable panel hook
function useResizable(initialHeight: number, minHeight: number, maxHeight: number) {
  const [height, setHeight] = useState(initialHeight);
  const [isResizing, setIsResizing] = useState(false);
  const startY = useRef(0);
  const startHeight = useRef(0);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    startY.current = e.clientY;
    startHeight.current = height;
  }, [height]);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const delta = startY.current - e.clientY;
      const newHeight = Math.max(minHeight, Math.min(maxHeight, startHeight.current + delta));
      setHeight(newHeight);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, minHeight, maxHeight]);

  return { height, isResizing, handleMouseDown };
}

// Horizontal resizable hook for split view
function useHorizontalResizable(initialWidth: number, minWidth: number, maxWidth: number) {
  const [width, setWidth] = useState(initialWidth);
  const [isResizing, setIsResizing] = useState(false);
  const startX = useRef(0);
  const startWidth = useRef(0);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
    startX.current = e.clientX;
    startWidth.current = width;
  }, [width]);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const delta = e.clientX - startX.current;
      const newWidth = Math.max(minWidth, Math.min(maxWidth, startWidth.current + delta));
      setWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, minWidth, maxWidth]);

  return { width, isResizing, handleMouseDown };
}

export default function ElementExtractionPanel({
  element,
  taskId,
  onClose,
  onSaveToLibrary,
  sourceIframeRef
}: ElementExtractionPanelProps) {
  // Panel resize
  const { height: panelHeight, isResizing: isPanelResizing, handleMouseDown: handlePanelResize } =
    useResizable(450, 200, 800);

  // Horizontal split resize (percentage based)
  const [leftPanelWidth, setLeftPanelWidth] = useState(50);

  // State
  const [activeTab, setActiveTab] = useState<TabType>('preview');
  const [componentName, setComponentName] = useState('');
  const [componentTags, setComponentTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [comparisonScore, setComparisonScore] = useState<number | null>(null);
  const [useAIExtraction, setUseAIExtraction] = useState(false);

  // Extracted data
  const [extractedCSS, setExtractedCSS] = useState('');
  const [extractedJS, setExtractedJS] = useState('');
  const [extractedReact, setExtractedReact] = useState('');
  const [extractedAnimations, setExtractedAnimations] = useState<string[]>([]);
  const [extractedFonts, setExtractedFonts] = useState<string[]>([]);
  const [extractedDependencies, setExtractedDependencies] = useState<string[]>([]);
  const [originalScreenshot, setOriginalScreenshot] = useState<string | null>(null);
  const [fullPageCSS, setFullPageCSS] = useState('');
  // Page background color for accurate preview
  const [pageBackgroundColor, setPageBackgroundColor] = useState('#1a1a1e');

  const previewIframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Initialize component name
  useEffect(() => {
    if (element) {
      const baseName = element.id ||
        (typeof element.className === 'string' ? element.className.split(' ')[0] : '') ||
        `${element.tagName.toLowerCase()}-component`;
      setComponentName(toPascalCase(baseName.replace(/[^a-zA-Z0-9-_]/g, '')));

      const autoTags: string[] = [element.category];
      if (element.tagName) autoTags.push(element.tagName.toLowerCase());
      if (element.computed['display']?.includes('flex')) autoTags.push('flexbox');
      if (element.computed['display']?.includes('grid')) autoTags.push('grid');
      setComponentTags([...new Set(autoTags.filter(Boolean))]);

      // Start extraction
      extractFullComponentData(element);
    }
  }, [element]);

  const toPascalCase = (str: string): string => {
    return str
      .replace(/[-_](.)/g, (_, c) => c.toUpperCase())
      .replace(/^(.)/, (_, c) => c.toUpperCase())
      .replace(/[^a-zA-Z0-9]/g, '') || 'Component';
  };

  // Main extraction function
  const extractFullComponentData = async (el: ExtractedElementData) => {
    setIsExtracting(true);

    try {
      // [P0] Extract page background color from source iframe
      if (sourceIframeRef?.current) {
        try {
          const sourceDoc = sourceIframeRef.current.contentDocument;
          if (sourceDoc) {
            // Try to get background from body, then html, then fallback
            const bodyStyles = sourceDoc.defaultView?.getComputedStyle(sourceDoc.body);
            const htmlStyles = sourceDoc.defaultView?.getComputedStyle(sourceDoc.documentElement);

            let bgColor = bodyStyles?.backgroundColor || '';
            if (!bgColor || bgColor === 'rgba(0, 0, 0, 0)' || bgColor === 'transparent') {
              bgColor = htmlStyles?.backgroundColor || '';
            }

            // Also check for any parent element background
            if (!bgColor || bgColor === 'rgba(0, 0, 0, 0)' || bgColor === 'transparent') {
              const targetElement = sourceDoc.querySelector(el.selector);
              if (targetElement) {
                let parent = targetElement.parentElement;
                while (parent && parent !== sourceDoc.body) {
                  const parentBg = sourceDoc.defaultView?.getComputedStyle(parent).backgroundColor;
                  if (parentBg && parentBg !== 'rgba(0, 0, 0, 0)' && parentBg !== 'transparent') {
                    bgColor = parentBg;
                    break;
                  }
                  parent = parent.parentElement;
                }
              }
            }

            if (bgColor && bgColor !== 'rgba(0, 0, 0, 0)' && bgColor !== 'transparent') {
              setPageBackgroundColor(bgColor);
              systemLogger.info('[ElementExtraction] Page background color:', bgColor);
            }
          }
        } catch (e) {
          systemLogger.warn('[ElementExtraction] Failed to extract background color:', e);
        }
      }

      // [P1] Collect parent classes for complete style extraction
      const parentClasses: string[] = [];
      if (el.breadcrumbs) {
        el.breadcrumbs.forEach(crumb => {
          // Extract class names from selector (e.g., "div.parent-class" -> "parent-class")
          const classMatch = crumb.selector.match(/\.([a-zA-Z0-9_-]+)/);
          if (classMatch) {
            parentClasses.push(classMatch[1]);
          }
        });
      }

      // Combine element classes with parent classes for comprehensive CSS extraction
      const allClasses = [
        ...(typeof el.className === 'string' ? el.className.split(' ') : []),
        ...parentClasses
      ].filter(c => c && !c.startsWith('ai-skill'));

      // 1. Fetch full CSS from task's downloaded files
      const cssResponse = await fetch(`/api/downloader/extract-full-css`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          selector: el.selector,
          html: el.outerHTML,
          computed: el.computed,
          className: allClasses.join(' '), // Include parent classes
          parentSelectors: el.breadcrumbs?.map(b => b.selector) || [] // For nested rule extraction
        })
      });

      if (cssResponse.ok) {
        const cssData = await cssResponse.json();
        setExtractedCSS(cssData.elementCSS || '');
        setFullPageCSS(cssData.fullCSS || '');
        setExtractedAnimations(cssData.animations || []);
        setExtractedFonts(cssData.fonts || []);
      } else {
        // Fallback: Generate from computed styles
        setExtractedCSS(generateComprehensiveCSS(el));
      }

      // 2. Extract JS
      setExtractedJS(extractInlineJS(el.outerHTML));

      // 3. Generate React
      setExtractedReact(generateReactComponent(el, componentName || 'Component'));

      // 4. Detect dependencies
      setExtractedDependencies(detectDependencies(el.outerHTML, extractedCSS || ''));

      // 5. Capture original screenshot
      await captureOriginalScreenshot();

      // 6. Calculate score after preview loads
      setTimeout(() => calculateComparisonScore(), 1500);

    } catch (error) {
      systemLogger.error('Extraction failed:', error);
      setExtractedCSS(generateComprehensiveCSS(el));
    } finally {
      setIsExtracting(false);
    }
  };

  // Generate comprehensive CSS from computed styles
  const generateComprehensiveCSS = (el: ExtractedElementData): string => {
    const selector = el.id ? `#${el.id}` :
      (typeof el.className === 'string' && el.className)
        ? `.${el.className.split(' ').filter(c => c && !c.startsWith('ai-skill')).join('.')}`
        : el.tagName.toLowerCase();

    // All important CSS properties
    const importantProps = [
      'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index',
      'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
      'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
      'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
      'flex', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap',
      'grid-template-columns', 'grid-template-rows', 'grid-gap',
      'background', 'background-color', 'background-image', 'background-size', 'background-position',
      'color', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing',
      'text-align', 'text-decoration', 'text-transform',
      'border', 'border-width', 'border-style', 'border-color', 'border-radius',
      'box-shadow', 'opacity', 'overflow', 'overflow-x', 'overflow-y',
      'transform', 'transition', 'animation'
    ];

    const styleLines: string[] = [];
    importantProps.forEach(prop => {
      const value = el.computed[prop];
      if (value && value !== 'none' && value !== 'normal' && value !== 'auto' && value !== '0px' && value !== 'rgba(0, 0, 0, 0)') {
        styleLines.push(`  ${prop}: ${value};`);
      }
    });

    // Add box-sizing
    styleLines.unshift('  box-sizing: border-box;');

    return `/* Extracted styles for ${selector} */\n${selector} {\n${styleLines.join('\n')}\n}\n\n/* Child elements may need additional styling */`;
  };

  // Extract inline JS
  const extractInlineJS = (html: string): string => {
    const scriptMatches = html.match(/<script[^>]*>([\s\S]*?)<\/script>/gi) || [];
    const onEventMatches = html.match(/on\w+="[^"]+"/gi) || [];

    let js = '';
    scriptMatches.forEach(match => {
      const content = match.replace(/<\/?script[^>]*>/gi, '').trim();
      if (content) js += content + '\n\n';
    });

    if (onEventMatches.length > 0) {
      js += '// Event handlers:\n';
      onEventMatches.forEach(match => {
        js += `// ${match}\n`;
      });
    }

    return js.trim() || '// No JavaScript detected';
  };

  // Generate React component
  const generateReactComponent = (el: ExtractedElementData, name: string): string => {
    let cleanHtml = el.outerHTML
      .replace(/class=/g, 'className=')
      .replace(/for=/g, 'htmlFor=')
      .replace(/tabindex=/gi, 'tabIndex=')
      .replace(/onclick=/gi, 'onClick=')
      .replace(/onmouseover=/gi, 'onMouseOver=')
      .replace(/onmouseout=/gi, 'onMouseOut=')
      .replace(/onmouseenter=/gi, 'onMouseEnter=')
      .replace(/onmouseleave=/gi, 'onMouseLeave=');

    // Convert inline styles
    cleanHtml = cleanHtml.replace(/style="([^"]+)"/g, (_, styles) => {
      try {
        const styleObj = styles.split(';')
          .filter((s: string) => s.trim())
          .map((s: string) => {
            const colonIndex = s.indexOf(':');
            if (colonIndex === -1) return null;
            const prop = s.slice(0, colonIndex).trim();
            const value = s.slice(colonIndex + 1).trim();
            const camelProp = prop.replace(/-([a-z])/g, (_: string, c: string) => c.toUpperCase());
            return `${camelProp}: '${value.replace(/'/g, "\\'")}'`;
          })
          .filter(Boolean)
          .join(', ');
        return `style={{${styleObj}}}`;
      } catch {
        return 'style={{}}';
      }
    });

    return `import React from 'react';
import './${name}.css';

import { systemLogger } from '@/lib/logger';
interface ${name}Props {
  className?: string;
  children?: React.ReactNode;
}

export function ${name}({ className = '', children }: ${name}Props) {
  return (
    <div className={\`${name.toLowerCase()}-wrapper \${className}\`}>
      ${cleanHtml.split('\n').map((line, i) => i === 0 ? line : '      ' + line).join('\n')}
      {children}
    </div>
  );
}

export default ${name};
`;
  };

  // Detect dependencies
  const detectDependencies = (html: string, css: string): string[] => {
    const deps: string[] = [];
    const combined = (html + css).toLowerCase();

    if (combined.includes('tailwind') || /\b(flex|grid|p-\d|m-\d|text-)\b/.test(combined)) deps.push('tailwindcss');
    if (combined.includes('bootstrap') || combined.includes('btn-')) deps.push('bootstrap');
    if (combined.includes('framer') || combined.includes('motion')) deps.push('framer-motion');
    if (combined.includes('animate__') || combined.includes('animate.css')) deps.push('animate.css');
    if (combined.includes('lucide')) deps.push('lucide-react');
    if (combined.includes('heroicon')) deps.push('@heroicons/react');

    return [...new Set(deps)];
  };

  // Capture original screenshot from the SOURCE iframe (not preview)
  const captureOriginalScreenshot = async () => {
    try {
      // Priority 1: Use sourceIframeRef (original page) for accurate capture
      if (sourceIframeRef?.current && element?.selector) {
        try {
          const html2canvas = (await import('html2canvas')).default;
          const sourceDoc = sourceIframeRef.current.contentDocument;

          if (sourceDoc) {
            // Find the selected element in the source iframe
            const targetElement = sourceDoc.querySelector(element.selector) as HTMLElement;

            if (targetElement) {
              // Capture only the selected element
              const canvas = await html2canvas(targetElement, {
                backgroundColor: null,
                scale: 2,
                logging: false,
                useCORS: true,
                allowTaint: true,
                // Use element's actual position
                x: 0,
                y: 0,
                width: targetElement.offsetWidth,
                height: targetElement.offsetHeight,
              });
              setOriginalScreenshot(canvas.toDataURL('image/png'));
              systemLogger.info('[ElementExtraction] Original captured from source iframe');
              return;
            }
          }
        } catch (e) {
          systemLogger.warn('[ElementExtraction] Source iframe capture failed, trying API:', e);
        }
      }

      // Priority 2: Request screenshot from server (Playwright)
      const response = await fetch(`/api/downloader/capture-element-screenshot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          selector: element?.selector,
          rect: element?.rect
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.screenshot) {
          setOriginalScreenshot(data.screenshot);
          systemLogger.info('[ElementExtraction] Original captured via API');
          return;
        }
      }

      // Priority 3: Fallback to preview iframe (last resort - not ideal)
      if (previewIframeRef.current) {
        setTimeout(async () => {
          try {
            const html2canvas = (await import('html2canvas')).default;
            const iframe = previewIframeRef.current;
            if (iframe?.contentDocument?.body) {
              const canvas = await html2canvas(iframe.contentDocument.body, {
                backgroundColor: '#ffffff',
                scale: 2,
                logging: false,
                useCORS: true,
                allowTaint: true
              });
              setOriginalScreenshot(canvas.toDataURL('image/png'));
              systemLogger.warn('[ElementExtraction] Using preview as original (not accurate)');
            }
          } catch (e) {
            systemLogger.error('Fallback screenshot failed:', e);
          }
        }, 1000);
      }
    } catch (error) {
      systemLogger.error('Screenshot capture failed:', error);
    }
  };

  // Calculate comparison score
  const calculateComparisonScore = useCallback(() => {
    if (!element) return;

    // Score based on extraction completeness
    let score = 0;
    const maxScore = 100;

    // HTML (25 points)
    if (element.outerHTML && element.outerHTML.length > 20) score += 25;

    // CSS (35 points)
    if (extractedCSS.length > 100) score += 35;
    else if (extractedCSS.length > 50) score += 20;
    else if (extractedCSS.length > 0) score += 10;

    // Computed styles (20 points)
    const styleCount = Object.keys(element.computed || {}).length;
    if (styleCount > 20) score += 20;
    else if (styleCount > 10) score += 15;
    else if (styleCount > 0) score += 5;

    // Fonts (10 points)
    if (extractedFonts.length > 0) score += 10;

    // Structure (10 points)
    if (element.breadcrumbs?.length > 0) score += 10;

    setComparisonScore(Math.min(maxScore, score));
  }, [element, extractedCSS, extractedFonts]);

  // NCO AI Extraction
  const handleAIExtraction = async () => {
    if (!element) return;
    setUseAIExtraction(true);
    setIsExtracting(true);

    try {
      const response = await fetch('/api/orchestrator/extract-component', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId,
          element: {
            selector: element.selector,
            html: element.outerHTML,
            computed: element.computed,
            category: element.category
          },
          mode: 'comprehensive'
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.css) setExtractedCSS(data.css);
        if (data.react) setExtractedReact(data.react);
        if (data.fonts) setExtractedFonts(data.fonts);
        if (data.dependencies) setExtractedDependencies(data.dependencies);
        setComparisonScore(data.score || 95);
      }
    } catch (error) {
      systemLogger.error('AI extraction failed:', error);
    } finally {
      setIsExtracting(false);
    }
  };

  // Copy to clipboard
  const copyToClipboard = async (text: string, tabName: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTab(tabName);
      setTimeout(() => setCopiedTab(null), 2000);
    } catch (error) {
      systemLogger.error('Copy failed:', error);
    }
  };

  // Add/remove tags
  const addTag = () => {
    if (tagInput.trim() && !componentTags.includes(tagInput.trim())) {
      setComponentTags([...componentTags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setComponentTags(componentTags.filter(t => t !== tag));
  };

  // Save to library
  const handleSaveToLibrary = async () => {
    if (!element || !componentName.trim()) return;
    setIsSaving(true);

    try {
      const savedComponent: SavedComponent = {
        id: `comp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        name: componentName,
        category: element.category,
        tags: componentTags,
        html: element.outerHTML,
        css: extractedCSS,
        js: extractedJS || undefined,
        reactCode: extractedReact || undefined,
        screenshot: originalScreenshot || undefined,
        animations: extractedAnimations.length > 0 ? extractedAnimations : undefined,
        fonts: extractedFonts.length > 0 ? extractedFonts : undefined,
        dependencies: extractedDependencies.length > 0 ? extractedDependencies : undefined,
        metadata: {
          selector: element.selector,
          sourceTaskId: taskId,
          extractedAt: Date.now(),
          dimensions: { width: element.rect.width, height: element.rect.height }
        }
      };

      const response = await fetch('/api/web-downloader/components/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(savedComponent)
      });

      if (response.ok) {
        onSaveToLibrary?.(savedComponent);
      }
    } catch (error) {
      systemLogger.error('Save failed:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Export files
  const handleExport = async () => {
    if (!element || !componentName.trim()) return;

    const files = [
      { name: `${componentName}.html`, content: `<!DOCTYPE html>\n<html>\n<head>\n  <meta charset="UTF-8">\n  <link rel="stylesheet" href="${componentName}.css">\n</head>\n<body>\n${element.outerHTML}\n</body>\n</html>` },
      { name: `${componentName}.css`, content: extractedCSS },
      { name: `${componentName}.tsx`, content: extractedReact }
    ];

    if (extractedJS && extractedJS !== '// No JavaScript detected') {
      files.push({ name: `${componentName}.js`, content: extractedJS });
    }

    for (const file of files) {
      const blob = new Blob([file.content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(url);
      await new Promise(r => setTimeout(r, 100));
    }
  };

  // Preview HTML with full CSS - P0: Complete CSS including hover, animations
  const previewHtml = useMemo(() => {
    if (!element) return '';

    // P0: Prioritize completeCSS (from CSSOM) over server-extracted CSS
    // completeCSS includes: hover, focus, active, keyframes, transitions, variables
    const completeCSS = element.completeCSS;
    const cssToUse = completeCSS?.fullCSS || fullPageCSS || extractedCSS;

    // Extract font-family from computed styles or CSS
    const fontFamily = element.computed?.['font-family'] ||
      "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

    // Extract text color from computed styles
    const textColor = element.computed?.['color'] || 'inherit';

    // Build additional CSS sections for hover/animation preview
    let additionalCSS = '';

    if (completeCSS) {
      // Add CSS variables if not in fullCSS
      if (completeCSS.cssVariables && !cssToUse.includes(':root')) {
        additionalCSS += completeCSS.cssVariables + '\n';
      }

      // Add keyframes if not in fullCSS
      if (completeCSS.keyframes?.length) {
        completeCSS.keyframes.forEach(kf => {
          if (!cssToUse.includes(`@keyframes ${kf.name}`)) {
            additionalCSS += kf.css + '\n';
          }
        });
      }

      // Add hover styles if not in fullCSS
      if (completeCSS.hoverStyles && !cssToUse.includes(':hover')) {
        additionalCSS += '/* Hover States */\n' + completeCSS.hoverStyles + '\n';
      }

      // Add focus styles if not in fullCSS
      if (completeCSS.focusStyles && !cssToUse.includes(':focus')) {
        additionalCSS += '/* Focus States */\n' + completeCSS.focusStyles + '\n';
      }

      // Add media queries
      if (completeCSS.mediaQueries?.length) {
        completeCSS.mediaQueries.forEach(mq => {
          if (!cssToUse.includes(mq.query)) {
            additionalCSS += mq.css + '\n';
          }
        });
      }
    }

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <base href="/api/downloader/preview/${taskId}/">
  <style>
    /* P2: Minimal reset - only box-sizing, preserve original styles */
    *, *::before, *::after { box-sizing: border-box; }

    html, body {
      margin: 0;
      padding: 0;
      font-family: ${fontFamily};
      background: ${pageBackgroundColor};
      color: ${textColor};
      min-height: 100%;
    }

    /* Preview container */
    .extraction-preview-wrapper {
      display: flex;
      align-items: flex-start;
      justify-content: flex-start;
      min-height: 100%;
      padding: 8px;
      background: inherit;
    }

    /* P0: Complete CSS (hover, animations, keyframes, transitions) */
    ${additionalCSS}

    /* Server-extracted CSS (includes :root variables, @font-face) */
    ${cssToUse}
  </style>
</head>
<body>
  <div class="extraction-preview-wrapper">
    ${element.outerHTML}
  </div>
</body>
</html>`;
  }, [element, extractedCSS, fullPageCSS, taskId, pageBackgroundColor]);

  const viewportWidth = { desktop: '100%', tablet: '768px', mobile: '375px' }[viewport];

  if (!element) return null;

  return (
    <motion.div
      ref={containerRef}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: panelHeight, opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className="border-t border-white/10 bg-[#0f0f12] flex flex-col"
      style={{ height: panelHeight }}
    >
      {/* Resize Handle - Top */}
      <div
        onMouseDown={handlePanelResize}
        className={cn(
          "h-2 cursor-ns-resize flex items-center justify-center hover:bg-purple-500/20 transition-colors group",
          isPanelResizing && "bg-purple-500/30"
        )}
      >
        <div className="w-12 h-1 bg-white/20 rounded-full group-hover:bg-purple-400/50" />
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-2 py-1 bg-purple-500/20 rounded-lg border border-purple-500/30">
            <Layers className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-medium text-purple-300">Element Extraction</span>
          </div>

          {/* Breadcrumbs */}
          <div className="flex items-center gap-1 text-xs text-gray-500">
            {element.breadcrumbs?.slice(-3).map((crumb, i) => (
              <React.Fragment key={i}>
                {i > 0 && <ChevronRight className="w-3 h-3" />}
                <span className="hover:text-gray-300">{crumb.selector}</span>
              </React.Fragment>
            ))}
          </div>

          {/* Match Score */}
          {comparisonScore !== null && (
            <div className={cn(
              "flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium",
              comparisonScore >= 80 ? "bg-green-500/20 text-green-400 border border-green-500/30" :
              comparisonScore >= 50 ? "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30" :
              "bg-red-500/20 text-red-400 border border-red-500/30"
            )}>
              {comparisonScore >= 80 ? <CheckCircle2 className="w-3 h-3" /> :
               comparisonScore >= 50 ? <AlertTriangle className="w-3 h-3" /> :
               <XCircle className="w-3 h-3" />}
              {comparisonScore}% Match
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* AI Extraction Button */}
          <button
            onClick={handleAIExtraction}
            disabled={isExtracting}
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 rounded-lg text-xs font-medium text-blue-300 transition-colors"
            title="NCO AI로 추출 개선"
          >
            {isExtracting ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Wand2 className="w-3 h-3" />}
            AI 추출
          </button>

          <button
            onClick={handleExport}
            disabled={!componentName.trim()}
            className="flex items-center gap-2 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-medium text-gray-300"
          >
            <Download className="w-3 h-3" />
            Export
          </button>

          <button
            onClick={handleSaveToLibrary}
            disabled={isSaving || !componentName.trim()}
            className={cn(
              "flex items-center gap-2 px-4 py-1.5 rounded-lg text-xs font-medium transition-all",
              isSaving ? "bg-purple-600/50" : "bg-purple-600 hover:bg-purple-700"
            )}
          >
            {isSaving ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
            Save to Library
          </button>

          <button onClick={onClose} className="p-1.5 hover:bg-white/5 rounded-lg text-gray-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content - Resizable Split */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left: Visual Comparison */}
        <div
          className="border-r border-white/5 flex flex-col min-w-[300px]"
          style={{ width: `${leftPanelWidth}%` }}
        >
          {/* Preview Header */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/5 bg-white/2 flex-shrink-0">
            <div className="flex items-center gap-2">
              <Split className="w-3.5 h-3.5 text-gray-400" />
              <span className="text-xs font-medium text-gray-400">Visual Comparison</span>
            </div>
            <div className="flex items-center gap-1 bg-white/5 rounded-lg p-0.5">
              {(['desktop', 'tablet', 'mobile'] as const).map(v => (
                <button
                  key={v}
                  onClick={() => setViewport(v)}
                  className={cn(
                    "p-1 rounded transition-colors",
                    viewport === v ? "bg-blue-600 text-white" : "text-gray-500 hover:text-white"
                  )}
                >
                  {v === 'desktop' ? <Monitor className="w-3 h-3" /> :
                   v === 'tablet' ? <Tablet className="w-3 h-3" /> :
                   <Smartphone className="w-3 h-3" />}
                </button>
              ))}
            </div>
          </div>

          {/* Split View */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Original */}
            <div className="w-1/2 border-r border-white/5 flex flex-col min-h-0">
              <div className="flex items-center justify-between px-2 py-1 bg-white/2 border-b border-white/5 flex-shrink-0">
                <span className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">Original</span>
                <button onClick={captureOriginalScreenshot} className="p-1 hover:bg-white/10 rounded text-gray-400 hover:text-white">
                  <RefreshCw className="w-3 h-3" />
                </button>
              </div>
              <div className="flex-1 overflow-auto p-2 bg-[#1a1a1e] flex items-center justify-center">
                {originalScreenshot ? (
                  <img src={originalScreenshot} alt="Original" className="max-w-full max-h-full object-contain rounded shadow" />
                ) : (
                  <div className="text-center text-gray-500">
                    <Camera className="w-6 h-6 mx-auto mb-1 opacity-50" />
                    <p className="text-[10px]">캡처 중...</p>
                  </div>
                )}
              </div>
            </div>

            {/* Extracted */}
            <div className="w-1/2 flex flex-col min-h-0">
              <div className="flex items-center justify-between px-2 py-1 bg-white/2 border-b border-white/5 flex-shrink-0">
                <span className="text-[10px] uppercase tracking-wider text-gray-500 font-medium">Extracted</span>
                <button onClick={() => calculateComparisonScore()} className="p-1 hover:bg-white/10 rounded text-gray-400 hover:text-white">
                  <Sparkles className="w-3 h-3" />
                </button>
              </div>
              <div className="flex-1 overflow-auto" style={{ backgroundColor: pageBackgroundColor }}>
                <iframe
                  ref={previewIframeRef}
                  srcDoc={previewHtml}
                  className="w-full h-full border-0"
                  style={{ width: viewportWidth, minHeight: '100%' }}
                  sandbox="allow-same-origin"
                  title="Extracted Preview"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Horizontal Resize Handle */}
        <div
          className="w-1 cursor-ew-resize hover:bg-purple-500/30 bg-white/5 flex-shrink-0"
          onMouseDown={(e) => {
            e.preventDefault();
            const startX = e.clientX;
            const startWidth = leftPanelWidth;

            const onMove = (moveEvent: MouseEvent) => {
              const containerWidth = containerRef.current?.clientWidth || 1;
              const delta = ((moveEvent.clientX - startX) / containerWidth) * 100;
              setLeftPanelWidth(Math.max(20, Math.min(80, startWidth + delta)));
            };

            const onUp = () => {
              document.removeEventListener('mousemove', onMove);
              document.removeEventListener('mouseup', onUp);
            };

            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
          }}
        />

        {/* Right: Code & Details */}
        <div className="flex-1 flex flex-col min-h-0 min-w-[300px]">
          {/* Tabs */}
          <div className="flex items-center gap-1 px-3 py-2 border-b border-white/5 bg-white/2 overflow-x-auto flex-shrink-0">
            {[
              { key: 'preview', label: 'Info', icon: Eye },
              { key: 'html', label: 'HTML', icon: FileCode },
              { key: 'css', label: 'CSS', icon: Palette },
              { key: 'js', label: 'JS', icon: Zap },
              { key: 'react', label: 'React', icon: Box },
              { key: 'deps', label: 'Deps', icon: Package }
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key as TabType)}
                className={cn(
                  "flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap",
                  activeTab === key ? "bg-purple-600 text-white" : "text-gray-400 hover:text-white hover:bg-white/5"
                )}
              >
                <Icon className="w-3 h-3" />
                {label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-auto">
            {activeTab === 'preview' && (
              <div className="p-3 space-y-3">
                <div>
                  <label className="block text-[10px] font-medium text-gray-400 mb-1">Component Name</label>
                  <input
                    type="text"
                    value={componentName}
                    onChange={(e) => setComponentName(e.target.value)}
                    className="w-full px-2 py-1.5 bg-white/5 border border-white/10 rounded text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-medium text-gray-400 mb-1">Tags</label>
                  <div className="flex flex-wrap gap-1 mb-1.5">
                    {componentTags.map(tag => (
                      <span key={tag} className="flex items-center gap-1 px-2 py-0.5 bg-purple-500/20 text-purple-300 text-[10px] rounded-full">
                        {tag}
                        <button onClick={() => removeTag(tag)} className="hover:text-white"><X className="w-2.5 h-2.5" /></button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && addTag()}
                      className="flex-1 px-2 py-1 bg-white/5 border border-white/10 rounded text-[10px] text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                      placeholder="Add tag..."
                    />
                    <button onClick={addTag} className="px-2 py-1 bg-purple-600 hover:bg-purple-700 rounded text-[10px] font-medium">Add</button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <InfoCard label="Tag" value={element.tagName} />
                  <InfoCard label="Category" value={element.category} />
                  <InfoCard label="Size" value={`${Math.round(element.rect.width)} × ${Math.round(element.rect.height)}`} />
                  <InfoCard label="Selector" value={element.selector} />
                </div>

                {/* P0: CSS States Extracted Indicator */}
                {element.completeCSS && (
                  <div>
                    <label className="block text-[10px] font-medium text-gray-400 mb-1">Extracted CSS States</label>
                    <div className="flex flex-wrap gap-1">
                      {element.completeCSS.hoverStyles && (
                        <span className="px-2 py-0.5 bg-orange-500/20 text-orange-300 text-[10px] rounded flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-orange-400 rounded-full animate-pulse" />
                          :hover
                        </span>
                      )}
                      {element.completeCSS.focusStyles && (
                        <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-300 text-[10px] rounded flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-cyan-400 rounded-full" />
                          :focus
                        </span>
                      )}
                      {element.completeCSS.activeStyles && (
                        <span className="px-2 py-0.5 bg-pink-500/20 text-pink-300 text-[10px] rounded flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-pink-400 rounded-full" />
                          :active
                        </span>
                      )}
                      {element.completeCSS.keyframes?.length > 0 && (
                        <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-300 text-[10px] rounded flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-yellow-400 rounded-full animate-spin" />
                          @keyframes ({element.completeCSS.keyframes.length})
                        </span>
                      )}
                      {element.completeCSS.transitions?.length > 0 && (
                        <span className="px-2 py-0.5 bg-green-500/20 text-green-300 text-[10px] rounded flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-green-400 rounded-full" />
                          transitions ({element.completeCSS.transitions.length})
                        </span>
                      )}
                      {element.completeCSS.mediaQueries?.length > 0 && (
                        <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 text-[10px] rounded flex items-center gap-1">
                          <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
                          @media ({element.completeCSS.mediaQueries.length})
                        </span>
                      )}
                      {!element.completeCSS.hoverStyles && !element.completeCSS.focusStyles &&
                       !element.completeCSS.keyframes?.length && !element.completeCSS.transitions?.length && (
                        <span className="px-2 py-0.5 bg-gray-500/20 text-gray-400 text-[10px] rounded">
                          Static only
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {extractedFonts.length > 0 && (
                  <div>
                    <label className="block text-[10px] font-medium text-gray-400 mb-1">Fonts</label>
                    <div className="flex flex-wrap gap-1">
                      {extractedFonts.map(font => (
                        <span key={font} className="px-2 py-0.5 bg-blue-500/20 text-blue-300 text-[10px] rounded">{font}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'html' && (
              <CodePanel code={element.outerHTML} language="html" onCopy={() => copyToClipboard(element.outerHTML, 'html')} isCopied={copiedTab === 'html'} />
            )}

            {activeTab === 'css' && (
              <CodePanel
                code={element.completeCSS?.fullCSS || extractedCSS}
                language="css"
                onCopy={() => copyToClipboard(element.completeCSS?.fullCSS || extractedCSS, 'css')}
                isCopied={copiedTab === 'css'}
                loading={isExtracting}
              />
            )}

            {activeTab === 'js' && (
              <CodePanel code={extractedJS || '// No JavaScript detected'} language="javascript" onCopy={() => copyToClipboard(extractedJS, 'js')} isCopied={copiedTab === 'js'} />
            )}

            {activeTab === 'react' && (
              <CodePanel code={extractedReact} language="tsx" onCopy={() => copyToClipboard(extractedReact, 'react')} isCopied={copiedTab === 'react'} />
            )}

            {activeTab === 'deps' && (
              <div className="p-3 space-y-3">
                <label className="block text-[10px] font-medium text-gray-400">Dependencies ({extractedDependencies.length})</label>
                {extractedDependencies.length > 0 ? (
                  <div className="space-y-1.5">
                    {extractedDependencies.map(dep => (
                      <div key={dep} className="flex items-center justify-between p-2 bg-white/5 rounded border border-white/10">
                        <div className="flex items-center gap-2">
                          <Package className="w-3 h-3 text-purple-400" />
                          <span className="text-xs font-mono">{dep}</span>
                        </div>
                        <button
                          onClick={() => copyToClipboard(`npm install ${dep}`, dep)}
                          className="p-1 hover:bg-white/10 rounded"
                        >
                          {copiedTab === dep ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3 text-gray-400" />}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 text-gray-500">
                    <Package className="w-6 h-6 mx-auto mb-1 opacity-50" />
                    <p className="text-[10px]">No dependencies detected</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

// Info Card Component
function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-2 bg-white/5 rounded border border-white/10">
      <div className="text-[9px] uppercase tracking-wider text-gray-500 mb-0.5">{label}</div>
      <div className="text-xs font-medium text-white truncate" title={value}>{value}</div>
    </div>
  );
}

// Code Panel Component
function CodePanel({ code, language, onCopy, isCopied, loading = false }: {
  code: string;
  language: string;
  onCopy: () => void;
  isCopied: boolean;
  loading?: boolean;
}) {
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/5 bg-white/2 flex-shrink-0">
        <span className="text-[10px] text-gray-400 font-mono">{language}</span>
        <button onClick={onCopy} className="flex items-center gap-1 px-2 py-0.5 hover:bg-white/5 rounded text-[10px] text-gray-400 hover:text-white">
          {isCopied ? <><Check className="w-3 h-3 text-green-400" /> Copied!</> : <><Copy className="w-3 h-3" /> Copy</>}
        </button>
      </div>
      <div className="flex-1 overflow-auto p-3 bg-[#1a1a1e]">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <RefreshCw className="w-5 h-5 animate-spin text-purple-400" />
          </div>
        ) : (
          <pre className="text-[11px] font-mono text-gray-300 whitespace-pre-wrap break-all leading-relaxed">
            <code>{code}</code>
          </pre>
        )}
      </div>
    </div>
  );
}

export { ElementExtractionPanel };
