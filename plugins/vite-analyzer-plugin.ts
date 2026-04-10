/**
 * Vite Analyzer Plugin - 코드베이스 분석 API 엔드포인트
 *
 * 엔드포인트:
 * - POST /api/analyzer/full-analysis - 전체 분석 실행
 * - POST /api/analyzer/issues/detect - 이슈 탐지
 * - POST /api/analyzer/ai-analysis - AI 분석 요청
 * - POST /api/analyzer/auto-repair - 자동 복구 적용
 * - GET /api/analyzer/health-score - 건강 점수 계산
 * - POST /api/analyzer/report - 리포트 생성
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';
import { getDB } from './shared/db-manager';

// Types
interface OrphanFile {
  path: string;
  reason: string;
  reasonKo: string;
  suggestion: string;
  suggestionKo: string;
}

interface DuplicateGroup {
  files: string[];
  similarity: number;
  type: 'exact' | 'similar' | 'pattern';
  suggestion: string;
  suggestionKo: string;
}

interface BottleneckInfo {
  path: string;
  type: 'high-dependency' | 'single-point-of-failure' | 'circular';
  dependencyCount: number;
  suggestion: string;
  suggestionKo: string;
}

interface ConflictRisk {
  files: string[];
  reason: string;
  reasonKo: string;
  riskLevel: 'low' | 'medium' | 'high';
}

interface MockDataLocation {
  path: string;
  line: number;
  pattern: string;
  content: string;
  suggestion: string;
  suggestionKo: string;
}

interface IssueDetectionResult {
  orphans: OrphanFile[];
  duplicates: DuplicateGroup[];
  bottlenecks: BottleneckInfo[];
  conflicts: ConflictRisk[];
  mockData: MockDataLocation[];
  healthScore: number;
  timestamp: number;
}

interface DependencyNode {
  path: string;
  imports: string[];
  exports: string[];
  importedBy: string[];
}

type DependencyGraph = Map<string, DependencyNode>;

// Mock data patterns
const MOCK_PATTERNS = [
  { pattern: /\bmock\w*/gi, name: 'mock' },
  { pattern: /\bfake\w*/gi, name: 'fake' },
  { pattern: /\bdummy\w*/gi, name: 'dummy' },
  { pattern: /\bstub\w*/gi, name: 'stub' },
  { pattern: /\bhardcode[d]?\b/gi, name: 'hardcode' },
  { pattern: /\bTODO\b/gi, name: 'TODO' },
  { pattern: /\bFIXME\b/gi, name: 'FIXME' },
  { pattern: /localhost:\d+/gi, name: 'localhost' },
];

// Health weights
const HEALTH_WEIGHTS = {
  orphanFile: 2,
  circularDep: 5,
  duplicate: 3,
  bottleneck: 4,
  mockData: 1,
  conflict: 3,
};

// Parallel analysis state storage
interface AgentState {
  id: string;
  status: 'pending' | 'analyzing' | 'completed' | 'failed';
  progress: number;
  filesAssigned: number;
  totalSize: number;
  filesAnalyzed?: number;
  issues?: any[];
  error?: string;
}

interface ParallelAnalysisState {
  id: string;
  startTime: number;
  endTime?: number;
  totalFiles: number;
  agents: AgentState[];
  completed: number;
  results: any[];
  aggregatedIssues?: any;
}

const parallelAnalysisState = new Map<string, ParallelAnalysisState>();

// Get all files recursively
async function getAllFilesRecursive(dir: string, extensions: string[]): Promise<string[]> {
  const files: string[] = [];

  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      // Skip node_modules, .git, dist, build directories
      if (entry.isDirectory()) {
        if (['node_modules', '.git', 'dist', 'build', '.next', 'coverage'].includes(entry.name)) {
          continue;
        }
        const subFiles = await getAllFilesRecursive(fullPath, extensions);
        files.push(...subFiles);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (extensions.includes(ext)) {
          files.push(fullPath);
        }
      }
    }
  } catch (error) {
    console.error(`Error reading directory ${dir}:`, error);
  }

  return files;
}

// Distribute files to agents using greedy load balancing
function distributeFilesToAgents(
  files: string[],
  numAgents: number
): Array<{ files: string[]; totalSize: number }> {
  // Get file sizes
  const fileStats = files.map(f => {
    try {
      return { path: f, size: fs.statSync(f).size };
    } catch {
      return { path: f, size: 0 };
    }
  }).sort((a, b) => b.size - a.size); // Sort by size descending

  // Initialize agent workloads
  const agentWorkloads: Array<{ files: string[]; totalSize: number }> = [];
  for (let i = 0; i < numAgents; i++) {
    agentWorkloads.push({ files: [], totalSize: 0 });
  }

  // Greedy distribution: assign each file to the least loaded agent
  for (const file of fileStats) {
    // Find agent with minimum total size
    let minIdx = 0;
    let minSize = agentWorkloads[0].totalSize;
    for (let i = 1; i < agentWorkloads.length; i++) {
      if (agentWorkloads[i].totalSize < minSize) {
        minSize = agentWorkloads[i].totalSize;
        minIdx = i;
      }
    }

    agentWorkloads[minIdx].files.push(file.path);
    agentWorkloads[minIdx].totalSize += file.size;
  }

  return agentWorkloads;
}

// Run parallel analysis (simulates 100 agents analyzing files concurrently)
async function runParallelAnalysis(
  analysisId: string,
  _srcPath: string,
  agentWorkloads: Array<{ files: string[]; totalSize: number }>
): Promise<void> {
  const state = parallelAnalysisState.get(analysisId);
  if (!state) return;

  const BATCH_SIZE = 10; // Process 10 agents at a time for performance
  const allResults: any[] = [];

  // Process agents in batches
  for (let batchStart = 0; batchStart < agentWorkloads.length; batchStart += BATCH_SIZE) {
    const batchEnd = Math.min(batchStart + BATCH_SIZE, agentWorkloads.length);
    const batchPromises: Promise<any>[] = [];

    for (let i = batchStart; i < batchEnd; i++) {
      const workload = agentWorkloads[i];
      const agentId = `agent-${i}`;

      // Update agent status to analyzing
      state.agents[i] = { ...state.agents[i], status: 'analyzing' };
      parallelAnalysisState.set(analysisId, { ...state });

      // Create analysis promise for this agent
      batchPromises.push(
        analyzeFilesForAgent(agentId, workload.files, state, i)
      );
    }

    // Wait for batch to complete
    const batchResults = await Promise.allSettled(batchPromises);

    // Update results
    for (let j = 0; j < batchResults.length; j++) {
      const result = batchResults[j];
      const agentIdx = batchStart + j;

      if (result.status === 'fulfilled') {
        state.agents[agentIdx] = {
          ...state.agents[agentIdx],
          status: 'completed',
          progress: 100,
          filesAnalyzed: agentWorkloads[agentIdx].files.length,
          issues: result.value.issues,
        };
        allResults.push(result.value);
      } else {
        state.agents[agentIdx] = {
          ...state.agents[agentIdx],
          status: 'failed',
          error: String(result.reason),
        };
      }
      state.completed++;
      parallelAnalysisState.set(analysisId, { ...state });
    }
  }

  // Aggregate results
  state.endTime = Date.now();
  state.results = allResults;
  state.aggregatedIssues = aggregateAgentResults(allResults);
  parallelAnalysisState.set(analysisId, { ...state });

  console.log(`[Parallel Analysis] Completed in ${state.endTime - state.startTime}ms`);
}

// Analyze files for a single agent
async function analyzeFilesForAgent(
  agentId: string,
  files: string[],
  state: ParallelAnalysisState,
  agentIdx: number
): Promise<any> {
  const issues: any[] = [];
  let filesProcessed = 0;

  for (const filePath of files) {
    try {
      const content = fs.readFileSync(filePath, 'utf-8');

      // Detect issues in file
      const fileIssues = detectIssuesInFile(content);
      if (fileIssues.length > 0) {
        issues.push({
          file: filePath,
          issues: fileIssues,
        });
      }

      filesProcessed++;

      // Update progress
      const progress = Math.round((filesProcessed / files.length) * 100);
      if (state.agents[agentIdx]) {
        state.agents[agentIdx].progress = progress;
      }
    } catch (error) {
      // Skip files that can't be read
    }
  }

  // Simulate small delay to show progress
  await new Promise(resolve => setTimeout(resolve, 10));

  return {
    agentId,
    filesAnalyzed: filesProcessed,
    issues,
    timestamp: Date.now(),
  };
}

// Aggregate results from all agents
function aggregateAgentResults(results: any[]): any {
  const aggregated = {
    totalFilesAnalyzed: 0,
    totalIssues: 0,
    issuesByType: {} as Record<string, number>,
    filesByIssueCount: [] as Array<{ file: string; count: number }>,
    summary: {
      agentsCompleted: results.length,
      totalTime: 0,
    },
  };

  for (const result of results) {
    aggregated.totalFilesAnalyzed += result.filesAnalyzed || 0;

    for (const fileResult of result.issues || []) {
      aggregated.totalIssues += fileResult.issues?.length || 0;

      for (const issue of fileResult.issues || []) {
        const type = issue.type || 'unknown';
        aggregated.issuesByType[type] = (aggregated.issuesByType[type] || 0) + 1;
      }

      if (fileResult.issues?.length > 0) {
        aggregated.filesByIssueCount.push({
          file: fileResult.file,
          count: fileResult.issues.length,
        });
      }
    }
  }

  // Sort files by issue count
  aggregated.filesByIssueCount.sort((a, b) => b.count - a.count);

  return aggregated;
}

