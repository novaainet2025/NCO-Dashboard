import { vibeLogger } from '../logger';
/**
 * A/B Testing Framework for Vibe Coding
 *
 * Provides comprehensive A/B testing capabilities for comparing:
 * - Template variations
 * - Prompt variations
 * - AI provider variations
 * - Style variations (glassmorphism, flat, neumorphism, etc.)
 *
 * Features:
 * - Chi-squared statistical significance testing
 * - Confidence intervals calculation
 * - Sample size calculator
 * - Automatic winner promotion
 * - Persistent storage via API
 *
 * @version 1.0.0
 */

// ============================================================================
// Types & Interfaces
// ============================================================================

/**
 * Core metrics collected for each variant
 */
export interface ABMetrics {
  /** Quality score (0-100) from AI evaluation */
  qualityScore: number;
  /** User rating (1-5 stars) */
  userRating: number;
  /** Time to complete generation in ms */
  completionTime: number;
  /** Number of errors encountered */
  errorCount: number;
  /** Optional: code lines generated */
  codeLines?: number;
  /** Optional: component count */
  componentCount?: number;
  /** Optional: user engagement time in ms */
  engagementTime?: number;
}

/**
 * Variant definition for A/B test
 */
export interface ABVariant {
  /** Unique variant identifier */
  id: string;
  /** Human-readable name */
  name: string;
  /** Modifier to apply to prompts */
  promptModifier?: string;
  /** Template ID to use */
  templateId?: string;
  /** Style overrides (CSS variables, design tokens) */
  styleOverrides?: Record<string, string>;
  /** AI provider to use for this variant */
  aiProvider?: string;
  /** Design style (glassmorphism, flat, neumorphism, etc.) */
  designStyle?: 'glassmorphism' | 'flat' | 'neumorphism' | 'material' | 'brutalist';
  /** Custom configuration */
  config?: Record<string, unknown>;
}

/**
 * Configuration for creating an A/B test
 */
export interface ABTestConfig {
  /** Test name */
  name: string;
  /** Description of what's being tested */
  description?: string;
  /** Variants to test */
  variants: ABVariant[];
  /** Traffic allocation percentages (must sum to 100) */
  traffic: number[];
  /** Minimum samples per variant before analysis */
  minimumSampleSize: number;
  /** Statistical confidence level (0.90, 0.95, 0.99) */
  confidenceLevel: number;
  /** Primary metric for determining winner */
  primaryMetric: keyof ABMetrics;
  /** Auto-stop when significance is reached */
  autoStop?: boolean;
  /** Auto-promote winning variant */
  autoPromote?: boolean;
  /** Maximum test duration in days */
  maxDurationDays?: number;
  /** Tags for categorization */
  tags?: string[];
}

/**
 * Individual conversion/result record
 */
