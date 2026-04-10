/**
 * Component Export Dialog
 *
 * 선택한 요소를 Next.js 컴포넌트로 저장하는 다이얼로그
 * - 로컬 및 Next.js 프로젝트 이중 저장 지원
 */

import React, { useState, useEffect, useCallback } from 'react';
import { X, Save, Tag, Folder, FileCode, Loader2, Check, Copy, Sparkles, RefreshCw, HardDrive } from 'lucide-react';
import type { ComponentStorageLocation } from '@/types/component-system';

import { systemLogger } from '@/lib/logger';
interface ElementInfo {
  tagName?: string;
  className?: string;
  id?: string;
}

interface ComponentExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  html: string;
  css?: string;
  sourceUrl?: string;
  taskId?: string;
  elementInfo?: ElementInfo; // 선택된 요소 정보 (자동 제안용)
  nextjsProject?: string; // Next.js 프로젝트 경로
  onSave: (component: SavedComponentResult) => void;
}

interface SavedComponentResult {
  id: string;
  name: string;
  tsx: string;
  tailwindClasses: string;
  storage?: ComponentStorageLocation;
}

const CATEGORIES = [
  { value: 'ui', label: 'UI 컴포넌트' },
  { value: 'layout', label: '레이아웃' },
  { value: 'form', label: '폼' },
  { value: 'navigation', label: '내비게이션' },
  { value: 'data', label: '데이터 표시' },
  { value: 'custom', label: '커스텀' },
];

// 태그 이름에서 컴포넌트 이름 제안
const TAG_TO_NAME: Record<string, string> = {
  button: 'Button',
  nav: 'Navigation',
  header: 'Header',
  footer: 'Footer',
  section: 'Section',
  article: 'Article',
  aside: 'Sidebar',
  form: 'Form',
  input: 'Input',
  select: 'Select',
  textarea: 'TextArea',
  table: 'Table',
  ul: 'List',
  ol: 'OrderedList',
  li: 'ListItem',
  a: 'Link',
  img: 'Image',
  video: 'Video',
  audio: 'Audio',
  canvas: 'Canvas',
  svg: 'Icon',
  div: 'Container',
  span: 'Text',
  p: 'Paragraph',
  h1: 'Heading1',
  h2: 'Heading2',
  h3: 'Heading3',
  h4: 'Heading4',
  h5: 'Heading5',
  h6: 'Heading6',
  main: 'Main',
  figure: 'Figure',
  figcaption: 'Caption',
  blockquote: 'Quote',
  code: 'Code',
  pre: 'CodeBlock',
  label: 'Label',
  fieldset: 'FieldSet',
  legend: 'Legend',
  dialog: 'Dialog',
  details: 'Accordion',
  summary: 'AccordionTrigger',
  progress: 'Progress',
  meter: 'Meter',
  time: 'Time',
  address: 'Address',
  hr: 'Divider',
};

// 태그에서 카테고리 제안
const TAG_TO_CATEGORY: Record<string, string> = {
  button: 'ui',
  nav: 'navigation',
  header: 'layout',
  footer: 'layout',
  section: 'layout',
  article: 'layout',
  aside: 'layout',
  main: 'layout',
  form: 'form',
  input: 'form',
  select: 'form',
  textarea: 'form',
  label: 'form',
  fieldset: 'form',
  table: 'data',
  ul: 'data',
  ol: 'data',
  a: 'navigation',
  img: 'ui',
  video: 'ui',
  svg: 'ui',
  dialog: 'ui',
  details: 'ui',
  progress: 'ui',
};

