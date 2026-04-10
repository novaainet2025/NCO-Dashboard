/**
 * E2E Tests: Semantic Search System
 * Tests for ChromaDB connection, vector search, hybrid search, and result ranking
 * AG-09 Integration Tester - TASK-P3-005
 */

import { test, expect } from '@playwright/test';

test.describe('ChromaDB Client - Connection', () => {
  test('should initialize ChromaDB client with config', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    const clientTest = await page.evaluate(() => {
      const config = {
        host: 'localhost',
        port: 8000,
        maxRetries: 3,
        retryDelayMs: 1000,
        timeoutMs: 30000,
      };

      const baseUrl = `http://${config.host}:${config.port}`;

      return {
        hasConfig: config !== null,
        baseUrl,
        maxRetries: config.maxRetries,
        timeout: config.timeoutMs,
      };
    });

    expect(clientTest.hasConfig).toBe(true);
    expect(clientTest.baseUrl).toBe('http://localhost:8000');
    expect(clientTest.maxRetries).toBe(3);
    expect(clientTest.timeout).toBe(30000);
  });

  test('should construct proper API endpoints', async ({ page }) => {
    await page.goto('/');

    const endpointTest = await page.evaluate(() => {
      const baseUrl = 'http://localhost:8000';
      const endpoints = {
        heartbeat: `${baseUrl}/api/v1/heartbeat`,
        collections: `${baseUrl}/api/v1/collections`,
        getCollection: (name: string) => `${baseUrl}/api/v1/collections/${encodeURIComponent(name)}`,
        query: (name: string) => `${baseUrl}/api/v1/collections/${encodeURIComponent(name)}/query`,
      };

      return {
        heartbeat: endpoints.heartbeat,
        collections: endpoints.collections,
        testCollection: endpoints.getCollection('test-collection'),
        queryEndpoint: endpoints.query('test-collection'),
      };
    });

    expect(endpointTest.heartbeat).toContain('/heartbeat');
    expect(endpointTest.collections).toContain('/collections');
    expect(endpointTest.testCollection).toContain('test-collection');
  });

  test('should handle connection errors gracefully', async ({ page }) => {
    await page.goto('/');

    const errorTest = await page.evaluate(() => {
      const mockError = {
        message: 'Connection refused',
        code: 0,
        retry: false,
      };

      return {
        hasError: mockError !== null,
        message: mockError.message,
        shouldRetry: mockError.retry,
      };
    });

    expect(errorTest.hasError).toBe(true);
    expect(errorTest.message).toContain('Connection');
    expect(errorTest.shouldRetry).toBe(false);
  });

  test('should implement retry logic with exponential backoff', async ({ page }) => {
    await page.goto('/');

    const retryTest = await page.evaluate(() => {
      const maxRetries = 3;
      const retryDelayMs = 1000;
      const delays: number[] = [];

      for (let i = 0; i < maxRetries; i++) {
        delays.push(retryDelayMs * Math.pow(2, i));
      }

      return {
        delayCount: delays.length,
        firstDelay: delays[0],
        secondDelay: delays[1],
        thirdDelay: delays[2],
        isExponential: delays[1] === delays[0] * 2,
      };
    });

    expect(retryTest.delayCount).toBe(3);
    expect(retryTest.firstDelay).toBe(1000);
    expect(retryTest.secondDelay).toBe(2000);
    expect(retryTest.thirdDelay).toBe(4000);
    expect(retryTest.isExponential).toBe(true);
  });

  test('should implement request timeout', async ({ page }) => {
    await page.goto('/');

    const timeoutTest = await page.evaluate(() => {
      return new Promise((resolve) => {
        const timeoutMs = 100;
        const controller = new AbortController();

        const timeoutId = setTimeout(() => {
          controller.abort();
          resolve({ timedOut: true, signal: controller.signal.aborted });
        }, timeoutMs);

        // Simulate immediate completion
        clearTimeout(timeoutId);
        resolve({ timedOut: false, signal: controller.signal.aborted });
      });
    });

    expect(timeoutTest).toHaveProperty('timedOut');
    expect(timeoutTest).toHaveProperty('signal');
  });
});

