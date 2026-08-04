export const PROVIDER_CONTROL_SCHEMA = 'nova-provider-control/v1' as const;
export const PROVIDER_CONTROL_SOURCE = 'nco-direct/unverified-by-ax' as const;

export type ProviderRuntimeScope = 'host' | 'wsl' | 'local';
export type ProviderHealthStatus = 'ready' | 'busy' | 'quota' | 'auth' | 'unavailable' | 'local-ready' | 'unknown';

export interface ProviderControlProvider {
  id: string;
  name: string;
  enabled: boolean;
  runtimeScope: ProviderRuntimeScope;
  desiredInstallState: 'installed' | 'absent' | 'managed';
  install: { status: 'installed' | 'missing' | 'unknown'; version?: string };
  auth: { status: 'ready' | 'required' | 'expired' | 'unknown' | 'not-required'; profileCount: number };
  health: { status: ProviderHealthStatus; reason?: string; observedAt?: string };
  usage: { kind: 'quota' | 'credit' | 'activity' | 'local' | 'unknown'; dayTasks?: number; weekTasks?: number; resetsAt?: string };
  workflow: { running: number; queued: number; lastTaskAt?: string };
}

export interface ProviderControlSnapshot {
  schema: typeof PROVIDER_CONTROL_SCHEMA;
  authority: 'nco';
  revision: string;
  generatedAt: string;
  providers: ProviderControlProvider[];
}

export interface ProviderAssignmentCandidate {
  id: string;
  eligible: boolean;
  reasons: string[];
}

export interface ProviderAssignmentSnapshot {
  assignmentId: string;
  scopeType: 'organization' | 'team';
  scopeId: string;
  registryRevision: string;
  status: 'assigned' | 'unassigned';
  primaryProviderId: string | null;
  providerIds: string[];
  policyFingerprint: string;
  reason: string;
  candidates: ProviderAssignmentCandidate[];
  createdAt: string;
  validUntil: string;
}

export type ProviderControlResult = {
  status: 'ready' | 'stale' | 'unsupported' | 'unauthorized' | 'unavailable' | 'invalid';
  source: typeof PROVIDER_CONTROL_SOURCE;
  snapshot?: ProviderControlSnapshot;
  httpStatus?: number;
  message?: string;
};

export type ProviderAssignmentResult = {
  status: 'assigned' | 'unassigned' | 'stale' | 'scope-not-found' | 'unsupported' | 'unauthorized' | 'unavailable' | 'invalid';
  source: typeof PROVIDER_CONTROL_SOURCE;
  assignment?: ProviderAssignmentSnapshot;
  httpStatus?: number;
  message?: string;
};

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export function providerControlSelectionId(node: {
  id: string;
  nodeType?: string;
  groupKind?: string;
  groupKey?: string | null;
}): string {
  if (node.nodeType === 'group-badge' && node.groupKind === 'org' && node.groupKey) {
    return node.groupKey.startsWith('org:') ? node.groupKey : `org:${node.groupKey}`;
  }
  return node.id;
}

const SENSITIVE_VALUE = /(?:\bBearer\s+[A-Za-z0-9._~+/=-]+|\b(?:sk|ghp|glpat|xox[baprs])[-_][A-Za-z0-9_-]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:api[-_ ]?key|secret|token|password)\s*[:=]\s*\S+)/i;
const ABSOLUTE_PATH = /^(?:\/(?:Users|home|mnt|var|private|opt|etc)\/|[A-Za-z]:\\)/;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const PROVIDER_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;
const CANONICAL_REASON = /^[a-z0-9][a-z0-9_:,.-]{0,179}$/;

