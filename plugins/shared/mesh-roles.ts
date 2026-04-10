/**
 * NCO Mesh Network - Cognitive Role Definitions
 *
 * Single Source of Truth for 8 cognitive roles across 4 layers.
 * Based on multi-agent system research:
 *   Layer 1: Management & Strategy  (Commander, Architect)
 *   Layer 2: Information & Analysis (Researcher, Analyst)
 *   Layer 3: Execution & Generation (Engineer, Designer)
 *   Layer 4: Quality & Verification (Reviewer, Validator)
 */

// ============================================================================
// Types
// ============================================================================

export type CognitiveLayer = 'management' | 'information' | 'execution' | 'quality';

export type MeshRole =
  | 'commander'
  | 'architect'
  | 'researcher'
  | 'analyst'
  | 'engineer'
  | 'designer'
  | 'reviewer'
  | 'validator';

export type LegacyRole = 'commander' | 'vice' | 'worker';

export interface RoleDefinition {
  role: MeshRole;
  layer: CognitiveLayer;
  layerOrder: number;
  icon: string;
  displayName: string;
  displayNameKo: string;
  shortName: string; // 3-char abbreviation for statusline
  description: string;
  descriptionKo: string;
  canDelegateTo: MeshRole[];
  permissions: {
    canDelegate: boolean;
    canSupervise: boolean;
    canExecute: boolean;
    canVerify: boolean;
  };
  capabilities?: string[]; // Role-specific capabilities
}

// ============================================================================
// All Roles
// ============================================================================

export const ALL_MESH_ROLES: MeshRole[] = [
  'commander', 'architect',
  'researcher', 'analyst',
  'engineer', 'designer',
  'reviewer', 'validator',
];

// ============================================================================
// Role Definitions
// ============================================================================

export const ROLE_DEFINITIONS: Record<MeshRole, RoleDefinition> = {
  // Layer 1: Management & Strategy
  commander: {
    role: 'commander',
    layer: 'management',
    layerOrder: 1,
    icon: '★',
    displayName: 'Commander',
    displayNameKo: '지휘관',
    shortName: 'cmd',
    description: 'Goal setting, resource allocation, conflict mediation, global state management',
    descriptionKo: '목표 설정, 자원 배분, 갈등 중재, 전역 상태 관리',
    canDelegateTo: ['architect', 'researcher', 'analyst', 'engineer', 'designer', 'reviewer', 'validator'],
    permissions: { canDelegate: true, canSupervise: true, canExecute: true, canVerify: true },
  },
  architect: {
    role: 'architect',
    layer: 'management',
    layerOrder: 1,
    icon: '📐',
    displayName: 'Architect',
    displayNameKo: '아키텍트',
    shortName: 'arc',
    description: 'Technical blueprints, step-by-step plans, system design specifications',
    descriptionKo: '기술 청사진, 단계별 계획, 시스템 설계 명세',
    canDelegateTo: ['researcher', 'analyst', 'engineer', 'designer', 'reviewer', 'validator'],
    permissions: { canDelegate: true, canSupervise: true, canExecute: false, canVerify: false },
  },

  // Layer 2: Information & Analysis
  researcher: {
    role: 'researcher',
    layer: 'information',
    layerOrder: 2,
    icon: '🔍',
    displayName: 'Researcher',
    displayNameKo: '리서처',
    shortName: 'res',
    description: 'RAG, real-time search, source provenance tracking, cross-verification',
    descriptionKo: 'RAG, 실시간 검색, 출처 추적, 교차 검증',
    canDelegateTo: ['engineer', 'designer'],
    permissions: { canDelegate: true, canSupervise: false, canExecute: false, canVerify: false },
  },
  analyst: {
    role: 'analyst',
    layer: 'information',
    layerOrder: 2,
    icon: '📊',
    displayName: 'Analyst',
    displayNameKo: '분석가',
    shortName: 'anl',
    description: 'Pattern discovery, statistical insights, causal reasoning, structured reports',
    descriptionKo: '패턴 발견, 통계 분석, 인과 추론, 구조화 보고서',
    canDelegateTo: ['engineer', 'designer'],
    permissions: { canDelegate: true, canSupervise: false, canExecute: false, canVerify: false },
  },

  // Layer 3: Execution & Generation
  engineer: {
    role: 'engineer',
    layer: 'execution',
    layerOrder: 3,
    icon: '⚙',
    displayName: 'Engineer',
    displayNameKo: '엔지니어',
    shortName: 'eng',
    description: 'Code writing, content creation, tool usage, constraint compliance',
    descriptionKo: '코드 작성, 콘텐츠 생성, 도구 사용, 제약 조건 준수',
    canDelegateTo: [],
    permissions: { canDelegate: false, canSupervise: false, canExecute: true, canVerify: false },
    capabilities: ['code-generation', 'testing', 'api-implementation', 'bug-fixing', 'refactoring', 'cli-tools'],
  },
  designer: {
    role: 'designer',
    layer: 'execution',
    layerOrder: 3,
    icon: '🎨',
    displayName: 'Designer',
    displayNameKo: '디자이너',
    shortName: 'dsg',
    description: 'UX/UI, visual elements, information hierarchy, tone & readability',
    descriptionKo: 'UX/UI, 시각 요소, 정보 계층, 톤 & 가독성',
    canDelegateTo: [],
    permissions: { canDelegate: false, canSupervise: false, canExecute: true, canVerify: false },
    capabilities: ['ui-design', 'styling', 'component-design', 'responsive-design', 'visual-hierarchy', 'accessibility'],
  },

  // Layer 4: Quality & Verification
  reviewer: {
    role: 'reviewer',
    layer: 'quality',
    layerOrder: 4,
    icon: '📝',
    displayName: 'Reviewer',
    displayNameKo: '비평가',
    shortName: 'rev',
    description: 'Logic gaps, risk assessment, rubric-based scoring, multi-persona review',
    descriptionKo: '논리 검증, 리스크 평가, 루브릭 기반 채점, 다각도 검토',
    canDelegateTo: ['engineer', 'designer'],
    permissions: { canDelegate: true, canSupervise: false, canExecute: false, canVerify: true },
  },
  validator: {
    role: 'validator',
    layer: 'quality',
    layerOrder: 4,
    icon: '✅',
    displayName: 'Validator',
    displayNameKo: '검증자',
    shortName: 'val',
    description: 'Functional testing, fact-checking, pass/fail verdicts, guardrails',
    descriptionKo: '기능 테스트, 사실 확인, 합격/불합격 판정, 가드레일',
    canDelegateTo: ['engineer', 'designer'],
    permissions: { canDelegate: true, canSupervise: false, canExecute: false, canVerify: true },
  },
};