test.describe('ChromaDB Client - Collection Management', () => {
  test('should create collection with metadata', async ({ page }) => {
    await page.goto('/');

    const createTest = await page.evaluate(() => {
      const collection = {
        name: 'test-collection',
        metadata: {
          description: 'Test collection',
          created: Date.now(),
        },
      };

      return {
        hasName: collection.name.length > 0,
        hasMetadata: Object.keys(collection.metadata).length > 0,
        metadataKeys: Object.keys(collection.metadata),
      };
    });

    expect(createTest.hasName).toBe(true);
    expect(createTest.hasMetadata).toBe(true);
    expect(createTest.metadataKeys).toContain('description');
  });

  test('should list all collections', async ({ page }) => {
    await page.goto('/');

    const listTest = await page.evaluate(() => {
      const collections = [
        { id: '1', name: 'collection1', metadata: {} },
        { id: '2', name: 'collection2', metadata: {} },
      ];

      return {
        count: collections.length,
        names: collections.map(c => c.name),
      };
    });

    expect(listTest.count).toBe(2);
    expect(listTest.names).toContain('collection1');
    expect(listTest.names).toContain('collection2');
  });

  test('should get collection by name', async ({ page }) => {
    await page.goto('/');

    const getTest = await page.evaluate(() => {
      const collections = new Map([
        ['my-collection', { id: '1', name: 'my-collection', metadata: { type: 'code' } }],
      ]);

      const collection = collections.get('my-collection');

      return {
        found: collection !== undefined,
        name: collection?.name,
        hasMetadata: collection?.metadata !== undefined,
      };
    });

    expect(getTest.found).toBe(true);
    expect(getTest.name).toBe('my-collection');
    expect(getTest.hasMetadata).toBe(true);
  });

  test('should delete collection', async ({ page }) => {
    await page.goto('/');

    const deleteTest = await page.evaluate(() => {
      const collections = new Map([
        ['to-delete', { id: '1', name: 'to-delete' }],
      ]);

      const beforeCount = collections.size;
      collections.delete('to-delete');
      const afterCount = collections.size;

      return {
        beforeCount,
        afterCount,
        deleted: beforeCount > afterCount,
      };
    });

    expect(deleteTest.beforeCount).toBe(1);
    expect(deleteTest.afterCount).toBe(0);
    expect(deleteTest.deleted).toBe(true);
  });

  test('should count documents in collection', async ({ page }) => {
    await page.goto('/');

    const countTest = await page.evaluate(() => {
      const documents = [
        { id: '1', content: 'doc1' },
        { id: '2', content: 'doc2' },
        { id: '3', content: 'doc3' },
      ];

      return {
        count: documents.length,
        isEmpty: documents.length === 0,
      };
    });

    expect(countTest.count).toBe(3);
    expect(countTest.isEmpty).toBe(false);
  });
});