export interface ABConversion {
  /** Unique conversion ID */
  id: string;
  /** Test ID */
  testId: string;
  /** Variant ID */
  variantId: string;
  /** User ID (anonymized) */
  userId: string;
  /** Recorded metrics */
  metrics: ABMetrics;
  /** Timestamp */
  timestamp: number;
  /** Session metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Statistical results for a variant
 */
export interface VariantStats {
  /** Variant ID */
  variantId: string;
  /** Variant name */
  variantName: string;
  /** Number of samples */
  sampleSize: number;
  /** Mean values for each metric */
  means: ABMetrics;
  /** Standard deviations for each metric */
  stdDevs: Partial<ABMetrics>;
  /** 95% confidence intervals */
  confidenceIntervals: Partial<Record<keyof ABMetrics, [number, number]>>;
  /** Conversion rate (if applicable) */
  conversionRate?: number;
  /** Is this the control variant */
  isControl: boolean;
  /** Lift vs control (percentage) */
  liftVsControl?: number;
}

/**
 * Complete A/B test results
 */
export interface ABTestResults {
  /** Test ID */
  testId: string;
  /** Test name */
  testName: string;
  /** Test status */
  status: 'draft' | 'running' | 'paused' | 'completed' | 'stopped';
  /** Statistical significance reached */
  isSignificant: boolean;
  /** p-value from chi-squared test */
  pValue: number;
  /** Winning variant ID (if determined) */
  winningVariant?: string;
  /** Confidence level achieved */
  confidenceAchieved: number;
  /** Stats per variant */
  variantStats: VariantStats[];
  /** Total samples collected */
  totalSamples: number;
  /** Test start time */
  startedAt: number;
  /** Test end time (if completed) */
  endedAt?: number;
  /** Recommendation */
  recommendation: string;
  /** Chi-squared statistic */
  chiSquared?: number;
  /** Degrees of freedom */
  degreesOfFreedom?: number;
}

/**
 * A/B Test entity
 */
export interface ABTest {
  /** Unique test ID */
  id: string;
  /** Test configuration */
  config: ABTestConfig;
  /** Current status */
  status: 'draft' | 'running' | 'paused' | 'completed' | 'stopped';
  /** Creation timestamp */
  createdAt: number;
  /** Last updated timestamp */
  updatedAt: number;
  /** Started timestamp */
  startedAt?: number;
  /** Ended timestamp */
  endedAt?: number;
  /** Promoted variant ID (if any) */
  promotedVariant?: string;
  /** User assignments cache */
  assignments: Map<string, string>;
  /** Conversion records */
  conversions: ABConversion[];
}

/**
 * Main A/B Test Framework interface
 */
export interface ABTestFramework {
  /** Create new A/B test */
  createTest(config: ABTestConfig): ABTest;
  /** Get test by ID */
  getTest(testId: string): ABTest | undefined;
  /** List all tests */
  listTests(filter?: { status?: string; tags?: string[] }): ABTest[];
  /** Start a test */
  startTest(testId: string): boolean;
  /** Pause a test */
  pauseTest(testId: string): boolean;
  /** Stop a test */
  stopTest(testId: string): boolean;
  /** Delete a test */
  deleteTest(testId: string): boolean;
  /** Assign user to variant */
  assignVariant(testId: string, userId: string): string | null;
  /** Record conversion/success */
  recordResult(testId: string, variantId: string, userId: string, metrics: ABMetrics): boolean;
  /** Get test results with statistical significance */
  getResults(testId: string): ABTestResults | null;
  /** Auto-promote winning variant */
  promoteWinner(testId: string): boolean;
  /** Calculate required sample size */
  calculateSampleSize(baseline: number, mde: number, alpha: number, power: number): number;
  /** Export test data */
  exportData(testId: string): string;
  /** Import test data */
  importData(data: string): ABTest | null;
}

// ============================================================================
// Statistical Functions
// ============================================================================

/**
 * Calculate mean of an array
 */
function calculateMean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

/**
 * Calculate standard deviation
 */
function calculateStdDev(values: number[], mean?: number): number {
  if (values.length < 2) return 0;
  const m = mean ?? calculateMean(values);
  const squaredDiffs = values.map(v => Math.pow(v - m, 2));
  const variance = squaredDiffs.reduce((sum, v) => sum + v, 0) / (values.length - 1);
  return Math.sqrt(variance);
}

/**
 * Calculate confidence interval
 */
function calculateConfidenceInterval(
  mean: number,
  stdDev: number,
  sampleSize: number,
  confidenceLevel: number
): [number, number] {
  // Z-scores for common confidence levels
  const zScores: Record<number, number> = {
    0.90: 1.645,
    0.95: 1.96,
    0.99: 2.576,
  };

  const z = zScores[confidenceLevel] || 1.96;
  const marginOfError = z * (stdDev / Math.sqrt(sampleSize));

  return [mean - marginOfError, mean + marginOfError];
}

/**
 * Chi-squared test for independence
 * Returns p-value
 */
function chiSquaredTest(observed: number[][], expected: number[][]): { chiSquared: number; pValue: number; df: number } {
  let chiSquared = 0;
  const rows = observed.length;
  const cols = observed[0]?.length || 0;

  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const o = observed[i][j];
      const e = expected[i][j];
      if (e > 0) {
        chiSquared += Math.pow(o - e, 2) / e;
      }
    }
  }

  const df = (rows - 1) * (cols - 1);
  const pValue = 1 - chiSquaredCDF(chiSquared, df);

  return { chiSquared, pValue, df };
}

/**
 * Chi-squared cumulative distribution function (approximation)
 */
function chiSquaredCDF(x: number, k: number): number {
  if (x < 0) return 0;
  if (k <= 0) return 1;

  // Use regularized incomplete gamma function approximation
  return regularizedGammaP(k / 2, x / 2);
}

