/**
 * ComponentPreviewPage - Standalone Component Preview
 *
 * Full-screen component preview with:
 * - Props editing panel
 * - Viewport selection (Desktop/Tablet/Mobile)
 * - Code export functionality
 * - Dark/Light mode toggle
 */

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Monitor,
  Tablet,
  Smartphone,
  Sun,
  Moon,
  Code,
  Copy,
  Download,
  X,
  ChevronLeft,
  ChevronRight,
  Settings,
  Eye,
  RefreshCw,
  Maximize2,
  Minimize2,
  ExternalLink,
  FileCode,
  Palette,
  Type,
  Image,
  Box,
  Check,
  Play,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { generatePreviewHtml } from '@/lib/web-downloader/preview-utils';

interface ComponentPreviewPageProps {
  componentId: string;
  componentName: string;
  html: string;
  css: string;
  reactCode: string;
  sourceUrl?: string;
  props?: {
    variables: Array<{
      name: string;
      type: string;
      defaultValue: unknown;
      path: string;
      description?: string;
    }>;
  };
  onClose?: () => void;
}

type ViewportType = 'desktop' | 'tablet' | 'mobile';

const VIEWPORT_SIZES: Record<ViewportType, { width: number; height: number }> = {
  desktop: { width: 1920, height: 1080 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 375, height: 812 },
};

const VIEWPORT_SCALE: Record<ViewportType, number> = {
  desktop: 0.6,
  tablet: 0.8,
  mobile: 1,
};