// 클래스 이름을 PascalCase로 변환
function classToPascalCase(className: string): string {
  // 일반적인 구분자로 분리: -, _, 공백, 숫자와 문자 경계
  return className
    .replace(/[-_\s]+/g, ' ') // 구분자를 공백으로
    .replace(/([a-z])([A-Z])/g, '$1 $2') // camelCase 분리
    .split(' ')
    .filter(word => word.length > 0 && !/^\d+$/.test(word)) // 숫자만 있는 부분 제외
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

// 클래스 이름에서 의미있는 컴포넌트 이름 추출
function extractNameFromClasses(className: string): string | null {
  if (!className) return null;

  const classes = className.split(/\s+/).filter(c => c.trim());

  // 의미있는 클래스 패턴 우선순위
  const patterns = [
    /^(hero|cta|banner|card|modal|popup|tooltip|dropdown|menu|tabs?|panel|sidebar|navbar|footer|header|section|container|wrapper|grid|flex|row|col|btn|button|input|form|search|nav|link|icon|avatar|badge|chip|tag|label|alert|notification|toast|dialog|overlay|backdrop)[-_]?(.*)$/i,
    /^([a-z]+[-_]?(section|container|wrapper|box|area|zone|block|item|element|component))$/i,
    /^(primary|secondary|tertiary|main|sub|featured|highlighted?)[-_]?(.+)$/i,
  ];

  for (const cls of classes) {
    // w-로 시작하는 Tailwind/Webflow 클래스 무시
    if (cls.startsWith('w-') || cls.startsWith('sm:') || cls.startsWith('md:') || cls.startsWith('lg:') || cls.startsWith('xl:')) continue;
    // 숫자로 시작하거나 너무 짧은 클래스 무시
    if (/^\d/.test(cls) || cls.length < 3) continue;

    for (const pattern of patterns) {
      const match = cls.match(pattern);
      if (match) {
        return classToPascalCase(cls);
      }
    }
  }

  // 패턴에 안 맞으면 첫 번째 의미있는 클래스 사용
  const firstMeaningful = classes.find(c =>
    !c.startsWith('w-') &&
    !c.startsWith('sm:') &&
    !c.startsWith('md:') &&
    !c.startsWith('lg:') &&
    !c.startsWith('xl:') &&
    !/^\d/.test(c) &&
    c.length >= 3 &&
    !/^(flex|grid|block|inline|hidden|relative|absolute|fixed|sticky)$/.test(c)
  );

  return firstMeaningful ? classToPascalCase(firstMeaningful) : null;
}

// 클래스에서 태그 추출 (자동 생성용)
function extractTagsFromClasses(className: string): string[] {
  if (!className) return [];

  const classes = className.split(/\s+/).filter(c => c.trim());
  const tags: string[] = [];

  // 의미있는 키워드 추출
  const keywords = new Set<string>();

  for (const cls of classes) {
    // Tailwind/Webflow 접두사 제거
    if (cls.startsWith('w-') || cls.includes(':')) continue;

    // 단어 분리
    const words = cls.toLowerCase()
      .replace(/[-_]/g, ' ')
      .split(' ')
      .filter(w => w.length >= 3);

    words.forEach(w => keywords.add(w));
  }

  // 공통 키워드를 태그로
  const commonKeywords = ['button', 'btn', 'link', 'nav', 'menu', 'header', 'footer', 'sidebar', 'card', 'modal', 'popup', 'form', 'input', 'hero', 'banner', 'cta', 'section', 'container', 'wrapper', 'grid', 'flex', 'list', 'item', 'icon', 'image', 'text', 'title', 'subtitle', 'heading', 'paragraph', 'label', 'badge', 'tag', 'chip', 'avatar', 'profile', 'user', 'search', 'filter', 'sort', 'pagination', 'tab', 'tabs', 'panel', 'accordion', 'collapse', 'dropdown', 'tooltip', 'toast', 'alert', 'notification', 'dialog', 'overlay', 'backdrop', 'loader', 'spinner', 'progress', 'slider', 'carousel', 'gallery', 'table', 'row', 'col', 'column', 'cell', 'primary', 'secondary', 'success', 'error', 'warning', 'info', 'dark', 'light'];

  keywords.forEach(k => {
    if (commonKeywords.includes(k)) {
      tags.push(k);
    }
  });

  return [...new Set(tags)].slice(0, 5); // 최대 5개
}

// 요소 정보에서 자동 제안 생성
function generateSuggestions(elementInfo?: ElementInfo): { name: string; category: string; tags: string[] } {
  const tagName = elementInfo?.tagName?.toLowerCase() || '';
  const className = elementInfo?.className || '';
  const id = elementInfo?.id || '';

  // 1. 컴포넌트 이름 제안
  let suggestedName = '';

  // ID에서 이름 추출 시도
  if (id && id.length >= 3) {
    suggestedName = classToPascalCase(id);
  }

  // 클래스에서 이름 추출 시도
  if (!suggestedName) {
    suggestedName = extractNameFromClasses(className) || '';
  }

  // 태그에서 기본 이름 사용
  if (!suggestedName) {
    suggestedName = TAG_TO_NAME[tagName] || 'Component';
  }

  // 2. 카테고리 제안
  let suggestedCategory = TAG_TO_CATEGORY[tagName] || 'custom';

  // 클래스 기반 카테고리 조정
  const classLower = className.toLowerCase();
  if (classLower.includes('nav') || classLower.includes('menu') || classLower.includes('breadcrumb')) {
    suggestedCategory = 'navigation';
  } else if (classLower.includes('form') || classLower.includes('input') || classLower.includes('field')) {
    suggestedCategory = 'form';
  } else if (classLower.includes('header') || classLower.includes('footer') || classLower.includes('sidebar') || classLower.includes('section') || classLower.includes('layout')) {
    suggestedCategory = 'layout';
  } else if (classLower.includes('table') || classLower.includes('list') || classLower.includes('grid') || classLower.includes('card')) {
    suggestedCategory = 'data';
  } else if (classLower.includes('btn') || classLower.includes('button') || classLower.includes('icon') || classLower.includes('badge') || classLower.includes('modal') || classLower.includes('dialog')) {
    suggestedCategory = 'ui';
  }

  // 3. 태그 제안
  const suggestedTags = extractTagsFromClasses(className);

  // 태그 이름도 태그에 추가
  if (tagName && !suggestedTags.includes(tagName)) {
    suggestedTags.unshift(tagName);
  }

  return {
    name: suggestedName,
    category: suggestedCategory,
    tags: suggestedTags.slice(0, 5)
  };
}

export function ComponentExportDialog({
  isOpen,
  onClose,
  html,
  css,
  sourceUrl,
  taskId,
  elementInfo,
  nextjsProject,
  onSave,
}: ComponentExportDialogProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('ui');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<{ tsx: string; tailwind: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [suggestionsApplied, setSuggestionsApplied] = useState(false);

  // 저장 위치 선택 (Dual Storage)
  const [storageLocation, setStorageLocation] = useState<ComponentStorageLocation>('local');
  const [saveToBoth, setSaveToBoth] = useState(false);

  // 다이얼로그가 열릴 때 자동 제안 적용
  useEffect(() => {
    if (isOpen && elementInfo && !suggestionsApplied) {
      const suggestions = generateSuggestions(elementInfo);
      setName(suggestions.name);
      setCategory(suggestions.category);
      setTags(suggestions.tags);
      setSuggestionsApplied(true);
    }
  }, [isOpen, elementInfo, suggestionsApplied]);

  // 다이얼로그가 닫힐 때 상태 리셋
  useEffect(() => {
    if (!isOpen) {
      setSuggestionsApplied(false);
    }
  }, [isOpen]);

  // 제안 재생성
  const handleRegenerateSuggestions = useCallback(() => {
    if (elementInfo) {
      const suggestions = generateSuggestions(elementInfo);
      setName(suggestions.name);
      setCategory(suggestions.category);
      setTags(suggestions.tags);
    }
  }, [elementInfo]);

  // 컴포넌트 미리보기 생성
  useEffect(() => {
    if (isOpen && html) {
      generatePreview();
    }
  }, [isOpen, html, name]);

  const generatePreview = async () => {
    try {
      const componentName = name.replace(/[^a-zA-Z0-9]/g, '') || 'MyComponent';
      const response = await fetch('/api/components/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html, css, componentName })
      });
      const data = await response.json();
      if (data.success) {
        setPreview({
          tsx: data.tsx,
          tailwind: data.tailwindClasses
        });
      }
    } catch (error) {
      systemLogger.error('Preview generation failed:', error);
    }
  };

  // 태그 추가
  const handleAddTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !tags.includes(tag)) {
      setTags([...tags, tag]);
      setTagInput('');
    }
  };

  // 태그 제거
  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  // 컴포넌트 저장
  const handleSave = async () => {
    if (!name.trim()) {
      alert('컴포넌트 이름을 입력해주세요.');
      return;
    }

    setSaving(true);
    try {
      // 저장할 위치 결정 (saveToBoth면 양쪽 모두)
      const storagesToSave: ComponentStorageLocation[] = saveToBoth
        ? ['local', 'nextjs']
        : [storageLocation];

       
      let lastResult: { success: boolean; component?: any; error?: string } | null = null;

      for (const storage of storagesToSave) {
        const response = await fetch('/api/components/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            category,
            tags,
            html,
            css,
            sourceUrl,
            taskId,
            storage, // 저장 위치 전달
            nextjsProject, // Next.js 프로젝트 경로
          })
        });

        const data = await response.json();
        if (!data.success) {
          throw new Error(data.error || `Failed to save to ${storage}`);
        }
        lastResult = data;
      }

      if (lastResult?.success && lastResult.component) {
        onSave({
          id: lastResult.component.id,
          name: lastResult.component.name,
          tsx: lastResult.component.code.tsx,
          tailwindClasses: lastResult.component.code.tailwindClasses || '',
          storage: storageLocation,
        });
        onClose();
        resetForm();
      } else {
        alert('저장 실패: ' + (lastResult?.error || '알 수 없는 오류'));
      }
    } catch (error) {
      systemLogger.error('Save failed:', error);
      alert('저장 중 오류가 발생했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setCategory('ui');
    setTags([]);
    setTagInput('');
    setPreview(null);
  };

  // 코드 복사
  const handleCopyCode = async () => {
    if (preview?.tsx) {
      await navigator.clipboard.writeText(preview.tsx);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* 헤더 */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <FileCode className="w-5 h-5 text-purple-400" />
              <span className="font-semibold text-white">컴포넌트로 저장</span>
            </div>
            {/* 요소 정보 표시 */}
            {elementInfo && (
              <div className="flex items-center gap-2 px-3 py-1 bg-gray-800 rounded-lg text-xs">
                <span className="text-gray-400">선택:</span>
                <code className="text-emerald-400">&lt;{elementInfo.tagName?.toLowerCase()}&gt;</code>
                {elementInfo.id && (
                  <span className="text-blue-400">#{elementInfo.id}</span>
                )}
                {elementInfo.className && !elementInfo.id && (
                  <span className="text-yellow-400 truncate max-w-32">.{elementInfo.className.split(' ')[0]}</span>
                )}
              </div>
            )}
            {/* 자동 제안 표시 및 재생성 버튼 */}
            {elementInfo && suggestionsApplied && (
              <button
                onClick={handleRegenerateSuggestions}
                className="flex items-center gap-1 px-2 py-1 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 rounded text-xs transition-colors"
                title="자동 제안 재생성"
              >
                <Sparkles className="w-3 h-3" />
                <span>AI 제안</span>
                <RefreshCw className="w-3 h-3" />
              </button>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 본문 */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-6">
            {/* 좌측: 입력 폼 */}
            <div className="space-y-4">
              {/* 이름 */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  컴포넌트 이름 *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="예: PrimaryButton, HeroSection"
                  className="w-full px-3 py-2 bg-card border border-border rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* 설명 */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  설명
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="컴포넌트에 대한 설명..."
                  rows={3}
                  className="w-full px-3 py-2 bg-card border border-border rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
                />
              </div>

              {/* 카테고리 */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  <Folder className="w-4 h-4 inline mr-1" />
                  카테고리
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-card border border-border rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  {CATEGORIES.map(cat => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 저장 위치 (Dual Storage) */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  <HardDrive className="w-4 h-4 inline mr-1" />
                  저장 위치
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setStorageLocation('local')}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                      storageLocation === 'local'
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                  >
                    <HardDrive className="w-4 h-4" />
                    로컬
                  </button>
                  <button
                    type="button"
                    onClick={() => setStorageLocation('nextjs')}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
                      storageLocation === 'nextjs'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                  >
                    <FileCode className="w-4 h-4" />
                    Next.js
                  </button>
                </div>
                <label className="flex items-center gap-2 mt-2 text-xs text-gray-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveToBoth}
                    onChange={(e) => setSaveToBoth(e.target.checked)}
                    className="rounded border-gray-600 bg-gray-700 text-purple-500 focus:ring-purple-500"
                  />
                  양쪽 모두에 저장
                </label>
              </div>

              {/* 태그 */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  <Tag className="w-4 h-4 inline mr-1" />
                  태그
                </label>
                <div className="flex gap-2 mb-2 flex-wrap">
                  {tags.map(tag => (
                    <span
                      key={tag}
                      className="px-2 py-1 bg-purple-600/30 text-purple-300 text-sm rounded-full flex items-center gap-1"
                    >
                      {tag}
                      <button
                        onClick={() => handleRemoveTag(tag)}
                        className="hover:text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleAddTag()}
                    placeholder="태그 입력 후 Enter"
                    className="flex-1 px-3 py-2 bg-card border border-border rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <button
                    onClick={handleAddTag}
                    className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm"
                  >
                    추가
                  </button>
                </div>
              </div>

              {/* 소스 정보 */}
              {(sourceUrl || taskId) && (
                <div className="p-3 bg-card/50 rounded-lg text-xs text-gray-400">
                  {sourceUrl && <div>원본 URL: {sourceUrl}</div>}
                  {taskId && <div>Task ID: {taskId}</div>}
                </div>
              )}
            </div>

            {/* 우측: 코드 미리보기 */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-300">
                  생성된 TSX 코드
                </label>
                <button
                  onClick={handleCopyCode}
                  className="flex items-center gap-1 px-2 py-1 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-xs"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? '복사됨!' : '복사'}
                </button>
              </div>
              <div className="h-80 bg-card border border-border rounded-lg overflow-auto">
                <pre className="p-3 text-xs text-gray-300 font-mono whitespace-pre-wrap">
                  {preview?.tsx || '// 컴포넌트 이름을 입력하면 미리보기가 생성됩니다.'}
                </pre>
              </div>

              {/* Tailwind 클래스 */}
              {preview?.tailwind && (
                <div>
                  <label className="text-sm font-medium text-gray-300 block mb-1">
                    변환된 Tailwind 클래스
                  </label>
                  <div className="p-3 bg-card border border-border rounded-lg text-xs text-green-400 font-mono">
                    {preview.tailwind || '없음'}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 푸터 */}
        <div className="flex items-center justify-end gap-3 p-4 border-t border-border bg-card/50">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg"
          >
            취소
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !name.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saving ? '저장 중...' : '컴포넌트 저장'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ComponentExportDialog;