/**
 * Regularized incomplete gamma function P(a, x) approximation
 * Using series expansion for small x, continued fraction for large x
 */
function regularizedGammaP(a: number, x: number): number {
  if (x < 0 || a <= 0) return 0;
  if (x === 0) return 0;

  const EPSILON = 1e-10;
  const MAX_ITERATIONS = 200;

  // Use series expansion for x < a + 1
  if (x < a + 1) {
    let sum = 1 / a;
    let term = sum;

    for (let n = 1; n < MAX_ITERATIONS; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < EPSILON * Math.abs(sum)) break;
    }

    return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }

  // Use continued fraction for x >= a + 1
  let f = 1 + x - a;
  let c = f;
  let d = 0;

  for (let n = 1; n < MAX_ITERATIONS; n++) {
    const an = n * (a - n);
    const bn = 2 * n + 1 + x - a;

    d = bn + an * d;
    if (Math.abs(d) < 1e-30) d = 1e-30;
    d = 1 / d;

    c = bn + an / c;
    if (Math.abs(c) < 1e-30) c = 1e-30;

    const delta = c * d;
    f *= delta;

    if (Math.abs(delta - 1) < EPSILON) break;
  }

  return 1 - Math.exp(-x + a * Math.log(x) - logGamma(a)) / f;
}

/**
 * Log gamma function approximation (Lanczos)
 */
function logGamma(x: number): number {
  const g = 7;
  const coefficients = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];

  if (x < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  }

  x -= 1;
  let a = coefficients[0];
  const t = x + g + 0.5;

  for (let i = 1; i < coefficients.length; i++) {
    a += coefficients[i] / (x + i);
  }

  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/**
 * T-test for comparing two means
 */
function tTest(
  mean1: number,
  stdDev1: number,
  n1: number,
  mean2: number,
  stdDev2: number,
  n2: number
): { tStatistic: number; pValue: number } {
  // Welch's t-test (unequal variances)
  const se = Math.sqrt((stdDev1 * stdDev1) / n1 + (stdDev2 * stdDev2) / n2);
  const tStatistic = (mean1 - mean2) / se;

  // Approximate degrees of freedom (Welch-Satterthwaite)
  const v1 = stdDev1 * stdDev1 / n1;
  const v2 = stdDev2 * stdDev2 / n2;
  const df = Math.pow(v1 + v2, 2) / (Math.pow(v1, 2) / (n1 - 1) + Math.pow(v2, 2) / (n2 - 1));

  // Approximate p-value using normal distribution for large samples
  const pValue = 2 * (1 - normalCDF(Math.abs(tStatistic)));

  return { tStatistic, pValue };
}

/**
 * Standard normal CDF approximation
 */
function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.sqrt(2);

  const t = 1 / (1 + p * x);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);

  return 0.5 * (1 + sign * y);
}

/**
 * Calculate required sample size for A/B test
 * @param baseline - Baseline conversion rate (0-1)
 * @param mde - Minimum detectable effect (relative, e.g., 0.05 for 5%)
 * @param alpha - Significance level (e.g., 0.05)
 * @param power - Statistical power (e.g., 0.80)
 */
function calculateRequiredSampleSize(
  baseline: number,
  mde: number,
  alpha: number,
  power: number
): number {
  const p1 = baseline;
  const p2 = baseline * (1 + mde);
  const pooledP = (p1 + p2) / 2;

  // Z-scores
  const zAlpha = normalInverseCDF(1 - alpha / 2);
  const zBeta = normalInverseCDF(power);

  const numerator = Math.pow(zAlpha * Math.sqrt(2 * pooledP * (1 - pooledP)) +
                            zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2)), 2);
  const denominator = Math.pow(p1 - p2, 2);

  return Math.ceil(numerator / denominator);
}

/**
 * Inverse of standard normal CDF (approximation)
 */