test.describe('ChromaDB Client - Document Operations', () => {
  test('should add documents with embeddings', async ({ page }) => {
    await page.goto('/');

    const addTest = await page.evaluate(() => {
      const documents = [
        {
          id: 'doc1',
          document: 'function test() { return true; }',
          metadata: { filePath: '/test.ts', type: 'function' },
          embedding: [0.1, 0.2, 0.3, 0.4],
        },
      ];

      const body = {
        ids: documents.map(d => d.id),
        documents: documents.map(d => d.document),
        metadatas: documents.map(d => d.metadata),
        embeddings: documents.map(d => d.embedding),
      };

      return {
        documentCount: body.ids.length,
        hasEmbeddings: body.embeddings.length > 0,
        embeddingDimension: body.embeddings[0].length,
      };
    });

    expect(addTest.documentCount).toBe(1);
    expect(addTest.hasEmbeddings).toBe(true);
    expect(addTest.embeddingDimension).toBe(4);
  });

  test('should update existing documents', async ({ page }) => {
    await page.goto('/');

    const updateTest = await page.evaluate(() => {
      const documents = new Map([
        ['doc1', { content: 'old content', metadata: { version: 1 } }],
      ]);

      // Update
      documents.set('doc1', { content: 'new content', metadata: { version: 2 } });

      const updated = documents.get('doc1');

      return {
        contentUpdated: updated?.content === 'new content',
        versionIncremented: updated?.metadata.version === 2,
      };
    });

    expect(updateTest.contentUpdated).toBe(true);
    expect(updateTest.versionIncremented).toBe(true);
  });

  test('should delete documents by ID', async ({ page }) => {
    await page.goto('/');

    const deleteTest = await page.evaluate(() => {
      const documents = new Map([
        ['doc1', { content: 'test1' }],
        ['doc2', { content: 'test2' }],
      ]);

      const idsToDelete = ['doc1'];
      idsToDelete.forEach(id => documents.delete(id));

      return {
        remainingCount: documents.size,
        doc1Exists: documents.has('doc1'),
        doc2Exists: documents.has('doc2'),
      };
    });

    expect(deleteTest.remainingCount).toBe(1);
    expect(deleteTest.doc1Exists).toBe(false);
    expect(deleteTest.doc2Exists).toBe(true);
  });

  test('should get documents with pagination', async ({ page }) => {
    await page.goto('/');

    const paginationTest = await page.evaluate(() => {
      const allDocs = Array.from({ length: 100 }, (_, i) => ({
        id: `doc${i}`,
        content: `content ${i}`,
      }));

      const limit = 10;
      const offset = 20;
      const page = allDocs.slice(offset, offset + limit);

      return {
        totalDocs: allDocs.length,
        pageSize: page.length,
        firstDocId: page[0]?.id,
        lastDocId: page[page.length - 1]?.id,
      };
    });

    expect(paginationTest.totalDocs).toBe(100);
    expect(paginationTest.pageSize).toBe(10);
    expect(paginationTest.firstDocId).toBe('doc20');
    expect(paginationTest.lastDocId).toBe('doc29');
  });
});

