/**
 * LLM Adapter Factory
 *
 * Creates the appropriate LLM adapter based on provider selection.
 * Currently routes all providers through NCO Gateway.
 * Future: add direct API adapters for specific providers.
 */

import type { LLMAdapter } from '../AgentLoopController';
import type { AIProvider } from '../../../types/ai-provider';
import { NCOGatewayAdapter } from './nco-gateway-adapter';

export interface AdapterOptions {
  /** NCO Gateway base URL (default: http://127.0.0.1:6200) */
  gatewayUrl?: string;
  /** Polling interval in ms (default: 500) */
  pollIntervalMs?: number;
  /** Max wait time in ms (default: 120000) */
  maxWaitMs?: number;
  /** Enable fallback to other providers when primary is offline (default: true) */
  enableFallback?: boolean;
}

/**
 * Create an LLM adapter for the given provider.
 * All providers currently route through NCO Gateway.
 */
export function createLLMAdapter(
  provider: AIProvider,
  options: AdapterOptions = {},
): LLMAdapter {
  return new NCOGatewayAdapter({
    provider,
    baseUrl: options.gatewayUrl || 'http://127.0.0.1:6200',
    pollIntervalMs: options.pollIntervalMs,
    maxWaitMs: options.maxWaitMs,
    enableFallback: options.enableFallback,
  });
}

export { NCOGatewayAdapter } from './nco-gateway-adapter';