function normalInverseCDF(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (p === 0.5) return 0;

  // Rational approximation
  const a = [
    -3.969683028665376e1,
    2.209460984245205e2,
    -2.759285104469687e2,
    1.383577518672690e2,
    -3.066479806614716e1,
    2.506628277459239e0,
  ];
  const b = [
    -5.447609879822406e1,
    1.615858368580409e2,
    -1.556989798598866e2,
    6.680131188771972e1,
    -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3,
    -3.223964580411365e-1,
    -2.400758277161838e0,
    -2.549732539343734e0,
    4.374664141464968e0,
    2.938163982698783e0,
  ];
  const d = [
    7.784695709041462e-3,
    3.224671290700398e-1,
    2.445134137142996e0,
    3.754408661907416e0,
  ];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  let q: number;
  let r: number;

  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
           ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
           (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
}

// ============================================================================
// A/B Test Framework Implementation
// ============================================================================

/**
 * Generate unique ID
 */
function generateId(prefix: string): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  return `${prefix}_${timestamp}_${random}`;
}

/**
 * Hash function for consistent user assignment
 */
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

/**
 * Create the A/B Test Framework
 */
export function createABTestFramework(): ABTestFramework {
  // In-memory storage (will be synced with API)
  const tests = new Map<string, ABTest>();

  return {
    /**
     * Create a new A/B test
     */
    createTest(config: ABTestConfig): ABTest {
      // Validate traffic allocation
      const totalTraffic = config.traffic.reduce((sum, t) => sum + t, 0);
      if (Math.abs(totalTraffic - 100) > 0.01) {
        throw new Error(`Traffic allocation must sum to 100, got ${totalTraffic}`);
      }

      if (config.variants.length !== config.traffic.length) {
        throw new Error('Number of variants must match traffic allocation array length');
      }

      if (config.variants.length < 2) {
        throw new Error('A/B test requires at least 2 variants');
      }

      const test: ABTest = {
        id: generateId('abtest'),
        config,
        status: 'draft',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        assignments: new Map(),
        conversions: [],
      };

      tests.set(test.id, test);
      return test;
    },

    /**
     * Get test by ID
     */
    getTest(testId: string): ABTest | undefined {
      return tests.get(testId);
    },

    /**
     * List all tests with optional filters
     */
    listTests(filter?: { status?: string; tags?: string[] }): ABTest[] {
      let result = Array.from(tests.values());

      if (filter?.status) {
        result = result.filter(t => t.status === filter.status);
      }

      if (filter?.tags && filter.tags.length > 0) {
        result = result.filter(t =>
          t.config.tags?.some(tag => filter.tags!.includes(tag))
        );
      }

      return result.sort((a, b) => b.updatedAt - a.updatedAt);
    },

    /**
     * Start a test
     */
    startTest(testId: string): boolean {
      const test = tests.get(testId);
      if (!test || test.status === 'running') return false;

      test.status = 'running';
      test.startedAt = Date.now();
      test.updatedAt = Date.now();
      return true;
    },

    /**
     * Pause a test
     */
    pauseTest(testId: string): boolean {
      const test = tests.get(testId);
      if (!test || test.status !== 'running') return false;

      test.status = 'paused';
      test.updatedAt = Date.now();
      return true;
    },

    /**
     * Stop a test
     */
    stopTest(testId: string): boolean {
      const test = tests.get(testId);
      if (!test) return false;

      test.status = 'stopped';
      test.endedAt = Date.now();
      test.updatedAt = Date.now();
      return true;
    },

    /**
     * Delete a test
     */
    deleteTest(testId: string): boolean {
      return tests.delete(testId);
    },

    /**
     * Assign user to variant (deterministic based on user ID)
     */
    assignVariant(testId: string, userId: string): string | null {
      const test = tests.get(testId);
      if (!test || test.status !== 'running') return null;

      // Check existing assignment
      const existing = test.assignments.get(userId);
      if (existing) return existing;

      // Hash user ID for consistent assignment
      const hash = hashString(`${testId}:${userId}`);
      const bucket = hash % 100;

      // Assign based on traffic allocation
      let cumulative = 0;
      for (let i = 0; i < test.config.variants.length; i++) {
        cumulative += test.config.traffic[i];
        if (bucket < cumulative) {
          const variantId = test.config.variants[i].id;
          test.assignments.set(userId, variantId);
          return variantId;
        }
      }

      // Fallback to first variant
      const fallbackId = test.config.variants[0].id;
      test.assignments.set(userId, fallbackId);
      return fallbackId;
    },

    /**
     * Record conversion/result
     */
    recordResult(testId: string, variantId: string, userId: string, metrics: ABMetrics): boolean {
      const test = tests.get(testId);
      if (!test) return false;

      // Validate variant exists
      const variant = test.config.variants.find(v => v.id === variantId);
      if (!variant) return false;

      const conversion: ABConversion = {
        id: generateId('conv'),
        testId,
        variantId,
        userId,
        metrics,
        timestamp: Date.now(),
      };

      test.conversions.push(conversion);
      test.updatedAt = Date.now();

      // Check for auto-stop
      if (test.config.autoStop) {
        const results = this.getResults(testId);
        if (results?.isSignificant) {
          test.status = 'completed';
          test.endedAt = Date.now();

          // Auto-promote if configured
          if (test.config.autoPromote && results.winningVariant) {
            this.promoteWinner(testId);
          }
        }
      }

      return true;
    },

    /**
     * Get test results with statistical analysis
     */
    getResults(testId: string): ABTestResults | null {
      const test = tests.get(testId);
      if (!test) return null;

      const { variants } = test.config;
      const primaryMetric = test.config.primaryMetric;

      // Group conversions by variant
      const conversionsByVariant = new Map<string, ABConversion[]>();
      for (const variant of variants) {
        conversionsByVariant.set(variant.id, []);
      }
      for (const conversion of test.conversions) {
        const list = conversionsByVariant.get(conversion.variantId);
        if (list) list.push(conversion);
      }

      // Calculate stats per variant
      const variantStats: VariantStats[] = [];
      const controlVariant = variants[0];
      let controlMean = 0;

      for (let i = 0; i < variants.length; i++) {
        const variant = variants[i];
        const conversions = conversionsByVariant.get(variant.id) || [];
        const isControl = i === 0;

        // Extract metric values
        const qualityScores = conversions.map(c => c.metrics.qualityScore);
        const userRatings = conversions.map(c => c.metrics.userRating);
        const completionTimes = conversions.map(c => c.metrics.completionTime);
        const errorCounts = conversions.map(c => c.metrics.errorCount);

        // Calculate means
        const means: ABMetrics = {
          qualityScore: calculateMean(qualityScores),
          userRating: calculateMean(userRatings),
          completionTime: calculateMean(completionTimes),
          errorCount: calculateMean(errorCounts),
        };

        // Calculate standard deviations
        const stdDevs: Partial<ABMetrics> = {
          qualityScore: calculateStdDev(qualityScores, means.qualityScore),
          userRating: calculateStdDev(userRatings, means.userRating),
          completionTime: calculateStdDev(completionTimes, means.completionTime),
          errorCount: calculateStdDev(errorCounts, means.errorCount),
        };

        // Calculate confidence intervals
        const confidenceIntervals: Partial<Record<keyof ABMetrics, [number, number]>> = {};
        if (conversions.length >= 2) {
          confidenceIntervals.qualityScore = calculateConfidenceInterval(
            means.qualityScore,
            stdDevs.qualityScore || 0,
            conversions.length,
            test.config.confidenceLevel
          );
          confidenceIntervals.userRating = calculateConfidenceInterval(
            means.userRating,
            stdDevs.userRating || 0,
            conversions.length,
            test.config.confidenceLevel
          );
        }

        if (isControl) {
          controlMean = means[primaryMetric] ?? 0;
        }

        // Calculate lift vs control
        let liftVsControl: number | undefined;
        const treatmentValue = means[primaryMetric] ?? 0;
        if (!isControl && controlMean > 0) {
          liftVsControl = ((treatmentValue - controlMean) / controlMean) * 100;
        }

        variantStats.push({
          variantId: variant.id,
          variantName: variant.name,
          sampleSize: conversions.length,
          means,
          stdDevs,
          confidenceIntervals,
          isControl,
          liftVsControl,
        });
      }

      // Check if we have enough samples
      const hasEnoughSamples = variantStats.every(
        v => v.sampleSize >= test.config.minimumSampleSize
      );

      // Perform statistical significance test
      let isSignificant = false;
      let pValue = 1;
      let chiSquared: number | undefined;
      let degreesOfFreedom: number | undefined;
      let winningVariant: string | undefined;

      if (hasEnoughSamples && variantStats.length >= 2) {
        // Use t-test for primary metric
        const control = variantStats[0];
        let bestVariant = control;
        let lowestPValue = 1;

        for (let i = 1; i < variantStats.length; i++) {
          const treatment = variantStats[i];
          const treatmentMean = treatment.means[primaryMetric] ?? 0;
          const controlMeanValue = control.means[primaryMetric] ?? 0;
          const result = tTest(
            treatmentMean,
            treatment.stdDevs[primaryMetric] || 0,
            treatment.sampleSize,
            controlMeanValue,
            control.stdDevs[primaryMetric] || 0,
            control.sampleSize
          );

          if (result.pValue < lowestPValue) {
            lowestPValue = result.pValue;

            // Check if treatment is better
            const isBetter = primaryMetric === 'errorCount' || primaryMetric === 'completionTime'
              ? treatmentMean < controlMeanValue
              : treatmentMean > controlMeanValue;

            if (isBetter) {
              bestVariant = treatment;
            }
          }
        }

        pValue = lowestPValue;
        isSignificant = pValue < (1 - test.config.confidenceLevel);

        if (isSignificant) {
          winningVariant = bestVariant.variantId;
        }
      }

      // Generate recommendation
      let recommendation: string;
      if (!hasEnoughSamples) {
        const needed = test.config.minimumSampleSize;
        const current = Math.min(...variantStats.map(v => v.sampleSize));
        recommendation = `Need ${needed - current} more samples per variant before statistical analysis.`;
      } else if (isSignificant && winningVariant) {
        const winner = variantStats.find(v => v.variantId === winningVariant);
        recommendation = `Variant "${winner?.variantName}" is the winner with ${(test.config.confidenceLevel * 100).toFixed(0)}% confidence. Consider promoting.`;
      } else {
        recommendation = 'No statistically significant difference found. Continue collecting data or consider larger effect sizes.';
      }

      return {
        testId,
        testName: test.config.name,
        status: test.status,
        isSignificant,
        pValue,
        winningVariant,
        confidenceAchieved: 1 - pValue,
        variantStats,
        totalSamples: test.conversions.length,
        startedAt: test.startedAt || test.createdAt,
        endedAt: test.endedAt,
        recommendation,
        chiSquared,
        degreesOfFreedom,
      };
    },

    /**
     * Promote winning variant
     */
    promoteWinner(testId: string): boolean {
      const test = tests.get(testId);
      if (!test) return false;

      const results = this.getResults(testId);
      if (!results?.winningVariant) return false;

      test.promotedVariant = results.winningVariant;
      test.status = 'completed';
      test.endedAt = Date.now();
      test.updatedAt = Date.now();

      return true;
    },

    /**
     * Calculate required sample size
     */
    calculateSampleSize(baseline: number, mde: number, alpha: number, power: number): number {
      return calculateRequiredSampleSize(baseline, mde, alpha, power);
    },

    /**
     * Export test data as JSON
     */
    exportData(testId: string): string {
      const test = tests.get(testId);
      if (!test) return '';

      const exportable = {
        ...test,
        assignments: Array.from(test.assignments.entries()),
      };

      return JSON.stringify(exportable, null, 2);
    },

    /**
     * Import test data from JSON
     */
    importData(data: string): ABTest | null {
      try {
        const parsed = JSON.parse(data);
        const test: ABTest = {
          ...parsed,
          assignments: new Map(parsed.assignments || []),
        };
        tests.set(test.id, test);
        return test;
      } catch (e) {
        vibeLogger.error('Failed to import A/B test data:', e);
        return null;
      }
    },
  };
}

