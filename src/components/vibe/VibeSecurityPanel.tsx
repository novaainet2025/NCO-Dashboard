/**
 * VibeSecurityPanel - Security Findings Display
 *
 * Shows severity-ranked security findings with source links.
 * Based on dyad + december patterns.
 */

import { memo, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Info,
  ChevronDown,
  ChevronRight,
  FileCode,
  Lightbulb,
  X,
  RefreshCw,
} from 'lucide-react';
import type { SecurityScanResult, SecurityFinding, Severity } from '@/lib/vibe/security-scanner';

// ============================================================================
// Types
// ============================================================================

interface VibeSecurityPanelProps {
  scanResult?: SecurityScanResult | null;
  onScan?: () => void;
  onGoToFile?: (file: string, line: number) => void;
  isScanning?: boolean;
  onClose?: () => void;
}

// ============================================================================
// Severity Config
// ============================================================================

const SEVERITY_CONFIG: Record<Severity, {
  icon: React.ElementType;
  color: string;
  bgColor: string;
  label: string;
}> = {
  critical: { icon: ShieldAlert, color: 'text-red-400', bgColor: 'bg-red-500/10', label: 'Critical' },
  high: { icon: AlertTriangle, color: 'text-orange-400', bgColor: 'bg-orange-500/10', label: 'High' },
  medium: { icon: AlertTriangle, color: 'text-amber-400', bgColor: 'bg-amber-500/10', label: 'Medium' },
  low: { icon: Info, color: 'text-blue-400', bgColor: 'bg-blue-500/10', label: 'Low' },
  info: { icon: Info, color: 'text-gray-400', bgColor: 'bg-gray-500/10', label: 'Info' },
};

// ============================================================================
// Score Badge
// ============================================================================

