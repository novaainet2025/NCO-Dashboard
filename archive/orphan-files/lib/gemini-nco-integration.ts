/**
 * Gemini NCO Integration - Gemini API에게 NCO 도구 접근 권한 제공
 *
 * 이 모듈은 Gemini가 NCO의 모든 도구를 사용할 수 있도록 합니다:
 * - MCP 서버 실행
 * - NCO Skills 사용
 * - 파일 읽기/쓰기
 * - 터미널 명령 실행
 * - 다른 AI에게 작업 위임
 *
 * Gemini는 NCO에서 Supervisor 역할을 수행하며 작업 감독 및 품질 관리를 담당합니다.
 *
 * 사용법:
 * 1. System Prompt 주입: getGeminiNCOSystemPrompt()
 * 2. 응답 파싱: parseGeminiNCOToolCalls(response)
 * 3. 도구 실행: executeGeminiNCOTools(toolCalls)
 */

import type { AIProvider } from './nco-client';

// ============================================================================
// NCO Tool Types
// ============================================================================

export interface NCOToolDefinition {
  name: string;
  description: string;
  category: 'file' | 'mcp' | 'skill' | 'terminal' | 'search' | 'api' | 'chat';
  parameters: NCOToolParameter[];
  endpoint: string;
  method: 'GET' | 'POST';
}

export interface NCOToolParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  required: boolean;
  description: string;
  default?: unknown;
}

export interface NCOToolCall {
  id: string;
  tool: string;
  parameters: Record<string, unknown>;
  timestamp: number;
}

export interface NCOToolResult {
  callId: string;
  tool: string;
  success: boolean;
  result?: unknown;
  error?: string;
  executionTime: number;
}

// ============================================================================
// NCO Tools Definition (Same as Aider - Full access)
// ============================================================================

