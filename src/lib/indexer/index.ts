/**
import { Code, File } from 'lucide-react';

 * Indexer Module
 *
 * ChromaDB 기반 코드 인덱싱 및 시맨틱 검색
 * TASK-P3-001: Code Indexer Implementation
 */

// File Watcher
export {
  FileWatcher,
  createFileWatcher,
  type FileChangeEvent,
  type FileChangeType,
  type FileWatcherConfig,
  type FileWatcherListener,
} from './file-watcher';

// AST Parser
export {
  ASTParser,
  createASTParser,
  parseFile,
  type SymbolInfo,
  type SymbolType,
  type ParseResult,
} from './ast-parser';

// Code Chunker
export {
  CodeChunker,
  createCodeChunker,
  chunkCode,
  getTotalTokens,
  filterChunksByType,
  groupChunksByFile,
  type CodeChunk,
  type ChunkerConfig,
} from './code-chunker';

// Embeddings Generator
export {
  EmbeddingsGenerator,
  createEmbeddingsGenerator,
  generateEmbedding,
  generateEmbeddingsBatch,
  type EmbeddingVector,
  type ChunkWithEmbedding,
  type EmbeddingRequest,
  type EmbeddingResponse,
  type BatchEmbeddingResponse,
  type EmbeddingsConfig,
} from './embeddings';

// Incremental Index
export {
  IncrementalIndex,
  createIncrementalIndex,
  type FileHashEntry,
  type IndexState,
  type ChangeDetectionResult,
  type IncrementalIndexConfig,
} from './incremental-index';

// ChromaDB Client
export {
  ChromaClient,
  getChromaClient,
  resetChromaClient,
  type ChromaCollection,
  type ChromaDocument,
  type ChromaQueryResult,
  type ChromaAddResponse,
  type ChromaClientConfig,
  type QueryOptions,
} from './chroma-client';

// Collection Manager
export {
  CollectionManager,
  getCollectionManager,
  resetCollectionManager,
  type CollectionMetadata,
  type ManagedCollection,
  type CreateCollectionOptions,
  type GarbageCollectionOptions,
  type CollectionStats,
} from './collection-manager';

// Semantic Search
export {
  SemanticSearchEngine,
  getSemanticSearchEngine,
  resetSemanticSearchEngine,
  type SearchResult,
  type SearchResultMetadata,
  type SearchOptions,
  type HybridSearchResult,
} from './semantic-search';

// Result Ranker
export {
  ResultRanker,
  getResultRanker,
  resetResultRanker,
  quickRank,
  type RankingOptions,
  type RankedResult,
  type RerankContext,
  type RankingStats,
} from './result-ranker';