function sensitiveKey(key: string): boolean {
  const normalized = key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return normalized === 'key'
    || normalized.includes('token')
    || normalized.includes('secret')
    || normalized.includes('credential')
    || normalized.includes('password')
    || normalized.includes('passphrase')
    || normalized.includes('cookie')
    || normalized.includes('authorization')
    || normalized.includes('privatekey')
    || normalized.includes('apikey')
    || normalized.includes('keychain');
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label}_must_be_object`);
  return value as Record<string, unknown>;
}

function stringValue(value: unknown, label: string, max = 240): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > max) throw new Error(`${label}_must_be_string`);
  if (SENSITIVE_VALUE.test(value) || ABSOLUTE_PATH.test(value)) throw new Error(`${label}_contains_sensitive_value`);
  return value;
}

function optionalString(value: unknown, label: string, max = 240): string | undefined {
  if (value == null) return undefined;
  return stringValue(value, label, max);
}

function booleanValue(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${label}_must_be_boolean`);
  return value;
}

function boundedInteger(value: unknown, label: string): number {
  if (!Number.isInteger(value) || (value as number) < 0 || (value as number) > 1_000_000_000) {
    throw new Error(`${label}_must_be_non_negative_integer`);
  }
  return value as number;
}

function enumValue<T extends string>(value: unknown, label: string, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) throw new Error(`${label}_invalid`);
  return value as T;
}

function isoValue(value: unknown, label: string): string {
  const text = stringValue(value, label, 64);
  if (!ISO_UTC.test(text) || !Number.isFinite(Date.parse(text))) throw new Error(`${label}_invalid_iso`);
  return text;
}

function optionalIso(value: unknown, label: string): string | undefined {
  if (value == null) return undefined;
  return isoValue(value, label);
}

function rejectSensitiveMaterial(value: unknown, seen = new WeakSet<object>()): void {
  if (typeof value === 'string') {
    if (SENSITIVE_VALUE.test(value) || ABSOLUTE_PATH.test(value)) throw new Error('sensitive_material_rejected');
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (seen.has(value)) throw new Error('cyclic_payload_rejected');
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach(entry => rejectSensitiveMaterial(entry, seen));
    seen.delete(value);
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (sensitiveKey(key)) throw new Error('sensitive_key_rejected');
    rejectSensitiveMaterial(nested, seen);
  }
  seen.delete(value);
}

function stringArray(value: unknown, label: string, maxItems = 100): string[] {
  if (!Array.isArray(value) || value.length > maxItems) throw new Error(`${label}_must_be_array`);
  return value.map((entry, index) => stringValue(entry, `${label}_${index}`, 180));
}

