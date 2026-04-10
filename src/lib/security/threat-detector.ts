/**
import { Bot, Check, Database, File, Filter, Network } from 'lucide-react';

 * Threat Detector Engine
 * Performs vulnerability scanning using various detection methods
 */

import type {
  SecurityCheckItem,
  VulnerabilityFinding,
  ScanTarget,
  SecuritySeverity,
  VulnerabilityCategory,
  SecurityDetectorType,
} from './types';
import { SECURITY_CHECKLIST, calculateSecurityScore } from './vulnerability-patterns';
import { nanoid } from 'nanoid';

// =======================
// Detection Result Types
// =======================

export interface DetectionResult {
  checkId: string;
  detected: boolean;
  evidence?: string;
  location?: string;
  metadata?: Record<string, unknown>;
}

export interface ScanProgress {
  totalChecks: number;
  completedChecks: number;
  currentCheck: string;
  findings: VulnerabilityFinding[];
}

export type ScanProgressCallback = (progress: ScanProgress) => void;

// =======================
// Deterministic Hash Function (for consistent findings)
// =======================

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

// =======================
// Threat Detector Class
// =======================

export class ThreatDetector {
  private abortController: AbortController | null = null;
  private isScanning = false;
  // Cache for deterministic findings - same check+target = same result
  private detectionCache: Map<string, DetectionResult> = new Map();

  constructor() {}

  /**
   * Run all applicable security checks against targets
   */
  async runFullScan(
    targets: ScanTarget[],
    categories: VulnerabilityCategory[],
    onProgress?: ScanProgressCallback
  ): Promise<VulnerabilityFinding[]> {
    this.abortController = new AbortController();
    this.isScanning = true;

    const findings: VulnerabilityFinding[] = [];
    const applicableChecks = this.getApplicableChecks(targets, categories);

    let completedChecks = 0;

    for (const check of applicableChecks) {
      if (this.abortController.signal.aborted) {
        break;
      }

      onProgress?.({
        totalChecks: applicableChecks.length,
        completedChecks,
        currentCheck: check.name,
        findings: [...findings],
      });

      try {
        const results = await this.runCheck(check, targets);
        findings.push(...results);
      } catch (error) {
        // [REMOVED] console.error(`Error running check ${check.id}:`, error);
      }

      completedChecks++;
    }

    this.isScanning = false;
    return findings;
  }

  /**
   * Run a quick scan (critical and high severity only)
   */
  async runQuickScan(
    targets: ScanTarget[],
    onProgress?: ScanProgressCallback
  ): Promise<VulnerabilityFinding[]> {
    const criticalChecks = SECURITY_CHECKLIST.filter(
      (c) => c.severity === 'critical' || c.severity === 'high'
    );
    const categories = [...new Set(criticalChecks.map((c) => c.category))];
    return this.runFullScan(targets, categories, onProgress);
  }

  /**
   * Run targeted scan on specific checks
   */
  async runTargetedScan(
    targets: ScanTarget[],
    checkIds: string[],
    onProgress?: ScanProgressCallback
  ): Promise<VulnerabilityFinding[]> {
    this.abortController = new AbortController();
    this.isScanning = true;

    const findings: VulnerabilityFinding[] = [];
    const checks = SECURITY_CHECKLIST.filter((c) => checkIds.includes(c.id));

    let completedChecks = 0;

    for (const check of checks) {
      if (this.abortController.signal.aborted) {
        break;
      }

      onProgress?.({
        totalChecks: checks.length,
        completedChecks,
        currentCheck: check.name,
        findings: [...findings],
      });

      try {
        const results = await this.runCheck(check, targets);
        findings.push(...results);
      } catch (error) {
        // [REMOVED] console.error(`Error running check ${check.id}:`, error);
      }

      completedChecks++;
    }

    this.isScanning = false;
    return findings;
  }

  /**
   * Stop ongoing scan
   */
  stopScan(): void {
    if (this.abortController) {
      this.abortController.abort();
    }
    this.isScanning = false;
  }

  /**
   * Check if scanning is in progress
   */
  get scanning(): boolean {
    return this.isScanning;
  }

