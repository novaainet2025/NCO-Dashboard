/**
 * Event-Based Auto Registrar
 * NCO AI 합의 기반 설계 - 이벤트 기반 파이프라인
 *
 * 기능:
 * 1. 다운로드 완료 이벤트 감지
 * 2. 스킬/컴포넌트 자동 추출 및 등록
 * 3. SSE를 통한 실시간 진행 상태 스트리밍
 * 4. Fingerprint 기반 중복 방지
 * 5. AI 메타데이터 자동 생성
 */

import { EventEmitter } from 'events';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';
import { SkillExtractor, type ExtractedSkill } from './skill-extractor';
import type { DownloadResult } from './types';
import {
  broadcastRegistrationStarted,
  broadcastRegistrationProgress,
  broadcastSkillRegistered,
  broadcastRegistrationComplete,
  broadcastRegistrationError,
} from './sse-manager';

// ============================================
// 타입 정의
// ============================================

export type RegistrationStage =
  | 'idle'
  | 'extracting'      // 스킬/컴포넌트 추출 중
  | 'analyzing'       // 분석 중 (중복 체크, 메타데이터 생성)
  | 'deduplicating'   // 중복 제거 중
  | 'registering'     // 등록 중
  | 'generating_thumbnail' // 썸네일 생성 중
  | 'complete'
  | 'error';

export interface RegistrationProgress {
  taskId: string;
  stage: RegistrationStage;
  percentage: number;
  currentItem?: string;
  totalItems: number;
  processedItems: number;
  skippedDuplicates: number;
  errors: string[];
  startedAt: Date;
  estimatedTimeRemaining?: number;
}

export interface ComponentFingerprint {
  contentHash: string;      // HTML 내용 해시
  structureHash: string;    // DOM 구조 해시 (태그만)
  styleHash: string;        // CSS 스타일 해시
  semanticHash: string;     // 의미적 해시 (클래스 이름 패턴)
  combined: string;         // 복합 해시
}

export interface EnhancedSkill extends ExtractedSkill {
  id: string;
  fingerprint: ComponentFingerprint;
  aiMetadata?: AIGeneratedMetadata;
  thumbnail?: string;       // Base64 썸네일
  sourceUrl: string;
  registeredAt: string;
  category: string;
  tags: string[];
  usageCount: number;
  similarSkills?: string[]; // 유사 스킬 ID 목록
}

export interface AIGeneratedMetadata {
  name: string;
  description: string;
  tags: string[];
  category: string;
  confidence: number;
  suggestedUseCases: string[];
}

export interface RegistrationResult {
  success: boolean;
  taskId: string;
  skillsRegistered: number;
  componentsRegistered: number;
  skippedDuplicates: number;
  errors: string[];
  skills: EnhancedSkill[];
  duration: number;
}

export interface RegistrationEvent {
  type: 'progress' | 'skill_registered' | 'duplicate_found' | 'error' | 'complete';
  taskId: string;
  timestamp: Date;
  data: RegistrationProgress | EnhancedSkill | { error: string } | RegistrationResult;
}

// ============================================
// 설정 상수
// ============================================

const CONFIG = {
  SKILLS_DIR: '.nco-workspace/skills/installed',
  COMPONENTS_REGISTRY: '.nco-workspace/components/registry.json',
  FINGERPRINTS_DB: '.nco-workspace/components/fingerprints.json',
  MIN_REUSABILITY_SCORE: 60,
  MAX_SKILLS_PER_PAGE: 20,
  SIMILARITY_THRESHOLD: 0.85,   // 85% 이상 유사하면 중복으로 간주
  DEFAULT_VERSION: '1.0.0',
} as const;

// ============================================
// FingerprintGenerator 클래스
// ============================================

export class FingerprintGenerator {
  /**
   * 컴포넌트 Fingerprint 생성
   */
  generate(html: string, css: string): ComponentFingerprint {
    const contentHash = this.hashContent(html);
    const structureHash = this.hashStructure(html);
    const styleHash = this.hashStyle(css);
    const semanticHash = this.hashSemantic(html);

    const combined = this.hashCombined([contentHash, structureHash, styleHash, semanticHash]);

    return {
      contentHash,
      structureHash,
      styleHash,
      semanticHash,
      combined,
    };
  }

