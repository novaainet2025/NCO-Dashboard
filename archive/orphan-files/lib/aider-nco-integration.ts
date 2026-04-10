/**
 * Aider NCO Integration - Aider에게 NCO 도구 접근 권한 제공
 *
 * 이 모듈은 Aider가 NCO의 모든 도구를 사용할 수 있도록 합니다:
 * - MCP 서버 실행
 * - NCO Skills 사용
 * - 파일 읽기/쓰기
 * - 터미널 명령 실행
 * - 다른 AI에게 작업 위임
 *
 * 사용법:
 * 1. System Prompt 주입: getAiderNCOSystemPrompt()
 * 2. 응답 파싱: parseAiderNCOToolCalls(response)
 * 3. 도구 실행: executeAiderNCOTools(toolCalls)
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
// NCO Tools Definition
// ============================================================================

export const AIDER_NCO_TOOLS: NCOToolDefinition[] = [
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

  // Terminal Operations
  {
    name: 'nco_terminal',
    description: '터미널 명령어 실행',
    category: 'terminal',
    parameters: [
      { name: 'command', type: 'string', required: true, description: '실행할 명령어' },
      { name: 'cwd', type: 'string', required: false, description: '작업 디렉토리', default: '/mnt/d/NCO-Dashboard' },
      { name: 'timeout', type: 'number', required: false, description: '타임아웃 (ms)', default: 30000 }
    ],
    endpoint: '/api/terminal/execute',
    method: 'POST'
  },

  // Chat Operations (다른 AI와 협업)
  {
    name: 'nco_chat_send',
    description: '다른 NCO AI에게 메시지 전송',
    category: 'chat',
    parameters: [
      { name: 'provider', type: 'string', required: true, description: 'AI 프로바이더 (gemini, claude-code, codex, ollama, copilot, cursor-agent)' },
      { name: 'message', type: 'string', required: true, description: '메시지 내용' }
    ],
    endpoint: '/api/chat/send',
    method: 'POST'
  },
  {
    name: 'nco_chat_parallel',
    description: '여러 AI에게 동시에 메시지 전송',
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

export function getAiderNCOSystemPrompt(): string {
  const toolDocs = AIDER_NCO_TOOLS.map(tool => {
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
# NCO (Neural CLI Orchestrator) 도구 시스템

당신은 NCO 시스템의 Aider AI 에이전트입니다.
다음 NCO 도구들을 사용하여 작업을 수행할 수 있습니다.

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

## 사용 예시

### 1. 파일 읽기
\`\`\`nco-tool
{"tool": "nco_read_file", "parameters": {"path": "/mnt/d/NCO-Dashboard/src/App.tsx"}}
\`\`\`

### 2. 코드 검색
\`\`\`nco-tool
{"tool": "nco_search_content", "parameters": {"query": "useState", "path": "/mnt/d/NCO-Dashboard/src"}}
\`\`\`

### 3. 스킬 사용
\`\`\`nco-tool
{"tool": "nco_execute_skill", "parameters": {"skill": "code-reviewer", "input": "이 코드를 리뷰해주세요"}}
\`\`\`

### 4. 다른 AI에게 질문
\`\`\`nco-tool
{"tool": "nco_chat_send", "parameters": {"provider": "gemini", "message": "이 아키텍처에 대해 어떻게 생각하세요?"}}
\`\`\`

### 5. MCP 도구 사용
\`\`\`nco-tool
{"tool": "nco_execute_mcp", "parameters": {"server": "filesystem", "tool": "read_file", "args": {"path": "/tmp/test.txt"}}}
\`\`\`

### 6. 터미널 명령 실행
\`\`\`nco-tool
{"tool": "nco_terminal", "parameters": {"command": "npm run lint", "cwd": "/mnt/d/NCO-Dashboard"}}
\`\`\`

## 주의사항

1. 도구 실행 결과는 [NCO Tool Result] 블록으로 반환됩니다.
2. 결과를 참고하여 다음 작업을 계속하세요.
3. 파일 수정 시에는 Aider의 내장 편집 기능과 NCO 도구를 상황에 맞게 선택하세요.
4. 복잡한 작업은 다른 AI에게 위임하거나 토론을 시작할 수 있습니다.
5. 한국어로 응답해주세요.
`;
}

// ============================================================================
// Tool Call Parser
// ============================================================================

export function parseAiderNCOToolCalls(response: string): NCOToolCall[] {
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

export async function executeAiderNCOTool(call: NCOToolCall): Promise<NCOToolResult> {
  const startTime = Date.now();
  const toolDef = AIDER_NCO_TOOLS.find(t => t.name === call.tool);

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

export async function executeAiderNCOTools(calls: NCOToolCall[]): Promise<NCOToolResult[]> {
  // Execute sequentially to maintain order
  const results: NCOToolResult[] = [];
  for (const call of calls) {
    const result = await executeAiderNCOTool(call);
    results.push(result);
  }
  return results;
}

// ============================================================================
// Result Formatter
// ============================================================================

export function formatAiderNCOToolResults(results: NCOToolResult[]): string {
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

export function buildAiderPromptWithToolResults(
  originalPrompt: string,
  toolResults: NCOToolResult[]
): string {
  if (toolResults.length === 0) return originalPrompt;

  const formattedResults = formatAiderNCOToolResults(toolResults);

  return `${originalPrompt}

---
${formattedResults}
---

위 도구 실행 결과를 참고하여 작업을 계속해주세요.`;
}

// ============================================================================
// Aider Permissions for Orchestrator
// ============================================================================

export const AIDER_ORCHESTRATOR_CONFIG = {
  id: 'aider' as AIProvider,
  name: 'Aider (Refactoring Specialist)',
  role: 'worker' as const,
  capabilities: ['mcp', 'skill', 'file', 'terminal', 'search', 'api'] as const,
  permissions: {
    canExecuteMCP: true,
    canExecuteSkills: true,
    canReadFiles: true,
    canWriteFiles: true,
    canExecuteTerminal: true,
    canDelegateToOthers: false,  // Worker이므로 위임 불가
    canSupervise: false,
    allowedMCPs: ['*'],
    allowedSkills: ['*'],
    allowedPaths: ['/mnt/d/NCO-Dashboard', '/opt/neural-cli-orchestrator']
  },
  specializations: [
    'multi-file-refactoring',
    'type-migration',
    'api-version-upgrade',
    'legacy-code-modernization',
    'consistent-style-application'
  ]
};

// Types are already exported above with their interface definitions