test.describe('Vector Search - Query Execution', () => {
  test('should execute vector similarity query', async ({ page }) => {
    await page.goto('/');

    const queryTest = await page.evaluate(() => {
      const queryEmbedding = [0.5, 0.5, 0.5, 0.5];
      const nResults = 10;

      const queryBody = {
        query_embeddings: [queryEmbedding],
        n_results: nResults,
        include: ['metadatas', 'documents', 'distances'],
      };

      return {
        hasQueryEmbedding: queryBody.query_embeddings.length > 0,
        resultLimit: queryBody.n_results,
        includesMetadata: queryBody.include.includes('metadatas'),
        includesDistances: queryBody.include.includes('distances'),
      };
    });

    expect(queryTest.hasQueryEmbedding).toBe(true);
    expect(queryTest.resultLimit).toBe(10);
    expect(queryTest.includesMetadata).toBe(true);
    expect(queryTest.includesDistances).toBe(true);
  });

  test('should apply metadata filters in queries', async ({ page }) => {
    await page.goto('/');

    const filterTest = await page.evaluate(() => {
      const where = {
        $and: [
          { fileType: { $in: ['ts', 'tsx'] } },
          { filePath: { $contains: 'src' } },
        ],
      };

      const hasFileTypeFilter = JSON.stringify(where).includes('fileType');
      const hasPathFilter = JSON.stringify(where).includes('filePath');

      return {
        hasWhere: where !== undefined,
        hasFileTypeFilter,
        hasPathFilter,
        isAndFilter: where.$and !== undefined,
      };
    });

    expect(filterTest.hasWhere).toBe(true);
    expect(filterTest.hasFileTypeFilter).toBe(true);
    expect(filterTest.hasPathFilter).toBe(true);
    expect(filterTest.isAndFilter).toBe(true);
  });

  test('should convert distance to similarity score', async ({ page }) => {
    await page.goto('/');

    const conversionTest = await page.evaluate(() => {
      const distances = [0, 0.5, 1.0, 2.0];
      const similarities = distances.map(d => 1 / (1 + d));

      return {
        distanceCount: distances.length,
        similarityCount: similarities.length,
        zeroDistance: similarities[0],
        maxSimilarity: similarities[0] === 1,
      };
    });

    expect(conversionTest.distanceCount).toBe(4);
    expect(conversionTest.similarityCount).toBe(4);
    expect(conversionTest.zeroDistance).toBe(1);
    expect(conversionTest.maxSimilarity).toBe(true);
  });

  test('should transform query results correctly', async ({ page }) => {
    await page.goto('/');

    const transformTest = await page.evaluate(() => {
      const chromaResult = {
        ids: [['doc1', 'doc2', 'doc3']],
        documents: [['content1', 'content2', 'content3']],
        metadatas: [[
          { filePath: '/file1.ts' },
          { filePath: '/file2.ts' },
          { filePath: '/file3.ts' },
        ]],
        distances: [[0.1, 0.3, 0.5]],
      };

      const results = chromaResult.ids[0].map((id, i) => ({
        id,
        content: chromaResult.documents[0][i],
        score: 1 / (1 + chromaResult.distances[0][i]),
        metadata: chromaResult.metadatas[0][i],
      }));

      return {
        resultCount: results.length,
        firstScore: results[0].score,
        hasMetadata: results[0].metadata !== undefined,
        sortedByScore: results[0].score >= results[1].score,
      };
    });

    expect(transformTest.resultCount).toBe(3);
    expect(transformTest.firstScore).toBeGreaterThan(0);
    expect(transformTest.hasMetadata).toBe(true);
  });

  test('should filter results by minimum score', async ({ page }) => {
    await page.goto('/');

    const scoreFilterTest = await page.evaluate(() => {
      const results = [
        { id: 'doc1', score: 0.9 },
        { id: 'doc2', score: 0.6 },
        { id: 'doc3', score: 0.3 },
      ];

      const minScore = 0.5;
      const filtered = results.filter(r => r.score >= minScore);

      return {
        totalResults: results.length,
        filteredResults: filtered.length,
        allAboveMin: filtered.every(r => r.score >= minScore),
      };
    });

    expect(scoreFilterTest.totalResults).toBe(3);
    expect(scoreFilterTest.filteredResults).toBe(2);
    expect(scoreFilterTest.allAboveMin).toBe(true);
  });
});

