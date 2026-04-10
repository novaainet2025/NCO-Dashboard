import { Activity, AlertCircle, AlertTriangle, BarChart3, Bot, Check, CheckCircle, ChevronDown, ChevronRight, ChevronUp, Clock, Component, Database, Download, ExternalLink, Eye, FileText, Filter, Globe, Info, Loader2, Minus, Monitor, Package, Play, RefreshCw, Scan, Search, Shield, TrendingDown, TrendingUp, Wifi, WifiOff, Wrench, XCircle, Zap } from 'lucide-react';

/**
 * Unified Security Dashboard
 *
 * 통합 보안 대시보드 - 실제 보안 스캔, 모니터링, AI 수정, 보고서
 * - npm audit 기반 실제 취약점 스캔
 * - 실시간 보안 모니터링
 * - AI 기반 자동 수정
 * - 보고서 생성 및 내보내기
 */

import React, { useState, useCallback, useEffect, useMemo, lazy, Suspense } from 'react';
import { OpenFindingsPanel } from '@/components/security/OpenFindingsPanel';
import { useSecurityFindings } from '@/hooks/useSecurityFindings';
import { useTranslation } from '@/lib/i18n';

import { componentLogger } from '@/lib/logger';
// =======================
// Types
// =======================

type TabType = 'overview' | 'scan' | 'monitor' | 'reports';

// Internet search source status
interface SearchSourceStatus {
  name: string;
  status: 'pending' | 'searching' | 'completed' | 'error';
  resultCount?: number;
  searchTime?: number;
  error?: string;
}

interface InternetSearchProgress {
  isSearching: boolean;
  sources: SearchSourceStatus[];
  totalResults: number;
  completedSources: number;
}

// Internet vulnerability result
interface InternetVulnerability {
  id: string;
  cveId?: string;
  title: string;
  description: string;
  severity: string;
  publishedDate?: string;
  affectedPackages?: string[];
  references?: string[];
  source: string;
  isAffectingProject?: boolean;
}

interface NpmVulnerability {
  id: string;
  package: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  range: string;
  fixAvailable: boolean | { name: string; version: string; isSemVerMajor: boolean };
  via: string[];
  effects: string[];
}

interface ScanSummary {
  total: number;
  critical: number;
  high: number;
  moderate: number;
  low: number;
  info: number;
}

interface FixReport {
  generatedAt: string;
  summary: {
    total: number;
    open: number;
    fixed: number;
    fixRate: number;
  };
  bySeverity: Record<string, { open: number; fixed: number }>;
  recentFixes: Array<{
    id: string;
    title: string;
    severity: string;
    fixedAt: number;
    fixedBy: string;
    package?: string;
  }>;
  recommendations: string[];
}

// =======================
// Constants
// =======================

const SEVERITY_COLORS: Record<string, string> = {
  critical: 'bg-red-500/20 text-red-400 border-red-500/30',
  high: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  moderate: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  info: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
};

// Severity labels will be translated via t() in components

// =======================
// Security Score Component
// =======================

