/**
 * Tool Auto-Trigger System
 *
 * AI 작업 시 자동으로 필요한 도구(MCP, Skill)를 감지하고 트리거하며,
 * 필요 시 자동 설치 기능을 제공합니다.
 */

import type { AIProvider } from './nco-client';

// =======================
// Types
// =======================

export interface ToolMatch {
  type: 'mcp' | 'skill';
  name: string;
  confidence: number; // 0-1
  reason: string;
}

export interface InstalledTool {
  type: 'mcp' | 'skill';
  name: string;
  enabled: boolean;
  version?: string;
}

export interface ToolTriggerResult {
  success: boolean;
  toolsUsed: string[];
  toolsInstalled: string[];
  errors: string[];
}

export interface ToolUsageRecord {
  tool_type: 'mcp' | 'skill';
  tool_name: string;
  ai_name: string;
  workspace_id: string;
  timestamp: string;
  task_id?: string;
}

// =======================
// Tool Pattern Matching
// =======================

/**
 * 프롬프트에서 필요한 도구를 감지하는 패턴
 */
const TOOL_PATTERNS: Array<{
  pattern: RegExp;
  tool: { type: 'mcp' | 'skill'; name: string };
  confidence: number;
}> = [
  // File operations - filesystem MCP
  { pattern: /파일|file|read|write|edit|create|delete|수정|생성|삭제|열기|저장/i, tool: { type: 'mcp', name: '@anthropic/mcp-filesystem' }, confidence: 0.8 },

  // Git operations - git MCP
  { pattern: /git|commit|push|pull|branch|merge|clone|깃|커밋|브랜치/i, tool: { type: 'mcp', name: '@anthropic/mcp-git' }, confidence: 0.9 },

  // Web/API operations - fetch MCP
  { pattern: /fetch|api|http|web|url|request|웹|요청|크롤링|스크래핑/i, tool: { type: 'mcp', name: '@anthropic/mcp-fetch' }, confidence: 0.8 },

  // Database operations - sqlite/postgres MCP
  { pattern: /database|db|sql|query|select|insert|update|데이터베이스|쿼리/i, tool: { type: 'mcp', name: '@anthropic/mcp-sqlite' }, confidence: 0.7 },

  // Docker operations
  { pattern: /docker|container|compose|image|도커|컨테이너/i, tool: { type: 'mcp', name: 'mcp-server-docker' }, confidence: 0.85 },

  // Puppeteer/Browser automation
  { pattern: /puppeteer|browser|automation|screenshot|스크린샷|브라우저|자동화/i, tool: { type: 'mcp', name: '@anthropic/mcp-puppeteer' }, confidence: 0.85 },

  // Security scanning - skill
  { pattern: /security|vulnerability|scan|보안|취약점|스캔/i, tool: { type: 'skill', name: 'nco-security-scanner' }, confidence: 0.8 },

  // Code analysis - skill
  { pattern: /analyze|lint|code review|분석|린트|코드 리뷰/i, tool: { type: 'skill', name: 'nco-code-analyzer' }, confidence: 0.75 },

  // Task management - skill
  { pattern: /task|todo|project|작업|할일|프로젝트/i, tool: { type: process.env.TODO || 'skill', name: 'nco-task-master' }, confidence: 0.7 },

  // Chat/Discussion - skill
  { pattern: /chat|discussion|대화|토론|논의/i, tool: { type: 'skill', name: 'nco-chat-system' }, confidence: 0.7 },

  // Memory/Context - MCP
  { pattern: /memory|remember|context|기억|컨텍스트|저장/i, tool: { type: 'mcp', name: '@anthropic/mcp-memory' }, confidence: 0.75 },

  // Terminal/Shell - skill
  { pattern: /terminal|shell|bash|command|터미널|셸|명령어/i, tool: { type: 'skill', name: 'nco-terminal-executor' }, confidence: 0.8 },
];

/**
 * 프롬프트에서 필요한 도구를 감지
 */
export function detectRequiredTools(prompt: string): ToolMatch[] {
  const matches: ToolMatch[] = [];
  const seen = new Set<string>();

  for (const { pattern, tool, confidence } of TOOL_PATTERNS) {
    if (pattern.test(prompt)) {
      const key = `${tool.type}:${tool.name}`;
      if (!seen.has(key)) {
        seen.add(key);
        matches.push({
          type: tool.type,
          name: tool.name,
          confidence,
          reason: `Pattern matched: ${pattern.source}`,
        });
      }
    }
  }

  // Sort by confidence
  return matches.sort((a, b) => b.confidence - a.confidence);
}

// =======================
// Tool Installation & Management
// =======================

class ToolAutoTrigger {
  private installedMCPs: Map<string, InstalledTool> = new Map();
  private installedSkills: Map<string, InstalledTool> = new Map();
  private usageHistory: ToolUsageRecord[] = [];

  constructor() {
    this.loadInstalledTools();
  }