  /**
   * HTML 내용 해시
   */
  private hashContent(html: string): string {
    const normalized = html.replace(/\s+/g, ' ').trim().toLowerCase();
    return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 16);
  }

  /**
   * DOM 구조 해시 (태그만 추출)
   */
  private hashStructure(html: string): string {
    // 태그 이름만 추출하여 구조 해시 생성
    const tagPattern = /<\/?([a-z][a-z0-9]*)[^>]*>/gi;
    const tags: string[] = [];
    let match;
    while ((match = tagPattern.exec(html)) !== null) {
      tags.push(match[1].toLowerCase());
    }
    return crypto.createHash('sha256').update(tags.join(',')).digest('hex').slice(0, 16);
  }

  /**
   * CSS 스타일 해시
   */
  private hashStyle(css: string): string {
    // 속성 이름만 추출
    const propPattern = /([a-z-]+)\s*:/gi;
    const props: string[] = [];
    let match;
    while ((match = propPattern.exec(css)) !== null) {
      props.push(match[1].toLowerCase());
    }
    props.sort();
    return crypto.createHash('sha256').update(props.join(',')).digest('hex').slice(0, 16);
  }

  /**
   * 의미적 해시 (클래스 이름 패턴)
   */
  private hashSemantic(html: string): string {
    // 클래스 이름 추출 및 정규화
    const classPattern = /class="([^"]+)"/gi;
    const classes = new Set<string>();
    let match;
    while ((match = classPattern.exec(html)) !== null) {
      const classList = match[1].split(/\s+/);
      classList.forEach(c => {
        // 의미 있는 클래스 이름 패턴만 추출
        const normalized = c.replace(/[-_\d]+/g, '-').toLowerCase();
        if (normalized.length > 2) {
          classes.add(normalized);
        }
      });
    }
    const sorted = [...classes].sort();
    return crypto.createHash('sha256').update(sorted.join(',')).digest('hex').slice(0, 16);
  }

  /**
   * 복합 해시
   */
  private hashCombined(hashes: string[]): string {
    return crypto.createHash('sha256').update(hashes.join(':')).digest('hex').slice(0, 24);
  }

  /**
   * 두 Fingerprint 유사도 계산 (0-1)
   */
  calculateSimilarity(fp1: ComponentFingerprint, fp2: ComponentFingerprint): number {
    let similarity = 0;

    // 정확히 일치하는 해시 수 계산 (가중치 적용)
    if (fp1.contentHash === fp2.contentHash) similarity += 0.4;
    if (fp1.structureHash === fp2.structureHash) similarity += 0.3;
    if (fp1.styleHash === fp2.styleHash) similarity += 0.15;
    if (fp1.semanticHash === fp2.semanticHash) similarity += 0.15;

    return similarity;
  }
}

// ============================================
// EventBasedAutoRegistrar 클래스
// ============================================

export class EventBasedAutoRegistrar extends EventEmitter {
  private baseDir: string;
  private skillsDir: string;
  private registryPath: string;
  private fingerprintsPath: string;
  private fingerprintGenerator: FingerprintGenerator;
  private fingerprintsDb: Map<string, { fingerprint: ComponentFingerprint; skillId: string }>;
  private isProcessing: boolean = false;
  private currentTaskId: string | null = null;

  constructor(baseDir: string = process.cwd()) {
    super();
    this.baseDir = baseDir;
    this.skillsDir = path.join(baseDir, CONFIG.SKILLS_DIR);
    this.registryPath = path.join(baseDir, CONFIG.COMPONENTS_REGISTRY);
    this.fingerprintsPath = path.join(baseDir, CONFIG.FINGERPRINTS_DB);
    this.fingerprintGenerator = new FingerprintGenerator();
    this.fingerprintsDb = new Map();
  }

  // ============================================
  // 메인 등록 메서드
  // ============================================

