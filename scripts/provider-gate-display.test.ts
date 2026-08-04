import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { describeProviderGate } from '../src/components/canvas/providerGateDisplay.ts';

const graphSource = readFileSync(
  new URL('../src/components/canvas/PhysicsGraph.tsx', import.meta.url),
  'utf8',
);

test('quota and rate-limit stay explicit provider limits', () => {
  assert.deepEqual(describeProviderGate('quota', null), {
    kind: 'usage-quota',
    badgeLabel: '사용량 한도',
    detail: 'NCO가 provider quota 응답으로 분류한 실제 사용량 한도입니다.',
    hardBlock: true,
  });
  assert.equal(describeProviderGate('rate-limit', '429').badgeLabel, '요청 속도 제한');
  assert.equal(describeProviderGate('rate-limit', '429').hardBlock, true);
});

test('generic sentinel and probe failures never look like exhausted usage', () => {
  const sentinel = describeProviderGate(
    'generic',
    'provider sentinel probe failed: sentinel response mismatch',
  );
  const inferenceProbe = describeProviderGate(
    'generic',
    'inference probe response mismatch',
  );

  assert.equal(sentinel.kind, 'probe-recovery');
  assert.equal(sentinel.badgeLabel, '상태 프로브 실패');
  assert.match(sentinel.detail, /사용량 한도 아님/);
  assert.equal(sentinel.hardBlock, false);
  assert.equal(inferenceProbe.kind, 'probe-recovery');
});

test('generic non-probe and unknown gates remain non-quota recovery states', () => {
  const generic = describeProviderGate('generic', 'provider execution failed');
  const unknown = describeProviderGate('custom-reason', null);

  assert.equal(generic.kind, 'transient-recovery');
  assert.equal(generic.badgeLabel, '일시 오류 복구');
  assert.match(generic.detail, /사용량 한도 아님/);
  assert.equal(unknown.kind, 'unknown');
  assert.match(unknown.detail, /사용량 소진으로 단정하지 않습니다/);
});

test('authentication remains distinct from usage and probe failures', () => {
  const auth = describeProviderGate('auth', 'missing credentials');

  assert.equal(auth.kind, 'authentication');
  assert.equal(auth.badgeLabel, '인증 차단');
  assert.equal(auth.hardBlock, true);
});

test('PhysicsGraph uses the shared classifier for badges and hover explanation', () => {
  assert.match(graphSource, /describeProviderGate\(d\.gateReason, d\.lastError\)/);
  assert.match(graphSource, /data-gate-kind/);
  assert.match(graphSource, /hoverGateDisplay\.detail/);
  assert.doesNotMatch(graphSource, /generic:\s*'쿨다운'/);
});