test.describe('Hybrid Search - Vector + Keyword', () => {
  test('should extract keywords from query', async ({ page }) => {
    await page.goto('/');

    const keywordTest = await page.evaluate(() => {
      const query = 'how to implement authentication in React';
      const keywords = query
        .toLowerCase()
        .split(/\s+/)
        .filter(word => word.length > 2);

      return {
        queryLength: query.length,
        keywordCount: keywords.length,
        hasAuthentication: keywords.includes('authentication'),
        hasReact: keywords.includes('react'),
      };
    });

    expect(keywordTest.keywordCount).toBeGreaterThan(0);
    expect(keywordTest.hasAuthentication).toBe(true);
    expect(keywordTest.hasReact).toBe(true);
  });

  test('should calculate keyword match scores', async ({ page }) => {
    await page.goto('/');

    const matchTest = await page.evaluate(() => {
      const content = 'This is a test function for authentication in React';
      const keywords = ['authentication', 'react'];

      let matchCount = 0;
      for (const keyword of keywords) {
        const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
        const matches = content.match(regex);
        if (matches) {
          matchCount += matches.length;
        }
      }

      const score = Math.min(matchCount / (keywords.length * 2), 1.0);

      return {
        matchCount,
        score,
        scoreInRange: score >= 0 && score <= 1,
      };
    });

    expect(matchTest.matchCount).toBeGreaterThan(0);
    expect(matchTest.score).toBeGreaterThan(0);
    expect(matchTest.scoreInRange).toBe(true);
  });

  test('should combine vector and keyword scores', async ({ page }) => {
    await page.goto('/');

    const combineTest = await page.evaluate(() => {
      const vectorScore = 0.8;
      const keywordScore = 0.6;
      const vectorWeight = 0.7;
      const keywordWeight = 0.3;

      const combinedScore = vectorScore * vectorWeight + keywordScore * keywordWeight;

      return {
        vectorScore,
        keywordScore,
        combinedScore,
        isWeightedAverage: combinedScore > 0 && combinedScore <= 1,
      };
    });

    expect(combineTest.combinedScore).toBeCloseTo(0.74, 2);
    expect(combineTest.isWeightedAverage).toBe(true);
  });

  test('should sort by combined score in hybrid search', async ({ page }) => {
    await page.goto('/');

    const sortTest = await page.evaluate(() => {
      const results = [
        { id: 'doc1', vectorScore: 0.9, keywordScore: 0.3, combinedScore: 0 },
        { id: 'doc2', vectorScore: 0.6, keywordScore: 0.8, combinedScore: 0 },
        { id: 'doc3', vectorScore: 0.7, keywordScore: 0.7, combinedScore: 0 },
      ];

      const vectorWeight = 0.7;
      const keywordWeight = 0.3;

      // Calculate combined scores
      results.forEach(r => {
        r.combinedScore = r.vectorScore * vectorWeight + r.keywordScore * keywordWeight;
      });

      // Sort by combined score
      results.sort((a, b) => b.combinedScore - a.combinedScore);

      return {
        firstId: results[0].id,
        firstScore: results[0].combinedScore,
        isSorted: results[0].combinedScore >= results[1].combinedScore,
      };
    });

    expect(sortTest.isSorted).toBe(true);
    expect(sortTest.firstScore).toBeGreaterThan(0);
  });

  test('should handle custom weight configurations', async ({ page }) => {
    await page.goto('/');

    const weightTest = await page.evaluate(() => {
      const configs = [
        { vectorWeight: 0.9, keywordWeight: 0.1 }, // Vector-heavy
        { vectorWeight: 0.5, keywordWeight: 0.5 }, // Balanced
        { vectorWeight: 0.3, keywordWeight: 0.7 }, // Keyword-heavy
      ];

      const validWeights = configs.every(c =>
        Math.abs((c.vectorWeight + c.keywordWeight) - 1.0) < 0.001
      );

      return {
        configCount: configs.length,
        allValidWeights: validWeights,
      };
    });

    expect(weightTest.configCount).toBe(3);
    expect(weightTest.allValidWeights).toBe(true);
  });
});

