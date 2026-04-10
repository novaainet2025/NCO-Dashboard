/**
 * Export Dialog
 *
 * Export designs to various formats: React, Vue, HTML, PNG, SVG, PDF
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  X, Download, Copy, Check, Code, Image, FileCode,
  FileJson, FileImage, Loader2, ChevronDown
} from 'lucide-react';
import type { DesignElement } from '@/types/designer';
import { CodeGenerator, type CodeFramework, type StyleFormat } from '@/lib/designer/code-generator';

import { componentLogger } from '@/lib/logger';
// ============================================================================
// Types
// ============================================================================

interface ExportDialogProps {
  elements: DesignElement[];
  selectedIds?: string[];
  onClose: () => void;
}

type ExportFormat = 'react' | 'vue' | 'svelte' | 'html' | 'json' | 'png' | 'svg' | 'pdf';

interface ExportOption {
  id: ExportFormat;
  label: string;
  description: string;
  icon: React.ReactNode;
  category: 'code' | 'image' | 'data';
}

// ============================================================================
// Constants
// ============================================================================

const EXPORT_OPTIONS: ExportOption[] = [
  { id: 'react', label: 'React', description: 'React 컴포넌트 (.tsx)', icon: <Code className="w-5 h-5" />, category: 'code' },
  { id: 'vue', label: 'Vue', description: 'Vue 컴포넌트 (.vue)', icon: <Code className="w-5 h-5" />, category: 'code' },
  { id: 'svelte', label: 'Svelte', description: 'Svelte 컴포넌트 (.svelte)', icon: <Code className="w-5 h-5" />, category: 'code' },
  { id: 'html', label: 'HTML', description: 'HTML + CSS (.html)', icon: <FileCode className="w-5 h-5" />, category: 'code' },
  { id: 'json', label: 'JSON', description: '디자인 데이터 (.json)', icon: <FileJson className="w-5 h-5" />, category: 'data' },
  { id: 'png', label: 'PNG', description: '래스터 이미지 (.png)', icon: <FileImage className="w-5 h-5" />, category: 'image' },
  { id: 'svg', label: 'SVG', description: '벡터 이미지 (.svg)', icon: <Image className="w-5 h-5" />, category: 'image' },
];

// ============================================================================
// Main Component
// ============================================================================

export function ExportDialog({ elements, selectedIds, onClose }: ExportDialogProps) {
  // State
  const [format, setFormat] = useState<ExportFormat>('react');
  const [styleFormat, setStyleFormat] = useState<StyleFormat>('tailwind');
  const [includeComments, setIncludeComments] = useState(true);
  const [typescript, setTypescript] = useState(true);
  const [componentName, setComponentName] = useState('GeneratedDesign');
  const [isExporting, setIsExporting] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Elements to export
  const exportElements = useMemo(() => {
    if (selectedIds && selectedIds.length > 0) {
      return elements.filter((el) => selectedIds.includes(el.id));
    }
    return elements;
  }, [elements, selectedIds]);

  // Generate code
  const generateCode = useCallback(() => {
    if (format === 'json') {
      return JSON.stringify(exportElements, null, 2);
    }

    if (format === 'png' || format === 'svg' || format === 'pdf') {
      return null; // Image export handled differently
    }

    const generator = new CodeGenerator({
      framework: format as CodeFramework,
      styleFormat,
      includeComments,
      componentName,
      typescript,
    });

    const result = generator.generate(exportElements);
    return result.code + (result.styles ? `\n\n/* Styles */\n${result.styles}` : '');
  }, [format, styleFormat, includeComments, componentName, typescript, exportElements]);

  // Handle preview
  const handlePreview = useCallback(() => {
    const code = generateCode();
    setGeneratedCode(code);
  }, [generateCode]);

  // Handle copy
  const handleCopy = useCallback(async () => {
    const code = generatedCode || generateCode();
    if (code) {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [generatedCode, generateCode]);

  // Handle download
  const handleDownload = useCallback(async () => {
    setIsExporting(true);

    try {
      if (format === 'png' || format === 'svg') {
        // Image export
        await exportImage(exportElements, format);
      } else {
        // Code export
        const code = generateCode();
        if (code) {
          const extension = format === 'react' ? (typescript ? '.tsx' : '.jsx') : `.${format}`;
          downloadFile(code, `${componentName}${extension}`);
        }
      }
    } catch (error) {
      componentLogger.error('Export error:', error);
    } finally {
      setIsExporting(false);
    }
  }, [format, exportElements, generateCode, componentName, typescript]);

  // Current option
  const currentOption = EXPORT_OPTIONS.find((opt) => opt.id === format);
  const isCodeFormat = currentOption?.category === 'code';
  const isDataFormat = currentOption?.category === 'data';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-[900px] max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200">내보내기</h2>
            <p className="text-sm text-gray-500">
              {exportElements.length}개 요소 선택됨
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar - Format Selection */}
          <div className="w-64 border-r border-gray-200 dark:border-gray-700 p-4 overflow-y-auto">
            <h3 className="text-sm font-medium text-gray-500 mb-3">포맷 선택</h3>

            {/* Code Formats */}
            <div className="mb-4">
              <p className="text-xs text-gray-400 mb-2">코드</p>
              <div className="space-y-1">
                {EXPORT_OPTIONS.filter((opt) => opt.category === 'code').map((option) => (
                  <button
                    key={option.id}
                    onClick={() => {
                      setFormat(option.id);
                      setGeneratedCode(null);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                      format === option.id
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                        : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    {option.icon}
                    <div className="text-left">
                      <p className="text-sm font-medium">{option.label}</p>
                      <p className="text-xs text-gray-400">{option.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Image Formats */}
            <div className="mb-4">
              <p className="text-xs text-gray-400 mb-2">이미지</p>
              <div className="space-y-1">
                {EXPORT_OPTIONS.filter((opt) => opt.category === 'image').map((option) => (
                  <button
                    key={option.id}
                    onClick={() => {
                      setFormat(option.id);
                      setGeneratedCode(null);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                      format === option.id
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                        : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    {option.icon}
                    <div className="text-left">
                      <p className="text-sm font-medium">{option.label}</p>
                      <p className="text-xs text-gray-400">{option.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Data Formats */}
            <div>
              <p className="text-xs text-gray-400 mb-2">데이터</p>
              <div className="space-y-1">
                {EXPORT_OPTIONS.filter((opt) => opt.category === 'data').map((option) => (
                  <button
                    key={option.id}
                    onClick={() => {
                      setFormat(option.id);
                      setGeneratedCode(null);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                      format === option.id
                        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                        : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    {option.icon}
                    <div className="text-left">
                      <p className="text-sm font-medium">{option.label}</p>
                      <p className="text-xs text-gray-400">{option.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Options */}
            {isCodeFormat && (
              <div className="p-4 border-b border-gray-200 dark:border-gray-700 space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  {/* Component Name */}
                  <div>
                    <label className="text-sm text-gray-500 mb-1 block">컴포넌트 이름</label>
                    <input
                      type="text"
                      value={componentName}
                      onChange={(e) => setComponentName(e.target.value)}
                      className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm"
                    />
                  </div>

                  {/* Style Format */}
                  <div>
                    <label className="text-sm text-gray-500 mb-1 block">스타일 포맷</label>
                    <select
                      value={styleFormat}
                      onChange={(e) => setStyleFormat(e.target.value as StyleFormat)}
                      className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-sm"
                    >
                      <option value="tailwind">Tailwind CSS</option>
                      <option value="css">CSS</option>
                      <option value="scss">SCSS</option>
                      <option value="inline">Inline Styles</option>
                      <option value="styled-components">styled-components</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-6">
                  {format === 'react' && (
                    <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={typescript}
                        onChange={(e) => setTypescript(e.target.checked)}
                        className="rounded"
                      />
                      TypeScript
                    </label>
                  )}
                  <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeComments}
                      onChange={(e) => setIncludeComments(e.target.checked)}
                      className="rounded"
                    />
                    주석 포함
                  </label>
                </div>
              </div>
            )}

            {/* Preview */}
            <div className="flex-1 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 dark:border-gray-700">
                <span className="text-sm text-gray-500">미리보기</span>
                <div className="flex items-center gap-2">
                  {(isCodeFormat || isDataFormat) && (
                    <button
                      onClick={handlePreview}
                      className="px-3 py-1 text-sm bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded"
                    >
                      새로고침
                    </button>
                  )}
                  <button
                    onClick={handleCopy}
                    className="px-3 py-1 text-sm bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 rounded flex items-center gap-1"
                  >
                    {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                    {copied ? '복사됨' : '복사'}
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto p-4 bg-gray-50 dark:bg-gray-950">
                {(isCodeFormat || isDataFormat) ? (
                  <pre className="text-sm font-mono text-gray-700 dark:text-gray-300 whitespace-pre-wrap">
                    {generatedCode || generateCode()}
                  </pre>
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-400">
                    <div className="text-center">
                      <Image className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p>이미지 미리보기는 다운로드 시 생성됩니다</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
          >
            취소
          </button>
          <button
            onClick={handleDownload}
            disabled={isExporting}
            className="px-6 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 text-white rounded-lg flex items-center gap-2"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                내보내는 중...
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                다운로드
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Helper Functions
// ============================================================================

function downloadFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function exportImage(elements: DesignElement[], format: 'png' | 'svg'): Promise<void> {
  // This would render elements to canvas/SVG and export
  // For now, show alert
  alert(`${format.toUpperCase()} 내보내기는 곧 지원될 예정입니다.`);
}

export default ExportDialog;