  /**
   * 다운로드 결과에서 스킬/컴포넌트 자동 등록
   */
  async registerFromDownload(result: DownloadResult): Promise<RegistrationResult> {
    const taskId = `reg-${result.taskId}-${Date.now()}`;
    this.currentTaskId = taskId;
    this.isProcessing = true;

    const startTime = Date.now();
    const registrationResult: RegistrationResult = {
      success: true,
      taskId,
      skillsRegistered: 0,
      componentsRegistered: 0,
      skippedDuplicates: 0,
      errors: [],
      skills: [],
      duration: 0,
    };

    try {
      // 초기화
      await this.ensureDirectories();
      await this.loadFingerprintsDb();

      // SSE: 등록 시작 알림
      broadcastRegistrationStarted(result.taskId, taskId);

      const htmlResources = result.resources.filter(r => r.type === 'html' && r.status === 'success');
      const cssResources = result.resources.filter(r => r.type === 'css' && r.status === 'success');
      const totalItems = htmlResources.length;

      // CSS 파일들을 합쳐서 실제 스타일 추출에 사용
      let combinedCSS = '';
      for (const cssResource of cssResources) {
        try {
          const cssContent = await fs.readFile(cssResource.localPath, 'utf-8');
          combinedCSS += `/* Source: ${cssResource.originalUrl} */\n${cssContent}\n\n`;
        } catch {
          // CSS 로드 실패는 무시
        }
      }

      // 1단계: 추출
      this.emitProgress(taskId, 'extracting', 0, totalItems, 0, 0);
      const allSkills: ExtractedSkill[] = [];

      for (let i = 0; i < htmlResources.length; i++) {
        const resource = htmlResources[i];
        this.emitProgress(taskId, 'extracting', Math.round((i / totalItems) * 30), totalItems, i, 0, resource.originalUrl);

        try {
          const html = await fs.readFile(resource.localPath, 'utf-8');
          const extractor = new SkillExtractor(html, resource.originalUrl);
          // CSS 설정하여 실제 스타일 추출
          if (combinedCSS) {
            extractor.setCSS(combinedCSS);
          }
          const skills = extractor.extractAll();

          // 점수 필터링
          const filtered = skills.filter(s => s.reusabilityScore >= CONFIG.MIN_REUSABILITY_SCORE)
            .slice(0, CONFIG.MAX_SKILLS_PER_PAGE);

          allSkills.push(...filtered.map(s => ({ ...s, sourceUrl: resource.originalUrl })));
        } catch (error) {
          registrationResult.errors.push(`Failed to extract from ${resource.originalUrl}: ${error}`);
        }
      }

      // 2단계: 분석 및 중복 제거
      this.emitProgress(taskId, 'analyzing', 30, allSkills.length, 0, 0);
      const uniqueSkills: ExtractedSkill[] = [];

      for (let i = 0; i < allSkills.length; i++) {
        const skill = allSkills[i];
        this.emitProgress(taskId, 'deduplicating', 30 + Math.round((i / allSkills.length) * 30), allSkills.length, i, registrationResult.skippedDuplicates, skill.name);

        const fingerprint = this.fingerprintGenerator.generate(skill.html, skill.css);
        const duplicate = this.findDuplicate(fingerprint);

        if (duplicate) {
          registrationResult.skippedDuplicates++;
          this.emit('event', {
            type: 'duplicate_found',
            taskId,
            timestamp: new Date(),
            data: { skill: skill.name, duplicateOf: duplicate },
          });
        } else {
          uniqueSkills.push({ ...skill, fingerprint } as ExtractedSkill & { fingerprint: ComponentFingerprint });
        }
      }

      // 3단계: 등록
      this.emitProgress(taskId, 'registering', 60, uniqueSkills.length, 0, registrationResult.skippedDuplicates);

      for (let i = 0; i < uniqueSkills.length; i++) {
        const skill = uniqueSkills[i] as ExtractedSkill & { fingerprint: ComponentFingerprint; sourceUrl: string };
        this.emitProgress(taskId, 'registering', 60 + Math.round((i / uniqueSkills.length) * 35), uniqueSkills.length, i, registrationResult.skippedDuplicates, skill.name);

        try {
          const enhancedSkill = await this.registerSkill(skill, skill.fingerprint, result.url);
          registrationResult.skills.push(enhancedSkill);
          registrationResult.skillsRegistered++;
          registrationResult.componentsRegistered++;

          this.emit('event', {
            type: 'skill_registered',
            taskId,
            timestamp: new Date(),
            data: enhancedSkill,
          });

          // SSE: 스킬 등록 알림
          broadcastSkillRegistered(taskId, {
            id: enhancedSkill.id,
            name: enhancedSkill.name,
            category: enhancedSkill.category,
            type: enhancedSkill.type,
            reusabilityScore: enhancedSkill.reusabilityScore,
          });
        } catch (error) {
          registrationResult.errors.push(`Failed to register ${skill.name}: ${error}`);
        }
      }

      // 4단계: 완료
      await this.saveFingerprintsDb();

      registrationResult.duration = Date.now() - startTime;
      this.emitProgress(taskId, 'complete', 100, uniqueSkills.length, uniqueSkills.length, registrationResult.skippedDuplicates);

      this.emit('event', {
        type: 'complete',
        taskId,
        timestamp: new Date(),
        data: registrationResult,
      });

      // SSE: 등록 완료 알림
      broadcastRegistrationComplete(taskId, {
        skillsRegistered: registrationResult.skillsRegistered,
        componentsRegistered: registrationResult.componentsRegistered,
        skippedDuplicates: registrationResult.skippedDuplicates,
        errors: registrationResult.errors,
        duration: registrationResult.duration,
      });

    } catch (error) {
      registrationResult.success = false;
      registrationResult.errors.push(`Registration failed: ${error}`);
      registrationResult.duration = Date.now() - startTime;

      this.emit('event', {
        type: 'error',
        taskId,
        timestamp: new Date(),
        data: { error: String(error) },
      });

      // SSE: 에러 알림
      broadcastRegistrationError(taskId, String(error));
    } finally {
      this.isProcessing = false;
      this.currentTaskId = null;
    }

    return registrationResult;
  }

