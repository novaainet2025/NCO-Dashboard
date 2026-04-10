/**
 * Vite Collaboration Trigger Plugin
 *
 * NCO AI 협업 자동 트리거 API 엔드포인트를 제공합니다.
 *
 * Endpoints:
 * - POST /api/collab-trigger/analyze - 프롬프트 분석 및 협업 필요 여부 판단
 * - POST /api/collab-trigger/execute - 협업 실행
 * - GET /api/collab-trigger/config - 현재 설정 조회
 * - PUT /api/collab-trigger/config - 설정 업데이트
 * - GET /api/collab-trigger/suggest?prompt=... - CLI용 빠른 제안
 */

import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';

// =======================
// Types (inline to avoid import issues in Vite plugin)
// =======================

type CollaborationMode = 'individual' | 'parallel' | 'discussion' | 'consensus';

interface CollaborationTriggerResult {
  shouldCollaborate: boolean;
  mode: CollaborationMode;
  selectedAIs: string[];
  reasoning: string;
  confidence: number;
  classification: {
    intent: string;
    complexity: string;
    confidence: number;
    keywords: string[];
    requiresFileAccess: boolean;
    estimatedTokens: number;
  };
}

interface CollaborationConfig {
  enabled: boolean;
  minAIs: number;
  maxAIs: number;
  autoExecute: boolean;
  defaultWorkspace: string;
  minComplexityForCollaboration: string;
}

// =======================
// Pattern Matching (inline)
// =======================

const MANDATORY_COLLABORATION_PATTERNS: Array<{
  pattern: RegExp;
  mode: CollaborationMode;
  minAIs: number;
  description: string;
}> = [
  {
    pattern: /아키텍처|architecture|설계|design|시스템.*구조|system.*structure/i,
    mode: 'discussion',
    minAIs: 3,
    description: '아키텍처/설계 작업 - 다중 AI 토론 필요',
  },
  {
    pattern: /복잡한.*버그|complex.*bug|root.*cause|근본.*원인|원인.*분석/i,
    mode: 'consensus',
    minAIs: 3,
    description: '복잡한 버그/근본 원인 분석 - AI 합의 필요',
  },
  {
    pattern: /보안|security|취약점|vulnerability|xss|sql.*injection|csrf/i,
    mode: 'parallel',
    minAIs: 2,
    description: '보안 분석 - 병렬 검토 필요',
  },
  {
    pattern: /프로덕션|production|배포|deploy|롤백|rollback|릴리즈|release/i,
    mode: 'consensus',
    minAIs: 3,
    description: '프로덕션 작업 - AI 합의 필수',
  },
  {
    pattern: /긴급|urgent|critical|크리티컬|즉시|immediately/i,
    mode: 'consensus',
    minAIs: 2,
    description: '긴급 작업 - AI 합의 권장',
  },
  {
    pattern: /리뷰|review|분석|analyze|검토|examine|코드.*검사/i,
    mode: 'discussion',
    minAIs: 2,
    description: '리뷰/분석 작업 - 다중 관점 필요',
  },
  {
    pattern: /계획|plan|기획|strategy|전략|로드맵|roadmap/i,
    mode: 'discussion',
    minAIs: 2,
    description: '계획/전략 작업 - 다중 AI 토론',
  },
  {
    pattern: /최적화|optimize|성능.*개선|performance|튜닝|tuning/i,
    mode: 'parallel',
    minAIs: 2,
    description: '최적화 작업 - 병렬 분석',
  },
  {
    pattern: /리팩토링|refactor|구조.*변경|restructure|재설계/i,
    mode: 'discussion',
    minAIs: 2,
    description: '리팩토링 - 다중 AI 토론',
  },
  {
    pattern: /테스트.*작성|write.*test|테스트.*추가|add.*test|단위.*테스트|unit.*test/i,
    mode: 'parallel',
    minAIs: 2,
    description: '테스트 작성 - 병렬 작업',
  },
];

