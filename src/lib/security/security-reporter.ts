/**
import { Save, Scan } from 'lucide-react';

 * Security Reporter
 * Generates security reports in JSON and Markdown formats
 */

import { nanoid } from 'nanoid';
import type {
  SecurityReport,
  ReportType,
  ReportSummary,
  ReportSection,
  VulnerabilityFinding,
  SecurityScan,
  SecuritySeverity,
  VulnerabilityCategory,
  ChartData,
  TableData,
} from './types';
import { getSecurityService } from './security-service';
import { getAISecurityTeam } from './ai-security-team';
import { CATEGORY_INFO, SEVERITY_INFO } from './vulnerability-patterns';

// =======================
// Report Generator Class
// =======================

export class SecurityReporter {
  private reportHistory: SecurityReport[] = [];

  constructor() {
    this.loadReportHistory();
  }

  // =======================
  // Report Generation
  // =======================

  async generateReport(type: ReportType, options?: {
    startDate?: number;
    endDate?: number;
    includeRecommendations?: boolean;
  }): Promise<SecurityReport> {
    const securityService = getSecurityService();
    const state = securityService.getState();

    const endDate = options?.endDate || Date.now();
    const startDate = options?.startDate || this.getStartDateForType(type, endDate);

    // Get data for the period
    const scanHistory = securityService.getScanHistory().filter(
      (s) => s.startedAt >= startDate && s.startedAt <= endDate
    );
    const findings = securityService.getFindings().filter(
      (f) => f.detectedAt >= startDate && f.detectedAt <= endDate
    );

    // Calculate summary
    const summary = this.calculateSummary(findings, scanHistory, startDate, endDate);

    // Generate sections
    const sections = this.generateSections(findings, scanHistory, type);

    // Generate recommendations
    const recommendations = options?.includeRecommendations !== false
      ? await this.generateRecommendations(findings)
      : [];

    const report: SecurityReport = {
      id: `report-${type}-${nanoid(6)}`,
      type,
      title: this.getReportTitle(type, startDate, endDate),
      generatedAt: Date.now(),
      generatedBy: 'cursor-agent',
      period: { start: startDate, end: endDate },
      summary,
      sections,
      recommendations,
    };

    // Save report
    await this.saveReport(report);

    return report;
  }

  async generateDailyReport(): Promise<SecurityReport> {
    return this.generateReport('daily');
  }

  async generateWeeklyReport(): Promise<SecurityReport> {
    return this.generateReport('weekly');
  }

  async generateIncidentReport(findingId: string): Promise<SecurityReport> {
    const securityService = getSecurityService();
    const finding = securityService.getFindingById(findingId);

    if (!finding) {
      throw new Error(`Finding not found: ${findingId}`);
    }

    const report: SecurityReport = {
      id: `incident-${nanoid(6)}`,
      type: 'incident',
      title: `Incident Report: ${finding.title}`,
      generatedAt: Date.now(),
      generatedBy: 'cursor-agent',
      period: {
        start: finding.detectedAt,
        end: Date.now(),
      },
      summary: {
        overallScore: 0,
        scoreTrend: 'stable',
        totalScans: 0,
        totalFindings: 1,
        findingsBySeverity: {
          info: finding.severity === 'info' ? 1 : 0,
          low: finding.severity === 'low' ? 1 : 0,
          medium: finding.severity === 'medium' ? 1 : 0,
          high: finding.severity === 'high' ? 1 : 0,
          critical: finding.severity === 'critical' ? 1 : 0,
        },
        findingsByCategory: {
          'web-security': finding.category === 'web-security' ? 1 : 0,
          'authentication': finding.category === 'authentication' ? 1 : 0,
          'network': finding.category === 'network' ? 1 : 0,
          'ssl-tls': finding.category === 'ssl-tls' ? 1 : 0,
          'database': finding.category === 'database' ? 1 : 0,
          'traffic': finding.category === 'traffic' ? 1 : 0,
          'configuration': finding.category === 'configuration' ? 1 : 0,
          'dependencies': finding.category === 'dependencies' ? 1 : 0,
        },
        fixedCount: finding.status === 'fixed' ? 1 : 0,
        pendingCount: finding.status === 'open' ? 1 : 0,
        newFindings: 1,
        aiActivity: {
          tasksCompleted: 0,
          delegations: 0,
          consensusDecisions: 0,
          averageResponseTime: 0,
        },
      },
      sections: [
        {
          id: 'incident-details',
          title: 'Incident Details',
          content: this.formatIncidentDetails(finding),
        },
        {
          id: 'technical-analysis',
          title: 'Technical Analysis',
          content: this.formatTechnicalAnalysis(finding),
        },
        {
          id: 'timeline',
          title: 'Timeline',
          content: this.formatIncidentTimeline(finding),
        },
      ],
      recommendations: [
        finding.recommendation || 'Manual remediation required',
        'Review similar code patterns for the same vulnerability',
        'Update security policies to prevent recurrence',
      ],
    };

    await this.saveReport(report);
    return report;
  }