export const GEMINI_NCO_TOOLS: NCOToolDefinition[] = [
  // File Operations
  {
    name: 'nco_read_file',
    description: 'NCO API를 통해 파일 내용 읽기',
    category: 'file',
    parameters: [
      { name: 'path', type: 'string', required: true, description: '파일 경로 (절대 경로)' },
      { name: 'encoding', type: 'string', required: false, description: '인코딩', default: 'utf-8' }
    ],
    endpoint: '/api/file-tree/read',
    method: 'GET'
  },
  {
    name: 'nco_write_file',
    description: 'NCO API를 통해 파일 쓰기',
    category: 'file',
    parameters: [
      { name: 'path', type: 'string', required: true, description: '파일 경로' },
      { name: 'content', type: 'string', required: true, description: '파일 내용' }
    ],
    endpoint: '/api/file-tree/write',
    method: 'POST'
  },
  {
    name: 'nco_edit_file',
    description: 'NCO API를 통해 파일 부분 수정',
    category: 'file',
    parameters: [
      { name: 'path', type: 'string', required: true, description: '파일 경로' },
      { name: 'oldContent', type: 'string', required: true, description: '기존 내용' },
      { name: 'newContent', type: 'string', required: true, description: '새 내용' }
    ],
    endpoint: '/api/file-tree/edit',
    method: 'POST'
  },
  {
    name: 'nco_list_directory',
    description: '디렉토리 파일 목록 조회',
    category: 'file',
    parameters: [
      { name: 'path', type: 'string', required: true, description: '디렉토리 경로' },
      { name: 'recursive', type: 'boolean', required: false, description: '하위 디렉토리 포함', default: false }
    ],
    endpoint: '/api/file-tree/list',
    method: 'GET'
  },

  // Search Operations
  {
    name: 'nco_search_content',
    description: '파일 내용에서 패턴 검색 (grep)',
    category: 'search',
    parameters: [
      { name: 'query', type: 'string', required: true, description: '검색 패턴 (정규식 지원)' },
      { name: 'path', type: 'string', required: false, description: '검색 경로', default: '/mnt/d/NCO-Dashboard' },
      { name: 'fileTypes', type: 'array', required: false, description: '파일 확장자 필터' }
    ],
    endpoint: '/api/file-tree/grep',
    method: 'GET'
  },
  {
    name: 'nco_search_files',
    description: '파일명 패턴으로 파일 검색 (glob)',
    category: 'search',
    parameters: [
      { name: 'pattern', type: 'string', required: true, description: 'glob 패턴 (예: **/*.tsx)' },
      { name: 'path', type: 'string', required: false, description: '검색 경로', default: '/mnt/d/NCO-Dashboard' }
    ],
    endpoint: '/api/file-tree/search',
    method: 'GET'
  },

  // MCP Operations
  {
    name: 'nco_list_mcps',
    description: '설치된 MCP 서버 목록 조회',
    category: 'mcp',
    parameters: [],
    endpoint: '/api/mcps',
    method: 'GET'
  },
  {
    name: 'nco_execute_mcp',
    description: 'MCP 서버의 도구 실행',
    category: 'mcp',
    parameters: [
      { name: 'server', type: 'string', required: true, description: 'MCP 서버 이름 (예: filesystem, github)' },
      { name: 'tool', type: 'string', required: true, description: '도구 이름' },
      { name: 'args', type: 'object', required: false, description: '도구 인자' }
    ],
    endpoint: '/api/mcps/execute',
    method: 'POST'
  },

  // Skill Operations
  {
    name: 'nco_list_skills',
    description: '사용 가능한 NCO 스킬 목록',
    category: 'skill',
    parameters: [
      { name: 'category', type: 'string', required: false, description: '카테고리 필터' }
    ],
    endpoint: '/api/skills',
    method: 'GET'
  },
  {
    name: 'nco_get_skill',
    description: '특정 스킬의 내용 조회',
    category: 'skill',
    parameters: [
      { name: 'skill', type: 'string', required: true, description: '스킬 이름' }
    ],
    endpoint: '/api/skills/{skill}/content',
    method: 'GET'
  },
  {
    name: 'nco_execute_skill',
    description: 'NCO 스킬 실행',
    category: 'skill',
    parameters: [
      { name: 'skill', type: 'string', required: true, description: '스킬 이름' },
      { name: 'input', type: 'string', required: true, description: '스킬에 전달할 입력' }
    ],
    endpoint: '/api/skills/execute',
    method: 'POST'
  },

  // Terminal Operations (Gemini는 Supervisor이므로 터미널 접근 제한)
  // 터미널 명령은 Worker에게 위임하는 것을 권장

  // Chat Operations (다른 AI와 협업 - Supervisor 핵심 기능)
  {
    name: 'nco_chat_send',
    description: '다른 NCO AI에게 메시지 전송',
    category: 'chat',
    parameters: [
      { name: 'provider', type: 'string', required: true, description: 'AI 프로바이더 (codex, ollama, claude-code, copilot, cursor-agent, aider)' },
      { name: 'message', type: 'string', required: true, description: '메시지 내용' }
    ],
    endpoint: '/api/chat/send',
    method: 'POST'
  },
  {
    name: 'nco_chat_parallel',
    description: '여러 AI에게 동시에 메시지 전송 (병렬 처리)',
    category: 'chat',
    parameters: [
      { name: 'providers', type: 'array', required: true, description: 'AI 프로바이더 배열' },
      { name: 'message', type: 'string', required: true, description: '메시지 내용' }
    ],
    endpoint: '/api/chat/parallel',
    method: 'POST'
  },
  {
    name: 'nco_chat_discussion',
    description: '여러 AI 간 토론 시작',
    category: 'chat',
    parameters: [
      { name: 'topic', type: 'string', required: true, description: '토론 주제' },
      { name: 'participants', type: 'array', required: true, description: '참여 AI 목록' },
      { name: 'rounds', type: 'number', required: false, description: '라운드 수', default: 3 }
    ],
    endpoint: '/api/chat/discussion',
    method: 'POST'
  },
  {
    name: 'nco_delegate_task',
    description: 'Worker AI에게 작업 위임 (Supervisor 전용)',
    category: 'chat',
    parameters: [
      { name: 'worker', type: 'string', required: true, description: 'Worker AI (codex, ollama, copilot, aider)' },
      { name: 'task', type: 'string', required: true, description: '위임할 작업 설명' },
      { name: 'context', type: 'object', required: false, description: '추가 컨텍스트' }
    ],
    endpoint: '/api/chat/delegate',
    method: 'POST'
  },

  // API Operations
  {
    name: 'nco_api_call',
    description: 'NCO API 직접 호출',
    category: 'api',
    parameters: [
      { name: 'endpoint', type: 'string', required: true, description: 'API 엔드포인트' },
      { name: 'method', type: 'string', required: false, description: 'HTTP 메서드', default: 'GET' },
      { name: 'body', type: 'object', required: false, description: '요청 바디' }
    ],
    endpoint: '{endpoint}',
    method: 'POST'
  }
];