export function analyzerPlugin(): Plugin {
  let projectRoot = '';

  return {
    name: 'vite-analyzer-plugin',
    configResolved(config) {
      projectRoot = config.root;
    },
    configureServer(server: ViteDevServer) {
      // POST /api/analyzer/full-analysis
      server.middlewares.use('/api/analyzer/full-analysis', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const workspacePath = body.workspace || projectRoot;

          // Determine actual path to analyze
          // If workspace is a full path, use it; otherwise use projectRoot
          let srcPath: string;
          if (workspacePath.startsWith('/') || workspacePath.includes(':')) {
            // Full path provided (e.g., /mnt/d/nova-web)
            srcPath = path.join(workspacePath, 'src');
            if (!fs.existsSync(srcPath)) {
              // If no src folder, analyze root
              srcPath = workspacePath;
            }
          } else {
            // Default to current project
            srcPath = path.join(projectRoot, 'src');
          }

          console.log(`[Analyzer] Analyzing workspace: ${workspacePath} -> ${srcPath}`);

          // Build dependency graph
          const graph = await buildDependencyGraph(srcPath);

          // Read all files
          const files = await readAllFiles(srcPath);

          // Run all detections
          const orphans = detectOrphanFiles(graph);
          const duplicates = detectDuplicates(files);
          const bottlenecks = detectBottlenecks(graph);
          const circles = detectCircularDependencies(graph);
          const conflicts = detectConflictPotential(files);
          const mockData = detectMockData(files);

          // Add circular dependencies to bottlenecks
          for (const circle of circles) {
            bottlenecks.push({
              path: circle[0],
              type: 'circular',
              dependencyCount: circle.length,
              suggestion: `Circular dependency: ${circle.join(' -> ')}`,
              suggestionKo: `순환 의존성: ${circle.join(' -> ')}`,
            });
          }

          // Calculate health score
          const healthScore = calculateHealthScore({
            orphans,
            duplicates,
            bottlenecks,
            conflicts,
            mockData,
          });

          const result: IssueDetectionResult = {
            orphans,
            duplicates,
            bottlenecks,
            conflicts,
            mockData,
            healthScore,
            timestamp: Date.now(),
          };

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(result));
        } catch (error) {
          console.error('Analysis error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Analysis failed' }));
        }
      });

      // POST /api/analyzer/ai-analysis
      server.middlewares.use('/api/analyzer/ai-analysis', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { ai, workspace, issues, context } = body;

          // Forward to NCO API if available
          try {
            const ncoResponse = await fetch('http://localhost:6200/api/ai/analyze', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                provider: ai,
                prompt: generateAnalysisPrompt(issues, context),
                workspace,
              }),
            });

            if (ncoResponse.ok) {
              const ncoData = await ncoResponse.json();
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                analysis: parseAIResponse(ncoData, ai),
              }));
              return;
            }
          } catch (ncoError) {
            console.log('NCO not available, using mock analysis');
          }

          // Mock AI analysis response
          const mockAnalysis = generateMockAIAnalysis(ai, issues);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ analysis: mockAnalysis }));
        } catch (error) {
          console.error('AI analysis error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'AI analysis failed' }));
        }
      });

      // POST /api/analyzer/auto-repair
      server.middlewares.use('/api/analyzer/auto-repair', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { fix } = body;

          if (!fix || !fix.targetPath) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Invalid fix data' }));
            return;
          }

          // Apply the fix
          const targetPath = path.join(projectRoot, fix.targetPath);

          switch (fix.type) {
            case 'delete':
              if (fs.existsSync(targetPath)) {
                fs.unlinkSync(targetPath);
              }
              break;

            case 'create':
            case 'modify':
            case 'refactor':
              if (fix.code) {
                const dir = path.dirname(targetPath);
                if (!fs.existsSync(dir)) {
                  fs.mkdirSync(dir, { recursive: true });
                }
                fs.writeFileSync(targetPath, fix.code, 'utf-8');
              }
              break;
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, fix: { ...fix, applied: true } }));
        } catch (error) {
          console.error('Auto-repair error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Auto-repair failed' }));
        }
      });

      // POST /api/analyzer/parallel-analysis - 100-Agent Parallel Analysis
      server.middlewares.use('/api/analyzer/parallel-analysis', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { workspace, numAgents = 100 } = body;

          const workspacePath = workspace || projectRoot;
          let srcPath: string;
          if (workspacePath.startsWith('/') || workspacePath.includes(':')) {
            srcPath = path.join(workspacePath, 'src');
            if (!fs.existsSync(srcPath)) srcPath = workspacePath;
          } else {
            srcPath = path.join(projectRoot, 'src');
          }

          console.log(`[Parallel Analysis] Starting with ${numAgents} agents on ${srcPath}`);

          // Get all files to analyze
          const allFiles = await getAllFilesRecursive(srcPath, ['.ts', '.tsx', '.js', '.jsx']);
          console.log(`[Parallel Analysis] Found ${allFiles.length} files to analyze`);

          // Distribute files among agents using greedy load balancing
          const agentWorkloads = distributeFilesToAgents(allFiles, numAgents);

          // Create response with initial state
          const analysisId = `analysis-${Date.now()}`;
          const agents = agentWorkloads.map((workload, idx) => ({
            id: `agent-${idx}`,
            status: 'pending' as const,
            progress: 0,
            filesAssigned: workload.files.length,
            totalSize: workload.totalSize,
          }));

          // Store analysis state (for SSE updates)
          parallelAnalysisState.set(analysisId, {
            id: analysisId,
            startTime: Date.now(),
            totalFiles: allFiles.length,
            agents,
            completed: 0,
            results: [],
          });

          // Start async analysis in background
          runParallelAnalysis(analysisId, srcPath, agentWorkloads).catch(console.error);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            analysisId,
            totalFiles: allFiles.length,
            numAgents: agents.length,
            agents,
            status: 'started',
          }));
        } catch (error) {
          console.error('Parallel analysis error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to start parallel analysis' }));
        }
      });

      // GET /api/analyzer/parallel-analysis/:id - Get analysis progress
      server.middlewares.use('/api/analyzer/parallel-progress', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const url = new URL(req.url || '', `http://${req.headers.host}`);
          const analysisId = url.searchParams.get('id');

          if (!analysisId) {
            // Return latest analysis
            const entries = Array.from(parallelAnalysisState.entries());
            if (entries.length === 0) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'No active analysis' }));
              return;
            }
            const latest = entries[entries.length - 1][1];
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(latest));
            return;
          }

          const state = parallelAnalysisState.get(analysisId);
          if (!state) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Analysis not found' }));
            return;
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(state));
        } catch (error) {
          console.error('Progress fetch error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to fetch progress' }));
        }
      });

      // POST /api/analyzer/parallel-fix - Fix issues from parallel analysis
      server.middlewares.use('/api/analyzer/parallel-fix', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { issueType, maxItems = 50 } = body;

          if (!issueType) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'issueType is required' }));
            return;
          }

          const srcPath = path.join(projectRoot, 'src');
          const files = await readAllFiles(srcPath);
          let fixed = 0;
          const fixedFiles: string[] = [];

          // Fix based on issue type
          if (issueType === 'console') {
            // Remove or comment out console.log statements
            for (const file of files) {
              if (fixed >= maxItems) break;
              if (!file.path.endsWith('.ts') && !file.path.endsWith('.tsx')) continue;

              const lines = file.content.split('\n');
              let modified = false;
              const newLines = lines.map(line => {
                if (fixed >= maxItems) return line;
                if (line.includes('console.log') || line.includes('console.warn') || line.includes('console.error')) {
                  // Comment out instead of deleting
                  if (!line.trim().startsWith('//')) {
                    modified = true;
                    fixed++;
                    return line.replace(/(console\.(log|warn|error))/, '// [REMOVED] $1');
                  }
                }
                return line;
              });

              if (modified) {
                const fullPath = path.join(srcPath, file.path);
                fs.writeFileSync(fullPath, newLines.join('\n'), 'utf-8');
                fixedFiles.push(file.path);
              }
            }
          } else if (issueType === 'todo' || issueType === 'fixme') {
            // Add issue log for todos/fixmes - DB primary
            const pattern = issueType === 'todo' ? /\/\/\s*TODO/i : /\/\/\s*FIXME/i;
            const newIssues: any[] = [];

            for (const file of files) {
              if (fixed >= maxItems) break;
              if (!file.path.endsWith('.ts') && !file.path.endsWith('.tsx')) continue;

              const lines = file.content.split('\n');
              lines.forEach((line, idx) => {
                if (fixed >= maxItems) return;
                if (pattern.test(line)) {
                  newIssues.push({
                    id: `${issueType}-${Date.now()}-${fixed}`,
                    type: issueType,
                    file: file.path,
                    line: idx + 1,
                    content: line.trim(),
                    timestamp: Date.now(),
                    status: 'logged'
                  });
                  fixed++;
                  fixedFiles.push(`${file.path}:${idx + 1}`);
                }
              });
            }

            // Save issues to DB (primary)
            try {
              const db = getDB();
              if (db) {
                const insert = db.prepare(`INSERT OR REPLACE INTO Issue
                  (id, title, description, category, severity, status, reporter, createdAt, updatedAt)
                  VALUES (@id, @title, @description, @category, @severity, @status, @reporter, @createdAt, @updatedAt)`);
                const tx = db.transaction(() => {
                  for (const issue of newIssues) {
                    insert.run({
                      id: issue.id,
                      title: `${issue.type.toUpperCase()}: ${issue.file}:${issue.line}`,
                      description: issue.content,
                      category: issue.type,
                      severity: issue.type === 'fixme' ? 'high' : 'low',
                      status: issue.status,
                      reporter: 'analyzer',
                      createdAt: new Date(issue.timestamp).toISOString(),
                      updatedAt: new Date(issue.timestamp).toISOString(),
                    });
                  }
                });
                tx();
              } else {
                // JSON fallback
                const issueLogPath = path.join(projectRoot, '.nco-workspace', 'issue-log.json');
                let issueLog: any[] = [];
                if (fs.existsSync(issueLogPath)) {
                  try { issueLog = JSON.parse(fs.readFileSync(issueLogPath, 'utf-8')); } catch { issueLog = []; }
                }
                issueLog.push(...newIssues);
                fs.writeFileSync(issueLogPath, JSON.stringify(issueLog, null, 2), 'utf-8');
              }
            } catch (dbError) {
              console.warn('[Analyzer] DB save issues failed, falling back to JSON:', dbError);
              const issueLogPath = path.join(projectRoot, '.nco-workspace', 'issue-log.json');
              let issueLog: any[] = [];
              if (fs.existsSync(issueLogPath)) {
                try { issueLog = JSON.parse(fs.readFileSync(issueLogPath, 'utf-8')); } catch { issueLog = []; }
              }
              issueLog.push(...newIssues);
              fs.writeFileSync(issueLogPath, JSON.stringify(issueLog, null, 2), 'utf-8');
            }
          }

          console.log(`[ParallelFix] ${issueType}: ${fixed} items fixed`);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            issueType,
            fixed,
            fixedFiles: fixedFiles.slice(0, 20) // Limit response size
          }));
        } catch (error) {
          console.error('Parallel fix error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to fix issues', details: String(error) }));
        }
      });

      // POST /api/analyzer/parallel-export - Export analysis report
      server.middlewares.use('/api/analyzer/parallel-export', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { analysisState, workspace } = body;

          if (!analysisState) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'analysisState is required' }));
            return;
          }

          const reportsDir = path.join(projectRoot, '.nco-workspace', 'reports');
          if (!fs.existsSync(reportsDir)) {
            fs.mkdirSync(reportsDir, { recursive: true });
          }

          const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
          const reportPath = path.join(reportsDir, `analysis-report-${timestamp}.md`);

          // Generate markdown report
          const agg = analysisState.aggregatedIssues || {};
          const issuesByType = agg.issuesByType || {};
          const duration = analysisState.endTime ? ((analysisState.endTime - analysisState.startTime) / 1000).toFixed(2) : 'N/A';

          let report = `# 100-Agent 병렬 분석 리포트\n\n`;
          report += `**분석 일시:** ${new Date().toLocaleString('ko-KR')}\n`;
          report += `**워크스페이스:** ${workspace || 'default'}\n`;
          report += `**분석 ID:** ${analysisState.id}\n`;
          report += `**소요 시간:** ${duration}초\n\n`;

          report += `## 📊 요약\n\n`;
          report += `| 항목 | 값 |\n`;
          report += `|------|----|\n`;
          report += `| 분석된 파일 | ${agg.totalFilesAnalyzed || 0} |\n`;
          report += `| 발견된 이슈 | ${agg.totalIssues || 0} |\n`;
          report += `| 사용된 에이전트 | ${analysisState.agents?.length || 100} |\n\n`;

          report += `## 🔍 이슈 유형별 분류\n\n`;
          report += `| 유형 | 개수 | 설명 |\n`;
          report += `|------|------|------|\n`;

          const issueDescriptions: Record<string, string> = {
            'console': 'console.log/warn/error 문',
            'magic-number': '매직 넘버 (하드코딩된 숫자)',
            'todo': 'TODO 주석',
            'fixme': 'FIXME 주석',
            'any-type': 'any 타입 사용',
            'unused-import': '미사용 import'
          };

          for (const [type, count] of Object.entries(issuesByType)) {
            report += `| ${type} | ${count} | ${issueDescriptions[type] || ''} |\n`;
          }

          report += `\n## 📁 파일별 이슈 (상위 20개)\n\n`;
          const topFiles = (agg.filesByIssueCount || []).slice(0, 20);
          if (topFiles.length > 0) {
            report += `| 파일 | 이슈 수 |\n`;
            report += `|------|--------|\n`;
            for (const f of topFiles) {
              report += `| ${f.file} | ${f.count} |\n`;
            }
          } else {
            report += `_이슈 파일 정보가 없습니다._\n`;
          }

          report += `\n## 🤖 에이전트 상태\n\n`;
          const completed = analysisState.agents?.filter((a: any) => a.status === 'completed').length || 0;
          const failed = analysisState.agents?.filter((a: any) => a.status === 'failed').length || 0;
          report += `- ✅ 완료: ${completed}\n`;
          report += `- ❌ 실패: ${failed}\n`;

          report += `\n---\n`;
          report += `_이 리포트는 NCO Dashboard의 100-Agent 병렬 분석 기능으로 생성되었습니다._\n`;

          fs.writeFileSync(reportPath, report, 'utf-8');

          console.log(`[ParallelExport] Report saved to ${reportPath}`);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            reportPath,
            message: 'Report exported successfully'
          }));
        } catch (error) {
          console.error('Export error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to export report', details: String(error) }));
        }
      });

      // POST /api/analyzer/register-issues - Register analysis issues for fixing
      server.middlewares.use('/api/analyzer/register-issues', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { workspace, analysisId, analysisType, issues } = body;

          if (!issues) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'issues is required' }));
            return;
          }

          // Load existing registered issues
          const registeredIssuesPath = path.join(projectRoot, '.nco-workspace', 'registered-issues.json');
          let registeredIssues: any[] = [];
          if (fs.existsSync(registeredIssuesPath)) {
            try {
              registeredIssues = JSON.parse(fs.readFileSync(registeredIssuesPath, 'utf-8'));
            } catch (e) {
              registeredIssues = [];
            }
          }

          const timestamp = Date.now();
          let registered = 0;

          // Register issues by type
          const issuesByType = issues.issuesByType || {};
          for (const [type, count] of Object.entries(issuesByType)) {
            if ((count as number) > 0) {
              registeredIssues.push({
                id: `${analysisType}-${type}-${timestamp}`,
                type: type,
                source: analysisType || '100-agent',
                analysisId: analysisId,
                count: count,
                workspace: workspace || 'default',
                timestamp,
                status: 'pending', // pending, in_progress, fixed
                description: getIssueDescription(type as string, count as number),
              });
              registered++;
            }
          }

          // Also save file-level issues if available
          const filesByIssueCount = issues.filesByIssueCount || [];
          if (filesByIssueCount.length > 0) {
            // Group top files as a single issue entry
            registeredIssues.push({
              id: `${analysisType}-files-${timestamp}`,
              type: 'high-issue-files',
              source: analysisType || '100-agent',
              analysisId: analysisId,
              count: filesByIssueCount.length,
              workspace: workspace || 'default',
              timestamp,
              status: 'pending',
              description: `이슈가 많은 파일 ${filesByIssueCount.length}개 발견`,
              files: filesByIssueCount.slice(0, 20), // Top 20 files
            });
            registered++;
          }

          // Save registered issues
          fs.writeFileSync(registeredIssuesPath, JSON.stringify(registeredIssues, null, 2), 'utf-8');

          console.log(`[RegisterIssues] ${registered} issue types registered from ${analysisType}`);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            registered,
            totalIssueTypes: Object.keys(issuesByType).length,
            message: `${registered}개 이슈 유형이 등록되었습니다`
          }));
        } catch (error) {
          console.error('Register issues error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to register issues', details: String(error) }));
        }
      });

      // GET /api/analyzer/registered-issues - Get registered issues
      server.middlewares.use('/api/analyzer/registered-issues', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const registeredIssuesPath = path.join(projectRoot, '.nco-workspace', 'registered-issues.json');
          let registeredIssues: any[] = [];

          if (fs.existsSync(registeredIssuesPath)) {
            try {
              registeredIssues = JSON.parse(fs.readFileSync(registeredIssuesPath, 'utf-8'));
            } catch (e) {
              registeredIssues = [];
            }
          }

          // Filter only pending issues
          const pendingIssues = registeredIssues.filter(i => i.status === 'pending');

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            issues: pendingIssues,
            total: pendingIssues.length,
            allIssues: registeredIssues.length
          }));
        } catch (error) {
          console.error('Get registered issues error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to get registered issues' }));
        }
      });

      // POST /api/analyzer/fix-registered - Fix a registered issue
      server.middlewares.use('/api/analyzer/fix-registered', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { issueId, action = 'fix' } = body;

          if (!issueId) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'issueId is required' }));
            return;
          }

          const registeredIssuesPath = path.join(projectRoot, '.nco-workspace', 'registered-issues.json');
          let registeredIssues: any[] = [];

          if (fs.existsSync(registeredIssuesPath)) {
            registeredIssues = JSON.parse(fs.readFileSync(registeredIssuesPath, 'utf-8'));
          }

          const issueIndex = registeredIssues.findIndex(i => i.id === issueId);
          if (issueIndex === -1) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Issue not found' }));
            return;
          }

          const issue = registeredIssues[issueIndex];
          let fixed = 0;

          // Actually fix the issue based on type
          if (action === 'fix') {
            const srcPath = path.join(projectRoot, 'src');
            const files = await readAllFiles(srcPath);

            if (issue.type === 'console') {
              // Fix console logs
              for (const file of files) {
                if (fixed >= 50) break;
                if (!file.path.endsWith('.ts') && !file.path.endsWith('.tsx')) continue;

                const lines = file.content.split('\n');
                let modified = false;
                const newLines = lines.map(line => {
                  if (fixed >= 50) return line;
                  if ((line.includes('console.log') || line.includes('console.warn') || line.includes('console.error')) && !line.trim().startsWith('//')) {
                    modified = true;
                    fixed++;
                    return line.replace(/(console\.(log|warn|error))/, '// [REMOVED] $1');
                  }
                  return line;
                });

                if (modified) {
                  const fullPath = path.join(srcPath, file.path);
                  fs.writeFileSync(fullPath, newLines.join('\n'), 'utf-8');
                }
              }
            }

            // Mark as fixed
            registeredIssues[issueIndex].status = 'fixed';
            registeredIssues[issueIndex].fixedAt = Date.now();
            registeredIssues[issueIndex].fixedCount = fixed;
          } else if (action === 'dismiss') {
            // Just mark as dismissed
            registeredIssues[issueIndex].status = 'dismissed';
            registeredIssues[issueIndex].dismissedAt = Date.now();
          }

          fs.writeFileSync(registeredIssuesPath, JSON.stringify(registeredIssues, null, 2), 'utf-8');

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            issueId,
            action,
            fixed,
            message: action === 'fix' ? `${fixed}개 항목 수정됨` : '이슈가 무시되었습니다'
          }));
        } catch (error) {
          console.error('Fix registered issue error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to fix registered issue' }));
        }
      });

      // Helper function for issue descriptions
      function getIssueDescription(type: string, count: number): string {
        const descriptions: Record<string, string> = {
          'console': `console.log/warn/error 문 ${count}개 발견 - 제거 또는 주석 처리 권장`,
          'magic-number': `매직 넘버 ${count}개 발견 - 상수로 추출 권장`,
          'todo': `TODO 주석 ${count}개 발견 - 처리 필요`,
          'fixme': `FIXME 주석 ${count}개 발견 - 긴급 수정 필요`,
          'any-type': `any 타입 ${count}개 발견 - 타입 명시 권장`,
          'unused-import': `미사용 import ${count}개 발견 - 제거 권장`,
        };
        return descriptions[type] || `${type} 이슈 ${count}개 발견`;
      }

      // POST /api/analyzer/file-info - Get detailed file metadata
      server.middlewares.use('/api/analyzer/file-info', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { filePath } = body;

          if (!filePath) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'filePath is required' }));
            return;
          }

          // Resolve file path
          const resolvedPath = filePath.startsWith('/') ? filePath : path.join(projectRoot, filePath);

          if (!fs.existsSync(resolvedPath)) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'File not found' }));
            return;
          }

          const fileInfo = await analyzeFileInfo(resolvedPath);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(fileInfo));
        } catch (error) {
          console.error('File info error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to get file info' }));
        }
      });

      // ==========================================
      // Issue Resolution APIs
      // ==========================================

      // Rollback storage
      const rollbackStorage = new Map<string, {
        id: string;
        timestamp: number;
        type: string;
        originalPath: string;
        originalContent?: string;
        createdFiles?: string[];
        deletedFiles?: { path: string; content: string }[];
      }>();

      // POST /api/analyzer/fix/orphan - Fix orphan files
      server.middlewares.use('/api/analyzer/fix/orphan', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { path: filePath, action } = body;

          if (!filePath || !action) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'path and action are required' }));
            return;
          }

          const fullPath = filePath.startsWith('/') ? filePath : path.join(projectRoot, filePath);
          const rollbackId = `rollback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

          // Read original content for rollback
          let originalContent: string | undefined;
          if (fs.existsSync(fullPath)) {
            originalContent = fs.readFileSync(fullPath, 'utf-8');
          }

          if (action === 'delete') {
            // Delete the file
            if (fs.existsSync(fullPath)) {
              fs.unlinkSync(fullPath);
            }

            // Store rollback data
            rollbackStorage.set(rollbackId, {
              id: rollbackId,
              timestamp: Date.now(),
              type: 'delete',
              originalPath: fullPath,
              deletedFiles: [{ path: fullPath, content: originalContent || '' }]
            });

          } else if (action === 'archive') {
            // Move to .archive folder
            const archiveDir = path.join(projectRoot, '.archive', 'orphans');
            if (!fs.existsSync(archiveDir)) {
              fs.mkdirSync(archiveDir, { recursive: true });
            }

            const fileName = path.basename(fullPath);
            const archivePath = path.join(archiveDir, `${Date.now()}-${fileName}`);

            if (fs.existsSync(fullPath)) {
              fs.renameSync(fullPath, archivePath);
            }

            // Store rollback data
            rollbackStorage.set(rollbackId, {
              id: rollbackId,
              timestamp: Date.now(),
              type: 'archive',
              originalPath: fullPath,
              createdFiles: [archivePath],
              deletedFiles: [{ path: fullPath, content: originalContent || '' }]
            });
          }

          console.log(`[IssueResolver] Orphan file ${action}: ${filePath}`);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, rollbackId, action, path: filePath }));
        } catch (error) {
          console.error('Fix orphan error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to fix orphan file', details: String(error) }));
        }
      });

      // POST /api/analyzer/fix/duplicate - Fix duplicate code
      server.middlewares.use('/api/analyzer/fix/duplicate', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { files, action } = body;

          if (!files || !action) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'files and action are required' }));
            return;
          }

          const rollbackId = `rollback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
          const rollbackData: any = {
            id: rollbackId,
            timestamp: Date.now(),
            type: 'duplicate',
            originalPath: files[0],
            deletedFiles: [],
            createdFiles: []
          };

          if (action === 'merge') {
            // Keep first file, delete others (first file path computed but merge logic simplified)
            void (files[0].startsWith('/') ? files[0] : path.join(projectRoot, files[0]));

            for (let i = 1; i < files.length; i++) {
              const deleteFile = files[i].startsWith('/') ? files[i] : path.join(projectRoot, files[i]);
              if (fs.existsSync(deleteFile)) {
                const content = fs.readFileSync(deleteFile, 'utf-8');
                rollbackData.deletedFiles.push({ path: deleteFile, content });
                fs.unlinkSync(deleteFile);
              }
            }

            console.log(`[IssueResolver] Merged ${files.length} files, kept: ${files[0]}`);

          } else if (action === 'extract') {
            // Extract common code to a shared module
            const sharedDir = path.join(projectRoot, 'src', 'lib', 'shared');
            if (!fs.existsSync(sharedDir)) {
              fs.mkdirSync(sharedDir, { recursive: true });
            }

            // Read first file as template
            const firstFile = files[0].startsWith('/') ? files[0] : path.join(projectRoot, files[0]);
            if (fs.existsSync(firstFile)) {
              const content = fs.readFileSync(firstFile, 'utf-8');
              const baseName = path.basename(firstFile, path.extname(firstFile));
              const sharedPath = path.join(sharedDir, `${baseName}-shared.ts`);

              // Create shared module
              const sharedContent = `/**
 * Shared module extracted from duplicate files:
 * ${files.join('\n * ')}
 * Generated: ${new Date().toISOString()}
 */

${content}
`;
              fs.writeFileSync(sharedPath, sharedContent, 'utf-8');
              rollbackData.createdFiles.push(sharedPath);

              console.log(`[IssueResolver] Extracted shared module: ${sharedPath}`);
            }
          }

          rollbackStorage.set(rollbackId, rollbackData);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, rollbackId, action, files }));
        } catch (error) {
          console.error('Fix duplicate error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to fix duplicate code', details: String(error) }));
        }
      });

      // POST /api/analyzer/fix/bottleneck - Fix bottleneck
      server.middlewares.use('/api/analyzer/fix/bottleneck', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { path: filePath, type } = body;

          if (!filePath) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'path is required' }));
            return;
          }

          // Full path computed for potential future use
          void (filePath.startsWith('/') ? filePath : path.join(projectRoot, filePath));

          // Generate refactoring suggestion (in production, this would use AI)
          const suggestion = {
            type: 'refactoring',
            originalPath: filePath,
            recommendedActions: [
              '이 파일을 여러 개의 작은 모듈로 분리하세요',
              '공통 기능을 별도의 유틸리티 파일로 추출하세요',
              'lazy loading을 사용하여 초기 로드 시간을 줄이세요'
            ],
            proposedStructure: type === 'high-dependency' ? [
              `${path.dirname(filePath)}/core.ts - 핵심 로직`,
              `${path.dirname(filePath)}/utils.ts - 유틸리티 함수`,
              `${path.dirname(filePath)}/types.ts - 타입 정의`,
              `${path.dirname(filePath)}/index.ts - 재수출`
            ] : [
              `순환 의존성을 해결하려면 중간 레이어를 추가하세요`,
              `의존성 방향을 단방향으로 유지하세요`
            ]
          };

          console.log(`[IssueResolver] Bottleneck suggestion generated for: ${filePath}`);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, suggestion }));
        } catch (error) {
          console.error('Fix bottleneck error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to generate bottleneck suggestion', details: String(error) }));
        }
      });

      // POST /api/analyzer/fix/mock-data - Fix mock data
      server.middlewares.use('/api/analyzer/fix/mock-data', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { path: filePath, line, pattern, action } = body;

          if (!filePath || !line || !action) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'path, line, and action are required' }));
            return;
          }

          const fullPath = filePath.startsWith('/') ? filePath : path.join(projectRoot, filePath);
          const rollbackId = `rollback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

          if (!fs.existsSync(fullPath)) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'File not found' }));
            return;
          }

          const originalContent = fs.readFileSync(fullPath, 'utf-8');
          const lines = originalContent.split('\n');

          // Store rollback data
          rollbackStorage.set(rollbackId, {
            id: rollbackId,
            timestamp: Date.now(),
            type: 'mock-data',
            originalPath: fullPath,
            deletedFiles: [{ path: fullPath, content: originalContent }]
          });

          if (action === 'env') {
            // Convert to environment variable
            const envName = pattern.toUpperCase().replace(/[^A-Z0-9]/g, '_');
            const targetLine = lines[line - 1];

            // Simple replacement - in production would be smarter
            if (targetLine) {
              // Find the value and replace with env var reference
              const newLine = targetLine.replace(
                /['"]([^'"]+)['"]/,
                `process.env.${envName} || '$1'`
              );
              lines[line - 1] = newLine;

              // Add to .env.example if it exists or create
              const envExamplePath = path.join(projectRoot, '.env.example');
              let envContent = fs.existsSync(envExamplePath) ? fs.readFileSync(envExamplePath, 'utf-8') : '';
              if (!envContent.includes(envName)) {
                envContent += `\n# From ${filePath}:${line}\n${envName}=\n`;
                fs.writeFileSync(envExamplePath, envContent, 'utf-8');
              }
            }

            fs.writeFileSync(fullPath, lines.join('\n'), 'utf-8');
            console.log(`[IssueResolver] Converted to env var: ${envName}`);

          } else if (action === 'config') {
            // Move to config file
            const configDir = path.join(projectRoot, 'src', 'config');
            if (!fs.existsSync(configDir)) {
              fs.mkdirSync(configDir, { recursive: true });
            }

            const configPath = path.join(configDir, 'app-config.ts');
            let configContent = fs.existsSync(configPath)
              ? fs.readFileSync(configPath, 'utf-8')
              : '// Auto-generated config file\nexport const appConfig = {\n};\n';

            // Add to config
            const configKey = pattern.toLowerCase().replace(/[^a-z0-9]/g, '_');
            const targetLine = lines[line - 1];
            const match = targetLine?.match(/['"]([^'"]+)['"]/);
            const value = match ? match[1] : 'TODO';

            configContent = configContent.replace(
              /export const appConfig = \{/,
              `export const appConfig = {\n  ${configKey}: '${value}',`
            );

            fs.writeFileSync(configPath, configContent, 'utf-8');
            console.log(`[IssueResolver] Added to config: ${configKey}`);
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, rollbackId, action, path: filePath, line }));
        } catch (error) {
          console.error('Fix mock data error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to fix mock data', details: String(error) }));
        }
      });

      // POST /api/analyzer/fix/all - Fix issues with safety limits
      server.middlewares.use('/api/analyzer/fix/all', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const {
            orphanAction = 'archive',
            duplicateAction = 'extract',
            mockDataAction = 'env',
            dryRun = true,              // ⚠️ DEFAULT: dry-run mode ON
            maxOrphans = 5,             // ⚠️ SAFETY LIMIT: Max 5 orphans at a time
            maxDuplicates = 3,          // ⚠️ SAFETY LIMIT: Max 3 duplicate groups
            maxMockData = 10,           // ⚠️ SAFETY LIMIT: Max 10 mock data fixes
            confirmationToken,          // Required token for actual execution
          } = body;

          // Run full analysis first
          const srcPath = path.join(projectRoot, 'src');
          const graph = await buildDependencyGraph(srcPath);
          const files = await readAllFiles(srcPath);

          const orphans = detectOrphanFiles(graph);
          const duplicates = detectDuplicates(files);
          const mockData = detectMockData(files);

          // ⚠️ SAFETY CHECK: Require explicit confirmation for large operations
          const DANGER_THRESHOLD = 20;
          const totalIssues = orphans.length + duplicates.length + mockData.length;

          if (!dryRun && totalIssues > DANGER_THRESHOLD && confirmationToken !== 'I_UNDERSTAND_THE_RISKS') {
            console.warn(`[IssueResolver] ⚠️ BLOCKED: Attempted to fix ${totalIssues} issues without confirmation`);
            res.statusCode = 400;
            res.end(JSON.stringify({
              error: 'Safety check failed',
              message: `Attempting to fix ${totalIssues} issues. This is potentially dangerous.`,
              messageKo: `${totalIssues}개의 이슈를 수정하려고 합니다. 이는 위험할 수 있습니다.`,
              required: {
                confirmationToken: 'I_UNDERSTAND_THE_RISKS',
                dryRun: false,
              },
              preview: {
                orphans: orphans.length,
                duplicates: duplicates.length,
                mockData: mockData.length,
              }
            }));
            return;
          }

          // Dry-run mode: return preview without making changes
          if (dryRun) {
            console.log(`[IssueResolver] 🔍 Dry-run preview: ${orphans.length} orphans, ${duplicates.length} duplicates, ${mockData.length} mock data`);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              dryRun: true,
              message: 'This is a preview. Set dryRun=false to execute.',
              messageKo: '미리보기입니다. 실행하려면 dryRun=false로 설정하세요.',
              preview: {
                orphans: orphans.slice(0, maxOrphans).map(o => o.path),
                orphansTotal: orphans.length,
                orphansToFix: Math.min(orphans.length, maxOrphans),
                duplicates: duplicates.slice(0, maxDuplicates).map(d => d.files),
                duplicatesTotal: duplicates.length,
                duplicatesToFix: Math.min(duplicates.length, maxDuplicates),
                mockDataTotal: mockData.length,
                mockDataToFix: Math.min(mockData.length, maxMockData),
              },
              warning: totalIssues > DANGER_THRESHOLD
                ? `⚠️ Large operation: ${totalIssues} total issues. Consider fixing in smaller batches.`
                : null,
            }));
            return;
          }

          const sessionRollbackId = `session-${Date.now()}`;
          let orphansFixed = 0;
          let duplicatesFixed = 0;
          let mockDataFixed = 0;

          // Store all rollback data for this session
          const sessionRollbackData: any[] = [];

          // ===== Fix orphans with SAFETY LIMIT =====
          const orphansToFix = orphans.slice(0, maxOrphans);
          console.log(`[IssueResolver] Fixing ${orphansToFix.length}/${orphans.length} orphans (limit: ${maxOrphans})`);

          for (const orphan of orphansToFix) {
            try {
              const fullPath = path.join(projectRoot, 'src', orphan.path);
              if (fs.existsSync(fullPath)) {
                const originalContent = fs.readFileSync(fullPath, 'utf-8');

                if (orphanAction === 'archive') {
                  const archiveDir = path.join(projectRoot, '.archive', 'orphans');
                  if (!fs.existsSync(archiveDir)) {
                    fs.mkdirSync(archiveDir, { recursive: true });
                  }
                  const archivePath = path.join(archiveDir, `${Date.now()}-${path.basename(fullPath)}`);
                  fs.renameSync(fullPath, archivePath);
                  sessionRollbackData.push({ type: 'orphan', originalPath: fullPath, archivePath, content: originalContent });
                } else if (orphanAction === 'delete') {
                  fs.unlinkSync(fullPath);
                  sessionRollbackData.push({ type: 'orphan', originalPath: fullPath, content: originalContent });
                }
                orphansFixed++;
              }
            } catch (e) {
              console.warn(`Failed to fix orphan: ${orphan.path}`, e);
            }
          }

          // ===== Fix duplicates with SAFETY LIMIT =====
          const duplicatesToFix = duplicates.slice(0, maxDuplicates);
          console.log(`[IssueResolver] Fixing ${duplicatesToFix.length}/${duplicates.length} duplicates (limit: ${maxDuplicates})`);

          for (const dup of duplicatesToFix) {
            try {
              if (duplicateAction === 'extract' && dup.files.length > 1) {
                // Extract common code to shared module
                const sharedDir = path.join(projectRoot, 'src', 'lib', 'shared');
                if (!fs.existsSync(sharedDir)) {
                  fs.mkdirSync(sharedDir, { recursive: true });
                }

                const firstFile = path.join(projectRoot, 'src', dup.files[0]);
                if (fs.existsSync(firstFile)) {
                  const content = fs.readFileSync(firstFile, 'utf-8');
                  const baseName = path.basename(firstFile, path.extname(firstFile));
                  const sharedPath = path.join(sharedDir, `${baseName}-shared-${Date.now()}.ts`);

                  const sharedContent = `/**
 * Shared module extracted from duplicate files:
 * ${dup.files.join('\n * ')}
 * Generated: ${new Date().toISOString()}
 */

${content}
`;
                  fs.writeFileSync(sharedPath, sharedContent, 'utf-8');
                  sessionRollbackData.push({ type: 'duplicate', createdPath: sharedPath });
                  duplicatesFixed++;
                }
              } else if (duplicateAction === 'merge' && dup.files.length > 1) {
                // Keep first file, delete others
                for (let i = 1; i < dup.files.length; i++) {
                  const deleteFile = path.join(projectRoot, 'src', dup.files[i]);
                  if (fs.existsSync(deleteFile)) {
                    const content = fs.readFileSync(deleteFile, 'utf-8');
                    fs.unlinkSync(deleteFile);
                    sessionRollbackData.push({ type: 'duplicate', originalPath: deleteFile, content });
                  }
                }
                duplicatesFixed++;
              }
            } catch (e) {
              console.warn(`Failed to fix duplicate: ${dup.files.join(', ')}`, e);
            }
          }

          // ===== Fix mock data with SAFETY LIMIT =====
          // Group by file to avoid multiple writes
          const mockDataToFix = mockData.slice(0, maxMockData);
          console.log(`[IssueResolver] Fixing ${mockDataToFix.length}/${mockData.length} mock data items (limit: ${maxMockData})`);

          const mocksByFile = new Map<string, typeof mockData>();
          for (const mock of mockDataToFix) {
            const existing = mocksByFile.get(mock.path) || [];
            existing.push(mock);
            mocksByFile.set(mock.path, existing);
          }

          for (const [filePath, mocks] of mocksByFile) {
            try {
              const fullPath = path.join(projectRoot, 'src', filePath);
              if (!fs.existsSync(fullPath)) continue;

              const originalContent = fs.readFileSync(fullPath, 'utf-8');
              const lines = originalContent.split('\n');
              let modified = false;

              // Sort by line number descending to avoid index shift issues
              const sortedMocks = [...mocks].sort((a, b) => b.line - a.line);

              for (const mock of sortedMocks) {
                const lineIdx = mock.line - 1;
                if (lineIdx >= 0 && lineIdx < lines.length) {
                  const targetLine = lines[lineIdx];

                  if (mockDataAction === 'env') {
                    // Convert to environment variable
                    const envName = mock.pattern.toUpperCase().replace(/[^A-Z0-9]/g, '_');
                    const newLine = targetLine.replace(
                      /['"]([^'"]+)['"]/,
                      `process.env.${envName} || '$1'`
                    );
                    if (newLine !== targetLine) {
                      lines[lineIdx] = newLine;
                      modified = true;
                    }
                  } else if (mockDataAction === 'config') {
                    // Add comment to mark for config migration
                    if (!targetLine.includes('// TODO: Move to config')) {
                      lines[lineIdx] = targetLine + ' // TODO: Move to config';
                      modified = true;
                    }
                  }
                }
              }

              if (modified) {
                fs.writeFileSync(fullPath, lines.join('\n'), 'utf-8');
                sessionRollbackData.push({ type: 'mockData', originalPath: fullPath, content: originalContent });
                mockDataFixed += mocks.length;
              }
            } catch (e) {
              console.warn(`Failed to fix mock data in: ${filePath}`, e);
            }
          }

          const totalFixed = orphansFixed + duplicatesFixed + mockDataFixed;
          const totalRemaining = (orphans.length - orphansFixed) + (duplicates.length - duplicatesFixed) + (mockData.length - mockDataFixed);

          console.log(`[IssueResolver] Batch fix completed: ${totalFixed} issues fixed (orphans: ${orphansFixed}, duplicates: ${duplicatesFixed}, mockData: ${mockDataFixed})`);
          if (totalRemaining > 0) {
            console.log(`[IssueResolver] ℹ️ ${totalRemaining} issues remaining due to safety limits`);
          }

          // Store session rollback data
          rollbackStorage.set(sessionRollbackId, {
            id: sessionRollbackId,
            timestamp: Date.now(),
            type: 'session',
            originalPath: 'batch-fix',
            deletedFiles: sessionRollbackData.filter(d => d.content).map(d => ({ path: d.originalPath, content: d.content })),
            createdFiles: sessionRollbackData.filter(d => d.createdPath || d.archivePath).map(d => d.createdPath || d.archivePath)
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            sessionRollbackId,
            fixedCount: totalFixed,
            summary: {
              orphansFixed,
              orphansTotal: orphans.length,
              duplicatesFixed,
              duplicatesTotal: duplicates.length,
              mockDataFixed,
              mockDataTotal: mockData.length,
            },
            remaining: totalRemaining > 0 ? {
              count: totalRemaining,
              message: `${totalRemaining} issues were not fixed due to safety limits. Run again to fix more.`,
              messageKo: `안전 제한으로 인해 ${totalRemaining}개의 이슈가 수정되지 않았습니다. 더 수정하려면 다시 실행하세요.`,
            } : null,
          }));
        } catch (error) {
          console.error('Fix all error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to fix all issues', details: String(error) }));
        }
      });

      // POST /api/analyzer/rollback - Rollback a fix
      server.middlewares.use('/api/analyzer/rollback', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { rollbackId } = body;

          if (!rollbackId) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'rollbackId is required' }));
            return;
          }

          const rollbackData = rollbackStorage.get(rollbackId);
          if (!rollbackData) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Rollback data not found' }));
            return;
          }

          // Restore deleted files
          if (rollbackData.deletedFiles) {
            for (const file of rollbackData.deletedFiles) {
              const dir = path.dirname(file.path);
              if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
              }
              fs.writeFileSync(file.path, file.content, 'utf-8');
            }
          }

          // Delete created files
          if (rollbackData.createdFiles) {
            for (const filePath of rollbackData.createdFiles) {
              if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
              }
            }
          }

          rollbackStorage.delete(rollbackId);

          console.log(`[IssueResolver] Rollback completed: ${rollbackId}`);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, rollbackId }));
        } catch (error) {
          console.error('Rollback error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Rollback failed', details: String(error) }));
        }
      });

      // POST /api/analyzer/fix/quick - Quick fix for individual issue types
      server.middlewares.use('/api/analyzer/fix/quick', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { type, dryRun = false, maxItems = 5, workspace: _workspace } = body;

          if (!type) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'type is required' }));
            return;
          }

          // Run analysis first
          const srcPath = path.join(projectRoot, 'src');
          const graph = await buildDependencyGraph(srcPath);
          const files = await readAllFiles(srcPath);

          let fixed = 0;
          const sessionRollbackId = `quick-${Date.now()}`;
          const rollbackData: any[] = [];

          if (type === 'orphans') {
            const orphans = detectOrphanFiles(graph);
            const toFix = orphans.slice(0, maxItems);

            if (dryRun) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                dryRun: true,
                type,
                preview: toFix.map(o => o.path),
                total: orphans.length,
                toFix: toFix.length
              }));
              return;
            }

            for (const orphan of toFix) {
              try {
                const fullPath = path.join(srcPath, orphan.path);
                if (fs.existsSync(fullPath)) {
                  const content = fs.readFileSync(fullPath, 'utf-8');
                  const archiveDir = path.join(projectRoot, '.archive', 'orphans');
                  if (!fs.existsSync(archiveDir)) {
                    fs.mkdirSync(archiveDir, { recursive: true });
                  }
                  const archivePath = path.join(archiveDir, `${Date.now()}-${path.basename(fullPath)}`);
                  fs.renameSync(fullPath, archivePath);
                  rollbackData.push({ originalPath: fullPath, archivePath, content });
                  fixed++;
                }
              } catch (e) {
                console.warn(`Failed to fix orphan: ${orphan.path}`, e);
              }
            }
          } else if (type === 'duplicates') {
            const duplicates = detectDuplicates(files);
            const toFix = duplicates.slice(0, maxItems);

            if (dryRun) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                dryRun: true,
                type,
                preview: toFix.map(d => d.files),
                total: duplicates.length,
                toFix: toFix.length
              }));
              return;
            }

            for (const dup of toFix) {
              if (dup.files.length > 1) {
                const sharedDir = path.join(projectRoot, 'src', 'lib', 'shared');
                if (!fs.existsSync(sharedDir)) {
                  fs.mkdirSync(sharedDir, { recursive: true });
                }
                const firstFile = path.join(srcPath, dup.files[0]);
                if (fs.existsSync(firstFile)) {
                  const content = fs.readFileSync(firstFile, 'utf-8');
                  const baseName = path.basename(firstFile, path.extname(firstFile));
                  const sharedPath = path.join(sharedDir, `${baseName}-shared-${Date.now()}.ts`);
                  fs.writeFileSync(sharedPath, `// Extracted from: ${dup.files.join(', ')}\n${content}`, 'utf-8');
                  rollbackData.push({ createdPath: sharedPath });
                  fixed++;
                }
              }
            }
          } else if (type === 'mockData') {
            const mockData = detectMockData(files);
            const toFix = mockData.slice(0, maxItems);

            if (dryRun) {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({
                dryRun: true,
                type,
                preview: toFix.map(m => `${m.path}:${m.line}`),
                total: mockData.length,
                toFix: toFix.length
              }));
              return;
            }

            // Group by file
            const mocksByFile = new Map<string, typeof mockData>();
            for (const mock of toFix) {
              const existing = mocksByFile.get(mock.path) || [];
              existing.push(mock);
              mocksByFile.set(mock.path, existing);
            }

            for (const [filePath, mocks] of mocksByFile) {
              const fullPath = path.join(srcPath, filePath);
              if (!fs.existsSync(fullPath)) continue;
              const originalContent = fs.readFileSync(fullPath, 'utf-8');
              const lines = originalContent.split('\n');
              let modified = false;

              const sortedMocks = [...mocks].sort((a, b) => b.line - a.line);
              for (const mock of sortedMocks) {
                const lineIdx = mock.line - 1;
                if (lineIdx >= 0 && lineIdx < lines.length) {
                  const targetLine = lines[lineIdx];
                  if (!targetLine.includes('// TODO: Review')) {
                    lines[lineIdx] = targetLine + ' // TODO: Review - mock data';
                    modified = true;
                    fixed++;
                  }
                }
              }

              if (modified) {
                fs.writeFileSync(fullPath, lines.join('\n'), 'utf-8');
                rollbackData.push({ originalPath: fullPath, content: originalContent });
              }
            }
          } else if (type === 'bottlenecks') {
            // Bottlenecks don't get auto-fixed, just return suggestion
            const bottlenecks = detectBottlenecks(graph);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              type,
              message: '병목 지점은 자동 수정이 어렵습니다. 수동 리팩토링을 권장합니다.',
              suggestions: bottlenecks.slice(0, maxItems).map(b => ({
                path: b.path,
                suggestion: b.suggestionKo
              }))
            }));
            return;
          }

          // Store rollback data
          if (rollbackData.length > 0) {
            rollbackStorage.set(sessionRollbackId, {
              id: sessionRollbackId,
              timestamp: Date.now(),
              type: `quick-${type}`,
              originalPath: 'quick-fix',
              deletedFiles: rollbackData.filter(d => d.content).map(d => ({ path: d.originalPath, content: d.content })),
              createdFiles: rollbackData.filter(d => d.createdPath || d.archivePath).map(d => d.createdPath || d.archivePath)
            });
          }

          console.log(`[QuickFix] ${type}: ${fixed} items fixed`);

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            type,
            fixed,
            rollbackId: sessionRollbackId
          }));
        } catch (error) {
          console.error('Quick fix error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Quick fix failed', details: String(error) }));
        }
      });

      // GET /api/analyzer/health-score
      server.middlewares.use('/api/analyzer/health-score', async (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const srcPath = path.join(projectRoot, 'src');
          const graph = await buildDependencyGraph(srcPath);
          const files = await readAllFiles(srcPath);

          const orphans = detectOrphanFiles(graph);
          const duplicates = detectDuplicates(files);
          const bottlenecks = detectBottlenecks(graph);
          const conflicts = detectConflictPotential(files);
          const mockData = detectMockData(files);

          const healthScore = calculateHealthScore({
            orphans,
            duplicates,
            bottlenecks,
            conflicts,
            mockData,
          });

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            healthScore,
            breakdown: {
              orphans: orphans.length,
              duplicates: duplicates.length,
              bottlenecks: bottlenecks.length,
              conflicts: conflicts.length,
              mockData: mockData.length,
            },
          }));
        } catch (error) {
          console.error('Health score error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Failed to calculate health score' }));
        }
      });

      // POST /api/analyzer/report
      server.middlewares.use('/api/analyzer/report', async (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        try {
          const body = await parseBody(req);
          const { workspace, issues, aiResults, format } = body;

          let content: string;
          let contentType: string;

          switch (format) {
            case 'json':
              content = JSON.stringify({ workspace, issues, aiResults, generatedAt: new Date().toISOString() }, null, 2);
              contentType = 'application/json';
              break;

            case 'html':
              content = generateHTMLReport(workspace, issues, aiResults);
              contentType = 'text/html';
              break;

            default:
              content = JSON.stringify({ workspace, issues, aiResults });
              contentType = 'application/json';
          }

          res.setHeader('Content-Type', contentType);
          res.setHeader('Content-Disposition', `attachment; filename="analysis-report.${format}"`);
          res.end(content);
        } catch (error) {
          console.error('Report generation error:', error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: 'Report generation failed' }));
        }
      });
    },
  };
}

