#!/usr/bin/env npx ts-node
/**
 * NCO Aider Proxy - Aider에게 NCO 도구 접근 권한 제공
 *
 * 기능:
 * - NCO 도구 정의를 Aider 시스템 프롬프트에 주입
 * - Aider 응답에서 NCO 도구 호출 파싱 및 실행
 * - 도구 실행 결과를 Aider 컨텍스트에 피드백
 *
 * 사용법:
 *   npx ts-node scripts/nco-aider-proxy.ts --prompt "코드 리뷰 해줘"
 *   npx ts-node scripts/nco-aider-proxy.ts --interactive
 */

import { spawn, ChildProcess } from 'child_process';
import * as readline from 'readline';

// ============================================================================
// Configuration
// ============================================================================

const NCO_API_BASE = 'http://localhost:6260';
const AIDER_PATH = '/home/nova/.local/bin/aider';
const DEFAULT_MODEL = 'gemini/gemini-2.5-flash';

interface NCOTool {
  name: string;
  description: string;
  parameters: {
    name: string;
    type: string;
    required: boolean;
    description: string;
  }[];
  endpoint: string;
  method: 'GET' | 'POST';
}

// ============================================================================
// NCO Tools Definition
// ============================================================================

const NCO_TOOLS: NCOTool[] = [
  {
    name: 'nco_read_file',
    description: 'NCO를 통해 파일 내용 읽기',
    parameters: [
      { name: 'path', type: 'string', required: true, description: '파일 경로' }
    ],
    endpoint: '/api/file-tree/read',
    method: 'GET'
  },
  {
    name: 'nco_write_file',
    description: 'NCO를 통해 파일 쓰기',
    parameters: [
      { name: 'path', type: 'string', required: true, description: '파일 경로' },
      { name: 'content', type: 'string', required: true, description: '파일 내용' }
    ],
    endpoint: '/api/file-tree/write',
    method: 'POST'
  },
  {
    name: 'nco_search_content',
    description: '파일 내용에서 패턴 검색 (grep)',
    parameters: [
      { name: 'query', type: 'string', required: true, description: '검색 패턴 (정규식)' },
      { name: 'path', type: 'string', required: false, description: '검색 경로' }
    ],
    endpoint: '/api/file-tree/grep',
    method: 'GET'
  },
  {
    name: 'nco_search_files',
    description: '파일명 패턴으로 파일 검색 (glob)',
    parameters: [
      { name: 'pattern', type: 'string', required: true, description: 'glob 패턴' },
      { name: 'path', type: 'string', required: false, description: '검색 경로' }
    ],
    endpoint: '/api/file-tree/search',
    method: 'GET'
  },
  {
    name: 'nco_list_skills',
    description: '사용 가능한 NCO 스킬 목록 조회',
    parameters: [
      { name: 'category', type: 'string', required: false, description: '카테고리 필터' }
    ],
    endpoint: '/api/skills',
    method: 'GET'
  },
  {
    name: 'nco_get_skill',
    description: '특정 NCO 스킬의 내용 조회',
    parameters: [
      { name: 'skill', type: 'string', required: true, description: '스킬 이름' }
    ],
    endpoint: '/api/skills/{skill}/content',
    method: 'GET'
  },
  {
    name: 'nco_list_mcps',
    description: '설치된 MCP 서버 목록 조회',
    parameters: [],
    endpoint: '/api/mcps',
    method: 'GET'
  },
  {
    name: 'nco_execute_mcp',
    description: 'MCP 서버의 도구 실행',
    parameters: [
      { name: 'server', type: 'string', required: true, description: 'MCP 서버 이름' },
      { name: 'tool', type: 'string', required: true, description: '도구 이름' },
      { name: 'args', type: 'object', required: false, description: '도구 인자' }
    ],
    endpoint: '/api/mcps/execute',
    method: 'POST'
  },
  {
    name: 'nco_terminal',
    description: '터미널 명령어 실행',
    parameters: [
      { name: 'command', type: 'string', required: true, description: '실행할 명령어' },
      { name: 'cwd', type: 'string', required: false, description: '작업 디렉토리' },
      { name: 'timeout', type: 'number', required: false, description: '타임아웃 (ms)' }
    ],
    endpoint: '/api/terminal/execute',
    method: 'POST'
  },
  {
    name: 'nco_chat_send',
    description: '다른 NCO AI에게 메시지 전송',
    parameters: [
      { name: 'provider', type: 'string', required: true, description: 'AI 프로바이더 (gemini, claude-code, codex 등)' },
      { name: 'message', type: 'string', required: true, description: '메시지 내용' }
    ],
    endpoint: '/api/chat/send',
    method: 'POST'
  },
  {
    name: 'nco_parallel',
    description: '여러 AI에게 동시에 메시지 전송',
    parameters: [
      { name: 'providers', type: 'array', required: true, description: 'AI 프로바이더 배열' },
      { name: 'message', type: 'string', required: true, description: '메시지 내용' }
    ],
    endpoint: '/api/chat/parallel',
    method: 'POST'
  }
];