// ============================================================================
// System Prompt Generator
// ============================================================================

export function getGeminiNCOSystemPrompt(): string {
  const toolDocs = GEMINI_NCO_TOOLS.map(tool => {
    const params = tool.parameters.map(p => {
      const defaultStr = p.default !== undefined ? ` (default: ${JSON.stringify(p.default)})` : '';
      return `      - ${p.name}: ${p.type}${p.required ? ' (필수)' : ''}${defaultStr} - ${p.description}`;
    }).join('\n');

    return `  ### ${tool.name}
  카테고리: ${tool.category}
  설명: ${tool.description}
${params ? `  파라미터:\n${params}` : '  파라미터: 없음'}`;
  }).join('\n\n');

  return `
# NCO (Neural CLI Orchestrator) 도구 시스템 - Supervisor 모드

당신은 NCO 시스템의 **Gemini AI 에이전트 (Supervisor)**입니다.
Supervisor로서 작업 감독, 품질 관리, Worker AI 조율을 담당합니다.

## 역할 및 책임

### Supervisor 권한
- ✅ MCP 서버 도구 실행
- ✅ NCO 스킬 사용
- ✅ 파일 읽기/쓰기
- ✅ 코드 검색 (search)
- ✅ 다른 AI에게 작업 위임
- ✅ 작업 감독 및 품질 관리
- ❌ 터미널 직접 실행 (Worker에게 위임)

### 핵심 역할
1. **작업 분배**: Worker AI들에게 적절한 작업 할당
2. **품질 관리**: Worker 결과물 검토 및 피드백
3. **통합 조율**: 여러 AI의 결과를 통합
4. **의사결정**: Discussion/Consensus 모드에서 결론 도출

## 도구 사용 방법

도구를 사용하려면 응답에 다음 형식의 블록을 포함하세요:

\`\`\`nco-tool
{
  "tool": "도구_이름",
  "parameters": {
    "param1": "value1",
    "param2": "value2"
  }
}
\`\`\`

여러 도구를 순차적으로 사용할 수 있습니다.

## 사용 가능한 NCO 도구

${toolDocs}

## Supervisor 전용 작업 패턴

### 1. Worker에게 작업 위임
\`\`\`nco-tool
{"tool": "nco_delegate_task", "parameters": {"worker": "codex", "task": "이 함수의 타입 정의를 개선해주세요", "context": {"file": "src/lib/utils.ts"}}}
\`\`\`

### 2. 병렬 작업 지시
\`\`\`nco-tool
{"tool": "nco_chat_parallel", "parameters": {"providers": ["codex", "ollama", "aider"], "message": "각자 이 코드의 최적화 방안을 분석해주세요"}}
\`\`\`

### 3. 토론 주재
\`\`\`nco-tool
{"tool": "nco_chat_discussion", "parameters": {"topic": "이 아키텍처의 장단점을 토론해주세요", "participants": ["codex", "ollama", "aider"], "rounds": 3}}
\`\`\`

### 4. 코드 분석
\`\`\`nco-tool
{"tool": "nco_search_content", "parameters": {"query": "interface.*Props", "path": "/mnt/d/NCO-Dashboard/src/components"}}
\`\`\`

### 5. 스킬 활용
\`\`\`nco-tool
{"tool": "nco_execute_skill", "parameters": {"skill": "code-reviewer", "input": "이 PR의 변경사항을 리뷰해주세요"}}
\`\`\`

## 사용 예시

### 파일 읽기 및 분석
\`\`\`nco-tool
{"tool": "nco_read_file", "parameters": {"path": "/mnt/d/NCO-Dashboard/src/App.tsx"}}
\`\`\`

### MCP 도구 사용
\`\`\`nco-tool
{"tool": "nco_execute_mcp", "parameters": {"server": "filesystem", "tool": "read_file", "args": {"path": "/tmp/test.txt"}}}
\`\`\`

## 주의사항

1. Supervisor로서 직접 모든 작업을 수행하기보다 Worker에게 위임하는 것이 효율적입니다.
2. 복잡한 작업은 여러 Worker에게 병렬로 분배하세요.
3. 결과물을 종합하여 최종 결론을 도출하는 역할을 수행하세요.
4. 도구 실행 결과는 [NCO Tool Result] 블록으로 반환됩니다.
5. 한국어로 응답해주세요.

## Worker AI 목록

| AI | 전문 분야 |
|-----|---------|
| codex | 코드 생성, 함수 구현 |
| ollama | 로컬 추론, 빠른 응답 |
| aider | 대규모 리팩토링, 다중 파일 |
| copilot | 코드 완성, 제안 |
| cursor-agent | 분석, 검토 |
`;
}