  // =======================
  // Export Functions
  // =======================

  exportToJSON(report: SecurityReport): string {
    return JSON.stringify(report, null, 2);
  }

  exportToMarkdown(report: SecurityReport): string {
    let md = '';

    // Title and metadata
    md += `# ${report.title}\n\n`;
    md += `**Generated:** ${new Date(report.generatedAt).toLocaleString()}\n`;
    md += `**Period:** ${new Date(report.period.start).toLocaleDateString()} - ${new Date(report.period.end).toLocaleDateString()}\n`;
    md += `**Generated By:** ${report.generatedBy}\n\n`;

    // Summary
    md += `## Executive Summary\n\n`;
    md += `| Metric | Value |\n`;
    md += `|--------|-------|\n`;
    md += `| Security Score | ${report.summary.overallScore}/100 |\n`;
    md += `| Score Trend | ${report.summary.scoreTrend} |\n`;
    md += `| Total Scans | ${report.summary.totalScans} |\n`;
    md += `| Total Findings | ${report.summary.totalFindings} |\n`;
    md += `| Fixed | ${report.summary.fixedCount} |\n`;
    md += `| Pending | ${report.summary.pendingCount} |\n\n`;

    // Findings by severity
    md += `### Findings by Severity\n\n`;
    md += `| Severity | Count |\n`;
    md += `|----------|-------|\n`;
    for (const [severity, count] of Object.entries(report.summary.findingsBySeverity)) {
      md += `| ${severity.charAt(0).toUpperCase() + severity.slice(1)} | ${count} |\n`;
    }
    md += `\n`;

    // Findings by category
    md += `### Findings by Category\n\n`;
    md += `| Category | Count |\n`;
    md += `|----------|-------|\n`;
    for (const [category, count] of Object.entries(report.summary.findingsByCategory)) {
      if (count > 0) {
        const categoryInfo = CATEGORY_INFO[category as VulnerabilityCategory];
        md += `| ${categoryInfo?.name || category} | ${count} |\n`;
      }
    }
    md += `\n`;

    // Sections
    for (const section of report.sections) {
      md += `## ${section.title}\n\n`;
      md += `${section.content}\n\n`;

      // Tables
      if (section.tables) {
        for (const table of section.tables) {
          md += `### ${table.title}\n\n`;
          md += `| ${table.headers.join(' | ')} |\n`;
          md += `| ${table.headers.map(() => '---').join(' | ')} |\n`;
          for (const row of table.rows) {
            md += `| ${row.join(' | ')} |\n`;
          }
          md += `\n`;
        }
      }
    }

    // Recommendations
    if (report.recommendations.length > 0) {
      md += `## Recommendations\n\n`;
      for (let i = 0; i < report.recommendations.length; i++) {
        md += `${i + 1}. ${report.recommendations[i]}\n`;
      }
      md += `\n`;
    }

    // Footer
    md += `---\n`;
    md += `*This report was automatically generated by NCO Security Dashboard.*\n`;

    return md;
  }

  // =======================
  // Report History
  // =======================

