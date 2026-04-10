/**
import { Component } from 'lucide-react';

 * Component System Types
 * 
 * Next.js 컴포넌트 저장/관리 시스템을 위한 타입 정의
 */

// 컴포넌트 저장 위치
export type ComponentStorageLocation = 'local' | 'nextjs';

// 컴포넌트 메타데이터
export interface ComponentMeta {
  id: string;
  name: string;
  description: string;
  category: 'ui' | 'layout' | 'form' | 'navigation' | 'data' | 'custom';
  tags: string[];
  createdAt: string;
  updatedAt: string;
  version: string;
  author?: string;
  sourceUrl?: string;  // 원본 웹사이트 URL
  taskId?: string;     // Web Downloader task ID
  storage?: ComponentStorageLocation; // 저장 위치 (local = 다운로드 폴더, nextjs = Next.js 프로젝트)
  nextjsPath?: string; // Next.js 프로젝트 내 경로
  localPath?: string;  // 로컬 파일 경로
}

// 컴포넌트 코드 구조
export interface ComponentCode {
  tsx: string;         // React TSX 코드
  styles?: string;     // 별도 CSS/Tailwind 스타일
  types?: string;      // TypeScript 타입 정의
  props?: ComponentProp[];
}

// 컴포넌트 속성 정의
export interface ComponentProp {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
}

// 저장된 컴포넌트 (원본)
export interface StoredComponent extends ComponentMeta {
  code: ComponentCode;
  preview: string;     // Base64 스크린샷 또는 SVG
  resources: ResourceReference[];
}

// 리소스 참조
export interface ResourceReference {
  id: string;
  type: 'style' | 'script' | 'asset';
  path: string;
  hash: string;
}

// 공유 리소스 (중복 방지)
export interface SharedResource {
  id: string;
  type: 'style' | 'script' | 'asset';
  hash: string;        // 내용 해시 (중복 체크용)
  path: string;
  originalUrl?: string;
  size: number;
  mimeType: string;
  usedBy: string[];    // 사용하는 컴포넌트 ID 목록
  createdAt: string;
}

// 컴포넌트 인스턴스
export interface ComponentInstance {
  id: string;
  componentId: string; // 원본 컴포넌트 참조
  name: string;        // 인스턴스 이름
  position: {
    x: number;
    y: number;
  };
  size?: {
    width: number;
    height: number;
  };
  overrides: InstanceOverride[];  // 인스턴스별 수정 사항
  createdAt: string;
  updatedAt: string;
  detached?: boolean;  // 원본에서 분리된 인스턴스
  pageId?: string;     // 페이지 ID (multi-page 지원)
}

// 인스턴스 오버라이드 (원본과 다른 부분)
export interface InstanceOverride {
  type: 'prop' | 'style' | 'content';
  path: string;        // 수정된 속성 경로
  originalValue: unknown;
  newValue: unknown;
  selector?: string;   // CSS 선택자
  property?: string;   // CSS 속성명
  value?: string;      // CSS 속성값
}

// 컴포넌트 레지스트리
export interface ComponentRegistry {
  version: string;
  lastUpdated: string;
  components: StoredComponent[];
  resources: {
    styles: SharedResource[];
    scripts: SharedResource[];
    assets: SharedResource[];
  };
  instances: ComponentInstance[];
}

// API 요청/응답 타입
export interface CreateComponentRequest {
  name: string;
  description?: string;
  category?: ComponentMeta['category'];
  tags?: string[];
  html: string;
  css?: string;
  sourceUrl?: string;
  taskId?: string;
}

export interface CreateComponentResponse {
  success: boolean;
  component?: StoredComponent;
  error?: string;
}

export interface CreateInstanceRequest {
  componentId: string;
  name?: string;
  position: { x: number; y: number };
}

export interface CreateInstanceResponse {
  success: boolean;
  instance?: ComponentInstance;
  error?: string;
}

// 에디터 상태
export interface EditorState {
  selectedElement: string | null;
  selectedComponent: string | null;
  selectedInstance: string | null;
  mode: 'select' | 'move' | 'resize' | 'edit';
  zoom: number;
  panOffset: { x: number; y: number };
  showGrid: boolean;
  showGuides: boolean;
}

// 드래그 앤 드롭 상태
export interface DragState {
  isDragging: boolean;
  dragType: 'component' | 'instance' | 'element' | null;
  dragData: any;
  dropTarget: string | null;
  dropPosition: { x: number; y: number } | null;
}

// Tailwind 변환 결과
export interface TailwindConversionResult {
  className: string;
  unconverted: string[];  // 변환 불가능한 CSS
  warnings: string[];
}

// shadcn/ui 매핑
export interface ShadcnMapping {
  componentType: string;
  shadcnComponent: string;
  propsMapping: Record<string, string>;
  needsWrapper: boolean;
}
