import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ProviderControlClient,
  type ProviderAssignmentResult,
  type ProviderControlResult,
  type ProviderHealthStatus,
} from '../../providerControl';

const client = new ProviderControlClient();

const HEALTH_COLOR: Record<ProviderHealthStatus, string> = {
  ready: '#4ade80',
  'local-ready': '#2dd4bf',
  busy: '#22d3ee',
  quota: '#f59e0b',
  auth: '#c084fc',
  unavailable: '#f87171',
  unknown: '#64748b',
};

const RESULT_LABEL: Record<ProviderControlResult['status'], string> = {
  ready: 'live',
  stale: 'stale',
  unsupported: 'activation pending',
  unauthorized: 'authorization unavailable',
  unavailable: 'unavailable',
  invalid: 'invalid payload',
};

function short(value: string | undefined, size = 10): string {
  if (!value) return '—';
  return value.length > size ? `${value.slice(0, size)}…` : value;
}

function compactTime(value: string | undefined): string {
  if (!value) return '—';
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return '—';
  return new Date(parsed).toLocaleString('ko-KR', {
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  });
}

export function ProviderControlPanel({ scope }: { scope: { type: 'organization' | 'team'; id: string } }) {
  const [control, setControl] = useState<ProviderControlResult | null>(null);
  const [assignment, setAssignment] = useState<ProviderAssignmentResult | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    try {
      const [nextControl, nextAssignment] = await Promise.all([
        client.getProviderControl(force),
        client.getAssignment(scope.type, scope.id, force),
      ]);
      setControl(nextControl);
      setAssignment(nextAssignment);
    } finally {
      setLoading(false);
    }
  }, [scope.id, scope.type]);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      const [nextControl, nextAssignment] = await Promise.all([
        client.getProviderControl(),
        client.getAssignment(scope.type, scope.id),
      ]);
      if (!cancelled) {
        setControl(nextControl);
        setAssignment(nextAssignment);
      }
    };
    void poll();
    const interval = setInterval(poll, 30_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, [scope.id, scope.type]);

  const assignmentColor = useMemo(() => {
    if (!assignment) return '#64748b';
    if (assignment.status === 'assigned') return '#4ade80';
    if (assignment.status === 'unassigned') return '#f59e0b';
    if (assignment.status === 'stale') return '#fbbf24';
    if (assignment.status === 'scope-not-found') return '#fb7185';
    return '#94a3b8';
  }, [assignment]);

  return (
    <section style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid #1a1a3e', fontSize: 10 }} data-provider-control-source="nco-direct-unverified">
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
        <span style={{ color: '#8b5cf6', fontSize: 11, letterSpacing: 1 }}>PROVIDER CONTROL</span>
        <span style={{ color: '#64748b', fontSize: 10 }}>NCO direct · unverified-by-AX</span>
        <button
          type="button"
          onClick={() => void load(true)}
          disabled={loading}
          aria-label="프로바이더 제어 상태 새로고침"
          style={{ marginLeft: 'auto', minWidth: 44, minHeight: 44, color: '#94a3b8', background: '#101025', border: '1px solid #25254a', borderRadius: 5, cursor: loading ? 'wait' : 'pointer', fontSize: 16 }}
        >
          {loading ? '…' : '↻'}
        </button>
      </div>

      {!control ? (
        <div style={{ color: '#64748b', fontSize: 11 }}>상태 확인 중…</div>
      ) : control.snapshot ? (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, fontSize: 10 }}>
            <span style={{ color: control.status === 'ready' ? '#4ade80' : '#fbbf24' }}>{RESULT_LABEL[control.status]}</span>
            <span style={{ color: '#475569' }}>rev {short(control.snapshot.revision)}</span>
            <span style={{ color: '#475569' }}>{compactTime(control.snapshot.generatedAt)}</span>
          </div>
          <div style={{ display: 'grid', gap: 3 }}>
            {control.snapshot.providers.map(provider => (
              <div key={provider.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(72px, 1fr) auto auto', alignItems: 'center', gap: 5, padding: '3px 5px', background: '#08081a', border: '1px solid #15152e', borderRadius: 3, minWidth: 0 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ color: provider.enabled ? '#a5b4c4' : '#52606d', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {provider.name}
                  </div>
                  <div style={{ color: '#64748b', fontSize: 10 }}>
                    {provider.runtimeScope} · {provider.install.status} · auth {provider.auth.status}
                  </div>
                </div>
                <span style={{ color: HEALTH_COLOR[provider.health.status], fontSize: 10 }} title={provider.health.reason}>
                  {provider.health.status}
                </span>
                <span style={{ color: '#64748b', fontSize: 10, textAlign: 'right' }}>
                  ▶{provider.workflow.running} · ⏳{provider.workflow.queued}<br />
                  D{provider.usage.dayTasks ?? 0}/W{provider.usage.weekTasks ?? 0}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div style={{ color: control.status === 'unsupported' ? '#fbbf24' : '#f87171', fontSize: 11, lineHeight: 1.5 }}>
          {control.status === 'unsupported'
            ? '현재 NCO 라이브 버전은 provider-control을 지원하지 않습니다. 활성화 대기 중입니다.'
            : RESULT_LABEL[control.status]}
        </div>
      )}

      <div style={{ marginTop: 7, padding: '5px 6px', background: '#090914', border: `1px solid ${assignmentColor}33`, borderRadius: 4 }}>
        <div style={{ display: 'flex', gap: 5, alignItems: 'center', marginBottom: 3 }}>
          <span style={{ color: '#64748b', fontSize: 10 }}>{scope.type.toUpperCase()} ASSIGNMENT</span>
          <span style={{ color: assignmentColor, fontSize: 11, marginLeft: 'auto' }}>{assignment?.status ?? 'checking'}</span>
        </div>
        {assignment?.assignment ? (
          <>
            <div style={{ color: '#a5b4c4', fontSize: 12, lineHeight: 1.4, overflowWrap: 'anywhere' }}>
              {assignment.assignment.primaryProviderId ?? '배정 가능한 프로바이더 없음'}
              {assignment.assignment.providerIds.length > 1 ? ` +${assignment.assignment.providerIds.length - 1}` : ''}
            </div>
            <div style={{ color: '#64748b', fontSize: 10, lineHeight: 1.4, marginTop: 3, overflowWrap: 'anywhere' }}>
              {assignment.assignment.reason} · policy {short(assignment.assignment.policyFingerprint)} · until {compactTime(assignment.assignment.validUntil)}
            </div>
            {assignment.assignment.candidates.filter(candidate => !candidate.eligible).slice(0, 4).map(candidate => (
              <div key={candidate.id} style={{ color: '#a66f7d', fontSize: 10, lineHeight: 1.35, marginTop: 3, overflowWrap: 'anywhere' }}>
                {candidate.id}: {candidate.reasons.join(', ')}
              </div>
            ))}
          </>
        ) : (
          <div style={{ color: assignmentColor, fontSize: 11, lineHeight: 1.45 }}>
            {assignment?.status === 'scope-not-found'
              ? '선택 범위를 NCO가 찾지 못했습니다.'
              : assignment?.status === 'unsupported'
                ? '현재 NCO 라이브 버전은 배정 조회를 지원하지 않습니다.'
              : assignment?.status === 'unauthorized'
                ? '권한 확인을 사용할 수 없습니다.'
                : assignment?.status === 'invalid'
                  ? '잘못된 응답을 거부했습니다.'
                  : '배정 상태를 확인할 수 없습니다.'}
          </div>
        )}
      </div>
    </section>
  );
}