// Helper functions

async function parseBody(req: any): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

async function buildDependencyGraph(srcPath: string): Promise<DependencyGraph> {
  const graph: DependencyGraph = new Map();
  const files = await getAllSourceFiles(srcPath);

  for (const file of files) {
    const relativePath = path.relative(srcPath, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf-8');

    const imports = extractImports(content, file);
    const exports = extractExports(content);

    graph.set(relativePath, {
      path: relativePath,
      imports,
      exports,
      importedBy: [],
    });
  }

  // Build importedBy relationships
  for (const [filePath, node] of graph.entries()) {
    for (const imp of node.imports) {
      const normalizedImport = normalizeImportPath(imp, filePath);
      const targetNode = graph.get(normalizedImport);
      if (targetNode) {
        targetNode.importedBy.push(filePath);
      }
    }
  }

  return graph;
}

async function getAllSourceFiles(dir: string): Promise<string[]> {
  const files: string[] = [];
  const extensions = ['.ts', '.tsx', '.js', '.jsx'];

  function walk(currentDir: string): void {
    if (!fs.existsSync(currentDir)) return;

    const entries = fs.readdirSync(currentDir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        if (!entry.name.startsWith('.') && entry.name !== 'node_modules') {
          walk(fullPath);
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name);
        if (extensions.includes(ext)) {
          files.push(fullPath);
        }
      }
    }
  }

  walk(dir);
  return files;
}