  // ============================================
  // 내부 메서드
  // ============================================

  /**
   * 진행 상태 이벤트 발송 (EventEmitter + SSE 브로드캐스트)
   */
  private emitProgress(
    taskId: string,
    stage: RegistrationStage,
    percentage: number,
    totalItems: number,
    processedItems: number,
    skippedDuplicates: number,
    currentItem?: string
  ): void {
    const progress: RegistrationProgress = {
      taskId,
      stage,
      percentage,
      currentItem,
      totalItems,
      processedItems,
      skippedDuplicates,
      errors: [],
      startedAt: new Date(),
    };

    // EventEmitter 이벤트 발송
    this.emit('event', {
      type: 'progress',
      taskId,
      timestamp: new Date(),
      data: progress,
    });

    // SSE 브로드캐스트 (실시간 UI 업데이트)
    broadcastRegistrationProgress(taskId, {
      stage,
      percentage,
      currentItem,
      totalItems,
      processedItems,
      skippedDuplicates,
    });
  }

  /**
   * 중복 찾기
   */
  private findDuplicate(fingerprint: ComponentFingerprint): string | null {
    for (const [, entry] of this.fingerprintsDb) {
      const similarity = this.fingerprintGenerator.calculateSimilarity(fingerprint, entry.fingerprint);
      if (similarity >= CONFIG.SIMILARITY_THRESHOLD) {
        return entry.skillId;
      }
    }
    return null;
  }

  /**
   * 스킬 등록
   */
  private async registerSkill(
    skill: ExtractedSkill & { sourceUrl: string },
    fingerprint: ComponentFingerprint,
    baseSourceUrl: string
  ): Promise<EnhancedSkill> {
    const id = this.generateSkillId(skill, baseSourceUrl);
    const category = this.categorizeSkill(skill);
    const tags = this.generateTags(skill);

    const enhancedSkill: EnhancedSkill = {
      ...skill,
      id,
      fingerprint,
      sourceUrl: skill.sourceUrl || baseSourceUrl,
      registeredAt: new Date().toISOString(),
      category,
      tags,
      usageCount: 0,
    };

    // 스킬 파일 저장
    await this.saveSkillFile(enhancedSkill);

    // Fingerprint DB에 추가
    this.fingerprintsDb.set(id, { fingerprint, skillId: id });

    return enhancedSkill;
  }

  /**
   * 스킬 파일 저장
   */
  private async saveSkillFile(skill: EnhancedSkill): Promise<void> {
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
   * 스킬 ID 생성
   */
  private generateSkillId(skill: ExtractedSkill, sourceUrl: string): string {
    const timestamp = Date.now();
    const hash = crypto.createHash('md5').update(skill.html + sourceUrl).digest('hex').slice(0, 8);
    const safeName = skill.name.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 20);
    return `${safeName}-${hash}-${timestamp}`;
  }

