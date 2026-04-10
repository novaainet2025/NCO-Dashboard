/**
 * Real Security Scan Panel
 *
 * 실제 npm audit 기반 취약점 스캔 및 수정 패널
 * - 시뮬레이션 없이 실제 취약점만 표시
 * - 실제 npm audit fix 실행
 */

import React, { useState, useCallback } from 'react';
import {
  Shield,
  Scan,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Package,
  Wrench,
  Play,
  FileText,
  ChevronDown,
  ChevronUp,
  Loader2,
  Info,
  AlertCircle,
} from 'lucide-react';

// =======================
// Types
// =======================

interface NpmVulnerability {
  id: string;
  package: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  range: string;
  fixAvailable: boolean | { name: string; version: string; isSemVerMajor: boolean };
  via: string[];
  effects: string[];
  nodes: string[];
}

interface ScanResult {
  success: boolean;
  scanType: string;
  scanTime: string;
  workspacePath: string;
  vulnerabilities: NpmVulnerability[];
  metadata: {
    vulnerabilities: {
      total: number;
      critical: number;
      high: number;
      moderate: number;
      low: number;
      info: number;
    };
    dependencies: {
      total: number;
    };
  };
  summary: {
    total: number;
    critical: number;
    high: number;
    moderate: number;
    low: number;
    info: number;
  };
}

interface FixReport {
  success: boolean;
  report: {
    generatedAt: string;
    summary: {
      total: number;
      open: number;
      fixed: number;
      npmAuditFindings: number;
      fixRate: number;
    };
    bySeverity: Record<string, { open: number; fixed: number }>;
    recentFixes: Array<{
      id: string;
      title: string;
      severity: string;
      fixedAt: number;
      fixedBy: string;
      package: string;
    }>;
    recommendations: string[];
  };
}

// =======================
// Severity Colors
// =======================

const SEVERITY_COLORS: Record<string, string> = {
  critical: 'bg-red-500/20 text-red-400 border-red-500/30',
  high: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  info: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
};

const SEVERITY_LABELS: Record<string, string> = {
  critical: '치명적',
  high: '높음',
  medium: '보통',
  low: '낮음',
  info: '정보',
};

// =======================
// Vulnerability Card
// =======================

