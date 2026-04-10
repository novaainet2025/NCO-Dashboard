/**
 * Extracted Skills Sidebar
 *
 * 웹 다운로드에서 추출된 스킬 목록을 썸네일과 함께 표시
 * - 스킬 타입별 필터링 (style, animation, component, layout)
 * - 검색 기능
 * - 드래그 앤 드롭으로 캔버스에 추가
 * - 스킬 등록/복사 기능
 */

import React, { useState, useMemo } from 'react';
import {
  X,
  Search,
  Filter,
  Palette,
  Sparkles,
  LayoutGrid,
  Layers,
  Upload,
  Copy,
  Eye,
  Trash2,
  FolderOpen,
  BookMarked,
  GripVertical,
} from 'lucide-react';
import { SkillThumbnail, type ExtractedSkill } from './SkillThumbnail';

interface ExtractedSkillsSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  skills: ExtractedSkill[];
  onRegisterSkill: (skill: ExtractedSkill) => Promise<void>;
  onDeleteSkill?: (skillId: string) => void;
  onPreviewSkill?: (skill: ExtractedSkill) => void;
  onDragStart?: (skill: ExtractedSkill) => void;
}

type SkillType = 'all' | 'style' | 'animation' | 'component' | 'layout';

const TYPE_FILTERS: { type: SkillType; label: string; icon: React.ElementType; color: string }[] = [
  { type: 'all', label: '전체', icon: BookMarked, color: 'text-gray-400' },
  { type: 'style', label: '스타일', icon: Palette, color: 'text-blue-400' },
  { type: 'animation', label: '애니메이션', icon: Sparkles, color: 'text-purple-400' },
  { type: 'component', label: '컴포넌트', icon: Layers, color: 'text-green-400' },
  { type: 'layout', label: '레이아웃', icon: LayoutGrid, color: 'text-orange-400' },
];