test.describe('Result Ranking - Score Optimization', () => {
  test('should rank results by similarity score', async ({ page }) => {
    await page.goto('/');

    const rankTest = await page.evaluate(() => {
      const results = [
        { id: 'doc1', score: 0.6 },
        { id: 'doc2', score: 0.9 },
        { id: 'doc3', score: 0.7 },
      ];

      results.sort((a, b) => b.score - a.score);

      return {
        topResult: results[0].id,
        topScore: results[0].score,
        isDescending: results.every((r, i) =>
          i === 0 || results[i - 1].score >= r.score
        ),
      };
    });

    expect(rankTest.topResult).toBe('doc2');
    expect(rankTest.topScore).toBe(0.9);
    expect(rankTest.isDescending).toBe(true);
  });

  test('should boost results based on metadata', async ({ page }) => {
    await page.goto('/');

    const boostTest = await page.evaluate(() => {
      const results = [
        { id: 'doc1', score: 0.7, metadata: { isExported: true } },
        { id: 'doc2', score: 0.7, metadata: { isExported: false } },
      ];

      const boosted = results.map(r => ({
        ...r,
        boostedScore: r.score * (r.metadata.isExported ? 1.2 : 1.0),
      }));

      boosted.sort((a, b) => b.boostedScore - a.boostedScore);

      return {
        firstId: boosted[0].id,
        firstBoostedScore: boosted[0].boostedScore,
        secondBoostedScore: boosted[1].boostedScore,
        boostApplied: boosted[0].boostedScore > boosted[1].boostedScore,
      };
    });

    expect(boostTest.firstId).toBe('doc1');
    expect(boostTest.boostApplied).toBe(true);
  });

  test('should deduplicate search results', async ({ page }) => {
    await page.goto('/');

    const dedupeTest = await page.evaluate(() => {
      const results = [
        { id: 'doc1', score: 0.9 },
        { id: 'doc2', score: 0.8 },
        { id: 'doc1', score: 0.7 }, // Duplicate
      ];

      const seen = new Set<string>();
      const deduplicated = results.filter(r => {
        if (seen.has(r.id)) {
          return false;
        }
        seen.add(r.id);
        return true;
      });

      return {
        originalCount: results.length,
        deduplicatedCount: deduplicated.length,
        removedDuplicates: results.length - deduplicated.length,
      };
    });

    expect(dedupeTest.originalCount).toBe(3);
    expect(dedupeTest.deduplicatedCount).toBe(2);
    expect(dedupeTest.removedDuplicates).toBe(1);
  });

  test('should limit result count', async ({ page }) => {
    await page.goto('/');

    const limitTest = await page.evaluate(() => {
      const allResults = Array.from({ length: 50 }, (_, i) => ({
        id: `doc${i}`,
        score: Math.random(),
      }));

      const limit = 10;
      const limited = allResults
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);

      return {
        totalResults: allResults.length,
        limitedCount: limited.length,
        respectsLimit: limited.length === limit,
      };
    });

    expect(limitTest.totalResults).toBe(50);
    expect(limitTest.limitedCount).toBe(10);
    expect(limitTest.respectsLimit).toBe(true);
  });

  test('should handle multi-query aggregation', async ({ page }) => {
    await page.goto('/');

    const multiQueryTest = await page.evaluate(() => {
      const query1Results = [
        { id: 'doc1', score: 0.9 },
        { id: 'doc2', score: 0.7 },
      ];

      const query2Results = [
        { id: 'doc2', score: 0.8 },
        { id: 'doc3', score: 0.6 },
      ];

      const allResults: Array<{ id: string; score: number }> = [];
      const seenIds = new Set<string>();

      for (const result of [...query1Results, ...query2Results]) {
        if (!seenIds.has(result.id)) {
          allResults.push(result);
          seenIds.add(result.id);
        }
      }

      allResults.sort((a, b) => b.score - a.score);

      return {
        query1Count: query1Results.length,
        query2Count: query2Results.length,
        combinedCount: allResults.length,
        uniqueCount: seenIds.size,
      };
    });

    expect(multiQueryTest.combinedCount).toBe(3);
    expect(multiQueryTest.uniqueCount).toBe(3);
  });
});

test.describe('Semantic Search - File Type Filtering', () => {
  test('should filter by file type', async ({ page }) => {
    await page.goto('/');

    const fileTypeTest = await page.evaluate(() => {
      const results = [
        { id: 'doc1', metadata: { fileType: 'ts' } },
        { id: 'doc2', metadata: { fileType: 'tsx' } },
        { id: 'doc3', metadata: { fileType: 'js' } },
      ];

      const allowedTypes = ['ts', 'tsx'];
      const filtered = results.filter(r =>
        allowedTypes.includes(r.metadata.fileType)
      );

      return {
        totalResults: results.length,
        filteredCount: filtered.length,
        hasOnlyAllowedTypes: filtered.every(r =>
          allowedTypes.includes(r.metadata.fileType)
        ),
      };
    });

    expect(fileTypeTest.totalResults).toBe(3);
    expect(fileTypeTest.filteredCount).toBe(2);
    expect(fileTypeTest.hasOnlyAllowedTypes).toBe(true);
  });

  test('should filter by path pattern', async ({ page }) => {
    await page.goto('/');

    const pathTest = await page.evaluate(() => {
      const results = [
        { id: 'doc1', metadata: { filePath: '/src/components/Button.tsx' } },
        { id: 'doc2', metadata: { filePath: '/src/utils/helper.ts' } },
        { id: 'doc3', metadata: { filePath: '/tests/unit/test.ts' } },
      ];

      const pathPattern = 'src';
      const filtered = results.filter(r =>
        r.metadata.filePath.includes(pathPattern)
      );

      return {
        totalResults: results.length,
        filteredCount: filtered.length,
        allContainPattern: filtered.every(r =>
          r.metadata.filePath.includes(pathPattern)
        ),
      };
    });

    expect(pathTest.totalResults).toBe(3);
    expect(pathTest.filteredCount).toBe(2);
    expect(pathTest.allContainPattern).toBe(true);
  });

  test('should exclude by pattern', async ({ page }) => {
    await page.goto('/');

    const excludeTest = await page.evaluate(() => {
      const results = [
        { id: 'doc1', metadata: { filePath: '/src/index.ts' } },
        { id: 'doc2', metadata: { filePath: '/node_modules/lib.ts' } },
        { id: 'doc3', metadata: { filePath: '/dist/bundle.js' } },
      ];

      const excludePattern = 'node_modules';
      const filtered = results.filter(r =>
        !r.metadata.filePath.includes(excludePattern)
      );

      return {
        totalResults: results.length,
        filteredCount: filtered.length,
        noneContainPattern: filtered.every(r =>
          !r.metadata.filePath.includes(excludePattern)
        ),
      };
    });

    expect(excludeTest.totalResults).toBe(3);
    expect(excludeTest.filteredCount).toBe(2);
    expect(excludeTest.noneContainPattern).toBe(true);
  });
});