function VulnerabilityCard({ vuln, onFix }: { vuln: NpmVulnerability; onFix?: () => void }) {
  const [expanded, setExpanded] = useState(false);

  const fixInfo = typeof vuln.fixAvailable === 'object'
    ? `${vuln.fixAvailable.name}@${vuln.fixAvailable.version}${vuln.fixAvailable.isSemVerMajor ? ' (major)' : ''}`
    : vuln.fixAvailable ? 'npm audit fix' : 'Manual review required';

  return (
    <div className="bg-card border rounded-lg p-4 space-y-3">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Package className="w-5 h-5 text-muted-foreground" />
          <div>
            <h4 className="font-semibold">{vuln.package}</h4>
            <p className="text-sm text-muted-foreground">Range: {vuln.range}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${SEVERITY_COLORS[vuln.severity]}`}>
            {SEVERITY_LABELS[vuln.severity]}
          </span>
          <button
            onClick={() => setExpanded(!expanded)}
            className="p-1 hover:bg-muted rounded"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="space-y-3 pt-3 border-t">
          <div>
            <p className="text-sm font-medium mb-1">취약점 경로 (via):</p>
            <p className="text-sm text-muted-foreground">
              {Array.isArray(vuln.via) ? vuln.via.join(' → ') : vuln.via}
            </p>
          </div>

          {vuln.effects && vuln.effects.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-1">영향받는 패키지:</p>
              <div className="flex flex-wrap gap-1">
                {vuln.effects.map((effect, i) => (
                  <span key={i} className="px-2 py-0.5 bg-muted rounded text-xs">
                    {effect}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              {vuln.fixAvailable ? (
                <>
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span className="text-sm text-green-500">수정 가능: {fixInfo}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="w-4 h-4 text-yellow-500" />
                  <span className="text-sm text-yellow-500">수동 검토 필요</span>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =======================
// Fix Report Card
// =======================

function FixReportCard({ report }: { report: FixReport['report'] }) {
  return (
    <div className="bg-card border rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold flex items-center gap-2">
          <FileText className="w-5 h-5" />
          수정 리포트
        </h3>
        <span className="text-sm text-muted-foreground">
          {new Date(report.generatedAt).toLocaleString()}
        </span>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-4 gap-4">
        <div className="text-center p-3 bg-muted rounded-lg">
          <div className="text-2xl font-bold">{report.summary.total}</div>
          <div className="text-xs text-muted-foreground">전체</div>
        </div>
        <div className="text-center p-3 bg-green-500/10 rounded-lg">
          <div className="text-2xl font-bold text-green-500">{report.summary.fixed}</div>
          <div className="text-xs text-muted-foreground">수정됨</div>
        </div>
        <div className="text-center p-3 bg-red-500/10 rounded-lg">
          <div className="text-2xl font-bold text-red-500">{report.summary.open}</div>
          <div className="text-xs text-muted-foreground">미해결</div>
        </div>
        <div className="text-center p-3 bg-blue-500/10 rounded-lg">
          <div className="text-2xl font-bold text-blue-500">{report.summary.fixRate}%</div>
          <div className="text-xs text-muted-foreground">해결률</div>
        </div>
      </div>

      {/* By Severity */}
      <div className="space-y-2">
        <h4 className="text-sm font-medium">심각도별 현황</h4>
        <div className="space-y-1">
          {Object.entries(report.bySeverity).map(([severity, counts]) => (
            <div key={severity} className="flex items-center justify-between text-sm">
              <span className={`px-2 py-0.5 rounded text-xs ${SEVERITY_COLORS[severity] || 'bg-gray-500/20'}`}>
                {SEVERITY_LABELS[severity] || severity}
              </span>
              <span>
                <span className="text-green-500">{counts.fixed} 수정</span>
                {' / '}
                <span className="text-red-500">{counts.open} 미해결</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recommendations */}
      {report.recommendations && report.recommendations.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">권장 사항</h4>
          <ul className="space-y-1">
            {report.recommendations.map((rec, i) => (
              <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Recent Fixes */}
      {report.recentFixes && report.recentFixes.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">최근 수정</h4>
          <div className="space-y-1">
            {report.recentFixes.slice(0, 5).map((fix) => (
              <div key={fix.id} className="flex items-center justify-between text-sm p-2 bg-muted/50 rounded">
                <span>{fix.package || fix.title}</span>
                <span className="text-muted-foreground">
                  {new Date(fix.fixedAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// =======================
// Main Panel
// =======================

export function RealSecurityScanPanel() {
  const [isScanning, setIsScanning] = useState(false);
  const [isFixing, setIsFixing] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [fixReport, setFixReport] = useState<FixReport['report'] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fixMode, setFixMode] = useState<'dryRun' | 'normal' | 'force'>('dryRun');

  // Execute npm audit
  const runScan = useCallback(async () => {
    setIsScanning(true);
    setError(null);

    try {
      const response = await fetch('/api/security/npm-audit');
      const data = await response.json();

      if (data.success) {
        setScanResult(data);
      } else {
        setError(data.error || 'Scan failed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setIsScanning(false);
    }
  }, []);

  // Register to findings and scan
  const runScanAndRegister = useCallback(async () => {
    setIsScanning(true);
    setError(null);

    try {
      const response = await fetch('/api/security/scan-real', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await response.json();

      if (data.success) {
        // Also fetch updated report
        const reportRes = await fetch('/api/security/fix-report');
        const reportData = await reportRes.json();
        if (reportData.success) {
          setFixReport(reportData.report);
        }

        // Re-run scan to show current state
        await runScan();
      } else {
        setError(data.error || 'Scan failed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setIsScanning(false);
    }
  }, [runScan]);

  // Apply fix
  const applyFix = useCallback(async () => {
    setIsFixing(true);
    setError(null);

    try {
      const response = await fetch('/api/security/apply-real-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dryRun: fixMode === 'dryRun',
          force: fixMode === 'force',
        }),
      });
      const data = await response.json();

      if (data.success) {
        // Refresh scan results
        await runScan();

        // Fetch updated report
        const reportRes = await fetch('/api/security/fix-report');
        const reportData = await reportRes.json();
        if (reportData.success) {
          setFixReport(reportData.report);
        }
      } else {
        setError(data.error || 'Fix failed');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
    } finally {
      setIsFixing(false);
    }
  }, [fixMode, runScan]);

  // Load report on mount
  React.useEffect(() => {
    const loadReport = async () => {
      try {
        const response = await fetch('/api/security/fix-report');
        const data = await response.json();
        if (data.success) {
          setFixReport(data.report);
        }
      } catch {
        // Ignore
      }
    };
    loadReport();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="w-6 h-6 text-blue-500" />
          <div>
            <h2 className="text-xl font-bold">실제 보안 스캔</h2>
            <p className="text-sm text-muted-foreground">npm audit 기반 실제 취약점 검사</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={runScan}
            disabled={isScanning}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 transition"
          >
            {isScanning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Scan className="w-4 h-4" />
            )}
            빠른 스캔
          </button>
          <button
            onClick={runScanAndRegister}
            disabled={isScanning}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 transition"
          >
            {isScanning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4" />
            )}
            전체 스캔 및 등록
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-3">
          <XCircle className="w-5 h-5 text-red-500" />
          <span className="text-red-500">{error}</span>
        </div>
      )}

      {/* Scan Result Summary */}
      {scanResult && (
        <div className="bg-card border rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold">스캔 결과</h3>
            <span className="text-sm text-muted-foreground">
              {new Date(scanResult.scanTime).toLocaleString()}
            </span>
          </div>

          {/* Summary Stats */}
          <div className="grid grid-cols-6 gap-4 mb-4">
            <div className="text-center p-3 bg-muted rounded-lg">
              <div className="text-2xl font-bold">{scanResult.summary.total}</div>
              <div className="text-xs text-muted-foreground">전체</div>
            </div>
            <div className="text-center p-3 bg-red-500/10 rounded-lg">
              <div className="text-2xl font-bold text-red-500">{scanResult.summary.critical}</div>
              <div className="text-xs text-muted-foreground">치명적</div>
            </div>
            <div className="text-center p-3 bg-orange-500/10 rounded-lg">
              <div className="text-2xl font-bold text-orange-500">{scanResult.summary.high}</div>
              <div className="text-xs text-muted-foreground">높음</div>
            </div>
            <div className="text-center p-3 bg-yellow-500/10 rounded-lg">
              <div className="text-2xl font-bold text-yellow-500">{scanResult.summary.moderate}</div>
              <div className="text-xs text-muted-foreground">보통</div>
            </div>
            <div className="text-center p-3 bg-blue-500/10 rounded-lg">
              <div className="text-2xl font-bold text-blue-500">{scanResult.summary.low}</div>
              <div className="text-xs text-muted-foreground">낮음</div>
            </div>
            <div className="text-center p-3 bg-gray-500/10 rounded-lg">
              <div className="text-2xl font-bold text-gray-500">{scanResult.summary.info}</div>
              <div className="text-xs text-muted-foreground">정보</div>
            </div>
          </div>

          {/* Fix Actions */}
          {scanResult.vulnerabilities.length > 0 && (
            <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2">
                <select
                  value={fixMode}
                  onChange={(e) => setFixMode(e.target.value as 'dryRun' | 'normal' | 'force')}
                  className="px-3 py-2 bg-background border rounded-lg"
                >
                  <option value="dryRun">Dry Run (미리보기)</option>
                  <option value="normal">일반 수정</option>
                  <option value="force">강제 수정 (major 포함)</option>
                </select>
                <button
                  onClick={applyFix}
                  disabled={isFixing}
                  className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 transition"
                >
                  {isFixing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wrench className="w-4 h-4" />
                  )}
                  npm audit fix 실행
                </button>
              </div>
              <p className="text-sm text-muted-foreground">
                {fixMode === 'dryRun' && '실제 변경 없이 미리보기만 실행합니다.'}
                {fixMode === 'normal' && 'semver 호환 범위 내에서 수정합니다.'}
                {fixMode === 'force' && '⚠️ Breaking changes가 포함될 수 있습니다.'}
              </p>
            </div>
          )}

          {/* Vulnerability List */}
          {scanResult.vulnerabilities.length > 0 ? (
            <div className="space-y-3 mt-4">
              <h4 className="font-medium">취약점 목록 ({scanResult.vulnerabilities.length})</h4>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {scanResult.vulnerabilities.map((vuln) => (
                  <VulnerabilityCard key={vuln.id} vuln={vuln} />
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-3 p-8 text-green-500">
              <CheckCircle className="w-8 h-8" />
              <span className="text-lg font-medium">취약점이 발견되지 않았습니다!</span>
            </div>
          )}
        </div>
      )}

      {/* Fix Report */}
      {fixReport && <FixReportCard report={fixReport} />}

      {/* Info */}
      <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
        <h4 className="font-medium text-blue-500 mb-2 flex items-center gap-2">
          <Info className="w-4 h-4" />
          실제 보안 스캔 안내
        </h4>
        <ul className="text-sm text-muted-foreground space-y-1">
          <li>• <strong>빠른 스캔</strong>: npm audit 실행 결과만 표시 (DB에 저장하지 않음)</li>
          <li>• <strong>전체 스캔 및 등록</strong>: 스캔 결과를 Findings DB에 등록</li>
          <li>• <strong>Dry Run</strong>: 실제 수정 없이 어떤 패키지가 업데이트되는지 미리 확인</li>
          <li>• <strong>강제 수정</strong>: semver major 버전 변경도 포함하여 수정 (주의 필요)</li>
          <li>• 시뮬레이션 데이터 없이 실제 프로젝트 의존성만 검사합니다.</li>
        </ul>
      </div>
    </div>
  );
}

export default RealSecurityScanPanel;