  /**
   * 설치된 도구 목록 로드
   */
  private async loadInstalledTools(): Promise<void> {
    try {
      // Load MCPs
      const mcpResponse = await fetch('/api/mcps');
      if (mcpResponse.ok) {
        const mcps = await mcpResponse.json();
        for (const mcp of mcps) {
          if (mcp.installed) {
            this.installedMCPs.set(mcp.name, {
              type: 'mcp',
              name: mcp.name,
              enabled: mcp.enabled !== false,
              version: mcp.version,
            });
          }
        }
      }

      // Load Skills
      const skillsResponse = await fetch('/api/skills');
      if (skillsResponse.ok) {
        const data = await skillsResponse.json();
        for (const skill of data.skills || []) {
          this.installedSkills.set(skill.name, {
            type: 'skill',
            name: skill.name,
            enabled: skill.enabled !== false,
            version: skill.version,
          });
        }
      }
    } catch (error) {
      console.warn('[ToolAutoTrigger] Failed to load installed tools:', error);
    }
  }

  /**
   * 도구가 설치되어 있는지 확인
   */
  isToolInstalled(type: 'mcp' | 'skill', name: string): boolean {
    if (type === 'mcp') {
      return this.installedMCPs.has(name);
    }
    return this.installedSkills.has(name);
  }

  /**
   * MCP 자동 설치
   */
  async installMCP(name: string): Promise<boolean> {
    try {
      console.log(`[ToolAutoTrigger] Auto-installing MCP: ${name}`);

      const response = await fetch('/api/mcps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          path: '', // Empty path triggers npm install
        }),
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          this.installedMCPs.set(name, {
            type: 'mcp',
            name,
            enabled: true,
          });
          console.log(`[ToolAutoTrigger] MCP installed successfully: ${name}`);
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error(`[ToolAutoTrigger] Failed to install MCP ${name}:`, error);
      return false;
    }
  }

  /**
   * Skill 자동 설치 (마켓플레이스에서)
   */
  async installSkill(name: string): Promise<boolean> {
    try {
      console.log(`[ToolAutoTrigger] Auto-installing Skill: ${name}`);

      // Search for skill in marketplace
      const searchResponse = await fetch(`/api/skills/marketplace/search?q=${encodeURIComponent(name)}`);
      if (!searchResponse.ok) return false;

      const searchResult = await searchResponse.json();
      const skill = searchResult.results?.find((s: { name: string }) =>
        s.name.toLowerCase().includes(name.toLowerCase())
      );

      if (!skill) {
        console.warn(`[ToolAutoTrigger] Skill not found in marketplace: ${name}`);
        return false;
      }

      // Download/record skill
      const downloadResponse = await fetch('/api/skills/marketplace/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: skill.name,
          source: skill.source || 'local',
        }),
      });

      if (downloadResponse.ok) {
        this.installedSkills.set(name, {
          type: 'skill',
          name,
          enabled: true,
        });
        console.log(`[ToolAutoTrigger] Skill installed successfully: ${name}`);
        return true;
      }
      return false;
    } catch (error) {
      console.error(`[ToolAutoTrigger] Failed to install Skill ${name}:`, error);
      return false;
    }
  }

  /**
   * 도구 사용 기록
   */
  async trackToolUsage(
    toolType: 'mcp' | 'skill',
    toolName: string,
    aiName: string,
    taskId?: string
  ): Promise<void> {
    try {
      const record: ToolUsageRecord = {
        tool_type: toolType,
        tool_name: toolName,
        ai_name: aiName,
        workspace_id: 'nco-dashboard',
        timestamp: new Date().toISOString(),
        task_id: taskId,
      };

      // Record locally
      this.usageHistory.push(record);

      // Send to server
      await fetch('/api/tools/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      });

      console.log(`[ToolAutoTrigger] Tracked tool usage: ${toolType}/${toolName} by ${aiName}`);
    } catch (error) {
      console.warn('[ToolAutoTrigger] Failed to track tool usage:', error);
    }
  }

  /**
   * 작업 제출 전 도구 자동 준비
   * - 필요한 도구 감지
   * - 미설치 도구 자동 설치
   * - 도구 활성화 확인
   */
  async prepareToolsForTask(
    prompt: string,
    ai: AIProvider
  ): Promise<{
    detectedTools: ToolMatch[];
    installedTools: string[];
    enabledTools: string[];
    errors: string[];
  }> {
    const result = {
      detectedTools: [] as ToolMatch[],
      installedTools: [] as string[],
      enabledTools: [] as string[],
      errors: [] as string[],
    };

    // 1. 필요한 도구 감지
    result.detectedTools = detectRequiredTools(prompt);

    if (result.detectedTools.length === 0) {
      return result;
    }

    console.log(`[ToolAutoTrigger] Detected ${result.detectedTools.length} required tools for ${ai}`);

    // 2. 각 도구에 대해 설치 확인 및 자동 설치
    for (const tool of result.detectedTools) {
      const isInstalled = this.isToolInstalled(tool.type, tool.name);

      if (!isInstalled && tool.confidence >= 0.7) {
        // 자동 설치 시도 (confidence 70% 이상만)
        let installed = false;
        if (tool.type === 'mcp') {
          installed = await this.installMCP(tool.name);
        } else {
          installed = await this.installSkill(tool.name);
        }

        if (installed) {
          result.installedTools.push(`${tool.type}:${tool.name}`);
        } else {
          result.errors.push(`Failed to auto-install ${tool.type}: ${tool.name}`);
        }
      }

      // 설치 확인 후 활성화 목록에 추가
      if (this.isToolInstalled(tool.type, tool.name)) {
        result.enabledTools.push(`${tool.type}:${tool.name}`);
      }
    }

    return result;
  }

  /**
   * 작업 완료 후 도구 사용 자동 기록
   */
  async recordToolsUsedInTask(
    prompt: string,
    ai: AIProvider,
    taskId: string,
    response?: string
  ): Promise<void> {
    const detectedTools = detectRequiredTools(prompt);

    // 응답에서 실제 도구 사용 여부 확인 (간단한 휴리스틱)
    const responseIndicatesToolUse = response && (
      response.includes('file') ||
      response.includes('git') ||
      response.includes('executed') ||
      response.includes('created') ||
      response.includes('updated') ||
      response.includes('실행') ||
      response.includes('생성') ||
      response.includes('수정')
    );

    for (const tool of detectedTools) {
      // High confidence 또는 응답에서 도구 사용 흔적이 있으면 기록
      if (tool.confidence >= 0.8 || responseIndicatesToolUse) {
        await this.trackToolUsage(tool.type, tool.name, ai, taskId);
      }
    }
  }

  /**
   * 도구 사용 통계 가져오기
   */
  getUsageStats(): {
    totalUses: number;
    byType: Record<string, number>;
    byAI: Record<string, number>;
  } {
    const stats = {
      totalUses: this.usageHistory.length,
      byType: {} as Record<string, number>,
      byAI: {} as Record<string, number>,
    };

    for (const record of this.usageHistory) {
      stats.byType[record.tool_type] = (stats.byType[record.tool_type] || 0) + 1;
      stats.byAI[record.ai_name] = (stats.byAI[record.ai_name] || 0) + 1;
    }

    return stats;
  }

  /**
   * 설치된 도구 목록 새로고침
   */
  async refresh(): Promise<void> {
    this.installedMCPs.clear();
    this.installedSkills.clear();
    await this.loadInstalledTools();
  }
}