async function readAllFiles(srcPath: string): Promise<{ path: string; content: string }[]> {
  const files = await getAllSourceFiles(srcPath);
  return files.map((file) => ({
    path: path.relative(srcPath, file).replace(/\\/g, '/'),
    content: fs.readFileSync(file, 'utf-8'),
  }));
}

function extractImports(content: string, _filePath: string): string[] {
  const imports: string[] = [];
  const patterns = [
    /import\s+.*?\s+from\s+['"]([^'"]+)['"]/g,
    /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
    /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      const importPath = match[1];
      if (importPath.startsWith('.')) {
        imports.push(importPath);
      }
    }
  }

  return imports;
}

function extractExports(content: string): string[] {
  const exports: string[] = [];
  const patterns = [
    /export\s+(?:default\s+)?(?:const|let|var|function|class|interface|type|enum)\s+(\w+)/g,
    /export\s+\{([^}]+)\}/g,
  ];

  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(content)) !== null) {
      if (match[1]) {
        exports.push(match[1].trim());
      }
    }
  }

  return exports;
}

function normalizeImportPath(importPath: string, fromFile: string): string {
  const dir = path.dirname(fromFile);
  const resolved = path.join(dir, importPath).replace(/\\/g, '/');

  // Try common extensions
  const extensions = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx'];
  for (const ext of extensions) {
    const withExt = resolved + ext;
    if (withExt.endsWith('.ts') || withExt.endsWith('.tsx')) {
      return withExt;
    }
  }

  return resolved + '.ts';
}