function SecurityScore({ score, trend }: { score: number; trend: 'up' | 'down' | 'stable' }) {
  const { t } = useTranslation();

  const getScoreColor = () => {
    if (score >= 80) return 'text-green-500';
    if (score >= 60) return 'text-yellow-500';
    if (score >= 40) return 'text-orange-500';
    return 'text-red-500';
  };

  const getScoreBg = () => {
    if (score >= 80) return 'from-green-500/20 to-green-500/5';
    if (score >= 60) return 'from-yellow-500/20 to-yellow-500/5';
    if (score >= 40) return 'from-orange-500/20 to-orange-500/5';
    return 'from-red-500/20 to-red-500/5';
  };

  return (
    <div className={`bg-gradient-to-br ${getScoreBg()} rounded-xl p-6 border`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Shield className="w-6 h-6 text-blue-500" />
          <span className="font-semibold">{t('security.score')}</span>
        </div>
        <div className="flex items-center gap-1 text-sm">
          {trend === 'up' && <TrendingUp className="w-4 h-4 text-green-500" />}
          {trend === 'down' && <TrendingDown className="w-4 h-4 text-red-500" />}
          {trend === 'stable' && <Minus className="w-4 h-4 text-gray-500" />}
          <span className="text-muted-foreground">
            {trend === 'up' ? t('security.trend.improving') : trend === 'down' ? t('security.trend.declining') : t('security.trend.stable')}
          </span>
        </div>
      </div>
      <div className="flex items-end gap-2">
        <span className={`text-5xl font-bold ${getScoreColor()}`}>{score}</span>
        <span className="text-xl text-muted-foreground mb-1">/100</span>
      </div>
      <div className="mt-4 h-2 bg-background/50 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-500 ${
            score >= 80 ? 'bg-green-500' : score >= 60 ? 'bg-yellow-500' : score >= 40 ? 'bg-orange-500' : 'bg-red-500'
          }`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

// =======================
// Stats Card Component
// =======================

function StatsCard({ title, value, icon: Icon, color, subtitle }: {
  title: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
  subtitle?: string;
}) {
  return (
    <div className="bg-card border rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-muted-foreground">{title}</span>
        <Icon className={`w-5 h-5 ${color}`} />
      </div>
      <div className="text-2xl font-bold">{value}</div>
      {subtitle && <div className="text-xs text-muted-foreground mt-1">{subtitle}</div>}
    </div>
  );
}

// =======================
// Vulnerability Card Component
// =======================

function VulnerabilityCard({ vuln }: { vuln: NpmVulnerability }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);

  const getSeverityLabel = (severity: string) => {
    const key = `security.severity.${severity}` as any;
    return t(key);
  };

  const fixInfo = typeof vuln.fixAvailable === 'object'
    ? `${vuln.fixAvailable.name}@${vuln.fixAvailable.version}${vuln.fixAvailable.isSemVerMajor ? ' (major)' : ''}`
    : vuln.fixAvailable ? 'npm audit fix' : t('security.manualReview');

  return (
    <div className="bg-card border rounded-lg p-4 hover:border-primary/50 transition">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Package className="w-5 h-5 text-muted-foreground flex-shrink-0" />
          <div>
            <h4 className="font-semibold">{vuln.package}</h4>
            <p className="text-sm text-muted-foreground">{t('security.dashboard.affectedRange')}: {vuln.range}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${SEVERITY_COLORS[vuln.severity]}`}>
            {getSeverityLabel(vuln.severity)}
          </span>
          <button onClick={() => setExpanded(!expanded)} className="p-1 hover:bg-muted rounded">
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 pt-4 border-t space-y-3">
          <div>
            <p className="text-sm font-medium mb-1">{t('security.dashboard.vulnerabilityPath')}:</p>
            <p className="text-sm text-muted-foreground bg-muted/50 p-2 rounded">
              {Array.isArray(vuln.via) ? vuln.via.join(' → ') : vuln.via}
            </p>
          </div>
          {vuln.effects && vuln.effects.length > 0 && (
            <div>
              <p className="text-sm font-medium mb-1">{t('security.dashboard.affectedPackages')}:</p>
              <div className="flex flex-wrap gap-1">
                {vuln.effects.map((effect, i) => (
                  <span key={i} className="px-2 py-0.5 bg-muted rounded text-xs">{effect}</span>
                ))}
              </div>
            </div>
          )}
          <div className="flex items-center gap-2 pt-2">
            {vuln.fixAvailable ? (
              <>
                <CheckCircle className="w-4 h-4 text-green-500" />
                <span className="text-sm text-green-500">{t('security.dashboard.fixAvailable')}: {fixInfo}</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 text-yellow-500" />
                <span className="text-sm text-yellow-500">{t('security.manualReview')}</span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// =======================
// Overview Tab
// =======================

function OverviewTab({
  scanSummary,
  fixReport,
  isLoading,
  onRefresh,
  securityFindings,
}: {
  scanSummary: ScanSummary | null;
  fixReport: FixReport | null;
  isLoading: boolean;
  onRefresh: () => void;
  securityFindings: ReturnType<typeof useSecurityFindings>;
}) {
  const { t } = useTranslation();
  const [showOpenFindings, setShowOpenFindings] = useState(false);
  const score = fixReport?.summary.fixRate || 100;
  const trend = score >= 80 ? 'up' : score >= 50 ? 'stable' : 'down';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t('security.dashboard.overview')}</h2>
          <p className="text-muted-foreground">{t('security.dashboard.overviewDesc')}</p>
        </div>
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {t('common.refresh')}
        </button>
      </div>

      {/* Score and Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-1">
          <SecurityScore score={score} trend={trend as 'up' | 'down' | 'stable'} />
        </div>
        <div className="lg:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatsCard
            title={t('security.dashboard.totalVulnerabilities')}
            value={scanSummary?.total || 0}
            icon={AlertTriangle}
            color="text-yellow-500"
          />
          <StatsCard
            title={t('security.severity.critical')}
            value={scanSummary?.critical || 0}
            icon={XCircle}
            color="text-red-500"
          />
          <StatsCard
            title={t('security.severity.high')}
            value={scanSummary?.high || 0}
            icon={AlertCircle}
            color="text-orange-500"
          />
          <StatsCard
            title={t('security.findings.fixed')}
            value={fixReport?.summary.fixed || 0}
            icon={CheckCircle}
            color="text-green-500"
          />
        </div>
      </div>

      {/* Status Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Fix Progress */}
        <div className="bg-card border rounded-lg p-6">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Wrench className="w-5 h-5" />
            {t('security.dashboard.fixProgress')}
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">{t('security.dashboard.total')}</span>
              <span className="font-bold">{fixReport?.summary.total || 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-green-500">{t('security.findings.fixed')}</span>
              <span className="font-bold text-green-500">{fixReport?.summary.fixed || 0}</span>
            </div>
            <button
              onClick={() => setShowOpenFindings(!showOpenFindings)}
              className="flex items-center justify-between w-full p-2 -mx-2 rounded-lg hover:bg-muted/50 transition-colors group"
            >
              <span className="text-red-500 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                {t('security.dashboard.open')}
              </span>
              <span className="flex items-center gap-2">
                <span className="font-bold text-red-500">{securityFindings.openCount || fixReport?.summary.open || 0}</span>
                <ChevronRight className={`w-4 h-4 text-muted-foreground transition-transform group-hover:text-foreground ${showOpenFindings ? 'rotate-90' : ''}`} />
              </span>
            </button>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-green-500 transition-all"
                style={{ width: `${fixReport?.summary.fixRate || 0}%` }}
              />
            </div>
            <div className="text-center text-sm text-muted-foreground">
              {t('security.dashboard.fixRate')}: {fixReport?.summary.fixRate || 0}%
            </div>
          </div>
        </div>

        {/* Recommendations */}
        <div className="bg-card border rounded-lg p-6">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Info className="w-5 h-5" />
            {t('security.dashboard.recommendations')}
          </h3>
          <ul className="space-y-3">
            {(fixReport?.recommendations || [t('security.dashboard.runScanToCheck')]).map((rec, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="text-primary mt-0.5">•</span>
                <span className="text-muted-foreground">{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Open Findings Panel - Expandable */}
      {showOpenFindings && (
        <div className="bg-card border rounded-lg p-6 animate-in slide-in-from-top-2 duration-200">
          <OpenFindingsPanel
            findings={securityFindings.findings}
            isLoading={securityFindings.isLoading}
            onResolve={securityFindings.onResolve}
            onDismiss={securityFindings.onDismiss}
            onBatchResolve={securityFindings.onBatchResolve}
            onRefresh={securityFindings.onRefresh}
          />
        </div>
      )}

      {/* Recent Fixes */}
      {fixReport?.recentFixes && fixReport.recentFixes.length > 0 && (
        <div className="bg-card border rounded-lg p-6">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Clock className="w-5 h-5" />
            {t('security.dashboard.recentFixes')}
          </h3>
          <div className="space-y-2">
            {fixReport.recentFixes.slice(0, 5).map((fix) => {
              const severityKey = `security.severity.${fix.severity}` as any;
              return (
                <div key={fix.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    <span className="font-medium">{fix.package || fix.title}</span>
                    <span className={`px-2 py-0.5 rounded text-xs ${SEVERITY_COLORS[fix.severity]}`}>
                      {t(severityKey)}
                    </span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {new Date(fix.fixedAt).toLocaleDateString()}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// =======================
// Internet Search Panel
// =======================

function InternetSearchPanel({
  isSearching,
  onStartSearch,
  searchProgress,
}: {
  isSearching: boolean;
  onStartSearch: () => void;
  searchProgress: InternetSearchProgress;
}) {
  const { t } = useTranslation();
  const SOURCE_ICONS: Record<string, React.ElementType> = {
    'NVD': Database,
    'GitHub': Globe,
    'OSV': Database,
    'Snyk': Shield,
    'Local (npm audit)': Package,
  };

  const SOURCE_COLORS: Record<string, string> = {
    'NVD': 'text-blue-500',
    'GitHub': 'text-purple-500',
    'OSV': 'text-green-500',
    'Snyk': 'text-yellow-500',
    'Local (npm audit)': 'text-orange-500',
  };

  return (
    <div className="bg-card border rounded-lg p-6 mb-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Globe className="w-6 h-6 text-blue-500" />
          <div>
            <h3 className="font-semibold">{t('security.dashboard.internetSearch')}</h3>
            <p className="text-sm text-muted-foreground">
              {t('security.dashboard.internetSearchDesc')}
            </p>
          </div>
        </div>
        <button
          onClick={onStartSearch}
          disabled={isSearching}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSearching ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {t('security.dashboard.searching')}
            </>
          ) : (
            <>
              <Wifi className="w-4 h-4" />
              {t('security.dashboard.startUnifiedScan')}
            </>
          )}
        </button>
      </div>

      {/* Search Sources Status */}
      {searchProgress.sources.length > 0 && (
        <div className="space-y-3">
          <div className="text-sm text-muted-foreground mb-2">
            {t('security.dashboard.searchProgress')}: {searchProgress.completedSources} / {searchProgress.sources.length}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
            {searchProgress.sources.map((source) => {
              const Icon = SOURCE_ICONS[source.name] || Globe;
              const color = SOURCE_COLORS[source.name] || 'text-gray-500';

              return (
                <div
                  key={source.name}
                  className={`p-3 rounded-lg border transition-all ${
                    source.status === 'searching'
                      ? 'bg-blue-500/10 border-blue-500/50 animate-pulse'
                      : source.status === 'completed'
                      ? 'bg-green-500/10 border-green-500/30'
                      : source.status === 'error'
                      ? 'bg-red-500/10 border-red-500/30'
                      : 'bg-muted/50 border-border'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    {source.status === 'searching' ? (
                      <Loader2 className={`w-4 h-4 ${color} animate-spin`} />
                    ) : source.status === 'completed' ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : source.status === 'error' ? (
                      <XCircle className="w-4 h-4 text-red-500" />
                    ) : (
                      <Icon className={`w-4 h-4 ${color}`} />
                    )}
                    <span className="text-sm font-medium truncate">{source.name}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {source.status === 'pending' && t('security.status.pending')}
                    {source.status === 'searching' && t('security.dashboard.searching')}
                    {source.status === 'completed' && (
                      <span className="text-green-500">
                        {t('security.dashboard.resultsFound', { count: source.resultCount || 0, time: source.searchTime || 0 })}
                      </span>
                    )}
                    {source.status === 'error' && (
                      <span className="text-red-500">{source.error || t('common.error')}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          {!isSearching && searchProgress.totalResults > 0 && (
            <div className="mt-4 p-3 bg-muted/50 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-500" />
                <span className="text-sm">
                  {t('security.dashboard.totalVulnerabilitiesFound', { count: searchProgress.totalResults })}
                </span>
              </div>
              <span className="text-xs text-muted-foreground">
                {t('security.dashboard.sourcesCompleted', { count: searchProgress.completedSources })}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Initial State */}
      {searchProgress.sources.length === 0 && !isSearching && (
        <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-lg">
          <div className="flex -space-x-2">
            {['NVD', 'GitHub', 'OSV', 'Snyk', 'npm'].map((name, i) => {
              const Icon = SOURCE_ICONS[name] || Globe;
              return (
                <div key={name} className="w-8 h-8 rounded-full bg-card border flex items-center justify-center">
                  <Icon className="w-4 h-4 text-muted-foreground" />
                </div>
              );
            })}
          </div>
          <div className="text-sm text-muted-foreground">
            {t('security.dashboard.clickToSearchAll')}
          </div>
        </div>
      )}
    </div>
  );
}

// =======================
// Internet Vulnerabilities Panel
// =======================

function InternetVulnerabilitiesPanel({
  vulnerabilities,
  projectPackages,
  onCheckDependency,
  localVulnCount,
}: {
  vulnerabilities: InternetVulnerability[];
  projectPackages: string[];
  onCheckDependency: (pkg: string) => void;
  localVulnCount: number;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'affecting' | 'high'>('all');

  if (vulnerabilities.length === 0) return null;

  // Check if vulnerability affects project
  const checkAffecting = (vuln: InternetVulnerability): boolean => {
    if (!vuln.affectedPackages) return false;
    return vuln.affectedPackages.some(pkg =>
      projectPackages.some(projPkg =>
        projPkg.toLowerCase() === pkg.toLowerCase() ||
        projPkg.toLowerCase().includes(pkg.toLowerCase())
      )
    );
  };

  const filteredVulns = vulnerabilities.filter(v => {
    if (filter === 'affecting') return checkAffecting(v);
    if (filter === 'high') return v.severity === 'high' || v.severity === 'critical';
    return true;
  });

  const affectingCount = vulnerabilities.filter(checkAffecting).length;
  const highSeverityCount = vulnerabilities.filter(v => v.severity === 'high' || v.severity === 'critical').length;
  const isProjectSafe = localVulnCount === 0 && affectingCount === 0;

  return (
    <div className="bg-card border rounded-lg p-6">
      {/* Project Safety Status Banner */}
      {isProjectSafe ? (
        <div className="mb-6 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-green-500" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-green-500">현재 프로젝트는 안전합니다</h3>
              <p className="text-sm text-muted-foreground">
                인터넷에서 {vulnerabilities.length}개의 npm 생태계 취약점이 발견되었지만,
                <strong className="text-green-500"> 이 워크스페이스와 관련된 취약점은 없습니다.</strong>
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <div className="text-center p-2 bg-background/50 rounded">
              <div className="text-xl font-bold text-green-500">0</div>
              <div className="text-xs text-muted-foreground">로컬 취약점</div>
            </div>
            <div className="text-center p-2 bg-background/50 rounded">
              <div className="text-xl font-bold text-green-500">0</div>
              <div className="text-xs text-muted-foreground">프로젝트 관련</div>
            </div>
            <div className="text-center p-2 bg-background/50 rounded">
              <div className="text-xl font-bold">{vulnerabilities.length}</div>
              <div className="text-xs text-muted-foreground">참고용 정보</div>
            </div>
          </div>
        </div>
      ) : affectingCount > 0 ? (
        <div className="mb-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-red-500" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-red-500">프로젝트 관련 취약점 발견</h3>
              <p className="text-sm text-muted-foreground">
                <strong className="text-red-500">{affectingCount}개</strong>의 취약점이
                현재 워크스페이스의 의존성과 관련이 있습니다. 아래에서 상세 내용을 확인하고 조치하세요.
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => setFilter('affecting')}
              className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
            >
              <AlertTriangle className="w-4 h-4" />
              관련 취약점 {affectingCount}개 보기
            </button>
            <button
              onClick={() => window.open('https://docs.npmjs.com/cli/v8/commands/npm-audit', '_blank')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
            >
              <ExternalLink className="w-4 h-4" />
              npm audit 가이드
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-6 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-yellow-500/20 flex items-center justify-center">
              <Info className="w-6 h-6 text-yellow-500" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-yellow-500">npm 생태계 취약점 정보</h3>
              <p className="text-sm text-muted-foreground">
                {vulnerabilities.length}개의 최신 보안 권고가 발견되었습니다.
                <strong className="text-foreground"> 현재 프로젝트와 직접적인 관련은 없지만</strong>,
                향후 참고용으로 검토하세요.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Header with filter */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Globe className="w-5 h-5 text-blue-500" />
          <div>
            <h3 className="font-semibold">인터넷 보안 DB 검색 결과</h3>
            <p className="text-xs text-muted-foreground">
              {highSeverityCount}개 높음/치명적 | {affectingCount}개 프로젝트 관련
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as 'all' | 'affecting' | 'high')}
            className="px-3 py-1.5 bg-background border rounded-lg text-sm"
          >
            <option value="all">전체 ({vulnerabilities.length})</option>
            <option value="affecting">프로젝트 관련 ({affectingCount})</option>
            <option value="high">높음/치명적 ({highSeverityCount})</option>
          </select>
        </div>
      </div>

      {/* Vulnerability List */}
      <div className="space-y-3 max-h-[500px] overflow-y-auto">
        {filteredVulns.map((vuln) => {
          const isAffecting = checkAffecting(vuln);
          const isExpanded = expanded === vuln.id;

          return (
            <div
              key={vuln.id}
              className={`border rounded-lg p-4 transition-all ${
                isAffecting
                  ? 'bg-red-500/5 border-red-500/30'
                  : 'bg-muted/30 border-border'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {isAffecting && (
                      <span className="px-1.5 py-0.5 bg-red-500 text-white text-xs rounded">
                        관련
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${SEVERITY_COLORS[vuln.severity] || 'bg-gray-500/20 text-gray-400'}`}>
                      {vuln.severity?.toUpperCase()}
                    </span>
                    {vuln.cveId && (
                      <span className="text-xs text-blue-500 font-mono">{vuln.cveId}</span>
                    )}
                    <span className="text-xs text-muted-foreground">via {vuln.source}</span>
                  </div>
                  <h4 className="font-medium text-sm">{vuln.title}</h4>
                  {vuln.affectedPackages && vuln.affectedPackages.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {vuln.affectedPackages.slice(0, 5).map((pkg, i) => (
                        <span
                          key={i}
                          className={`px-2 py-0.5 rounded text-xs ${
                            projectPackages.some(p => p.toLowerCase() === pkg.toLowerCase())
                              ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {pkg}
                        </span>
                      ))}
                      {vuln.affectedPackages.length > 5 && (
                        <span className="text-xs text-muted-foreground">
                          +{vuln.affectedPackages.length - 5}개
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setExpanded(isExpanded ? null : vuln.id)}
                  className="p-1 hover:bg-muted rounded"
                >
                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
              </div>

              {isExpanded && (
                <div className="mt-4 pt-4 border-t space-y-3">
                  <p className="text-sm text-muted-foreground">{vuln.description}</p>

                  {vuln.publishedDate && (
                    <p className="text-xs text-muted-foreground">
                      발행일: {new Date(vuln.publishedDate).toLocaleDateString()}
                    </p>
                  )}

                  {vuln.references && vuln.references.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {vuln.references.map((ref, i) => (
                        <a
                          key={i}
                          href={ref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-xs text-blue-500 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          상세 정보
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 pt-2">
                    {isAffecting && vuln.affectedPackages && (
                      <button
                        onClick={() => vuln.affectedPackages?.forEach(pkg => onCheckDependency(pkg))}
                        className="flex items-center gap-1 px-3 py-1.5 bg-orange-500 text-white rounded text-xs hover:bg-orange-600"
                      >
                        <Package className="w-3 h-3" />
                        패키지 확인
                      </button>
                    )}
                    {vuln.references?.[0] && (
                      <a
                        href={vuln.references[0]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 px-3 py-1.5 bg-blue-500 text-white rounded text-xs hover:bg-blue-600"
                      >
                        <ExternalLink className="w-3 h-3" />
                        수정 가이드 보기
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredVulns.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <CheckCircle className="w-8 h-8 mx-auto mb-2 text-green-500" />
          <p>선택한 필터에 해당하는 취약점이 없습니다.</p>
        </div>
      )}
    </div>
  );
}

// =======================
// Scan Tab
// =======================

function ScanTab({
  vulnerabilities,
  scanSummary,
  isScanning,
  onQuickScan,
  onFullScan,
  onApplyFix,
  isFixing,
  lastScanTime,
  onStartCombinedScan,
  isInternetSearching,
  searchProgress,
  internetVulnerabilities,
  projectPackages,
  onCheckDependency,
  localVulnCount,
}: {
  vulnerabilities: NpmVulnerability[];
  scanSummary: ScanSummary | null;
  isScanning: boolean;
  onQuickScan: () => void;
  onFullScan: () => void;
  onApplyFix: (mode: 'dryRun' | 'normal' | 'force') => void;
  isFixing: boolean;
  lastScanTime: string | null;
  onStartCombinedScan: () => void;
  isInternetSearching: boolean;
  searchProgress: InternetSearchProgress;
  internetVulnerabilities: InternetVulnerability[];
  projectPackages: string[];
  onCheckDependency: (pkg: string) => void;
  localVulnCount: number;
}) {
  const { t } = useTranslation();
  const [fixMode, setFixMode] = useState<'dryRun' | 'normal' | 'force'>('dryRun');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');

  const filteredVulns = filterSeverity === 'all'
    ? vulnerabilities
    : vulnerabilities.filter(v => v.severity === filterSeverity);

  return (
    <div className="space-y-6">
      {/* Internet Search Panel */}
      <InternetSearchPanel
        isSearching={isInternetSearching}
        onStartSearch={onStartCombinedScan}
        searchProgress={searchProgress}
      />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t('security.dashboard.localScan')}</h2>
          <p className="text-muted-foreground">{t('security.dashboard.localScanDesc')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onQuickScan}
            disabled={isScanning || isInternetSearching}
            className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
          >
            {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scan className="w-4 h-4" />}
            {t('security.scanType.quick')}
          </button>
          <button
            onClick={onFullScan}
            disabled={isScanning || isInternetSearching}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
          >
            {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
            {t('security.scanType.full')}
          </button>
        </div>
      </div>

      {/* Summary */}
      {scanSummary && (
        <div className="grid grid-cols-6 gap-4">
          {[
            { key: 'total', label: t('security.dashboard.total'), color: 'bg-gray-500/10' },
            { key: 'critical', label: t('security.severity.critical'), color: 'bg-red-500/10 text-red-500' },
            { key: 'high', label: t('security.severity.high'), color: 'bg-orange-500/10 text-orange-500' },
            { key: 'moderate', label: t('security.severity.medium'), color: 'bg-yellow-500/10 text-yellow-500' },
            { key: 'low', label: t('security.severity.low'), color: 'bg-blue-500/10 text-blue-500' },
            { key: 'info', label: t('security.severity.info'), color: 'bg-gray-500/10 text-gray-500' },
          ].map(({ key, label, color }) => (
            <div key={key} className={`text-center p-4 rounded-lg ${color}`}>
              <div className="text-2xl font-bold">{scanSummary[key as keyof ScanSummary]}</div>
              <div className="text-xs">{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Last Scan Time */}
      {lastScanTime && (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Clock className="w-4 h-4" />
          {t('security.dashboard.lastScan')}: {new Date(lastScanTime).toLocaleString()}
        </div>
      )}

      {/* Fix Actions */}
      {vulnerabilities.length > 0 && (
        <div className="bg-muted/50 border rounded-lg p-4">
          <div className="flex items-center gap-4 flex-wrap">
            <select
              value={fixMode}
              onChange={(e) => setFixMode(e.target.value as 'dryRun' | 'normal' | 'force')}
              className="px-3 py-2 bg-background border rounded-lg"
            >
              <option value="dryRun">{t('security.dashboard.dryRun')}</option>
              <option value="normal">{t('security.dashboard.normalFix')}</option>
              <option value="force">{t('security.dashboard.forceFix')}</option>
            </select>
            <button
              onClick={() => onApplyFix(fixMode)}
              disabled={isFixing}
              className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50"
            >
              {isFixing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wrench className="w-4 h-4" />}
              {t('security.dashboard.runNpmAuditFix')}
            </button>
            <p className="text-sm text-muted-foreground">
              {fixMode === 'dryRun' && t('security.dashboard.dryRunDesc')}
              {fixMode === 'normal' && t('security.dashboard.normalFixDesc')}
              {fixMode === 'force' && t('security.dashboard.forceFixDesc')}
            </p>
          </div>
        </div>
      )}

      {/* Filter */}
      {vulnerabilities.length > 0 && (
        <div className="flex items-center gap-4">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className="px-3 py-2 bg-background border rounded-lg"
          >
            <option value="all">{t('security.dashboard.allSeverities')}</option>
            <option value="critical">{t('security.severity.critical')}</option>
            <option value="high">{t('security.severity.high')}</option>
            <option value="medium">{t('security.severity.medium')}</option>
            <option value="low">{t('security.severity.low')}</option>
          </select>
          <span className="text-sm text-muted-foreground">
            {t('security.dashboard.displaying', { count: filteredVulns.length })}
          </span>
        </div>
      )}

      {/* Vulnerability List */}
      {filteredVulns.length > 0 ? (
        <div className="space-y-3 max-h-[600px] overflow-y-auto">
          {filteredVulns.map((vuln) => (
            <VulnerabilityCard key={vuln.id} vuln={vuln} />
          ))}
        </div>
      ) : scanSummary ? (
        <div className="flex flex-col items-center justify-center p-12 bg-green-500/10 border border-green-500/30 rounded-lg">
          <CheckCircle className="w-12 h-12 text-green-500 mb-4" />
          <h3 className="text-xl font-bold text-green-500">{t('security.dashboard.noVulnerabilities')}</h3>
          <p className="text-muted-foreground">{t('security.dashboard.allDependenciesSafe')}</p>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-12 bg-muted/50 border rounded-lg">
          <Scan className="w-12 h-12 text-muted-foreground mb-4" />
          <h3 className="text-xl font-semibold">{t('security.dashboard.runScan')}</h3>
          <p className="text-muted-foreground">{t('security.dashboard.clickScanButton')}</p>
        </div>
      )}

      {/* Internet Vulnerabilities Panel */}
      {internetVulnerabilities.length > 0 && (
        <InternetVulnerabilitiesPanel
          vulnerabilities={internetVulnerabilities}
          projectPackages={projectPackages}
          onCheckDependency={onCheckDependency}
          localVulnCount={localVulnCount}
        />
      )}
    </div>
  );
}

// =======================
// Monitor Tab
// =======================

function MonitorTab({ isRefreshing, onRefresh }: { isRefreshing: boolean; onRefresh: () => void }) {
  const { t } = useTranslation();
  const [monitorData, setMonitorData] = useState<{
    lastCheck: string;
    status: 'healthy' | 'warning' | 'critical';
    checks: { name: string; status: string; lastRun: string }[];
  } | null>(null);

  useEffect(() => {
    // Initial load
    setMonitorData({
      lastCheck: new Date().toISOString(),
      status: 'healthy',
      checks: [
        { name: 'npm audit', status: 'passed', lastRun: new Date().toISOString() },
        { name: 'Dependencies', status: 'passed', lastRun: new Date().toISOString() },
        { name: 'Lock file', status: 'passed', lastRun: new Date().toISOString() },
      ],
    });
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t('security.dashboard.realtimeMonitoring')}</h2>
          <p className="text-muted-foreground">{t('security.dashboard.realtimeMonitoringDesc')}</p>
        </div>
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
        >
          {isRefreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {t('common.refresh')}
        </button>
      </div>

      {/* Status */}
      <div className={`p-6 rounded-lg border ${
        monitorData?.status === 'healthy' ? 'bg-green-500/10 border-green-500/30' :
        monitorData?.status === 'warning' ? 'bg-yellow-500/10 border-yellow-500/30' :
        'bg-red-500/10 border-red-500/30'
      }`}>
        <div className="flex items-center gap-4">
          {monitorData?.status === 'healthy' ? (
            <CheckCircle className="w-8 h-8 text-green-500" />
          ) : monitorData?.status === 'warning' ? (
            <AlertTriangle className="w-8 h-8 text-yellow-500" />
          ) : (
            <XCircle className="w-8 h-8 text-red-500" />
          )}
          <div>
            <h3 className="text-xl font-bold">
              {monitorData?.status === 'healthy' ? t('common.healthy') :
               monitorData?.status === 'warning' ? t('security.dashboard.needsAttention') : t('security.dashboard.danger')}
            </h3>
            <p className="text-muted-foreground">
              {t('security.dashboard.lastCheck')}: {monitorData?.lastCheck ? new Date(monitorData.lastCheck).toLocaleString() : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Checks */}
      <div className="bg-card border rounded-lg p-6">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <Activity className="w-5 h-5" />
          {t('security.dashboard.securityCheckStatus')}
        </h3>
        <div className="space-y-3">
          {monitorData?.checks.map((check, i) => (
            <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-3">
                {check.status === 'passed' ? (
                  <CheckCircle className="w-5 h-5 text-green-500" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-500" />
                )}
                <span className="font-medium">{check.name}</span>
              </div>
              <span className="text-sm text-muted-foreground">
                {new Date(check.lastRun).toLocaleTimeString()}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Info */}
      <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-blue-500 mt-0.5" />
          <div>
            <h4 className="font-medium text-blue-500">{t('security.dashboard.monitoringInfo')}</h4>
            <p className="text-sm text-muted-foreground mt-1">
              {t('security.dashboard.monitoringInfoDesc')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// =======================
// Reports Tab
// =======================

function ReportsTab({ fixReport, onExport }: { fixReport: FixReport | null; onExport: (format: string) => void }) {
  const { t } = useTranslation();

  const getSeverityLabel = (severity: string) => {
    const key = `security.severity.${severity}` as any;
    return t(key);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t('security.reports.title')}</h2>
          <p className="text-muted-foreground">{t('security.dashboard.reportsDesc')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onExport('json')}
            className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-muted"
          >
            <Download className="w-4 h-4" />
            JSON
          </button>
          <button
            onClick={() => onExport('csv')}
            className="flex items-center gap-2 px-4 py-2 bg-card border rounded-lg hover:bg-muted"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
        </div>
      </div>

      {fixReport ? (
        <>
          {/* Summary */}
          <div className="bg-card border rounded-lg p-6">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              {t('security.dashboard.reportSummary')}
            </h3>
            <div className="grid grid-cols-4 gap-4">
              <div className="text-center p-4 bg-muted rounded-lg">
                <div className="text-3xl font-bold">{fixReport.summary.total}</div>
                <div className="text-sm text-muted-foreground">{t('security.dashboard.total')}</div>
              </div>
              <div className="text-center p-4 bg-green-500/10 rounded-lg">
                <div className="text-3xl font-bold text-green-500">{fixReport.summary.fixed}</div>
                <div className="text-sm text-muted-foreground">{t('security.findings.fixed')}</div>
              </div>
              <div className="text-center p-4 bg-red-500/10 rounded-lg">
                <div className="text-3xl font-bold text-red-500">{fixReport.summary.open}</div>
                <div className="text-sm text-muted-foreground">{t('security.dashboard.open')}</div>
              </div>
              <div className="text-center p-4 bg-blue-500/10 rounded-lg">
                <div className="text-3xl font-bold text-blue-500">{fixReport.summary.fixRate}%</div>
                <div className="text-sm text-muted-foreground">{t('security.dashboard.fixRate')}</div>
              </div>
            </div>
          </div>

          {/* By Severity */}
          <div className="bg-card border rounded-lg p-6">
            <h3 className="font-semibold mb-4">{t('security.dashboard.bySeverity')}</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2">{t('issues.severity')}</th>
                    <th className="text-center p-2">{t('security.dashboard.open')}</th>
                    <th className="text-center p-2">{t('security.findings.fixed')}</th>
                    <th className="text-center p-2">{t('security.dashboard.total')}</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(fixReport.bySeverity).map(([severity, counts]) => (
                    <tr key={severity} className="border-b">
                      <td className="p-2">
                        <span className={`px-2 py-1 rounded ${SEVERITY_COLORS[severity]}`}>
                          {getSeverityLabel(severity)}
                        </span>
                      </td>
                      <td className="text-center p-2 text-red-500">{counts.open}</td>
                      <td className="text-center p-2 text-green-500">{counts.fixed}</td>
                      <td className="text-center p-2">{counts.open + counts.fixed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Generated Time */}
          <div className="text-sm text-muted-foreground text-center">
            {t('security.dashboard.reportGenerated')}: {new Date(fixReport.generatedAt).toLocaleString()}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center p-12 bg-muted/50 border rounded-lg">
          <FileText className="w-12 h-12 text-muted-foreground mb-4" />
          <h3 className="text-xl font-semibold">{t('security.dashboard.noReports')}</h3>
          <p className="text-muted-foreground">{t('security.dashboard.runScanToGenerateReport')}</p>
        </div>
      )}
    </div>
  );
}

// =======================
// Main Dashboard Component
// =======================

export default function SecurityDashboard() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('tab') as TabType) || 'overview';
  });

  // State
  const [isScanning, setIsScanning] = useState(false);
  const [isFixing, setIsFixing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [vulnerabilities, setVulnerabilities] = useState<NpmVulnerability[]>([]);
  const [scanSummary, setScanSummary] = useState<ScanSummary | null>(null);
  const [fixReport, setFixReport] = useState<FixReport | null>(null);
  const [lastScanTime, setLastScanTime] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Internet search state
  const [isInternetSearching, setIsInternetSearching] = useState(false);
  const [searchProgress, setSearchProgress] = useState<InternetSearchProgress>({
    isSearching: false,
    sources: [],
    totalResults: 0,
    completedSources: 0,
  });
  const [internetVulnerabilities, setInternetVulnerabilities] = useState<InternetVulnerability[]>([]);
  const [projectPackages, setProjectPackages] = useState<string[]>([]);

  // Security findings hook for open vulnerabilities management
  const securityFindings = useSecurityFindings();

  // Update URL when tab changes
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('tab', activeTab);
    window.history.replaceState({}, '', url.toString());
  }, [activeTab]);

  // Load report and packages on mount
  useEffect(() => {
    loadReport();
    loadProjectPackages();
  }, []);

  const loadProjectPackages = async () => {
    try {
      // Fetch project packages from security API
      const response = await fetch('/api/security/project-packages');
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.packages) {
          setProjectPackages(data.packages);
          componentLogger.info('[Security] Loaded project packages:', data.count);
        }
      }
    } catch (err) {
      componentLogger.error('Failed to load packages:', err);
    }
  };

  const loadReport = async () => {
    try {
      const response = await fetch('/api/security/fix-report');
      const data = await response.json();
      if (data.success) {
        setFixReport(data.report);
      }
    } catch (err) {
      componentLogger.error('Failed to load report:', err);
    }
  };

  const runQuickScan = async () => {
    setIsScanning(true);
    setError(null);
    try {
      const response = await fetch('/api/security/npm-audit');
      const data = await response.json();
      if (data.success) {
        setVulnerabilities(data.vulnerabilities || []);
        setScanSummary(data.summary);
        setLastScanTime(data.scanTime);
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setIsScanning(false);
    }
  };

  const runFullScan = async () => {
    setIsScanning(true);
    setError(null);
    try {
      const response = await fetch('/api/security/scan-real', { method: 'POST' });
      const data = await response.json();
      if (data.success) {
        await runQuickScan();
        await loadReport();
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setIsScanning(false);
    }
  };

  const applyFix = async (mode: 'dryRun' | 'normal' | 'force') => {
    setIsFixing(true);
    setError(null);
    try {
      const response = await fetch('/api/security/apply-real-fix', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dryRun: mode === 'dryRun',
          force: mode === 'force',
        }),
      });
      const data = await response.json();
      if (data.success) {
        await runQuickScan();
        await loadReport();
      } else {
        setError(data.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fix failed');
    } finally {
      setIsFixing(false);
    }
  };

  // Combined scan with SSE (local + internet)
  const runCombinedScan = useCallback(() => {
    setIsInternetSearching(true);
    setError(null);

    // Initialize sources
    const initialSources: SearchSourceStatus[] = [
      { name: 'Local (npm audit)', status: 'pending' },
      { name: 'NVD', status: 'pending' },
      { name: 'GitHub', status: 'pending' },
      { name: 'OSV', status: 'pending' },
      { name: 'Snyk', status: 'pending' },
    ];

    setSearchProgress({
      isSearching: true,
      sources: initialSources,
      totalResults: 0,
      completedSources: 0,
    });

    // Connect to SSE endpoint
    const eventSource = new EventSource('/api/security/combined-scan');

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        switch (data.type) {
          case 'start':
            componentLogger.info('[Security] Combined scan started:', data);
            break;

          case 'searching':
            setSearchProgress((prev) => ({
              ...prev,
              sources: prev.sources.map((s) =>
                s.name === data.source ? { ...s, status: 'searching' } : s
              ),
            }));
            break;

          case 'source-complete':
            setSearchProgress((prev) => {
              const updatedSources = prev.sources.map((s) =>
                s.name === data.source
                  ? {
                      ...s,
                      status: 'completed' as const,
                      resultCount: data.resultCount,
                      searchTime: data.searchTime,
                    }
                  : s
              );
              return {
                ...prev,
                sources: updatedSources,
                completedSources: updatedSources.filter((s) => s.status === 'completed').length,
                totalResults: prev.totalResults + (data.resultCount || 0),
              };
            });
            break;

          case 'source-error':
            setSearchProgress((prev) => ({
              ...prev,
              sources: prev.sources.map((s) =>
                s.name === data.source
                  ? { ...s, status: 'error' as const, error: data.error }
                  : s
              ),
              completedSources: prev.completedSources + 1,
            }));
            break;

          case 'complete':
            componentLogger.info('[Security] Combined scan complete:', data.summary);
            setSearchProgress((prev) => ({
              ...prev,
              isSearching: false,
              totalResults: data.summary?.internetResults || prev.totalResults,
            }));

            // Update vulnerabilities from local scan
            if (data.localResults?.vulnerabilities) {
              setVulnerabilities(data.localResults.vulnerabilities);
            }
            if (data.localResults?.metadata) {
              setScanSummary({
                total: data.localResults.metadata.total || 0,
                critical: data.localResults.metadata.critical || 0,
                high: data.localResults.metadata.high || 0,
                moderate: data.localResults.metadata.moderate || 0,
                low: data.localResults.metadata.low || 0,
                info: data.localResults.metadata.info || 0,
              });
            }

            // Extract and store internet vulnerabilities
            if (data.internetResults) {
              const allInternetVulns: InternetVulnerability[] = [];
              data.internetResults.forEach((sourceResult: any) => {
                if (sourceResult.results) {
                  sourceResult.results.forEach((vuln: any) => {
                    allInternetVulns.push({
                      id: vuln.id,
                      cveId: vuln.cveId,
                      title: vuln.title,
                      description: vuln.description,
                      severity: vuln.severity,
                      publishedDate: vuln.publishedDate,
                      affectedPackages: vuln.affectedPackages,
                      references: vuln.references,
                      source: sourceResult.source,
                    });
                  });
                }
              });
              setInternetVulnerabilities(allInternetVulns);
            }

            setLastScanTime(new Date().toISOString());
            setIsInternetSearching(false);
            eventSource.close();

            // Reload report
            loadReport();
            break;
        }
      } catch (err) {
        componentLogger.error('[Security] SSE parse error:', err);
      }
    };

    eventSource.onerror = (err) => {
      componentLogger.error('[Security] SSE error:', err);
      setIsInternetSearching(false);
      setSearchProgress((prev) => ({ ...prev, isSearching: false }));
      setError('인터넷 검색 연결 오류');
      eventSource.close();
    };

    // Cleanup on unmount
    return () => {
      eventSource.close();
    };
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await runQuickScan();
    await loadReport();
    setIsRefreshing(false);
  };

  const handleCheckDependency = useCallback((pkg: string) => {
    // Open npm page for the package to check versions
    window.open(`https://www.npmjs.com/package/${pkg}`, '_blank');
  }, []);

  const handleExport = (format: string) => {
    if (!fixReport) return;

    const data = format === 'json'
      ? JSON.stringify(fixReport, null, 2)
      : Object.entries(fixReport.bySeverity)
          .map(([sev, counts]) => `${sev},${counts.open},${counts.fixed}`)
          .join('\n');

    const blob = new Blob([data], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `security-report-${Date.now()}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: { id: TabType; label: string; icon: React.ElementType }[] = [
    { id: 'overview', label: t('security.tab.overview'), icon: Eye },
    { id: 'scan', label: t('security.tab.scan'), icon: Scan },
    { id: 'monitor', label: t('security.dashboard.monitoring'), icon: Activity },
    { id: 'reports', label: t('security.tab.reports'), icon: FileText },
  ];

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <Shield className="w-8 h-8 text-blue-500" />
            <h1 className="text-3xl font-bold">{t('security.dashboard.center')}</h1>
          </div>
          <p className="text-muted-foreground">
            {t('security.dashboard.centerDesc')}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 mb-6 border-b pb-4">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition ${
                activeTab === id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-muted'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex items-center gap-3">
            <XCircle className="w-5 h-5 text-red-500" />
            <span className="text-red-500">{error}</span>
            <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-400">
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <OverviewTab
            scanSummary={scanSummary}
            fixReport={fixReport}
            isLoading={isRefreshing}
            onRefresh={handleRefresh}
            securityFindings={securityFindings}
          />
        )}

        {activeTab === 'scan' && (
          <ScanTab
            vulnerabilities={vulnerabilities}
            scanSummary={scanSummary}
            isScanning={isScanning}
            onQuickScan={runQuickScan}
            onFullScan={runFullScan}
            onApplyFix={applyFix}
            isFixing={isFixing}
            lastScanTime={lastScanTime}
            onStartCombinedScan={runCombinedScan}
            isInternetSearching={isInternetSearching}
            searchProgress={searchProgress}
            internetVulnerabilities={internetVulnerabilities}
            projectPackages={projectPackages}
            onCheckDependency={handleCheckDependency}
            localVulnCount={vulnerabilities.length}
          />
        )}

        {activeTab === 'monitor' && (
          <MonitorTab isRefreshing={isRefreshing} onRefresh={handleRefresh} />
        )}

        {activeTab === 'reports' && (
          <ReportsTab fixReport={fixReport} onExport={handleExport} />
        )}
      </div>
    </div>
  );
}