  getReportHistory(): SecurityReport[] {
    return [...this.reportHistory];
  }

  getReportById(reportId: string): SecurityReport | undefined {
    return this.reportHistory.find((r) => r.id === reportId);
  }

  // =======================
  // Private Methods
  // =======================

  private getStartDateForType(type: ReportType, endDate: number): number {
    const oneDay = 24 * 60 * 60 * 1000;
    switch (type) {
      case 'daily':
        return endDate - oneDay;
      case 'weekly':
        return endDate - 7 * oneDay;
      case 'monthly':
        return endDate - 30 * oneDay;
      default:
        return endDate - oneDay;
    }
  }

  private getReportTitle(type: ReportType, startDate: number, endDate: number): string {
    const start = new Date(startDate).toLocaleDateString();
    const end = new Date(endDate).toLocaleDateString();

    switch (type) {
      case 'daily':
        return `Daily Security Report - ${end}`;
      case 'weekly':
        return `Weekly Security Report - ${start} to ${end}`;
      case 'monthly':
        return `Monthly Security Report - ${start} to ${end}`;
      case 'incident':
        return `Incident Report - ${end}`;
      default:
        return `Security Report - ${end}`;
    }
  }

  private calculateSummary(
    findings: VulnerabilityFinding[],
    scans: SecurityScan[],
    startDate: number,
    endDate: number
  ): ReportSummary {
    const findingsBySeverity: Record<SecuritySeverity, number> = {
      info: 0,
      low: 0,
      medium: 0,
      high: 0,
      critical: 0,
    };

    const findingsByCategory: Record<VulnerabilityCategory, number> = {
      'web-security': 0,
      'authentication': 0,
      'network': 0,
      'ssl-tls': 0,
      'database': 0,
      'traffic': 0,
      'configuration': 0,
      'dependencies': 0,
    };

    let fixedCount = 0;
    let pendingCount = 0;

    for (const finding of findings) {
      findingsBySeverity[finding.severity]++;
      findingsByCategory[finding.category]++;

      if (finding.status === 'fixed') fixedCount++;
      if (finding.status === 'open') pendingCount++;
    }

    // Calculate score
    const securityService = getSecurityService();
    const currentScore = securityService.getState().securityScore;
    const scoreHistory = securityService.getState().scoreHistory;

    // Determine trend
    let scoreTrend: 'improving' | 'stable' | 'declining' = 'stable';
    if (scoreHistory.length >= 2) {
      const recentScores = scoreHistory.slice(0, 5);
      const avgRecent = recentScores.reduce((sum, s) => sum + s.score, 0) / recentScores.length;
      const oldScores = scoreHistory.slice(5, 10);
      if (oldScores.length > 0) {
        const avgOld = oldScores.reduce((sum, s) => sum + s.score, 0) / oldScores.length;
        if (avgRecent > avgOld + 5) scoreTrend = 'improving';
        else if (avgRecent < avgOld - 5) scoreTrend = 'declining';
      }
    }

    return {
      overallScore: currentScore,
      scoreTrend,
      totalScans: scans.length,
      totalFindings: findings.length,
      findingsBySeverity,
      findingsByCategory,
      fixedCount,
      pendingCount,
      newFindings: findings.filter((f) => f.detectedAt >= startDate).length,
      aiActivity: {
        tasksCompleted: scans.length * 2, // Estimate
        delegations: 0,
        consensusDecisions: 0,
        averageResponseTime: 0,
      },
    };
  }

