/**
 * NCO Mesh Network - Frontend Role Type Definitions
 *
 * Mirror of plugins/shared/mesh-roles.ts for React components.
 * Provides layer colors, labels, and UI configuration.
 */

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

export const ALL_MESH_ROLES: MeshRole[] = [
  'commander', 'architect',
  'researcher', 'analyst',
  'engineer', 'designer',
  'reviewer', 'validator',
];

export const COGNITIVE_LAYER_CONFIG: Record<CognitiveLayer, {
  label: string;
  labelKo: string;
  color: string;
  bgClass: string;
  textClass: string;
  order: number;
  roles: MeshRole[];
}> = {
  management: {
    label: 'Management & Strategy',
    labelKo: '관리 & 전략',
    color: '#f59e0b',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-400',
    order: 1,
    roles: ['commander', 'architect'],
  },
  information: {
    label: 'Information & Analysis',
    labelKo: '정보 & 분석',
    color: '#3b82f6',
    bgClass: 'bg-blue-500/10',
    textClass: 'text-blue-400',
    order: 2,
    roles: ['researcher', 'analyst'],
  },
  execution: {
    label: 'Execution & Generation',
    labelKo: '실행 & 생성',
    color: '#10b981',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-400',
    order: 3,
    roles: ['engineer', 'designer'],
  },
  quality: {
    label: 'Quality & Verification',
    labelKo: '품질 & 검증',
    color: '#8b5cf6',
    bgClass: 'bg-violet-500/10',
    textClass: 'text-violet-400',
    order: 4,
    roles: ['reviewer', 'validator'],
  },
};

export const MESH_ROLE_CONFIG: Record<MeshRole, {
  label: string;
  labelKo: string;
  icon: string;
  shortName: string;
  layer: CognitiveLayer;
  color: string;
}> = {
  commander:  { label: 'Commander',  labelKo: '지휘관',     icon: '★',  shortName: 'cmd', layer: 'management',  color: '#f59e0b' },
  architect:  { label: 'Architect',  labelKo: '아키텍트',   icon: '📐', shortName: 'arc', layer: 'management',  color: '#d97706' },
  researcher: { label: 'Researcher', labelKo: '리서처',     icon: '🔍', shortName: 'res', layer: 'information', color: '#3b82f6' },
  analyst:    { label: 'Analyst',    labelKo: '분석가',     icon: '📊', shortName: 'anl', layer: 'information', color: '#2563eb' },
  engineer:   { label: 'Engineer',   labelKo: '엔지니어',   icon: '⚙',  shortName: 'eng', layer: 'execution',   color: '#10b981' },
  designer:   { label: 'Designer',   labelKo: '디자이너',   icon: '🎨', shortName: 'dsg', layer: 'execution',   color: '#059669' },
  reviewer:   { label: 'Reviewer',   labelKo: '비평가',     icon: '📝', shortName: 'rev', layer: 'quality',     color: '#8b5cf6' },
  validator:  { label: 'Validator',  labelKo: '검증자',     icon: '✅', shortName: 'val', layer: 'quality',     color: '#7c3aed' },
};

export const AI_PROVIDER_DEFAULT_ROLE: Record<string, MeshRole> = {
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

export function getRoleConfig(role: string) {
  return MESH_ROLE_CONFIG[role as MeshRole] ?? null;
}

export function getLayerConfig(layer: string) {
  return COGNITIVE_LAYER_CONFIG[layer as CognitiveLayer] ?? null;
}
