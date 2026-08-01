import React, { useState, useEffect, useCallback, useMemo } from 'react';

interface Subject { id: string; name: string; kind: 'organization' | 'team' }
interface Perf {
  subjectId: string; subjectKind: string;
  taskCount: number; terminalCount?: number; completed: number; failed: number; successRate: number;
  excludedFromRateCount?: number; taskStatusCounts?: Record<string, number>;
  goalCount: number; goalMetricCount?: number; goalAttainment: number;
  goalDetails?: Array<{
    id: string; period: string; periodKey: string; title: string; metric: string;
    currentValue: number; targetValue: number | null; unit: string; attainment: number;
  }>;
  compositeScore: number; window: string;
  definitions?: {
    taskSuccessRate?: { formula?: string; window?: string; numerator?: number; denominator?: number; excludedStatuses?: string[] };
    goalAttainment?: { formula?: string; population?: string; activeGoals?: number; distinctMetrics?: number; periods?: string[] };
    compositeScore?: { formula?: string; comparable?: boolean; status?: string };
  };
  dataQuality?: {
    taskStatusCountsReconciled?: boolean;
    terminalCountsReconciled?: boolean;
    metricScopesAligned?: boolean;
    warnings?: string[];
  };
}
interface ReportMetrics {
  successRate?: number; taskCount?: number; goalAttainment?: number;
  execution?: { successRatePct?: number; taskTotal?: number };
  goal?: { attainmentPct?: number };
}
interface PerfReport {
  id: string; subjectKind: 'organization' | 'team'; subjectId: string;
  period: string; periodKey: string; createdAt: string;
  metrics: ReportMetrics | null;
  reflection: string | null; improvement: string | null;
  reportStage: 'submission' | 'final' | 'system_snapshot' | 'legacy';
  reporterKind: 'organization' | 'team' | null; reporterId: string | null;
  evaluatorKind: 'organization' | 'team' | null; evaluatorId: string | null;
  sourceReportId: string | null; resultSummary: string | null;
  assignmentId: string | null;
}
interface PerformanceAssignment {
  id: string; goalId: string; subjectKind: 'organization' | 'team'; subjectId: string;
  period: 'daily' | 'weekly' | 'monthly'; periodKey: string;
  status: 'submission_requested' | 'final_requested' | 'completed' | 'cancelled';
  requestedByKind: 'organization' | 'team'; requestedById: string;
  evaluatorKind: 'organization' | 'team'; evaluatorId: string;
  submissionReportId: string | null; resultReportId: string | null;
}

const C = {
  bg: '#0e0e1a', panel: '#16162a', line: '#26264a', ink: '#e6e8f0', sub: '#8a8fb0',
  accent: '#22c3a6', good: '#2fbf71', warn: '#e0a53a', bad: '#e05a52', chip: '#20203a',
};
function scoreColor(v: number): string { return v >= 90 ? C.good : v >= 70 ? C.accent : v >= 50 ? C.warn : C.bad; }
function metricSnapshot(metrics: ReportMetrics | null): { successRate: number | null; goalAttainment: number | null } {
  return {
    successRate: metrics?.successRate ?? metrics?.execution?.successRatePct ?? null,
    goalAttainment: metrics?.goalAttainment ?? metrics?.goal?.attainmentPct ?? null,
  };
}
function displayPercent(value: number | null): string {
  return value === null || !Number.isFinite(value) ? '—' : `${value}%`;
}

