import React, { useState, useEffect, useCallback, useMemo } from 'react';

// ── 타입 ──────────────────────────────────────────────
type Period = 'daily' | 'weekly' | 'monthly';
interface Goal {
  id: string;
  subjectKind: 'organization' | 'team';
  subjectId: string;
  period: Period;
  periodKey: string;
  title: string;
  metric: string | null;
  targetValue: number | null;
  currentValue: number;
  unit: string | null;
  status: 'active' | 'met' | 'missed' | 'archived';
  note: string | null;
  direction?: 'increase' | 'decrease';
  attainment: number;
  setterKind: 'organization' | 'team' | 'legacy' | null;
  setterId: string | null;
}
interface Subject { id: string; name: string; kind: 'organization' | 'team' }

const PERIODS: { key: Period; label: string }[] = [
  { key: 'daily', label: '매일' },
  { key: 'weekly', label: '매주' },
  { key: 'monthly', label: '매월' },
];

// ── 기간 키 (KST 고정) ────────────────────────────────
function kstNow(): Date { return new Date(Date.now() + 9 * 3600_000); }
function isoWeek(d: Date): string {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
function periodKeyFor(period: Period, base = kstNow()): string {
  const y = base.getUTCFullYear(), m = String(base.getUTCMonth() + 1).padStart(2, '0'), d = String(base.getUTCDate()).padStart(2, '0');
  if (period === 'daily') return `${y}-${m}-${d}`;
  if (period === 'monthly') return `${y}-${m}`;
  return isoWeek(base);
}

const C = {
  bg: '#0e0e1a', panel: '#16162a', line: '#26264a', ink: '#e6e8f0', sub: '#8a8fb0',
  accent: '#7c5cff', good: '#2fbf71', warn: '#e0a53a', bad: '#e05a52', chip: '#20203a',
};
function barColor(pct: number): string { return pct >= 100 ? C.good : pct >= 60 ? C.accent : pct >= 30 ? C.warn : C.bad; }

export default function GoalsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [subjectId, setSubjectId] = useState<string>('');
  const [period, setPeriod] = useState<Period>('daily');
  const [setterId, setSetterId] = useState<string>('');
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // 새 목표 폼
  const [form, setForm] = useState({ title: '', metric: '', target: '', unit: '', direction: 'increase' as 'increase' | 'decrease' });

  const subject = useMemo(() => subjects.find(s => s.id === subjectId) ?? null, [subjects, subjectId]);
  const periodKey = periodKeyFor(period);

  // 회사/팀 목록 로드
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
      if (!setterId && list.length) {
        setSetterId(list.find(s => s.id === 'team_hr-director')?.id ?? list[0].id);
      }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const eligibleSetters = useMemo(
    () => subjects.filter(candidate => !subject || candidate.kind !== subject.kind || candidate.id !== subject.id),
    [subjects, subject],
  );
  useEffect(() => {
    if (!eligibleSetters.length) return;
    if (!eligibleSetters.some(candidate => candidate.id === setterId)) {
      const preferredSetterId = subject?.id === 'team_hr-director'
        ? 'team_gov-government-hr'
        : 'team_hr-director';
      setSetterId(eligibleSetters.find(candidate => candidate.id === preferredSetterId)?.id ?? eligibleSetters[0].id);
    }
  }, [eligibleSetters, setterId, subject]);

  const loadGoals = useCallback(() => {
    if (!subjectId) return;
    setLoading(true); setErr(null);
    fetch(`/api/goals?subjectId=${encodeURIComponent(subjectId)}&period=${period}`)
      .then(r => r.json())
      .then(d => setGoals((d.goals ?? []).filter((g: Goal) => g.periodKey === periodKey || g.status === 'active')))
      .catch(() => setErr('목표를 불러오지 못했습니다'))
      .finally(() => setLoading(false));
  }, [subjectId, period, periodKey]);
  useEffect(() => { loadGoals(); }, [loadGoals]);

  const addGoal = async () => {
    const setter = eligibleSetters.find(candidate => candidate.id === setterId);
    if (!form.title.trim() || !subject || !setter) return;
    const res = await fetch('/api/goals', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subjectKind: subject.kind, subjectId: subject.id, period, periodKey,
        setterKind: setter.kind, setterId: setter.id,
        title: form.title.trim(), metric: form.metric.trim() || null, direction: form.direction,
        targetValue: form.target ? Number(form.target) : null, unit: form.unit.trim() || null,
      }),
    });
    if (res.ok) { setForm({ title: '', metric: '', target: '', unit: '', direction: 'increase' }); loadGoals(); }
    else setErr((await res.json().catch(() => null))?.error ?? '목표 생성 실패');
  };
  const patchGoal = async (goal: Goal, patch: Record<string, unknown>, actorRole: 'subject' | 'setter') => {
    const actor = actorRole === 'subject'
      ? subject
      : subjects.find(candidate => candidate.kind === goal.setterKind && candidate.id === goal.setterId) ?? null;
    if (!actor) { setErr('이 목표의 책임 주체를 확인할 수 없습니다'); return; }
    const res = await fetch(`/api/goals/${goal.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...patch, actorKind: actor.kind, actorId: actor.id }),
    });
    if (res.ok) loadGoals();
    else setErr((await res.json().catch(() => null))?.error ?? '목표 수정 실패');
  };
  const delGoal = async (goal: Goal) => {
    if (!window.confirm('이 목표를 삭제할까요?')) return;
    const setter = subjects.find(candidate => candidate.kind === goal.setterKind && candidate.id === goal.setterId);
    if (!setter) { setErr('기록된 목표 설정자만 삭제할 수 있습니다'); return; }
    const query = new URLSearchParams({ actorKind: setter.kind, actorId: setter.id });
    const res = await fetch(`/api/goals/${goal.id}?${query}`, { method: 'DELETE' });
    if (res.ok) loadGoals();
    else setErr((await res.json().catch(() => null))?.error ?? '목표 삭제 실패');
  };

  const overall = goals.length ? Math.round(goals.reduce((s, g) => s + g.attainment, 0) / goals.length) : 0;
  const shown = goals.filter(g => g.periodKey === periodKey);

  return (
    <div style={{ minHeight: '100vh', background: C.bg, color: C.ink, fontFamily: "'JetBrains Mono', monospace", padding: '20px 28px' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, marginBottom: 4 }}>
        <h1 style={{ fontSize: 20, margin: 0, fontWeight: 700 }}>🎯 목표 설정</h1>
        <span style={{ color: C.sub, fontSize: 12 }}>회사·팀별 목표를 설정하고 달성도를 기록·비교합니다 ({periodKey})</span>
      </div>

      {/* 컨트롤: 대상 + 기간 */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '16px 0', flexWrap: 'wrap' }}>
        <select value={subjectId} onChange={e => setSubjectId(e.target.value)}
          style={{ background: C.panel, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 10px', fontSize: 12, minWidth: 220 }}>
          <optgroup label="회사">
            {subjects.filter(s => s.kind === 'organization').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </optgroup>
          <optgroup label="팀">
            {subjects.filter(s => s.kind === 'team').map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </optgroup>
        </select>
        <div style={{ display: 'flex', gap: 2, background: C.panel, borderRadius: 6, padding: 3, border: `1px solid ${C.line}` }}>
          {PERIODS.map(p => (
            <button key={p.key} onClick={() => setPeriod(p.key)}
              style={{ background: period === p.key ? C.accent : 'transparent', color: period === p.key ? '#fff' : C.sub, border: 'none', borderRadius: 4, padding: '5px 12px', fontSize: 12, cursor: 'pointer' }}>
              {p.label}
            </button>
          ))}
        </div>
        {shown.length > 0 && (
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: C.sub, fontSize: 11 }}>전체 달성률</span>
            <span style={{ fontSize: 18, fontWeight: 700, color: barColor(overall) }}>{overall}%</span>
          </div>
        )}
      </div>

      {err && <div style={{ color: C.bad, fontSize: 12, marginBottom: 10 }}>{err}</div>}

      {/* 목표 목록 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {loading && <div style={{ color: C.sub, fontSize: 12 }}>불러오는 중…</div>}
        {!loading && shown.length === 0 && (
          <div style={{ color: C.sub, fontSize: 12, padding: '18px 0' }}>이 기간({periodKey})에 설정된 목표가 없습니다. 아래에서 추가하세요.</div>
        )}
        {shown.map(g => (
          <div key={g.id} style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 8, padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{g.title}</div>
                {g.metric && <div style={{ fontSize: 10.5, color: C.sub, marginTop: 2 }}>지표: {g.metric}</div>}
                <div style={{ fontSize: 10, color: C.sub, marginTop: 2 }}>
                  설정자: {subjects.find(candidate => candidate.kind === g.setterKind && candidate.id === g.setterId)?.name ?? g.setterId ?? '과거 기록(미식별)'}
                </div>
              </div>
              <span style={{ fontSize: 16, fontWeight: 700, color: barColor(g.attainment), fontVariantNumeric: 'tabular-nums' }}>{g.attainment}%</span>
              <button onClick={() => delGoal(g)} title="기록된 설정자 권한으로 삭제"
                style={{ background: 'transparent', color: C.sub, border: `1px solid ${C.line}`, borderRadius: 5, padding: '3px 7px', fontSize: 10, cursor: 'pointer' }}>✕</button>
            </div>
            {/* 진척 바 */}
            <div style={{ height: 7, background: C.chip, borderRadius: 4, marginTop: 9, overflow: 'hidden' }}>
              <div style={{ width: `${g.attainment}%`, height: '100%', background: barColor(g.attainment), transition: 'width .3s' }} />
            </div>
            {/* 현재/목표 편집 */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 9, fontSize: 11, flexWrap: 'wrap' }}>
              <span style={{ color: C.sub }}>현재</span>
              <input type="number" defaultValue={g.currentValue}
                onBlur={e => { const v = Number(e.target.value); if (v !== g.currentValue) patchGoal(g, { currentValue: v }, 'subject'); }}
                style={{ width: 74, background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 5, padding: '4px 6px', fontSize: 11 }} />
              <span style={{ color: C.sub }}>{g.direction === 'decrease' ? '↓' : '↑'} 목표 {g.targetValue ?? '—'} {g.unit ?? ''}</span>
              <select value={g.status} onChange={e => patchGoal(g, { status: e.target.value }, 'setter')}
                style={{ marginLeft: 'auto', background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 5, padding: '4px 6px', fontSize: 11 }}>
                <option value="active">진행중</option>
                <option value="met">달성</option>
                <option value="missed">미달</option>
                <option value="archived">보관</option>
              </select>
            </div>
            {/* 반성/개선 메모 */}
            <input placeholder="반성·개선 메모…" defaultValue={g.note ?? ''}
              onBlur={e => { const v = e.target.value.trim(); if (v !== (g.note ?? '')) patchGoal(g, { note: v }, 'subject'); }}
              style={{ width: '100%', marginTop: 8, background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 5, padding: '5px 8px', fontSize: 11, boxSizing: 'border-box' }} />
          </div>
        ))}
      </div>

      {/* 새 목표 추가 */}
      <div style={{ background: C.panel, border: `1px dashed ${C.line}`, borderRadius: 8, padding: '12px 14px', marginTop: 14 }}>
        <div style={{ fontSize: 11, color: C.sub, marginBottom: 8 }}>새 목표 추가 · {subject?.name ?? '대상 선택'} · {PERIODS.find(p => p.key === period)?.label} ({periodKey})</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <select value={setterId} onChange={e => setSetterId(e.target.value)} title="목표 설정 책임 주체"
            style={{ flex: '1 1 190px', minWidth: 0, maxWidth: '100%', background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 8px', fontSize: 12 }}>
            {eligibleSetters.map(candidate => <option key={`${candidate.kind}:${candidate.id}`} value={candidate.id}>설정: {candidate.name}</option>)}
          </select>
          <input placeholder="목표 (예: 태스크 성공률 95% 달성)" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
            style={{ flex: '2 1 260px', background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 10px', fontSize: 12 }} />
          <input placeholder="지표" value={form.metric} onChange={e => setForm({ ...form, metric: e.target.value })}
            style={{ flex: '1 1 120px', background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 10px', fontSize: 12 }} />
          <input placeholder="목표치" type="number" value={form.target} onChange={e => setForm({ ...form, target: e.target.value })}
            style={{ width: 90, background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 10px', fontSize: 12 }} />
          <select value={form.direction} onChange={e => setForm({ ...form, direction: e.target.value as 'increase' | 'decrease' })}
            title="증가형=높을수록 좋음, 감소형=낮을수록 좋음(예: 80→35)"
            style={{ background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 8px', fontSize: 12 }}>
            <option value="increase">↑ 증가</option>
            <option value="decrease">↓ 감소</option>
          </select>
          <input placeholder="단위" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })}
            style={{ width: 70, background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: '7px 10px', fontSize: 12 }} />
          <button onClick={addGoal} disabled={!form.title.trim() || !subject || !eligibleSetters.length}
            style={{ background: form.title.trim() && subject && eligibleSetters.length ? C.accent : C.chip, color: '#fff', border: 'none', borderRadius: 6, padding: '7px 16px', fontSize: 12, cursor: form.title.trim() ? 'pointer' : 'default' }}>
            추가
          </button>
        </div>
      </div>
    </div>
  );
}