export function ComponentPreviewPage({
  componentId,
  componentName,
  html,
  css,
  reactCode,
  sourceUrl,
  props,
  onClose,
}: ComponentPreviewPageProps) {
  const [viewport, setViewport] = useState<ViewportType>('desktop');
  const [darkMode, setDarkMode] = useState(true);
  const [showPropsPanel, setShowPropsPanel] = useState(true);
  const [showCodePanel, setShowCodePanel] = useState(false);
  const [codeTab, setCodeTab] = useState<'html' | 'css' | 'react'>('react');
  const [copied, setCopied] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [propValues, setPropValues] = useState<Record<string, unknown>>({});
  const [iframeKey, setIframeKey] = useState(0);

  // Initialize prop values from defaults
  useEffect(() => {
    if (props?.variables) {
      const defaults: Record<string, unknown> = {};
      props.variables.forEach((v) => {
        defaults[v.name] = v.defaultValue;
      });
      setPropValues(defaults);
    }
  }, [props]);

  // Generate preview HTML with injected CSS and props
  const previewHtml = useMemo(() => {
    let processedHtml = html;

    // Replace prop placeholders
    Object.entries(propValues).forEach(([name, value]) => {
      const placeholder = new RegExp(`{{${name}}}`, 'g');
      processedHtml = processedHtml.replace(placeholder, String(value));
    });

    const wrappedHtml = `
      <div class="component-wrapper">
        ${processedHtml}
      </div>
    `;

    return generatePreviewHtml({
      html: wrappedHtml,
      css,
      isDarkMode: darkMode,
      viewport,
      sourceUrl,
      additionalCss: `
        body {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 2rem;
        }
        .component-wrapper {
          width: 100%;
          max-width: 1200px;
        }
      `,
      allowScripts: true,
      allowEventHandlers: true,
    });
  }, [html, css, propValues, darkMode, componentName, viewport, sourceUrl]);

  // Copy code to clipboard
  const copyCode = useCallback(async () => {
    const code =
      codeTab === 'html' ? html : codeTab === 'css' ? css : reactCode;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [codeTab, html, css, reactCode]);

  // Download component files
  const downloadComponent = useCallback(() => {
    const zip = {
      [`${componentName}.tsx`]: reactCode,
      [`${componentName}.css`]: css,
      [`${componentName}.html`]: html,
    };

    // Create download for React file as primary
    const blob = new Blob([reactCode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${componentName}.tsx`;
    a.click();
    URL.revokeObjectURL(url);
  }, [componentName, reactCode, css, html]);

  // Refresh preview
  const refreshPreview = useCallback(() => {
    setIframeKey((k) => k + 1);
  }, []);

  // Update prop value
  const updateProp = useCallback((name: string, value: unknown) => {
    setPropValues((prev) => ({ ...prev, [name]: value }));
  }, []);

  const viewportSize = VIEWPORT_SIZES[viewport];
  const scale = VIEWPORT_SCALE[viewport];

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex flex-col',
        darkMode ? 'bg-gray-950' : 'bg-gray-100'
      )}
    >
      {/* Header */}
      <header
        className={cn(
          'flex items-center justify-between px-4 py-2 border-b',
          darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'
        )}
      >
        {/* Left: Component Info */}
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className={cn(
              'p-2 rounded-lg transition-colors',
              darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100'
            )}
          >
            <X className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-semibold">{componentName}</h1>
            <span className="text-xs text-muted-foreground">
              Component Preview
            </span>
          </div>
        </div>

        {/* Center: Viewport Controls */}
        <div className="flex items-center gap-2">
          {(['desktop', 'tablet', 'mobile'] as ViewportType[]).map((v) => (
            <button
              key={v}
              onClick={() => setViewport(v)}
              className={cn(
                'p-2 rounded-lg transition-colors flex items-center gap-2',
                viewport === v
                  ? darkMode
                    ? 'bg-gray-800 text-white'
                    : 'bg-gray-200 text-gray-900'
                  : darkMode
                  ? 'text-gray-400 hover:text-white hover:bg-gray-800'
                  : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100'
              )}
              title={`${v.charAt(0).toUpperCase() + v.slice(1)} (${VIEWPORT_SIZES[v].width}x${VIEWPORT_SIZES[v].height})`}
            >
              {v === 'desktop' && <Monitor className="w-5 h-5" />}
              {v === 'tablet' && <Tablet className="w-5 h-5" />}
              {v === 'mobile' && <Smartphone className="w-5 h-5" />}
              <span className="text-xs hidden sm:inline">
                {VIEWPORT_SIZES[v].width}
              </span>
            </button>
          ))}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={refreshPreview}
            className={cn(
              'p-2 rounded-lg transition-colors',
              darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100'
            )}
            title="Refresh Preview"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setDarkMode(!darkMode)}
            className={cn(
              'p-2 rounded-lg transition-colors',
              darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100'
            )}
            title={darkMode ? 'Light Mode' : 'Dark Mode'}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setShowPropsPanel(!showPropsPanel)}
            className={cn(
              'p-2 rounded-lg transition-colors',
              showPropsPanel && (darkMode ? 'bg-gray-800' : 'bg-gray-200'),
              darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100'
            )}
            title="Toggle Props Panel"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowCodePanel(!showCodePanel)}
            className={cn(
              'p-2 rounded-lg transition-colors',
              showCodePanel && (darkMode ? 'bg-gray-800' : 'bg-gray-200'),
              darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100'
            )}
            title="Toggle Code Panel"
          >
            <Code className="w-4 h-4" />
          </button>
          <button
            onClick={downloadComponent}
            className={cn(
              'p-2 rounded-lg transition-colors',
              darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100'
            )}
            title="Download Component"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={() => setFullscreen(!fullscreen)}
            className={cn(
              'p-2 rounded-lg transition-colors',
              darkMode ? 'hover:bg-gray-800' : 'hover:bg-gray-100'
            )}
            title={fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {fullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Props Panel */}
        <AnimatePresence>
          {showPropsPanel && props?.variables && props.variables.length > 0 && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className={cn(
                'border-r overflow-y-auto',
                darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'
              )}
            >
              <div className="p-4">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Props
                </h3>
                <div className="space-y-4">
                  {props.variables.map((prop) => (
                    <div key={prop.name}>
                      <label className="block text-sm font-medium mb-1">
                        {prop.name}
                        <span className="text-xs text-muted-foreground ml-2">
                          ({prop.type})
                        </span>
                      </label>
                      {prop.description && (
                        <p className="text-xs text-muted-foreground mb-1">
                          {prop.description}
                        </p>
                      )}
                      {prop.type === 'boolean' ? (
                        <button
                          onClick={() =>
                            updateProp(prop.name, !propValues[prop.name])
                          }
                          className={cn(
                            'w-full p-2 rounded-lg border text-left',
                            propValues[prop.name]
                              ? 'bg-green-500/20 border-green-500/50'
                              : darkMode
                              ? 'bg-gray-800 border-gray-700'
                              : 'bg-gray-100 border-gray-200'
                          )}
                        >
                          {propValues[prop.name] ? 'true' : 'false'}
                        </button>
                      ) : prop.type === 'color' ? (
                        <input
                          type="color"
                          value={String(propValues[prop.name] || '#000000')}
                          onChange={(e) => updateProp(prop.name, e.target.value)}
                          className="w-full h-10 rounded-lg cursor-pointer"
                        />
                      ) : prop.type === 'number' ? (
                        <input
                          type="number"
                          value={Number(propValues[prop.name] || 0)}
                          onChange={(e) =>
                            updateProp(prop.name, Number(e.target.value))
                          }
                          className={cn(
                            'w-full p-2 rounded-lg border',
                            darkMode
                              ? 'bg-gray-800 border-gray-700'
                              : 'bg-gray-100 border-gray-200'
                          )}
                        />
                      ) : (
                        <input
                          type="text"
                          value={String(propValues[prop.name] || '')}
                          onChange={(e) => updateProp(prop.name, e.target.value)}
                          className={cn(
                            'w-full p-2 rounded-lg border',
                            darkMode
                              ? 'bg-gray-800 border-gray-700'
                              : 'bg-gray-100 border-gray-200'
                          )}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Preview Area */}
        <main className="flex-1 flex items-center justify-center overflow-auto p-8">
          <div
            className={cn(
              'relative rounded-lg shadow-2xl overflow-hidden transition-all duration-300',
              darkMode ? 'bg-gray-900' : 'bg-white'
            )}
            style={{
              width: fullscreen ? '100%' : viewportSize.width * scale,
              height: fullscreen ? '100%' : viewportSize.height * scale,
              maxWidth: '100%',
              maxHeight: '100%',
            }}
          >
            {/* Device Frame */}
            {!fullscreen && viewport !== 'desktop' && (
              <div
                className={cn(
                  'absolute inset-0 pointer-events-none border-4 rounded-lg z-10',
                  darkMode ? 'border-gray-700' : 'border-gray-300'
                )}
              />
            )}

            {/* iframe Preview */}
            <iframe
              key={iframeKey}
              srcDoc={previewHtml}
              title={`${componentName} Preview`}
              className="w-full h-full border-0"
              sandbox="allow-scripts allow-same-origin"
            />

            {/* Viewport Label */}
            <div
              className={cn(
                'absolute bottom-2 right-2 px-2 py-1 text-xs rounded',
                darkMode ? 'bg-gray-800 text-gray-400' : 'bg-gray-200 text-gray-600'
              )}
            >
              {viewportSize.width} × {viewportSize.height}
            </div>
          </div>
        </main>

        {/* Code Panel */}
        <AnimatePresence>
          {showCodePanel && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 400, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              className={cn(
                'border-l overflow-hidden flex flex-col',
                darkMode ? 'bg-gray-900 border-gray-800' : 'bg-white border-gray-200'
              )}
            >
              {/* Code Tabs */}
              <div className="flex border-b">
                {(['react', 'html', 'css'] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setCodeTab(tab)}
                    className={cn(
                      'flex-1 px-4 py-2 text-sm font-medium transition-colors',
                      codeTab === tab
                        ? darkMode
                          ? 'bg-gray-800 text-white border-b-2 border-blue-500'
                          : 'bg-gray-100 text-gray-900 border-b-2 border-blue-500'
                        : darkMode
                        ? 'text-gray-400 hover:text-white'
                        : 'text-gray-500 hover:text-gray-900'
                    )}
                  >
                    {tab.toUpperCase()}
                  </button>
                ))}
              </div>

              {/* Code Content */}
              <div className="flex-1 overflow-auto p-4">
                <pre
                  className={cn(
                    'text-sm font-mono whitespace-pre-wrap',
                    darkMode ? 'text-gray-300' : 'text-gray-700'
                  )}
                >
                  {codeTab === 'html' && html}
                  {codeTab === 'css' && css}
                  {codeTab === 'react' && reactCode}
                </pre>
              </div>

              {/* Copy Button */}
              <div className="p-4 border-t">
                <button
                  onClick={copyCode}
                  className={cn(
                    'w-full py-2 rounded-lg font-medium flex items-center justify-center gap-2 transition-colors',
                    copied
                      ? 'bg-green-500 text-white'
                      : darkMode
                      ? 'bg-gray-800 hover:bg-gray-700 text-white'
                      : 'bg-gray-200 hover:bg-gray-300 text-gray-900'
                  )}
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy Code
                    </>
                  )}
                </button>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default ComponentPreviewPage;