export function parseProviderControlSnapshot(value: unknown): ProviderControlSnapshot {
  rejectSensitiveMaterial(value);
  const root = record(value, 'provider_control');
  if (root.schema !== PROVIDER_CONTROL_SCHEMA) throw new Error('provider_control_schema_mismatch');
  if (root.authority !== 'nco') throw new Error('provider_control_authority_mismatch');
  if (!Array.isArray(root.providers) || root.providers.length > 100) throw new Error('provider_control_providers_invalid');
  const providers = root.providers.map((raw, index): ProviderControlProvider => {
    const provider = record(raw, `provider_${index}`);
    const install = record(provider.install, `provider_${index}_install`);
    const auth = record(provider.auth, `provider_${index}_auth`);
    const health = record(provider.health, `provider_${index}_health`);
    const usage = record(provider.usage, `provider_${index}_usage`);
    const workflow = record(provider.workflow, `provider_${index}_workflow`);
    return {
      id: stringValue(provider.id, `provider_${index}_id`, 80),
      name: stringValue(provider.name, `provider_${index}_name`, 120),
      enabled: booleanValue(provider.enabled, `provider_${index}_enabled`),
      runtimeScope: enumValue(provider.runtimeScope, `provider_${index}_runtime_scope`, ['host', 'wsl', 'local'] as const),
      desiredInstallState: enumValue(provider.desiredInstallState, `provider_${index}_desired_install_state`, ['installed', 'absent', 'managed'] as const),
      install: {
        status: enumValue(install.status, `provider_${index}_install_status`, ['installed', 'missing', 'unknown'] as const),
        ...(install.version == null ? {} : { version: stringValue(install.version, `provider_${index}_install_version`, 80) }),
      },
      auth: {
        status: enumValue(auth.status, `provider_${index}_auth_status`, ['ready', 'required', 'expired', 'unknown', 'not-required'] as const),
        profileCount: boundedInteger(auth.profileCount, `provider_${index}_profile_count`),
      },
      health: {
        status: enumValue(health.status, `provider_${index}_health_status`, ['ready', 'busy', 'quota', 'auth', 'unavailable', 'local-ready', 'unknown'] as const),
        ...(health.reason == null ? {} : { reason: stringValue(health.reason, `provider_${index}_health_reason`, 160) }),
        ...(health.observedAt == null ? {} : { observedAt: isoValue(health.observedAt, `provider_${index}_health_observed_at`) }),
      },
      usage: {
        kind: enumValue(usage.kind, `provider_${index}_usage_kind`, ['quota', 'credit', 'activity', 'local', 'unknown'] as const),
        ...(usage.dayTasks == null ? {} : { dayTasks: boundedInteger(usage.dayTasks, `provider_${index}_day_tasks`) }),
        ...(usage.weekTasks == null ? {} : { weekTasks: boundedInteger(usage.weekTasks, `provider_${index}_week_tasks`) }),
        ...(usage.resetsAt == null ? {} : { resetsAt: isoValue(usage.resetsAt, `provider_${index}_resets_at`) }),
      },
      workflow: {
        running: boundedInteger(workflow.running, `provider_${index}_running`),
        queued: boundedInteger(workflow.queued, `provider_${index}_queued`),
        ...(workflow.lastTaskAt == null ? {} : { lastTaskAt: isoValue(workflow.lastTaskAt, `provider_${index}_last_task_at`) }),
      },
    };
  });
  if (new Set(providers.map(provider => provider.id)).size !== providers.length) {
    throw new Error('provider_control_duplicate_provider_id');
  }
  if (providers.some(provider => !PROVIDER_ID.test(provider.id))) throw new Error('provider_control_provider_id_invalid');
  return {
    schema: PROVIDER_CONTROL_SCHEMA,
    authority: 'nco',
    revision: stringValue(root.revision, 'provider_control_revision', 128),
    generatedAt: isoValue(root.generatedAt, 'provider_control_generated_at'),
    providers,
  };
}

export function parseProviderAssignmentSnapshot(value: unknown): ProviderAssignmentSnapshot {
  rejectSensitiveMaterial(value);
  const assignment = record(value, 'provider_assignment');
  if (!Array.isArray(assignment.candidates) || assignment.candidates.length > 100) throw new Error('provider_assignment_candidates_invalid');
  const scopeType = enumValue(assignment.scopeType, 'provider_assignment_scope_type', ['organization', 'team'] as const);
  const status = enumValue(assignment.status, 'provider_assignment_status', ['assigned', 'unassigned'] as const);
  const primaryProviderId = assignment.primaryProviderId == null
    ? null
    : stringValue(assignment.primaryProviderId, 'provider_assignment_primary', 80);
  const providerIds = stringArray(assignment.providerIds, 'provider_assignment_provider_ids');
  if (status === 'assigned' && (!primaryProviderId || providerIds.length === 0)) throw new Error('provider_assignment_assigned_without_provider');
  if (status === 'unassigned' && (primaryProviderId !== null || providerIds.length > 0)) throw new Error('provider_assignment_unassigned_with_provider');
  if (providerIds.some(id => !PROVIDER_ID.test(id)) || (primaryProviderId != null && !PROVIDER_ID.test(primaryProviderId))) {
    throw new Error('provider_assignment_provider_id_invalid');
  }
  if (new Set(providerIds).size !== providerIds.length) throw new Error('provider_assignment_duplicate_provider_id');
  const reason = stringValue(assignment.reason, 'provider_assignment_reason', 180);
  if (!CANONICAL_REASON.test(reason)) throw new Error('provider_assignment_reason_invalid');
  const candidates = assignment.candidates.map((raw, index) => {
    const candidate = record(raw, `provider_assignment_candidate_${index}`);
    const id = stringValue(candidate.id, `provider_assignment_candidate_${index}_id`, 80);
    if (!PROVIDER_ID.test(id)) throw new Error('provider_assignment_candidate_id_invalid');
    const reasons = stringArray(candidate.reasons, `provider_assignment_candidate_${index}_reasons`, 50);
    if (reasons.some(candidateReason => !CANONICAL_REASON.test(candidateReason))) {
      throw new Error('provider_assignment_candidate_reason_invalid');
    }
    return {
      id,
      eligible: booleanValue(candidate.eligible, `provider_assignment_candidate_${index}_eligible`),
      reasons,
    };
  });
  if (new Set(candidates.map(candidate => candidate.id)).size !== candidates.length) {
    throw new Error('provider_assignment_duplicate_candidate_id');
  }
  return {
    assignmentId: stringValue(assignment.assignmentId, 'provider_assignment_id', 160),
    scopeType,
    scopeId: stringValue(assignment.scopeId, 'provider_assignment_scope_id', 160),
    registryRevision: stringValue(assignment.registryRevision, 'provider_assignment_registry_revision', 128),
    status,
    primaryProviderId,
    providerIds,
    policyFingerprint: stringValue(assignment.policyFingerprint, 'provider_assignment_policy_fingerprint', 128),
    reason,
    candidates,
    createdAt: isoValue(assignment.createdAt, 'provider_assignment_created_at'),
    validUntil: isoValue(assignment.validUntil, 'provider_assignment_valid_until'),
  };
}

