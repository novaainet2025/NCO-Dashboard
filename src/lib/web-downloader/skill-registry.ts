/**
import { Layout } from 'lucide-react';

 * Skill Registry - 스킬 저장 및 관리
 *
 * 추출된 스킬을 카테고리별로 저장하고 관리
 * .nco-workspace/skills/에 저장
 */

import type {
  ExtractedSkill,
  SkillCategory as SkillSubCategory,
} from './skill-extractor/types';

import { systemLogger } from '../logger';
// Skill Registry uses broader categories
type SkillCategory = 'style' | 'animation' | 'layout' | 'ui-pattern';

// ============================================
// Types
// ============================================

export interface SavedSkill extends ExtractedSkill {
  id: string;
  savedAt: string;
  updatedAt: string;
  version: number;
  source: {
    url: string;
    taskId: string;
    file?: string;
  };
  usage: {
    count: number;
    lastUsed?: string;
  };
  tags: string[];
  isFavorite: boolean;
}

export interface SkillCollection {
  styles: SavedSkill[];
  animations: SavedSkill[];
  layouts: SavedSkill[];
  uiPatterns: SavedSkill[];
}

export interface SkillRegistryState {
  skills: SkillCollection;
  version: string;
  lastUpdated: string;
  totalCount: number;
}

export interface SaveSkillOptions {
  tags?: string[];
  category?: SkillCategory;
  overwrite?: boolean;
}

export interface SkillSearchOptions {
  category?: SkillCategory;
  query?: string;
  tags?: string[];
  favorites?: boolean;
  limit?: number;
  offset?: number;
  sortBy?: 'name' | 'date' | 'usage';
  sortOrder?: 'asc' | 'desc';
}

// ============================================
// API Endpoints
// ============================================

const API_BASE = '/api/downloader/skills';

// ============================================
// Observable Pattern Types
// ============================================

type SkillRegistryListener = (state: SkillRegistryState) => void;
type UnsubscribeFn = () => void;

// ============================================
// Skill Registry Class
// ============================================

export class SkillRegistry {
  private state: SkillRegistryState = {
    skills: {
      styles: [],
      animations: [],
      layouts: [],
      uiPatterns: [],
    },
    version: '1.0.0',
    lastUpdated: new Date().toISOString(),
    totalCount: 0,
  };

  private loaded = false;
  private listeners: Set<SkillRegistryListener> = new Set();

  // ============================================
  // Observable Pattern Methods
  // ============================================