  /**
   * 스킬 카테고리 분류
   */
  private categorizeSkill(skill: ExtractedSkill): string {
    const name = skill.name.toLowerCase();
    const html = skill.html.toLowerCase();

    const categories: [string, string[]][] = [
      ['navigation', ['nav', 'menu', 'header']],
      ['footer', ['footer']],
      ['hero', ['hero', 'banner', 'jumbotron']],
      ['cards', ['card', 'item', 'tile']],
      ['forms', ['form', 'input', 'contact']],
      ['buttons', ['button', 'btn', 'cta']],
      ['modals', ['modal', 'popup', 'dialog']],
      ['sliders', ['slider', 'carousel', 'swiper']],
      ['features', ['feature', 'benefit', 'service']],
      ['testimonials', ['testimonial', 'review', 'quote']],
      ['pricing', ['pricing', 'price', 'plan']],
      ['about', ['team', 'about', 'staff']],
      ['gallery', ['gallery', 'portfolio', 'showcase']],
    ];

    for (const [category, keywords] of categories) {
      if (keywords.some(kw => name.includes(kw) || html.includes(kw))) {
        return category;
      }
    }

    return 'other';
  }

  /**
   * 태그 생성
   */
  private generateTags(skill: ExtractedSkill): string[] {
    const tags: string[] = [skill.type];
    const html = skill.html.toLowerCase();

    // 의존성 기반 태그
    for (const dep of skill.dependencies) {
      if (dep.includes('swiper')) tags.push('swiper');
      if (dep.includes('gsap')) tags.push('animation');
      if (dep.includes('aos')) tags.push('scroll-animation');
      if (dep.includes('lottie')) tags.push('lottie');
    }

    // HTML 분석 기반 태그
    if (html.includes('data-aos')) tags.push('animated');
    if (html.includes('video') || html.includes('youtube')) tags.push('video');
    if (html.includes('form')) tags.push('interactive');
    if (html.includes('@media') || html.includes('responsive')) tags.push('responsive');
    if (html.includes('flex') || html.includes('grid')) tags.push('modern-layout');

    return [...new Set(tags)];
  }

  // ============================================
  // 파일 시스템 메서드
  // ============================================

  private async ensureDirectories(): Promise<void> {
    await fs.mkdir(this.skillsDir, { recursive: true });
    await fs.mkdir(path.dirname(this.registryPath), { recursive: true });
  }

  private async loadFingerprintsDb(): Promise<void> {
    try {
      const content = await fs.readFile(this.fingerprintsPath, 'utf-8');
      const data = JSON.parse(content);
      this.fingerprintsDb = new Map(Object.entries(data));
    } catch {
      this.fingerprintsDb = new Map();
    }
  }

  private async saveFingerprintsDb(): Promise<void> {
    const data = Object.fromEntries(this.fingerprintsDb);
    await fs.writeFile(this.fingerprintsPath, JSON.stringify(data, null, 2), 'utf-8');
  }

  // ============================================
  // 공개 API
  // ============================================

  /**
   * 현재 처리 중인지 확인
   */
  isCurrentlyProcessing(): boolean {
    return this.isProcessing;
  }

  /**
   * 현재 작업 ID 조회
   */
  getCurrentTaskId(): string | null {
    return this.currentTaskId;
  }

  /**
   * Fingerprint로 유사 스킬 검색
   */
  async findSimilarSkills(html: string, css: string, threshold: number = 0.7): Promise<string[]> {
    await this.loadFingerprintsDb();
    const fingerprint = this.fingerprintGenerator.generate(html, css);
    const similar: string[] = [];

    for (const [skillId, entry] of this.fingerprintsDb) {
      const similarity = this.fingerprintGenerator.calculateSimilarity(fingerprint, entry.fingerprint);
      if (similarity >= threshold) {
        similar.push(skillId);
      }
    }

    return similar;
  }

  /**
   * 통계 조회
   */
  async getStats(): Promise<{
    totalSkills: number;
    byCategory: Record<string, number>;
  }> {
    await this.loadFingerprintsDb();
    return {
      totalSkills: this.fingerprintsDb.size,
      byCategory: {}, // TODO: 레지스트리에서 카테고리별 통계 계산
    };
  }
}

// ============================================
// 싱글톤 인스턴스
// ============================================

let registrarInstance: EventBasedAutoRegistrar | null = null;

export function getEventBasedRegistrar(baseDir?: string): EventBasedAutoRegistrar {
  if (!registrarInstance) {
    registrarInstance = new EventBasedAutoRegistrar(baseDir);
  }
  return registrarInstance;
}

/**
 * 다운로드 결과에서 자동 등록 (편의 함수)
 */
export async function autoRegisterFromDownload(
  result: DownloadResult,
  baseDir?: string
): Promise<RegistrationResult> {
  const registrar = getEventBasedRegistrar(baseDir);
  return registrar.registerFromDownload(result);
}

export default EventBasedAutoRegistrar;