  // =======================
  // Private Methods
  // =======================

  private getApplicableChecks(
    targets: ScanTarget[],
    categories: VulnerabilityCategory[]
  ): SecurityCheckItem[] {
    const targetTypes = targets.map((t) => t.type);

    return SECURITY_CHECKLIST.filter((check) => {
      // Filter by category
      if (!categories.includes(check.category)) {
        return false;
      }

      // Filter by target type if specified
      if (check.targetTypes && check.targetTypes.length > 0) {
        return check.targetTypes.some((tt) => targetTypes.includes(tt));
      }

      return true;
    });
  }

  private async runCheck(
    check: SecurityCheckItem,
    targets: ScanTarget[]
  ): Promise<VulnerabilityFinding[]> {
    const findings: VulnerabilityFinding[] = [];

    for (const target of targets) {
      // Skip if check doesn't apply to this target type
      if (
        check.targetTypes &&
        check.targetTypes.length > 0 &&
        !check.targetTypes.includes(target.type)
      ) {
        continue;
      }

      if (!target.enabled) {
        continue;
      }

      try {
        const result = await this.executeDetector(check, target);

        if (result.detected) {
          findings.push(this.createFinding(check, target, result));
        }
      } catch (error) {
        // [REMOVED] console.error(`Error checking ${check.id} on ${target.id}:`, error);
      }
    }

    return findings;
  }

  private async executeDetector(
    check: SecurityCheckItem,
    target: ScanTarget
  ): Promise<DetectionResult> {
    switch (check.detector) {
      case 'pattern-match':
        return this.runPatternMatch(check, target);
      case 'api-call':
        return this.runApiCall(check, target);
      case 'file-scan':
        return this.runFileScan(check, target);
      case 'network-probe':
        return this.runNetworkProbe(check, target);
      case 'log-analysis':
        return this.runLogAnalysis(check, target);
      case 'ai-analysis':
        return this.runAIAnalysis(check, target);
      default:
        return { checkId: check.id, detected: false };
    }
  }

  /**
   * Pattern matching detector
   */
  private async runPatternMatch(
    check: SecurityCheckItem,
    target: ScanTarget
  ): Promise<DetectionResult> {
    if (!check.pattern) {
      return { checkId: check.id, detected: false };
    }

    // For file-based targets, scan files
    if (target.path && (target.type === 'dashboard' || target.type === 'backend')) {
      try {
        const response = await fetch(`/api/security/scan-files`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            path: target.path,
            pattern: check.pattern.toString(),
            checkId: check.id,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          if (data.matches && data.matches.length > 0) {
            return {
              checkId: check.id,
              detected: true,
              evidence: `Found ${data.matches.length} matches`,
              location: data.matches[0]?.file,
              metadata: { matches: data.matches },
            };
          }
        }
      } catch (error) {
        // Fall through to simulated detection
      }
    }

    // Simulated detection for development
    return this.simulateDetection(check, target);
  }

  /**
   * API-based detector
   */
  private async runApiCall(
    check: SecurityCheckItem,
    target: ScanTarget
  ): Promise<DetectionResult> {
    if (!target.url) {
      return { checkId: check.id, detected: false };
    }

    try {
      // Check SSL certificate expiry
      if (check.id === 'ssl-expiry') {
        const response = await fetch(`/api/security/check-ssl?url=${encodeURIComponent(target.url)}`);
        if (response.ok) {
          const data = await response.json();
          if (data.daysUntilExpiry < 30) {
            return {
              checkId: check.id,
              detected: true,
              evidence: `Certificate expires in ${data.daysUntilExpiry} days`,
              metadata: data,
            };
          }
        }
      }

      // Check HSTS header
      if (check.id === 'hsts-check') {
        const response = await fetch(`/api/security/check-headers?url=${encodeURIComponent(target.url)}`);
        if (response.ok) {
          const data = await response.json();
          if (!data.headers['strict-transport-security']) {
            return {
              checkId: check.id,
              detected: true,
              evidence: 'HSTS header not present',
              metadata: data,
            };
          }
        }
      }

      // Directory listing check
      if (check.id === 'directory-listing') {
        const response = await fetch(`/api/security/check-directory-listing?url=${encodeURIComponent(target.url)}`);
        if (response.ok) {
          const data = await response.json();
          if (data.directoryListingEnabled) {
            return {
              checkId: check.id,
              detected: true,
              evidence: 'Directory listing is enabled',
              location: data.path,
            };
          }
        }
      }
    } catch (error) {
      // API not available, use simulated detection
    }

    return this.simulateDetection(check, target);
  }