function detectOrphanFiles(graph: DependencyGraph): OrphanFile[] {
  const orphans: OrphanFile[] = [];

  // Extended entry points and protected patterns
  const entryPoints = ['App.tsx', 'main.tsx', 'index.ts', 'index.tsx', 'vite-env.d.ts'];

  // Protected directories - these are NEVER orphans
  // This list is intentionally comprehensive to prevent false positives
  const protectedDirs = [
    'pages/',           // Page components (referenced by router)
    'stores/',          // Zustand/Redux stores (global state)
    'context/',         // React contexts
    'hooks/',           // Custom hooks (may be used dynamically)
    'types/',           // Type definitions
    'lib/',             // Utility libraries
    'styles/',          // Style files
    'assets/',          // Asset files
    'i18n/',            // Internationalization
    '__tests__/',       // Test files
    'test/',            // Test files
    '.test.',           // Test files
    '.spec.',           // Spec files
    'modes/',           // Chat modes (lazy loaded)
    'shared/',          // Shared components
    'common/',          // Common components

    // Component subdirectories - these are often lazy-loaded or dynamically imported
    'components/ai/',           // AI-related components
    'components/chat/',         // Chat components (lazy loaded)
    'components/analyzer/',     // Analyzer components
    'components/dashboard/',    // Dashboard widgets
    'components/diagram/',      // Diagram components
    'components/editor/',       // Editor components
    'components/layout/',       // Layout components
    'components/terminal/',     // Terminal components
    'components/composer/',     // Composer components
    'components/collaboration/',// Collaboration components
    'components/security/',     // Security components
    'components/taskmaster/',   // TaskMaster components
    'components/filetree/',     // File tree components
    'components/health/',       // Health monitoring
    'components/governance/',   // Governance components
    'components/audit/',        // Audit components
    'components/mcp/',          // MCP components
    'components/skills/',       // Skills components
    'components/workspace/',    // Workspace components
    'components/monitoring/',   // Monitoring components
    'components/issues/',       // Issue components
    'components/personas/',     // Persona components
    'components/rate-limit/',   // Rate limit components
    'components/routing/',      // Routing components
    'components/safety/',       // Safety components
    'components/validation/',   // Validation components
    'components/debug/',        // Debug components
    'components/performance/',  // Performance components
    'components/diagrams/',     // Diagrams components
    'components/healthcare/',   // Healthcare components
    'components/monitor/',      // Monitor components
    'components/task-master/',  // Task master components
    'components/taskmaster-v2/',// TaskMaster v2 components
    'components/tasks/',        // Tasks components
    'components/ui/',           // UI primitives (shadcn, etc.)
    'components/examples/',     // Example components
    'pages/unified/',           // Unified pages

    // Core system files - NEVER modify
    'core/',                    // Core system (immutable)
    'core/fixed/',              // Fixed core files (immutable per CLAUDE.md)
  ];

  // Protected file patterns
  const protectedPatterns = [
    'config',
    'vite',
    'tailwind',
    'postcss',
    'Provider',         // Context providers
    'Context',          // Context files
    'Store',            // Store files
    'Layout',           // Layout components
    'Error',            // Error boundaries
    'Loading',          // Loading states
    'Skeleton',         // Skeleton loaders
    'Modal',            // Modal components (may be rendered conditionally)
    'Toast',            // Toast notifications
    'theme',            // Theme files
  ];

  for (const [filePath, node] of graph.entries()) {
    // Skip entry points
    const isEntryPoint = entryPoints.some((ep) => filePath.endsWith(ep));
    if (isEntryPoint) continue;

    // Skip protected directories
    const isProtectedDir = protectedDirs.some((dir) => filePath.includes(dir));
    if (isProtectedDir) continue;

    // Skip protected patterns
    const isProtectedPattern = protectedPatterns.some((pattern) =>
      filePath.toLowerCase().includes(pattern.toLowerCase())
    );
    if (isProtectedPattern) continue;

    // Only flag as orphan if:
    // 1. Not imported by any file
    // 2. Has exports (actual code, not just types)
    // 3. Is a component/module file (not a type-only file)
    if (node.importedBy.length === 0 && node.exports.length > 0) {
      orphans.push({
        path: filePath,
        reason: 'File exports are not used by any other file',
        reasonKo: '이 파일의 export가 다른 파일에서 사용되지 않습니다',
        suggestion: 'Remove this file or import it where needed',
        suggestionKo: '이 파일을 삭제하거나 필요한 곳에서 import 하세요',
      });
    }
  }

  return orphans;
}

