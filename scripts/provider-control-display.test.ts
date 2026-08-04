import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  ProviderControlClient,
  parseProviderAssignmentSnapshot,
  parseProviderControlSnapshot,
  providerControlSelectionId,
} from '../src/providerControl.ts';

const generatedAt = '2026-08-03T12:00:00.000Z';

function providerControl(overrides: Record<string, unknown> = {}) {
  return {
    schema: 'nova-provider-control/v1',
    authority: 'nco',
    revision: 'revision-1',
    generatedAt,
    providers: [{
      id: 'ollama',
      name: 'Ollama',
      enabled: true,
      runtimeScope: 'local',
      desiredInstallState: 'managed',
      install: { status: 'installed', version: '0.11.0' },
      auth: { status: 'not-required', profileCount: 0 },
      health: { status: 'local-ready', observedAt: generatedAt },
      usage: { kind: 'local', dayTasks: 3, weekTasks: 12 },
      workflow: { running: 0, queued: 1, lastTaskAt: generatedAt },
    }],
    ...overrides,
  };
}

function assignment(status: 'assigned' | 'unassigned' = 'assigned', overrides: Record<string, unknown> = {}) {
  return {
    assignmentId: 'assignment-1',
    scopeType: 'team',
    scopeId: 'team-1',
    registryRevision: 'registry-1',
    status,
    primaryProviderId: status === 'assigned' ? 'codex' : null,
    providerIds: status === 'assigned' ? ['codex'] : [],
    policyFingerprint: 'policy-fingerprint',
    providerConfigFingerprint: 'provider-config-fingerprint',
    availabilityFingerprint: 'availability-fingerprint',
    reason: status === 'assigned' ? 'selected_1_of_1_eligible' : 'eligible_candidates_0_below_minimum_1',
    candidates: [{
      id: 'codex',
      eligible: status === 'assigned',
      score: 99,
      reasons: status === 'assigned' ? ['eligible'] : ['circuit_open'],
      scoreComponents: { providerScore: 99 },
    }],
    createdAt: generatedAt,
    validUntil: '2026-08-03T12:10:00.000Z',
    ...overrides,
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('accepts exact provider-control schema and strips non-display assignment fields', () => {
  const snapshot = parseProviderControlSnapshot(providerControl());
  const parsedAssignment = parseProviderAssignmentSnapshot(assignment());
  assert.equal(snapshot.schema, 'nova-provider-control/v1');
  assert.equal(snapshot.authority, 'nco');
  assert.equal(snapshot.providers[0].health.status, 'local-ready');
  assert.deepEqual(parsedAssignment.candidates[0], { id: 'codex', eligible: true, reasons: ['eligible'] });
  assert.equal('scoreComponents' in parsedAssignment.candidates[0], false);
  assert.equal('providerConfigFingerprint' in parsedAssignment, false);
});

test('maps organization group badges to the real organization detail id', () => {
  assert.equal(providerControlSelectionId({
    id: 'grpnode:org:org_nova-ax',
    nodeType: 'group-badge',
    groupKind: 'org',
    groupKey: 'org:org_nova-ax',
  }), 'org:org_nova-ax');
  assert.equal(providerControlSelectionId({ id: 'codex', nodeType: 'provider' }), 'codex');
});

test('rejects wrong authority, recursive secrets, absolute paths, and invalid ISO timestamps', () => {
  assert.throws(() => parseProviderControlSnapshot(providerControl({ authority: 'nova-ax' })), /authority_mismatch/);
  assert.throws(() => parseProviderControlSnapshot(providerControl({ debug: { token: 'redacted' } })), /sensitive_key/);
  assert.throws(() => parseProviderControlSnapshot(providerControl({ debug: { accessToken: 'plain' } })), /sensitive_key/);
  assert.throws(() => parseProviderControlSnapshot(providerControl({ debug: { clientSecret: 'plain' } })), /sensitive_key/);
  assert.throws(() => parseProviderControlSnapshot(providerControl({ debug: { keychainReference: 'login-item' } })), /sensitive_key/);
  assert.throws(() => parseProviderControlSnapshot(providerControl({ debug: '/Users/example/private.json' })), /sensitive_material/);
  assert.throws(() => parseProviderControlSnapshot(providerControl({ generatedAt: 'August 3' })), /invalid_iso/);
});

test('rejects duplicate provider or candidate ids and non-canonical reasons', () => {
  const duplicateProviders = providerControl();
  duplicateProviders.providers.push({ ...duplicateProviders.providers[0] });
  assert.throws(() => parseProviderControlSnapshot(duplicateProviders), /duplicate_provider_id/);
  const duplicateCandidates = assignment();
  duplicateCandidates.candidates.push({ ...duplicateCandidates.candidates[0] });
  assert.throws(() => parseProviderAssignmentSnapshot(duplicateCandidates), /duplicate_candidate_id/);
  assert.throws(() => parseProviderAssignmentSnapshot(assignment('assigned', { reason: '<script>alert(1)</script>' })), /reason_invalid/);
});

test('loads assigned provider with GET-only scope path and caches duplicate reads', async () => {
  let now = Date.parse('2026-08-03T12:01:00.000Z');
  const calls: Array<{ url: string; method?: string }> = [];
  const client = new ProviderControlClient(async (input, init) => {
    calls.push({ url: String(input), method: init?.method });
    return jsonResponse(200, { assignment: assignment(), stale: false });
  }, () => now);

  const first = await client.getAssignment('team', 'team-1');
  const second = await client.getAssignment('team', 'team-1');
  assert.equal(first.status, 'assigned');
  assert.equal(second.status, 'assigned');
  assert.deepEqual(calls, [{ url: '/api/teams/team-1/provider-assignment?refresh=0', method: 'GET' }]);
  now += 16_000;
  await client.getAssignment('team', 'team-1');
  assert.equal(calls.length, 2);
  assert.ok(calls.every(call => call.method === 'GET'));
});

test('preserves structured 409 unassigned response instead of treating it as an exception', async () => {
  const client = new ProviderControlClient(async () => jsonResponse(409, {
    error: 'provider_assignment_unavailable',
    assignment: assignment('unassigned'),
    stale: false,
  }), () => Date.parse('2026-08-03T12:01:00.000Z'));
  const result = await client.getAssignment('team', 'team-1');
  assert.equal(result.status, 'unassigned');
  assert.equal(result.httpStatus, 409);
  assert.equal(result.assignment?.reason, 'eligible_candidates_0_below_minimum_1');
});

test('keeps 404 scope-not-found distinct from unassigned', async () => {
  const client = new ProviderControlClient(async () => jsonResponse(404, {
    error: 'provider_assignment_scope_not_found',
  }));
  const result = await client.getAssignment('organization', 'missing');
  assert.equal(result.status, 'scope-not-found');
  assert.equal(result.assignment, undefined);
});

test('returns last-good provider-control and assignment as stale on 503', async () => {
  const responses = [
    jsonResponse(200, providerControl()),
    jsonResponse(200, { assignment: assignment(), stale: false }),
    jsonResponse(503, { error: 'provider_control_registry_unavailable' }),
    jsonResponse(503, { error: 'provider_assignment_unavailable' }),
  ];
  const client = new ProviderControlClient(async () => responses.shift()!, () => Date.parse('2026-08-03T12:01:00.000Z'));
  assert.equal((await client.getProviderControl(true)).status, 'ready');
  assert.equal((await client.getAssignment('team', 'team-1', true)).status, 'assigned');
  assert.equal((await client.getProviderControl(true)).status, 'stale');
  assert.equal((await client.getAssignment('team', 'team-1', true)).status, 'stale');
});

test('marks an old successful provider-control snapshot stale', async () => {
  const client = new ProviderControlClient(
    async () => jsonResponse(200, providerControl()),
    () => Date.parse('2026-08-03T12:05:00.000Z'),
  );
  const result = await client.getProviderControl();
  assert.equal(result.status, 'stale');
  assert.equal(result.message, 'provider_control_snapshot_stale');
  assert.equal(result.snapshot?.revision, 'revision-1');
});

test('marks an expired assignment stale', async () => {
  const client = new ProviderControlClient(async () => jsonResponse(200, {
    assignment: assignment('assigned', { validUntil: '2026-08-03T11:59:59.000Z' }),
  }), () => Date.parse('2026-08-03T12:01:00.000Z'));
  const result = await client.getAssignment('team', 'team-1');
  assert.equal(result.status, 'stale');
  assert.equal(result.message, 'assignment_expired');
});

test('reports provider-control 404 as activation pending without inventing data', async () => {
  const client = new ProviderControlClient(async () => jsonResponse(404, { error: 'not_found' }));
  const result = await client.getProviderControl();
  assert.equal(result.status, 'unsupported');
  assert.equal(result.message, 'live_activation_pending');
  assert.equal(result.snapshot, undefined);
});

test('does not mislabel an unsupported assignment route as a missing scope', async () => {
  const client = new ProviderControlClient(async () => jsonResponse(404, {
    error: 'Not Found',
    message: 'Route GET:/api/teams/team-1/provider-assignment not found',
  }));
  const result = await client.getAssignment('team', 'team-1');
  assert.equal(result.status, 'unsupported');
  assert.equal(result.message, 'provider_assignment_route_unsupported');
});

test('keeps 401 and 403 authorization unavailable without rapid retries', async () => {
  for (const status of [401, 403]) {
    let calls = 0;
    const client = new ProviderControlClient(async () => {
      calls += 1;
      return jsonResponse(status, { error: 'authorization_unavailable' });
    });
    assert.equal((await client.getProviderControl()).status, 'unauthorized');
    assert.equal((await client.getProviderControl()).status, 'unauthorized');
    assert.equal(calls, 1);
  }
});

test('UI labels direct NCO data unverified and keeps refresh touch target accessible', () => {
  const source = readFileSync(new URL('../src/components/panels/ProviderControlPanel.tsx', import.meta.url), 'utf8');
  assert.match(source, /NCO direct · unverified-by-AX/);
  assert.match(source, /minWidth: 44/);
  assert.match(source, /minHeight: 44/);
  assert.doesNotMatch(source, /HMAC verified|AX_NCO_SECRET/);
});
