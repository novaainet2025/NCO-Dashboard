/**
 * PreviewToolbar Component
 * VIBE-1: PreviewEditor 툴바 분리
 *
 * 미리보기 편집기의 헤더/툴바 컴포넌트
 */

import React from 'react';
import {
  X,
  Maximize2,
  Minimize2,
  MousePointer2,
  Type,
  Image,
  Palette,
  Sparkles,
  Save,
  RotateCcw,
  Redo2,
  BookMarked,
  Eye,
  EyeOff,
  ExternalLink,
  Files,
  File,
  RefreshCw,
  Zap,
  Link2Off,
  Search,
  Wrench,
  Package,
  Library,
  Code2,
  SplitSquareHorizontal,
  Smartphone,
  Tablet,
  Monitor,
  Trash2,
} from 'lucide-react';
import type { EditMode, EditScope, ViewMode, ViewportSize, BrokenLink, HistoryEntry, InteractionMode } from '../types';

export interface PreviewToolbarProps {
  // File selection
  htmlFiles: Array<{ name: string; path: string; size: number }>;
  selectedFile: string;
  onFileChange: (file: string) => void;
  iframeLoaded: boolean;

  // View mode
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;

  // Edit mode
  editMode: EditMode;
  onEditModeChange: (mode: EditMode) => void;

  // Edit scope
  editScope: EditScope;
  onEditScopeChange: (scope: EditScope) => void;

  // Viewport
  viewportSize: ViewportSize;
  onViewportSizeChange: (size: ViewportSize) => void;

  // History
  undoHistory: HistoryEntry[];
  redoHistory: HistoryEntry[];
  onUndo: () => void;
  onRedo: () => void;

  // Save
  hasUnsavedChanges: boolean;
  modificationsCount: number;
  isSaving: boolean;
  onSave: () => void;

  // Close
  onClose: () => void;

  // Tools
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showSidebar: boolean;
  onToggleSidebar: () => void;
  previewUrl: string;

  // Skills & Components
  isExtracting: boolean;
  onExtractSkills: () => void;
  selectedElement: { selector?: string; tagName?: string } | null;
  onExportComponent: () => void;
  showComponentLibrary: boolean;
  onToggleComponentLibrary: () => void;
  showSkillsSidebar: boolean;
  onToggleSkillsSidebar: () => void;

  // Framer & Links
  isApplying: boolean;
  onFixFramerAnimations: () => void;
  isScanning: boolean;
  onScanBrokenLinks: () => void;
  brokenLinks: BrokenLink[];
  showBrokenLinksPanel: boolean;
  onToggleBrokenLinksPanel: () => void;
  onRepairLinks?: () => void;
  isRepairingLinks?: boolean;

  // Reset
  onResetAllChanges: () => void;

  // Delete element
  onDeleteElement?: () => void;

  // Select/Browse mode toggle
  selectModeEnabled?: boolean;
  onToggleSelectMode?: () => void;

  // Interaction mode (Edit vs Preview)
  interactionMode?: InteractionMode;
  onInteractionModeChange?: (mode: InteractionMode) => void;
}