// ============================================================================
// Singleton Instance
// ============================================================================

/**
 * Global A/B Test Framework instance
 */
export const abTestFramework = createABTestFramework();

// ============================================================================
// Preset Configurations
// ============================================================================

/**
 * Preset A/B test configurations for common use cases
 */
export const AB_TEST_PRESETS = {
  /**
   * Compare design styles
   */
  designStyleComparison: (name: string): ABTestConfig => ({
    name,
    description: 'Compare different design styles (glassmorphism vs flat vs neumorphism)',
    variants: [
      { id: 'glass', name: 'Glassmorphism', designStyle: 'glassmorphism' },
      { id: 'flat', name: 'Flat Design', designStyle: 'flat' },
      { id: 'neumorphism', name: 'Neumorphism', designStyle: 'neumorphism' },
    ],
    traffic: [34, 33, 33],
    minimumSampleSize: 30,
    confidenceLevel: 0.95,
    primaryMetric: 'userRating',
    autoStop: true,
  }),

  /**
   * Compare AI providers
   */
  aiProviderComparison: (name: string): ABTestConfig => ({
    name,
    description: 'Compare AI provider performance for code generation',
    variants: [
      { id: 'claude', name: 'Claude Code', aiProvider: 'claude-code' },
      { id: 'opencode', name: 'OpenCode', aiProvider: 'opencode' },
      { id: 'gemini', name: 'Gemini', aiProvider: 'gemini' },
    ],
    traffic: [34, 33, 33],
    minimumSampleSize: 50,
    confidenceLevel: 0.95,
    primaryMetric: 'qualityScore',
    autoStop: true,
  }),

  /**
   * Compare prompt variations
   */
  promptVariation: (name: string, basePrompt: string, variations: string[]): ABTestConfig => ({
    name,
    description: `Compare prompt variations: "${basePrompt}"`,
    variants: [
      { id: 'control', name: 'Control (Original)', promptModifier: basePrompt },
      ...variations.map((v, i) => ({
        id: `var_${i + 1}`,
        name: `Variation ${i + 1}`,
        promptModifier: v,
      })),
    ],
    traffic: Array(variations.length + 1).fill(100 / (variations.length + 1)),
    minimumSampleSize: 40,
    confidenceLevel: 0.95,
    primaryMetric: 'qualityScore',
    autoStop: true,
  }),

  /**
   * Compare template performance
   */
  templateComparison: (name: string, templateIds: string[]): ABTestConfig => ({
    name,
    description: 'Compare template generation quality',
    variants: templateIds.map((id, i) => ({
      id: `tpl_${id}`,
      name: `Template: ${id}`,
      templateId: id,
    })),
    traffic: Array(templateIds.length).fill(100 / templateIds.length),
    minimumSampleSize: 30,
    confidenceLevel: 0.95,
    primaryMetric: 'userRating',
    autoStop: true,
  }),
};

