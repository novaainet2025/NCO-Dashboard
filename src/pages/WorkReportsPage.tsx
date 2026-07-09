import React, { useState, useEffect, useMemo } from 'react';

interface WorkReport {
  id: string;
  report_date: string;
  report_slot: 'am' | 'pm';
  subject_kind: 'organization' | 'team';
  subject_id: string;
  organization_id: string | null;
  team_id: string | null;
  org_root_id: string | null;
  org_parent_id: string | null;
  org_path: string;
  org_depth: number;
  unit_level: 'company' | 'department' | 'team';
  status: 'pending' | 'submitted' | 'late' | 'missed' | 'waived';
  due_at: string;
  submitted_at: string | null;
  lateness_minutes: number;
  title: string | null;
  body_md: string | null;
  // 백엔드 응답 보존 필드 (리뷰 Medium: 경계 유실 방지)
  subject_name?: string | null;
  source_task_id?: string | null;
  summary_json?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

// KST 고정 날짜 계산 — 브라우저 로컬 타임존과 무관하게 UTC+9 산술 (리뷰 High 반영)
function kstDateString(base?: Date, offsetDays = 0): string {
  const ms = (base ?? new Date()).getTime() + 9 * 3600_000 + offsetDays * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

// 'YYYY-MM-DD' 문자열을 일 단위로 이동 — UTC 자정 앵커라 타임존 영향 없음
function shiftDateString(dateStr: string, days: number): string {
  return new Date(Date.parse(`${dateStr}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export default function WorkReportsPage() {
  const [reports, setReports] = useState<WorkReport[]>([]);
  const [error, setError] = useState<boolean>(false);
  const [partialFail, setPartialFail] = useState<number>(0);

  // 오늘 날짜 (KST 고정)
  const [currentDate, setCurrentDate] = useState(() => kstDateString());

  const [selectedReport, setSelectedReport] = useState<WorkReport | null>(null);

  useEffect(() => {
    // 백엔드 GET /api/work-reports 는 (date, slot) 단건 조회 + camelCase 응답이라
    // 프론트 계약(스냅샷 배열 + snake_case)으로 경계에서 정규화한다.
    // 7일 제출율 계산을 위해 currentDate 포함 최근 7일 × am/pm 을 병렬 조회 후 병합.
    // KST 고정 산술 — currentDate(YYYY-MM-DD)를 UTC 자정으로 앵커 후 일 단위 오프셋
    const dates: string[] = [];
    const anchor = new Date(`${currentDate}T00:00:00Z`);
    for (let i = 6; i >= 0; i--) {
      dates.push(new Date(anchor.getTime() - i * 86_400_000).toISOString().slice(0, 10));
    }
    type ApiReport = Record<string, unknown>;
    const normalize = (r: ApiReport): WorkReport => ({
      id: String(r.id ?? ''),
      report_date: String(r.reportDate ?? ''),
      report_slot: (r.reportSlot === 'pm' ? 'pm' : 'am'),
      subject_kind: (r.subjectKind === 'team' ? 'team' : 'organization'),
      subject_id: String(r.subjectId ?? ''),
      organization_id: (r.organizationId as string | null) ?? null,
      team_id: (r.teamId as string | null) ?? null,
      org_root_id: (r.orgRootId as string | null) ?? null,
      org_parent_id: (r.orgParentId as string | null) ?? null,
      org_path: String(r.orgPath ?? ''),
      org_depth: Number(r.orgDepth ?? 0),
      unit_level: String(r.unitLevel ?? 'team') as WorkReport['unit_level'],
      status: String(r.status ?? 'pending') as WorkReport['status'],
      due_at: String(r.dueAt ?? ''),
      submitted_at: (r.submittedAt as string | null) ?? null,
      lateness_minutes: Number(r.latenessMinutes ?? 0),
      title: (r.title as string | null) ?? null,
      body_md: (r.bodyMd as string | null) ?? null,
      subject_name: (r.subjectName as string | null) ?? null,
      source_task_id: (r.sourceTaskId as string | null) ?? null,
      summary_json: typeof r.summaryJson === 'string' ? r.summaryJson : (r.summaryJson != null ? JSON.stringify(r.summaryJson) : null),
      created_at: (r.createdAt as string | null) ?? null,
      updated_at: (r.updatedAt as string | null) ?? null,
    });
    let cancelled = false;
    Promise.all(
      dates.flatMap(d => (['am', 'pm'] as const).map(slot =>
        fetch(`http://localhost:6200/api/work-reports?date=${d}&slot=${slot}`)
          .then(res => (res.ok ? res.json() : null))
          .catch(() => null),
      )),
    ).then(results => {
      if (cancelled) return;
      const ok = results.filter(Boolean) as Array<{ reports?: ApiReport[] }>;
      if (ok.length === 0) {
        setError(true);
        setPartialFail(0);
        setReports([]);
        return;
      }
      const merged = ok.flatMap(x => Array.isArray(x.reports) ? x.reports : []).map(normalize);
      setReports(merged);
      setError(false);
      setPartialFail(results.length - ok.length); // 부분 실패 은닉 방지 (리뷰 Medium)
    });
    return () => { cancelled = true; };
  }, [currentDate]);

  // KPI 계산 (선택된 currentDate 기준)
  const todayReports = useMemo(() => reports.filter(r => r.report_date === currentDate && r.status !== 'waived'), [reports, currentDate]);
  
  const unsubmittedCount = todayReports.filter(r => r.status === 'missed' || r.status === 'pending').length;
  const lateCount = todayReports.filter(r => r.status === 'late').length;
  const totalDue = todayReports.length;
  const submittedCount = todayReports.filter(r => r.status === 'submitted' || r.status === 'late').length;
  const submissionRate = totalDue > 0 ? Math.round((submittedCount / totalDue) * 100) : 0;

  // 트리 구조 생성
  // 유니크 조직/팀 목록 추출
  const subjects = useMemo(() => {
    const map = new Map<string, {
      id: string, path: string, level: string,
      am?: WorkReport, pm?: WorkReport,
      last7Days: WorkReport[]
    }>();

    // currentDate 기준 7일 전 계산 (UTC 앵커 산술 — 로컬 타임존 무관)
    const weekAgoStr = shiftDateString(currentDate, -7);

    reports.forEach(r => {
      const key = `${r.subject_kind}:${r.subject_id}`;
      if (!map.has(key)) {
        map.set(key, {
          id: r.subject_id, path: r.org_path, level: r.unit_level,
          last7Days: []
        });
      }
      const item = map.get(key)!;
      
      // 오늘 데이터
      if (r.report_date === currentDate) {
        if (r.report_slot === 'am') item.am = r;
        if (r.report_slot === 'pm') item.pm = r;
      }
      // 최근 7일 데이터 (오늘 제외 여부 상관없이 7일 내)
      if (r.report_date >= weekAgoStr && r.report_date <= currentDate && r.status !== 'waived') {
        item.last7Days.push(r);
      }
    });

    // 정렬: org_path 기준 오름차순 (트리 형태가 되도록)
    return Array.from(map.values()).sort((a, b) => a.path.localeCompare(b.path));
  }, [reports, currentDate]);

  // 날짜 이동 (문자열 산술 — 타임존 무관)
  const handlePrevDay = () => setCurrentDate(shiftDateString(currentDate, -1));
  const handleNextDay = () => setCurrentDate(shiftDateString(currentDate, 1));

  const getStatusColor = (status?: string) => {
    switch(status) {
      case 'submitted': return '#4CAF50';
      case 'late': return '#FFB74D';
      case 'missed': return '#EF5350';
      case 'pending': return '#757575';
      case 'waived': return '#424242';
      default: return '#333';
    }
  };
  
  const getStatusLabel = (status?: string) => {
    switch(status) {
      case 'submitted': return '제출';
      case 'late': return '지각';
      case 'missed': return '미제출';
      case 'pending': return '대기';
      case 'waived': return '면제';
      default: return '-';
    }
  };

  const renderStatusBadge = (r?: WorkReport) => {
    if (!r) return <span style={{ color: '#555' }}>-</span>;
    return (
      <div 
        onClick={(e) => { e.stopPropagation(); setSelectedReport(r); }}
        style={{
          display: 'inline-block',
          padding: '2px 6px',
          borderRadius: '4px',
          backgroundColor: getStatusColor(r.status) + '22',
          border: `1px solid ${getStatusColor(r.status)}55`,
          color: getStatusColor(r.status),
          fontSize: '11px',
          cursor: 'pointer',
        }}
      >
        {getStatusLabel(r.status)}
      </div>
    );
  };

  return (
    <div style={{
      // 100vh 고정: 라우트 부모가 높이를 보장하지 않아 100%가 붕괴 → 페이지가 뷰포트를
      // 넘게 자라며 드로어 하단 잘림 + 내부 스크롤 미작동 (2026-07-08 스크린샷 T1)
      width: '100%', height: '100vh', display: 'flex', flexDirection: 'column',
      backgroundColor: '#070714', color: '#fff', fontFamily: "'JetBrains Mono', monospace",
      position: 'relative', overflow: 'hidden'
    }}>
      {/* Top KPI Header */}
      <div style={{ display: 'flex', alignItems: 'center', padding: '16px 24px', borderBottom: '1px solid #1a2a3a', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button onClick={handlePrevDay} style={{ background: '#12122a', border: '1px solid #2a2a4e', color: '#fff', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer' }}>◀</button>
          <span style={{ fontSize: '14px', fontWeight: 'bold' }}>{currentDate}</span>
          <button onClick={handleNextDay} style={{ background: '#12122a', border: '1px solid #2a2a4e', color: '#fff', padding: '4px 8px', borderRadius: '4px', cursor: 'pointer' }}>▶</button>
        </div>
        
        <div style={{ flex: 1 }} />

        <div style={{ display: 'flex', gap: '16px' }}>
          <div style={{ background: '#12122a', border: '1px solid #2a2a4e', padding: '8px 16px', borderRadius: '6px', textAlign: 'center' }}>
            <div style={{ fontSize: '10px', color: '#8899bb' }}>오늘 미제출</div>
            <div style={{ fontSize: '16px', color: '#EF5350', fontWeight: 'bold' }}>{unsubmittedCount}</div>
          </div>
          <div style={{ background: '#12122a', border: '1px solid #2a2a4e', padding: '8px 16px', borderRadius: '6px', textAlign: 'center' }}>
            <div style={{ fontSize: '10px', color: '#8899bb' }}>지각</div>
            <div style={{ fontSize: '16px', color: '#FFB74D', fontWeight: 'bold' }}>{lateCount}</div>
          </div>
          <div style={{ background: '#12122a', border: '1px solid #2a2a4e', padding: '8px 16px', borderRadius: '6px', textAlign: 'center' }}>
            <div style={{ fontSize: '10px', color: '#8899bb' }}>제출율</div>
            <div style={{ fontSize: '16px', color: '#4CAF50', fontWeight: 'bold' }}>{submissionRate}%</div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Table Area */}
        <div style={{ flex: 1, padding: '24px', overflowY: 'auto' }}>
          {partialFail > 0 && !error && (
            <div style={{ color: '#FFB74D', fontSize: '11px', marginBottom: '8px' }}>
              ⚠ 일부 데이터 조회 실패 ({partialFail}/14 요청) — 표시된 수치가 불완전할 수 있습니다
            </div>
          )}
          {error ? (
            <div style={{ color: '#8899bb', textAlign: 'center', marginTop: '40px' }}>
              백엔드 서버에 연결할 수 없습니다. 빈 상태 UI를 표시합니다.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #2a2a4e', color: '#8899bb', fontSize: '12px' }}>
                  <th style={{ padding: '8px 12px' }}>조직 / 팀</th>
                  <th style={{ padding: '8px 12px', width: '100px', textAlign: 'center' }}>오늘 AM</th>
                  <th style={{ padding: '8px 12px', width: '100px', textAlign: 'center' }}>오늘 PM</th>
                  <th style={{ padding: '8px 12px', width: '120px', textAlign: 'center' }}>7일 제출율</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map(s => {
                  const indent = (s.path.match(/\//g) || []).length * 20;
                  
                  // 7일 제출율 계산
                  const total7 = s.last7Days.length;
                  const done7 = s.last7Days.filter(r => r.status === 'submitted' || r.status === 'late').length;
                  const rate7 = total7 > 0 ? Math.round((done7 / total7) * 100) : 0;
                  
                  return (
                    <tr key={s.id} style={{ borderBottom: '1px solid #1a2a3a', cursor: 'pointer', transition: 'background 0.2s' }}
                        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#12122a'}
                        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <td style={{ padding: '10px 12px', fontSize: '12px' }}>
                        <div style={{ paddingLeft: `${indent}px`, display: 'flex', alignItems: 'center' }}>
                          <span style={{ 
                            color: s.level === 'team' ? '#29B6F6' : '#fff',
                            fontWeight: s.level === 'team' ? 'normal' : 'bold' 
                          }}>
                            {s.level === 'team' ? '↳ ' : ''}{s.id}
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        {renderStatusBadge(s.am)}
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                        {renderStatusBadge(s.pm)}
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontSize: '11px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
                          <div style={{ width: '40px', height: '4px', background: '#2a2a4e', borderRadius: '2px', overflow: 'hidden' }}>
                            <div style={{ width: `${rate7}%`, height: '100%', background: rate7 >= 80 ? '#4CAF50' : rate7 >= 50 ? '#FFB74D' : '#EF5350' }} />
                          </div>
                          <span style={{ color: '#8899bb', width: '30px' }}>{rate7}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {subjects.length === 0 && !error && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: '40px', color: '#8899bb' }}>
                      업무보고 데이터가 없습니다.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Right Drawer */}
        {selectedReport && (
          <div style={{
            width: '320px', borderLeft: '1px solid #1a2a3a', background: '#0a0a1a',
            padding: '20px', display: 'flex', flexDirection: 'column', overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ margin: 0, fontSize: '14px', color: '#fff' }}>업무보고 상세</h3>
              <button onClick={() => setSelectedReport(null)} style={{ background: 'none', border: 'none', color: '#8899bb', cursor: 'pointer', fontSize: '16px' }}>✕</button>
            </div>
            
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '11px', color: '#8899bb', marginBottom: '4px' }}>조직 / 팀</div>
              <div style={{ fontSize: '13px', color: '#29B6F6' }}>{selectedReport.org_path.split('/').pop() || selectedReport.subject_id}</div>
            </div>
            
            <div style={{ marginBottom: '16px', display: 'flex', gap: '16px' }}>
              <div>
                <div style={{ fontSize: '11px', color: '#8899bb', marginBottom: '4px' }}>일시</div>
                <div style={{ fontSize: '13px' }}>{selectedReport.report_date} {selectedReport.report_slot.toUpperCase()}</div>
              </div>
              <div>
                <div style={{ fontSize: '11px', color: '#8899bb', marginBottom: '4px' }}>상태</div>
                <div style={{ fontSize: '13px' }}>{renderStatusBadge(selectedReport)}</div>
              </div>
            </div>

            <div style={{ flex: 1, borderTop: '1px solid #1a2a3a', paddingTop: '16px' }}>
              <div style={{ fontSize: '11px', color: '#8899bb', marginBottom: '8px' }}>본문</div>
              <div style={{ 
                fontSize: '12px', lineHeight: '1.6', color: '#ddd', whiteSpace: 'pre-wrap',
                background: '#12122a', padding: '12px', borderRadius: '6px', border: '1px solid #2a2a4e'
              }}>
                {selectedReport.body_md || '작성된 본문이 없습니다.'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
