/**
 * NCO Knowledge Management Plugin
 *
 * 지식 관리 시스템 플러그인
 *
 * @module plugin-system/plugins/knowledge-management
 * @version 1.0.0
 */

import { createPlugin } from '../../plugin-helpers';
import type { PluginContext } from '../../types';
import type {
  KnowledgeEntry,
  KnowledgeQuery,
  KnowledgeSearchResult,
  KnowledgeType,
  KnowledgeSource,
  KnowledgeStats,
  KnowledgeEvent,
  SemanticSearchResult,
  KnowledgeGraph,
  KnowledgeRelation,
} from './types';

import { pluginLogger } from '../../logger';
// Re-export
export * from './types';

/**
 * Knowledge Management Plugin API
 */
interface KnowledgeManagementAPI {
  [key: string]: (...args: any[]) => any;

  /** 지식 추가 */
  add(entry: Omit<KnowledgeEntry, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>): Promise<KnowledgeEntry>;

  /** 지식 검색 */
  search(query: KnowledgeQuery): Promise<KnowledgeSearchResult>;

  /** 시맨틱 검색 */
  semanticSearch(text: string, limit?: number): Promise<SemanticSearchResult[]>;

  /** 지식 조회 */
  get(id: string): Promise<KnowledgeEntry | null>;

  /** 관련 지식 조회 */
  getRelated(id: string, limit?: number): Promise<KnowledgeEntry[]>;

  /** 지식 그래프 생성 */
  generateGraph(): Promise<KnowledgeGraph>;

  /** 통계 조회 */
  getStats(): Promise<KnowledgeStats>;

  /** 이벤트 구독 */
  onEvent(handler: (event: KnowledgeEvent) => void): () => void;
}

// Internal state
const eventHandlers = new Set<(event: KnowledgeEvent) => void>();
const knowledgeStore = new Map<string, KnowledgeEntry>();

/**
 * 지식 관리 플러그인
 */