// ============================================================================
// NCO Tool System Prompt Generator
// ============================================================================

function generateNCOToolsSystemPrompt(): string {
  const toolDefinitions = NCO_TOOLS.map(tool => {
    const params = tool.parameters.map(p =>
      `    - ${p.name} (${p.type}${p.required ? ', required' : ''}): ${p.description}`
    ).join('\n');

    return `### ${tool.name}
${tool.description}
${params ? `Parameters:\n${params}` : 'No parameters'}`;
  }).join('\n\n');

  return `
## NCO 도구 시스템

당신은 NCO (Neural CLI Orchestrator) 시스템의 AI 에이전트입니다.
다음 NCO 도구들을 사용하여 작업을 수행할 수 있습니다.

### 도구 사용 방법

도구를 사용하려면 다음 형식으로 요청하세요:

\`\`\`nco-tool
{
  "tool": "도구이름",
  "parameters": {
    "param1": "value1",
    "param2": "value2"
  }
}
\`\`\`

### 사용 가능한 NCO 도구

${toolDefinitions}

### 도구 사용 예시

1. 파일 읽기:
\`\`\`nco-tool
{"tool": "nco_read_file", "parameters": {"path": "/mnt/d/NCO-Dashboard/src/App.tsx"}}
\`\`\`

2. 코드 검색:
\`\`\`nco-tool
{"tool": "nco_search_content", "parameters": {"query": "useState", "path": "/mnt/d/NCO-Dashboard/src"}}
\`\`\`

3. 스킬 조회:
\`\`\`nco-tool
{"tool": "nco_list_skills", "parameters": {"category": "development"}}
\`\`\`

4. 다른 AI에게 질문:
\`\`\`nco-tool
{"tool": "nco_chat_send", "parameters": {"provider": "gemini", "message": "이 코드를 리뷰해줘"}}
\`\`\`

### 주의사항

1. 도구 호출 결과는 [NCO Tool Result] 블록으로 반환됩니다.
2. 결과를 참고하여 다음 작업을 계속하세요.
3. 필요한 경우 여러 도구를 순차적으로 사용할 수 있습니다.
4. 한국어로 응답해주세요.
`;
}

// ============================================================================
// NCO Tool Executor
// ============================================================================

interface ToolCall {
  tool: string;
  parameters: Record<string, unknown>;
}

async function executeNCOTool(call: ToolCall): Promise<string> {
  const toolDef = NCO_TOOLS.find(t => t.name === call.tool);
  if (!toolDef) {
    return `Error: Unknown tool "${call.tool}"`;
  }

  try {
    let url = `${NCO_API_BASE}${toolDef.endpoint}`;
    let options: RequestInit = {
      method: toolDef.method,
      headers: { 'Content-Type': 'application/json' }
    };

    // Handle URL parameters for GET requests
    if (toolDef.method === 'GET') {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(call.parameters)) {
        if (value !== undefined && value !== null) {
          // Handle path template replacement
          if (url.includes(`{${key}}`)) {
            url = url.replace(`{${key}}`, encodeURIComponent(String(value)));
          } else {
            params.append(key, String(value));
          }
        }
      }
      const queryString = params.toString();
      if (queryString) {
        url += `?${queryString}`;
      }
    } else {
      // POST request
      options.body = JSON.stringify(call.parameters);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      return `Error: ${response.status} ${response.statusText}`;
    }

    const result = await response.json();
    return JSON.stringify(result, null, 2);
  } catch (error) {
    return `Error: ${error instanceof Error ? error.message : String(error)}`;
  }
}

function parseToolCalls(response: string): ToolCall[] {
  const toolCallPattern = /```nco-tool\s*([\s\S]*?)```/g;
  const calls: ToolCall[] = [];
  let match;

  while ((match = toolCallPattern.exec(response)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (parsed.tool) {
        calls.push({
          tool: parsed.tool,
          parameters: parsed.parameters || {}
        });
      }
    } catch {
      // Invalid JSON, skip
      console.error('Failed to parse tool call:', match[1]);
    }
  }

  return calls;
}

// ============================================================================
// Aider Process Manager
// ============================================================================

class AiderProxy {
  private aiderProcess: ChildProcess | null = null;
  private model: string;
  private systemPrompt: string;

  constructor(model: string = DEFAULT_MODEL) {
    this.model = model;
    this.systemPrompt = generateNCOToolsSystemPrompt();
  }