function staleControl(snapshot: ProviderControlSnapshot, httpStatus?: number, message?: string): ProviderControlResult {
  return { status: 'stale', source: PROVIDER_CONTROL_SOURCE, snapshot, httpStatus, message };
}

function staleAssignment(assignment: ProviderAssignmentSnapshot, httpStatus?: number, message?: string): ProviderAssignmentResult {
  return { status: 'stale', source: PROVIDER_CONTROL_SOURCE, assignment, httpStatus, message };
}

export class ProviderControlClient {
  private readonly fetcher: FetchLike;
  private readonly now: () => number;
  private readonly cacheMs: number;
  private readonly maxSnapshotAgeMs: number;
  private controlCache?: { expiresAt: number; result: ProviderControlResult };
  private controlLastGood?: ProviderControlSnapshot;
  private readonly assignmentCache = new Map<string, { expiresAt: number; result: ProviderAssignmentResult }>();
  private readonly assignmentLastGood = new Map<string, ProviderAssignmentSnapshot>();

  constructor(fetcher: FetchLike = globalThis.fetch.bind(globalThis), now: () => number = Date.now, cacheMs = 30_000, maxSnapshotAgeMs = 120_000) {
    this.fetcher = fetcher;
    this.now = now;
    this.cacheMs = cacheMs;
    this.maxSnapshotAgeMs = maxSnapshotAgeMs;
  }