export default function PerformancePage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState('');
  const [perf, setPerf] = useState<Perf | null>(null);
  const [reports, setReports] = useState<PerfReport[]>([]);
  const [assignments, setAssignments] = useState<PerformanceAssignment[]>([]);
  const [assignmentId, setAssignmentId] = useState('');
  const [reflection, setReflection] = useState('');
  const [improvement, setImprovement] = useState('');
  const [saving, setSaving] = useState(false);
  const [finalizingId, setFinalizingId] = useState<string | null>(null);
  const [finalDrafts, setFinalDrafts] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);

  const subject = useMemo(() => subjects.find(s => s.id === subjectId) ?? null, [subjects, subjectId]);
  const pendingAssignments = useMemo(
    () => assignments.filter(assignment => assignment.status === 'submission_requested'),
    [assignments],
  );
  const selectedAssignment = useMemo(
    () => pendingAssignments.find(assignment => assignment.id === assignmentId) ?? null,
    [assignmentId, pendingAssignments],
  );
  const finalizedSourceIds = useMemo(
    () => new Set(reports.filter(report => report.reportStage === 'final' && report.sourceReportId).map(report => report.sourceReportId as string)),
    [reports],
  );

  useEffect(() => {
    Promise.all([
      fetch('/api/organizations').then(r => r.json()).catch(() => ({ organizations: [] })),
      fetch('/api/teams').then(r => r.json()).catch(() => ({ teams: [] })),
    ]).then(([orgs, teams]) => {
      const list: Subject[] = [
        ...((orgs.organizations ?? []).map((o: any) => ({ id: o.id, name: o.name, kind: 'organization' as const }))),
        ...((teams.teams ?? []).map((t: any) => ({ id: t.id, name: t.name, kind: 'team' as const }))),
      ];
      setSubjects(list);
      if (!subjectId && list.length) setSubjectId(list[0].id);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(() => {
    if (!subjectId) return;
    setErr(null);
    fetch(`/api/performance?subjectId=${encodeURIComponent(subjectId)}`).then(r => r.json())
      .then(d => setPerf(d.error ? null : d)).catch(() => setErr('성과 지표를 불러오지 못했습니다'));
    fetch(`/api/performance/reports?subjectId=${encodeURIComponent(subjectId)}`).then(r => r.json())
      .then(d => setReports(d.reports ?? [])).catch(() => {});
    fetch(`/api/performance/assignments?subjectId=${encodeURIComponent(subjectId)}`).then(r => r.json())
      .then(d => {
        const next = (d.assignments ?? []) as PerformanceAssignment[];
        setAssignments(next);
        const pending = next.filter(assignment => assignment.status === 'submission_requested');
        setAssignmentId(previous => pending.some(assignment => assignment.id === previous)
          ? previous
          : pending[0]?.id ?? '');
      }).catch(() => { setAssignments([]); setAssignmentId(''); });
  }, [subjectId]);
  useEffect(() => { load(); }, [load]);

  const saveReport = async () => {
    if (!subject || !selectedAssignment) return;
    setSaving(true); setErr(null);
    const res = await fetch('/api/performance/reports', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subjectId: subject.id,
        assignmentId: selectedAssignment.id,
        reportStage: 'submission',
        reporterKind: subject.kind,
        reporterId: subject.id,
        reflection: reflection.trim(),
        improvement: improvement.trim(),
      }),
    });
    setSaving(false);
    if (res.ok) { setReflection(''); setImprovement(''); load(); }
    else setErr((await res.json().catch(() => null))?.error ?? '성과보고 기록 실패');
  };

  const finalizeReport = async (report: PerfReport) => {
    const resultSummary = (finalDrafts[report.id] ?? '').trim();
    const assignment = assignments.find(candidate => candidate.id === report.assignmentId);
    const hrEvaluator = assignment
      ? subjects.find(candidate => candidate.kind === assignment.evaluatorKind && candidate.id === assignment.evaluatorId) ?? null
      : null;
    if (!hrEvaluator || !resultSummary) return;
    setFinalizingId(report.id); setErr(null);
    const res = await fetch('/api/performance/reports', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reportStage: 'final',
        sourceReportId: report.id,
        evaluatorKind: hrEvaluator.kind,
        evaluatorId: hrEvaluator.id,
        resultSummary,
      }),
    });
    setFinalizingId(null);
    if (res.ok) {
      setFinalDrafts(previous => ({ ...previous, [report.id]: '' }));
      load();
    } else {
      setErr((await res.json().catch(() => null))?.error ?? 'HR 최종 결과보고서 기록 실패');
    }
  };

  const Metric = ({ label, value, suffix, color, detail, title }: {
    label: string; value: number | string; suffix?: string; color?: string; detail?: string; title?: string;
  }) => (
    <div title={title} style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 10, padding: '14px 16px', flex: '1 1 130px' }}>
      <div style={{ fontSize: 10.5, color: C.sub, letterSpacing: '0.04em', marginBottom: 8 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 700, color: color ?? C.ink, fontVariantNumeric: 'tabular-nums' }}>{value}<span style={{ fontSize: 13, color: C.sub }}>{suffix}</span></div>
      {detail && <div style={{ color: C.sub, fontSize: 9, marginTop: 6, lineHeight: 1.35 }}>{detail}</div>}
    </div>
  );

  return (
    <div
      className="performance-page-scroll"
      style={{
        flex: 1,
        minHeight: 0,
        height: 'calc(100vh - 42px)',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        background: C.bg,
        color: C.ink,
        fontFamily: "'JetBrains Mono', monospace",
        padding: '20px 28px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginBottom: 4 }}>
        <h1 style={{ fontSize: 20, margin: 0, fontWeight: 700 }}>📊 성과 보고</h1>
        <span style={{ color: C.sub, fontSize: 12 }}>수행 주체의 1차 성과보고 → 별도 HR 팀의 최종 결과보고</span>
      </div>

      <div style={{ margin: '16px 0' }}>
        <select value={subjectId} onChange={e => setSubjectId(e.target.value)}
          style={{ background: C.panel, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 10px', fontSize: 12, minWidth: 240 }}>
          <optgroup label="회사">{subjects.filter(s => s.kind === 'organization').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
          <optgroup label="팀">{subjects.filter(s => s.kind === 'team').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
        </select>
      </div>

      {err && <div style={{ color: C.bad, fontSize: 12, marginBottom: 10 }}>{err}</div>}

      {/* 자동 지표 */}
      {perf && (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <Metric
              label={perf.definitions?.compositeScore?.comparable === false ? '혼합 참고점수' : '종합 성과점수'}
              value={perf.compositeScore}
              suffix="점"
              color={scoreColor(perf.compositeScore)}
              detail={perf.definitions?.compositeScore?.comparable === false ? '서로 다른 기간의 KPI를 60/40 혼합' : '단일 범위 지표'}
              title={perf.definitions?.compositeScore?.formula}
            />
            <Metric
              label="태스크 성공률 (14일·종료)"
              value={perf.successRate}
              suffix="%"
              color={scoreColor(perf.successRate)}
              detail={`완료 ${perf.completed} / 종료 ${perf.terminalCount ?? perf.completed + perf.failed}`}
              title={perf.definitions?.taskSuccessRate?.formula}
            />
            <Metric
              label="완료 / 실패 (종료)"
              value={`${perf.completed} / ${perf.failed}`}
              detail={`검산 분모 ${perf.terminalCount ?? perf.completed + perf.failed}건`}
            />
            <Metric
              label="활성 목표 KPI 달성률"
              value={perf.goalCount ? perf.goalAttainment : '—'}
              suffix={perf.goalCount ? '%' : ''}
              color={perf.goalCount ? scoreColor(perf.goalAttainment) : undefined}
              detail={perf.goalCount ? `활성 목표 ${perf.goalCount}개 · KPI ${perf.goalMetricCount ?? perf.goalCount}종` : '활성 목표 없음'}
              title={perf.definitions?.goalAttainment?.formula}
            />
            <Metric
              label="전체 태스크 (14일)"
              value={perf.taskCount}
              detail={`성공률 제외 ${perf.excludedFromRateCount ?? Math.max(0, perf.taskCount - perf.completed - perf.failed)}건`}
            />
          </div>

          <div style={{
            background: '#121225',
            border: `1px solid ${perf.dataQuality?.metricScopesAligned === false ? C.warn : C.line}`,
            borderRadius: 8,
            padding: '10px 12px',
            marginBottom: 10,
            fontSize: 10,
            lineHeight: 1.55,
          }}>
            <div style={{ color: C.ink, fontWeight: 700, marginBottom: 4 }}>수치 검증·정의</div>
            <div style={{ color: C.sub }}>
              태스크 성공률 = 완료 / (완료 + 실패 + 시간초과 + 실제 실행 후 lease 만료).
              목표 달성률 = 성공률이 아니라 <code>status=active</code>인 목표 KPI의 현재값/목표값 평균입니다.
            </div>
            {perf.dataQuality?.warnings?.map((warning, index) => (
              <div key={`${warning}-${index}`} style={{ color: index === 0 ? C.warn : C.bad, marginTop: 3 }}>• {warning}</div>
            ))}
            <div style={{ color: C.sub, marginTop: 4 }}>
              검산: 상태 합계 {perf.dataQuality?.taskStatusCountsReconciled === false ? '불일치' : '일치'} ·
              종료 합계 {perf.dataQuality?.terminalCountsReconciled === false ? '불일치' : '일치'}
            </div>
          </div>

          {!!perf.goalDetails?.length && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 }}>
              {perf.goalDetails.map(goal => (
                <div key={goal.id} title={goal.title} style={{
                  background: C.panel,
                  border: `1px solid ${C.line}`,
                  borderRadius: 6,
                  padding: '6px 8px',
                  color: C.sub,
                  fontSize: 9,
                }}>
                  <span style={{ color: C.accent }}>{goal.period}</span>{' '}
                  {goal.metric} · {goal.currentValue}{goal.unit}/{goal.targetValue ?? '—'}{goal.unit} ={' '}
                  <span style={{ color: scoreColor(goal.attainment), fontWeight: 700 }}>{goal.attainment}%</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* 수행 주체의 1차 보고 */}
      <div style={{ background: C.panel, border: `1px dashed ${C.line}`, borderRadius: 10, padding: '14px 16px', marginBottom: 18 }}>
        <div style={{ fontSize: 12, color: C.sub, marginBottom: 10 }}>
          1차 성과보고 · 수행 주체: {subject?.name ?? ''} · Nova-AX HR 요청 {pendingAssignments.length}건
        </div>
        <select value={assignmentId} onChange={event => setAssignmentId(event.target.value)}
          style={{ width: '100%', background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 9px', fontSize: 11, marginBottom: 8 }}>
          {pendingAssignments.length === 0 && <option value="">제출 대기 중인 HR 성과보고 요청 없음</option>}
          {pendingAssignments.map(assignment => (
            <option key={assignment.id} value={assignment.id}>
              {assignment.period} {assignment.periodKey} · 요청 {assignment.requestedById} · 최종평가 {assignment.evaluatorId}
            </option>
          ))}
        </select>
        <textarea placeholder="반성 — 무엇이 목표에 미달했고 왜인가?" value={reflection} onChange={e => setReflection(e.target.value)}
          style={{ width: '100%', minHeight: 54, background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '8px 10px', fontSize: 12, boxSizing: 'border-box', resize: 'vertical', marginBottom: 8, fontFamily: 'inherit' }} />
        <textarea placeholder="개선 — 다음 기간에 무엇을 바꿔 목표에 도달할 것인가?" value={improvement} onChange={e => setImprovement(e.target.value)}
          style={{ width: '100%', minHeight: 54, background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '8px 10px', fontSize: 12, boxSizing: 'border-box', resize: 'vertical', marginBottom: 10, fontFamily: 'inherit' }} />
        <button onClick={saveReport} disabled={saving || !subject || !selectedAssignment}
          style={{ background: selectedAssignment ? C.accent : C.chip, color: '#04231d', fontWeight: 700, border: 'none', borderRadius: 6, padding: '8px 18px', fontSize: 12, cursor: selectedAssignment ? 'pointer' : 'default' }}>
          {saving ? '제출 중…' : '수행 주체 보고 제출'}
        </button>
      </div>

      {/* 과거 성과보고 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ fontSize: 12, color: C.sub, marginBottom: 2 }}>기록된 성과보고 ({reports.length})</div>
        {reports.length === 0 && <div style={{ color: C.sub, fontSize: 12 }}>아직 기록된 성과보고가 없습니다.</div>}
        {reports.map(r => {
          const snapshot = metricSnapshot(r.metrics);
          const reportAssignment = assignments.find(assignment => assignment.id === r.assignmentId);
          const assignedEvaluator = reportAssignment
            ? subjects.find(candidate => candidate.kind === reportAssignment.evaluatorKind && candidate.id === reportAssignment.evaluatorId) ?? null
            : null;
          return (
          <div key={r.id} style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 8, padding: '11px 14px' }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 11, color: C.sub }}>
              <span>{r.createdAt}</span>
              <span style={{
                color: '#f1f5ff',
                background: '#303454',
                border: '1px solid #626a9b',
                borderRadius: 4,
                padding: '2px 7px',
                fontWeight: 700,
                textShadow: '0 1px 1px #090914',
              }}>{r.period} {r.periodKey}</span>
              <span style={{ color: r.reportStage === 'final' ? C.good : r.reportStage === 'submission' ? C.accent : C.sub }}>
                {r.reportStage === 'final' ? 'HR 최종' : r.reportStage === 'submission' ? '수행자 제출' : r.reportStage === 'system_snapshot' ? '시스템 스냅샷' : '과거 기록'}
              </span>
              {r.metrics && <span style={{ marginLeft: 'auto' }}>성공률 {displayPercent(snapshot.successRate)} · 목표달성 {displayPercent(snapshot.goalAttainment)}</span>}
            </div>
            <div style={{ fontSize: 10, color: C.sub, marginTop: 5 }}>
              보고자 {r.reporterId ?? '미식별'}{r.evaluatorId ? ` · 최종평가자 ${r.evaluatorId}` : ''}
            </div>
            {r.reflection && <div style={{ fontSize: 12, marginTop: 7 }}><span style={{ color: C.warn }}>반성</span> {r.reflection}</div>}
            {r.improvement && <div style={{ fontSize: 12, marginTop: 4 }}><span style={{ color: C.good }}>개선</span> {r.improvement}</div>}
            {r.resultSummary && <div style={{ fontSize: 12, marginTop: 7 }}><span style={{ color: C.good }}>HR 최종 결과</span> {r.resultSummary}</div>}
            {r.reportStage === 'submission' && !finalizedSourceIds.has(r.id) && (
              <div style={{ marginTop: 10, borderTop: `1px solid ${C.line}`, paddingTop: 9 }}>
                <div style={{ color: C.sub, fontSize: 10, marginBottom: 6 }}>
                  최종평가자: {assignedEvaluator?.name ?? reportAssignment?.evaluatorId ?? '배정된 HR 팀 없음'}
                </div>
                <textarea
                  placeholder="HR 최종 성과 결과와 판정 근거…"
                  value={finalDrafts[r.id] ?? ''}
                  onChange={event => setFinalDrafts(previous => ({ ...previous, [r.id]: event.target.value }))}
                  style={{ width: '100%', minHeight: 48, background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 9px', fontSize: 11, boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit' }}
                />
                <button
                  onClick={() => finalizeReport(r)}
                  disabled={!assignedEvaluator || !(finalDrafts[r.id] ?? '').trim() || finalizingId === r.id}
                  style={{ marginTop: 6, background: C.good, color: '#061c10', fontWeight: 700, border: 'none', borderRadius: 6, padding: '6px 12px', fontSize: 11, cursor: 'pointer' }}
                >
                  {finalizingId === r.id ? '최종화 중…' : 'HR 최종 결과보고서 작성'}
                </button>
              </div>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
}
