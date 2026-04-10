/**
 * Security Scanner (dyad + december pattern)
 *
 * Detects common security issues in generated code:
 * - XSS vulnerabilities (dangerouslySetInnerHTML, eval)
 * - Hardcoded secrets (API keys, tokens, passwords)
 * - Unsafe patterns (document.write, innerHTML assignments)
 */

// ============================================================================
// Types
// ============================================================================

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export interface SecurityFinding {
  id: string;
  severity: Severity;
  category: string;
  message: string;
  file: string;
  line: number;
  code: string;
  suggestion: string;
}

export interface SecurityScanResult {
  findings: SecurityFinding[];
  summary: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
    total: number;
  };
  score: number; // 0-100, higher is safer
  scannedAt: number;
  fileCount: number;
}

// ============================================================================
// Security Rules
// ============================================================================

interface SecurityRule {
  id: string;
  severity: Severity;
  category: string;
  pattern: RegExp;
  message: string;
  suggestion: string;
}

const SECURITY_RULES: SecurityRule[] = [
  // XSS
  {
    id: 'xss-dangerous-html',
    severity: 'critical',
    category: 'XSS',
    pattern: /dangerouslySetInnerHTML/g,
    message: 'dangerouslySetInnerHTML can lead to XSS attacks',
    suggestion: 'Use a sanitization library like DOMPurify or render text content directly',
  },
  {
    id: 'xss-eval',
    severity: 'critical',
    category: 'XSS',
    pattern: /\beval\s*\(/g,
    message: 'eval() executes arbitrary code and is a major security risk',
    suggestion: 'Use JSON.parse() for data or Function constructor if absolutely needed',
  },
  {
    id: 'xss-document-write',
    severity: 'high',
    category: 'XSS',
    pattern: /document\.write\s*\(/g,
    message: 'document.write() can overwrite the entire page and enable XSS',
    suggestion: 'Use DOM manipulation methods like createElement/appendChild',
  },
  {
    id: 'xss-innerhtml',
    severity: 'high',
    category: 'XSS',
    pattern: /\.innerHTML\s*=/g,
    message: 'Direct innerHTML assignment can lead to XSS',
    suggestion: 'Use textContent for text or a sanitization library for HTML',
  },

  // Secrets
  {
    id: 'secret-api-key',
    severity: 'critical',
    category: 'Secrets',
    pattern: /(?:api[_-]?key|apikey)\s*[:=]\s*['"][A-Za-z0-9_-]{20,}['"]/gi,
    message: 'Hardcoded API key detected',
    suggestion: 'Use environment variables (import.meta.env.VITE_*) instead',
  },
  {
    id: 'secret-token',
    severity: 'critical',
    category: 'Secrets',
    pattern: /(?:token|secret|password)\s*[:=]\s*['"][A-Za-z0-9_-]{10,}['"]/gi,
    message: 'Hardcoded secret/token detected',
    suggestion: 'Store secrets in environment variables, never in source code',
  },
  {
    id: 'secret-aws',
    severity: 'critical',
    category: 'Secrets',
    pattern: /AKIA[0-9A-Z]{16}/g,
    message: 'AWS access key ID detected',
    suggestion: 'Use AWS IAM roles or environment variables',
  },
  {
    id: 'secret-private-key',
    severity: 'critical',
    category: 'Secrets',
    pattern: /-----BEGIN (?:RSA )?PRIVATE KEY-----/g,
    message: 'Private key detected in source code',
    suggestion: 'Store private keys in secure key management, never in code',
  },

  // Unsafe Patterns
  {
    id: 'unsafe-new-function',
    severity: 'high',
    category: 'Code Injection',
    pattern: /new\s+Function\s*\(/g,
    message: 'new Function() can execute arbitrary code',
    suggestion: 'Avoid dynamic code execution; use safer alternatives',
  },
  {
    id: 'unsafe-settimeout-string',
    severity: 'medium',
    category: 'Code Injection',
    pattern: /setTimeout\s*\(\s*['"`]/g,
    message: 'setTimeout with string argument executes code like eval',
    suggestion: 'Pass a function reference instead of a string',
  },
  {
    id: 'unsafe-setinterval-string',
    severity: 'medium',
    category: 'Code Injection',
    pattern: /setInterval\s*\(\s*['"`]/g,
    message: 'setInterval with string argument executes code like eval',
    suggestion: 'Pass a function reference instead of a string',
  },
  {
    id: 'unsafe-http',
    severity: 'medium',
    category: 'Transport',
    pattern: /['"]http:\/\/(?!localhost|127\.0\.0\.1)/g,
    message: 'HTTP URL detected (not HTTPS)',
    suggestion: 'Use HTTPS for all external requests',
  },

  // React-specific
  {
    id: 'react-href-javascript',
    severity: 'high',
    category: 'XSS',
    pattern: /href\s*=\s*['"]javascript:/gi,
    message: 'javascript: protocol in href enables XSS',
    suggestion: 'Use onClick handlers instead of javascript: URLs',
  },

  // Info
  {
    id: 'info-console-log',
    severity: 'info',
    category: 'Code Quality',
    pattern: /console\.log\s*\(/g,
    message: 'console.log found (may leak data in production)',
    suggestion: 'Remove console.log before production or use a proper logger',
  },
  {
    id: 'info-todo',
    severity: 'info',
    category: 'Code Quality',
    pattern: /\/\/\s*(?:TODO|FIXME|HACK|XXX)\b/gi,
    message: 'TODO/FIXME comment found',
    suggestion: 'Address the TODO before deployment',
  },
];

// ============================================================================
// Security Scanner
// ============================================================================

export class SecurityScanner {
  /**
   * Scan files for security issues
   */
  scan(files: Array<{ path: string; content: string }>): SecurityScanResult {
    const findings: SecurityFinding[] = [];
    let findingId = 0;

    for (const file of files) {
      // Skip non-code files
      if (!file.path.match(/\.(tsx?|jsx?|mjs|cjs)$/)) continue;

      const lines = file.content.split('\n');

      for (const rule of SECURITY_RULES) {
        // Reset regex state
        rule.pattern.lastIndex = 0;

        for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
          const line = lines[lineIdx];
          rule.pattern.lastIndex = 0;

          if (rule.pattern.test(line)) {
            // Avoid duplicate findings for same line
            const existing = findings.find(
              f => f.file === file.path && f.line === lineIdx + 1 && f.category === rule.category
            );
            if (!existing) {
              findings.push({
                id: `finding-${++findingId}`,
                severity: rule.severity,
                category: rule.category,
                message: rule.message,
                file: file.path,
                line: lineIdx + 1,
                code: line.trim().slice(0, 120),
                suggestion: rule.suggestion,
              });
            }
          }
        }
      }
    }

    // Sort by severity
    const severityOrder: Record<Severity, number> = {
      critical: 0, high: 1, medium: 2, low: 3, info: 4,
    };
    findings.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

    // Calculate summary
    const summary = {
      critical: findings.filter(f => f.severity === 'critical').length,
      high: findings.filter(f => f.severity === 'high').length,
      medium: findings.filter(f => f.severity === 'medium').length,
      low: findings.filter(f => f.severity === 'low').length,
      info: findings.filter(f => f.severity === 'info').length,
      total: findings.length,
    };

    // Score: start at 100, deduct for findings
    const deductions = {
      critical: 25,
      high: 15,
      medium: 8,
      low: 3,
      info: 1,
    };
    let score = 100;
    for (const finding of findings) {
      score -= deductions[finding.severity];
    }

    return {
      findings,
      summary,
      score: Math.max(0, Math.min(100, score)),
      scannedAt: Date.now(),
      fileCount: files.length,
    };
  }
}

// ============================================================================
// Singleton
// ============================================================================

export const securityScanner = new SecurityScanner();
export default securityScanner;