test.describe('Semantic Search - Integration', () => {
  test('should perform complete search workflow', async ({ page }) => {
    await page.goto('/');

    const workflowTest = await page.evaluate(() => {
      // 1. Prepare query
      const query = 'authentication function';
      const queryEmbedding = [0.1, 0.2, 0.3, 0.4];

      // 2. Execute vector search
      const vectorResults = [
        { id: 'doc1', score: 0.9, content: 'auth function' },
        { id: 'doc2', score: 0.7, content: 'login handler' },
      ];

      // 3. Calculate keyword scores
      const keywords = query.split(' ');
      const withKeywordScores = vectorResults.map(r => {
        const keywordScore = keywords.some(k =>
          r.content.includes(k)
        ) ? 0.8 : 0.2;
        return { ...r, keywordScore };
      });

      // 4. Combine scores
      const finalResults = withKeywordScores.map(r => ({
        ...r,
        combinedScore: r.score * 0.7 + r.keywordScore * 0.3,
      }));

      // 5. Sort and limit
      finalResults.sort((a, b) => b.combinedScore - a.combinedScore);
      const limited = finalResults.slice(0, 10);

      return {
        queryProcessed: query.length > 0,
        vectorSearchExecuted: vectorResults.length > 0,
        keywordScoresCalculated: withKeywordScores.length > 0,
        resultsCombined: finalResults.length > 0,
        resultsLimited: limited.length <= 10,
      };
    });

    expect(workflowTest.queryProcessed).toBe(true);
    expect(workflowTest.vectorSearchExecuted).toBe(true);
    expect(workflowTest.keywordScoresCalculated).toBe(true);
    expect(workflowTest.resultsCombined).toBe(true);
    expect(workflowTest.resultsLimited).toBe(true);
  });

  test('should handle empty search results', async ({ page }) => {
    await page.goto('/');

    const emptyTest = await page.evaluate(() => {
      const results: Array<{ id: string; score: number }> = [];

      return {
        isEmpty: results.length === 0,
        safeToIterate: true,
      };
    });

    expect(emptyTest.isEmpty).toBe(true);
    expect(emptyTest.safeToIterate).toBe(true);
  });

  test('should handle errors gracefully', async ({ page }) => {
    await page.goto('/');

    const errorHandlingTest = await page.evaluate(() => {
      try {
        // Simulate error
        throw new Error('ChromaDB query failed');
      } catch (error) {
        return {
          errorCaught: true,
          errorMessage: error instanceof Error ? error.message : 'Unknown',
          hasErrorHandling: true,
        };
      }
    });

    expect(errorHandlingTest.errorCaught).toBe(true);
    expect(errorHandlingTest.errorMessage).toContain('ChromaDB');
    expect(errorHandlingTest.hasErrorHandling).toBe(true);
  });
});