export const knowledgeManagementPlugin = createPlugin({
  metadata: {
    id: 'nco-knowledge-management',
    name: 'NCO Knowledge Management',
    version: '1.0.0',
    description: '지식 관리 및 시맨틱 검색',
    category: 'knowledge',
    author: 'NCO Team',
    tags: ['knowledge', 'semantic', 'search', 'graph'],
    dependencies: ['nco-centralization'],
  },

  defaultConfig: {
    enabled: true,
    settings: {
      enableVectorSearch: true,
      embeddingModel: 'text-embedding-ada-002',
      maxKnowledgeEntries: 10000,
      autoExtractFromDiscussions: true,
    },
    priority: 50,
    autoStart: true,
  },

  onLoad: async (ctx: PluginContext) => {
    ctx.logger.info('Knowledge Management plugin loading...');
    await ctx.storage.set('initialized', true);
  },

  onUnload: async (ctx: PluginContext) => {
    ctx.logger.info('Knowledge Management plugin unloading...');
    knowledgeStore.clear();
    eventHandlers.clear();
    await ctx.storage.clear();
  },

  onEnable: async (ctx: PluginContext) => {
    ctx.logger.info('Knowledge Management plugin enabled');

    // 토론 완료 시 지식 자동 추출
    if (ctx.config.settings.autoExtractFromDiscussions) {
      ctx.events.on('discussion:completed', async (data: unknown) => {
        const discussion = data as { id: string; summary?: string; topic: string };
        if (discussion.summary) {
          const entry: Omit<KnowledgeEntry, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'> = {
            title: `Discussion: ${discussion.topic}`,
            content: discussion.summary,
            type: 'lesson_learned',
            source: 'discussion',
            sourceId: discussion.id,
            contributors: [],
            tags: ['discussion', 'auto-extracted'],
            confidence: 0.8,
            verified: false,
          };

          await addKnowledge(entry, ctx);
        }
      });
    }

    ctx.events.emit('knowledge-management:ready', {});
  },

  onDisable: async (ctx: PluginContext) => {
    ctx.logger.info('Knowledge Management plugin disabled');
    ctx.events.emit('knowledge-management:disabled', {});
  },

  getAPI: (ctx: PluginContext): KnowledgeManagementAPI => {
    return {
      add: async (entry) => addKnowledge(entry, ctx),

      search: async (query) => {
        ctx.logger.debug('Searching knowledge:', query);
        const startTime = Date.now();

        let results = Array.from(knowledgeStore.values());

        // 텍스트 검색
        if (query.text) {
          const searchText = query.text.toLowerCase();
          results = results.filter(
            (e) =>
              e.title.toLowerCase().includes(searchText) ||
              e.content.toLowerCase().includes(searchText)
          );
        }

        // 태그 필터
        if (query.tags && query.tags.length > 0) {
          results = results.filter((e) =>
            query.tags!.some((tag) => e.tags.includes(tag))
          );
        }

        // 타입 필터
        if (query.types && query.types.length > 0) {
          results = results.filter((e) => query.types!.includes(e.type));
        }

        // 소스 필터
        if (query.sources && query.sources.length > 0) {
          results = results.filter((e) => query.sources!.includes(e.source));
        }

        // 신뢰도 필터
        if (query.minConfidence !== undefined) {
          results = results.filter((e) => e.confidence >= query.minConfidence!);
        }

        // 검증 필터
        if (query.verifiedOnly) {
          results = results.filter((e) => e.verified);
        }

        // 정렬
        switch (query.sortBy) {
          case 'confidence':
            results.sort((a, b) => b.confidence - a.confidence);
            break;
          case 'usage':
            results.sort((a, b) => b.usageCount - a.usageCount);
            break;
          case 'date':
            results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            break;
          default:
            // relevance - keep original order for now
            break;
        }

        // 제한
        if (query.limit) {
          results = results.slice(0, query.limit);
        }

        const searchResult: KnowledgeSearchResult = {
          entries: results,
          totalCount: results.length,
          query,
          searchTime: Date.now() - startTime,
        };

        emitEvent({ type: 'search:performed', query, resultCount: results.length });
        return searchResult;
      },

      semanticSearch: async (text, limit = 10) => {
        ctx.logger.debug('Semantic search:', text);

        // 시뮬레이션: 실제로는 벡터 임베딩 사용
        const results = Array.from(knowledgeStore.values())
          .filter((e) => e.content.toLowerCase().includes(text.toLowerCase().split(' ')[0]))
          .slice(0, limit)
          .map((entry) => ({
            entry,
            similarity: Math.random() * 0.3 + 0.7, // 0.7-1.0 시뮬레이션
          }));

        return results.sort((a, b) => b.similarity - a.similarity);
      },

      get: async (id) => knowledgeStore.get(id) || null,

      getRelated: async (id, limit = 5) => {
        const entry = knowledgeStore.get(id);
        if (!entry) return [];

        // 같은 태그를 가진 지식 찾기
        return Array.from(knowledgeStore.values())
          .filter((e) => e.id !== id && e.tags.some((t) => entry.tags.includes(t)))
          .slice(0, limit);
      },

      generateGraph: async () => {
        const nodes = Array.from(knowledgeStore.values()).map((e) => ({
          id: e.id,
          label: e.title,
          type: e.type,
          weight: e.usageCount + 1,
        }));

        const edges: Array<{ source: string; target: string; relation: KnowledgeRelation; weight: number }> = [];

        // 태그 기반 관계 생성
        const entries = Array.from(knowledgeStore.values());
        for (let i = 0; i < entries.length; i++) {
          for (let j = i + 1; j < entries.length; j++) {
            const sharedTags = entries[i].tags.filter((t) => entries[j].tags.includes(t));
            if (sharedTags.length > 0) {
              edges.push({
                source: entries[i].id,
                target: entries[j].id,
                relation: 'related_to',
                weight: sharedTags.length,
              });
            }
          }
        }

        const graph = {
          nodes,
          edges,
          generatedAt: new Date().toISOString(),
        };

        emitEvent({ type: 'graph:generated', graph });
        return graph;
      },

      getStats: async () => {
        const entries = Array.from(knowledgeStore.values());

        const byType: Record<KnowledgeType, number> = {
          fact: 0,
          pattern: 0,
          solution: 0,
          best_practice: 0,
          lesson_learned: 0,
          reference: 0,
        };

        const bySource: Record<KnowledgeSource, number> = {
          discussion: 0,
          consensus: 0,
          parallel: 0,
          learning: 0,
          manual: 0,
          external: 0,
        };

        entries.forEach((e) => {
          byType[e.type]++;
          bySource[e.source]++;
        });

        const avgConfidence = entries.length > 0
          ? entries.reduce((sum, e) => sum + e.confidence, 0) / entries.length
          : 0;

        return {
          totalCount: entries.length,
          byType,
          bySource,
          verifiedCount: entries.filter((e) => e.verified).length,
          avgConfidence,
          recentlyUsed: entries
            .filter((e) => e.lastUsedAt)
            .sort((a, b) => new Date(b.lastUsedAt!).getTime() - new Date(a.lastUsedAt!).getTime())
            .slice(0, 5),
          mostUsed: entries.sort((a, b) => b.usageCount - a.usageCount).slice(0, 5),
        };
      },

      onEvent: (handler) => {
        eventHandlers.add(handler);
        return () => eventHandlers.delete(handler);
      },
    };
  },
});

// Helper functions
function emitEvent(event: KnowledgeEvent): void {
  for (const handler of eventHandlers) {
    try {
      handler(event);
    } catch (error) {
      pluginLogger.error('Knowledge event handler error:', error);
    }
  }
}

async function addKnowledge(
  entry: Omit<KnowledgeEntry, 'id' | 'createdAt' | 'updatedAt' | 'usageCount'>,
  ctx: PluginContext
): Promise<KnowledgeEntry> {
  const id = `k_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = new Date().toISOString();

  const fullEntry: KnowledgeEntry = {
    ...entry,
    id,
    usageCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  knowledgeStore.set(id, fullEntry);
  ctx.logger.info(`Knowledge added: ${fullEntry.title}`);

  emitEvent({ type: 'knowledge:added', entry: fullEntry });
  return fullEntry;
}

export default knowledgeManagementPlugin;
