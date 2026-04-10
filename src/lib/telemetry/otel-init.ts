import { logger } from '../logger';
/**
 * OpenTelemetry SDK Initialization for NCO Dashboard
 *
 * Configures metrics (Prometheus) and traces (OTLP) exporters.
 * Must be imported early in the application lifecycle.
 */

let initialized = false;

export interface TelemetryConfig {
  serviceName?: string;
  serviceVersion?: string;
  prometheusPort?: number;
  otlpEndpoint?: string;
  enabled?: boolean;
}

const DEFAULT_CONFIG: Required<TelemetryConfig> = {
  serviceName: 'nco-dashboard',
  serviceVersion: '2.1.0',
  prometheusPort: 9464,
  otlpEndpoint: 'http://localhost:4318/v1/traces',
  enabled: true,
};

/**
 * Initialize OpenTelemetry SDK.
 * Safe to call multiple times - only initializes once.
 */
export async function initTelemetry(config?: TelemetryConfig): Promise<boolean> {
  if (initialized) return true;

  const cfg = { ...DEFAULT_CONFIG, ...config };

  if (!cfg.enabled) {
    logger.info('[OTel] Telemetry disabled by configuration');
    return false;
  }

  try {
    const { NodeSDK } = await import('@opentelemetry/sdk-node');
    const resourcesModule = await import('@opentelemetry/resources');
    // @ts-expect-error - Resource export may vary by version
    const Resource = resourcesModule.Resource || resourcesModule.default?.Resource;
    const { PrometheusExporter } = await import('@opentelemetry/exporter-prometheus');
    const { OTLPTraceExporter } = await import('@opentelemetry/exporter-trace-otlp-http');

    const semconv = await import('@opentelemetry/semantic-conventions');
    const ATTR_SERVICE_NAME = semconv.ATTR_SERVICE_NAME ?? 'service.name';
    const ATTR_SERVICE_VERSION = semconv.ATTR_SERVICE_VERSION ?? 'service.version';

    const resource = new Resource({
      [ATTR_SERVICE_NAME]: cfg.serviceName,
      [ATTR_SERVICE_VERSION]: cfg.serviceVersion,
      'deployment.environment': process.env.NODE_ENV || 'development',
    });

    const prometheusExporter = new PrometheusExporter({
      port: cfg.prometheusPort,
      preventServerStart: false,
    });

    const traceExporter = new OTLPTraceExporter({
      url: cfg.otlpEndpoint,
    });

    const sdk = new NodeSDK({
      resource,
      metricReader: prometheusExporter,
      traceExporter,
    });

    sdk.start();
    initialized = true;

    logger.info(`[OTel] Telemetry initialized: ${cfg.serviceName} (Prometheus :${cfg.prometheusPort})`);

    const shutdown = () => {
      sdk.shutdown().catch(e => logger.error('OTel shutdown failed', e));
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

    return true;
  } catch (err) {
    logger.warn('[OTel] Failed to initialize telemetry:', err);
    return false;
  }
}

export function isTelemetryInitialized(): boolean {
  return initialized;
}