// ============================================================================
// Cognitive Layer Definitions
// ============================================================================

export const COGNITIVE_LAYERS: Record<CognitiveLayer, {
  order: number;
  label: string;
  labelKo: string;
  roles: MeshRole[];
  canDelegateTo: CognitiveLayer[];
}> = {
  management: {
    order: 1,
    label: 'Management & Strategy',
    labelKo: '관리 & 전략',
    roles: ['commander', 'architect'],
    canDelegateTo: ['information', 'execution', 'quality'],
  },
  information: {
    order: 2,
    label: 'Information & Analysis',
    labelKo: '정보 & 분석',
    roles: ['researcher', 'analyst'],
    canDelegateTo: ['execution'],
  },
  execution: {
    order: 3,
    label: 'Execution & Generation',
    labelKo: '실행 & 생성',
    roles: ['engineer', 'designer'],
    canDelegateTo: [],
  },
  quality: {
    order: 4,
    label: 'Quality & Verification',
    labelKo: '품질 & 검증',
    roles: ['reviewer', 'validator'],
    canDelegateTo: ['execution'],
  },
};

// ============================================================================
// Legacy Compatibility
// ============================================================================

export const ROLE_TO_LEGACY: Record<MeshRole, LegacyRole> = {
  commander: 'commander',
  architect: 'vice',
  researcher: 'vice',
  analyst: 'vice',
  engineer: 'worker',
  designer: 'worker',
  reviewer: 'vice',
  validator: 'worker',
};

export function toLegacyRole(role: MeshRole): LegacyRole {
  return ROLE_TO_LEGACY[role] || 'worker';
}

// ============================================================================
// Provider Default Roles
// ============================================================================

export const DEFAULT_PROVIDER_ROLES: Record<string, MeshRole> = {
  'claude-code': 'commander',
  'opencode': 'architect',
  'gemini': 'designer',
  'gemini-api': 'analyst',
  'codex': 'engineer',
  'aider': 'engineer',
  'cursor-agent': 'reviewer',
  'copilot': 'researcher',
  'ollama': 'validator',
};

// ============================================================================
// Validation
// ============================================================================

export function isValidRole(role: string): role is MeshRole {
  return ALL_MESH_ROLES.includes(role as MeshRole);
}

export function canDelegate(fromRole: string, toRole: string): boolean {
  const from = ROLE_DEFINITIONS[fromRole as MeshRole];
  if (!from) return false;
  return from.canDelegateTo.includes(toRole as MeshRole);
}

export function getRoleIcon(role: string): string {
  const def = ROLE_DEFINITIONS[role as MeshRole];
  if (def) return def.icon;
  // Legacy fallback
  if (role === 'vice') return '☆';
  if (role === 'worker') return '●';
  return '○';
}

export function getLayerForRole(role: string): CognitiveLayer {
  const def = ROLE_DEFINITIONS[role as MeshRole];
  return def?.layer || 'execution';
}

/**
 * Auto-route task to appropriate execution layer role based on keywords
 */
export function routeToExecutionRole(taskDescription: string): MeshRole | null {
  const desc = taskDescription.toLowerCase();

  // Engineer keywords
  const engineerKeywords = [
    'implement', 'code', 'api', 'function', 'test', 'fix', 'bug',
    'refactor', 'migrate', 'build', 'compile', 'debug', 'cli',
    'backend', 'database', 'algorithm', 'logic', 'script'
  ];

  // Designer keywords
  const designerKeywords = [
    'design', 'ui', 'ux', 'style', 'css', 'layout', 'component',
    'visual', 'color', 'typography', 'responsive', 'accessibility',
    'frontend', 'interface', 'mockup', 'prototype', 'figma'
  ];

  const engineerScore = engineerKeywords.filter(kw => desc.includes(kw)).length;
  const designerScore = designerKeywords.filter(kw => desc.includes(kw)).length;

  if (engineerScore > designerScore) return 'engineer';
  if (designerScore > engineerScore) return 'designer';
  return null; // Ambiguous - let delegator decide
}

/**
 * Check if a role can execute a specific capability
 */
export function hasCapability(role: string, capability: string): boolean {
  const def = ROLE_DEFINITIONS[role as MeshRole];
  return def?.capabilities?.includes(capability) ?? false;
}
