export type ProviderGateKind =
  | 'usage-quota'
  | 'rate-limit'
  | 'authentication'
  | 'probe-recovery'
  | 'transient-recovery'
  | 'unknown';

export interface ProviderGateDisplay {
  kind: ProviderGateKind;
  badgeLabel: string;
  detail: string;
  hardBlock: boolean;
}

const PROBE_FAILURE_PATTERN = /(?:sentinel|provider\s+probe|inference\s+probe|probe\s+(?:failed|failure|response|mismatch))/i;

/**
 * NCO gate.reason과 마지막 오류를 사용자에게 오해 없이 표시한다.
 * generic은 사용량 소진을 뜻하지 않으며, probe/sentinel 실패이면 별도 복구 상태로 분류한다.
 */
export function describeProviderGate(
  reason: string | null | undefined,
  lastError: string | null | undefined,
): ProviderGateDisplay {
  const normalizedReason = reason?.trim().toLowerCase() ?? '';

  if (normalizedReason === 'quota') {
    return {
      kind: 'usage-quota',
      badgeLabel: '사용량 한도',
      detail: 'NCO가 provider quota 응답으로 분류한 실제 사용량 한도입니다.',
      hardBlock: true,
    };
  }

  if (normalizedReason === 'rate-limit') {
    return {
      kind: 'rate-limit',
      badgeLabel: '요청 속도 제한',
      detail: 'NCO가 provider rate-limit 응답으로 분류한 실제 요청 속도 제한입니다.',
      hardBlock: true,
    };
  }

  if (normalizedReason === 'auth') {
    return {
      kind: 'authentication',
      badgeLabel: '인증 차단',
      detail: 'provider 인증 또는 자격증명 문제로 차단되었습니다.',
      hardBlock: true,
    };
  }

  if (normalizedReason === 'generic') {
    const isProbeFailure = PROBE_FAILURE_PATTERN.test(lastError ?? '');
    return isProbeFailure
      ? {
          kind: 'probe-recovery',
          badgeLabel: '상태 프로브 실패',
          detail: '사용량 한도 아님 · sentinel/provider 상태 확인 실패로 자동 복구를 기다리는 중입니다.',
          hardBlock: false,
        }
      : {
          kind: 'transient-recovery',
          badgeLabel: '일시 오류 복구',
          detail: '사용량 한도 아님 · 일반 실행 오류로 자동 복구를 기다리는 중입니다.',
          hardBlock: false,
        };
  }

  return {
    kind: 'unknown',
    badgeLabel: '게이트 차단',
    detail: '게이트 사유가 분류되지 않았으므로 사용량 소진으로 단정하지 않습니다.',
    hardBlock: false,
  };
}