export function PreviewToolbar({
  htmlFiles,
  selectedFile,
  onFileChange,
  iframeLoaded,
  viewMode,
  onViewModeChange,
  editMode,
  onEditModeChange,
  editScope,
  onEditScopeChange,
  viewportSize,
  onViewportSizeChange,
  undoHistory,
  redoHistory,
  onUndo,
  onRedo,
  hasUnsavedChanges,
  modificationsCount,
  isSaving,
  onSave,
  onClose,
  isFullscreen,
  onToggleFullscreen,
  showSidebar,
  onToggleSidebar,
  previewUrl,
  isExtracting,
  onExtractSkills,
  selectedElement,
  onExportComponent,
  showComponentLibrary,
  onToggleComponentLibrary,
  showSkillsSidebar,
  onToggleSkillsSidebar,
  isApplying,
  onFixFramerAnimations,
  isScanning,
  onScanBrokenLinks,
  brokenLinks,
  showBrokenLinksPanel,
  onToggleBrokenLinksPanel,
  onRepairLinks,
  isRepairingLinks = false,
  onResetAllChanges,
  onDeleteElement,
  selectModeEnabled = true,
  onToggleSelectMode,
  interactionMode = 'edit',
  onInteractionModeChange,
}: PreviewToolbarProps) {
  return (
    <header className="flex-shrink-0 bg-background border-b border-gray-800">
      {/* 단일 헤더 행 - 저장 버튼이 항상 보이도록 */}
      <div className="flex items-center h-11 px-2 gap-2">
        {/* 파일 선택 */}
        <select
          value={selectedFile}
          onChange={(e) => onFileChange(e.target.value)}
          className="px-2 py-1 bg-card border border-border rounded text-xs text-white max-w-[120px]"
        >
          {htmlFiles.map((file) => (
            <option key={file.name} value={file.name}>
              {file.name}
            </option>
          ))}
        </select>
        {!iframeLoaded && (
          <RefreshCw className="w-3 h-3 animate-spin text-yellow-500 flex-shrink-0" />
        )}

        {/* 편집/미리보기 모드 토글 */}
        {onInteractionModeChange && (
          <div className="flex bg-card rounded p-0.5 border border-amber-700/50 flex-shrink-0">
            <button
              onClick={() => onInteractionModeChange('edit')}
              className={`px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1 transition ${
                interactionMode === 'edit'
                  ? 'bg-amber-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
              title="편집 모드 (애니메이션 정지, 요소 선택 가능) [Ctrl+E]"
            >
              <MousePointer2 className="w-3 h-3" />
              편집
            </button>
            <button
              onClick={() => onInteractionModeChange('preview')}
              className={`px-2 py-0.5 rounded text-xs font-medium flex items-center gap-1 transition ${
                interactionMode === 'preview'
                  ? 'bg-green-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
              title="미리보기 모드 (애니메이션 재생, 일반 탐색) [Ctrl+E]"
            >
              <Eye className="w-3 h-3" />
              미리보기
            </button>
          </div>
        )}

        {/* 뷰 모드 */}
        <div className="flex bg-card rounded p-0.5 flex-shrink-0">
          <button
            onClick={() => onViewModeChange('preview')}
            className={`p-1 rounded ${viewMode === 'preview' ? 'bg-green-600 text-white' : 'text-gray-400'}`}
            title="미리보기"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onViewModeChange('split')}
            className={`p-1 rounded ${viewMode === 'split' ? 'bg-purple-600 text-white' : 'text-gray-400'}`}
            title="분할"
          >
            <SplitSquareHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onViewModeChange('code')}
            className={`p-1 rounded ${viewMode === 'code' ? 'bg-cyan-600 text-white' : 'text-gray-400'}`}
            title="코드"
          >
            <Code2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 선택/브라우즈 모드 토글 (편집 모드에서만) */}
        {interactionMode === 'edit' && onToggleSelectMode && (
          <button
            onClick={onToggleSelectMode}
            className={`p-1.5 rounded transition-colors flex-shrink-0 ${
              selectModeEnabled
                ? 'bg-blue-600 text-white ring-1 ring-blue-400'
                : 'bg-card text-gray-400 hover:text-white'
            }`}
            title={selectModeEnabled ? '선택 모드 (클릭으로 요소 선택)' : '브라우즈 모드 (일반 마우스)'}
          >
            {selectModeEnabled ? (
              <MousePointer2 className="w-4 h-4" />
            ) : (
              <Search className="w-4 h-4" />
            )}
          </button>
        )}

        {/* 편집 모드 도구 (편집 모드에서만) */}
        {interactionMode === 'edit' && (
          <div className="flex bg-card rounded p-0.5 flex-shrink-0">
            <button
              onClick={() => onEditModeChange('select')}
              className={`p-1 rounded ${editMode === 'select' ? 'bg-purple-600 text-white' : 'text-gray-400'}`}
              title="선택"
            >
              <MousePointer2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onEditModeChange('text')}
              className={`p-1 rounded ${editMode === 'text' ? 'bg-purple-600 text-white' : 'text-gray-400'}`}
              title="텍스트"
            >
              <Type className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onEditModeChange('style')}
              className={`p-1 rounded ${editMode === 'style' ? 'bg-purple-600 text-white' : 'text-gray-400'}`}
              title="스타일"
            >
              <Palette className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onEditModeChange('image')}
              className={`p-1 rounded ${editMode === 'image' ? 'bg-purple-600 text-white' : 'text-gray-400'}`}
              title="이미지"
            >
              <Image className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Undo/Redo */}
        <div className="flex items-center flex-shrink-0">
          <button
            onClick={onUndo}
            disabled={undoHistory.length === 0}
            className="p-1 text-gray-400 hover:text-white disabled:opacity-30"
            title="되돌리기"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRedo}
            disabled={redoHistory.length === 0}
            className="p-1 text-gray-400 hover:text-white disabled:opacity-30"
            title="다시 실행"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Delete Element (편집 모드에서만) */}
        {interactionMode === 'edit' && onDeleteElement && selectedElement && (
          <button
            onClick={onDeleteElement}
            className="p-1 text-red-400 hover:text-red-300 hover:bg-red-900/30 rounded transition flex-shrink-0"
            title="요소 삭제 (선택된 요소)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}

        {/* 스페이서 - 남은 공간 차지 */}
        <div className="flex-1 min-w-0" />

        {/* 저장 상태 + 저장 버튼 + 닫기 (항상 오른쪽 끝에 고정) */}
        {hasUnsavedChanges && (
          <span
            className="w-2 h-2 bg-amber-500 rounded-full animate-pulse flex-shrink-0"
            title="미저장 변경사항"
          />
        )}
        <button
          onClick={onSave}
          disabled={isSaving}
          data-save-modifications
          className={`px-2 py-1 rounded text-xs font-medium flex items-center gap-1 transition flex-shrink-0 ${
            isSaving
              ? 'bg-blue-600 text-white'
              : modificationsCount > 0
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
          title="저장 (Ctrl+S)"
        >
          <Save className={`w-3.5 h-3.5 ${isSaving ? 'animate-pulse' : ''}`} />
          {isSaving ? '...' : modificationsCount > 0 ? `${modificationsCount}` : '저장'}
        </button>
        <button
          onClick={onClose}
          className="p-1 text-gray-400 hover:text-red-400 flex-shrink-0"
          title="닫기"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 확장 도구 행 */}
      <div className="flex items-center gap-2 px-3 py-1 bg-gray-900/30 border-t border-gray-800/50 overflow-x-auto">
        {/* 수정 범위 선택 (편집 모드에서만) */}
        {interactionMode === 'edit' && (
          <div className="flex bg-card rounded p-0.5 border border-border flex-shrink-0">
            <button
              onClick={() => onEditScopeChange('current')}
              className={`px-2 py-0.5 rounded text-xs flex items-center gap-1 transition ${
                editScope === 'current'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
              title="현재 페이지만 수정"
            >
              <File className="w-3 h-3" />
              현재
            </button>
            <button
              onClick={() => onEditScopeChange('all')}
              className={`px-2 py-0.5 rounded text-xs flex items-center gap-1 transition ${
                editScope === 'all' ? 'bg-orange-600 text-white' : 'text-gray-400 hover:text-white'
              }`}
              title={`모든 페이지(${htmlFiles.length}개) 동시 수정`}
            >
              <Files className="w-3 h-3" />
              전체({htmlFiles.length})
            </button>
          </div>
        )}

        {/* 반응형 뷰포트 토글 */}
        {viewMode !== 'code' && (
          <div className="flex bg-card rounded p-0.5 border border-border flex-shrink-0">
            <button
              onClick={() => onViewportSizeChange('mobile')}
              className={`px-1 py-0.5 rounded text-xs transition ${
                viewportSize === 'mobile'
                  ? 'bg-pink-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
              title="모바일 (375px)"
            >
              <Smartphone className="w-3 h-3" />
            </button>
            <button
              onClick={() => onViewportSizeChange('tablet')}
              className={`px-1 py-0.5 rounded text-xs transition ${
                viewportSize === 'tablet'
                  ? 'bg-indigo-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
              title="태블릿 (768px)"
            >
              <Tablet className="w-3 h-3" />
            </button>
            <button
              onClick={() => onViewportSizeChange('desktop')}
              className={`px-1 py-0.5 rounded text-xs transition ${
                viewportSize === 'desktop'
                  ? 'bg-teal-600 text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
              title="데스크톱 (100%)"
            >
              <Monitor className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* 애니메이션 모드 */}
        <button
          onClick={() => onEditModeChange('animation')}
          className={`p-1 rounded flex-shrink-0 ${editMode === 'animation' ? 'bg-purple-600 text-white' : 'text-gray-400 hover:text-white'}`}
          title="애니메이션"
        >
          <Sparkles className="w-3.5 h-3.5" />
        </button>

        {/* 초기화 버튼 */}
        <button
          onClick={onResetAllChanges}
          disabled={modificationsCount === 0}
          className="p-1 text-orange-400 hover:text-orange-300 disabled:text-gray-600 disabled:cursor-not-allowed flex-shrink-0"
          title="모든 변경 초기화"
        >
          <Zap className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-gray-700 flex-shrink-0" />

        {/* 컴팩트 도구 그룹 */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={onExtractSkills}
            disabled={isExtracting}
            className="p-1 bg-purple-600 hover:bg-purple-700 text-white rounded"
            title="스킬 추출"
          >
            <BookMarked className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onExportComponent}
            disabled={!selectedElement}
            className={`p-1 rounded ${selectedElement ? 'bg-teal-600 text-white' : 'bg-gray-700 text-gray-500'}`}
            title="컴포넌트 저장"
          >
            <Package className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggleComponentLibrary}
            className={`p-1 rounded ${showComponentLibrary ? 'bg-purple-600 text-white' : 'text-gray-400'}`}
            title="라이브러리"
          >
            <Library className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onToggleSkillsSidebar}
            className={`p-1 rounded ${showSkillsSidebar ? 'bg-purple-600 text-white' : 'text-gray-400'}`}
            title="스킬"
          >
            <BookMarked className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Framer/링크 도구 */}
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={onFixFramerAnimations}
            disabled={isApplying}
            className="p-1 bg-violet-600 hover:bg-violet-700 text-white rounded"
            title="Framer 수정"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isApplying ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={onScanBrokenLinks}
            disabled={isScanning}
            className={`p-1 rounded ${brokenLinks.length > 0 ? 'bg-red-600 text-white' : 'bg-orange-600 text-white'}`}
            title="링크 검사"
          >
            {isScanning ? (
              <Search className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Link2Off className="w-3.5 h-3.5" />
            )}
          </button>
          {brokenLinks.length > 0 && (
            <>
              <button
                onClick={onToggleBrokenLinksPanel}
                className={`p-1 rounded ${showBrokenLinksPanel ? 'bg-red-600 text-white' : 'text-red-400'}`}
                title="링크 패널"
              >
                <Wrench className="w-3.5 h-3.5" />
              </button>
              {onRepairLinks && (
                <button
                  onClick={onRepairLinks}
                  disabled={isRepairingLinks}
                  className="px-1.5 py-0.5 rounded bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-white text-[9px] font-medium flex items-center gap-1"
                  title="깨진 링크 자동 수리"
                >
                  {isRepairingLinks ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Wrench className="w-3 h-3" />}
                  수리
                </button>
              )}
            </>
          )}
        </div>

        {/* 뷰 컨트롤 */}
        <div className="flex items-center gap-0.5 flex-shrink-0">
          <button
            onClick={onToggleSidebar}
            className="p-1 text-gray-400 hover:text-white rounded"
            title={showSidebar ? '사이드바 숨기기' : '사이드바 보기'}
          >
            {showSidebar ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={onToggleFullscreen}
            className="p-1 text-gray-400 hover:text-white rounded"
            title={isFullscreen ? '전체화면 종료' : '전체화면'}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            onClick={() => window.open(previewUrl, '_blank')}
            className="p-1 text-gray-400 hover:text-white rounded"
            title="새 탭에서 열기"
          >
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

export default PreviewToolbar;