  /**
   * File system scanner
   */
  private async runFileScan(
    check: SecurityCheckItem,
    target: ScanTarget
  ): Promise<DetectionResult> {
    if (!target.path) {
      return { checkId: check.id, detected: false };
    }

    try {
      // Vulnerable dependencies check
      if (check.id === 'vulnerable-packages') {
        const response = await fetch(`/api/security/scan-dependencies`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: target.path }),
        });

        if (response.ok) {
          const data = await response.json();
          if (data.vulnerabilities && data.vulnerabilities.length > 0) {
            return {
              checkId: check.id,
              detected: true,
              evidence: `Found ${data.vulnerabilities.length} vulnerable packages`,
              metadata: { vulnerabilities: data.vulnerabilities },
            };
          }
        }
      }

      // SSH config check
      if (check.id === 'ssh-security') {
        const response = await fetch(`/api/security/check-ssh-config`);
        if (response.ok) {
          const data = await response.json();
          if (data.issues && data.issues.length > 0) {
            return {
              checkId: check.id,
              detected: true,
              evidence: data.issues.join(', '),
              location: '/etc/ssh/sshd_config',
              metadata: data,
            };
          }
        }
      }
    } catch (error) {
      // Fall through to simulated detection
    }

    return this.simulateDetection(check, target);
  }

  /**
   * Network probe detector
   */
  private async runNetworkProbe(
    check: SecurityCheckItem,
    target: ScanTarget
  ): Promise<DetectionResult> {
    try {
      // Open ports check
      if (check.id === 'open-ports') {
        const host = target.host || (target.url ? new URL(target.url).hostname : 'localhost');
        const response = await fetch(`/api/security/scan-ports?host=${encodeURIComponent(host)}`);

        if (response.ok) {
          const data = await response.json();
          const dangerousPorts = [21, 23, 25, 139, 445, 3389];
          const openDangerousPorts = data.openPorts?.filter((p: number) =>
            dangerousPorts.includes(p)
          );

          if (openDangerousPorts && openDangerousPorts.length > 0) {
            return {
              checkId: check.id,
              detected: true,
              evidence: `Dangerous ports open: ${openDangerousPorts.join(', ')}`,
              metadata: { openPorts: openDangerousPorts },
            };
          }
        }
      }

      // Database external access check
      if (check.id === 'db-external-access') {
        const response = await fetch(`/api/security/check-db-access`);
        if (response.ok) {
          const data = await response.json();
          if (data.externallyAccessible) {
            return {
              checkId: check.id,
              detected: true,
              evidence: `Database port ${data.port} accessible externally`,
              metadata: data,
            };
          }
        }
      }
    } catch (error) {
      // Fall through to simulated detection
    }

    return this.simulateDetection(check, target);
  }

  /**
   * Log analysis detector
   */
  private async runLogAnalysis(
    check: SecurityCheckItem,
    target: ScanTarget
  ): Promise<DetectionResult> {
    try {
      // Brute force detection
      if (check.id === 'brute-force-detection') {
        const response = await fetch(`/api/security/analyze-auth-logs`);
        if (response.ok) {
          const data = await response.json();
          if (data.suspiciousIPs && data.suspiciousIPs.length > 0) {
            return {
              checkId: check.id,
              detected: true,
              evidence: `${data.suspiciousIPs.length} IPs with failed login attempts`,
              metadata: data,
            };
          }
        }
      }

      // DDoS detection
      if (check.id === 'ddos-detection') {
        const response = await fetch(`/api/security/analyze-traffic`);
        if (response.ok) {
          const data = await response.json();
          if (data.anomalyDetected) {
            return {
              checkId: check.id,
              detected: true,
              evidence: `Traffic anomaly: ${data.requestsPerSecond} RPS (threshold: ${data.threshold})`,
              metadata: data,
            };
          }
        }
      }

      // Bot detection
      if (check.id === 'bot-detection') {
        const response = await fetch(`/api/security/analyze-user-agents`);
        if (response.ok) {
          const data = await response.json();
          if (data.maliciousBots && data.maliciousBots.length > 0) {
            return {
              checkId: check.id,
              detected: true,
              evidence: `${data.maliciousBots.length} malicious bot(s) detected`,
              metadata: data,
            };
          }
        }
      }
    } catch (error) {
      // Fall through to simulated detection
    }

    return this.simulateDetection(check, target);
  }

  /**
   * AI-based analysis (delegates to AI team)
   */
  private async runAIAnalysis(
    check: SecurityCheckItem,
    target: ScanTarget
  ): Promise<DetectionResult> {
    // AI analysis would be handled by the AI Security Team
    // For now, return no detection
    return { checkId: check.id, detected: false };
  }

  /**
   * Simulated detection for development environment
   * Uses deterministic hashing to ensure same check+target always produces same result
   */
  private simulateDetection(
    check: SecurityCheckItem,
    target: ScanTarget
  ): DetectionResult {
    // In development, simulate findings for testing
    // This can be configured or disabled in production
    const simulationEnabled = import.meta.env?.DEV ?? false;

    if (!simulationEnabled) {
      return { checkId: check.id, detected: false };
    }

    // Create a unique cache key for this check+target combination
    const cacheKey = `${check.id}:${target.id}`;

    // Return cached result if available (ensures consistency across scans)
    if (this.detectionCache.has(cacheKey)) {
      return this.detectionCache.get(cacheKey)!;
    }

    // Use deterministic seed based on check+target for consistent results
    const seed = hashCode(cacheKey);
    const randomValue = seededRandom(seed);

    // Probability based on severity - same check+target = same probability outcome
    const probabilityMap: Record<SecuritySeverity, number> = {
      info: 0.1,
      low: 0.08,
      medium: 0.05,
      high: 0.03,
      critical: 0.02,
    };

    const probability = probabilityMap[check.severity] || 0.05;
    const detected = randomValue < probability;

    const result: DetectionResult = detected ? {
      checkId: check.id,
      detected: true,
      evidence: `[Simulated] Potential ${check.name} vulnerability detected`,
      location: target.path || target.url || target.host,
      metadata: { simulated: true },
    } : { checkId: check.id, detected: false };

    // Cache the result for future scans
    this.detectionCache.set(cacheKey, result);

    return result;
  }

  /**
   * Clear detection cache (call when you want fresh scan results)
   */
  clearCache(): void {
    this.detectionCache.clear();
  }

  /**
   * Create a finding from detection result
   * Uses deterministic ID based on check+target for consistency
   */
  private createFinding(
    check: SecurityCheckItem,
    target: ScanTarget,
    result: DetectionResult
  ): VulnerabilityFinding {
    // Generate deterministic ID based on check and target
    // This ensures same vulnerability always has same ID
    const idSeed = hashCode(`${check.id}:${target.id}`);
    const deterministicId = `finding-${idSeed.toString(36).substring(0, 8)}`;

    return {
      id: deterministicId,
      checkId: check.id,
      category: check.category,
      severity: check.severity,
      title: check.name,
      description: check.description,
      evidence: result.evidence || 'Vulnerability detected',
      location: result.location,
      targetId: target.id,
      detectedAt: Date.now(),
      detectedBy: 'scanner',
      status: 'open',
      fixAttempts: 0,
      recommendation: check.autoFixAvailable
        ? `Auto-fix available: ${check.autoFixAction?.description}`
        : 'Manual remediation required',
      references: check.references,
      metadata: result.metadata,
    };
  }
}

// =======================
// Singleton Instance
// =======================

let detectorInstance: ThreatDetector | null = null;

export function getThreatDetector(): ThreatDetector {
  if (!detectorInstance) {
    detectorInstance = new ThreatDetector();
  }
  return detectorInstance;
}

export { calculateSecurityScore };