  /**
   * 상태 변경 구독
   */
  subscribe(listener: SkillRegistryListener): UnsubscribeFn {
    this.listeners.add(listener);

    // 현재 상태 즉시 전달
    listener(this.state);

    // 구독 해제 함수 반환
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * 모든 리스너에게 상태 변경 알림
   */
  private notifyListeners(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.state);
      } catch (error) {
        systemLogger.error('[SkillRegistry] Listener error:', error);
      }
    }
  }

  /**
   * 현재 리스너 수
   */
  getListenerCount(): number {
    return this.listeners.size;
  }

  /**
   * 현재 상태 스냅샷 가져오기
   */
  getSnapshot(): Readonly<SkillRegistryState> {
    return Object.freeze({ ...this.state });
  }

  /**
   * 리소스 정리 (메모리 누수 방지)
   */
  destroy(): void {
    // 모든 리스너 제거
    this.listeners.clear();

    // 상태 초기화
    this.state = {
      skills: {
        styles: [],
        animations: [],
        layouts: [],
        uiPatterns: [],
      },
      version: '1.0.0',
      lastUpdated: new Date().toISOString(),
      totalCount: 0,
    };

    this.loaded = false;
    systemLogger.info('[SkillRegistry] Destroyed');
  }

  /**
   * 레지스트리 로드
   */
  async load(): Promise<void> {
    if (this.loaded) return;

    try {
      const response = await fetch(API_BASE);
      if (response.ok) {
        const data = await response.json();
        if (data.skills) {
          this.state = data;
          this.loaded = true;
        }
      }
    } catch (error) {
      systemLogger.warn('[SkillRegistry] Failed to load:', error);
    }
  }

  /**
   * 스킬 저장
   */
  async saveSkill(
    skill: ExtractedSkill,
    source: { url: string; taskId: string; file?: string },
    options: SaveSkillOptions = {}
  ): Promise<SavedSkill> {
    await this.load();

    const id = this.generateId(skill);
    const now = new Date().toISOString();

    // 기존 스킬 확인
    const existing = this.findById(id);
    if (existing && !options.overwrite) {
      // 버전 업데이트
      existing.version += 1;
      existing.updatedAt = now;
      existing.css = skill.css;
      existing.html = skill.html;
      await this.persist();
      return existing;
    }

    const savedSkill: SavedSkill = {
      ...skill,
      id,
      savedAt: now,
      updatedAt: now,
      version: 1,
      source,
      usage: {
        count: 0,
      },
      tags: options.tags || [],
      isFavorite: false,
    };

    // 카테고리에 추가
    const category = options.category || this.mapToCategory(skill.category);
    this.addToCategory(savedSkill, category);

    await this.persist();
    return savedSkill;
  }

  /**
   * 여러 스킬 일괄 저장
   */
  async saveSkills(
    skills: ExtractedSkill[],
    source: { url: string; taskId: string; file?: string },
    options: SaveSkillOptions = {}
  ): Promise<SavedSkill[]> {
    const results: SavedSkill[] = [];
    for (const skill of skills) {
      const saved = await this.saveSkill(skill, source, options);
      results.push(saved);
    }
    return results;
  }

  /**
   * 스킬 삭제
   */
  async deleteSkill(id: string): Promise<boolean> {
    await this.load();

    for (const category of Object.keys(this.state.skills) as (keyof SkillCollection)[]) {
      const index = this.state.skills[category].findIndex((s) => s.id === id);
      if (index !== -1) {
        this.state.skills[category].splice(index, 1);
        await this.persist();
        return true;
      }
    }
    return false;
  }

  /**
   * 스킬 검색
   */
  async search(options: SkillSearchOptions = {}): Promise<SavedSkill[]> {
    await this.load();

    let results: SavedSkill[] = [];

    // 카테고리 필터
    if (options.category) {
      const categoryKey = this.getCategoryKey(options.category);
      results = [...this.state.skills[categoryKey]];
    } else {
      results = [
        ...this.state.skills.styles,
        ...this.state.skills.animations,
        ...this.state.skills.layouts,
        ...this.state.skills.uiPatterns,
      ];
    }

    // 쿼리 필터
    if (options.query) {
      const query = options.query.toLowerCase();
      results = results.filter(
        (s) =>
          s.name.toLowerCase().includes(query) ||
          s.tags.some((t) => t.toLowerCase().includes(query))
      );
    }

    // 태그 필터
    if (options.tags && options.tags.length > 0) {
      results = results.filter((s) =>
        options.tags!.some((t) => s.tags.includes(t))
      );
    }

    // 즐겨찾기 필터
    if (options.favorites) {
      results = results.filter((s) => s.isFavorite);
    }

    // 정렬
    const sortBy = options.sortBy || 'date';
    const sortOrder = options.sortOrder || 'desc';
    results.sort((a, b) => {
      let comparison = 0;
      switch (sortBy) {
        case 'name':
          comparison = a.name.localeCompare(b.name);
          break;
        case 'date':
          comparison = new Date(a.savedAt).getTime() - new Date(b.savedAt).getTime();
          break;
        case 'usage':
          comparison = a.usage.count - b.usage.count;
          break;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    // 페이지네이션
    const offset = options.offset || 0;
    const limit = options.limit || results.length;
    return results.slice(offset, offset + limit);
  }

  /**
   * ID로 스킬 찾기
   */
  findById(id: string): SavedSkill | undefined {
    for (const category of Object.keys(this.state.skills) as (keyof SkillCollection)[]) {
      const skill = this.state.skills[category].find((s) => s.id === id);
      if (skill) return skill;
    }
    return undefined;
  }

  /**
   * 즐겨찾기 토글
   */
  async toggleFavorite(id: string): Promise<boolean> {
    await this.load();

    const skill = this.findById(id);
    if (skill) {
      skill.isFavorite = !skill.isFavorite;
      await this.persist();
      return skill.isFavorite;
    }
    return false;
  }

  /**
   * 사용 횟수 증가
   */
  async recordUsage(id: string): Promise<void> {
    await this.load();

    const skill = this.findById(id);
    if (skill) {
      skill.usage.count += 1;
      skill.usage.lastUsed = new Date().toISOString();
      await this.persist();
    }
  }

  /**
   * 태그 추가
   */
  async addTag(id: string, tag: string): Promise<void> {
    await this.load();

    const skill = this.findById(id);
    if (skill && !skill.tags.includes(tag)) {
      skill.tags.push(tag);
      await this.persist();
    }
  }

  /**
   * 태그 제거
   */
  async removeTag(id: string, tag: string): Promise<void> {
    await this.load();

    const skill = this.findById(id);
    if (skill) {
      skill.tags = skill.tags.filter((t) => t !== tag);
      await this.persist();
    }
  }

  /**
   * 통계 조회
   */
  getStats(): {
    total: number;
    byCategory: Record<string, number>;
    favorites: number;
    recentlyUsed: SavedSkill[];
  } {
    const byCategory: Record<string, number> = {
      styles: this.state.skills.styles.length,
      animations: this.state.skills.animations.length,
      layouts: this.state.skills.layouts.length,
      uiPatterns: this.state.skills.uiPatterns.length,
    };

    const allSkills = [
      ...this.state.skills.styles,
      ...this.state.skills.animations,
      ...this.state.skills.layouts,
      ...this.state.skills.uiPatterns,
    ];

    const favorites = allSkills.filter((s) => s.isFavorite).length;

    const recentlyUsed = allSkills
      .filter((s) => s.usage.lastUsed)
      .sort((a, b) => {
        const aTime = new Date(a.usage.lastUsed!).getTime();
        const bTime = new Date(b.usage.lastUsed!).getTime();
        return bTime - aTime;
      })
      .slice(0, 5);

    return {
      total: allSkills.length,
      byCategory,
      favorites,
      recentlyUsed,
    };
  }

  /**
   * 데이터 내보내기
   */
  async export(): Promise<string> {
    await this.load();
    return JSON.stringify(this.state, null, 2);
  }

  /**
   * 데이터 가져오기
   */
  async import(data: string): Promise<void> {
    try {
      const imported = JSON.parse(data) as SkillRegistryState;
      this.state = imported;
      await this.persist();
    } catch (error) {
      throw new Error('Invalid import data');
    }
  }

  // ============================================
  // Private Methods
  // ============================================

  private generateId(skill: ExtractedSkill): string {
    const base = `${skill.category}-${skill.name}`.toLowerCase().replace(/\s+/g, '-');
    const hash = this.simpleHash(skill.css || skill.html || '');
    return `${base}-${hash}`;
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(16).slice(0, 8);
  }

  private getCategoryKey(category: SkillCategory): keyof SkillCollection {
    switch (category) {
      case 'style':
        return 'styles';
      case 'animation':
        return 'animations';
      case 'layout':
        return 'layouts';
      case 'ui-pattern':
        return 'uiPatterns';
      default:
        return 'styles';
    }
  }

  /**
   * Maps specific SkillSubCategory to broad SkillCategory
   */
  private mapToCategory(subCategory: SkillSubCategory): SkillCategory {
    // Style categories
    if (['color-palette', 'typography', 'spacing', 'shadow', 'border', 'gradient'].includes(subCategory)) {
      return 'style';
    }
    // Animation categories
    if (['transition', 'keyframes', 'hover-effect', 'scroll-animation', 'entrance', 'exit', 'attention'].includes(subCategory)) {
      return 'animation';
    }
    // Layout categories
    if (['flexbox', 'grid', 'container', 'responsive', 'section'].includes(subCategory)) {
      return 'layout';
    }
    // UI Pattern categories (default for anything else)
    return 'ui-pattern';
  }

  private addToCategory(skill: SavedSkill, category: SkillCategory): void {
    const key = this.getCategoryKey(category);
    this.state.skills[key].push(skill);
    this.state.totalCount += 1;
    this.state.lastUpdated = new Date().toISOString();
  }

  private async persist(): Promise<void> {
    try {
      await fetch(API_BASE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.state),
      });

      // 상태 변경 알림
      this.notifyListeners();
    } catch (error) {
      systemLogger.error('[SkillRegistry] Failed to persist:', error);
    }
  }
}

// ============================================
// Singleton Export
// ============================================

export const skillRegistry = new SkillRegistry();

export default SkillRegistry;