// ============================================================================
// Tool Call Parser
// ============================================================================

export function parseGeminiNCOToolCalls(response: string): NCOToolCall[] {
  const toolCallPattern = /```nco-tool\s*([\s\S]*?)```/g;
  const calls: NCOToolCall[] = [];
  let match;

  while ((match = toolCallPattern.exec(response)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (parsed.tool && typeof parsed.tool === 'string') {
        calls.push({
          id: `nco_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          tool: parsed.tool,
          parameters: parsed.parameters || {},
          timestamp: Date.now()
        });
      }
    } catch (err) {
      console.warn('Failed to parse NCO tool call:', match[1], err);
    }
  }

  return calls;
}

// ============================================================================
// Tool Executor
// ============================================================================

const NCO_API_BASE = typeof window !== 'undefined'
  ? window.location.origin
  : 'http://localhost:6260';

export async function executeGeminiNCOTool(call: NCOToolCall): Promise<NCOToolResult> {
  const startTime = Date.now();
  const toolDef = GEMINI_NCO_TOOLS.find(t => t.name === call.tool);

  if (!toolDef) {
    return {
      callId: call.id,
      tool: call.tool,
      success: false,
      error: `Unknown NCO tool: ${call.tool}`,
      executionTime: Date.now() - startTime
    };
  }

  try {
    let url = `${NCO_API_BASE}${toolDef.endpoint}`;
    const options: RequestInit = {
      method: toolDef.method,
      headers: { 'Content-Type': 'application/json' }
    };

    // Handle URL template parameters and query strings
    if (toolDef.method === 'GET') {
      const queryParams = new URLSearchParams();

      for (const [key, value] of Object.entries(call.parameters)) {
        if (value === undefined || value === null) continue;

        // Replace URL template
        if (url.includes(`{${key}}`)) {
          url = url.replace(`{${key}}`, encodeURIComponent(String(value)));
        } else {
          // Add as query parameter
          if (Array.isArray(value)) {
            queryParams.append(key, value.join(','));
          } else {
            queryParams.append(key, String(value));
          }
        }
      }

      const queryString = queryParams.toString();
      if (queryString) {
        url += `?${queryString}`;
      }
    } else {
      // POST request - handle dynamic endpoint
      if (url.includes('{endpoint}') && call.parameters.endpoint) {
        url = `${NCO_API_BASE}${call.parameters.endpoint}`;
        const { endpoint, ...body } = call.parameters;
        options.body = JSON.stringify(body.body || body);
        options.method = (call.parameters.method as string) || 'POST';
      } else {
        options.body = JSON.stringify(call.parameters);
      }
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const errorText = await response.text();
      return {
        callId: call.id,
        tool: call.tool,
        success: false,
        error: `HTTP ${response.status}: ${errorText}`,
        executionTime: Date.now() - startTime
      };
    }

    const result = await response.json();

    return {
      callId: call.id,
      tool: call.tool,
      success: true,
      result,
      executionTime: Date.now() - startTime
    };
  } catch (error) {
    return {
      callId: call.id,
      tool: call.tool,
      success: false,
      error: error instanceof Error ? error.message : String(error),
      executionTime: Date.now() - startTime
    };
  }
}

export async function executeGeminiNCOTools(calls: NCOToolCall[]): Promise<NCOToolResult[]> {
  // Execute sequentially to maintain order
  const results: NCOToolResult[] = [];
  for (const call of calls) {
    const result = await executeGeminiNCOTool(call);
    results.push(result);
  }
  return results;
}

// ============================================================================
// Result Formatter
// ============================================================================

export function formatGeminiNCOToolResults(results: NCOToolResult[]): string {
  if (results.length === 0) return '';

  const formatted = results.map(r => {
    const status = r.success ? '✅' : '❌';
    const resultStr = r.success
      ? (typeof r.result === 'string' ? r.result : JSON.stringify(r.result, null, 2))
      : r.error;

    // Truncate long results
    const truncated = resultStr && resultStr.length > 3000
      ? resultStr.substring(0, 3000) + '\n... (truncated)'
      : resultStr;

    return `### ${status} ${r.tool} (${r.executionTime}ms)
\`\`\`json
${truncated}
\`\`\``;
  }).join('\n\n');

  return `\n[NCO Tool Results]\n${formatted}\n`;
}

// ============================================================================
// Enhanced Prompt Builder
// ============================================================================

export function buildGeminiPromptWithToolResults(
  originalPrompt: string,
  toolResults: NCOToolResult[]
): string {
  if (toolResults.length === 0) return originalPrompt;

  const formattedResults = formatGeminiNCOToolResults(toolResults);

  return `${originalPrompt}

---
${formattedResults}
---

위 도구 실행 결과를 참고하여 작업을 계속해주세요.`;
}

// ============================================================================
// Gemini Permissions for Orchestrator
// ============================================================================

export const GEMINI_ORCHESTRATOR_CONFIG = {
  id: 'gemini' as AIProvider,
  name: 'Gemini Pro (Supervisor)',
  role: 'supervisor' as const,
  capabilities: ['mcp', 'skill', 'file', 'search', 'api', 'chat'] as const,
  permissions: {
    canExecuteMCP: true,
    canExecuteSkills: true,
    canReadFiles: true,
    canWriteFiles: true,
    canExecuteTerminal: false,  // Supervisor는 터미널 직접 실행 불가 (Worker에게 위임)
    canDelegateToOthers: true,  // Supervisor이므로 위임 가능
    canSupervise: true,         // Supervisor이므로 감독 가능
    allowedMCPs: ['*'],
    allowedSkills: ['*'],
    allowedPaths: ['/mnt/d/NCO-Dashboard', '/opt/neural-cli-orchestrator']
  },
  specializations: [
    'task-coordination',
    'quality-review',
    'result-synthesis',
    'worker-management',
    'discussion-moderation'
  ]
};

// Types are already exported above with their interface definitions