  private generateSections(
    findings: VulnerabilityFinding[],
    scans: SecurityScan[],
    type: ReportType
  ): ReportSection[] {
    const sections: ReportSection[] = [];

    // Critical findings section
    const criticalFindings = findings.filter((f) => f.severity === 'critical' || f.severity === 'high');
    if (criticalFindings.length > 0) {
      sections.push({
        id: 'critical-findings',
        title: 'Critical & High Severity Findings',
        content: this.formatFindingsList(criticalFindings),
        tables: [this.createFindingsTable(criticalFindings)],
      });
    }

    // Findings by category section
    sections.push({
      id: 'findings-by-category',
      title: 'Findings by Category',
      content: this.formatFindingsByCategory(findings),
    });

    // Scan activity section
    if (scans.length > 0) {
      sections.push({
        id: 'scan-activity',
        title: 'Scan Activity',
        content: this.formatScanActivity(scans),
        tables: [this.createScansTable(scans)],
      });
    }

    // Remediation progress section
    const fixedFindings = findings.filter((f) => f.status === 'fixed');
    if (fixedFindings.length > 0) {
      sections.push({
        id: 'remediation',
        title: 'Remediation Progress',
        content: `**${fixedFindings.length}** vulnerabilities were fixed during this period.`,
        tables: [this.createFindingsTable(fixedFindings)],
      });
    }

    return sections;
  }

  private formatFindingsList(findings: VulnerabilityFinding[]): string {
    if (findings.length === 0) return 'No findings in this category.';

    let content = '';
    for (const finding of findings.slice(0, 10)) {
      const severityInfo = SEVERITY_INFO[finding.severity];
      content += `- **[${finding.severity.toUpperCase()}]** ${finding.title}\n`;
      content += `  - Category: ${CATEGORY_INFO[finding.category]?.name || finding.category}\n`;
      content += `  - Status: ${finding.status}\n`;
      content += `  - Location: ${finding.location || 'N/A'}\n`;
    }

    if (findings.length > 10) {
      content += `\n*...and ${findings.length - 10} more findings*\n`;
    }

    return content;
  }

  private formatFindingsByCategory(findings: VulnerabilityFinding[]): string {
    let content = '';

    for (const [category, info] of Object.entries(CATEGORY_INFO)) {
      const categoryFindings = findings.filter((f) => f.category === category);
      if (categoryFindings.length > 0) {
        content += `### ${info.name}\n`;
        content += `${info.description}\n\n`;
        content += `- Total findings: ${categoryFindings.length}\n`;
        content += `- Open: ${categoryFindings.filter((f) => f.status === 'open').length}\n`;
        content += `- Fixed: ${categoryFindings.filter((f) => f.status === 'fixed').length}\n\n`;
      }
    }

    return content || 'No findings to categorize.';
  }

  private formatScanActivity(scans: SecurityScan[]): string {
    if (scans.length === 0) return 'No scans performed during this period.';

    const completed = scans.filter((s) => s.status === 'completed').length;
    const failed = scans.filter((s) => s.status === 'failed').length;
    const avgDuration = scans.reduce((sum, s) => sum + (s.summary?.duration || 0), 0) / scans.length;

    let content = '';
    content += `- Total scans: ${scans.length}\n`;
    content += `- Completed: ${completed}\n`;
    content += `- Failed: ${failed}\n`;
    content += `- Average duration: ${Math.round(avgDuration / 1000)}s\n`;

    return content;
  }

  private createFindingsTable(findings: VulnerabilityFinding[]): TableData {
    return {
      title: 'Findings List',
      headers: ['Severity', 'Title', 'Category', 'Status', 'Detected'],
      rows: findings.slice(0, 20).map((f) => [
        f.severity.toUpperCase(),
        f.title,
        CATEGORY_INFO[f.category]?.name || f.category,
        f.status,
        new Date(f.detectedAt).toLocaleDateString(),
      ]),
    };
  }

  private createScansTable(scans: SecurityScan[]): TableData {
    return {
      title: 'Scan History',
      headers: ['ID', 'Type', 'Status', 'Findings', 'Score', 'Duration'],
      rows: scans.slice(0, 10).map((s) => [
        s.id.slice(0, 12),
        s.type,
        s.status,
        String(s.findings.length),
        String(s.summary.securityScore),
        `${Math.round(s.summary.duration / 1000)}s`,
      ]),
    };
  }

  private formatIncidentDetails(finding: VulnerabilityFinding): string {
    return `
**Vulnerability:** ${finding.title}
**Severity:** ${finding.severity.toUpperCase()}
**Category:** ${CATEGORY_INFO[finding.category]?.name || finding.category}
**Status:** ${finding.status}

**Description:**
${finding.description}

**Evidence:**
${finding.evidence}

**Location:**
${finding.location || 'Not specified'}
    `.trim();
  }