// Singleton instance
let toolAutoTriggerInstance: ToolAutoTrigger | null = null;

export function getToolAutoTrigger(): ToolAutoTrigger {
  if (!toolAutoTriggerInstance) {
    toolAutoTriggerInstance = new ToolAutoTrigger();
  }
  return toolAutoTriggerInstance;
}

// =======================
// Enhanced Task Submission with Tool Auto-Trigger
// =======================

export interface EnhancedTaskInput {
  ai: AIProvider;
  prompt: string;
  task_name?: string;
  metadata?: Record<string, unknown>;
  /** 도구 자동 트리거 활성화 (기본값: true) */
  autoTriggerTools?: boolean;
  /** 필요 시 도구 자동 설치 (기본값: true) */
  autoInstallTools?: boolean;
}

export interface EnhancedTaskResult {
  taskId: string;
  toolsDetected: ToolMatch[];
  toolsInstalled: string[];
  toolsUsed: string[];
  errors: string[];
}

/**
 * 도구 자동 트리거가 포함된 향상된 작업 제출 함수
 */
export async function submitTaskWithTools(
  input: EnhancedTaskInput,
  submitFn: (taskInput: { ai: AIProvider; prompt: string; task_name?: string; metadata?: Record<string, unknown> }) => Promise<{ taskId: string }>
): Promise<EnhancedTaskResult> {
  const trigger = getToolAutoTrigger();
  const result: EnhancedTaskResult = {
    taskId: '',
    toolsDetected: [],
    toolsInstalled: [],
    toolsUsed: [],
    errors: [],
  };

  // 1. 도구 자동 준비 (활성화된 경우)
  if (input.autoTriggerTools !== false) {
    const preparation = await trigger.prepareToolsForTask(input.prompt, input.ai);
    result.toolsDetected = preparation.detectedTools;
    result.toolsUsed = preparation.enabledTools;
    result.errors = preparation.errors;

    if (input.autoInstallTools !== false) {
      result.toolsInstalled = preparation.installedTools;
    }

    // 메타데이터에 도구 정보 추가
    input.metadata = {
      ...input.metadata,
      detectedTools: result.toolsDetected.map(t => `${t.type}:${t.name}`),
      toolsEnabled: result.toolsUsed,
    };
  }

  // 2. 작업 제출
  const taskResult = await submitFn({
    ai: input.ai,
    prompt: input.prompt,
    task_name: input.task_name,
    metadata: input.metadata,
  });

  result.taskId = taskResult.taskId;

  return result;
}
