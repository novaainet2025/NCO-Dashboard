/**
 * ComponentDetailView Component
 * Detailed view for a selected component with multiple tabs
 */

import React, { useState, useMemo } from 'react';
import DOMPurify from 'dompurify';
import {
  Box,
  Target,
  FileCode,
  Eye,
  Code,
  FileJson,
  FileText,
  Sparkles,
  Wand2,
  Copy,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ExtractedComponent, ComponentSubTab } from '../types';
import { classifyElementType } from '../utils/classifyElement';
import { formatHtmlCode, formatCssCode, formatJsCode } from '../utils/formatters';
import { generateAIPrompt } from '../prompts/generateAIPrompt';
import { CodeBlock } from './CodeBlock';
import IsolatedPreview from '@/components/web-downloader/IsolatedPreview';

// Lazy load Monaco Editor for better performance
const MonacoEditorLazy = React.lazy(() => import('@/components/editor/MonacoEditor'));

export interface ComponentDetailViewProps {
  component: ExtractedComponent;
  taskId?: string;
  sourceUrl?: string;
}

export function ComponentDetailView({ component, taskId, sourceUrl }: ComponentDetailViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<ComponentSubTab>('preview');
  const [promptCopied, setPromptCopied] = useState(false);
  const [jsonCopied, setJsonCopied] = useState(false);
  const [mdCopied, setMdCopied] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiGeneratedCode, setAiGeneratedCode] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  // Reclassify if type is OTHER (case-insensitive) or empty
  const displayType =
    !component.type || component.type.toLowerCase() === 'other'
      ? classifyElementType(component.html, component.name)
      : component.type;

  // Create a modified component with reclassified type for prompt generation
  const componentWithType = { ...component, type: displayType };

  // Generate JSON representation of the component
  const componentJson = useMemo(() => {
    return JSON.stringify(
      {
        id: component.id,
        name: component.name,
        type: displayType,
        selector: component.selector,
        metadata: component.metadata,
        variants: component.variants,
        states: component.states,
        responsive: component.responsive,
        file: component.file,
        htmlLength: component.html?.length || 0,
        cssLength: component.css?.length || 0,
        jsLength: component.js?.length || 0,
        hasPreview: !!component.preview,
        extractedAt: new Date().toISOString(),
      },
      null,
      2
    );
  }, [component, displayType]);

  // Generate Markdown documentation for the component
  const componentMd = useMemo(() => {
    const lines: string[] = [
      `# ${component.name}`,
      '',
      `> **Type:** \`${displayType}\` | **Selector:** \`${component.selector}\``,
      '',
      '## Overview',
      '',
      `This is a **${displayType}** component extracted from the source website.`,
      '',
      '### Metadata',
      '',
      '| Property | Value |',
      '|----------|-------|',
      `| **ID** | \`${component.id}\` |`,
      `| **File** | \`${component.file || 'index.html'}\` |`,
      `| **Pages** | ${component.metadata?.pageCount || 1} |`,
      `| **HTML Size** | ${(component.html?.length || 0).toLocaleString()} bytes |`,
      `| **CSS Size** | ${(component.css?.length || 0).toLocaleString()} bytes |`,
      `| **JS Size** | ${(component.js?.length || 0).toLocaleString()} bytes |`,
      '',
    ];

    if (component.metadata?.appearsOn && component.metadata.appearsOn.length > 0) {
      lines.push('### Appears On Pages', '');
      component.metadata.appearsOn.forEach((page, i) => {
        lines.push(`${i + 1}. \`${page}\``);
      });
      lines.push('');
    }

    if (component.variants && component.variants.length > 0) {
      lines.push('### Variants', '');
      lines.push(`Found **${component.variants.length}** variant(s) of this component.`);
      lines.push('');
    }

    if (component.states && component.states.length > 0) {
      lines.push('### Interactive States', '');
      component.states.forEach((state: unknown) => {
        const s = state as { name?: string; type?: string; description?: string };
        lines.push(`- **${s.name || s.type || 'State'}**: ${s.description || 'CSS state variation'}`);
      });
      lines.push('');
    }

    if (component.responsive && component.responsive.length > 0) {
      lines.push('### Responsive Breakpoints', '');
      component.responsive.forEach((bp: unknown) => {
        const b = bp as { breakpoint?: string; name?: string; description?: string };
        lines.push(`- **${b.breakpoint || b.name || 'Breakpoint'}**: ${b.description || 'Responsive variation'}`);
      });
      lines.push('');
    }

    lines.push('## Source Code', '');
    lines.push('### HTML', '');
    lines.push('```html');
    lines.push(component.html?.substring(0, 500) || '<!-- No HTML -->');
    if ((component.html?.length || 0) > 500) lines.push('... (truncated)');
    lines.push('```', '');

    lines.push('### CSS', '');
    lines.push('```css');
    lines.push(component.css?.substring(0, 500) || '/* No CSS */');
    if ((component.css?.length || 0) > 500) lines.push('... (truncated)');
    lines.push('```', '');

    if (component.js) {
      lines.push('### JavaScript', '');
      lines.push('```javascript');
      lines.push(component.js.substring(0, 500));
      if (component.js.length > 500) lines.push('... (truncated)');
      lines.push('```', '');
    }

    lines.push('---', '');
    lines.push(`*Generated by NCO AI Skill Extractor*`);

    return lines.join('\n');
  }, [component, displayType]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generateAIPrompt(componentWithType));
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2000);
    } catch (err) {
      systemLogger.error('Copy failed:', err);
    }
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(componentJson);
      setJsonCopied(true);
      setTimeout(() => setJsonCopied(false), 2000);
    } catch (err) {
      systemLogger.error('Copy failed:', err);
    }
  };

  const handleCopyMd = async () => {
    try {
      await navigator.clipboard.writeText(componentMd);
      setMdCopied(true);
      setTimeout(() => setMdCopied(false), 2000);
    } catch (err) {
      systemLogger.error('Copy failed:', err);
    }
  };

  const handleGenerateAiPreview = async () => {
    setAiGenerating(true);
    setAiError(null);
    try {
      // Call NCO API to generate React component from the extracted element
      const response = await fetch('/api/orchestrator/generate-component', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: component.name,
          type: displayType,
          html: component.html,
          css: component.css,
          js: component.js,
          targetFramework: 'react-tailwind',
        }),
      });

      if (!response.ok) {
        throw new Error(`AI generation failed: ${response.status}`);
      }

      const result = await response.json();
      setAiGeneratedCode(result.code || result.component || '// No code generated');
    } catch (err: unknown) {
      const error = err as Error;
      systemLogger.error('AI generation error:', err);
      setAiError(error.message || 'Failed to generate AI preview');
      // Fallback: generate a simple React component template
      const safeName = component.name.replace(/[^a-zA-Z0-9]/g, '');
      setAiGeneratedCode(`// AI-Generated React Component for ${component.name}
// Type: ${displayType}

import React from 'react';

import { systemLogger } from '@/lib/logger';
interface ${safeName}Props {
  className?: string;
}

export function ${safeName}({ className }: ${safeName}Props) {
  return (
    <div className={\`\${className || ''}\`}>
      {/* Original HTML structure */}
      <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(\`${component.html?.replace(/`/g, '\\`').substring(0, 1000) || ''}\`) }} />

      {/* Scoped CSS */}
      <style>{\`
${component.css?.substring(0, 500) || '/* No CSS */'}
      \`}</style>
    </div>
  );
}

export default ${safeName};
`);
    } finally {
      setAiGenerating(false);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="mb-6 flex items-center justify-between bg-[#1a1a1e] p-4 rounded-xl border border-white/5">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-blue-600/20 rounded-lg flex items-center justify-center border border-blue-500/20">
            <Box className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              {component.name}
              <span className="text-[10px] px-2 py-0.5 bg-white/10 rounded-full text-gray-400 border border-white/5 uppercase tracking-wide">
                {displayType}
              </span>
            </h2>
            <div className="flex items-center gap-3 mt-1">
              <p className="text-xs text-gray-500 font-mono flex items-center gap-1">
                <Target className="w-3 h-3" /> {component.selector}
              </p>
              <div className="w-px h-3 bg-white/10" />
              <p className="text-xs text-gray-500 font-mono flex items-center gap-1">
                <FileCode className="w-3 h-3" /> Library Source
              </p>
            </div>
          </div>
        </div>

        <div className="flex bg-black/20 rounded-lg p-1 border border-white/5 flex-wrap gap-1">
          <button
            onClick={() => setActiveSubTab('preview')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-md transition flex items-center gap-1.5',
              activeSubTab === 'preview' ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'
            )}
          >
            <Eye className="w-3 h-3" /> Preview
          </button>
          <button
            onClick={() => setActiveSubTab('code')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-md transition flex items-center gap-1.5',
              activeSubTab === 'code' ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'
            )}
          >
            <Code className="w-3 h-3" /> Code
          </button>
          <button
            onClick={() => setActiveSubTab('json')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-md transition flex items-center gap-1.5',
              activeSubTab === 'json' ? 'bg-emerald-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'
            )}
          >
            <FileJson className="w-3 h-3" /> JSON
          </button>
          <button
            onClick={() => setActiveSubTab('md')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-md transition flex items-center gap-1.5',
              activeSubTab === 'md' ? 'bg-purple-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'
            )}
          >
            <FileText className="w-3 h-3" /> MD
          </button>
          <button
            onClick={() => setActiveSubTab('prompt')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-md transition flex items-center gap-1.5',
              activeSubTab === 'prompt' ? 'bg-orange-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'
            )}
          >
            <Sparkles className="w-3 h-3" /> Prompt
          </button>
          <button
            onClick={() => setActiveSubTab('aipreview')}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-md transition flex items-center gap-1.5',
              activeSubTab === 'aipreview' ? 'bg-pink-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'
            )}
          >
            <Wand2 className="w-3 h-3" /> AI Preview
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col">
        {activeSubTab === 'preview' && (
          <div className="flex-1 bg-white rounded-xl overflow-hidden border border-white/10">
            <IsolatedPreview
              html={component.html}
              css={component.css}
              js={component.js}
              taskId={taskId}
              sourceUrl={sourceUrl}
              height="100%"
              renderMode="isolated"
              sourceSelector={component.selector}
              file={component.file || 'index.html'}
              allowScripts={true}
            />
          </div>
        )}

        {activeSubTab === 'code' && (
          <div className="flex-1 flex flex-col gap-4 overflow-y-auto">
            <CodeBlock title="HTML" code={formatHtmlCode(component.html)} language="html" />
            <CodeBlock title="CSS" code={formatCssCode(component.css)} language="css" />
            {component.js && <CodeBlock title="JavaScript" code={formatJsCode(component.js)} language="javascript" />}
          </div>
        )}

        {activeSubTab === 'prompt' && (
          <div className="flex-1 flex flex-col gap-4 overflow-hidden">
            <div className="flex-1 border border-white/5 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-white/5 flex items-center justify-between border-b border-white/5">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase text-gray-500">AI Prompt</span>
                  <span className="text-[9px] px-1.5 py-0.5 bg-purple-500/20 text-purple-400 rounded">
                    AI Compatible
                  </span>
                </div>
                <button
                  onClick={handleCopyPrompt}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition',
                    promptCopied ? 'bg-green-500/20 text-green-400' : 'bg-blue-600 hover:bg-blue-700 text-white'
                  )}
                >
                  {promptCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {promptCopied ? 'Copied!' : 'Copy Prompt'}
                </button>
              </div>
              <div className="h-[calc(100%-40px)] bg-[#1e1e1e]">
                <React.Suspense
                  fallback={
                    <div className="flex items-center justify-center h-full text-gray-500">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                  }
                >
                  <MonacoEditorLazy
                    value={generateAIPrompt(componentWithType)}
                    language="markdown"
                    readOnly={true}
                    theme="dark"
                    height="100%"
                    minimap={false}
                    wordWrap="on"
                  />
                </React.Suspense>
              </div>
            </div>
          </div>
        )}

        {/* JSON Tab */}
        {activeSubTab === 'json' && (
          <div className="flex-1 flex flex-col gap-4 overflow-hidden">
            <div className="flex-1 border border-emerald-500/20 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-emerald-500/10 flex items-center justify-between border-b border-emerald-500/20">
                <div className="flex items-center gap-2">
                  <FileJson className="w-4 h-4 text-emerald-400" />
                  <span className="text-[10px] font-bold uppercase text-emerald-400">Element Analysis JSON</span>
                  <span className="text-[9px] px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 rounded">
                    Structured Data
                  </span>
                </div>
                <button
                  onClick={handleCopyJson}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition',
                    jsonCopied ? 'bg-green-500/20 text-green-400' : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  )}
                >
                  {jsonCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {jsonCopied ? 'Copied!' : 'Copy JSON'}
                </button>
              </div>
              <div className="h-[calc(100%-40px)] bg-[#1e1e1e]">
                <React.Suspense
                  fallback={
                    <div className="flex items-center justify-center h-full text-gray-500">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                  }
                >
                  <MonacoEditorLazy
                    value={componentJson}
                    language="json"
                    readOnly={true}
                    theme="dark"
                    height="100%"
                    minimap={false}
                    wordWrap="on"
                  />
                </React.Suspense>
              </div>
            </div>
          </div>
        )}

        {/* MD Tab */}
        {activeSubTab === 'md' && (
          <div className="flex-1 flex flex-col gap-4 overflow-hidden">
            <div className="flex-1 border border-purple-500/20 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-purple-500/10 flex items-center justify-between border-b border-purple-500/20">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-purple-400" />
                  <span className="text-[10px] font-bold uppercase text-purple-400">Element Documentation</span>
                  <span className="text-[9px] px-1.5 py-0.5 bg-purple-500/20 text-purple-300 rounded">Markdown</span>
                </div>
                <button
                  onClick={handleCopyMd}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition',
                    mdCopied ? 'bg-green-500/20 text-green-400' : 'bg-purple-600 hover:bg-purple-700 text-white'
                  )}
                >
                  {mdCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {mdCopied ? 'Copied!' : 'Copy MD'}
                </button>
              </div>
              <div className="h-[calc(100%-40px)] bg-[#1e1e1e]">
                <React.Suspense
                  fallback={
                    <div className="flex items-center justify-center h-full text-gray-500">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                  }
                >
                  <MonacoEditorLazy
                    value={componentMd}
                    language="markdown"
                    readOnly={true}
                    theme="dark"
                    height="100%"
                    minimap={false}
                    wordWrap="on"
                  />
                </React.Suspense>
              </div>
            </div>
          </div>
        )}

        {/* AI Preview Tab */}
        {activeSubTab === 'aipreview' && (
          <div className="flex-1 flex flex-col gap-4 overflow-hidden">
            <div className="flex-1 border border-pink-500/20 rounded-xl overflow-hidden">
              <div className="px-4 py-2 bg-pink-500/10 flex items-center justify-between border-b border-pink-500/20">
                <div className="flex items-center gap-2">
                  <Wand2 className="w-4 h-4 text-pink-400" />
                  <span className="text-[10px] font-bold uppercase text-pink-400">AI Generated Component</span>
                  <span className="text-[9px] px-1.5 py-0.5 bg-pink-500/20 text-pink-300 rounded">
                    React + Tailwind
                  </span>
                </div>
                <button
                  onClick={handleGenerateAiPreview}
                  disabled={aiGenerating}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition',
                    aiGenerating
                      ? 'bg-pink-500/20 text-pink-400 cursor-not-allowed'
                      : 'bg-pink-600 hover:bg-pink-700 text-white'
                  )}
                >
                  {aiGenerating ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3" />
                      {aiGeneratedCode ? 'Regenerate' : 'Generate with AI'}
                    </>
                  )}
                </button>
              </div>
              <div className="h-[calc(100%-40px)] bg-[#1e1e1e] flex flex-col">
                {!aiGeneratedCode && !aiGenerating && (
                  <div className="flex-1 flex flex-col items-center justify-center text-gray-500 gap-4">
                    <div className="w-16 h-16 bg-pink-500/10 rounded-2xl flex items-center justify-center border border-pink-500/20">
                      <Wand2 className="w-8 h-8 text-pink-400" />
                    </div>
                    <div className="text-center">
                      <p className="text-sm text-white mb-1">AI Component Generator</p>
                      <p className="text-xs text-gray-500 max-w-xs">
                        Click &quot;Generate with AI&quot; to convert this extracted element into a React + Tailwind
                        component
                      </p>
                    </div>
                  </div>
                )}
                {aiError && (
                  <div className="px-4 py-2 bg-yellow-500/10 border-b border-yellow-500/20 text-xs text-yellow-400 flex items-center gap-2">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {aiError} - Using fallback template
                  </div>
                )}
                {aiGeneratedCode && (
                  <div className="flex-1">
                    <React.Suspense
                      fallback={
                        <div className="flex items-center justify-center h-full text-gray-500">
                          <Loader2 className="w-5 h-5 animate-spin" />
                        </div>
                      }
                    >
                      <MonacoEditorLazy
                        value={aiGeneratedCode}
                        language="typescript"
                        readOnly={true}
                        theme="dark"
                        height="100%"
                        minimap={false}
                        wordWrap="on"
                      />
                    </React.Suspense>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