  private formatTechnicalAnalysis(finding: VulnerabilityFinding): string {
    const check = CATEGORY_INFO[finding.category];
    return `
**Category Description:**
${check?.description || 'N/A'}

**Recommendation:**
${finding.recommendation || 'Manual remediation required'}

**References:**
${finding.references?.map((r) => `- ${r}`).join('\n') || 'No references available'}
    `.trim();
  }

  private formatIncidentTimeline(finding: VulnerabilityFinding): string {
    const events = [
      `**${new Date(finding.detectedAt).toLocaleString()}** - Vulnerability detected`,
    ];

    if (finding.lastFixAttempt) {
      events.push(`**${new Date(finding.lastFixAttempt).toLocaleString()}** - Fix attempted (attempt #${finding.fixAttempts})`);
    }

    if (finding.status === 'fixed') {
      events.push(`**${new Date().toLocaleString()}** - Vulnerability resolved`);
    }

    return events.join('\n\n');
  }

  private async generateRecommendations(findings: VulnerabilityFinding[]): Promise<string[]> {
    const recommendations: string[] = [];

    // Priority-based recommendations
    const criticalCount = findings.filter((f) => f.severity === 'critical').length;
    const highCount = findings.filter((f) => f.severity === 'high').length;

    if (criticalCount > 0) {
      recommendations.push(`Address ${criticalCount} critical severity vulnerabilities immediately`);
    }

    if (highCount > 0) {
      recommendations.push(`Prioritize fixing ${highCount} high severity vulnerabilities within this week`);
    }

    // Category-based recommendations
    const categoryGroups = findings.reduce((acc, f) => {
      acc[f.category] = (acc[f.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const topCategory = Object.entries(categoryGroups).sort((a, b) => b[1] - a[1])[0];
    if (topCategory) {
      recommendations.push(`Focus security improvements on ${CATEGORY_INFO[topCategory[0] as VulnerabilityCategory]?.name || topCategory[0]} (${topCategory[1]} findings)`);
    }

    // General recommendations
    recommendations.push('Run security scans regularly to catch new vulnerabilities early');
    recommendations.push('Enable auto-fix for low and medium severity issues to reduce manual work');
    recommendations.push('Review and update security policies based on recurring vulnerability patterns');

    return recommendations;
  }

  private async saveReport(report: SecurityReport): Promise<void> {
    // Add to history
    this.reportHistory.unshift(report);
    if (this.reportHistory.length > 50) {
      this.reportHistory = this.reportHistory.slice(0, 50);
    }

    // Save to localStorage
    try {
      localStorage.setItem('nco_security_reports', JSON.stringify(this.reportHistory));
    } catch (error) {
      // [REMOVED] console.error('Failed to save report history:', error);
    }

    // Save to file via API
    try {
      const type = report.type;
      const date = new Date(report.generatedAt).toISOString().split('T')[0];

      // Save JSON
      await fetch('/api/security/save-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: `.nco-workspace/security/reports/${type}/${date}.json`,
          content: this.exportToJSON(report),
        }),
      });

      // Save Markdown
      await fetch('/api/security/save-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: `.nco-workspace/security/reports/${type}/${date}.md`,
          content: this.exportToMarkdown(report),
        }),
      });
    } catch (error) {
      // [REMOVED] console.warn('Could not save report to file:', error);
    }
  }

  private loadReportHistory(): void {
    try {
      const historyStr = localStorage.getItem('nco_security_reports');
      if (historyStr) {
        this.reportHistory = JSON.parse(historyStr);
      }
    } catch (error) {
      // [REMOVED] console.warn('Failed to load report history:', error);
    }
  }
}

// =======================
// Singleton Instance
// =======================

let reporterInstance: SecurityReporter | null = null;

export function getSecurityReporter(): SecurityReporter {
  if (!reporterInstance) {
    reporterInstance = new SecurityReporter();
  }
  return reporterInstance;
}