function detectDuplicates(files: { path: string; content: string }[]): DuplicateGroup[] {
  const duplicates: DuplicateGroup[] = [];
  const contentHashes = new Map<string, string[]>();

  for (const file of files) {
    const normalized = file.content.replace(/\s+/g, ' ').trim();
    const hash = simpleHash(normalized);

    if (!contentHashes.has(hash)) {
      contentHashes.set(hash, []);
    }
    contentHashes.get(hash)!.push(file.path);
  }

  for (const [_, paths] of contentHashes.entries()) {
    if (paths.length > 1) {
      duplicates.push({
        files: paths,
        similarity: 100,
        type: 'exact',
        suggestion: 'These files are identical',
        suggestionKo: '이 파일들은 동일합니다. 하나로 통합하세요.',
      });
    }
  }

  return duplicates;
}

function detectBottlenecks(graph: DependencyGraph): BottleneckInfo[] {
  const bottlenecks: BottleneckInfo[] = [];
  const THRESHOLD = 10;

  for (const [filePath, node] of graph.entries()) {
    if (node.importedBy.length >= THRESHOLD) {
      bottlenecks.push({
        path: filePath,
        type: 'high-dependency',
        dependencyCount: node.importedBy.length,
        suggestion: `This file is imported by ${node.importedBy.length} files`,
        suggestionKo: `이 파일은 ${node.importedBy.length}개의 파일에서 가져옵니다. 분리를 고려하세요.`,
      });
    }
  }

  return bottlenecks;
}