function ScoreBadge({ score }: { score: number }) {
  const color = score >= 80 ? 'text-emerald-400' : score >= 50 ? 'text-amber-400' : 'text-red-400';
  const bgColor = score >= 80 ? 'bg-emerald-500/10' : score >= 50 ? 'bg-amber-500/10' : 'bg-red-500/10';
  const Icon = score >= 80 ? ShieldCheck : ShieldAlert;

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${bgColor}`}>
      <Icon className={`w-5 h-5 ${color}`} />
      <span className={`text-lg font-bold ${color}`}>{score}</span>
      <span className="text-xs text-muted-foreground">/100</span>
    </div>
  );
}

// ============================================================================
// Finding Row
// ============================================================================

const FindingRow = memo(function FindingRow({
  finding,
  onGoToFile,
}: {
  finding: SecurityFinding;
  onGoToFile: (file: string, line: number) => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const config = SEVERITY_CONFIG[finding.severity];
  const Icon = config.icon;

  return (
    <div className={`rounded-lg border border-white/5 overflow-hidden ${config.bgColor}`}>
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center gap-2 p-2.5 text-left hover:bg-white/5 transition-colors"
      >
        <Icon className={`w-4 h-4 flex-shrink-0 ${config.color}`} />
        <span className="flex-1 text-xs text-gray-200 truncate">{finding.message}</span>
        <span className={`text-[10px] px-1.5 py-0.5 rounded ${config.bgColor} ${config.color}`}>
          {config.label}
        </span>
        {isExpanded ? (
          <ChevronDown className="w-3 h-3 text-muted-foreground" />
        ) : (
          <ChevronRight className="w-3 h-3 text-muted-foreground" />
        )}
      </button>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-2">
              {/* File Location */}
              <button
                onClick={() => onGoToFile(finding.file, finding.line)}
                className="flex items-center gap-1.5 text-[11px] text-blue-400 hover:text-blue-300 transition-colors"
              >
                <FileCode className="w-3 h-3" />
                {finding.file}:{finding.line}
              </button>

              {/* Code snippet */}
              {finding.code && (
                <code className="block text-[10px] p-2 bg-black/30 rounded text-gray-300 overflow-x-auto">
                  {finding.code}
                </code>
              )}

              {/* Suggestion */}
              <div className="flex items-start gap-1.5 text-[11px] text-emerald-400">
                <Lightbulb className="w-3 h-3 mt-0.5 flex-shrink-0" />
                <span>{finding.suggestion}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

// ============================================================================
// Main Panel
// ============================================================================

export const VibeSecurityPanel = memo(function VibeSecurityPanel({
  scanResult = null,
  onScan = () => {},
  onGoToFile = () => {},
  isScanning = false,
  onClose,
}: VibeSecurityPanelProps) {
  const [filterSeverity, setFilterSeverity] = useState<Severity | 'all'>('all');

  const filteredFindings = useMemo(() => {
    if (!scanResult) return [];
    if (filterSeverity === 'all') return scanResult.findings;
    return scanResult.findings.filter(f => f.severity === filterSeverity);
  }, [scanResult, filterSeverity]);

  return (
    <div className="flex flex-col h-full bg-[#0d0d1a]">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-semibold text-gray-300">Security Scan</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onScan}
            disabled={isScanning}
            className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
            title="Run scan"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-muted-foreground ${isScanning ? 'animate-spin' : ''}`} />
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
            >
              <X className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {!scanResult && !isScanning && (
          <div className="text-center py-8">
            <Shield className="w-8 h-8 mx-auto mb-2 text-gray-600" />
            <p className="text-xs text-muted-foreground">Click scan to check for security issues</p>
            <button
              onClick={onScan}
              className="mt-3 px-4 py-2 bg-cyan-600 text-white text-xs rounded-lg hover:bg-cyan-700 transition-colors"
            >
              Run Security Scan
            </button>
          </div>
        )}

        {isScanning && (
          <div className="text-center py-8">
            <RefreshCw className="w-6 h-6 mx-auto mb-2 text-cyan-400 animate-spin" />
            <p className="text-xs text-muted-foreground">Scanning...</p>
          </div>
        )}

        {scanResult && !isScanning && (
          <>
            {/* Score */}
            <div className="flex items-center justify-between">
              <ScoreBadge score={scanResult.score} />
              <div className="text-right">
                <div className="text-xs text-muted-foreground">{scanResult.fileCount} files scanned</div>
                <div className="text-xs text-muted-foreground">{scanResult.summary.total} findings</div>
              </div>
            </div>

            {/* Summary pills */}
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setFilterSeverity('all')}
                className={`px-2 py-1 text-[10px] rounded-full transition-colors ${
                  filterSeverity === 'all' ? 'bg-white/20 text-white' : 'bg-white/5 text-muted-foreground hover:bg-white/10'
                }`}
              >
                All ({scanResult.summary.total})
              </button>
              {(['critical', 'high', 'medium', 'low', 'info'] as Severity[]).map(sev => {
                const count = scanResult.summary[sev];
                if (count === 0) return null;
                const cfg = SEVERITY_CONFIG[sev];
                return (
                  <button
                    key={sev}
                    onClick={() => setFilterSeverity(sev)}
                    className={`px-2 py-1 text-[10px] rounded-full transition-colors ${
                      filterSeverity === sev ? `${cfg.bgColor} ${cfg.color}` : 'bg-white/5 text-muted-foreground hover:bg-white/10'
                    }`}
                  >
                    {cfg.label} ({count})
                  </button>
                );
              })}
            </div>

            {/* Findings */}
            <div className="space-y-1.5">
              {filteredFindings.map(finding => (
                <FindingRow
                  key={finding.id}
                  finding={finding}
                  onGoToFile={onGoToFile}
                />
              ))}

              {filteredFindings.length === 0 && (
                <div className="text-center py-4">
                  <ShieldCheck className="w-6 h-6 mx-auto mb-2 text-emerald-400" />
                  <p className="text-xs text-emerald-400">No issues found</p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
});

VibeSecurityPanel.displayName = 'VibeSecurityPanel';
export default VibeSecurityPanel;