  async getProviderControl(force = false): Promise<ProviderControlResult> {
    if (!force && this.controlCache && this.controlCache.expiresAt > this.now()) return this.controlCache.result;
    let result: ProviderControlResult;
    try {
      const response = await this.fetcher('/api/provider-control', { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (response.status === 200) {
        const snapshot = parseProviderControlSnapshot(await response.json());
        this.controlLastGood = snapshot;
        result = this.now() - Date.parse(snapshot.generatedAt) > this.maxSnapshotAgeMs
          ? staleControl(snapshot, 200, 'provider_control_snapshot_stale')
          : { status: 'ready', source: PROVIDER_CONTROL_SOURCE, snapshot, httpStatus: 200 };
      } else if (response.status === 404) {
        result = { status: 'unsupported', source: PROVIDER_CONTROL_SOURCE, httpStatus: 404, message: 'live_activation_pending' };
      } else if (response.status === 401 || response.status === 403) {
        result = { status: 'unauthorized', source: PROVIDER_CONTROL_SOURCE, httpStatus: response.status, message: 'authorization_unavailable' };
      } else if (response.status === 503 && this.controlLastGood) {
        result = staleControl(this.controlLastGood, 503, 'provider_control_unavailable');
      } else {
        result = { status: 'unavailable', source: PROVIDER_CONTROL_SOURCE, httpStatus: response.status, message: 'provider_control_unavailable' };
      }
    } catch (error) {
      result = this.controlLastGood
        ? staleControl(this.controlLastGood, undefined, String(error))
        : { status: 'invalid', source: PROVIDER_CONTROL_SOURCE, message: String(error) };
    }
    const ttl = result.status === 'unauthorized' ? Math.max(this.cacheMs, 60_000) : this.cacheMs;
    this.controlCache = { expiresAt: this.now() + ttl, result };
    return result;
  }

  async getAssignment(scopeType: 'organization' | 'team', scopeId: string, force = false): Promise<ProviderAssignmentResult> {
    const cacheKey = `${scopeType}:${scopeId}`;
    const cached = this.assignmentCache.get(cacheKey);
    if (!force && cached && cached.expiresAt > this.now()) return cached.result;
    const plural = scopeType === 'organization' ? 'organizations' : 'teams';
    const url = `/api/${plural}/${encodeURIComponent(scopeId)}/provider-assignment?refresh=0`;
    let result: ProviderAssignmentResult;
    try {
      const response = await this.fetcher(url, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (response.status === 200 || response.status === 409) {
        const body = record(await response.json(), 'provider_assignment_response');
        if (response.status === 409 && body.error !== 'provider_assignment_unavailable') throw new Error('provider_assignment_409_contract_mismatch');
        const assignment = parseProviderAssignmentSnapshot(body.assignment);
        if (assignment.scopeType !== scopeType || assignment.scopeId !== scopeId) throw new Error('provider_assignment_scope_mismatch');
        if (response.status === 200 && assignment.status !== 'assigned') throw new Error('provider_assignment_200_contract_mismatch');
        if (response.status === 409 && assignment.status !== 'unassigned') throw new Error('provider_assignment_409_status_mismatch');
        this.assignmentLastGood.set(cacheKey, assignment);
        const expired = Date.parse(assignment.validUntil) <= this.now();
        result = expired
          ? staleAssignment(assignment, response.status, 'assignment_expired')
          : { status: assignment.status, source: PROVIDER_CONTROL_SOURCE, assignment, httpStatus: response.status };
      } else if (response.status === 404) {
        const body = record(await response.json(), 'provider_assignment_404');
        result = body.error === 'provider_assignment_scope_not_found'
          ? { status: 'scope-not-found', source: PROVIDER_CONTROL_SOURCE, httpStatus: 404, message: 'provider_assignment_scope_not_found' }
          : { status: 'unsupported', source: PROVIDER_CONTROL_SOURCE, httpStatus: 404, message: 'provider_assignment_route_unsupported' };
      } else if (response.status === 401 || response.status === 403) {
        result = { status: 'unauthorized', source: PROVIDER_CONTROL_SOURCE, httpStatus: response.status, message: 'authorization_unavailable' };
      } else if (response.status === 503 && this.assignmentLastGood.has(cacheKey)) {
        result = staleAssignment(this.assignmentLastGood.get(cacheKey)!, 503, 'provider_assignment_unavailable');
      } else {
        result = { status: 'unavailable', source: PROVIDER_CONTROL_SOURCE, httpStatus: response.status, message: 'provider_assignment_unavailable' };
      }
    } catch (error) {
      const lastGood = this.assignmentLastGood.get(cacheKey);
      result = lastGood
        ? staleAssignment(lastGood, undefined, String(error))
        : { status: 'invalid', source: PROVIDER_CONTROL_SOURCE, message: String(error) };
    }
    const validUntil = result.assignment ? Date.parse(result.assignment.validUntil) : Number.POSITIVE_INFINITY;
    const ttl = result.status === 'unauthorized' ? Math.max(this.cacheMs, 60_000) : Math.min(this.cacheMs, 15_000);
    this.assignmentCache.set(cacheKey, { expiresAt: Math.min(this.now() + ttl, validUntil), result });
    return result;
  }
}