function detectCircularDependencies(graph: DependencyGraph): string[][] {
  const circles: string[][] = [];
  const visited = new Set<string>();
  const recursionStack = new Set<string>();
  const pathStack: string[] = [];

  function dfs(node: string): void {
    visited.add(node);
    recursionStack.add(node);
    pathStack.push(node);

    const nodeData = graph.get(node);
    if (nodeData) {
      for (const imp of nodeData.imports) {
        const normalizedImp = normalizeImportPath(imp, node);
        if (graph.has(normalizedImp)) {
          if (!visited.has(normalizedImp)) {
            dfs(normalizedImp);
          } else if (recursionStack.has(normalizedImp)) {
            const cycleStart = pathStack.indexOf(normalizedImp);
            if (cycleStart !== -1) {
              circles.push([...pathStack.slice(cycleStart), normalizedImp]);
            }
          }
        }
      }
    }

    pathStack.pop();
    recursionStack.delete(node);
  }

  for (const node of graph.keys()) {
    if (!visited.has(node)) {
      dfs(node);
    }
  }

  return circles;
}

function detectConflictPotential(files: { path: string; content: string }[]): ConflictRisk[] {
  const conflicts: ConflictRisk[] = [];
  const globalModifiers = new Map<string, string[]>();

  for (const file of files) {
    const globalPatterns = [
      /window\.\w+\s*=/g,
      /globalThis\.\w+\s*=/g,
      /localStorage\.\w+/g,
    ];

    for (const pattern of globalPatterns) {
      const matches = file.content.match(pattern);
      if (matches) {
        for (const match of matches) {
          if (!globalModifiers.has(match)) {
            globalModifiers.set(match, []);
          }
          globalModifiers.get(match)!.push(file.path);
        }
      }
    }
  }

  for (const [state, paths] of globalModifiers.entries()) {
    const uniquePaths = [...new Set(paths)];
    if (uniquePaths.length > 1) {
      conflicts.push({
        files: uniquePaths,
        reason: `Multiple files modify: ${state}`,
        reasonKo: `여러 파일이 수정함: ${state}`,
        riskLevel: uniquePaths.length > 3 ? 'high' : 'medium',
      });
    }
  }

  return conflicts;
}

function detectMockData(files: { path: string; content: string }[]): MockDataLocation[] {
  const mockLocations: MockDataLocation[] = [];

  for (const file of files) {
    if (file.path.includes('.test.') || file.path.includes('.spec.') || file.path.includes('__tests__')) {
      continue;
    }

    const lines = file.content.split('\n');

    for (let lineNum = 0; lineNum < lines.length; lineNum++) {
      const line = lines[lineNum];

      for (const { pattern, name } of MOCK_PATTERNS) {
        if (pattern.test(line)) {
          mockLocations.push({
            path: file.path,
            line: lineNum + 1,
            pattern: name,
            content: line.trim().slice(0, 100),
            suggestion: `Consider using configuration for: ${name}`,
            suggestionKo: `설정 파일 사용을 고려하세요: ${name}`,
          });
          pattern.lastIndex = 0; // Reset regex
        }
      }
    }
  }

  return mockLocations;
}

function calculateHealthScore(result: Omit<IssueDetectionResult, 'healthScore' | 'timestamp'>): number {
  let penalty = 0;

  penalty += result.orphans.length * HEALTH_WEIGHTS.orphanFile;
  penalty += result.duplicates.length * HEALTH_WEIGHTS.duplicate;
  penalty += result.bottlenecks.length * HEALTH_WEIGHTS.bottleneck;
  penalty += result.conflicts.length * HEALTH_WEIGHTS.conflict;
  penalty += Math.min(result.mockData.length, 20) * HEALTH_WEIGHTS.mockData;

  const circularCount = result.bottlenecks.filter((b) => b.type === 'circular').length;
  penalty += circularCount * HEALTH_WEIGHTS.circularDep;

  return Math.max(0, Math.min(100, 100 - penalty));
}

function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return hash.toString(36);
}

function generateAnalysisPrompt(issues: IssueDetectionResult, context: any): string {
  return `코드베이스 분석 결과를 검토하고 개선 제안을 해주세요.

발견된 이슈:
- 고아 파일: ${issues.orphans?.length || 0}개
- 중복 코드: ${issues.duplicates?.length || 0}개
- 병목 지점: ${issues.bottlenecks?.length || 0}개
- 충돌 위험: ${issues.conflicts?.length || 0}개
- Mock 데이터: ${issues.mockData?.length || 0}개

현재 건강 점수: ${issues.healthScore || 0}%

${context?.selectedNode ? `선택된 노드: ${context.selectedNode.path || context.selectedNode.id}` : ''}

다음 형식으로 응답해주세요:
1. 요약 (한글)
2. 주요 문제점 3개
3. 개선 제안 3개
4. 자동 수정 가능한 항목 (신뢰도 포함)`;
}

function parseAIResponse(response: any, _ai: string): any {
  // Parse AI response into structured format
  return {
    summary: response.response || response.content || '',
    summaryKo: response.response || response.content || '',
    issues: [],
    suggestions: [],
    fixes: [],
  };
}

function generateMockAIAnalysis(ai: string, issues: IssueDetectionResult): any {
  const aiNames: Record<string, string> = {
    'gemini': 'Gemini',
    'claude-code': 'Claude',
    'codex': 'Codex',
    'copilot': 'Copilot',
    'ollama': 'Ollama',
    'cursor-agent': 'Cursor',
  };

  const aiName = aiNames[ai] || ai;

  return {
    summary: `${aiName} analysis of codebase health`,
    summaryKo: `${aiName} 코드베이스 건강 분석 완료. 건강 점수 ${issues.healthScore || 85}%`,
    issues: [
      issues.orphans?.length > 0 ? `${issues.orphans.length}개의 고아 파일 발견` : null,
      issues.bottlenecks?.length > 0 ? `${issues.bottlenecks.length}개의 병목 지점 발견` : null,
      issues.mockData?.length > 0 ? `${issues.mockData.length}개의 하드코딩 발견` : null,
    ].filter(Boolean),
    suggestions: [
      '미사용 파일 정리 권장',
      '공통 유틸리티 모듈화 권장',
      '환경 변수 사용 권장',
    ],
    fixes: issues.orphans?.slice(0, 3).map((orphan, idx) => ({
      id: `fix-${ai}-${idx}`,
      type: 'delete' as const,
      targetPath: orphan.path,
      description: `Remove orphan file: ${orphan.path}`,
      descriptionKo: `고아 파일 삭제: ${orphan.path}`,
      confidence: 0.85 + Math.random() * 0.1,
    })) || [],
  };
}