const INDIVIDUAL_PATTERNS: RegExp[] = [
  /^(뭐야|뭐지|what is|what's)\s*.{0,30}$/i,
  /설명해줘|explain\s+.{0,20}$/i,
  /확인해|check\s+.{0,20}$/i,
  /^.{0,50}$/,
];

// Default available AIs (9개 - OpenCode 포함)
const DEFAULT_AIS = ['gemini', 'gemini-api', 'claude-code', 'codex', 'ollama', 'copilot', 'cursor-agent', 'aider', 'opencode'];

// =======================
// Analysis Function
// =======================

function analyzeForCollaboration(input: string): CollaborationTriggerResult {
  const trimmedInput = input.trim();

  // Check if should be individual
  if (trimmedInput.length < 30 || INDIVIDUAL_PATTERNS.some(p => p.test(trimmedInput))) {
    return createIndividualResult(input, '간단한 작업 - 단독 처리 적합');
  }

  // Check mandatory collaboration patterns
  for (const rule of MANDATORY_COLLABORATION_PATTERNS) {
    if (rule.pattern.test(trimmedInput)) {
      const selectedAIs = DEFAULT_AIS.slice(0, Math.max(rule.minAIs, 2));
      return {
        shouldCollaborate: true,
        mode: rule.mode,
        selectedAIs,
        reasoning: rule.description,
        confidence: 0.95,
        classification: classifyInput(input),
      };
    }
  }

  // Default: check complexity
  const classification = classifyInput(input);
  if (classification.complexity === 'complex' || classification.complexity === 'critical') {
    return {
      shouldCollaborate: true,
      mode: 'parallel',
      selectedAIs: DEFAULT_AIS.slice(0, 3),
      reasoning: `복잡도 ${classification.complexity} - 협업 권장`,
      confidence: 0.8,
      classification,
    };
  }

  return createIndividualResult(input, '협업 조건 미충족 - 단독 처리');
}

function createIndividualResult(input: string, reasoning: string): CollaborationTriggerResult {
  return {
    shouldCollaborate: false,
    mode: 'individual',
    selectedAIs: [],
    reasoning,
    confidence: 1.0,
    classification: classifyInput(input),
  };
}

function classifyInput(input: string): CollaborationTriggerResult['classification'] {
  const trimmedInput = input.trim();

  // Simple complexity detection
  let complexity = 'moderate';
  if (trimmedInput.length < 50) complexity = 'simple';
  else if (/전체|entire|all|모든|대규모|아키텍처|architecture/i.test(trimmedInput)) complexity = 'complex';
  else if (/긴급|urgent|critical|production|프로덕션/i.test(trimmedInput)) complexity = 'critical';

  // Intent detection
  let intent = 'general';
  if (/리뷰|review/i.test(trimmedInput)) intent = 'code_review';
  else if (/버그|bug|오류|error|fix|수정/i.test(trimmedInput)) intent = 'bug_fix';
  else if (/구현|implement|만들|추가|add|create/i.test(trimmedInput)) intent = 'feature_impl';
  else if (/리팩토|refactor/i.test(trimmedInput)) intent = 'refactor';
  else if (/설명|explain/i.test(trimmedInput)) intent = 'explain';

  // Keywords extraction
  const keywords: string[] = [];
  MANDATORY_COLLABORATION_PATTERNS.forEach(rule => {
    const match = trimmedInput.match(rule.pattern);
    if (match) keywords.push(match[0]);
  });

  return {
    intent,
    complexity,
    confidence: 0.8,
    keywords: [...new Set(keywords)],
    requiresFileAccess: /파일|file|코드|code/i.test(trimmedInput),
    estimatedTokens: Math.ceil(trimmedInput.length / 4) * 2,
  };
}

// =======================
// HTTP Helpers
// =======================

function parseBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, data: unknown, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function sendError(res: ServerResponse, message: string, status = 400) {
  sendJson(res, { error: message }, status);
}

// =======================
// Plugin
// =======================

let currentConfig: CollaborationConfig = {
  enabled: true,
  minAIs: 2,
  maxAIs: 4,
  autoExecute: false,
  defaultWorkspace: 'NCO-Dashboard',
  minComplexityForCollaboration: 'moderate',
};

export function collaborationTriggerPlugin(): Plugin {
  return {
    name: 'vite-collaboration-trigger-plugin',

    configureServer(server) {
      // POST /api/collab-trigger/analyze
      server.middlewares.use('/api/collab-trigger/analyze', async (req, res, next) => {
        if (req.method !== 'POST') return next();

        try {
          const body = await parseBody(req);
          const prompt = body.prompt as string;

          if (!prompt) {
            return sendError(res, 'prompt is required');
          }

          const result = analyzeForCollaboration(prompt);
          sendJson(res, result);
        } catch (error) {
          sendError(res, error instanceof Error ? error.message : 'Analysis failed', 500);
        }
      });

      // POST /api/collab-trigger/execute
      server.middlewares.use('/api/collab-trigger/execute', async (req, res, next) => {
        if (req.method !== 'POST') return next();

        try {
          const body = await parseBody(req);
          const prompt = body.prompt as string;
          const mode = body.mode as CollaborationMode;
          const ais = body.ais as string[];

          if (!prompt) {
            return sendError(res, 'prompt is required');
          }

          // Analyze first if mode not provided
          const analysis = mode ? null : analyzeForCollaboration(prompt);
          const effectiveMode = mode || analysis?.mode || 'individual';
          const effectiveAIs = ais || analysis?.selectedAIs || DEFAULT_AIS.slice(0, 2);

          if (effectiveMode === 'individual' || effectiveAIs.length < 2) {
            return sendJson(res, {
              success: true,
              mode: 'individual',
              message: 'No collaboration needed',
            });
          }

          // Execute collaboration via NCO API
          const ncoResponse = await fetch(`http://localhost:6260/api/chat/${effectiveMode}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              message: prompt,
              topic: prompt,
              providers: effectiveAIs,
              participants: effectiveAIs,
              workspace: currentConfig.defaultWorkspace,
              workspaceId: currentConfig.defaultWorkspace,
              rounds: 2,
              threshold: 0.7,
            }),
          });

          const ncoResult = await ncoResponse.json();
          sendJson(res, {
            success: ncoResponse.ok,
            mode: effectiveMode,
            ...ncoResult,
          });
        } catch (error) {
          sendError(res, error instanceof Error ? error.message : 'Execution failed', 500);
        }
      });

      // GET /api/collab-trigger/config
      server.middlewares.use('/api/collab-trigger/config', async (req, res, next) => {
        if (req.method !== 'GET') return next();
        sendJson(res, currentConfig);
      });

      // PUT /api/collab-trigger/config
      server.middlewares.use('/api/collab-trigger/config', async (req, res, next) => {
        if (req.method !== 'PUT') return next();

        try {
          const body = await parseBody(req);
          currentConfig = { ...currentConfig, ...body };
          sendJson(res, { success: true, config: currentConfig });
        } catch (error) {
          sendError(res, error instanceof Error ? error.message : 'Update failed', 500);
        }
      });

      // GET /api/collab-trigger/suggest - Quick suggestion for Claude Code
      server.middlewares.use('/api/collab-trigger/suggest', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        const url = new URL(req.url!, `http://${req.headers.host}`);
        const prompt = url.searchParams.get('prompt');

        if (!prompt) {
          return sendError(res, 'prompt query parameter is required');
        }

        const result = analyzeForCollaboration(prompt);

        // Return simple suggestion format for CLI usage
        if (result.shouldCollaborate) {
          sendJson(res, {
            collaborate: true,
            command: result.mode === 'parallel'
              ? `/nco-parallel ${result.selectedAIs.join(' ')} "${prompt}"`
              : result.mode === 'discussion'
              ? `/nco-discussion ${result.selectedAIs.join(' ')} "${prompt}"`
              : `/nco-consensus ${result.selectedAIs.join(' ')} "${prompt}"`,
            mode: result.mode,
            ais: result.selectedAIs,
            reason: result.reasoning,
          });
        } else {
          sendJson(res, {
            collaborate: false,
            reason: result.reasoning,
          });
        }
      });
    },
  };
}

export default collaborationTriggerPlugin;
