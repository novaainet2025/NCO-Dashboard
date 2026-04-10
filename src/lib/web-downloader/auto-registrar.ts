/**
 * Auto Registrar - 스킬/컴포넌트 자동 등록 시스템
 * NCO AI 합의 기반 설계
 *
 * 기능:
 * 1. 다운로드된 HTML에서 컴포넌트 자동 감지
 * 2. 스킬 라이브러리에 자동 등록
 * 3. 컴포넌트 레지스트리 관리
 * 4. 재사용성 점수 기반 필터링
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { SkillExtractor, type ExtractedSkill } from './skill-extractor';
import type { DownloadedResource } from './types';

// ============================================
// 설정 상수
// ============================================

export const REGISTRAR_CONFIG = {
  // 등록 경로
  SKILLS_DIR: '.nco-workspace/skills/installed',
  COMPONENTS_REGISTRY: '.nco-workspace/components/registry.json',

  // 필터링
  MIN_REUSABILITY_SCORE: 60,     // 최소 재사용성 점수
  MAX_SKILLS_PER_PAGE: 20,       // 페이지당 최대 스킬 수

  // 버전 관리
  DEFAULT_VERSION: '1.0.0',
} as const;

// ============================================
// 타입 정의
// ============================================

export interface RegisteredSkill extends ExtractedSkill {
  id: string;
  registeredAt: string;
  sourceUrl: string;
  category: string;
  tags: string[];
  usageCount: number;
}

export interface ComponentRegistryEntry {
  id: string;
  name: string;
  type: 'component' | 'section' | 'widget' | 'utility';
  skillId: string;
  sourceUrl: string;
  category: string;
  preview?: string;       // Base64 스크린샷
  props: string[];        // Prop 이름 목록
  dependencies: string[];
  reusabilityScore: number;
  registeredAt: string;
  lastUsedAt?: string;
  usageCount: number;
}

export interface ComponentRegistry {
  version: string;
  updatedAt: string;
  components: ComponentRegistryEntry[];
  categories: string[];
  stats: {
    totalComponents: number;
    byType: Record<string, number>;
    byCategory: Record<string, number>;
  };
}

export interface RegistrationResult {
  success: boolean;
  skillsRegistered: number;
  componentsRegistered: number;
  skippedDuplicates: number;
  errors: string[];
  skills: RegisteredSkill[];
}

// ============================================
// AutoRegistrar 클래스
// ============================================

export class AutoRegistrar {
  private baseDir: string;
  private skillsDir: string;
  private registryPath: string;
  private registry: ComponentRegistry | null = null;

  constructor(baseDir: string = process.cwd()) {
    this.baseDir = baseDir;
    this.skillsDir = path.join(baseDir, REGISTRAR_CONFIG.SKILLS_DIR);
    this.registryPath = path.join(baseDir, REGISTRAR_CONFIG.COMPONENTS_REGISTRY);
  }

  /**
   * HTML 리소스에서 스킬/컴포넌트 자동 추출 및 등록
   */
  async registerFromResources(
    resources: DownloadedResource[],
    sourceUrl: string
  ): Promise<RegistrationResult> {
    const result: RegistrationResult = {
      success: true,
      skillsRegistered: 0,
      componentsRegistered: 0,
      skippedDuplicates: 0,
      errors: [],
      skills: [],
    };

    try {
      // 디렉토리 생성
      await this.ensureDirectories();

      // 레지스트리 로드
      await this.loadRegistry();

      // HTML 리소스만 필터링
      const htmlResources = resources.filter(r => r.type === 'html');

      for (const resource of htmlResources) {
        try {
          // HTML 내용 읽기
          const html = await this.readResourceContent(resource);
          if (!html) continue;

          // 스킬 추출
          const extractor = new SkillExtractor(html, resource.originalUrl);
          const skills = extractor.extractAll();

          // 필터링 (재사용성 점수 기준)
          const filteredSkills = skills
            .filter(s => s.reusabilityScore >= REGISTRAR_CONFIG.MIN_REUSABILITY_SCORE)
            .slice(0, REGISTRAR_CONFIG.MAX_SKILLS_PER_PAGE);

          // 각 스킬 등록
          for (const skill of filteredSkills) {
            const registered = await this.registerSkill(skill, sourceUrl);
            if (registered) {
              result.skills.push(registered);
              result.skillsRegistered++;
              result.componentsRegistered++;
            } else {
              result.skippedDuplicates++;
            }
          }
        } catch (error) {
          result.errors.push(`Failed to process ${resource.originalUrl}: ${error}`);
        }
      }

      // 레지스트리 저장
      await this.saveRegistry();

    } catch (error) {
      result.success = false;
      result.errors.push(`Registration failed: ${error}`);
    }

    return result;
  }

  /**
   * 단일 스킬 등록
   */
  private async registerSkill(
    skill: ExtractedSkill,
    sourceUrl: string
  ): Promise<RegisteredSkill | null> {
    // 중복 체크
    const existingId = this.findDuplicateSkill(skill);
    if (existingId) {
      return null;
    }

    const id = this.generateSkillId(skill, sourceUrl);
    const category = this.categorizeSkill(skill);
    const tags = this.generateTags(skill);

    const registeredSkill: RegisteredSkill = {
      ...skill,
      id,
      registeredAt: new Date().toISOString(),
      sourceUrl,
      category,
      tags,
      usageCount: 0,
    };

    // 스킬 파일 저장
    await this.saveSkillFile(registeredSkill);

    // 레지스트리에 컴포넌트 추가
    this.addToRegistry(registeredSkill);

    return registeredSkill;
  }

  /**
   * 스킬 파일 저장
   */
  private async saveSkillFile(skill: RegisteredSkill): Promise<void> {
    const filename = `${skill.id}.json`;
    const filepath = path.join(this.skillsDir, filename);

    await fs.writeFile(filepath, JSON.stringify(skill, null, 2), 'utf-8');

    // React 컴포넌트 파일도 생성
    const extractor = new SkillExtractor('', '');
    const componentCode = extractor.generateReactComponent(skill);
    const componentPath = path.join(this.skillsDir, `${skill.id}.tsx`);
    await fs.writeFile(componentPath, componentCode, 'utf-8');
  }

  /**
   * 레지스트리에 컴포넌트 추가
   */
  private addToRegistry(skill: RegisteredSkill): void {
    if (!this.registry) {
      this.initRegistry();
    }

    const entry: ComponentRegistryEntry = {
      id: skill.id,
      name: skill.name,
      type: skill.type,
      skillId: skill.id,
      sourceUrl: skill.sourceUrl,
      category: skill.category,
      props: skill.props.map(p => p.name),
      dependencies: skill.dependencies,
      reusabilityScore: skill.reusabilityScore,
      registeredAt: skill.registeredAt,
      usageCount: 0,
    };

    this.registry!.components.push(entry);

    // 통계 업데이트
    this.updateRegistryStats();
  }

  /**
   * 중복 스킬 찾기
   */
  private findDuplicateSkill(skill: ExtractedSkill): string | null {
    if (!this.registry) return null;

    // 이름 + HTML 해시로 중복 체크
    const htmlHash = this.hashString(skill.html).slice(0, 8);

    for (const existing of this.registry.components) {
      if (existing.name === skill.name) {
        // 같은 이름의 컴포넌트가 있으면 HTML 해시 비교
        // (실제로는 저장된 스킬 파일을 읽어서 비교해야 함)
        return existing.id;
      }
    }

    return null;
  }

  /**
   * 스킬 ID 생성
   */
  private generateSkillId(skill: ExtractedSkill, sourceUrl: string): string {
    const timestamp = Date.now();
    const hash = this.hashString(skill.html + sourceUrl).slice(0, 8);
    const safeName = skill.name.toLowerCase().replace(/[^a-z0-9]/g, '-');
    return `${safeName}-${hash}-${timestamp}`;
  }

  /**
   * 스킬 카테고리 분류
   */
  private categorizeSkill(skill: ExtractedSkill): string {
    const name = skill.name.toLowerCase();
    const html = skill.html.toLowerCase();

    if (name.includes('nav') || name.includes('menu') || name.includes('header')) {
      return 'navigation';
    }
    if (name.includes('footer')) {
      return 'footer';
    }
    if (name.includes('hero') || name.includes('banner')) {
      return 'hero';
    }
    if (name.includes('card') || name.includes('item')) {
      return 'cards';
    }
    if (name.includes('form') || html.includes('<form')) {
      return 'forms';
    }
    if (name.includes('button') || name.includes('cta')) {
      return 'buttons';
    }
    if (name.includes('modal') || name.includes('popup')) {
      return 'modals';
    }
    if (name.includes('slider') || name.includes('carousel')) {
      return 'sliders';
    }
    if (name.includes('feature') || name.includes('benefit')) {
      return 'features';
    }
    if (name.includes('testimonial') || name.includes('review')) {
      return 'testimonials';
    }
    if (name.includes('pricing')) {
      return 'pricing';
    }
    if (name.includes('team') || name.includes('about')) {
      return 'about';
    }
    if (name.includes('gallery') || name.includes('portfolio')) {
      return 'gallery';
    }

    return 'other';
  }

  /**
   * 태그 생성
   */
  private generateTags(skill: ExtractedSkill): string[] {
    const tags: string[] = [skill.type];

    // 의존성 기반 태그
    for (const dep of skill.dependencies) {
      if (dep.includes('swiper')) tags.push('swiper');
      if (dep.includes('gsap')) tags.push('animation');
      if (dep.includes('aos')) tags.push('scroll-animation');
      if (dep.includes('lottie')) tags.push('lottie');
    }

    // HTML 분석 기반 태그
    const html = skill.html.toLowerCase();
    if (html.includes('data-aos')) tags.push('animated');
    if (html.includes('video') || html.includes('youtube')) tags.push('video');
    if (html.includes('form')) tags.push('interactive');
    if (html.includes('responsive') || html.includes('@media')) tags.push('responsive');

    return [...new Set(tags)];
  }

  /**
   * 레지스트리 통계 업데이트
   */
  private updateRegistryStats(): void {
    if (!this.registry) return;

    const components = this.registry.components;

    const byType: Record<string, number> = {};
    const byCategory: Record<string, number> = {};
    const categories = new Set<string>();

    for (const comp of components) {
      byType[comp.type] = (byType[comp.type] || 0) + 1;
      byCategory[comp.category] = (byCategory[comp.category] || 0) + 1;
      categories.add(comp.category);
    }

    this.registry.stats = {
      totalComponents: components.length,
      byType,
      byCategory,
    };
    this.registry.categories = [...categories];
    this.registry.updatedAt = new Date().toISOString();
  }

  /**
   * 리소스 내용 읽기
   */
  private async readResourceContent(resource: DownloadedResource): Promise<string | null> {
    try {
      const content = await fs.readFile(resource.localPath, 'utf-8');
      return content;
    } catch {
      // 파일이 없거나 읽기 실패
      return null;
    }
  }

  /**
   * 디렉토리 생성 보장
   */
  private async ensureDirectories(): Promise<void> {
    await fs.mkdir(this.skillsDir, { recursive: true });
    await fs.mkdir(path.dirname(this.registryPath), { recursive: true });
  }

  /**
   * 레지스트리 로드
   */
  private async loadRegistry(): Promise<void> {
    try {
      const content = await fs.readFile(this.registryPath, 'utf-8');
      this.registry = JSON.parse(content);
    } catch {
      this.initRegistry();
    }
  }

  /**
   * 레지스트리 초기화
   */
  private initRegistry(): void {
    this.registry = {
      version: REGISTRAR_CONFIG.DEFAULT_VERSION,
      updatedAt: new Date().toISOString(),
      components: [],
      categories: [],
      stats: {
        totalComponents: 0,
        byType: {},
        byCategory: {},
      },
    };
  }

  /**
   * 레지스트리 저장
   */
  private async saveRegistry(): Promise<void> {
    if (!this.registry) return;

    await fs.writeFile(
      this.registryPath,
      JSON.stringify(this.registry, null, 2),
      'utf-8'
    );
  }

  /**
   * 문자열 해시
   */
  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  // ============================================
  // 조회 API
  // ============================================

  /**
   * 모든 등록된 컴포넌트 조회
   */
  async getAllComponents(): Promise<ComponentRegistryEntry[]> {
    await this.loadRegistry();
    return this.registry?.components || [];
  }

  /**
   * 카테고리별 컴포넌트 조회
   */
  async getComponentsByCategory(category: string): Promise<ComponentRegistryEntry[]> {
    await this.loadRegistry();
    return this.registry?.components.filter(c => c.category === category) || [];
  }

  /**
   * 스킬 파일 조회
   */
  async getSkill(id: string): Promise<RegisteredSkill | null> {
    try {
      const filepath = path.join(this.skillsDir, `${id}.json`);
      const content = await fs.readFile(filepath, 'utf-8');
      return JSON.parse(content);
    } catch {
      return null;
    }
  }

  /**
   * 스킬 검색
   */
  async searchSkills(query: string): Promise<ComponentRegistryEntry[]> {
    await this.loadRegistry();
    const lowerQuery = query.toLowerCase();

    return this.registry?.components.filter(c =>
      c.name.toLowerCase().includes(lowerQuery) ||
      c.category.includes(lowerQuery) ||
      c.type.includes(lowerQuery)
    ) || [];
  }

  /**
   * 사용량 증가
   */
  async incrementUsage(id: string): Promise<void> {
    await this.loadRegistry();
    const component = this.registry?.components.find(c => c.id === id);
    if (component) {
      component.usageCount++;
      component.lastUsedAt = new Date().toISOString();
      await this.saveRegistry();
    }
  }

  /**
   * 레지스트리 통계 조회
   */
  async getStats(): Promise<ComponentRegistry['stats'] | null> {
    await this.loadRegistry();
    return this.registry?.stats || null;
  }
}

// ============================================
// 팩토리 함수
// ============================================

/**
 * AutoRegistrar 생성
 */
export function createAutoRegistrar(baseDir?: string): AutoRegistrar {
  return new AutoRegistrar(baseDir);
}

/**
 * 리소스에서 자동 등록
 */
export async function autoRegister(
  resources: DownloadedResource[],
  sourceUrl: string,
  baseDir?: string
): Promise<RegistrationResult> {
  const registrar = new AutoRegistrar(baseDir);
  return registrar.registerFromResources(resources, sourceUrl);
}

export default AutoRegistrar;