export function ExtractedSkillsSidebar({
  isOpen,
  onClose,
  skills,
  onRegisterSkill,
  onDeleteSkill,
  onPreviewSkill,
  onDragStart,
}: ExtractedSkillsSidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<SkillType>('all');
  const [registering, setRegistering] = useState<string | null>(null);
  const [draggedSkill, setDraggedSkill] = useState<ExtractedSkill | null>(null);

  // 필터링된 스킬 목록
  const filteredSkills = useMemo(() => {
    return skills.filter((skill) => {
      const matchesSearch =
        !searchQuery ||
        skill.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        skill.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        skill.tags.some((tag) =>
          tag.toLowerCase().includes(searchQuery.toLowerCase())
        );

      const matchesType = selectedType === 'all' || skill.type === selectedType;

      return matchesSearch && matchesType;
    });
  }, [skills, searchQuery, selectedType]);

  // 타입별 스킬 개수
  const typeCounts = useMemo(() => {
    const counts: Record<SkillType, number> = {
      all: skills.length,
      style: 0,
      animation: 0,
      component: 0,
      layout: 0,
    };
    skills.forEach((skill) => {
      counts[skill.type]++;
    });
    return counts;
  }, [skills]);

  // 스킬 등록
  const handleRegister = async (skill: ExtractedSkill) => {
    setRegistering(skill.id);
    try {
      await onRegisterSkill(skill);
    } finally {
      setRegistering(null);
    }
  };

  // CSS 복사
  const handleCopyCSS = (skill: ExtractedSkill) => {
    if (skill.css) {
      navigator.clipboard.writeText(skill.css);
    }
  };

  // 드래그 시작
  const handleDragStart = (e: React.DragEvent, skill: ExtractedSkill) => {
    setDraggedSkill(skill);
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({
        type: 'skill',
        skillId: skill.id,
        skill: skill,
      })
    );
    e.dataTransfer.effectAllowed = 'copy';
    onDragStart?.(skill);
  };

  // 드래그 종료
  const handleDragEnd = () => {
    setDraggedSkill(null);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed right-0 top-0 h-full w-80 bg-background border-l border-border shadow-xl z-40 flex flex-col">
      {/* 헤더 */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <BookMarked className="w-5 h-5 text-purple-400" />
          <span className="font-semibold text-white">추출된 스킬</span>
          <span className="px-2 py-0.5 bg-purple-600/30 text-purple-300 text-xs rounded-full">
            {skills.length}
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* 검색 */}
      <div className="p-3 border-b border-border">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="스킬 검색..."
            className="w-full pl-10 pr-4 py-2 bg-card border border-border rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
      </div>

      {/* 타입 필터 */}
      <div className="p-3 border-b border-border">
        <div className="flex gap-1 flex-wrap">
          {TYPE_FILTERS.map(({ type, label, icon: Icon, color }) => (
            <button
              key={type}
              onClick={() => setSelectedType(type)}
              className={`flex items-center gap-1 px-2 py-1 text-xs rounded-full transition-colors ${
                selectedType === type
                  ? 'bg-purple-600 text-white'
                  : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
              }`}
            >
              <Icon className={`w-3 h-3 ${selectedType === type ? 'text-white' : color}`} />
              <span>{label}</span>
              <span className="ml-1 opacity-70">({typeCounts[type]})</span>
            </button>
          ))}
        </div>
      </div>

      {/* 스킬 목록 */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {filteredSkills.length === 0 ? (
          <div className="text-center text-gray-400 py-8">
            <FolderOpen className="w-12 h-12 mx-auto mb-2 opacity-50" />
            {searchQuery || selectedType !== 'all'
              ? '검색 결과가 없습니다'
              : '추출된 스킬이 없습니다'}
          </div>
        ) : (
          filteredSkills.map((skill) => (
            <div
              key={skill.id}
              draggable
              onDragStart={(e) => handleDragStart(e, skill)}
              onDragEnd={handleDragEnd}
              className={`
                relative p-3 bg-card border border-border rounded-lg cursor-grab
                hover:border-purple-500 hover:bg-gray-750 transition-all
                ${draggedSkill?.id === skill.id ? 'opacity-50 scale-95' : ''}
              `}
            >
              {/* 드래그 핸들 */}
              <div className="absolute left-1 top-1/2 -translate-y-1/2 text-gray-500">
                <GripVertical className="w-4 h-4" />
              </div>

              <div className="ml-4 flex gap-3">
                {/* 썸네일 */}
                <SkillThumbnail
                  skill={skill}
                  size="medium"
                  onClick={() => onPreviewSkill?.(skill)}
                />

                <div className="flex-1 min-w-0">
                  {/* 스킬 이름 + 타입 */}
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-white text-sm truncate">
                      {skill.name}
                    </span>
                    <TypeBadge type={skill.type} />
                  </div>

                  {/* 설명 */}
                  {skill.description && (
                    <p className="text-xs text-gray-400 mb-2 line-clamp-2">
                      {skill.description}
                    </p>
                  )}

                  {/* 태그 */}
                  {skill.tags.length > 0 && (
                    <div className="flex gap-1 flex-wrap mb-2">
                      {skill.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 bg-gray-700 text-gray-300 text-[10px] rounded"
                        >
                          {tag}
                        </span>
                      ))}
                      {skill.tags.length > 3 && (
                        <span className="text-[10px] text-gray-500">
                          +{skill.tags.length - 3}
                        </span>
                      )}
                    </div>
                  )}

                  {/* 액션 버튼 */}
                  <div className="flex gap-1">
                    <button
                      onClick={() => handleRegister(skill)}
                      disabled={registering === skill.id}
                      className="flex-1 px-2 py-1 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs rounded flex items-center justify-center gap-1"
                    >
                      <Upload className="w-3 h-3" />
                      {registering === skill.id ? '등록 중...' : '등록'}
                    </button>
                    <button
                      onClick={() => handleCopyCSS(skill)}
                      className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
                      title="CSS 복사"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    {onPreviewSkill && (
                      <button
                        onClick={() => onPreviewSkill(skill)}
                        className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-white"
                        title="미리보기"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    )}
                    {onDeleteSkill && (
                      <button
                        onClick={() => onDeleteSkill(skill.id)}
                        className="p-1 hover:bg-gray-700 rounded text-gray-400 hover:text-red-400"
                        title="삭제"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 하단 정보 */}
      <div className="p-3 border-t border-border bg-card/50">
        <div className="text-xs text-gray-400 text-center">
          {filteredSkills.length}개 스킬 | 드래그하여 캔버스에 추가
        </div>
      </div>
    </div>
  );
}

// 타입 배지 컴포넌트
function TypeBadge({ type }: { type: ExtractedSkill['type'] }) {
  const config = {
    style: { bg: 'bg-blue-500/20', text: 'text-blue-400' },
    animation: { bg: 'bg-purple-500/20', text: 'text-purple-400' },
    component: { bg: 'bg-green-500/20', text: 'text-green-400' },
    layout: { bg: 'bg-orange-500/20', text: 'text-orange-400' },
  }[type];

  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded ${config.bg} ${config.text}`}>
      {type}
    </span>
  );
}

export default ExtractedSkillsSidebar;