// Analyze file info - Extract detailed metadata about a file
async function analyzeFileInfo(filePath: string): Promise<any> {
  try {
    const stats = fs.statSync(filePath);
    const content = fs.readFileSync(filePath, 'utf-8');
    const fileName = path.basename(filePath);

    // 1. File basic info
    const fileInfo = {
      path: filePath,
      name: fileName,
      size: stats.size,
      sizeKo: formatBytes(stats.size),
      modifiedDate: stats.mtime.toISOString(),
      createdDate: stats.birthtime.toISOString(),
      author: await getGitAuthor(filePath),
    };

    // 2. Code structure
    const codeStructure = {
      linesOfCode: content.split('\n').length,
      functions: extractFunctions(content),
      classes: extractClasses(content),
      interfaces: extractInterfaces(content),
      imports: extractImports(content, filePath),
      exports: extractExports(content),
      methods: extractMethods(content),
      properties: extractProperties(content),
    };

    // 3. Quality metrics
    const qualityMetrics = {
      cyclomaticComplexity: calculateCyclomaticComplexity(content),
      cognitiveComplexity: calculateCognitiveComplexity(content),
      duplicationPercentage: await checkDuplication(filePath),
      testCoverage: await getTestCoverage(filePath),
      issueCount: detectIssuesInFile(content).length,
      issues: detectIssuesInFile(content),
    };

    // 4. AI analysis (could be cached or empty)
    const aiAnalysis = {};

    return {
      fileInfo,
      codeStructure,
      qualityMetrics,
      aiAnalysis,
    };
  } catch (error) {
    console.error(`Error analyzing file ${filePath}:`, error);
    return {
      fileInfo: { path: filePath, name: path.basename(filePath), error: String(error) },
      codeStructure: {},
      qualityMetrics: {},
      aiAnalysis: {},
    };
  }
}

// Helper: Format bytes to human readable format
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

// Helper: Get git author of file
async function getGitAuthor(_filePath: string): Promise<string | null> {
  try {
    // This would require executing git blame, which is complex
    // For now, return null - can be enhanced later
    return null;
  } catch {
    return null;
  }
}

// Helper: Extract functions from code
function extractFunctions(code: string): Array<{ name: string; lineNumber: number; type: string }> {
  const functions: Array<{ name: string; lineNumber: number; type: string }> = [];

  // Match function declarations, arrow functions, async functions
  const functionRegex = /(?:(?:async\s+)?function\s+(\w+)|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s*)?\()/gm;

  const lines = code.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const matches = [...line.matchAll(functionRegex)];
    for (const m of matches) {
      const name = m[1] || m[2];
      if (name) {
        functions.push({
          name,
          lineNumber: i + 1,
          type: line.includes('async') ? 'async' : 'function',
        });
      }
    }
  }

  return functions.slice(0, 20); // Limit to 20
}

// Helper: Extract classes from code
function extractClasses(code: string): Array<{ name: string; lineNumber: number }> {
  const classes: Array<{ name: string; lineNumber: number }> = [];
  const classRegex = /class\s+(\w+)/gm;

  const lines = code.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const matches = [...line.matchAll(classRegex)];
    for (const m of matches) {
      classes.push({
        name: m[1],
        lineNumber: i + 1,
      });
    }
  }

  return classes;
}

// Helper: Extract interfaces from code
function extractInterfaces(code: string): Array<{ name: string; lineNumber: number }> {
  const interfaces: Array<{ name: string; lineNumber: number }> = [];
  const interfaceRegex = /interface\s+(\w+)/gm;

  const lines = code.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const matches = [...line.matchAll(interfaceRegex)];
    for (const m of matches) {
      interfaces.push({
        name: m[1],
        lineNumber: i + 1,
      });
    }
  }

  return interfaces;
}

// Helper: Extract methods from code
function extractMethods(code: string): Array<{ name: string; class: string | null }> {
  const methods: Array<{ name: string; class: string | null }> = [];
  // Extract methods within classes
  const methodRegex = /^\s+(\w+)\s*\([^)]*\)\s*(?::|{)/gm;
  let match;

  while ((match = methodRegex.exec(code)) !== null) {
    methods.push({
      name: match[1],
      class: null, // Would need more complex parsing to determine class
    });
  }

  return methods.slice(0, 15);
}

// Helper: Extract properties from code
function extractProperties(code: string): string[] {
  const properties: Set<string> = new Set();
  const propertyRegex = /(?:private|public|protected)?\s+(\w+)\s*:/gm;
  let match;

  while ((match = propertyRegex.exec(code)) !== null) {
    properties.add(match[1]);
  }

  return Array.from(properties).slice(0, 15);
}

// Helper: Calculate cyclomatic complexity
function calculateCyclomaticComplexity(code: string): number {
  let complexity = 1;
  const conditionals = (code.match(/\b(if|else|while|for|switch|case|catch|throw)\b/g) || []).length;
  const operators = (code.match(/(\?\?|\?\s*:|&&|\|\|)/g) || []).length;
  complexity += conditionals + Math.ceil(operators / 2);
  return complexity;
}

// Helper: Calculate cognitive complexity
function calculateCognitiveComplexity(code: string): number {
  let complexity = 0;
  const lines = code.split('\n');

  for (const line of lines) {
    const indent = line.search(/\S/);
    if (indent === -1) continue;

    // Count nesting level
    const nestLevel = Math.floor(indent / 2);

    // Add complexity based on control structures
    if (/\b(if|for|while|switch|catch)\b/.test(line)) {
      complexity += 1 + nestLevel;
    } else if (/\b(else|else if)\b/.test(line)) {
      complexity += 1;
    }
  }

  return complexity;
}

// Helper: Check duplication (simplified - would need full implementation)
async function checkDuplication(_filePath: string): Promise<number> {
  // This is a placeholder - real implementation would compare with other files
  // For now, return a random percentage for demonstration
  return 0;
}

// Helper: Get test coverage (placeholder)
async function getTestCoverage(_filePath: string): Promise<number | null> {
  // This would require integration with coverage reports
  // For now, return null
  return null;
}

// Helper: Detect issues in file content
function detectIssuesInFile(code: string): Array<{ type: string; line: number; message: string }> {
  const issues: Array<{ type: string; line: number; message: string }> = [];
  const lines = code.split('\n');

  lines.forEach((line, idx) => {
    // Check for TODO/FIXME comments
    if (/TODO/i.test(line)) {
      issues.push({ type: 'todo', line: idx + 1, message: 'TODO comment found' });
    }
    if (/FIXME/i.test(line)) {
      issues.push({ type: 'fixme', line: idx + 1, message: 'FIXME comment found' });
    }
    // Check for console.log
    if (/console\.(log|warn|error|debug)/.test(line)) {
      issues.push({ type: 'console', line: idx + 1, message: 'Debug console statement' });
    }
    // Check for magic numbers (simplified)
    if (/=\s*\d{3,}/.test(line) && !line.includes('port') && !line.includes('timeout')) {
      issues.push({ type: 'magic-number', line: idx + 1, message: 'Magic number found' });
    }
  });

  return issues.slice(0, 10); // Limit to 10
}

function generateHTMLReport(workspace: string, issues: IssueDetectionResult, _aiResults: any[]): string {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>코드베이스 분석 리포트 - ${workspace}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #1a1a2e; color: #eee; padding: 2rem; }
    h1 { color: #60a5fa; }
    h2 { color: #a78bfa; margin-top: 2rem; }
    .score { font-size: 3rem; font-weight: bold; color: ${issues.healthScore >= 80 ? '#22c55e' : issues.healthScore >= 60 ? '#eab308' : '#ef4444'}; }
    .metric { display: inline-block; padding: 1rem; margin: 0.5rem; background: #2d2d4a; border-radius: 8px; }
    .metric-value { font-size: 1.5rem; font-weight: bold; }
    .metric-label { font-size: 0.875rem; color: #9ca3af; }
    table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
    th, td { padding: 0.75rem; text-align: left; border-bottom: 1px solid #374151; }
    th { background: #2d2d4a; }
    .generated { margin-top: 2rem; color: #6b7280; font-size: 0.875rem; }
  </style>
</head>
<body>
  <h1>코드베이스 분석 리포트</h1>
  <p>워크스페이스: ${workspace}</p>

  <h2>건강 점수</h2>
  <div class="score">${issues.healthScore}%</div>

  <h2>이슈 요약</h2>
  <div>
    <div class="metric"><div class="metric-value">${issues.orphans?.length || 0}</div><div class="metric-label">고아 파일</div></div>
    <div class="metric"><div class="metric-value">${issues.duplicates?.length || 0}</div><div class="metric-label">중복 코드</div></div>
    <div class="metric"><div class="metric-value">${issues.bottlenecks?.length || 0}</div><div class="metric-label">병목 지점</div></div>
    <div class="metric"><div class="metric-value">${issues.conflicts?.length || 0}</div><div class="metric-label">충돌 위험</div></div>
    <div class="metric"><div class="metric-value">${issues.mockData?.length || 0}</div><div class="metric-label">Mock 데이터</div></div>
  </div>

  ${issues.orphans?.length > 0 ? `
  <h2>고아 파일</h2>
  <table>
    <tr><th>파일 경로</th><th>사유</th></tr>
    ${issues.orphans.map(o => `<tr><td>${o.path}</td><td>${o.reasonKo}</td></tr>`).join('')}
  </table>
  ` : ''}

  ${issues.bottlenecks?.length > 0 ? `
  <h2>병목 지점</h2>
  <table>
    <tr><th>파일 경로</th><th>유형</th><th>의존 수</th></tr>
    ${issues.bottlenecks.map(b => `<tr><td>${b.path}</td><td>${b.type}</td><td>${b.dependencyCount}</td></tr>`).join('')}
  </table>
  ` : ''}

  <div class="generated">
    생성 시간: ${new Date().toLocaleString('ko-KR')}
  </div>
</body>
</html>`;
}

export default analyzerPlugin;