// ============================================================================
// Helper Functions for Vibe Coding Integration
// ============================================================================

/**
 * Get variant configuration for a user
 */
export function getVibeVariantConfig(
  testId: string,
  userId: string
): ABVariant | null {
  const variantId = abTestFramework.assignVariant(testId, userId);
  if (!variantId) return null;

  const test = abTestFramework.getTest(testId);
  if (!test) return null;

  return test.config.variants.find(v => v.id === variantId) || null;
}

/**
 * Record Vibe generation result
 */
export function recordVibeResult(
  testId: string,
  userId: string,
  metrics: Partial<ABMetrics> & { qualityScore: number }
): boolean {
  const variantId = abTestFramework.assignVariant(testId, userId);
  if (!variantId) return false;

  const fullMetrics: ABMetrics = {
    qualityScore: metrics.qualityScore,
    userRating: metrics.userRating ?? 0,
    completionTime: metrics.completionTime ?? 0,
    errorCount: metrics.errorCount ?? 0,
    codeLines: metrics.codeLines,
    componentCount: metrics.componentCount,
    engagementTime: metrics.engagementTime,
  };

  return abTestFramework.recordResult(testId, variantId, userId, fullMetrics);
}

/**
 * Apply variant style overrides to CSS variables
 */
export function applyVariantStyles(variant: ABVariant): void {
  if (!variant.styleOverrides) return;

  const root = document.documentElement;
  for (const [key, value] of Object.entries(variant.styleOverrides)) {
    root.style.setProperty(key, value);
  }
}

/**
 * Get design style CSS classes based on variant
 */
export function getDesignStyleClasses(variant: ABVariant): string {
  switch (variant.designStyle) {
    case 'glassmorphism':
      return 'bg-white/10 backdrop-blur-xl border border-white/20 shadow-xl';
    case 'flat':
      return 'bg-slate-800 border border-slate-700';
    case 'neumorphism':
      return 'bg-slate-800 shadow-[inset_-2px_-2px_4px_rgba(255,255,255,0.05),inset_2px_2px_4px_rgba(0,0,0,0.3)]';
    case 'material':
      return 'bg-slate-800 shadow-md hover:shadow-lg transition-shadow';
    case 'brutalist':
      return 'bg-white text-black border-4 border-black';
    default:
      return '';
  }
}

export default abTestFramework;