  async executeWithTools(prompt: string): Promise<string> {
    // Combine system prompt with user prompt
    const enhancedPrompt = `${this.systemPrompt}\n\n## 사용자 요청\n${prompt}`;

    // Run Aider
    const aiderResponse = await this.runAider(enhancedPrompt);

    // Parse tool calls from response
    const toolCalls = parseToolCalls(aiderResponse);

    if (toolCalls.length === 0) {
      return aiderResponse;
    }

    // Execute tool calls and collect results
    let toolResults = '\n\n[NCO Tool Results]\n';
    for (const call of toolCalls) {
      console.log(`\n📦 Executing NCO tool: ${call.tool}`);
      const result = await executeNCOTool(call);
      toolResults += `\n### ${call.tool}\n\`\`\`json\n${result}\n\`\`\`\n`;
    }

    // Feed results back to Aider for final response
    const followUpPrompt = `${aiderResponse}\n${toolResults}\n\n위 도구 실행 결과를 바탕으로 최종 응답을 작성해주세요.`;
    const finalResponse = await this.runAider(followUpPrompt);

    return `${aiderResponse}\n${toolResults}\n\n---\n[Final Response]\n${finalResponse}`;
  }

  private runAider(prompt: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const args = [
        '--model', this.model,
        '--yes-always',
        '--no-git',
        '--no-stream',
        '--no-pretty',
        '--no-show-model-warnings',
        '--no-auto-commits',
        '--message', prompt
      ];

      const aider = spawn(AIDER_PATH, args, {
        cwd: '/mnt/d/NCO-Dashboard',
        env: {
          ...process.env,
          FORCE_COLOR: '0',
          NO_COLOR: '1',
          TERM: 'dumb'
        }
      });

      let stdout = '';
      let stderr = '';

      aider.stdout?.on('data', (data) => {
        stdout += data.toString();
      });

      aider.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      aider.on('close', (code) => {
        if (code === 0 || stdout) {
          // Clean up Aider output (remove ANSI codes, metadata)
          const cleaned = this.cleanAiderOutput(stdout);
          resolve(cleaned);
        } else {
          reject(new Error(`Aider failed with code ${code}: ${stderr}`));
        }
      });

      aider.on('error', (err) => {
        reject(err);
      });
    });
  }

  private cleanAiderOutput(output: string): string {
    // Remove ANSI escape codes
    let cleaned = output.replace(/\x1b\[[0-9;]*m/g, '');

    // Remove Aider metadata lines
    cleaned = cleaned
      .split('\n')
      .filter(line => {
        const lower = line.toLowerCase();
        return !lower.includes('aider v') &&
               !lower.includes('main model:') &&
               !lower.includes('weak model:') &&
               !lower.includes('git repo:') &&
               !lower.includes('repo-map:') &&
               !lower.includes('use /help') &&
               !lower.startsWith('>');
      })
      .join('\n')
      .trim();

    return cleaned;
  }
}

// ============================================================================
// Interactive Mode
// ============================================================================

async function runInteractive() {
  const proxy = new AiderProxy();
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  console.log('🤖 NCO Aider Proxy - Interactive Mode');
  console.log('📦 NCO 도구 접근 권한이 활성화되었습니다.');
  console.log('Type "exit" to quit.\n');

  const askQuestion = () => {
    rl.question('You: ', async (input) => {
      if (input.toLowerCase() === 'exit') {
        console.log('Goodbye!');
        rl.close();
        return;
      }

      try {
        console.log('\n🔄 Processing...\n');
        const response = await proxy.executeWithTools(input);
        console.log(`\nAider: ${response}\n`);
      } catch (error) {
        console.error('Error:', error);
      }

      askQuestion();
    });
  };

  askQuestion();
}

// ============================================================================
// CLI Entry Point
// ============================================================================

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--interactive') || args.includes('-i')) {
    await runInteractive();
  } else if (args.includes('--prompt') || args.includes('-p')) {
    const promptIndex = args.findIndex(a => a === '--prompt' || a === '-p');
    const prompt = args[promptIndex + 1];

    if (!prompt) {
      console.error('Error: --prompt requires a value');
      process.exit(1);
    }

    const proxy = new AiderProxy();
    const response = await proxy.executeWithTools(prompt);
    console.log(response);
  } else {
    console.log(`
NCO Aider Proxy - Aider에게 NCO 도구 접근 권한 제공

Usage:
  npx ts-node scripts/nco-aider-proxy.ts --interactive     대화형 모드
  npx ts-node scripts/nco-aider-proxy.ts --prompt "질문"   단일 프롬프트 모드

Options:
  -i, --interactive   대화형 모드로 실행
  -p, --prompt        단일 프롬프트 실행

Examples:
  npx ts-node scripts/nco-aider-proxy.ts -i
  npx ts-node scripts/nco-aider-proxy.ts -p "src/App.tsx 파일을 분석해줘"
  npx ts-node scripts/nco-aider-proxy.ts -p "code-reviewer 스킬로 이 코드를 리뷰해줘"
`);
  }
}

main().catch(console.error);

export { AiderProxy, NCO_TOOLS, executeNCOTool, generateNCOToolsSystemPrompt };
