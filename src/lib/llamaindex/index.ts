/**
 * LlamaIndex Integration Module
 *
 * Provides document indexing and query engine capabilities through LlamaIndex.
 */

// Types
export type {
  DocumentSource,
  LlamaDocument,
  IndexConfig,
  QueryConfig,
  QueryResponse,
  IndexStatus,
  IngestionJob,
  ChatEngineConfig,
  LlamaChatMessage,
  ILlamaIndexClient,
} from './types';

// Client
export {
  LlamaIndexClient,
  checkLlamaIndexAvailability,
  getLlamaIndexClient,
  createLlamaIndexClient,
} from './client';

// Default export
import { getLlamaIndexClient, checkLlamaIndexAvailability } from './client';

export default {
  getClient: getLlamaIndexClient,
  checkAvailability: checkLlamaIndexAvailability,
};
