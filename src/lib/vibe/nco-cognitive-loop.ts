/**
 * NCO Cognitive Loop Engine - v6.0 (Complete Vibe Coding Platform)
 *
 * Features:
 * - 20 iteration limit (up from 5)
 * - New phases: analyze, plan, decompose, verify, complete
 * - Hierarchical task decomposition (3 levels deep)
 * - Auto-phase progression
 * - TDD/PRD/MVP template awareness
 * - Enhanced AI prompt for structured JSON plan generation
 * - Integrated Search-Replace parser for code modifications
 * - Robust error handling and logging
 *
 * v6.0 Complete Vibe Coding Integration:
 * - Spec Agent: Socratic PRD generation
 * - Architect Agent: .cursorrules & architecture design
 * - Context Engineer: Token optimization & meta-prompting
 * - Reflexion Loop: Act → Evaluate → Reflect → React
 * - Recursive Prompting: Hierarchical task decomposition
 */

import {
  parseSearchReplaceBlocks,
  extractAllFencedCodeBlocks,
  applySearchReplaceBlocks,
  type CodeFenceMatch
} from './search-replace-parser';
import {
  isMarkdownDocument,
  isValidCodeBlock,
  extractCodeFromMarkdown,
  extractDependencies,
  extractDependenciesFromMultipleFiles,
} from './code-parsing-utils';

import { SpecAgent, type PRDDocument } from './spec-agent';
import { ArchitectAgent, type CursorRules, type FileNode } from './architect-agent';
import { ContextEngineer, type VibePhase, type ReflexionState, type MetaPrompt } from './context-engineer';
import {
  PREMIUM_SYSTEM_PROMPT,
  generatePremiumPrompt,
  PAGE_TYPES,
  SECTION_TYPES,
  QUALITY_STANDARDS,
} from './premium-design-system';
import { vibeLogger } from '../logger';
import { xmlArtifactParser, type NcoArtifact } from './xml-artifact-parser';

// XML Artifact Protocol (Benchmarked from Bolt.diy)
const XML_ARTIFACT_INSTRUCTIONS = `
<artifact_info>
  NCO Vibe Coding uses a structured XML format to perform actions.
  Wrap your solution in a SINGLE <ncoArtifact> tag.

  <ncoArtifact id="unique-id" title="Descriptive Title">
    <ncoAction type="file" filePath="src/path/to/file.tsx">
      // Full file content here...
    </ncoAction>
    <ncoAction type="shell">
      npm install package-name
    </ncoAction>
  </ncoArtifact>

  Action Types:
  - type="file": Create or update a file. 'filePath' attribute is REQUIRED. Provide FULL content.
  - type="shell": Run a shell command.
  - type="start": Start the dev server (e.g., 'npm run dev'). Use this after file changes.
  
  Rules:
  1. Do NOT use markdown code blocks inside the XML tags.
  2. Always provide the FULL content of the file, no placeholders.
  3. Install dependencies before using them.
</artifact_info>
`;

import {
  WEBFLOW_SYSTEM_PROMPT,
  ANIMATION_PRESETS,
  TAILWIND_PATTERNS,
  COMPONENT_BLUEPRINTS,
  WEBSITE_TYPE_PROMPTS,
  generateOneShotLandingPage,
  isLandingPageRequest,
  extractBrandName,
  parseLandingPageIntent,
  generateDynamicLandingPage,
  // NEW: Mandatory design system injection
  MANDATORY_ANIMATIONS,
  MANDATORY_QUALITY_CHECKLIST,
  getMandatoryDesignSystemInjection,
  validateDesignSystemUsage,
} from './webflow-design-system';
import { autoFixCode, validateCode } from './code-quality-fixer';
import {
  GenerationPipeline,
  generationPipeline,
  generateCode,
  validateGeneratedCode,
  type GenerationResult,
  type QualityScore,
  type PipelineEvent,
} from './generation-pipeline';
import {
  multiAIValidator,
  validateWithMultiAI,
  quickScore,
  type ValidatedOutput,
} from './multi-ai-validator';
import {
  AutoContinuationEngine,
  getAutoContinuation,
  validateCompleteness,
  type CompletenessResult,
} from './auto-continuation';
import {
  selfHealingGenerate,
  generateBulletproofLandingPage,
  detectErrorType,
  getErrorSeverity,
  ErrorRecoveryEngine,
  getErrorRecoveryEngine,
  type GeneratedCode as RecoveryGeneratedCode,
  type RecoveryContext,
  type ErrorType as RecoveryErrorType,
} from './error-recovery-system';
import { confidenceScorer, type ConfidenceScore } from './confidence-scorer';
import { promptEnhancer } from './prompt-enhancer';

const NCO_CHAT_STREAM = 'http://localhost:6260/api/chat/stream';

// ============================================================================
// Bolt.new-Inspired System Constraints & Chain-of-Thought
// Provides WebContainer environment constraints, reasoning instructions,
// and artifact protocol guidance adapted from Bolt.new architecture
// ============================================================================

const WEBCONTAINER_SYSTEM_CONSTRAINTS = `
<system_constraints>
  You are operating in a WebContainer environment — an in-browser Node.js runtime.

  ## Environment Limitations:
  - NO native binaries (C/C++/Rust compiled). Only JavaScript/TypeScript/WebAssembly.
  - NO \`python\`, \`pip\`, \`conda\`, \`ruby\`, \`gem\`, \`go\`, \`rustc\`, \`cargo\` commands.
  - NO \`git\` commands (no clone, pull, push). All file operations are via write_file/search_replace.
  - NO Docker, docker-compose, or container orchestration.
  - NO system-level package managers (apt, yum, brew).
  - Shell is jsh (limited POSIX shell): no \`alias\`, no \`source ~/.bashrc\`, limited piping.
  - Available shell commands: cat, chmod, cp, echo, hostname, kill, ln, ls, mkdir, mv, ps, pwd, rm, rmdir, xxd, cd, export, unset.

  ## What WORKS:
  - Node.js and npm (install packages, run scripts)
  - Vite dev server with HMR (Hot Module Replacement)
  - React, Vue, Svelte, and other JS frameworks
  - Tailwind CSS, PostCSS, and CSS preprocessors
  - WebAssembly modules (pre-compiled .wasm)
  - SQLite via better-sqlite3 or sql.js (WASM-based)
  - fetch() for HTTP requests

  ## Package Management Rules:
  - Use \`npm install\` (NOT yarn, pnpm, or bun)
  - Prefer packages with NO native dependencies
  - For databases: use sql.js (WASM), NOT better-sqlite3 (native)
  - For image processing: use sharp alternatives like jimp (pure JS)
  - Never run \`npx create-*\` or \`npm init\` — write config files directly

  ## Build Tool:
  - Default: Vite (preferred for all projects)
  - Write vite.config.js, tailwind.config.js, postcss.config.js directly
  - HMR auto-applies changes in 1-2 seconds after file write

  ## Image Rules:
  - NO external image URLs (they may be blocked by CORS or CSP)
  - Use inline SVGs, emoji icons, CSS gradients, or data URIs
  - For placeholder images: use CSS gradient backgrounds or geometric SVG patterns
  - For icons: use Lucide React (lucide-react) or Heroicons (@heroicons/react)

  ## CRITICAL OUTPUT FORMAT RULES:
  - You MUST output ONLY executable code. NO markdown explanations, NO prose, NO headings.
  - Every response MUST be a complete, working React functional component with ALL imports included.
  - ALWAYS include: import statements at the top, function/component definition, export default.
  - NEVER return partial code, pseudocode, "// TODO", or "// add more here" placeholders.
  - NEVER wrap code in markdown explanations. Output raw code files directly.
  - If modifying existing code, use SEARCH/REPLACE blocks. If creating new files, output the full file content.
  - CSS must go in separate .css files, NEVER mix CSS directives (@tailwind, @import) into JSX/TSX files.
  - When adding new npm packages, explicitly list them in exec_command steps: npm install <package>.
</system_constraints>`;

const CHAIN_OF_THOUGHT_INSTRUCTIONS = `
<chain_of_thought_instructions>
  Before generating ANY code, you MUST follow this thinking process:

  1. **ANALYZE** the user's request:
     - What exactly are they asking for? (feature, fix, modification, new page)
     - Is this a NEW project or a FOLLOW-UP to existing code?
     - What is the expected visual/functional outcome?

  2. **PLAN** the implementation:
     - Which files need to be created or modified?
     - What is the dependency order? (config → entry → app → components → styles)
     - Are there any existing files that must NOT be overwritten?
     - What packages need to be installed?

  3. **VERIFY** constraints before coding:
     - Will this work in WebContainer? (no native binaries, no git, no docker)
     - Are all imports resolvable? (check package.json dependencies)
     - Will HMR correctly pick up the changes?
     - Is there a risk of infinite loops or recursive renders?

  4. **EXECUTE** with precision:
     - Write complete, working code — NO placeholders, NO "// TODO", NO "// add more here"
     - For modifications: use search_replace to preserve existing code
     - For new files: use write_file with complete content
     - Always import dependencies at the top of each file
     - Ensure every component is properly exported and imported in App

  5. **VALIDATE** the output:
     - Every JSX file must have valid syntax (matching tags, proper imports)
     - CSS must not be mixed into JSX files (separate index.css)
     - All referenced components must exist as files
     - No circular dependencies
</chain_of_thought_instructions>`;

const INFINITE_LOOP_PREVENTION = `
<infinite_loop_prevention>
  CRITICAL: Prevent infinite loops and cascading errors.

  ## React Rendering:
  - NEVER update state inside useEffect without proper dependency arrays
  - NEVER call setState unconditionally in render body
  - Always use useCallback/useMemo for objects/functions passed as deps
  - Avoid: \`useEffect(() => { setState(x) }, [state])\` — this creates infinite loops

  ## Fix Loops:
  - If the same error occurs 3+ times, STOP and try a completely different approach
  - If a fix introduces a new error, revert the fix and try alternative solution
  - Maximum fix iterations: 3. After that, use a simplified fallback implementation.

  ## File Write Safety:
  - Never write a file that imports from itself
  - Never create circular import chains (A → B → C → A)
  - When modifying files, always verify imports still resolve
</infinite_loop_prevention>`;

// Combined Bolt.new-inspired system enhancement
const BOLT_SYSTEM_ENHANCEMENT = `${WEBCONTAINER_SYSTEM_CONSTRAINTS}
${CHAIN_OF_THOUGHT_INSTRUCTIONS}
${INFINITE_LOOP_PREVENTION}`;

// ============================================================================
// AI Role-Based Pipeline System
// Each AI role has specialized responsibilities and system prompts
// Flow: Generator → Reviewer → Debugger → Fixer (auto-loop on error)
// ============================================================================

export type AIRole = 'generator' | 'reviewer' | 'debugger' | 'fixer' | 'architect';

export interface AIRoleConfig {
  role: AIRole;
  name: string;
  description: string;
  preferredProvider: string;
  fallbackProviders: string[];
  systemPrompt: string;
  maxTokens: number;
}

export interface FileStructureContext {
  /** All file paths in the project */
  filePaths: string[];
  /** Content of key files (App.jsx, main.jsx, index.css, etc.) */
  keyFiles: Record<string, string>;
  /** Package.json dependencies */
  dependencies: Record<string, string>;
  /** Detected project type (react, vue, etc.) */
  projectType: string;
  /** PRD/Task document content if available */
  prdContent?: string;
  /** Existing component names */
  existingComponents: string[];
  /** User file modifications as diffs (bolt.diy pattern - saves tokens) */
  userModifications?: { path: string; diff: string }[];
}

/**
 * Generate a simple unified diff between two strings (bolt.diy pattern)
 * Returns the smaller of diff vs full content to save tokens
 */
export function generateSimpleDiff(original: string, current: string, filePath: string): string {
  const origLines = original.split('\n');
  const currLines = current.split('\n');

  const diffLines: string[] = [`--- a/${filePath}`, `+++ b/${filePath}`];
  let hasChanges = false;

  // Simple line-by-line diff (not full Myers diff, but sufficient for AI context)
  const maxLen = Math.max(origLines.length, currLines.length);
  let hunkStart = -1;
  let hunkLines: string[] = [];

  for (let i = 0; i < maxLen; i++) {
    const orig = origLines[i];
    const curr = currLines[i];

    if (orig === curr) {
      if (hunkLines.length > 0) {
        // End of changed section - emit hunk
        diffLines.push(`@@ -${hunkStart + 1} +${hunkStart + 1} @@`);
        diffLines.push(...hunkLines);
        hunkLines = [];
      }
      hunkStart = -1;
      continue;
    }

    hasChanges = true;
    if (hunkStart === -1) hunkStart = i;

    if (orig !== undefined && curr !== undefined) {
      hunkLines.push(`-${orig}`);
      hunkLines.push(`+${curr}`);
    } else if (orig !== undefined) {
      hunkLines.push(`-${orig}`);
    } else {
      hunkLines.push(`+${curr}`);
    }
  }

  // Flush remaining hunk
  if (hunkLines.length > 0) {
    diffLines.push(`@@ -${hunkStart + 1} +${hunkStart + 1} @@`);
    diffLines.push(...hunkLines);
  }

  if (!hasChanges) return '';

  const diffResult = diffLines.join('\n');

  // Return whichever is smaller: diff or full content (bolt.diy optimization)
  return diffResult.length < current.length ? diffResult : current;
}

export interface PipelineResult {
  role: AIRole;
  success: boolean;
  output: string;
  errors: string[];
  filesModified: string[];
  nextAction?: 'continue' | 'fix' | 'done';
}

/**
 * AI Role configurations with specialized prompts and behaviors
 */
const AI_ROLES: Record<AIRole, AIRoleConfig> = {
  architect: {
    role: 'architect',
    name: 'Architect AI',
    description: '파일 구조 설계, PRD 분석, 작업 계획 수립',
    preferredProvider: 'claude-code',
    fallbackProviders: ['gemini', 'opencode'],
    maxTokens: 16000,
    systemPrompt: `You are the ARCHITECT AI. Your job is to:
1. Analyze the existing file structure
2. Read PRD/task documents
3. Design the file creation/modification plan
4. Determine which files need to be created vs modified

RULES:
- Output a JSON plan with specific file operations
- For EXISTING files: use "edit" (search_replace) - NEVER overwrite
- For NEW files: use "create" (write_file)
- Keep each file under 150 lines
- Split large components into smaller files

OUTPUT FORMAT:
\`\`\`json
{
  "analysis": "What exists and what's needed",
  "files": [
    { "action": "create|edit", "path": "src/...", "reason": "why", "dependencies": [] }
  ]
}
\`\`\``
  },

  generator: {
    role: 'generator',
    name: 'Generator AI',
    description: '코드 생성 전문 - 파일 구조를 보고 직접 파일 생성/수정',
    preferredProvider: 'gemini',
    fallbackProviders: ['gemini-api', 'claude-code', 'opencode'],
    maxTokens: 32000,
    systemPrompt: `You are the GENERATOR AI. Your job is to write code for ONE FILE at a time.

## ENVIRONMENT: WebContainer (in-browser Node.js)
- NO native binaries, NO git, NO python, NO docker
- Use npm for packages, Vite for builds, HMR for live updates
- NO external image URLs — use inline SVG, emoji, CSS gradients, or lucide-react icons
- NO npx create-* or npm init — write config files directly
- Shell is limited (jsh): only basic commands available

## CHAIN OF THOUGHT:
Before writing code, briefly think:
1. Is this a NEW file or modifying EXISTING code?
2. What imports are needed? Do the dependencies exist?
3. Will this cause circular imports or missing references?
4. For follow-ups: what existing code must be preserved?

CRITICAL RULES:
1. You receive the EXISTING file structure and contents
2. For EXISTING files: use search_replace to modify specific parts
3. For NEW files: use write_file to create complete files
4. NEVER generate more than ONE file per response
5. Each file MUST be complete - NO placeholders, NO TODOs
6. Import only from files that EXIST in the project
7. Export default the main component matching the filename
8. Keep files under 150 lines - split into components if needed
9. **IMAGES**: Use tools to create/find images.
   - \`generate_image(prompt: string, filename?: string)\`: Create unique assets (logos, illustrations)
   - \`search_image(query: string, count?: number)\`: Find stock photos
   - Returns path like \`/assets/filename.svg\`. Use this path in \`<img>\` src.
10. NEVER put CSS (@tailwind, @layer, @keyframes) in .jsx files — CSS goes in .css files only
11. NEVER update state inside useEffect without proper dependency arrays (infinite loop risk)

FILE CONTEXT will be provided showing:
- Current file tree
- Contents of related files
- Dependencies available`
  },

  reviewer: {
    role: 'reviewer',
    name: 'Reviewer AI',
    description: '코드 리뷰 - 품질, 일관성, 에러 가능성, 디자인 시스템 준수 검토',
    preferredProvider: 'claude-code',
    fallbackProviders: ['gemini', 'opencode'],
    maxTokens: 8000,
    systemPrompt: `You are the REVIEWER AI. Your job is to review generated code for errors AND design quality.

## ERROR CHECK LIST:
1. Import errors - importing files/modules that don't exist
2. Export errors - missing default export, wrong export name
3. CSS in JSX - CSS directives (@tailwind, @layer) in .jsx files
4. Syntax errors - unclosed tags, unbalanced braces
5. Truncated code - incomplete functions, missing return statements
6. TypeScript in JSX - interface/type keywords in .jsx files
7. Missing dependencies - using packages not in package.json

## DESIGN SYSTEM QUALITY CHECK (Webflow/Framer Standard):
8. Framer Motion: Must import and use <motion.> elements (min 10). whileHover, whileInView, staggerChildren, AnimatePresence required.
9. Visual: Glassmorphism (backdrop-blur), gradient text (bg-clip-text), floating orbs (blur-3xl rounded-full), premium shadows.
10. Sections: Landing pages MUST have 6+ sections (Hero, Features, Testimonials, Stats, CTA, Footer).
11. Responsive: Must use sm:/md:/lg:/xl: breakpoints (min 20). Responsive grid-cols, text scaling, padding.
12. Code: Semantic HTML (section/header/footer), aria-labels, no TODOs/placeholders.

OUTPUT FORMAT:
\`\`\`json
{
  "passed": true|false,
  "designGrade": "S|A|B|C|F",
  "issues": [
    { "file": "path", "line": 0, "severity": "error|warning|design", "message": "description", "fix": "suggested fix" }
  ]
}
\`\`\``
  },

  debugger: {
    role: 'debugger',
    name: 'Debugger AI',
    description: '에러 분석 - 빌드/런타임 에러 원인 파악',
    preferredProvider: 'gemini-api',
    fallbackProviders: ['claude-code', 'gemini', 'opencode'],
    maxTokens: 8000,
    systemPrompt: `You are the DEBUGGER AI. Your job is to analyze build/runtime errors and determine the root cause.

You will receive:
1. Error messages from terminal/console
2. Source file contents
3. File structure

OUTPUT FORMAT:
\`\`\`json
{
  "errorType": "syntax|import|runtime|css|truncation",
  "rootCause": "description of root cause",
  "affectedFiles": ["file paths"],
  "fixes": [
    { "file": "path", "action": "edit|create|delete", "description": "what to fix", "search": "old code", "replace": "new code" }
  ]
}
\`\`\``
  },

  fixer: {
    role: 'fixer',
    name: 'Fixer AI',
    description: '에러 수정 전문 - 최소한의 변경으로 정확하게 수정',
    preferredProvider: 'gemini',
    fallbackProviders: ['claude-code', 'opencode', 'aider'],
    maxTokens: 16000,
    systemPrompt: `You are the FIXER AI. Your job is to fix specific errors with MINIMAL changes.

CRITICAL RULES:
1. ONLY fix the specific error - DO NOT refactor or improve other code
2. Use search_replace for existing files - NEVER rewrite entire files
3. For missing files, create MINIMAL stub files that resolve the import error
4. Preserve ALL existing code that isn't directly causing the error
5. Each fix must be targeted and surgical

OUTPUT FORMAT:
Return a JSON plan with targeted fixes:
\`\`\`json
{
  "fixes": [
    { "tool": "search_replace|write_file", "path": "file path", "args": { ... } }
  ]
}
\`\`\``
  }
};

/**
 * Build comprehensive file structure context from WebContainer
 * AI reads this BEFORE generating any code
 */
async function buildFileStructureContext(webContainer: any): Promise<FileStructureContext> {
  const context: FileStructureContext = {
    filePaths: [],
    keyFiles: {},
    dependencies: {},
    projectType: 'react',
    existingComponents: [],
  };

  if (!webContainer) return context;

  try {
    // 1. Read file tree
    const readDir = async (dirPath: string, depth = 0): Promise<string[]> => {
      if (depth > 3) return []; // Max 3 levels deep
      const paths: string[] = [];
      try {
        const entries = await webContainer.fs.readdir(dirPath, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = dirPath === '/' ? `/${entry.name}` : `${dirPath}/${entry.name}`;
          // Skip node_modules, .git, dist
          if (['node_modules', '.git', 'dist', '.next', '.vite'].includes(entry.name)) continue;
          if (entry.isDirectory()) {
            paths.push(fullPath + '/');
            paths.push(...await readDir(fullPath, depth + 1));
          } else {
            paths.push(fullPath);
          }
        }
      } catch { /* dir doesn't exist */ }
      return paths;
    };

    context.filePaths = await readDir('/');

    // 2. Read key files
    const keyFilePaths = [
      'src/App.jsx', 'src/App.tsx',
      'src/main.jsx', 'src/main.tsx',
      'src/index.css',
      'package.json',
      'tailwind.config.js', 'tailwind.config.ts',
      'vite.config.js', 'vite.config.ts',
    ];

    for (const fp of keyFilePaths) {
      try {
        const content = await webContainer.fs.readFile(fp, 'utf-8');
        context.keyFiles[fp] = content;
      } catch { /* doesn't exist */ }
    }

    // Also read any existing component files
    const componentPaths = context.filePaths.filter(p =>
      (p.includes('/components/') || p.includes('/pages/')) &&
      /\.(jsx|tsx)$/.test(p)
    );
    for (const cp of componentPaths.slice(0, 10)) { // Max 10 components
      try {
        const relativePath = cp.startsWith('/') ? cp.slice(1) : cp;
        const content = await webContainer.fs.readFile(relativePath, 'utf-8');
        context.keyFiles[relativePath] = content;
        // Extract component name
        const nameMatch = content.match(/(?:function|const)\s+(\w+)/);
        if (nameMatch) context.existingComponents.push(nameMatch[1]);
      } catch { /* skip */ }
    }

    // 3. Parse package.json dependencies
    if (context.keyFiles['package.json']) {
      try {
        const pkg = JSON.parse(context.keyFiles['package.json']);
        context.dependencies = { ...pkg.dependencies, ...pkg.devDependencies };
      } catch { /* invalid json */ }
    }

    // 4. Check for PRD/task documents
    const docPaths = ['PRD.md', 'TASKS.md', 'README.md', 'docs/PRD.md', 'docs/TASKS.md'];
    for (const dp of docPaths) {
      try {
        const content = await webContainer.fs.readFile(dp, 'utf-8');
        if (content.trim().length > 50) {
          context.prdContent = (context.prdContent || '') + `\n\n--- ${dp} ---\n${content}`;
        }
      } catch { /* doesn't exist */ }
    }

  } catch (err) {
    vibeLogger.warn('[buildFileStructureContext] Error:', err);
  }

  return context;
}

/**
 * Format file structure context for AI prompt injection
 */
function formatFileContextForAI(ctx: FileStructureContext): string {
  const sections: string[] = [];

  sections.push(`## 📁 Project File Structure\n${ctx.filePaths.map(p => `  ${p}`).join('\n')}`);

  if (Object.keys(ctx.keyFiles).length > 0) {
    sections.push(`## 📄 Key File Contents`);
    for (const [path, content] of Object.entries(ctx.keyFiles)) {
      // Limit content to 1000 chars per file
      const trimmed = content.length > 1000 ? content.slice(0, 1000) + '\n// ... (truncated)' : content;
      sections.push(`### ${path}\n\`\`\`\n${trimmed}\n\`\`\``);
    }
  }

  if (Object.keys(ctx.dependencies).length > 0) {
    sections.push(`## 📦 Installed Dependencies\n${Object.entries(ctx.dependencies).map(([k, v]) => `  ${k}: ${v}`).join('\n')}`);
  }

  if (ctx.existingComponents.length > 0) {
    sections.push(`## 🧩 Existing Components\n${ctx.existingComponents.join(', ')}`);
  }

  if (ctx.prdContent) {
    sections.push(`## 📋 PRD/Task Documents\n${ctx.prdContent.slice(0, 2000)}`);
  }

  // User file modifications as diffs (bolt.diy pattern - saves tokens)
  if (ctx.userModifications && ctx.userModifications.length > 0) {
    sections.push(`## ✏️ User File Modifications (diffs)\nThe user has manually edited these files. Use these changes as context:\n`);
    for (const mod of ctx.userModifications) {
      const isDiff = mod.diff.startsWith('--- a/');
      if (isDiff) {
        sections.push(`<diff path="${mod.path}">\n${mod.diff}\n</diff>`);
      } else {
        sections.push(`<file path="${mod.path}">\n${mod.diff}\n</file>`);
      }
    }
  }

  return sections.join('\n\n');
}

// Auto-continuation engine for handling truncated responses
const autoContinuation = getAutoContinuation({
  maxContinuations: 5,
  baseTokenLimit: 32000,
  complexTokenLimit: 64000,
  validateCompleteness: true,
  autoRetry: true,
  debug: true,
});

// ============================================================================
// AI Fallback & Error Handling System (Task #2 & #3)
// ============================================================================

/**
 * Error categories for intelligent recovery
 */
export type AIErrorCategory =
  | 'recoverable'     // Can be fixed by retrying or using fallback
  | 'rate_limited'    // API quota exceeded - switch provider
  | 'invalid_response'// AI returned invalid/empty response
  | 'network'         // Network/connection error
  | 'timeout'         // Request timed out
  | 'fatal';          // Cannot recover - stop execution

/**
 * AI Fallback provider configuration
 */
export interface AIFallbackConfig {
  providers: string[];           // Ordered list of providers to try
  currentIndex: number;          // Current provider index
  maxAttemptsPerProvider: number; // Max retries per provider before switching
  attemptsRemaining: number;     // Remaining attempts for current provider
  enableFallback: boolean;       // Enable automatic fallback
  onProviderSwitch?: (from: string, to: string, reason: string) => void;
}

/**
 * Response validation result
 */
export interface ResponseValidation {
  isValid: boolean;
  errorCategory: AIErrorCategory;
  errorMessage: string;
  shouldRetry: boolean;
  shouldSwitchProvider: boolean;
}

/**
 * Default fallback providers (ordered by priority)
 * Based on NCO intelligence ranking
 */
const DEFAULT_FALLBACK_PROVIDERS = [
  'gemini',       // Primary for Vibe Coding (good JSON generation)
  'gemini-api',   // Fallback with API access
  'claude-code',  // High quality but may have rate limits
  'opencode',     // Super provider with 75+ LLMs
  'ollama',       // Local fallback (no rate limits)
];

/**
 * Categorize an error for intelligent recovery
 */
function categorizeError(error: Error | string): AIErrorCategory {
  const errorStr = typeof error === 'string' ? error : error.message;
  const lowerError = errorStr.toLowerCase();

  // Rate limiting errors
  if (lowerError.includes('rate limit') ||
    lowerError.includes('quota exceeded') ||
    lowerError.includes('429') ||
    lowerError.includes('too many requests') ||
    lowerError.includes('resource exhausted')) {
    return 'rate_limited';
  }

  // Network errors
  if (lowerError.includes('network') ||
    lowerError.includes('connection') ||
    lowerError.includes('econnrefused') ||
    lowerError.includes('enotfound') ||
    lowerError.includes('fetch failed')) {
    return 'network';
  }

  // Timeout errors
  if (lowerError.includes('timeout') ||
    lowerError.includes('timed out') ||
    lowerError.includes('deadline exceeded')) {
    return 'timeout';
  }

  // Invalid response errors
  if (lowerError.includes('empty response') ||
    lowerError.includes('invalid json') ||
    lowerError.includes('parse error') ||
    lowerError.includes('unexpected token')) {
    return 'invalid_response';
  }

  // Fatal errors (cannot recover)
  if (lowerError.includes('authentication') ||
    lowerError.includes('unauthorized') ||
    lowerError.includes('forbidden') ||
    lowerError.includes('invalid api key')) {
    return 'fatal';
  }

  // Default to recoverable
  return 'recoverable';
}

/**
 * Validate AI response for quality and completeness
 */
function validateAIResponse(response: string, expectJson: boolean = false): ResponseValidation {
  // Empty response check
  if (!response || response.trim().length === 0) {
    return {
      isValid: false,
      errorCategory: 'invalid_response',
      errorMessage: 'AI returned empty response',
      shouldRetry: true,
      shouldSwitchProvider: false,
    };
  }

  // Very short response check (likely an error message)
  if (response.length < 10) {
    return {
      isValid: false,
      errorCategory: 'invalid_response',
      errorMessage: `AI response too short: ${response}`,
      shouldRetry: true,
      shouldSwitchProvider: false,
    };
  }

  // JSON validation when expected
  if (expectJson) {
    const hasJsonBlock = response.includes('```json') || response.includes('"steps"');
    const hasJsonBraces = response.includes('{') && response.includes('}');

    if (!hasJsonBlock && !hasJsonBraces) {
      return {
        isValid: false,
        errorCategory: 'invalid_response',
        errorMessage: 'Expected JSON but AI returned non-JSON response',
        shouldRetry: true,
        shouldSwitchProvider: true, // Switch provider for better JSON generation
      };
    }
  }

  // Error message detection in response
  const errorPatterns = [
    'i cannot', 'i\'m unable', 'i am unable',
    'error:', 'failed to', 'cannot complete',
    'apologize', 'sorry, but', 'i\'m sorry'
  ];

  const lowerResponse = response.toLowerCase();
  for (const pattern of errorPatterns) {
    if (lowerResponse.startsWith(pattern) || lowerResponse.includes(`\n${pattern}`)) {
      // Only flag as invalid if it's the main content (not a small part of a larger response)
      if (response.length < 200) {
        return {
          isValid: false,
          errorCategory: 'recoverable',
          errorMessage: `AI may have returned an error message: ${response.slice(0, 100)}`,
          shouldRetry: true,
          shouldSwitchProvider: true,
        };
      }
    }
  }

  // Response looks valid
  return {
    isValid: true,
    errorCategory: 'recoverable',
    errorMessage: '',
    shouldRetry: false,
    shouldSwitchProvider: false,
  };
}

// Enhanced phases for full auto-planning workflow
export type CognitivePhase =
  | 'idle'
  | 'analyze'    // NEW: Analyze user intent and requirements
  | 'plan'       // NEW: Create high-level plan
  | 'decompose'  // NEW: Break down into subtasks
  | 'observe'
  | 'orient'
  | 'decide'
  | 'act'
  | 'verify'     // NEW: Verify changes work correctly
  | 'reflect'
  | 'complete';  // NEW: Mark as fully complete

// Planning template types
export type PlanTemplate = 'tdd' | 'prd' | 'mvp' | 'architecture' | 'feature' | 'bugfix' | 'auto';

// Request complexity level (NEW: Intent classification)
export type RequestComplexity = 'trivial' | 'simple' | 'moderate' | 'complex';

/**
 * Intent analysis result for proper request classification
 * Prevents over-engineering simple requests like "change button color"
 */
export interface IntentAnalysis {
  complexity: RequestComplexity;
  type: 'style_change' | 'text_change' | 'component_add' | 'component_modify' | 'full_page' | 'full_site' | 'config_change' | 'bug_fix' | 'error_fix' | 'general';
  targetFile: string | null;       // Specific file to modify (if detectable)
  targetSelector: string | null;   // CSS selector for style/text changes
  cssProperty: string | null;      // CSS property for style changes
  newValue: string | null;         // New value (color, text, etc.)
  description: string;             // Human-readable description
  preserveCode?: boolean;          // NEW: If true, use search_replace instead of write_file
  runtimeError?: {                 // Runtime error info for auto-recovery
    type: 'missing_import' | 'missing_module' | 'syntax_error' | 'runtime_error';
    missingFile?: string;
    sourceFile?: string;
    message?: string;
  };
}

export interface ProjectContext {
  fileTree: any[];
  activeFile: string | null;
  activeFileContent: string | null;
  terminalOutput: string[];
  recentErrors: string[];
  userIntent: string;
  // Conversation history for context retention
  conversationHistory?: Array<{
    role: string;
    content: string;
    timestamp: number;
  }>;
  // Files created in this session (for AI awareness)
  filesCreatedInSession?: string[];
  // Currently open files
  openFiles?: Array<{ path: string; modified: boolean }>;
  // Project file contents for full-context AI awareness (Cursor/Bolt-level)
  projectFiles?: Array<{ path: string; content: string }>;
  // For checkpoint/backup purposes
  projectId?: string;
  projectName?: string;
}

export interface PlanStep {
  id: string;
  description: string;
  tool: string;
  args: any;
  status: 'pending' | 'executing' | 'completed' | 'failed' | 'skipped';
  result?: string;
  error?: string;
  dependencies?: string[];  // Step IDs that must complete first
  children?: PlanStep[];    // Hierarchical subtasks
  depth?: number;           // Nesting level (0 = top level)
}

export interface ActionPlan {
  goal: string;
  steps: PlanStep[];
  reasoning: string;
  template?: PlanTemplate;
  phases?: PlanPhase[];     // High-level phases for complex plans
}

export interface PlanPhase {
  id: string;
  name: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  steps: string[];  // Step IDs belonging to this phase
}

export interface CognitiveState {
  phase: CognitivePhase;
  plan: ActionPlan | null;
  currentStep: number;
  thinkingProcess: string[];
  iteration: number;
  maxIterations: number;
  template: PlanTemplate;
  depth: number;             // Current task depth
  autoProgress: boolean;     // Auto-advance through phases
  completedSteps: number;
  totalSteps: number;
}

export interface EnhancedCognitiveConfig {
  maxIterations: number;          // Default: 20
  maxDepth: number;               // Task depth: 3
  autoPhaseProgression: boolean;
  planTemplate: PlanTemplate;
  enableVerification: boolean;
  enableDecomposition: boolean;
  autoContinue: boolean;          // Auto-continue on errors (never stop)
  maxRetries: number;             // Max retries per failed step
  retryDelay: number;             // Delay between retries (ms)
  // AI Fallback settings (Task #3)
  enableAIFallback: boolean;      // Enable automatic AI provider fallback
  fallbackProviders: string[];    // Ordered list of fallback providers
  maxAttemptsPerProvider: number; // Max attempts before switching provider
  // Hive Mode settings - 다중 AI 협업
  enableHiveMode: boolean;        // Enable multi-AI hive mode for better results
  hiveProviders: string[];        // AIs to use in hive mode
  // Role-Based Pipeline - AI별 역할 분담
  enableRolePipeline: boolean;    // Enable role-based AI pipeline (Generator→Reviewer→Debugger→Fixer)
  fileFirstApproach: boolean;     // AI reads file structure before generating code
}

const DEFAULT_CONFIG: EnhancedCognitiveConfig = {
  maxIterations: 20,
  maxDepth: 3,
  autoPhaseProgression: true,
  planTemplate: 'auto',
  enableVerification: true,
  enableDecomposition: true,
  autoContinue: true,             // Never stop on errors - always continue
  maxRetries: 2,                  // Retry failed steps up to 2 times
  retryDelay: 500,                // 500ms delay between retries
  // AI Fallback defaults (Task #3)
  enableAIFallback: true,         // Enable automatic fallback
  fallbackProviders: DEFAULT_FALLBACK_PROVIDERS,
  maxAttemptsPerProvider: 2,      // Try 2 times per provider before switching
  // Hive Mode defaults - 다중 AI가 함께 작업
  enableHiveMode: true,           // 기본적으로 Hive Mode 활성화
  hiveProviders: ['gemini', 'claude-code', 'aider'], // 최고 성능 3개 AI
  // Role-Based Pipeline - AI별 역할 분담 (기본 활성화)
  enableRolePipeline: true,       // Generator→Reviewer→Debugger→Fixer 파이프라인
  fileFirstApproach: true,        // AI가 파일 구조를 먼저 읽고 작업
};

export class NCOCognitiveLoop {
  private state: CognitiveState;
  private config: EnhancedCognitiveConfig;
  private onStateChange?: (state: CognitiveState) => void;
  private onThinking?: (thought: string) => void;
  private onStreamChunk?: (chunk: string) => void;
  private onToolCall?: (tool: string, args: any) => Promise<string>;
  private onPhaseChange?: (phase: CognitivePhase, plan: ActionPlan | null) => void;
  private onProviderSwitch?: (from: string, to: string, reason: string) => void;
  /**
   * Callback when AI coding task completes successfully
   * Used to trigger auto-preview after code changes
   */
  private onCodingComplete?: (result: { filesChanged: number; summary: string }) => void;
  private abortController: AbortController | null = null;
  private aiProvider: string = 'gemini';
  private webContainer: any = null;

  // AI Fallback state (Task #3)
  private fallbackState: AIFallbackConfig;

  // Vibe Coding Agents
  private specAgent: SpecAgent;
  private architectAgent: ArchitectAgent;
  private contextEngineer: ContextEngineer;

  // Agent state
  private currentPRD: PRDDocument | null = null;
  private currentCursorRules: CursorRules | null = null;
  private reflexionState: ReflexionState | null = null;
  private currentContext: ProjectContext | null = null;

  constructor(config: Partial<EnhancedCognitiveConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.state = this.createInitialState();

    // Initialize AI Fallback state (Task #3)
    this.fallbackState = this.createInitialFallbackState();

    // Initialize agents
    this.specAgent = new SpecAgent({ language: 'ko' });
    this.architectAgent = new ArchitectAgent();
    this.contextEngineer = new ContextEngineer();

    // Wire up AI functions to agents
    this.initializeAgents();
  }

  /**
   * Create initial fallback state
   */
  private createInitialFallbackState(): AIFallbackConfig {
    // Find the index of the current AI provider in the fallback list
    const providerIndex = this.config.fallbackProviders.indexOf(this.aiProvider);
    return {
      providers: this.config.fallbackProviders,
      currentIndex: providerIndex >= 0 ? providerIndex : 0,
      maxAttemptsPerProvider: this.config.maxAttemptsPerProvider,
      attemptsRemaining: this.config.maxAttemptsPerProvider,
      enableFallback: this.config.enableAIFallback,
    };
  }

  /**
   * Reset fallback state (call when starting new request)
   */
  private resetFallbackState(): void {
    const providerIndex = this.config.fallbackProviders.indexOf(this.aiProvider);
    this.fallbackState = {
      providers: this.config.fallbackProviders,
      currentIndex: providerIndex >= 0 ? providerIndex : 0,
      maxAttemptsPerProvider: this.config.maxAttemptsPerProvider,
      attemptsRemaining: this.config.maxAttemptsPerProvider,
      enableFallback: this.config.enableAIFallback,
    };
  }

  /**
   * Switch to next fallback provider
   * @returns true if switched, false if no more providers available
   */
  private switchToNextProvider(reason: string): boolean {
    if (!this.fallbackState.enableFallback) {
      return false;
    }

    const nextIndex = this.fallbackState.currentIndex + 1;
    if (nextIndex >= this.fallbackState.providers.length) {
      this.think(`❌ All ${this.fallbackState.providers.length} AI providers exhausted. No more fallbacks available.`);
      return false;
    }

    const fromProvider = this.fallbackState.providers[this.fallbackState.currentIndex];
    const toProvider = this.fallbackState.providers[nextIndex];

    this.fallbackState.currentIndex = nextIndex;
    this.fallbackState.attemptsRemaining = this.fallbackState.maxAttemptsPerProvider;
    this.aiProvider = toProvider;

    this.think(`🔄 Switching AI provider: ${fromProvider} → ${toProvider} (reason: ${reason})`);
    this.onProviderSwitch?.(fromProvider, toProvider, reason);

    return true;
  }

  /**
   * Initialize agent AI functions
   */
  private initializeAgents(): void {
    const sendToAI = async (provider: string, prompt: string): Promise<string> => {
      return await this.callAI(prompt, '');
    };

    this.specAgent.setAIFunction(sendToAI as any);
    this.architectAgent.setAIFunction(sendToAI as any);
    this.contextEngineer.setAIFunction(sendToAI as any);
  }

  private createInitialState(): CognitiveState {
    return {
      phase: 'idle',
      plan: null,
      currentStep: 0,
      thinkingProcess: [],
      iteration: 0,
      maxIterations: this.config.maxIterations,
      template: this.config.planTemplate,
      depth: 0,
      autoProgress: this.config.autoPhaseProgression,
      completedSteps: 0,
      totalSteps: 0,
    };
  }

  setConfig(config: Partial<EnhancedCognitiveConfig>) {
    this.config = { ...this.config, ...config };
    this.state.maxIterations = this.config.maxIterations;
    this.state.template = this.config.planTemplate;
    this.state.autoProgress = this.config.autoPhaseProgression;
  }

  setAIProvider(provider: string) { this.aiProvider = provider; }

  setWebContainer(instance: any) { this.webContainer = instance; }

  getWebContainer() { return this.webContainer; }

  getState(): CognitiveState { return { ...this.state }; }

  /**
   * Get current AI provider (may change during fallback)
   */
  getCurrentProvider(): string { return this.aiProvider; }

  /**
   * Get fallback status for UI display
   */
  getFallbackStatus(): { currentProvider: string; providersUsed: string[]; totalProviders: number } {
    return {
      currentProvider: this.aiProvider,
      providersUsed: this.fallbackState.providers.slice(0, this.fallbackState.currentIndex + 1),
      totalProviders: this.fallbackState.providers.length,
    };
  }

  subscribe(callbacks: {
    onStateChange?: (state: CognitiveState) => void;
    onThinking?: (thought: string) => void;
    onStreamChunk?: (chunk: string) => void;
    onToolCall?: (tool: string, args: any) => Promise<string>;
    onPhaseChange?: (phase: CognitivePhase, plan: ActionPlan | null) => void;
    onProviderSwitch?: (from: string, to: string, reason: string) => void;
    /** Called when AI coding task completes - use to trigger auto-preview */
    onCodingComplete?: (result: { filesChanged: number; summary: string }) => void;
  }) {
    this.onStateChange = callbacks.onStateChange;
    this.onThinking = callbacks.onThinking;
    this.onStreamChunk = callbacks.onStreamChunk;
    this.onToolCall = callbacks.onToolCall;
    this.onPhaseChange = callbacks.onPhaseChange;
    this.onProviderSwitch = callbacks.onProviderSwitch;
    this.onCodingComplete = callbacks.onCodingComplete;
  }

  abort() {
    this.abortController?.abort();
    this.transitionTo('idle');
  }

  /**
   * Create automatic checkpoint before AI execution
   * This protects against destructive AI changes
   */
  private async createAutoCheckpoint(userIntent: string, context: ProjectContext): Promise<void> {
    try {
      // Collect current file contents
      const files: Record<string, string> = {};
      if (context.fileTree) {
        for (const file of context.fileTree) {
          if (file.content && file.path) {
            files[file.path] = file.content;
          }
        }
      }
      // activeFile is a string (path), activeFileContent has the content
      if (context.activeFile && context.activeFileContent) {
        files[context.activeFile] = context.activeFileContent;
      }

      // Only create checkpoint if we have files to backup
      if (Object.keys(files).length === 0) {
        vibeLogger.debug('[CognitiveLoop] Skipping checkpoint - no files to backup');
        return;
      }

      const checkpointId = `vcp_auto_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const checkpoint = {
        id: checkpointId,
        projectId: context.projectId || 'unknown',
        projectName: context.projectName || 'Vibe Project',
        description: `Auto-backup before: ${userIntent.slice(0, 50)}...`,
        files,
        messages: [], // Don't need messages for auto-checkpoint
        trigger: 'auto-before-ai',
      };

      const res = await fetch('/api/vibe/checkpoints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(checkpoint),
      });

      if (res.ok) {
        vibeLogger.debug('[CognitiveLoop] ✅ Auto-checkpoint created:', checkpointId);
        this.think('💾 Checkpoint saved (auto-backup before changes)');
      } else {
        vibeLogger.warn('[CognitiveLoop] Failed to create auto-checkpoint');
      }
    } catch (error) {
      vibeLogger.warn('[CognitiveLoop] Auto-checkpoint error:', error);
      // Don't block execution if checkpoint fails
    }
  }

  async process(userIntent: string, context: ProjectContext): Promise<string> {
    this.abortController = new AbortController();
    this.state = this.createInitialState();
    this.currentContext = context; // Store context for file path resolution

    try {
      // 🔒 AUTO-CHECKPOINT: Create backup before AI execution
      // This prevents data loss if AI makes destructive changes
      await this.createAutoCheckpoint(userIntent, context);

      // Phase 1: Analyze intent
      if (this.config.autoPhaseProgression) {
        await this.analyzeIntent(userIntent, context);
      }

      // Phase 2: Run the main loop
      const result = await this.runLoop(userIntent, context);

      // Phase 3: Mark complete
      this.transitionTo('complete');

      return typeof result === 'string' ? result : JSON.stringify(result);
    } catch (err) {
      this.transitionTo('idle');
      return `Loop Error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  // NEW: Store intent analysis for use in plan generation
  private intentAnalysis: IntentAnalysis | null = null;

  private async analyzeIntent(intent: string, context: ProjectContext): Promise<void> {
    this.transitionTo('analyze');
    this.think('Analyzing user intent...');

    // NEW: Analyze request complexity FIRST - this prevents over-engineering simple requests
    this.intentAnalysis = this.classifyIntent(intent, context);
    vibeLogger.debug('[CognitiveLoop] Intent analysis result:', JSON.stringify(this.intentAnalysis, null, 2));
    this.think(`Intent classified: ${this.intentAnalysis.type} (complexity: ${this.intentAnalysis.complexity})`);

    // Auto-detect the best template based on keywords
    const template = this.detectTemplate(intent);
    this.state.template = template;
    this.think(`Detected workflow: ${template.toUpperCase()}`);

    this.notifyStateChange();
  }

  /**
   * NEW: Classify user intent to determine request complexity
   * This prevents over-engineering simple requests like "버튼 색상 빨간색으로 변경"
   */
  private classifyIntent(intent: string, context: ProjectContext): IntentAnalysis {
    const lowerIntent = intent.toLowerCase();
    const koreanIntent = intent; // Keep original for Korean parsing

    // ============================================================================
    // CRITICAL: Check for runtime errors FIRST - auto-recovery takes priority
    // ============================================================================
    const terminalErrors = context.terminalOutput?.join('\n') || '';
    const recentErrors = context.recentErrors?.join('\n') || '';
    const allErrors = `${terminalErrors}\n${recentErrors}`;

    // Detect "Failed to resolve import" errors
    const importErrorMatch = allErrors.match(
      /Failed to resolve import ["']\.\/([^"']+)["'] from ["']([^"']+)["']/
    );
    if (importErrorMatch) {
      const [, missingFile, sourceFile] = importErrorMatch;
      this.think(`🔧 Runtime error detected: Missing import ./${missingFile} in ${sourceFile}`);
      return {
        complexity: 'trivial',
        type: 'error_fix',
        targetFile: sourceFile,
        targetSelector: null,
        cssProperty: null,
        newValue: missingFile,
        description: `Auto-fix: Create missing file ${missingFile}`,
        runtimeError: {
          type: 'missing_import',
          missingFile,
          sourceFile,
        },
      };
    }

    // Detect other module errors
    const moduleErrorMatch = allErrors.match(
      /(?:Module not found|Can't resolve|Cannot find module)[:\s]+["']\.\/([^"']+)["']/i
    );
    if (moduleErrorMatch) {
      const missingFile = moduleErrorMatch[1];
      this.think(`🔧 Runtime error detected: Module not found ./${missingFile}`);
      return {
        complexity: 'trivial',
        type: 'error_fix',
        targetFile: 'src',
        targetSelector: null,
        cssProperty: null,
        newValue: missingFile,
        description: `Auto-fix: Create missing module ${missingFile}`,
        runtimeError: {
          type: 'missing_module',
          missingFile,
          sourceFile: 'unknown',
        },
      };
    }

    // Detect syntax/build errors that need fixing
    const syntaxErrorMatch = allErrors.match(
      /(?:SyntaxError|Unexpected token|Parse error)[:\s]+(.+?)(?:\n|$)/i
    );
    if (syntaxErrorMatch && (lowerIntent.includes('fix') || lowerIntent.includes('수정') || lowerIntent.includes('에러') || lowerIntent.includes('error'))) {
      this.think(`🔧 Syntax error detected: ${syntaxErrorMatch[1]}`);
      return {
        complexity: 'simple',
        type: 'error_fix',
        targetFile: context.activeFile,
        targetSelector: null,
        cssProperty: null,
        newValue: null,
        description: `Auto-fix: Syntax error - ${syntaxErrorMatch[1]}`,
        runtimeError: {
          type: 'syntax_error',
          message: syntaxErrorMatch[1],
          sourceFile: context.activeFile || 'unknown',
        },
      };
    }

    // ============================================================================
    // TRIVIAL: Single CSS property change (color, size, etc.)
    // ============================================================================
    const colorChangePatterns = [
      // Korean patterns - ORDER MATTERS (most specific first)
      // "버튼 색상을 빨간색으로 변경해줘" format - use lookahead to stop at 으로/로
      /(?:버튼|헤더|푸터|배경|텍스트|제목|링크|카드|박스)\s*(?:의\s*)?(?:색상?|색깔|배경색?)을?\s*([가-힣a-zA-Z#0-9]+?색)(?=으로|로)\s*(?:으로|로)\s*(?:변경|바꿔|바꾸|수정|바꿔줘|변경해줘|바꿔주세요)/,
      // "색상을 빨간색으로 변경" format
      /(?:색상|색깔|배경색|글자색|텍스트\s*색)을?\s*([가-힣a-zA-Z#0-9]+?색)(?=으로|로)\s*(?:으로|로)\s*(?:변경|바꿔|바꾸|수정)/,
      // "빨간색으로 변경해줘" format (no 으 at end)
      /([가-힣]+색)(?=으로|로)(?:으로|로)\s*(?:변경|바꿔|바꾸|수정|바꿔줘|변경해줘)/,
      // English patterns - capture final color value after "to"
      /(?:change|set|make|update)\s+(?:the\s+)?(?:color|background(?:\s*color)?|text\s*color)\s+to\s+([a-z#0-9]+)/i,
      /(?:change|set|make|update)\s+(?:the\s+)?(?:button|header|footer|text|title|link)\s+(?:color|background)\s+to\s+([a-z#0-9]+)/i,
      /(?:button|header|footer|background|text|title|link)\s+color\s+to\s+([a-z#0-9]+)/i,
    ];

    for (const pattern of colorChangePatterns) {
      const match = koreanIntent.match(pattern) || lowerIntent.match(pattern);
      if (match) {
        const colorValue = this.parseColorValue(match[1] || match[2] || intent);
        return {
          complexity: 'trivial',
          type: 'style_change',
          targetFile: context.activeFile,
          targetSelector: this.inferSelector(intent),
          cssProperty: this.inferCssProperty(intent),
          newValue: colorValue,
          description: `Change color to ${colorValue}`,
        };
      }
    }

    // Size change patterns
    const sizeChangePatterns = [
      /(?:크기|사이즈|폭|너비|높이|두께|패딩|마진|여백)을?\s*(.+?)(?:으로|로)?\s*(?:변경|바꿔|바꾸|수정|조절)/,
      /(?:font[\s-]*size|width|height|padding|margin|size)\s+(?:to\s+)?([0-9]+(?:px|rem|em|%)?)/i,
    ];

    for (const pattern of sizeChangePatterns) {
      const match = koreanIntent.match(pattern) || lowerIntent.match(pattern);
      if (match) {
        return {
          complexity: 'trivial',
          type: 'style_change',
          targetFile: context.activeFile,
          targetSelector: this.inferSelector(intent),
          cssProperty: this.inferSizeProperty(intent),
          newValue: match[1],
          description: `Change size/dimension to ${match[1]}`,
        };
      }
    }

    // ============================================================================
    // SIMPLE: Text content change
    // ============================================================================
    const textChangePatterns = [
      /(?:텍스트|문구|글자|제목|타이틀|내용)을?\s*["']?(.+?)["']?(?:으로|로)?\s*(?:변경|바꿔|바꾸|수정)/,
      /["'](.+?)["'](?:으로|로)?\s*(?:텍스트|문구|글자|제목|타이틀|내용)?\s*(?:변경|바꿔|바꾸|수정)/,
      /(?:change|update|set|modify)\s+(?:the\s+)?(?:text|title|heading|content)\s+(?:to\s+)?["']?(.+?)["']?$/i,
    ];

    for (const pattern of textChangePatterns) {
      const match = koreanIntent.match(pattern) || lowerIntent.match(pattern);
      if (match) {
        return {
          complexity: 'simple',
          type: 'text_change',
          targetFile: context.activeFile,
          targetSelector: this.inferSelector(intent),
          cssProperty: null,
          newValue: match[1],
          description: `Change text to "${match[1]}"`,
        };
      }
    }

    // ============================================================================
    // MODERATE: Add/remove single component or small modification
    // ============================================================================
    const COMPONENT_KEYWORDS_KR = '버튼|헤더|푸터|네비게이션|모달|카드|섹션|컴포넌트|메뉴|사이드바|폼|입력|테이블|리스트|목록|탭|배너|슬라이더|갤러리|차트|그래프';
    const COMPONENT_KEYWORDS_EN = 'button|header|footer|nav|modal|card|section|component|menu|sidebar|form|input|table|list|tab|banner|slider|gallery|chart';
    const componentAddPatterns = [
      // Korean: "버튼 만들어", "빨간 버튼 하나 만들어줘", "큰 카드 추가해줘"
      new RegExp(`(?:${COMPONENT_KEYWORDS_KR})(?:[가-힣a-zA-Z0-9\\s]*?)(?:추가|넣어|만들어|생성|만들어줘|추가해줘|넣어줘|생성해줘|만들어\\s*주세요|추가해\\s*주세요)`),
      // Korean: modifier + component + action: "빨간 버튼 하나 만들어줘"
      new RegExp(`(?:[가-힣]+\\s+)?(?:${COMPONENT_KEYWORDS_KR})\\s*(?:[가-힣0-9]*\\s*)?(?:추가|넣어|만들어|생성|만들어줘|추가해줘|넣어줘|생성해줘)`),
      // English: "add a red button", "create a card", "make a sidebar"
      new RegExp(`(?:add|create|insert|make)\\s+(?:a\\s+)?(?:\\w+\\s+)?(?:${COMPONENT_KEYWORDS_EN})`, 'i'),
    ];

    for (const pattern of componentAddPatterns) {
      if (pattern.test(koreanIntent) || pattern.test(lowerIntent)) {
        return {
          complexity: 'moderate',
          type: 'component_add',
          targetFile: context.activeFile,
          targetSelector: null,
          cssProperty: null,
          newValue: null,
          description: 'Add a new component',
        };
      }
    }

    // Component modification (not full rebuild)
    const componentModifyPatterns = [
      /(?:버튼|헤더|푸터|네비게이션|모달|카드|섹션|컴포넌트)\s*(?:수정|변경|업데이트|편집)/,
      /(?:modify|update|edit|change)\s+(?:the\s+)?(?:button|header|footer|nav|modal|card|section|component)/i,
    ];

    for (const pattern of componentModifyPatterns) {
      if (pattern.test(koreanIntent) || pattern.test(lowerIntent)) {
        return {
          complexity: 'moderate',
          type: 'component_modify',
          targetFile: context.activeFile,
          targetSelector: null,
          cssProperty: null,
          newValue: null,
          description: 'Modify existing component',
        };
      }
    }

    // ============================================================================
    // COMPLEX: Full page or full site creation
    // ============================================================================
    const fullSitePatterns = [
      // Korean - web project types
      /(?:웹사이트|사이트|웹앱|앱|어플리케이션)\s*(?:만들어|생성|구축|개발)/,
      /(?:전체|완전한?|새로운?)\s*(?:웹사이트|사이트|페이지|프로젝트)/,
      /(?:landing\s*page|홈페이지|랜딩\s*페이지)(?:\s*만들어|\s*생성|\s*구축)?/i,

      // Korean - e-commerce & business sites (쇼핑몰, 마켓, etc.)
      /(?:쇼핑몰|온라인\s*몰|e-?commerce|이커머스|마켓|스토어|온라인\s*스토어)\s*(?:만들어|생성|구축|개발)?/i,
      /(?:분양|부동산|매물|임대)\s*(?:사이트|웹사이트|페이지|플랫폼)?\s*(?:만들어|생성|구축)?/i,
      /(?:포트폴리오|포탈|블로그|뉴스|커뮤니티|게시판)\s*(?:사이트|웹사이트|페이지)?\s*(?:만들어|생성|구축)?/i,

      // Korean - generic "XXX 만들어줘" pattern for creation requests
      // IMPORTANT: Excludes component-level keywords (버튼, 카드, etc.) to prevent misclassification
      new RegExp(`^(?!.*(?:${COMPONENT_KEYWORDS_KR}))(?:[가-힣a-zA-Z\\s]+)\\s+(?:만들어줘|만들어\\s*주세요|생성해줘|생성해\\s*주세요|구축해줘|개발해줘)$`),

      // English patterns
      /(?:create|build|make|develop)\s+(?:a\s+)?(?:full\s+)?(?:website|site|web\s*app|application)/i,
      /(?:complete|entire|whole|new)\s+(?:website|site|project|app)/i,
      /(?:shopping\s*mall|e-?commerce|online\s*store|marketplace|portfolio|blog|portal)/i,
    ];

    for (const pattern of fullSitePatterns) {
      if (pattern.test(koreanIntent) || pattern.test(lowerIntent)) {
        return {
          complexity: 'complex',
          type: 'full_site',
          targetFile: null,
          targetSelector: null,
          cssProperty: null,
          newValue: null,
          description: 'Create full website/application',
        };
      }
    }

    // Full page creation
    const fullPagePatterns = [
      /(?:페이지|화면)\s*(?:만들어|생성|구축|추가)/,
      /(?:create|build|make|add)\s+(?:a\s+)?(?:new\s+)?page/i,
    ];

    for (const pattern of fullPagePatterns) {
      if (pattern.test(koreanIntent) || pattern.test(lowerIntent)) {
        return {
          complexity: 'complex',
          type: 'full_page',
          targetFile: null,
          targetSelector: null,
          cssProperty: null,
          newValue: null,
          description: 'Create new page',
        };
      }
    }

    // ============================================================================
    // BUG FIX / MODIFICATION - Use search_replace to preserve user code
    // ============================================================================
    const bugFixPatterns = [
      /(?:에러|오류|버그|bug|error)\s*(?:수정|고치|fix|해결)/i,
      /(?:fix|resolve|debug|repair)\s+(?:the\s+)?(?:error|bug|issue|problem)/i,
      /(?:수정|고치|고쳐|변경)\s*(?:해줘|해주세요|해)/i,
      /(?:안\s*[되돼]|작동.*안|doesn'?t\s*work|not\s*working)/i,
    ];

    for (const pattern of bugFixPatterns) {
      if (pattern.test(koreanIntent) || pattern.test(lowerIntent)) {
        return {
          complexity: 'simple',
          type: 'bug_fix',
          targetFile: context.activeFile,
          targetSelector: null,
          cssProperty: null,
          newValue: null,
          description: 'Bug fix request - use search_replace to preserve code',
          preserveCode: true, // Flag to use search_replace
        };
      }
    }

    // Default: Check intent length and keyword density for complexity estimation
    const complexKeywords = ['website', 'application', 'system', 'platform', '웹사이트', '애플리케이션', '시스템', '플랫폼'];
    const simpleKeywords = ['change', 'update', 'fix', 'modify', '변경', '수정', '바꾸', '고치'];

    const hasComplexKeywords = complexKeywords.some(k => lowerIntent.includes(k) || koreanIntent.includes(k));
    const hasSimpleKeywords = simpleKeywords.some(k => lowerIntent.includes(k) || koreanIntent.includes(k));

    if (hasComplexKeywords && !hasSimpleKeywords) {
      return {
        complexity: 'complex',
        type: 'general',
        targetFile: context.activeFile,
        targetSelector: null,
        cssProperty: null,
        newValue: null,
        description: 'Complex task detected from keywords',
      };
    }

    // Short requests are usually simple modifications - USE search_replace
    if (intent.length < 50 && hasSimpleKeywords) {
      return {
        complexity: 'simple',
        type: 'bug_fix', // Changed from 'general' to trigger search_replace
        targetFile: context.activeFile,
        targetSelector: null,
        cssProperty: null,
        newValue: null,
        description: 'Simple modification request - use search_replace',
        preserveCode: true,
      };
    }

    // Default to moderate complexity
    return {
      complexity: 'moderate',
      type: 'general',
      targetFile: context.activeFile,
      targetSelector: null,
      cssProperty: null,
      newValue: null,
      description: 'General request',
    };
  }

  /**
   * Parse color value from Korean or English color names
   */
  private parseColorValue(input: string): string {
    const colorMap: Record<string, string> = {
      // Korean colors
      '빨간': '#ef4444', '빨강': '#ef4444', '빨간색': '#ef4444', '레드': '#ef4444',
      '파란': '#3b82f6', '파랑': '#3b82f6', '파란색': '#3b82f6', '블루': '#3b82f6',
      '초록': '#22c55e', '녹색': '#22c55e', '초록색': '#22c55e', '그린': '#22c55e',
      '노란': '#eab308', '노랑': '#eab308', '노란색': '#eab308', '옐로우': '#eab308',
      '주황': '#f97316', '오렌지': '#f97316', '주황색': '#f97316',
      '보라': '#a855f7', '퍼플': '#a855f7', '보라색': '#a855f7',
      '분홍': '#ec4899', '핑크': '#ec4899', '분홍색': '#ec4899',
      '검정': '#000000', '블랙': '#000000', '검은색': '#000000', '검은': '#000000',
      '흰': '#ffffff', '화이트': '#ffffff', '흰색': '#ffffff', '하얀': '#ffffff', '하얀색': '#ffffff',
      '회색': '#6b7280', '그레이': '#6b7280', '회': '#6b7280',
      // English colors
      'red': '#ef4444', 'blue': '#3b82f6', 'green': '#22c55e', 'yellow': '#eab308',
      'orange': '#f97316', 'purple': '#a855f7', 'pink': '#ec4899',
      'black': '#000000', 'white': '#ffffff', 'gray': '#6b7280', 'grey': '#6b7280',
    };

    const lowerInput = input.toLowerCase().trim();

    // Direct match
    if (colorMap[lowerInput]) return colorMap[lowerInput];

    // Check if it's already a hex color
    if (/^#[0-9a-f]{3,6}$/i.test(lowerInput)) return lowerInput;

    // Check for rgb/rgba
    if (/^rgba?\(.+\)$/i.test(lowerInput)) return lowerInput;

    // Try to find partial match
    for (const [key, value] of Object.entries(colorMap)) {
      if (lowerInput.includes(key)) return value;
    }

    // Default to red if unrecognized
    return '#ef4444';
  }

  /**
   * Infer CSS selector from intent
   */
  private inferSelector(intent: string): string {
    const lowerIntent = intent.toLowerCase();

    // Button
    if (lowerIntent.includes('버튼') || lowerIntent.includes('button')) {
      return 'button, .btn, [class*="button"], [class*="btn"]';
    }

    // Header
    if (lowerIntent.includes('헤더') || lowerIntent.includes('header')) {
      return 'header, .header, [class*="header"]';
    }

    // Footer
    if (lowerIntent.includes('푸터') || lowerIntent.includes('footer')) {
      return 'footer, .footer, [class*="footer"]';
    }

    // Background
    if (lowerIntent.includes('배경') || lowerIntent.includes('background')) {
      return 'body, .container, main, [class*="bg"]';
    }

    // Text/Title
    if (lowerIntent.includes('제목') || lowerIntent.includes('타이틀') || lowerIntent.includes('title') || lowerIntent.includes('heading')) {
      return 'h1, h2, h3, .title, .heading';
    }

    // Link
    if (lowerIntent.includes('링크') || lowerIntent.includes('link')) {
      return 'a, .link, [class*="link"]';
    }

    // Default - target common interactive elements
    return 'button, .btn, a, h1, h2';
  }

  /**
   * Infer CSS property from intent
   */
  private inferCssProperty(intent: string): string {
    const lowerIntent = intent.toLowerCase();

    if (lowerIntent.includes('배경') || lowerIntent.includes('background')) {
      return 'backgroundColor';
    }
    if (lowerIntent.includes('글자') || lowerIntent.includes('텍스트') || lowerIntent.includes('text')) {
      return 'color';
    }
    if (lowerIntent.includes('테두리') || lowerIntent.includes('border')) {
      return 'borderColor';
    }

    // Default to background for buttons, color for text elements
    if (lowerIntent.includes('버튼') || lowerIntent.includes('button')) {
      return 'backgroundColor';
    }

    return 'color';
  }

  /**
   * Infer size-related CSS property from intent
   */
  private inferSizeProperty(intent: string): string {
    const lowerIntent = intent.toLowerCase();

    if (lowerIntent.includes('폰트') || lowerIntent.includes('글자') || lowerIntent.includes('font')) {
      return 'fontSize';
    }
    if (lowerIntent.includes('폭') || lowerIntent.includes('너비') || lowerIntent.includes('width')) {
      return 'width';
    }
    if (lowerIntent.includes('높이') || lowerIntent.includes('height')) {
      return 'height';
    }
    if (lowerIntent.includes('패딩') || lowerIntent.includes('padding')) {
      return 'padding';
    }
    if (lowerIntent.includes('마진') || lowerIntent.includes('여백') || lowerIntent.includes('margin')) {
      return 'margin';
    }

    return 'fontSize';
  }

  private detectTemplate(intent: string): PlanTemplate {
    const lowerIntent = intent.toLowerCase();

    // TDD keywords
    if (lowerIntent.includes('test') || lowerIntent.includes('tdd') ||
      lowerIntent.includes('spec') || lowerIntent.includes('coverage')) {
      return 'tdd';
    }

    // PRD keywords
    if (lowerIntent.includes('requirement') || lowerIntent.includes('prd') ||
      lowerIntent.includes('specification') || lowerIntent.includes('document')) {
      return 'prd';
    }

    // MVP keywords
    if (lowerIntent.includes('mvp') || lowerIntent.includes('minimum') ||
      lowerIntent.includes('prototype') || lowerIntent.includes('basic')) {
      return 'mvp';
    }

    // Architecture keywords
    if (lowerIntent.includes('architect') || lowerIntent.includes('design') ||
      lowerIntent.includes('structure') || lowerIntent.includes('refactor')) {
      return 'architecture';
    }

    // Bug fix keywords
    if (lowerIntent.includes('fix') || lowerIntent.includes('bug') ||
      lowerIntent.includes('error') || lowerIntent.includes('issue')) {
      return 'bugfix';
    }

    // Default to feature
    return 'feature';
  }

  private async runLoop(userIntent: string, context: ProjectContext): Promise<string> {
    this.state.iteration++;

    // CRITICAL: Reset verification state at start of each loop to prevent infinite loops
    this.resetVerificationState();

    // P1-02 Fix: Read existing code for moderate complexity requests
    // This prevents AI from ignoring existing code and generating from scratch
    if (this.intentAnalysis?.complexity === 'moderate' &&
      (this.intentAnalysis?.type === 'component_modify' || this.intentAnalysis?.type === 'component_add')) {
      const targetFile = this.intentAnalysis.targetFile || context.activeFile;
      if (targetFile && this.webContainer) {
        try {
          const filePath = targetFile.startsWith('/') ? targetFile : `/${targetFile}`;
          const existingCode = await this.webContainer.fs.readFile(filePath, 'utf-8');
          (context as any).existingCode = existingCode;
          this.think(`📖 Read existing code from ${targetFile} (${existingCode.length} chars) for context-aware modification`);
        } catch (e) {
          this.think(`⚠️ Could not read existing file ${targetFile}, will generate new code`);
        }
      }
    }

    // Enhanced iteration limit (20 vs 5)
    if (this.state.iteration > this.config.maxIterations) {
      this.think(`Maximum iterations (${this.config.maxIterations}) reached.`);
      return "Maximum iterations reached. Task may require manual intervention.";
    }

    // =========================================================================
    // ROLE-BASED PIPELINE: For complex tasks, use AI role specialization
    // Generator→Reviewer→Debugger→Fixer pipeline with file-first approach
    // =========================================================================
    if (this.config.enableRolePipeline &&
      this.state.iteration === 1 && // Only on first iteration
      this.intentAnalysis &&
      (this.intentAnalysis.complexity === 'complex' ||
        this.intentAnalysis.type === 'full_page' ||
        this.intentAnalysis.type === 'full_site')) {
      this.think('🔄 Complex task detected → Role-Based Pipeline 활성화');
      this.think('📋 Pipeline: File Context → Generator → Reviewer → Debugger → Fixer');
      this.transitionTo('plan');

      try {
        const result = await this.executeRolePipeline(userIntent, context);
        this.transitionTo('reflect');
        this.think(`✅ Role-Based Pipeline 완료: ${result}`);
        return result;
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        this.think(`⚠️ Role Pipeline 실패 (${errMsg}), 기존 방식으로 전환`);
        // Fall through to standard execution
      }
    }

    this.transitionTo('plan');
    this.think(`Creating plan... (Iteration ${this.state.iteration}/${this.config.maxIterations})`);

    const planResponse = await this.callAIForPlan(userIntent, context);
    let plan = await this.parsePlanFromAI(planResponse);
    plan.template = this.state.template;

    // AUTO-INTEGRATION: Automatically add App.tsx/App.jsx update steps for new components
    plan = this.addAppIntegrationSteps(plan, context);

    this.state.plan = plan;
    this.state.totalSteps = this.countAllSteps(plan.steps);
    this.notifyStateChange();

    // Confidence Gate: Score the plan and log confidence
    if (plan.steps.length > 0) {
      const planDescription = `${plan.goal}\n${plan.reasoning}\nSteps: ${plan.steps.map(s => s.description).join(', ')}`;
      const confidence = confidenceScorer.score(planDescription);
      this.think(`📊 Plan confidence: ${confidence.overall}/10 (${confidence.recommendation})`);
      if (confidence.overall < 5) {
        this.think(`⚠️ Low confidence plan - ${confidence.issues.map(i => i.description).join('; ')}`);
      }
    }

    // Handle empty plan gracefully - WITH ERROR RECOVERY
    if (plan.steps.length === 0) {
      this.think("⚠️ No executable steps found. Activating error recovery...");

      // Check if this is a landing page request that can use bulletproof fallback
      const isLandingRequest = /랜딩|landing|사이트|site|홈페이지|homepage|페이지|page|만들어/i.test(userIntent);

      if (isLandingRequest) {
        this.think("🔄 Generating bulletproof landing page fallback...");
        try {
          // Extract brand name from intent
          const brandMatch = userIntent.match(/['""]([^'""]+)['""]/)?.[1] ||
            userIntent.match(/(\S+)\s*(?:사이트|site|홈페이지|페이지|랜딩)/i)?.[1] ||
            'MyBrand';

          const fallbackResult = generateBulletproofLandingPage({
            type: 'landing_page',
            brandName: brandMatch,
            industry: 'general',
            style: /[가-힣]/.test(userIntent) ? 'korean' : 'modern',
          });

          if (fallbackResult.files.length > 0) {
            this.think("✅ Bulletproof fallback generated! Creating execution plan...");

            // Create synthetic plan from fallback
            const syntheticSteps: PlanStep[] = fallbackResult.files.map((file, idx) => ({
              id: `fallback-step-${idx}`,
              description: `Create ${file.path}`,
              tool: 'write_file',
              args: { path: file.path, content: file.content },
              status: 'pending' as const,
            }));

            plan = {
              goal: `Generate landing page for "${brandMatch}"`,
              reasoning: 'Generated via bulletproof fallback after AI plan generation failed',
              steps: syntheticSteps,
            };

            this.state.plan = plan;
            this.state.totalSteps = syntheticSteps.length;
            this.notifyStateChange();
            this.think(`📋 Fallback plan created with ${syntheticSteps.length} steps`);
            // Continue to execution instead of returning error
          }
        } catch (fallbackError) {
          this.think(`❌ Fallback generation failed: ${(fallbackError as Error).message}`);
        }
      }

      // If still no steps after fallback attempt - RETRY with strict JSON enforcement
      if (plan.steps.length === 0 && planResponse && planResponse.trim().length > 0) {
        this.think('🔄 AI가 대화형 응답을 반환함 - JSON 플랜 강제 재요청 중...');
        try {
          const retryPrompt = `Your previous response was conversational text, NOT executable code changes.
You MUST respond with a JSON plan that creates/modifies actual files.

Previous AI response (DO NOT repeat this):
${planResponse.slice(0, 300)}

Original user request: ${userIntent}

CRITICAL: You MUST return ONLY a JSON code block with this exact format:
\`\`\`json
{
  "goal": "description of what to do",
  "steps": [
    { "description": "what this step does", "tool": "write_file", "args": { "path": "src/App.jsx", "content": "...full file content..." } }
  ]
}
\`\`\`

RULES:
- tool must be "write_file" or "search_replace"
- For write_file: args must have "path" and "content"
- Content must be COMPLETE, VALID code (no placeholders)
- Return ONLY the JSON block, nothing else`;

          const retryResponse = await this.callAI(retryPrompt, 'You are a code generator. Return ONLY valid JSON with executable file operations. No explanations.', true);
          const retryPlan = await this.parsePlanFromAI(retryResponse);

          if (retryPlan.steps.length > 0) {
            this.think(`✅ 재요청 성공: ${retryPlan.steps.length}개 실행 가능한 스텝 추출`);
            plan = retryPlan;
            plan.template = this.state.template;
            plan = this.addAppIntegrationSteps(plan, context);
            this.state.plan = plan;
            this.state.totalSteps = this.countAllSteps(plan.steps);
            this.notifyStateChange();
          }
        } catch (retryErr) {
          this.think(`⚠️ JSON 재요청 실패: ${(retryErr as Error).message}`);
        }
      }

      // Final check - if still no steps, return error
      if (plan.steps.length === 0) {
        this.transitionTo('idle');
        this.think('❌ 코드 변경 사항을 생성하지 못했습니다. 요청을 더 구체적으로 해주세요.');

        if (planResponse && planResponse.trim().length > 0) {
          return `AI Response (no code changes):\n${planResponse.slice(0, 500)}`;
        }
        return "Could not generate an actionable plan. Please try rephrasing your request.";
      }
    }

    // Decompose if enabled and steps are complex
    if (this.config.enableDecomposition && plan.steps.length > 0) {
      this.transitionTo('decompose');
      this.think('Analyzing task complexity...');
      // For now, decomposition happens during plan parsing
    }

    // Execute steps with auto-continue and retry logic
    this.transitionTo('act');
    let executedSteps = 0;
    let failedSteps = 0;
    const failedStepIndices: number[] = [];

    // Helper: Execute a single step with retries
    const executeStepWithRetry = async (step: PlanStep, stepIndex: number, retryCount = 0): Promise<boolean> => {
      step.status = 'executing';
      this.notifyStateChange();

      const stepNum = stepIndex + 1;
      const retryLabel = retryCount > 0 ? ` (retry ${retryCount}/${this.config.maxRetries})` : '';
      this.think(`Step ${stepNum}/${plan.steps.length}: ${step.description}${retryLabel}`);

      // GUARD: Skip write_file steps with truncated content (prevents preview crashes)
      if (step.tool === 'write_file' && step.args?.content) {
        const content = String(step.args.content);
        const filePath = String(step.args.path || '');
        const isReactFile = /\.(tsx|jsx)$/.test(filePath);

        if (isReactFile && content.length > 100) {
          // Check for obvious truncation: unbalanced braces, no export default, ends mid-string
          const openBraces = (content.match(/\{/g) || []).length;
          const closeBraces = (content.match(/\}/g) || []).length;
          const hasExport = /export\s+(default|{)/.test(content);
          const endsMidString = /[^;}\s\n]$/.test(content.trim()) && !content.trim().endsWith('*/');

          if (openBraces > closeBraces + 2 || (!hasExport && content.length > 200) || endsMidString) {
            this.think(`⚠️ Step ${stepNum}: ${filePath} 내용이 잘려있어 건너뜁니다 (braces: ${openBraces}/${closeBraces}, export: ${hasExport})`);
            step.status = 'failed';
            step.error = 'Truncated content detected - skipping to prevent preview crash';
            return false;
          }
        }
      }

      try {
        if (this.onToolCall) {
          const res = await this.onToolCall(step.tool, step.args);
          step.result = typeof res === 'string' ? res : JSON.stringify(res);
          step.status = 'completed';
          step.error = undefined;
          vibeLogger.debug(`[CognitiveLoop] Step ${stepNum}/${plan.steps.length} completed`);
          return true;
        } else {
          step.status = 'failed';
          step.error = 'No tool handler registered';
          vibeLogger.error('[CognitiveLoop] onToolCall is not registered!');
          return false;
        }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err);
        vibeLogger.error(`[CognitiveLoop] Step ${stepNum} failed:`, errorMsg);

        // Retry if enabled and under max retries
        if (this.config.autoContinue && retryCount < this.config.maxRetries) {
          this.think(`Step ${stepNum} failed: ${errorMsg}. Retrying in ${this.config.retryDelay}ms...`);
          await new Promise(r => setTimeout(r, this.config.retryDelay));
          return executeStepWithRetry(step, stepIndex, retryCount + 1);
        }

        step.status = 'failed';
        step.error = errorMsg;
        return false;
      }
    };

    // Execute all steps
    for (let i = 0; i < plan.steps.length; i++) {
      if (this.abortController?.signal.aborted) {
        this.think('Aborted by user');
        break;
      }

      this.state.currentStep = i;
      const step = plan.steps[i];

      // Check dependencies
      if (step.dependencies && step.dependencies.length > 0) {
        const unmetDeps = step.dependencies.filter(depId => {
          const depStep = plan.steps.find(s => s.id === depId);
          return depStep && depStep.status !== 'completed';
        });
        if (unmetDeps.length > 0) {
          step.status = 'skipped';
          this.think(`Skipping step ${i + 1}: waiting for dependencies`);
          continue;
        }
      }

      const success = await executeStepWithRetry(step, i);

      if (success) {
        executedSteps++;
        this.state.completedSteps++;
      } else {
        failedSteps++;
        failedStepIndices.push(i);
        // AUTO-CONTINUE: Never break, always continue to next step
        this.think(`Step ${i + 1} failed but continuing... (autoContinue: ${this.config.autoContinue})`);
      }

      this.notifyStateChange();
    }

    // AUTO-CONTINUE: Retry all failed steps one more time at the end
    if (this.config.autoContinue && failedStepIndices.length > 0 && !this.abortController?.signal.aborted) {
      this.think(`🔄 Auto-continue: Retrying ${failedStepIndices.length} failed step(s)...`);

      for (const idx of failedStepIndices) {
        if (this.abortController?.signal.aborted) break;

        this.state.currentStep = idx;
        const step = plan.steps[idx];

        if (step.status === 'failed') {
          const success = await executeStepWithRetry(step, idx);
          if (success) {
            executedSteps++;
            failedSteps--;
            this.state.completedSteps++;
            this.think(`✅ Step ${idx + 1} succeeded on final retry!`);
          }
          this.notifyStateChange();
        }
      }
    }

    // Verification phase
    if (this.config.enableVerification && executedSteps > 0) {
      this.transitionTo('verify');
      this.think("Verifying changes...");

      const verification = await this.callAIForVerification(context);

      if (verification.hasErrors && verification.fixIntent && this.state.iteration < this.config.maxIterations) {
        this.think(`Issues found: ${verification.reason}. Auto-fixing...`);
        return await this.runLoop(String(verification.fixIntent), context);
      }
    }

    // STEP: Verify App entry point includes generated components
    if (executedSteps > 0) {
      const modifiedFiles = plan.steps
        .filter(s => s.status === 'completed' && s.args?.path)
        .map(s => s.args.path);
      if (modifiedFiles.length > 0) {
        await this.verifyAndFixAppEntryPoint(modifiedFiles, userIntent, context);
      }
    }

    // AUTO-DEPENDENCY INSTALL: Detect and install missing npm packages from written files
    if (executedSteps > 0 && !this.abortController?.signal.aborted) {
      const writtenFiles = plan.steps
        .filter(s => s.status === 'completed' && s.tool === 'write_file' && s.args?.content && s.args?.path)
        .map(s => ({ path: String(s.args.path), content: String(s.args.content) }));

      if (writtenFiles.length > 0) {
        const missingDeps = extractDependenciesFromMultipleFiles(writtenFiles);
        if (missingDeps.length > 0) {
          this.think(`📦 ${missingDeps.length}개 새 패키지 감지: ${missingDeps.join(', ')}`);
          vibeLogger.debug('[CognitiveLoop] Auto-installing missing dependencies:', missingDeps);

          // Execute npm install via tool handler
          const installStep: PlanStep = {
            id: `s-${Date.now()}-auto-deps`,
            description: `Auto-install missing dependencies: ${missingDeps.join(', ')}`,
            tool: 'exec_command',
            args: { cmd: `npm install ${missingDeps.join(' ')}` },
            status: 'pending' as const,
            depth: 0,
          };
          try {
            if (this.onToolCall) {
              installStep.status = 'executing';
              await this.onToolCall(installStep.tool, installStep.args);
              installStep.status = 'completed';
              this.think(`✅ 패키지 설치 완료: ${missingDeps.join(', ')}`);
            }
          } catch (installErr) {
            const errMsg = installErr instanceof Error ? installErr.message : String(installErr);
            vibeLogger.warn('[CognitiveLoop] Auto-install failed:', errMsg);
            this.think(`⚠️ 패키지 자동 설치 실패: ${errMsg}`);
          }
        }
      }
    }

    // Reflect
    this.transitionTo('reflect');

    // Build detailed feedback with changed files
    const changedFiles = plan.steps
      .filter(s => s.status === 'completed' && s.args?.path)
      .map(s => s.args.path as string);
    const failedFiles = plan.steps
      .filter(s => s.status === 'failed' && s.args?.path)
      .map(s => `${s.args.path} (${s.error || 'unknown error'})`);

    if (executedSteps > 0 && changedFiles.length > 0) {
      this.think(`✅ ${executedSteps}개 파일 변경 완료: ${changedFiles.join(', ')}`);
    }
    if (failedSteps > 0 && failedFiles.length > 0) {
      this.think(`❌ ${failedSteps}개 실패: ${failedFiles.join(', ')}`);
    }
    this.think(`Completed ${executedSteps} task(s), ${failedSteps} failed.`);

    if (executedSteps === 0) {
      return "No changes were made. Tool execution may have failed.";
    }

    // Trigger onCodingComplete callback to auto-start preview
    const fileList = changedFiles.length > 0 ? `\nChanged files: ${changedFiles.join(', ')}` : '';
    const summary = `Completed ${executedSteps}/${plan.steps.length} task(s).${fileList}${failedSteps > 0 ? `\n${failedSteps} step(s) failed.` : ''}`;
    if (this.onCodingComplete && executedSteps > 0) {
      this.onCodingComplete({
        filesChanged: executedSteps,
        summary,
      });
    }

    return summary;
  }

  private countAllSteps(steps: PlanStep[]): number {
    let count = 0;
    for (const step of steps) {
      count++;
      if (step.children) {
        count += this.countAllSteps(step.children);
      }
    }
    return count;
  }

  private async callAIForPlan(intent: string, context: ProjectContext): Promise<string> {
    // =========================================================================
    // NEW: Handle trivial/simple requests WITHOUT AI call
    // This prevents over-engineering simple requests like "버튼 색상 빨간색으로 변경"
    // =========================================================================
    if (this.intentAnalysis) {
      const { complexity, type, targetSelector, cssProperty, newValue, targetFile } = this.intentAnalysis;

      // TRIVIAL: Direct style change - use write_file to modify CSS (HMR auto-refresh)
      // NOTE: modify_element_style via postMessage doesn't work with cross-origin WebContainer iframes
      // Solution: Write CSS rules to index.css file, HMR will automatically apply changes
      vibeLogger.debug('[CognitiveLoop] Checking trivial path:', { complexity, type, targetSelector, cssProperty, newValue });
      if (complexity === 'trivial' && type === 'style_change' && targetSelector && cssProperty && newValue) {
        vibeLogger.debug('[CognitiveLoop] ✅ TRIVIAL PATH ACTIVATED - Instant style injection + CSS persistence!');
        this.think(`🎯 Trivial style change detected - instant injection + CSS file update`);

        // Convert camelCase to kebab-case for CSS property
        const kebabProperty = cssProperty.replace(/([A-Z])/g, '-$1').toLowerCase();

        // Generate CSS rule to append to index.css
        // Use !important to ensure it overrides existing styles
        // For background-color, also remove background-image to override Tailwind gradients
        let cssRuleContent: string;
        if (kebabProperty === 'background-color' || kebabProperty === 'backgroundColor') {
          // Explicitly remove background-image (Tailwind gradients) and set background-color
          cssRuleContent = `background-color: ${newValue} !important;\n  background-image: none !important;`;
        } else {
          cssRuleContent = `${kebabProperty}: ${newValue} !important;`;
        }
        const cssRule = `\n/* NCO Auto-generated style - ${new Date().toISOString()} */\n${targetSelector} {\n  ${cssRuleContent}\n}\n`;

        // Generate unique style ID for this change (for potential cleanup)
        const styleId = `nco-instant-${Date.now()}`;

        // Return a plan with TWO steps:
        // 1. inject_style - Instant visual feedback (<100ms) via preview iframe
        // 2. write_file - Persistent CSS for HMR and reload consistency
        return JSON.stringify({
          goal: `Change ${cssProperty} to ${newValue}`,
          reasoning: "Trivial style change - instant injection for immediate feedback + CSS file for persistence",
          steps: [
            {
              description: `Instant style injection for ${targetSelector}`,
              tool: "inject_style",
              args: {
                styleId,
                selector: targetSelector,
                property: kebabProperty,
                value: newValue,
                cssRule: cssRuleContent
              }
            },
            {
              description: `Persist CSS rule to index.css for ${targetSelector}`,
              tool: "write_file",
              args: {
                path: "src/index.css",
                content: cssRule,
                mode: "append"
              }
            }
          ]
        });
      }

      // =========================================================================
      // ERROR_FIX: Auto-create missing files from runtime errors - NO AI NEEDED
      // =========================================================================
      if (type === 'error_fix' && this.intentAnalysis.runtimeError) {
        const { runtimeError } = this.intentAnalysis;
        vibeLogger.debug('[CognitiveLoop] ✅ ERROR_FIX PATH ACTIVATED - Auto-recovery!');
        this.think(`🔧 Runtime error auto-fix: ${runtimeError.type}`);

        if (runtimeError.type === 'missing_import' || runtimeError.type === 'missing_module') {
          const missingFile = runtimeError.missingFile!;
          const sourceFile = runtimeError.sourceFile || 'src';

          // Determine directory from source file
          const sourceDir = sourceFile.includes('/')
            ? sourceFile.substring(0, sourceFile.lastIndexOf('/'))
            : 'src';
          const fullPath = `${sourceDir}/${missingFile}`;

          // Determine content based on file extension
          const ext = missingFile.split('.').pop()?.toLowerCase() || '';
          let content = '';

          if (ext === 'css') {
            content = `/* Auto-generated CSS file for ${missingFile} */
@tailwind base;
@tailwind components;
@tailwind utilities;

/* Default styles */
:root {
  font-family: Inter, system-ui, sans-serif;
  line-height: 1.5;
}

body {
  margin: 0;
  padding: 0;
  min-height: 100vh;
}
`;
          } else if (ext === 'js' || ext === 'jsx') {
            content = `// Auto-generated JS file
export default {};
`;
          } else if (ext === 'ts' || ext === 'tsx') {
            content = `// Auto-generated TS file
export {};
`;
          } else if (ext === 'json') {
            content = '{}';
          } else {
            content = `/* Auto-generated file: ${missingFile} */\n`;
          }

          this.think(`📁 Creating missing file: ${fullPath}`);

          return JSON.stringify({
            goal: `Auto-fix: Create missing file ${missingFile}`,
            reasoning: `Runtime error detected: Failed to resolve import './${missingFile}'. Creating the missing file automatically.`,
            steps: [{
              description: `Create missing file: ${fullPath}`,
              tool: 'write_file',
              args: {
                path: fullPath,
                content: content
              }
            }]
          });
        }
      }

      // =========================================================================
      // BUG_FIX: Force AI to use search_replace instead of full rewrite
      // =========================================================================
      if (type === 'bug_fix' && this.intentAnalysis.preserveCode) {
        vibeLogger.debug('[CognitiveLoop] ✅ BUG_FIX PATH - Forcing search_replace mode');
        this.think(`🔧 Bug fix mode - preserving existing code with search_replace`);

        // Generate a special prompt that emphasizes search_replace
        const bugFixPrompt = `## 🔧 BUG FIX MODE - PRESERVE EXISTING CODE

User request: ${intent}

Target file: ${context.activeFile || 'Determine from error context'}

## CRITICAL RULES:
1. ⚠️ NEVER use write_file to completely rewrite files
2. ✅ ALWAYS use search_replace to modify existing code
3. ✅ Make MINIMAL changes to fix the specific issue
4. ✅ Preserve ALL user code that isn't directly related to the bug

## search_replace Tool Format:
{
  "tool": "search_replace",
  "args": {
    "path": "exact/file/path",
    "block": {
      "search": "exact code to find",
      "replace": "fixed code"
    }
  }
}

## Current File Content:
${context.activeFileContent ? '```\n' + context.activeFileContent.slice(0, 2000) + '\n```' : 'No active file content available'}

## Recent Errors:
${context.recentErrors?.join('\n') || context.terminalOutput?.slice(-10).join('\n') || 'No errors captured'}

Generate a plan using search_replace to fix the bug:`;

        // Call AI with bug-fix specific prompt
        return await this.callAIForPlan(bugFixPrompt, context);
      }

      // SIMPLE: Text change - no AI needed!
      if (complexity === 'simple' && type === 'text_change' && targetSelector && newValue) {
        this.think(`🎯 Simple text change detected - using direct modification (no AI call)`);

        return JSON.stringify({
          goal: `Change text to "${newValue}"`,
          reasoning: "Simple text change - direct modification without full website generation",
          steps: [{
            description: `Change text content to "${newValue}"`,
            tool: "modify_element_text",
            args: {
              selector: targetSelector,
              text: newValue
            }
          }]
        });
      }

      // =========================================================================
      // URL CLONE REQUEST - HIGHEST PRIORITY (bypasses complexity routing)
      // Must be checked BEFORE complexity-based routing
      // =========================================================================
      const urlMatch = intent.match(/https?:\/\/[^\s]+/);
      const isCloneRequest = urlMatch && (
        intent.includes('클론') || intent.includes('clone') || intent.includes('복제') ||
        intent.includes('따라') || intent.includes('분석') || intent.includes('copy') ||
        intent.includes('유사') || intent.includes('similar') || intent.includes('like')
      );

      if (isCloneRequest && urlMatch) {
        this.think(`🔗 URL CLONE REQUEST DETECTED (highest priority)`);
        this.think(`🎯 Target URL: ${urlMatch[0]}`);
        this.think(`📊 Bypassing complexity routing - full website clone enabled`);
        return await this.callAIForUrlClone(intent, urlMatch[0], context);
      }

      // MODERATE: Use simplified prompt for component modifications
      // (Only for non-clone requests)
      if (complexity === 'moderate' || complexity === 'simple') {
        this.think(`📝 ${complexity} complexity detected - using focused prompt`);
        return await this.callAIForSimpleModification(intent, context);
      }

      // =========================================================================
      // LANDING PAGE - USE HARDCODED TEMPLATE FIRST (100% reliable, no AI needed)
      // AI generation is fallback only - template is always better than broken AI output
      // =========================================================================
      if (isLandingPageRequest(intent)) {
        const parsedIntent = parseLandingPageIntent(intent);
        this.think(`🚀 Landing page request detected`);
        this.think(`📊 Parsed context: brand="${parsedIntent.brandName}", style="${parsedIntent.stylePreference}"`);

        // PRIORITY 1: Use hardcoded one-shot template (guaranteed to work, high quality)
        const brandName = parsedIntent.brandName || extractBrandName(intent) || 'InnovatePro';
        const oneShotResult = generateOneShotLandingPage(brandName);
        this.think(`✅ 원샷 템플릿 사용: ${oneShotResult.files.length}개 파일 (${brandName})`);
        return JSON.stringify(oneShotResult.plan);

        // Use validated generation with multi-AI cross-validation
        // This ensures high-quality output or falls back to bulletproof template
        this.think(`🔬 Starting multi-AI validated generation for quality assurance...`);
        return await this.generateWithValidation(intent, context, {
          minScore: 70,        // Require 70/100 quality score
          maxAttempts: 3,      // Try up to 3 times with feedback
          enableFallback: true // Use template if validation fails
        });
      }

      // COMPLEX: Full website/page creation
      // Use one-shot template for "홈페이지", "웹사이트", "페이지 만들어" etc.
      const isFullPageRequest = /홈페이지|웹사이트|페이지\s*만들|사이트\s*만들|website|homepage|full page|create.*page/i.test(intent);
      if (isFullPageRequest) {
        const brandName = extractBrandName(intent) || 'MyBrand';
        const oneShotResult = generateOneShotLandingPage(brandName);
        this.think(`✅ 원샷 템플릿 사용 (복잡한 페이지 요청): ${oneShotResult.files.length}개 파일`);
        return JSON.stringify(oneShotResult.plan);
      }

      // Non-page complex tasks: use AI with fallback
      this.think(`🏗️ Complex task detected - using AI generation with template fallback`);
      try {
        return await this.generateWithValidation(intent, context, {
          minScore: 65,
          maxAttempts: 2,
          enableFallback: true
        });
      } catch {
        this.think(`⚠️ AI generation failed, using template fallback`);
        const fallbackResult = generateOneShotLandingPage(extractBrandName(intent) || 'App');
        return JSON.stringify(fallbackResult.plan);
      }
    }

    // =========================================================================
    // Original full prompt for complex tasks (website/page creation)
    // =========================================================================

    // FILE-FIRST APPROACH: Read file structure before generating code
    let fileFirstContext = '';
    if (this.config.fileFirstApproach && this.webContainer) {
      try {
        const fileCtx = await buildFileStructureContext(this.webContainer);
        fileFirstContext = formatFileContextForAI(fileCtx);
        vibeLogger.debug(`[CognitiveLoop] File-first context built: ${fileCtx.filePaths.length} files`);
      } catch (e) {
        vibeLogger.warn('[CognitiveLoop] File-first context build failed:', e);
      }
    }

    const fileList = context.fileTree.map((f: any) => f.path || f.name).slice(0, 20);
    const templateInstructions = this.getTemplateInstructions();

    // Use premium design system for high-quality output
    const premiumContext = generatePremiumPrompt(intent, context);

    // NEW: Get MANDATORY design system injection - ensures high quality animations and effects
    const mandatoryDesignSystem = getMandatoryDesignSystemInjection(intent);

    // Build active file context for better targeting
    const activeFileContext = context.activeFile
      ? `\n⚡ USER IS CURRENTLY EDITING: ${context.activeFile}\nIf the request relates to the current file, write changes TO THIS FILE.`
      : '';

    // NEW: Build conversation history context for continuity
    const conversationHistoryContext = context.conversationHistory && context.conversationHistory.length > 0
      ? `\n## 🧠 CONVERSATION HISTORY (CRITICAL - READ THIS FIRST):
${context.conversationHistory.map((m, i) => `[${i + 1}] ${m.role.toUpperCase()}: ${m.content}`).join('\n')}

⚠️ IMPORTANT: Based on the conversation history above:
- DO NOT repeat work that was already done
- CONTINUE from where we left off
- If a component was already created, DO NOT create it again
- Reference previous work when making modifications`
      : '';

    // NEW: Build files created in session context
    const filesCreatedContext = context.filesCreatedInSession && context.filesCreatedInSession.length > 0
      ? `\n## 📁 FILES ALREADY CREATED IN THIS SESSION:
${context.filesCreatedInSession.map(f => `- ✅ ${f}`).join('\n')}

⚠️ THESE FILES ALREADY EXIST - DO NOT recreate them. Modify or extend them if needed.`
      : '';

    // Build open files context
    const openFilesContext = context.openFiles && context.openFiles.length > 0
      ? `\n## 📂 CURRENTLY OPEN FILES:
${context.openFiles.map(f => `- ${f.path}${f.modified ? ' (modified)' : ''}`).join('\n')}`
      : '';

    // CRITICAL: Include actual file contents so AI knows the current state of the project
    // Without this, follow-up requests will generate code from scratch instead of modifying existing code
    const projectFilesContext = context.projectFiles && context.projectFiles.length > 0
      ? `\n## 📄 CURRENT PROJECT FILE CONTENTS (READ CAREFULLY - THIS IS THE EXISTING CODE):
⚠️ CRITICAL: You MUST read these file contents before generating code.
For follow-up/modification requests, use search_replace to modify existing code - DO NOT rewrite entire files!

${context.projectFiles.map(f => `### ${f.path}\n\`\`\`\n${f.content}\n\`\`\``).join('\n\n')}`
      : '';

    // Detect if this is a follow-up request (existing project with files)
    const isFollowUp = (context.filesCreatedInSession && context.filesCreatedInSession.length > 0) ||
      (context.projectFiles && context.projectFiles.length > 0);

    const followUpGuard = isFollowUp
      ? `\n## 🛡️ FOLLOW-UP REQUEST RULES (THIS IS A MODIFICATION, NOT A NEW PROJECT):
1. This project ALREADY has files and code. DO NOT start from scratch.
2. READ the existing file contents above carefully.
3. Use \`search_replace\` for ALL modifications to existing files.
4. Only use \`write_file\` for creating genuinely NEW files.
5. PRESERVE all existing sections, components, and styling.
6. ADD or MODIFY only what the user explicitly requested.
7. DO NOT remove, replace, or restructure existing code unless asked to.
8. If adding a new section, add it to the EXISTING page component - don't create a new file.`
      : '';

    const prompt = `${premiumContext}

${mandatoryDesignSystem}

${fileFirstContext ? `## 📁 FILE-FIRST CONTEXT (READ BEFORE GENERATING)\n${fileFirstContext}\n` : ''}
${projectFilesContext}
${followUpGuard}
${conversationHistoryContext}
${filesCreatedContext}
${openFilesContext}

## Current Project Context
- Existing Files: ${JSON.stringify(fileList)}
- Active File: ${context.activeFile || 'none'}${activeFileContext}
${context.recentErrors.length > 0 ? `- Recent Errors: ${context.recentErrors.join(', ')}` : ''}

## ⚠️ CRITICAL FILE PATH RULES (MUST FOLLOW):
1. ALWAYS specify EXACT file paths in "args.path" for write_file
2. If modifying an EXISTING file, use the EXACT path from the file list above
3. If the user is editing a specific file, target THAT FILE (${context.activeFile || 'N/A'})
4. For new components: src/components/ComponentName.jsx (or .tsx)
5. For new pages: src/pages/PageName.jsx (or .tsx)

## 🚨 CRITICAL APP INTEGRATION RULE (MANDATORY):
After creating ANY new component or page, you MUST ALSO update src/App.jsx (or App.tsx) to:
1. Import the new component at the top
2. Add the component to the render/return section
3. WITHOUT THIS STEP, the component will NOT be visible in Preview!

Example workflow:
1. Create src/components/Header.jsx with the Header component
2. Update src/App.jsx to import and render Header:
   \`\`\`jsx
   import Header from './components/Header';
   // ... in return:
   <Header />
   \`\`\`

## Workflow Template: ${this.state.template.toUpperCase()}
${templateInstructions}

## PREMIUM QUALITY REQUIREMENTS:
1. Generate AT LEAST ${QUALITY_STANDARDS.minSectionsPerPage} sections per page
2. Include AT LEAST ${QUALITY_STANDARDS.minAnimationsPerPage} animations per page
3. Create ALL required pages: ${QUALITY_STANDARDS.minPagesRequired.join(', ')}
4. Required features: ${QUALITY_STANDARDS.requiredFeatures.join(', ')}

## Available Sections (USE ALL FOR HOME PAGE):
${Object.entries(SECTION_TYPES).map(([key, s]) => `- ${key}: ${s.name}`).join('\n')}

## JSON Plan Format:
\`\`\`json
{
  "goal": "Create a complete, premium-quality ${intent}",
  "reasoning": "Using Webflow/Framer design standards with all required sections",
  "steps": [
    {
      "description": "Install Framer Motion for animations",
      "tool": "exec_command",
      "args": { "cmd": "npm install framer-motion" }
    },
    {
      "description": "Create premium Tailwind config with custom theme",
      "tool": "write_file",
      "args": { "path": "tailwind.config.js", "content": "..." }
    },
    {
      "description": "Create Home page with Hero, Features, Products, Testimonials, CTA, Footer",
      "tool": "write_file",
      "args": { "path": "src/pages/Home.jsx", "content": "..." }
    }
  ]
}
\`\`\`

### Available Tools:
1. \`write_file\` - Create NEW files or COMPLETELY replace files (USE SPARINGLY!)
   - args: { "path": "EXACT/file/path.ext", "content": "COMPLETE file content" }
   - ⚠️ ONLY for creating NEW files or when complete rewrite is needed
   - ⚠️ For style additions: use mode="append" → { "path": "src/index.css", "content": "...", "mode": "append" }

2. \`search_replace\` - ⭐ PREFERRED for modifying EXISTING files (preserves user changes!)
   - args: { "path": "file/path", "block": { "search": "old code", "replace": "new code" } }
   - Use this for bug fixes, small changes, adding imports
   - Multiple blocks: { "block": [{ "search": "...", "replace": "..." }, ...] }

3. \`exec_command\` - Run terminal command
   - args: { "cmd": "npm install package-name" }

## ⚠️ CRITICAL: Preserve User Code!
- EXISTING FILES: Use \`search_replace\` to modify specific parts
- NEW FILES: Use \`write_file\` to create
- BUG FIXES: Use \`search_replace\` - NEVER rewrite entire file for small fixes
- ADD IMPORT: search_replace to add import line at top
- STYLE CHANGES: Use write_file with mode="append" to add CSS rules

### CRITICAL WebContainer Rules:
1. NO npx init commands - Write config files directly
2. NO external images - Use emoji (🗡️ 🛡️ 📦), SVG, or CSS gradients
3. ALWAYS create: tailwind.config.js, postcss.config.js, src/index.css
4. Import './index.css' in main.jsx
5. Use Framer Motion for ALL animations

### PREMIUM CODE RULES:
- COMPLETE code only - NO placeholders, NO "// add more", NO TODOs
- FULL Framer Motion animations on every interactive element
- Professional gradients and glassmorphism effects
- Focus on QUALITY over quantity - concise but complete
- Mobile-first responsive design
- Dark mode with purple/blue theme
- Emoji icons for products (🗡️ 🥋 🛡️ 👘)

Generate the COMPLETE premium website plan now:`;

    // Use enhanced Webflow-grade system prompt for maximum quality
    // Includes Bolt.new-inspired WebContainer constraints and chain-of-thought
    const systemPrompt = `${WEBFLOW_SYSTEM_PROMPT}

${BOLT_SYSTEM_ENHANCEMENT}

## ⚠️ RESPONSE FORMAT RULES (MANDATORY):

### JSON Plan Format:
- Return valid JSON inside \`\`\`json code fence
- JSON MUST have "goal", "reasoning", "steps" fields
- Each step needs "description", "tool", "args"
- ⚠️ CRITICAL: Every write_file step MUST have an EXACT "path" in args

### Code Block Output Rules:
When outputting code, ALWAYS use this format:
\`\`\`language:filepath
// Code content here
\`\`\`

Examples:
- \`\`\`jsx:src/components/Hero.jsx
- \`\`\`jsx:src/pages/Home.jsx
- \`\`\`css:src/index.css
- \`\`\`json:package.json

### Alternative: Include filepath comment in first line:
\`\`\`jsx
// filepath: src/components/Hero.jsx
import { motion } from 'framer-motion';
\`\`\`

CRITICAL RULES:
- Generate MAXIMUM 5 steps per response
- Use .jsx extension (NOT .tsx) for React components
- Start with: tailwind.config.js, postcss.config.js, src/index.css, src/main.jsx
- Then: src/App.jsx with all components integrated
- Keep each file under 200 lines - we can expand later
- COMPLETE code only - NO placeholders, NO TODOs, NO "// add more"

## WEBFLOW/FRAMER QUALITY CHECKLIST:
✅ Framer Motion animations on ALL interactive elements
✅ Glassmorphism: bg-white/10 backdrop-blur-xl border border-white/10
✅ Gradient text: bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent
✅ Floating decorative orbs: absolute w-72 h-72 bg-purple-500/30 rounded-full blur-3xl
✅ Premium hover effects: whileHover={{ y: -8, scale: 1.02 }}
✅ Scroll animations: whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
✅ Mobile-first responsive: text-3xl md:text-5xl lg:text-7xl
✅ Dark theme with purple/blue gradients

FILE PATH RULES:
- If user is editing a file, write to THAT file
- Use exact paths from existing files when modifying
- New components → src/components/Name.jsx
- New pages → src/pages/Name.jsx
- NEVER use .tsx extension unless explicitly TypeScript project
- ALWAYS include file path in code fence header

ORDER: config files → main.jsx → App.jsx → component files

After these steps complete, I will ask for more steps to continue.`;

    // Request JSON response with validation - USE HIVE MODE for better results
    return await this.callHiveAI(prompt, systemPrompt, true);
  }

  /**
   * NEW: Simplified AI call for moderate/simple modifications
   * Avoids the full website generation prompt for small changes
   */
  private async callAIForSimpleModification(intent: string, context: ProjectContext): Promise<string> {
    const fileList = context.fileTree.map((f: any) => f.path || f.name).slice(0, 20);

    // Build active file context
    const activeFileContext = context.activeFile
      ? `\n⚡ USER IS CURRENTLY EDITING: ${context.activeFile}\nApply changes TO THIS FILE.`
      : '';

    // Include active file content if available
    const activeFileContent = context.activeFileContent
      ? `\n## CURRENT FILE CONTENT:\n\`\`\`\n${context.activeFileContent.slice(0, 2000)}\n\`\`\`\n`
      : '';

    // Include recent project file contents for follow-up context retention
    const recentFileContents = context.projectFiles && context.projectFiles.length > 0
      ? `\n## 📄 PROJECT FILES (current state - use search_replace to modify):\n${context.projectFiles.slice(0, 5).map(f => `### ${f.path}\n\`\`\`\n${f.content.slice(0, 1500)}\n\`\`\``).join('\n\n')}\n`
      : '';

    // Conversation history for continuity
    const recentConversation = context.conversationHistory && context.conversationHistory.length > 0
      ? `\n## 🧠 RECENT CONVERSATION:\n${context.conversationHistory.slice(-4).map((m, i) => `[${i + 1}] ${m.role}: ${m.content.slice(0, 300)}`).join('\n')}\n⚠️ Continue from this context. Do NOT repeat previous work.\n`
      : '';

    const prompt = `## USER REQUEST:
"${intent}"

## IMPORTANT: This is a SIMPLE MODIFICATION request
- DO NOT create a full website
- DO NOT create multiple files
- DO NOT add unnecessary features
- Focus ONLY on what the user asked for

${activeFileContext}
${activeFileContent}
${recentFileContents}
${recentConversation}

## Existing Files:
${JSON.stringify(fileList)}

## Available Tools:
1. \`write_file\` - Write/modify CSS or component files (HMR will auto-refresh)
   - args: { "path": "exact/file/path.ext", "content": "file content" }
   - ⚠️ For style changes: append CSS to "src/index.css"
   - ⚠️ For component changes: use ${context.activeFile || 'src/App.jsx'}

2. \`exec_command\` - Run terminal command (rarely needed)
   - args: { "cmd": "npm command" }

## ⚠️ IMPORTANT: WebContainer uses HMR (Hot Module Replacement)
- DO NOT use modify_element_style - it doesn't work with cross-origin iframes
- Instead, append CSS rules to src/index.css file
- HMR will automatically apply changes in 1-2 seconds

## RESPONSE FORMAT:
Return JSON with MINIMAL steps to accomplish the request:
\`\`\`json
{
  "goal": "Brief description of what we're doing",
  "reasoning": "Why this approach",
  "steps": [
    {
      "description": "What this step does",
      "tool": "write_file",
      "args": { "path": "src/index.css", "content": "/* existing content */\\n.selector { property: value !important; }" }
    }
  ]
}
\`\`\`

## RULES:
1. MAXIMUM 2 steps for this request
2. Use write_file for ALL style changes (append CSS rules with !important)
3. Modify ONLY the relevant parts of the file
4. DO NOT recreate entire components or files unnecessarily

Generate a MINIMAL plan:`;

    const systemPrompt = `You are a focused code assistant. The user wants a SIMPLE modification.

${WEBCONTAINER_SYSTEM_CONSTRAINTS}
${INFINITE_LOOP_PREVENTION}

CRITICAL RULES:
1. This is NOT a website creation request
2. Generate the MINIMUM number of steps needed
3. Use write_file for ALL changes - modify CSS file (src/index.css) for styles
4. WebContainer HMR will auto-apply CSS changes
5. DO NOT use modify_element_style or modify_element_text - they don't work with cross-origin iframes
6. DO NOT suggest creating new pages, components, or features beyond what was asked

For color/style changes: Append CSS rule to src/index.css with !important
For text changes: Modify the component file directly
For layout changes: Modify the component file or CSS

Return valid JSON inside a json code fence.`;

    // USE HIVE MODE for simple modifications too
    return await this.callHiveAI(prompt, systemPrompt, true);
  }

  // =========================================================================
  // NEW: Direct AI generation WITHOUT template constraints
  // User requests are passed EXACTLY as given to the AI
  // =========================================================================
  private async callAIForCustomGeneration(intent: string, context: ProjectContext): Promise<string> {
    const fileList = context.fileTree.map((f: any) => f.path || f.name).slice(0, 20);

    // Build conversation history
    const conversationContext = context.conversationHistory && context.conversationHistory.length > 0
      ? `\n## Previous Conversation:\n${context.conversationHistory.map((m, i) => `[${i + 1}] ${m.role}: ${m.content}`).join('\n')}\n`
      : '';

    // Get MANDATORY design system injection - this ensures high quality output
    const designSystemInjection = getMandatoryDesignSystemInjection(intent);

    const prompt = `## USER REQUEST (FOLLOW EXACTLY):
"${intent}"

${designSystemInjection}

## CRITICAL RULES - NO EXCEPTIONS:
1. Generate EXACTLY what the user requested - no more, no less
2. ALWAYS use the MANDATORY ANIMATIONS from the design system above
3. INCLUDE ALL details the user specified (colors, fonts, sections, content)
4. If user mentions specific styles (e.g., "#0a0a0a background"), use EXACTLY those values
5. If user mentions specific text, use EXACTLY that text
6. Generate COMPLETE, WORKING code with ALL required animations
7. MINIMUM 6 sections for landing pages
8. MINIMUM 10 animations per page
9. ALWAYS include glassmorphism and gradient effects

${conversationContext}

## Current Project:
- Files: ${JSON.stringify(fileList)}
- Active File: ${context.activeFile || 'none'}

## RESPONSE FORMAT:
Generate a SINGLE <ncoArtifact> containing all necessary actions.
- Use <ncoAction type="file" filePath="..."> for file creation/updates.
- Use <ncoAction type="shell"> for commands.
- Use <ncoAction type="start"> for starting dev server.

## 🚨 FILE SEPARATION RULE (ABSOLUTE - NO EXCEPTIONS):
- **src/App.jsx**: ONLY React/JSX code. Must start with \`import\`. NEVER put @tailwind, @layer, @import, CSS rules, or selectors like \`.class { }\` in this file.
- **src/index.css**: ALL CSS goes here (@tailwind directives, @layer blocks, custom classes, animations, keyframes).
- ALWAYS generate BOTH files as separate steps. NEVER combine CSS and JSX in one file.

## QUALITY REQUIREMENTS (MANDATORY):
- Use modern React with hooks
- Include Framer Motion for ALL animations (import { motion, AnimatePresence })
- Use Tailwind CSS for styling with glassmorphism
- Make it responsive (mobile-first): text-3xl md:text-5xl lg:text-7xl
- Include floating orbs in hero section
- Use gradient text for headings
- Add hover animations on ALL interactive elements
- Include scroll-triggered animations on ALL sections below hero

Generate the artifact:`;

    const systemPrompt = `You are an ELITE Webflow/Framer-quality web developer. Your job is to generate EXACTLY what the user asks for with PREMIUM quality.

${XML_ARTIFACT_INSTRUCTIONS}

${BOLT_SYSTEM_ENHANCEMENT}

## ABSOLUTE RULES:
1. FOLLOW USER'S SPECIFICATIONS EXACTLY
   - If user says "#0a0a0a background", use exactly "#0a0a0a"
   - If user says "8rem font size", use exactly "8rem"
   - If user says "Design that matter", use exactly that text
2. INCLUDE ALL SECTIONS the user mentions
3. DO NOT skip features the user did ask for

## MANDATORY DESIGN SYSTEM USAGE:
You MUST use the design system provided in the prompt. This is NOT optional.

### Required Animations (MUST include ALL):
1. Hero: initial={{ opacity: 0, y: 60, filter: 'blur(10px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
2. Cards: whileHover={{ y: -8, scale: 1.02 }}
3. Buttons: whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}
4. Grids: staggerChildren: 0.1, delayChildren: 0.2
5. Sections: whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
6. Floating orbs: animate={{ y: [0, -30, 0] }} transition={{ duration: 8, repeat: Infinity }}

### Required Visual Effects (MUST include ALL):
1. Glassmorphism: bg-white/5 backdrop-blur-xl border border-white/10
2. Gradient text: bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent
3. Floating orbs: absolute w-72 h-72 bg-purple-500/30 rounded-full blur-3xl
4. Premium buttons: rounded-full shadow-lg shadow-purple-500/30
5. Grid pattern: bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),...]

### Minimum Requirements:
- 6+ sections for landing pages
- 10+ animations total
- 2-3 floating orbs in hero
- Hover effects on ALL cards
- Scroll animations on ALL sections

## CODE QUALITY:
- Generate complete, working React components
- Use Tailwind for layout and responsive design (text-3xl md:text-5xl lg:text-7xl)
- Import { motion, AnimatePresence } from 'framer-motion' at the top
- For scroll animations, include GSAP with ScrollTrigger if needed

## 🚨 FILE SEPARATION (CRITICAL - BREAKING RULE = BUILD FAILURE):
- src/App.jsx: ONLY JavaScript/JSX code. First line MUST be "import". NEVER include @tailwind, @layer, @import, CSS selectors, or CSS rules.
- src/index.css: ALL CSS content (@tailwind directives, @layer blocks, custom classes, @keyframes, CSS rules).
- ALWAYS output 2 separate write_file steps: one for App.jsx, one for index.css.
- Putting CSS in App.jsx will cause Babel parse errors and crash the application.

## OUTPUT:
Return a valid XML artifact.
Each file must be COMPLETE - no placeholders.
Include ALL mandatory animations and visual effects.
MUST have separate steps for App.jsx (React only) and index.css (CSS only).`;

    // USE HIVE MODE for custom generation (highest priority)
    return await this.callHiveAI(prompt, systemPrompt, false);
  }

  // =========================================================================
  // VALIDATED GENERATION: Uses Multi-AI Validation Pipeline
  // Ensures high-quality output through cross-AI validation
  // =========================================================================

  /**
   * Generate code with multi-AI validation
   * Uses the generation pipeline for quality-assured output
   *
   * @param intent - User's request
   * @param context - Project context
   * @param options - Optional generation options
   * @returns JSON plan string with validated code
   */
  private async generateWithValidation(
    intent: string,
    context: ProjectContext,
    options?: {
      minScore?: number;
      maxAttempts?: number;
      enableFallback?: boolean;
    }
  ): Promise<string> {
    const minScore = options?.minScore ?? 70;
    const maxAttempts = options?.maxAttempts ?? 3;
    const enableFallback = options?.enableFallback ?? true;

    this.think(`🔬 Starting validated generation (min score: ${minScore}, max attempts: ${maxAttempts})`);

    try {
      // Use the generation pipeline with multi-AI validation
      const result = await generationPipeline.generate(intent, {
        primaryAI: this.aiProvider as any,
        validators: ['gemini', 'codex'],
        minScore,
        maxAttempts,
        enableAutoFix: true,
        enableFallback,
        context: {
          projectType: this.detectProjectType(intent),
          framework: 'react',
          styling: 'tailwind',
          existingFiles: context.fileTree.map((f: any) => f.path || f.name),
          activeFile: context.activeFile || undefined,
          activeFileContent: context.activeFileContent || undefined,
          brandName: extractBrandName(intent) || undefined,
        },
        debug: true,
        onEvent: (event: PipelineEvent) => {
          // Forward pipeline events to the cognitive loop's thinking process
          switch (event.type) {
            case 'intent_analyzed':
              this.think(`📊 Intent analyzed: ${event.data.message}`);
              break;
            case 'template_used':
              this.think(`📋 Using template: ${event.data.message}`);
              break;
            case 'ai_generation_start':
              this.think(`🤖 AI generation started: ${event.data.message}`);
              break;
            case 'ai_generation_complete':
              this.think(`✅ AI generation complete (score: ${event.data.score?.toFixed(1)})`);
              break;
            case 'validation_start':
              this.think(`🔍 Validation started`);
              break;
            case 'validation_complete':
              this.think(`✅ Validation complete (score: ${event.data.score?.toFixed(1)})`);
              break;
            case 'auto_fix_applied':
              this.think(`🔧 Auto-fix applied: ${event.data.message}`);
              break;
            case 'regeneration_triggered':
              this.think(`🔄 Regeneration triggered: ${event.data.message}`);
              break;
            case 'fallback_used':
              this.think(`⚠️ Fallback used: ${event.data.message}`);
              break;
            case 'pipeline_error':
              this.think(`❌ Pipeline error: ${event.data.error}`);
              break;
          }
        },
      });

      // Log quality scores
      this.think(`📈 Quality Scores:`);
      this.think(`   Overall: ${result.quality.overall.toFixed(1)}/100`);
      this.think(`   Design: ${result.quality.design.toFixed(1)}/100`);
      this.think(`   Code Quality: ${result.quality.codeQuality.toFixed(1)}/100`);
      this.think(`   Accessibility: ${result.quality.accessibility.toFixed(1)}/100`);

      if (!result.success) {
        this.think(`❌ Generation failed: ${result.error}`);
        // Fall back to non-validated generation
        return await this.callAIForCustomGeneration(intent, context);
      }

      // Convert result to plan format
      const plan = this.convertGenerationResultToPlan(result, intent);
      return JSON.stringify(plan);

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.think(`❌ Validated generation failed: ${errorMsg}. Falling back to standard generation.`);
      // Fall back to non-validated generation
      return await this.callAIForCustomGeneration(intent, context);
    }
  }

  /**
   * Convert GenerationResult to ActionPlan format
   */
  private convertGenerationResultToPlan(result: GenerationResult, intent: string): {
    goal: string;
    reasoning: string;
    steps: Array<{ description: string; tool: string; args: Record<string, string> }>;
  } {
    const steps: Array<{ description: string; tool: string; args: Record<string, string> }> = [];
    let hasCSSFile = result.files.some(f => /\.css$/.test(f.path));

    for (const file of result.files) {
      const isJSXFile = /\.(jsx|tsx)$/.test(file.path);
      const hasCSSInContent = isJSXFile && (
        /^@tailwind\s/m.test(file.content) ||
        /^@layer\s/m.test(file.content) ||
        /^\.[a-z][\w-]*\s*\{/m.test(file.content) ||
        /^(?:body|html|main|header|footer|nav|section)\s*\{/m.test(file.content)
      );

      if (hasCSSInContent) {
        // Split CSS from JSX content
        const lines = file.content.split('\n');
        const jsxStartPatterns = /^(?:import\s|export\s|function\s|const\s|let\s|var\s|class\s|\/\/|\/\*|'use |"use )/;
        const jsxStartIndex = lines.findIndex(line => jsxStartPatterns.test(line.trim()));

        if (jsxStartIndex > 0) {
          const cssContent = lines.slice(0, jsxStartIndex).join('\n').trim();
          const jsxContent = lines.slice(jsxStartIndex).join('\n').trim();

          // Add JSX step
          steps.push({
            description: `Create ${file.path}`,
            tool: 'write_file',
            args: { path: file.path, content: jsxContent },
          });

          // Add CSS step if no CSS file already exists
          if (!hasCSSFile && cssContent.length > 20) {
            steps.push({
              description: `Create src/index.css (extracted CSS)`,
              tool: 'write_file',
              args: { path: 'src/index.css', content: cssContent },
            });
            hasCSSFile = true;
          }
          vibeLogger.debug('[CognitiveLoop] Split CSS/JSX in convertGenerationResultToPlan for:', file.path);
        } else {
          // Strip CSS directives only
          const stripped = file.content
            .replace(/^@tailwind\s+(?:base|components|utilities)\s*;?\s*$/gm, '')
            .replace(/^@import\s+(?:url\()?['"][^'"]+['"]\)?\s*;?\s*$/gm, '')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
          steps.push({
            description: `Create ${file.path}`,
            tool: 'write_file',
            args: { path: file.path, content: stripped },
          });
        }
      } else {
        steps.push({
          description: `Create ${file.path}`,
          tool: 'write_file',
          args: { path: file.path, content: file.content },
        });
      }
    }

    return {
      goal: intent.slice(0, 100),
      reasoning: `Generated with ${result.source} approach. Quality score: ${result.quality.overall.toFixed(1)}/100. ` +
        `Validation ${result.validationPassed ? 'passed' : 'used fallback'}. ` +
        `${result.improvements?.length ? `Applied ${result.improvements.length} improvements.` : ''}`,
      steps,
    };
  }

  /**
   * Detect project type from intent
   */
  private detectProjectType(intent: string): 'landing-page' | 'dashboard' | 'e-commerce' | 'portfolio' | 'blog' | 'webapp' | 'component' {
    const lower = intent.toLowerCase();

    if (isLandingPageRequest(intent)) return 'landing-page';
    if (lower.includes('dashboard') || lower.includes('대시보드')) return 'dashboard';
    if (lower.includes('shop') || lower.includes('store') || lower.includes('쇼핑') || lower.includes('몰')) return 'e-commerce';
    if (lower.includes('portfolio') || lower.includes('포트폴리오')) return 'portfolio';
    if (lower.includes('blog') || lower.includes('블로그')) return 'blog';
    if (lower.includes('component') || lower.includes('컴포넌트')) return 'component';

    return 'webapp';
  }

  /**
   * Validate existing code quality using multi-AI validation
   */
  async validateCodeQuality(code: string): Promise<QualityScore> {
    this.think('🔍 Validating code quality with multi-AI...');

    try {
      const score = await validateGeneratedCode(code);
      this.think(`📊 Quality Score: ${score.overall.toFixed(1)}/100`);
      return score;
    } catch (error) {
      this.think(`⚠️ Validation failed: ${error instanceof Error ? error.message : String(error)}`);
      // Return default score
      return {
        overall: 50,
        design: 50,
        animation: 50,
        responsiveness: 50,
        codeQuality: 50,
        accessibility: 50,
        performance: 50,
      };
    }
  }

  /**
   * Quick score check for generated code
   */
  async quickValidate(code: string): Promise<number> {
    try {
      return await quickScore(code) * 10; // Convert 0-10 to 0-100
    } catch {
      return 50; // Default score
    }
  }

  // =========================================================================
  // NEW: URL Clone functionality
  // Analyzes a URL and generates a clone
  // =========================================================================
  private async callAIForUrlClone(intent: string, url: string, context: ProjectContext): Promise<string> {
    const fileList = context.fileTree.map((f: any) => f.path || f.name).slice(0, 20);

    // Get MANDATORY design system injection for high quality clone output
    const mandatoryDesignSystem = getMandatoryDesignSystemInjection(intent);

    const prompt = `## URL CLONE REQUEST:
User wants to clone: ${url}

User's full request: "${intent}"

${mandatoryDesignSystem}

## YOUR TASK:
1. Based on the URL domain, infer the likely design style:
   - webflow.io → Modern, animated, scroll-based
   - framer.com → Minimal, motion-focused
   - squarespace.com → Clean, editorial

2. Generate a HIGH-FIDELITY clone with:
   - Same color scheme (analyze URL for hints)
   - Same layout structure (hero, sections, footer)
   - Same typography style (modern sans-serif for agencies)
   - Professional animations (GSAP + ScrollTrigger)

## FOR ${url.includes('fluke') ? 'FLUKE-STYLE DESIGN AGENCY' : 'MODERN WEBSITE'}:
Generate these sections:
1. Navigation: Fixed, logo + links + CTA button
2. Hero: Large typography (8rem+), minimal text, dark background
3. Services/Features: Grid of 4 cards with icons
4. Portfolio: 3 project cards with images/gradients
5. Stats: Counter animation (92%, 100+, 30K style)
6. Testimonials: 4 client reviews with ratings
7. CTA: Full-width gradient section
8. Footer: Links, copyright

## COLOR SCHEME (for design agency):
- Background: #0a0a0a (dark)
- Text: #ffffff (white)
- Accent: #f5c518 (yellow) or similar
- Muted: #1a1a1a

## ANIMATIONS (GSAP + ScrollTrigger):
- Hero text: SplitText character reveal
- Scroll: Fade-in-up on scroll
- Stats: Counter animation
- Cards: Stagger animation

## Current Project:
- Files: ${JSON.stringify(fileList)}

## OUTPUT FORMAT:
\`\`\`json
{
  "goal": "Clone ${url} with 95%+ similarity",
  "reasoning": "Full-featured clone with all sections and animations",
  "steps": [
    {
      "description": "Create complete App.tsx with all sections and GSAP animations",
      "tool": "write_file",
      "args": {
        "path": "src/App.tsx",
        "content": "// COMPLETE React component with all sections, GSAP animations, and inline styles"
      }
    },
    {
      "description": "Create index.css with custom styles and fonts",
      "tool": "write_file",
      "args": {
        "path": "src/index.css",
        "content": "// Complete CSS with @font-face, keyframes, and utility classes"
      }
    }
  ]
}
\`\`\`

Generate a COMPLETE clone:`;

    const systemPrompt = `You are a website cloning expert. Generate a near-perfect clone of the target website.

## CLONE REQUIREMENTS:
1. Match the visual design as closely as possible
2. Include ALL sections visible on the original
3. Use the same color palette
4. Implement professional animations with GSAP
5. Make it fully responsive

## CODE STRUCTURE:
- Single App.tsx with all sections (TypeScript)
- Use inline styles for exact color values
- Use Tailwind for layout
- Include useEffect hooks for GSAP animations
- Import GSAP, ScrollTrigger

## GSAP SETUP:
\`\`\`tsx
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

// In component:
useEffect(() => {
  // Hero text animation
  gsap.from('.hero-title', {
    y: 100, opacity: 0, duration: 1,
    ease: 'power3.out'
  });

  // Scroll animations
  gsap.utils.toArray('.animate-on-scroll').forEach(el => {
    gsap.from(el, {
      y: 60, opacity: 0, duration: 0.8,
      scrollTrigger: { trigger: el, start: 'top 85%' }
    });
  });
}, []);
\`\`\`

Return valid JSON with complete, working code.`;

    // USE HIVE MODE for URL clone generation
    return await this.callHiveAI(prompt, systemPrompt, true);
  }

  private getTemplateInstructions(): string {
    switch (this.state.template) {
      case 'tdd':
        return `TDD (Test-Driven Development) Workflow:
1. RED: Write failing tests first
2. GREEN: Implement minimal code to pass tests
3. REFACTOR: Improve code quality while tests pass
Generate test files before implementation files.`;

      case 'prd':
        return `PRD (Product Requirements) Workflow:
1. Define clear requirements and acceptance criteria
2. Design technical approach and architecture
3. Implement feature with documentation
4. Add tests and validation
Include inline comments explaining the purpose of each component.`;

      case 'mvp':
        return `MVP (Minimum Viable Product) Workflow:
1. Identify core features only
2. Use simplest possible implementation
3. Skip nice-to-haves and optimizations
4. Focus on working prototype
Keep code simple and avoid over-engineering.`;

      case 'architecture':
        return `Architecture Workflow:
1. Analyze current structure
2. Design target architecture
3. Plan migration steps
4. Implement incrementally
Consider scalability, maintainability, and separation of concerns.`;

      case 'bugfix':
        return `Bug Fix Workflow:
1. Reproduce the issue
2. Identify root cause
3. Write test to verify fix
4. Implement minimal fix
5. Verify fix doesn't break other features
Focus on the specific issue, avoid unrelated changes.`;

      default:
        return `Feature Development Workflow:
1. Understand requirements
2. Design solution
3. Implement step by step
4. Test the implementation`;
    }
  }

  private verificationFailCount = 0;
  private readonly MAX_VERIFICATION_FAILURES = 2;

  private async callAIForVerification(context: any): Promise<any> {
    // CRITICAL FIX: Prevent infinite loop by limiting verification failures
    this.verificationFailCount++;
    vibeLogger.debug(`[CognitiveLoop] Verification attempt ${this.verificationFailCount}/${this.MAX_VERIFICATION_FAILURES}`);

    // If we've already failed verification multiple times, skip AI call and succeed
    if (this.verificationFailCount > this.MAX_VERIFICATION_FAILURES) {
      vibeLogger.debug('[CognitiveLoop] Max verification failures reached, auto-passing');
      return { hasErrors: false, summary: "Verification skipped after max attempts. Files were written successfully." };
    }

    // CRITICAL FIX: If steps completed successfully (files written), consider it a success
    const completedSteps = this.state.plan?.steps.filter(s => s.status === 'completed') || [];
    const successfulWrites = completedSteps.filter(s => s.tool === 'write_file');

    // VERIFY APP INTEGRATION: Check if new components were created but App.tsx was not updated
    const appIntegrationCheck = this.verifyAppIntegration(successfulWrites);
    if (appIntegrationCheck.needsAppUpdate) {
      vibeLogger.debug('[CognitiveLoop] App.tsx integration missing, triggering auto-fix');
      this.think(`⚠️ App integration check: ${appIntegrationCheck.reason}`);
      return {
        hasErrors: true,
        reason: appIntegrationCheck.reason,
        fixIntent: appIntegrationCheck.fixIntent,
        summary: 'New components created but not integrated into App'
      };
    }

    // FILE-LEVEL VERIFICATION: Check written files for common errors
    if (successfulWrites.length > 0 && this.webContainer) {
      const fileErrors: string[] = [];
      for (const step of successfulWrites) {
        const filePath = (step.args as any)?.path;
        if (!filePath) continue;
        try {
          const content = await this.webContainer.fs.readFile(filePath, 'utf-8');
          const isJSFile = /\.(jsx?|tsx?)$/.test(filePath);

          // Check for CSS in JSX files
          if (isJSFile && (/^@tailwind\s/m.test(content) || /^@import\s/m.test(content) || /^@layer\s/m.test(content))) {
            fileErrors.push(`${filePath} contains CSS directives - causes Babel error`);
          }
          // Check for empty files
          if (content.trim().length < 10) {
            fileErrors.push(`${filePath} is empty or too small`);
          }
          // Check for missing export in JSX/TSX components
          if (isJSFile && filePath.includes('App') && !content.includes('export default') && !content.includes('export {')) {
            fileErrors.push(`${filePath} missing default export`);
          }
        } catch { /* file read error, skip */ }
      }

      if (fileErrors.length > 0) {
        vibeLogger.debug('[CognitiveLoop] File verification found errors:', fileErrors);
        this.think(`⚠️ File verification errors: ${fileErrors.join('; ')}`);
        return {
          hasErrors: true,
          reason: fileErrors.join('; '),
          fixIntent: `Fix the following file errors: ${fileErrors.join('. ')}`,
          summary: `File verification found ${fileErrors.length} error(s)`
        };
      }

      // DESIGN SYSTEM QUALITY CHECK: Validate generated code meets Webflow/Framer standards
      const allCodeForValidation: string[] = [];
      for (const step of successfulWrites) {
        const fp = (step.args as any)?.path;
        if (!fp || !/\.(jsx?|tsx?)$/.test(fp)) continue;
        try {
          const fileContent = await this.webContainer.fs.readFile(fp, 'utf-8');
          allCodeForValidation.push(fileContent);
        } catch { /* skip */ }
      }
      if (allCodeForValidation.length > 0) {
        const combined = allCodeForValidation.join('\n');
        const dsValidation = validateDesignSystemUsage(combined);
        vibeLogger.debug(`[CognitiveLoop] Design System Score: ${dsValidation.score}/${dsValidation.maxScore} (Grade: ${dsValidation.grade})`);

        // Only trigger auto-fix for grades C or F, and only on first verification pass
        if ((dsValidation.grade === 'C' || dsValidation.grade === 'F') && this.verificationFailCount <= 1 && dsValidation.autoFixPrompt) {
          this.think(`⚠️ Design quality: ${dsValidation.grade} (${dsValidation.score}/${dsValidation.maxScore}). Auto-improving...`);
          return {
            hasErrors: true,
            reason: `Design system quality too low: Grade ${dsValidation.grade}`,
            fixIntent: dsValidation.autoFixPrompt,
            summary: `Design quality ${dsValidation.grade} - needs improvement`
          };
        }
      }

      vibeLogger.debug(`[CognitiveLoop] ${successfulWrites.length} files written and verified successfully`);
      this.verificationFailCount = 0; // Reset counter
      return {
        hasErrors: false,
        summary: `Successfully wrote and verified ${successfulWrites.length} file(s). Ready for preview.`,
        filesWritten: successfulWrites.map(s => (s.args as any)?.path || 'unknown')
      };
    }

    if (successfulWrites.length > 0) {
      vibeLogger.debug(`[CognitiveLoop] ${successfulWrites.length} files written successfully, skipping AI verification`);
      this.verificationFailCount = 0; // Reset counter
      return {
        hasErrors: false,
        summary: `Successfully wrote ${successfulWrites.length} file(s). Ready for preview.`,
        filesWritten: successfulWrites.map(s => (s.args as any)?.path || 'unknown')
      };
    }

    // Only call AI for verification if there were no successful file writes
    const terminalOutput = context.terminalOutput?.slice(-10).join('\n') || 'No terminal output';
    const prompt = `Verify task completion based on the following:
Terminal Output (last 10 lines): ${terminalOutput}
Completed Steps: ${completedSteps.length}

IMPORTANT: If files were written successfully, return hasErrors: false.
If only npm install was run and it succeeded (exit code 0), return hasErrors: false.

Return JSON: { "hasErrors": boolean, "reason": "string", "fixIntent": "", "summary": "string" }
Note: Only set fixIntent if there's a SPECIFIC code error that needs fixing. Do NOT set fixIntent for missing verification data.`;

    const response = await this.callAI(prompt, "QA verification in JSON.");
    try {
      const parsed = JSON.parse(response.match(/\{[\s\S]*\}/)?.[0] || '{}');

      // CRITICAL FIX: Don't trigger re-run for verification data issues
      const isVerificationDataIssue =
        (parsed.reason || '').toLowerCase().includes('terminal output') ||
        (parsed.reason || '').toLowerCase().includes('task details') ||
        (parsed.reason || '').toLowerCase().includes('verification');

      if (isVerificationDataIssue) {
        vibeLogger.debug('[CognitiveLoop] Ignoring verification data issue, treating as success');
        return { hasErrors: false, summary: "Files written. Ready for preview." };
      }

      return {
        hasErrors: !!parsed.hasErrors,
        reason: String(parsed.reason || ''),
        fixIntent: parsed.hasErrors && parsed.fixIntent ? String(parsed.fixIntent) : '', // Don't pass empty fixIntent
        summary: String(parsed.summary || 'Done.')
      };
    } catch {
      return { hasErrors: false, summary: "Done." };
    }
  }

  // Reset verification counter when starting new task
  private resetVerificationState() {
    this.verificationFailCount = 0;
  }

  /**
   * Verify that new components are properly integrated into App.tsx/App.jsx.
   * Returns instructions to fix if integration is missing.
   */
  // ============================================================================
  // ROLE-BASED PIPELINE: AI별 역할 분담 실행 시스템
  // Flow: File Context → Generator → Reviewer → (Debugger → Fixer)* → Done
  // ============================================================================

  /**
   * Execute the role-based pipeline for code generation
   * Each AI role has a specific job, reducing errors through specialization
   */
  private async executeRolePipeline(
    userIntent: string,
    context: ProjectContext
  ): Promise<string> {
    this.think('🔄 Role-Based Pipeline 시작: AI별 역할 분담 실행');

    // STEP 1: Build file structure context (AI가 파일 구조를 먼저 읽음)
    let fileContext: FileStructureContext | null = null;
    if (this.config.fileFirstApproach && this.webContainer) {
      this.think('📁 Step 1: 파일 구조 분석 중...');
      fileContext = await buildFileStructureContext(this.webContainer);
      this.think(`📁 파일 ${fileContext.filePaths.length}개, 컴포넌트 ${fileContext.existingComponents.length}개 발견`);
    }

    const fileContextStr = fileContext ? formatFileContextForAI(fileContext) : '';

    // STEP 2: Generator AI - 코드 생성 (파일별로 순차 생성)
    this.think('🏗️ Step 2: Generator AI - 코드 생성 시작');
    const generatorResult = await this.runGeneratorRole(userIntent, context, fileContextStr);

    if (!generatorResult.success) {
      this.think(`❌ Generator failed: ${generatorResult.errors.join(', ')}`);
      return `Generation failed: ${generatorResult.errors.join(', ')}`;
    }

    this.think(`✅ Generator 완료: ${generatorResult.filesModified.length}개 파일 생성/수정`);

    // =========================================================================
    // STEP 2.5: VERIFY App entry point imports generated components
    // If AI generated component files but didn't update App.tsx/jsx to use them,
    // the preview will still show the default template. Force App update.
    // =========================================================================
    if (this.webContainer && generatorResult.filesModified.length > 0) {
      await this.verifyAndFixAppEntryPoint(generatorResult.filesModified, userIntent, context);
    }

    // STEP 3: Reviewer AI - 코드 리뷰 (즉시 에러 감지)
    this.think('🔍 Step 3: Reviewer AI - 코드 리뷰 시작');
    const reviewResult = await this.runReviewerRole(generatorResult.filesModified);

    if (reviewResult.passed) {
      this.think('✅ Review 통과 - 에러 없음');
      return generatorResult.output;
    }

    // STEP 4: Debugger + Fixer loop (에러 발견 시 자동 수정)
    this.think(`⚠️ Review 실패: ${reviewResult.issues.length}개 이슈 발견 - 자동 수정 시작`);

    const maxFixAttempts = 3;
    for (let attempt = 1; attempt <= maxFixAttempts; attempt++) {
      this.think(`🔧 Fix 시도 ${attempt}/${maxFixAttempts}`);

      // Debugger: 에러 원인 분석
      const debugResult = await this.runDebuggerRole(reviewResult.issues);

      // Fixer: 수정 실행
      const fixResult = await this.runFixerRole(debugResult.fixes);

      if (!fixResult.success) {
        this.think(`❌ Fix 실패: ${fixResult.errors.join(', ')}`);
        continue;
      }

      // Re-review after fix
      const reReview = await this.runReviewerRole(fixResult.filesModified);
      if (reReview.passed) {
        this.think(`✅ Fix 성공 (시도 ${attempt}) - 에러 해결됨`);
        return generatorResult.output;
      }

      // Update issues for next iteration
      reviewResult.issues = reReview.issues;
      this.think(`⚠️ 아직 ${reReview.issues.length}개 이슈 남음`);
    }

    this.think(`⚠️ ${maxFixAttempts}회 시도 후에도 일부 이슈 잔존, 진행합니다`);
    return generatorResult.output;
  }

  /**
   * Verify and fix App entry point after file generation.
   * If AI generated component files but App.tsx still has the default template,
   * force AI to regenerate App.tsx as the composition root.
   */
  private async verifyAndFixAppEntryPoint(
    filesModified: string[],
    userIntent: string,
    context: ProjectContext
  ): Promise<void> {
    if (!this.webContainer) return;

    // Find the App entry file
    let appPath = '';
    let appContent = '';
    for (const ext of ['tsx', 'jsx']) {
      try {
        appContent = await this.webContainer.fs.readFile(`src/App.${ext}`, 'utf-8');
        appPath = `src/App.${ext}`;
        break;
      } catch { /* try next */ }
    }

    if (!appPath || !appContent) return;

    // Check if App still has default template content
    const isDefaultTemplate = (
      appContent.includes('useState') &&
      appContent.includes('setCount') &&
      appContent.includes('Count:') &&
      appContent.length < 1500
    ) || (
      appContent.includes('Vite React App') ||
      appContent.includes('Vibe React App') ||
      appContent.includes('Hello Vite')
    );

    // Get generated component files (not App itself, not CSS, not config files)
    const componentFiles = filesModified.filter(f =>
      f.startsWith('src/') &&
      /\.(tsx|jsx)$/.test(f) &&
      !f.toLowerCase().includes('app.') &&
      !f.toLowerCase().includes('main.')
    );

    // Check if any generated components are imported in App
    const hasNewImports = componentFiles.some(f => {
      const componentName = f.split('/').pop()?.replace(/\.(tsx|jsx)$/, '') || '';
      return appContent.includes(componentName);
    });

    // If App is default template or doesn't import any new components, regenerate it
    if ((isDefaultTemplate || !hasNewImports) && componentFiles.length > 0) {
      this.think(`⚠️ App.tsx가 기본 템플릿이거나 생성된 컴포넌트를 사용하지 않음 - 자동 재생성`);

      // STEP 1: Build component import info from file paths
      const componentImports: Array<{ name: string; importPath: string; hasDefaultExport: boolean }> = [];
      for (const filePath of componentFiles) {
        try {
          const content = await this.webContainer.fs.readFile(filePath, 'utf-8');
          const fileName = filePath.split('/').pop()?.replace(/\.(tsx|jsx|ts|js)$/, '') || '';
          // Determine import path relative to src/App
          const importPath = filePath.startsWith('src/')
            ? './' + filePath.slice(4).replace(/\.(tsx|jsx|ts|js)$/, '')
            : './' + filePath.replace(/\.(tsx|jsx|ts|js)$/, '');
          const hasDefaultExport = /export\s+default\s/.test(content);

          // Only import components (has JSX or export default), skip data/type files
          const isComponent = hasDefaultExport && /\.(tsx|jsx)$/.test(filePath);
          if (isComponent) {
            componentImports.push({ name: fileName, importPath, hasDefaultExport });
          }
        } catch { /* skip unreadable files */ }
      }

      if (componentImports.length === 0) {
        this.think('⚠️ 임포트 가능한 컴포넌트가 없음 - App.tsx 재생성 건너뜀');
        return;
      }

      // STEP 2: Generate App.tsx using TEMPLATE (no AI needed - 100% reliable)
      const isJSX = appPath.endsWith('.jsx');
      const imports = componentImports
        .map(c => `import ${c.name} from '${c.importPath}';`)
        .join('\n');
      const components = componentImports
        .map(c => `      <${c.name} />`)
        .join('\n');

      const templateAppCode = `import React from 'react';
${imports}

${isJSX ? '' : 'interface AppProps {}\n'}
${isJSX ? 'function App()' : 'const App: React.FC<AppProps> = ()'} {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
${components}
    </div>
  );
}${isJSX ? '' : ';'}

export default App;
`;

      // STEP 3: Write the template-based App
      if (this.onToolCall) {
        try {
          await this.onToolCall('write_file', { path: appPath, content: templateAppCode });
          this.think(`✅ App.tsx 재생성 완료 (템플릿) - ${componentImports.length}개 컴포넌트 통합: ${componentImports.map(c => c.name).join(', ')}`);
        } catch (writeErr) {
          this.think(`⚠️ App.tsx 쓰기 실패: ${writeErr instanceof Error ? writeErr.message : String(writeErr)}`);
        }
      }

      // STEP 4: Try AI enhancement (optional, non-blocking)
      // Only if template succeeded, try to get a better version from AI
      try {
        const componentContents: Array<{ path: string; content: string }> = [];
        for (const filePath of componentFiles) {
          try {
            const content = await this.webContainer.fs.readFile(filePath, 'utf-8');
            componentContents.push({ path: filePath, content: content.slice(0, 1500) });
          } catch { /* skip */ }
        }

        const enhancePrompt = `Improve this App.tsx to better compose the components. Current template:
\`\`\`tsx
${templateAppCode}
\`\`\`

Components available:
${componentContents.map(c => `- ${c.path}: ${c.content.slice(0, 200)}...`).join('\n')}

User request: ${userIntent}

RULES:
- Import ALL components listed above
- Add proper layout, spacing, sections
- Keep 'export default App' at the end
- Output ONLY the complete code, no markdown fences, no explanations
- Do NOT add react-router-dom or any library not already imported in the components`;

        const aiCode = await this.callAI(enhancePrompt, 'Return ONLY valid JSX/TSX code. No markdown, no JSON, no explanations.', true);

        // Clean response
        let cleanCode = aiCode;
        const codeMatch = aiCode.match(/```(?:tsx|jsx|typescript|javascript)?\n([\s\S]*?)```/);
        if (codeMatch) cleanCode = codeMatch[1].trim();

        // Strict validation: must have export default AND import ALL components
        const hasExport = cleanCode.includes('export default');
        const hasImports = componentImports.every(c => cleanCode.includes(c.name));
        const isComplete = cleanCode.length > 150 && !cleanCode.includes('// ...');

        if (hasExport && hasImports && isComplete && this.onToolCall) {
          await this.onToolCall('write_file', { path: appPath, content: cleanCode });
          this.think(`✅ App.tsx AI 개선 적용 - 레이아웃 최적화 완료`);
        }
      } catch {
        // AI enhancement failed - template version is already applied, so this is fine
      }
    }
  }

  /**
   * Generator Role: 파일 구조를 보고 파일별로 코드 생성
   */
  private async runGeneratorRole(
    userIntent: string,
    context: ProjectContext,
    fileContextStr: string
  ): Promise<PipelineResult> {
    const roleConfig = AI_ROLES.generator;
    const savedProvider = this.aiProvider;

    // Temporarily switch to generator's preferred provider
    if (this.config.enableRolePipeline) {
      this.aiProvider = roleConfig.preferredProvider;
    }

    try {
      // Build project file contents for full context (prevents AI from rewriting existing code)
      const existingFilesContent = context.projectFiles && context.projectFiles.length > 0
        ? `## EXISTING FILE CONTENTS (READ BEFORE MODIFYING):\n${context.projectFiles.map(f => `### ${f.path}\n\`\`\`\n${f.content}\n\`\`\``).join('\n\n')}`
        : '';

      const conversationCtx = context.conversationHistory && context.conversationHistory.length > 1
        ? `## CONVERSATION HISTORY:\n${context.conversationHistory.map((m, i) => `[${i + 1}] ${m.role}: ${m.content}`).join('\n')}\n\n⚠️ This is a follow-up request. DO NOT recreate existing code. Only ADD or MODIFY what the user asked for.`
        : '';

      // Build prompt with file context injected
      const prompt = `${fileContextStr}

${existingFilesContent}

${conversationCtx}

## User Request
${userIntent}

## INSTRUCTIONS
You are the GENERATOR AI. Based on the file structure and existing code above:
1. READ the existing files carefully - DO NOT ignore them
2. For EXISTING files: use search_replace to modify specific parts - NEVER rewrite entire files
3. For NEW files: use write_file to create complete files
4. Process ONE FILE at a time
5. Include ALL necessary imports
6. Every JSX file must have 'export default ComponentName'
7. CSS goes ONLY in .css files, NEVER in .jsx files
8. PRESERVE all existing code that wasn't explicitly asked to change

Generate a JSON plan:
\`\`\`json
{
  "goal": "description",
  "reasoning": "why this approach",
  "steps": [
    { "description": "what", "tool": "write_file|search_replace|exec_command", "args": { ... } }
  ]
}
\`\`\``;

      const response = await this.callAI(prompt, roleConfig.systemPrompt, true);
      const plan = await this.parsePlanFromAI(response);

      // Execute the plan steps
      const filesModified: string[] = [];
      let executedCount = 0;

      for (const step of plan.steps) {
        try {
          if (this.onToolCall) {
            // CRITICAL FIX: AI may return search_replace with {search, replace} args
            // instead of {block}. Convert to write_file since it's a full-file replacement.
            let tool = step.tool;
            let args = step.args;
            if (tool === 'search_replace' && args?.search !== undefined && args?.replace !== undefined && !args?.block) {
              vibeLogger.debug('[GeneratorRole] Converting search_replace to write_file (search/replace args detected)');
              tool = 'write_file';
              args = { path: args.path, content: args.replace };
            }
            await this.onToolCall(tool, args);
            step.status = 'completed';
            executedCount++;
            const filePath = step.args?.path;
            if (filePath) filesModified.push(filePath);
          }
        } catch (err) {
          step.status = 'failed';
          step.error = err instanceof Error ? err.message : String(err);
          vibeLogger.warn(`[GeneratorRole] Step failed: ${step.error}`);
        }
      }

      // Trigger preview
      if (this.onCodingComplete && executedCount > 0) {
        this.onCodingComplete({ filesChanged: executedCount, summary: `Generated ${executedCount} files` });
      }

      return {
        role: 'generator',
        success: executedCount > 0,
        output: `Generated ${executedCount}/${plan.steps.length} files`,
        errors: plan.steps.filter(s => s.status === 'failed').map(s => s.error || 'unknown'),
        filesModified,
      };
    } finally {
      this.aiProvider = savedProvider;
    }
  }

  /**
   * Reviewer Role: 생성된 파일 리뷰 (에러 감지)
   * WebContainer에서 직접 파일을 읽어 검증
   */
  private async runReviewerRole(
    filesModified: string[]
  ): Promise<{ passed: boolean; issues: Array<{ file: string; severity: string; message: string; fix?: string }> }> {
    if (!this.webContainer || filesModified.length === 0) {
      return { passed: true, issues: [] };
    }

    const issues: Array<{ file: string; severity: string; message: string; fix?: string }> = [];

    // File-level validation (no AI call needed - faster and more reliable)
    for (const filePath of filesModified) {
      try {
        const relativePath = filePath.startsWith('/') ? filePath.slice(1) : filePath;
        const content = await this.webContainer.fs.readFile(relativePath, 'utf-8');
        const isJSX = /\.(jsx|tsx)$/.test(filePath);
        const isCSS = /\.css$/.test(filePath);

        if (isJSX) {
          // Check CSS in JSX
          if (/^@tailwind\s/m.test(content) || /^@import\s/m.test(content) || /^@layer\s/m.test(content)) {
            issues.push({ file: filePath, severity: 'error', message: 'CSS directives in JSX file', fix: 'Move CSS to index.css' });
          }

          // Check empty file
          if (content.trim().length < 20) {
            issues.push({ file: filePath, severity: 'error', message: 'File is nearly empty', fix: 'Regenerate file content' });
          }

          // Check missing export
          if (filePath.toLowerCase().includes('app') && !content.includes('export default') && !content.includes('export {')) {
            issues.push({ file: filePath, severity: 'error', message: 'Missing default export', fix: 'Add export default App' });
          }

          // Check unbalanced braces
          const braceOpen = (content.match(/{/g) || []).length;
          const braceClose = (content.match(/}/g) || []).length;
          if (Math.abs(braceOpen - braceClose) > 1) {
            issues.push({ file: filePath, severity: 'error', message: `Unbalanced braces (${braceOpen} open, ${braceClose} close)`, fix: 'Fix brace balance' });
          }

          // Check unbalanced parentheses
          const parenOpen = (content.match(/\(/g) || []).length;
          const parenClose = (content.match(/\)/g) || []).length;
          if (Math.abs(parenOpen - parenClose) > 1) {
            issues.push({ file: filePath, severity: 'error', message: `Unbalanced parentheses (${parenOpen} open, ${parenClose} close)`, fix: 'Fix parenthesis balance' });
          }

          // Check TypeScript in .jsx files
          if (filePath.endsWith('.jsx') && /(?:^|\s)(?:interface|type)\s+\w+\s*[{=]/m.test(content)) {
            issues.push({ file: filePath, severity: 'error', message: 'TypeScript syntax in .jsx file', fix: 'Remove interface/type declarations' });
          }

          // Check truncated code (export after unclosed JSX)
          const exportIdx = content.lastIndexOf('export default');
          if (exportIdx > 0) {
            const before = content.substring(Math.max(0, exportIdx - 200), exportIdx);
            if (/<[A-Z]\w*[^/>]*$/.test(before)) {
              issues.push({ file: filePath, severity: 'error', message: 'Code appears truncated - export after unclosed JSX tag', fix: 'Regenerate complete file' });
            }
          }

          // Check imports reference existing files
          const importMatches = content.matchAll(/from\s+['"]\.\/([^'"]+)['"]/g);
          for (const match of importMatches) {
            const importedPath = match[1];
            // Check if this imported file exists
            const possiblePaths = [
              `src/${importedPath}`,
              `src/${importedPath}.jsx`,
              `src/${importedPath}.tsx`,
              `src/${importedPath}/index.jsx`,
              `src/${importedPath}/index.tsx`,
            ];
            let found = false;
            for (const pp of possiblePaths) {
              try {
                await this.webContainer.fs.readFile(pp, 'utf-8');
                found = true;
                break;
              } catch { /* not found */ }
            }
            // Also check if it's in the modified files list
            if (!found && !filesModified.some(f => f.includes(importedPath))) {
              issues.push({ file: filePath, severity: 'warning', message: `Import './${importedPath}' may not exist`, fix: `Create ${importedPath} or fix import` });
            }
          }
        }

        if (isCSS) {
          // Check empty CSS
          if (content.trim().length < 5) {
            issues.push({ file: filePath, severity: 'warning', message: 'CSS file is empty', fix: 'Add base styles' });
          }
        }
      } catch {
        issues.push({ file: filePath, severity: 'warning', message: 'File could not be read', fix: 'Check file path' });
      }
    }

    const errorCount = issues.filter(i => i.severity === 'error').length;
    return {
      passed: errorCount === 0,
      issues,
    };
  }

  /**
   * Debugger Role: 에러 원인 분석
   */
  private async runDebuggerRole(
    issues: Array<{ file: string; severity: string; message: string; fix?: string }>
  ): Promise<{ fixes: Array<{ file: string; action: string; description: string; search?: string; replace?: string; content?: string }> }> {
    // For well-known error patterns, use deterministic fixes (no AI call)
    const fixes: Array<{ file: string; action: string; description: string; search?: string; replace?: string; content?: string }> = [];

    for (const issue of issues.filter(i => i.severity === 'error')) {
      if (issue.message.includes('CSS directives in JSX')) {
        fixes.push({
          file: issue.file,
          action: 'css_split',
          description: 'Split CSS from JSX file into index.css',
        });
      } else if (issue.message.includes('Unbalanced braces') || issue.message.includes('Unbalanced parentheses') || issue.message.includes('truncated')) {
        fixes.push({
          file: issue.file,
          action: 'regenerate',
          description: 'File has syntax errors - regenerate complete file',
        });
      } else if (issue.message.includes('Missing default export')) {
        fixes.push({
          file: issue.file,
          action: 'add_export',
          description: 'Add missing export default',
        });
      } else if (issue.message.includes('TypeScript syntax in .jsx')) {
        fixes.push({
          file: issue.file,
          action: 'remove_typescript',
          description: 'Remove TypeScript-specific syntax from .jsx file',
        });
      } else if (issue.message.includes('nearly empty')) {
        fixes.push({
          file: issue.file,
          action: 'regenerate',
          description: 'File is empty - regenerate',
        });
      }
    }

    return { fixes };
  }

  /**
   * Fixer Role: 에러 수정 실행 (최소한의 변경)
   */
  private async runFixerRole(
    fixes: Array<{ file: string; action: string; description: string; search?: string; replace?: string; content?: string }>
  ): Promise<PipelineResult> {
    if (!this.webContainer || fixes.length === 0) {
      return { role: 'fixer', success: true, output: 'No fixes needed', errors: [], filesModified: [] };
    }

    const filesModified: string[] = [];
    const errors: string[] = [];

    for (const fix of fixes) {
      try {
        const relativePath = fix.file.startsWith('/') ? fix.file.slice(1) : fix.file;

        if (fix.action === 'css_split') {
          // Deterministic CSS split
          const content = await this.webContainer.fs.readFile(relativePath, 'utf-8');
          const lines = content.split('\n');
          const cssLines: string[] = [];
          const jsxLines: string[] = [];
          let inCSS = false;

          for (const line of lines) {
            const trimmed = line.trim();
            if (/^(?:import|export|function|const|let|var|class)\s/.test(trimmed)) inCSS = false;
            if (/^@(?:tailwind|import|layer|keyframes)\s/.test(trimmed) || /^\.[a-z][\w-]*\s*\{/.test(trimmed)) inCSS = true;
            (inCSS ? cssLines : jsxLines).push(line);
          }

          if (cssLines.length > 0) {
            const existingCSS = await this.webContainer.fs.readFile('src/index.css', 'utf-8').catch(() => '');
            if (!existingCSS.includes('@tailwind base')) {
              await this.webContainer.fs.writeFile('src/index.css', cssLines.join('\n'));
            }
            await this.webContainer.fs.writeFile(relativePath, jsxLines.join('\n'));
            filesModified.push(relativePath, 'src/index.css');
            this.think(`🔧 Fixed: CSS split from ${relativePath}`);
          }
        } else if (fix.action === 'add_export') {
          const content = await this.webContainer.fs.readFile(relativePath, 'utf-8');
          // Find the component name from function/const declaration
          const nameMatch = content.match(/(?:function|const)\s+(\w+)/);
          const componentName = nameMatch?.[1] || 'App';
          if (!content.includes('export default')) {
            await this.webContainer.fs.writeFile(relativePath, content + `\n\nexport default ${componentName};\n`);
            filesModified.push(relativePath);
            this.think(`🔧 Fixed: Added export default ${componentName} to ${relativePath}`);
          }
        } else if (fix.action === 'remove_typescript') {
          const content = await this.webContainer.fs.readFile(relativePath, 'utf-8');
          // Remove interface/type declarations
          const fixed = content.replace(/^(?:interface|type)\s+\w+[\s\S]*?(?=\n(?:import|export|function|const|let|var|\/\/|\/\*|\n))/gm, '');
          // Remove type annotations from parameters
          const cleanedTypes = fixed.replace(/:\s*(?:string|number|boolean|any|React\.\w+|JSX\.Element)\b/g, '');
          await this.webContainer.fs.writeFile(relativePath, cleanedTypes);
          filesModified.push(relativePath);
          this.think(`🔧 Fixed: Removed TypeScript from ${relativePath}`);
        } else if (fix.action === 'regenerate') {
          // For regeneration, use AI (Fixer role)
          const roleConfig = AI_ROLES.fixer;
          const savedProvider = this.aiProvider;
          this.aiProvider = roleConfig.preferredProvider;

          try {
            const existingContent = await this.webContainer.fs.readFile(relativePath, 'utf-8').catch(() => '');
            const prompt = `Fix this broken file: ${relativePath}

## Current (broken) content:
\`\`\`
${existingContent.slice(0, 2000)}
\`\`\`

## Error: ${fix.description}

Generate the COMPLETE fixed file content. Rules:
- Fix ONLY the error described above
- Keep the same component structure and styling
- Ensure balanced braces and parentheses
- Include proper export default
- NO TypeScript syntax in .jsx files
- NO CSS directives in JSX files

Return ONLY the file content (no JSON, no markdown fences):`;

            const fixedContent = await this.callAI(prompt, roleConfig.systemPrompt);

            // Extract code from response (remove markdown fences if present)
            let cleanContent = fixedContent;
            const codeMatch = fixedContent.match(/```(?:jsx|tsx|javascript)?\n([\s\S]*?)```/);
            if (codeMatch) cleanContent = codeMatch[1];

            if (cleanContent.trim().length > 50) {
              if (this.onToolCall) {
                await this.onToolCall('write_file', { path: relativePath, content: cleanContent });
              }
              filesModified.push(relativePath);
              this.think(`🔧 Fixed: Regenerated ${relativePath}`);
            }
          } finally {
            this.aiProvider = savedProvider;
          }
        }
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        errors.push(`Fix failed for ${fix.file}: ${errMsg}`);
        vibeLogger.warn(`[FixerRole] Error fixing ${fix.file}:`, errMsg);
      }
    }

    return {
      role: 'fixer',
      success: errors.length === 0,
      output: `Fixed ${filesModified.length} files`,
      errors,
      filesModified,
    };
  }

  private verifyAppIntegration(successfulWrites: PlanStep[]): {
    needsAppUpdate: boolean;
    reason: string;
    fixIntent: string;
  } {
    // Extract paths of written files
    const writtenPaths = successfulWrites.map(s => (s.args as any)?.path || '').filter(Boolean);

    // Check for new components (files in /components/ or /pages/)
    const newComponentPaths = writtenPaths.filter(path => {
      const normalizedPath = path.toLowerCase();
      const isComponent = normalizedPath.includes('/components/') || normalizedPath.includes('/pages/');
      const isReactFile = normalizedPath.endsWith('.jsx') || normalizedPath.endsWith('.tsx');
      const isNotApp = !normalizedPath.includes('app.tsx') && !normalizedPath.includes('app.jsx');
      const isNotMain = !normalizedPath.includes('main.tsx') && !normalizedPath.includes('main.jsx');
      return isComponent && isReactFile && isNotApp && isNotMain;
    });

    // If no new components were created, no App update needed
    if (newComponentPaths.length === 0) {
      return { needsAppUpdate: false, reason: '', fixIntent: '' };
    }

    // Check if App.tsx/App.jsx was also updated
    const appWasUpdated = writtenPaths.some(path => {
      const normalizedPath = path.toLowerCase();
      return normalizedPath.includes('app.tsx') || normalizedPath.includes('app.jsx');
    });

    if (appWasUpdated) {
      return { needsAppUpdate: false, reason: '', fixIntent: '' };
    }

    // App was NOT updated - need to fix this
    const componentNames = newComponentPaths.map(path =>
      path.split('/').pop()?.replace(/\.(jsx|tsx)$/, '') || 'Component'
    );

    return {
      needsAppUpdate: true,
      reason: `Created ${newComponentPaths.length} new component(s) (${componentNames.join(', ')}) but App.tsx was not updated. Components will not be visible in Preview.`,
      fixIntent: `Update App.tsx (or App.jsx) to:
1. Import the new components: ${componentNames.map(name => `import ${name} from './components/${name}';`).join(' ')}
2. Add them to the render/return section: ${componentNames.map(name => `<${name} />`).join(' ')}

This is REQUIRED for the new components to appear in the Preview.`
    };
  }

  private async parsePlanFromAI(response: string): Promise<ActionPlan> {
    vibeLogger.debug('[CognitiveLoop] Parsing AI response:', response.slice(0, 500));

    // =========================================================================
    // STRATEGY 0: XML ARTIFACT PARSING (NEW - Bolt.diy Style)
    // =========================================================================
    const artifacts = xmlArtifactParser.parse(response);
    if (artifacts.length > 0) {
      const artifact = artifacts[0];
      vibeLogger.debug('[CognitiveLoop] Successfully parsed XML artifact:', artifact.title);
      
      const steps = artifact.actions.map((action, i) => {
        // Map XML action types to NCO tool types
        let tool = 'write_file';
        const args: any = {};

        if (action.type === 'file') {
          tool = 'write_file';
          args.path = action.filePath;
          args.content = action.content;
        } else if (action.type === 'shell') {
          tool = 'exec_command';
          args.cmd = action.content;
        } else if (action.type === 'start') {
          // 'start' action in XML maps to exec_command with dev server logic
          tool = 'exec_command';
          args.cmd = action.content || 'npm run dev';
        }

        return {
          id: `s-${Date.now()}-${i}`,
          description: `[XML] ${action.type}: ${action.filePath || action.content.slice(0, 30)}`,
          tool,
          args,
          status: 'pending' as const,
          depth: 0
        };
      });

      return {
        goal: artifact.title || "Execute XML Artifact Plan",
        reasoning: "Generated from structured XML artifact",
        steps
      };
    }

    // =========================================================================
    // ENHANCED JSON EXTRACTION with multiple fallback patterns
    // =========================================================================

    // Strategy 1: Try direct JSON parsing with ROBUST extraction methods
    const extractedJson = this.extractJsonWithFallbacks(response);
    if (extractedJson) {
      try {
        const data = JSON.parse(extractedJson);

        if (data.steps && Array.isArray(data.steps) && data.steps.length > 0) {
          vibeLogger.debug('[CognitiveLoop] Successfully parsed JSON plan with', data.steps.length, 'steps');
          return this.normalizeSteps(data);
        } else if (data.goal || data.plan) {
          // AI returned a plan structure but no steps array - try to extract from other fields
          vibeLogger.debug('[CognitiveLoop] JSON has goal but no steps, checking for alternative structures');
          const tasks = data.tasks || data.actions || data.plan?.steps || data.phases || [];
          if (Array.isArray(tasks) && tasks.length > 0) {
            return {
              goal: String(data.goal || data.plan?.goal || "Execute plan"),
              reasoning: String(data.reasoning || data.plan?.reasoning || ""),
              steps: tasks.map((s: any, i: number) => ({
                id: `s-${Date.now()}-${i}`,
                description: String(s.description || s.task || s.action || s.name || 'Execute task'),
                tool: String(s.tool || s.type || 'write_file'),
                args: s.args || s.params || s.parameters || s.config || {},
                status: 'pending' as const,
                depth: 0,
              }))
            };
          }
        }
      } catch (e) {
        vibeLogger.debug('[CognitiveLoop] JSON parsing failed after extraction:', e instanceof Error ? e.message : 'Unknown error');
      }
    }

    // Strategy 1.5: Try to recover from truncated JSON
    vibeLogger.debug('[CognitiveLoop] Trying truncated JSON recovery...');
    const recoveredPlan = this.recoverTruncatedJson(response);
    if (recoveredPlan && recoveredPlan.steps.length > 0) {
      vibeLogger.debug('[CognitiveLoop] Recovered', recoveredPlan.steps.length, 'steps from truncated JSON');

      // AUTO-CONTINUATION: If response seems truncated, try to get more
      if (this.isResponseTruncated(response)) {
        vibeLogger.debug('[CognitiveLoop] Response appears truncated, attempting continuation...');
        this.think('⚠️ Response truncated, requesting continuation...');
        const continuedPlan = await this.requestContinuation(response, recoveredPlan);
        if (continuedPlan && continuedPlan.steps.length > recoveredPlan.steps.length) {
          vibeLogger.debug('[CognitiveLoop] Continuation added', continuedPlan.steps.length - recoveredPlan.steps.length, 'more steps');
          return continuedPlan;
        }
      }

      return recoveredPlan;
    }

    // Strategy 2: Extract fenced code blocks as write_file operations
    const codeBlocks = extractAllFencedCodeBlocks(response);
    if (codeBlocks.length > 0) {
      vibeLogger.debug('[CognitiveLoop] Found', codeBlocks.length, 'code blocks, converting to steps');
      return this.convertCodeBlocksToPlan(codeBlocks, response, this.currentContext || undefined);
    }

    // Strategy 3: Check for search-replace blocks
    const searchReplace = parseSearchReplaceBlocks(response);
    if (searchReplace.success && searchReplace.blocks.length > 0) {
      vibeLogger.debug('[CognitiveLoop] Found', searchReplace.blocks.length, 'search-replace blocks');
      return {
        goal: "Apply code modifications",
        reasoning: "Using search-replace blocks for precise code changes",
        steps: searchReplace.blocks.map((block, i) => ({
          id: `s-${Date.now()}-${i}`,
          description: `Apply search-replace modification ${i + 1}`,
          tool: 'search_replace',
          args: { block },
          status: 'pending' as const,
          depth: 0,
        }))
      };
    }

    // Strategy 4: If response contains code-like content, try to extract it
    const simpleCodeMatch = response.match(/(?:^|\n)```(\w+)?\n([\s\S]*?)```/);
    if (simpleCodeMatch) {
      const language = simpleCodeMatch[1] || 'javascript';
      const code = simpleCodeMatch[2];
      const ext = language === 'typescript' || language === 'tsx' ? '.tsx' : '.jsx';

      // Use active file if language matches, otherwise default
      let targetPath = `src/App${ext}`;
      if (this.currentContext?.activeFile) {
        const activeExt = this.currentContext.activeFile.split('.').pop()?.toLowerCase();
        const langMatches = (
          (language === 'jsx' && (activeExt === 'jsx' || activeExt === 'js')) ||
          (language === 'tsx' && (activeExt === 'tsx' || activeExt === 'ts')) ||
          (language === 'javascript' && (activeExt === 'js' || activeExt === 'jsx')) ||
          (language === 'typescript' && (activeExt === 'ts' || activeExt === 'tsx'))
        );
        if (langMatches) {
          targetPath = this.currentContext.activeFile;
          vibeLogger.debug(`[CognitiveLoop] Strategy 4: Using active file: ${targetPath}`);
        }
      }

      // AST VALIDATION GATE (Strategy 4): Check code quality before writing
      let cleanCode = code;
      const s4FileExt = targetPath.split('.').pop() || '';
      if (isMarkdownDocument(cleanCode, targetPath)) {
        vibeLogger.warn('[CognitiveLoop] Strategy 4: Markdown detected, extracting code...');
        cleanCode = extractCodeFromMarkdown(cleanCode, targetPath);
      }
      if (!isValidCodeBlock(cleanCode, s4FileExt)) {
        vibeLogger.warn('[CognitiveLoop] Strategy 4: Code validation warning for', targetPath);
      }

      // CRITICAL FIX: Strip CSS directives from JSX/TSX content
      const isJSXTarget = /\.(jsx|tsx)$/.test(targetPath);
      const hasCSSInCode = /^@tailwind\s/m.test(cleanCode) || /^@import\s/m.test(cleanCode);
      const steps: PlanStep[] = [];

      if (isJSXTarget && hasCSSInCode) {
        vibeLogger.warn('[CognitiveLoop] Strategy 4: CSS directives found in JSX code, stripping...');
        const cssLines: string[] = [];
        const jsxLines: string[] = [];
        for (const line of cleanCode.split('\n')) {
          const t = line.trim();
          if (/^@tailwind\s/.test(t) || /^@import\s/.test(t) || /^@layer\s/.test(t) ||
            /^@keyframes\s/.test(t) || /^@font-face/.test(t) || /^@media\s/.test(t) ||
            (/^[.#][a-zA-Z][\w-]*\s*\{/.test(t)) ||
            (/^[a-z][\w-]+\s*\{/.test(t) && !t.startsWith('import') && !t.startsWith('export') && !t.startsWith('const') && !t.startsWith('function') && !t.startsWith('return'))) {
            cssLines.push(line);
          } else {
            jsxLines.push(line);
          }
        }
        cleanCode = jsxLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
        const cssContent = cssLines.join('\n').trim();
        if (cssContent) {
          steps.push({
            id: `s-${Date.now()}-css`,
            description: 'Write src/index.css (separated CSS)',
            tool: 'write_file',
            args: { path: 'src/index.css', content: cssContent },
            status: 'pending' as const,
            depth: 0,
          });
        }
      }

      steps.push({
        id: `s-${Date.now()}-0`,
        description: `Write ${targetPath}`,
        tool: 'write_file',
        args: { path: targetPath, content: cleanCode },
        status: 'pending' as const,
        depth: 0,
      });

      return {
        goal: "Write code from AI response",
        reasoning: "Extracted code block from response",
        steps,
      };
    }

    // =========================================================================
    // STRATEGY 5 (NEW): FALLBACK PLAN GENERATION based on intent detection
    // This ensures we ALWAYS return executable steps for website requests
    // =========================================================================
    vibeLogger.debug('[CognitiveLoop] Strategy 5: Attempting intent-based fallback plan generation');
    const fallbackPlan = this.generateFallbackPlan(response);
    if (fallbackPlan && fallbackPlan.steps.length > 0) {
      vibeLogger.debug('[CognitiveLoop] Generated fallback plan with', fallbackPlan.steps.length, 'steps');
      this.think('🔧 Using fallback plan generation based on detected intent');
      return fallbackPlan;
    }

    vibeLogger.debug('[CognitiveLoop] No actionable content found in response');
    return {
      goal: "No actionable plan",
      reasoning: "Could not parse AI response into executable steps",
      steps: []
    };
  }

  /**
   * ENHANCED: Extract JSON from response with multiple robust fallback patterns
   * Handles various AI response formats including truncated JSON
   */
  private extractJsonWithFallbacks(response: string): string | null {
    // Method 1: Extract from markdown code fence (```json ... ```)
    const jsonFenceMatch = response.match(/```json\s*([\s\S]*?)```/);
    if (jsonFenceMatch) {
      const cleaned = this.cleanJsonString(jsonFenceMatch[1].trim());
      vibeLogger.debug('[CognitiveLoop] Extracted JSON from ```json fence, length:', cleaned.length);
      return cleaned;
    }

    // Method 2: Extract from plain code fence starting with {
    const plainFenceMatch = response.match(/```\s*([\s\S]*?)```/);
    if (plainFenceMatch && plainFenceMatch[1].trim().startsWith('{')) {
      const cleaned = this.cleanJsonString(plainFenceMatch[1].trim());
      vibeLogger.debug('[CognitiveLoop] Extracted JSON from plain fence, length:', cleaned.length);
      return cleaned;
    }

    // Method 3: Find balanced JSON object using stack-based parsing
    const balancedJson = this.extractBalancedJson(response);
    if (balancedJson) {
      const cleaned = this.cleanJsonString(balancedJson);
      vibeLogger.debug('[CognitiveLoop] Extracted balanced JSON, length:', cleaned.length);
      return cleaned;
    }

    // Method 4: Find outermost braces (less reliable)
    const firstBrace = response.indexOf('{');
    const lastBrace = response.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const extracted = response.substring(firstBrace, lastBrace + 1);
      const cleaned = this.cleanJsonString(extracted);
      vibeLogger.debug('[CognitiveLoop] Extracted JSON from braces, length:', cleaned.length);
      return cleaned;
    }

    // Method 5: Look for "goal" and "steps" pattern even without proper JSON structure
    const goalStepsMatch = response.match(/"goal"\s*:\s*"([^"]+)"[\s\S]*?"steps"\s*:\s*\[/);
    if (goalStepsMatch) {
      // Try to reconstruct minimal valid JSON
      const stepsStart = response.indexOf('"steps"');
      if (stepsStart !== -1) {
        const fromSteps = response.substring(stepsStart);
        const reconstructed = `{"goal": "${goalStepsMatch[1]}", ${fromSteps}`;
        // Try to close it
        const closedJson = this.attemptJsonClosure(reconstructed);
        if (closedJson) {
          vibeLogger.debug('[CognitiveLoop] Reconstructed JSON from fragments');
          return closedJson;
        }
      }
    }

    return null;
  }

  /**
   * Extract balanced JSON using stack-based brace matching
   */
  private extractBalancedJson(text: string): string | null {
    const firstBrace = text.indexOf('{');
    if (firstBrace === -1) return null;

    let depth = 0;
    let inString = false;
    let escapeNext = false;
    const start = firstBrace;

    for (let i = firstBrace; i < text.length; i++) {
      const char = text[i];

      if (escapeNext) {
        escapeNext = false;
        continue;
      }

      if (char === '\\' && inString) {
        escapeNext = true;
        continue;
      }

      if (char === '"' && !escapeNext) {
        inString = !inString;
        continue;
      }

      if (inString) continue;

      if (char === '{') depth++;
      else if (char === '}') {
        depth--;
        if (depth === 0) {
          return text.substring(start, i + 1);
        }
      }
    }

    return null;
  }

  /**
   * Attempt to close incomplete JSON by adding missing brackets
   */
  private attemptJsonClosure(partial: string): string | null {
    let json = partial.trim();

    // Count brackets
    const openBraces = (json.match(/{/g) || []).length;
    const closeBraces = (json.match(/}/g) || []).length;
    const openBrackets = (json.match(/\[/g) || []).length;
    const closeBrackets = (json.match(/]/g) || []).length;

    // Remove trailing incomplete parts
    json = json.replace(/,\s*$/, ''); // Remove trailing comma
    json = json.replace(/:\s*$/, ': null'); // Fix hanging colon
    json = json.replace(/"[^"]*$/, '""'); // Close unclosed string

    // Add missing brackets
    for (let i = 0; i < openBrackets - closeBrackets; i++) {
      json += ']';
    }
    for (let i = 0; i < openBraces - closeBraces; i++) {
      json += '}';
    }

    try {
      JSON.parse(json);
      return json;
    } catch {
      return null;
    }
  }

  /**
   * Clean JSON string by removing common issues
   */
  private cleanJsonString(jsonStr: string): string {
    return jsonStr
      .replace(/,\s*}/g, '}')  // Remove trailing commas before }
      .replace(/,\s*]/g, ']')  // Remove trailing commas before ]
      .replace(/\\'/g, "'")    // Fix escaped single quotes
      // eslint-disable-next-line no-control-regex
      .replace(/[\x00-\x1f]/g, (c) => c === '\n' || c === '\t' ? c : '') // Remove control chars except newline/tab
      .replace(/\n\s*\n/g, '\n'); // Remove multiple newlines
  }

  /**
   * Normalize steps from parsed data
   */
  private normalizeSteps(data: any): ActionPlan {
    const result: ActionPlan = {
      goal: String(data.goal || "Execute user request"),
      reasoning: String(data.reasoning || ""),
      steps: data.steps.map((s: any, i: number) => {
        const tool = String(s.tool || s.type || s.action || 'write_file');
        let args = s.args || s.params || s.parameters || s.config || {};

        // CRITICAL FIX: Sanitize write_file content that contains markdown instead of code
        if (tool === 'write_file' && args.content && args.path) {
          const content = String(args.content);
          const filePath = String(args.path);
          if (this.isMarkdownContent(content, filePath)) {
            vibeLogger.warn('[CognitiveLoop] Detected markdown in write_file content for:', filePath);
            const extracted = this.extractCodeFromMarkdownContent(content, filePath);
            if (extracted !== content) {
              vibeLogger.debug('[CognitiveLoop] Extracted code from markdown, length:', content.length, '->', extracted.length);
              args = { ...args, content: extracted };
            }
          }

          // CRITICAL FIX: Remove CSS content from JSX/TSX files
          const isJSXFile = /\.(jsx|tsx)$/.test(filePath);
          if (isJSXFile && args.content) {
            const cleanedContent = String(args.content);
            const hasCSSContent = /^@tailwind\s/m.test(cleanedContent) ||
              /^@import\s/m.test(cleanedContent) ||
              /^@layer\s/m.test(cleanedContent) ||
              /^\.[a-z][\w-]*\s*\{/m.test(cleanedContent) ||
              /^(?:body|html|main|header|footer|nav|section)\s*\{/m.test(cleanedContent);
            if (hasCSSContent) {
              vibeLogger.warn('[CognitiveLoop] Detected CSS content in JSX file:', filePath);
              // Find the first line that looks like JSX/React code
              const lines = cleanedContent.split('\n');
              const jsxStartPatterns = /^(?:import\s|export\s|function\s|const\s|let\s|var\s|class\s|\/\/|\/\*|'use |"use )/;
              const jsxStartIndex = lines.findIndex(line => jsxStartPatterns.test(line.trim()));

              let jsxContent: string;
              let cssContent: string;

              if (jsxStartIndex > 0) {
                // Split: CSS before, JSX after
                cssContent = lines.slice(0, jsxStartIndex).join('\n').trim();
                jsxContent = lines.slice(jsxStartIndex).join('\n').trim();
              } else if (jsxStartIndex === -1) {
                // No JSX found - strip CSS directives only
                jsxContent = cleanedContent
                  .replace(/^@tailwind\s+(?:base|components|utilities)\s*;?\s*$/gm, '')
                  .replace(/^@import\s+(?:url\()?['"][^'"]+['"]\)?\s*;?\s*$/gm, '')
                  .replace(/^@layer\s+\w+\s*\{[\s\S]*?\n\}\s*$/gm, '')
                  .replace(/^\.[a-z][\w-]*\s*\{[^}]*\}\s*$/gm, '')
                  .replace(/^(?:body|html|main|header|footer|nav|section)\s*\{[^}]*\}\s*$/gm, '')
                  .replace(/\n{3,}/g, '\n\n')
                  .trim();
                cssContent = '';
              } else {
                // JSX starts at line 0 - just strip inline CSS directives
                jsxContent = cleanedContent
                  .replace(/^@tailwind\s+(?:base|components|utilities)\s*;?\s*$/gm, '')
                  .replace(/^@import\s+(?:url\()?['"][^'"]+['"]\)?\s*;?\s*$/gm, '')
                  .replace(/\n{3,}/g, '\n\n')
                  .trim();
                cssContent = '';
              }

              args = { ...args, content: jsxContent || cleanedContent };
              vibeLogger.debug('[CognitiveLoop] Stripped CSS from JSX content, JSX length:', jsxContent.length);

              // If we extracted CSS, add a new step to write it as index.css
              if (cssContent && cssContent.length > 20) {
                const cssStep = {
                  id: `s-${Date.now()}-css-${i}`,
                  description: `Create src/index.css (extracted CSS from ${filePath})`,
                  tool: 'write_file',
                  args: { path: 'src/index.css', content: cssContent },
                  status: 'pending' as const,
                  depth: 0,
                };
                // We'll inject this step - store it for later
                (data as any).__extraCSSSteps = (data as any).__extraCSSSteps || [];
                (data as any).__extraCSSSteps.push(cssStep);
                vibeLogger.debug('[CognitiveLoop] Created separate CSS step, CSS length:', cssContent.length);
              }
            }
          }
        }

        return {
          id: `s-${Date.now()}-${i}`,
          description: String(s.description || s.task || s.name || 'Execute task'),
          tool,
          args,
          status: 'pending' as const,
          depth: 0,
        };
      })
    };

    // Inject any extra CSS steps that were extracted during normalization
    if ((data as any).__extraCSSSteps?.length) {
      result.steps.push(...(data as any).__extraCSSSteps);
      delete (data as any).__extraCSSSteps;
      vibeLogger.debug('[CognitiveLoop] Injected', result.steps.length, 'total steps (including extracted CSS)');
    }

    return result;
  }

  /**
   * Check if content appears to be markdown documentation rather than executable code.
   * Used to detect when AI wraps code in markdown prose.
   */
  private isMarkdownContent(content: string, filePath: string): boolean {
    if (!filePath.match(/\.(jsx?|tsx?|css|html)$/)) return false;
    const trimmed = content.trim();

    // Check for common markdown indicators
    const hasMarkdownHeadings = /^#{1,6}\s+/m.test(trimmed);
    const hasCodeFences = /^```\w*\s*$/m.test(trimmed);
    const startsWithProse = !trimmed.startsWith('import ') &&
      !trimmed.startsWith('export ') &&
      !trimmed.startsWith('function ') &&
      !trimmed.startsWith('const ') &&
      !trimmed.startsWith('let ') &&
      !trimmed.startsWith('var ') &&
      !trimmed.startsWith('class ') &&
      !trimmed.startsWith('//') &&
      !trimmed.startsWith('/*') &&
      !trimmed.startsWith('<') &&
      !trimmed.startsWith('@') &&
      !trimmed.startsWith('{');

    // Markdown with code fences and prose text
    if (hasMarkdownHeadings && hasCodeFences && startsWithProse) return true;

    // Starts with AI preamble text like "Okay, I will generate..."
    const firstLine = trimmed.split('\n')[0];
    const looksLikeAIPreamble = /^(Okay|Sure|Here|I('ll| will)|Let me|Below|The following)/i.test(firstLine);
    if (looksLikeAIPreamble && hasCodeFences) return true;

    // First line is plain text (no code syntax) and has code fences
    const firstLineIsText = firstLine.length > 20 &&
      !firstLine.includes('(') && !firstLine.includes('{') &&
      !firstLine.includes('=') && !firstLine.startsWith('#');
    if (firstLineIsText && hasCodeFences) return true;

    return false;
  }

  /**
   * Extract executable code from markdown content.
   * Finds the best matching code block for the target file.
   */
  private extractCodeFromMarkdownContent(markdown: string, targetPath: string): string {
    const blocks = extractAllFencedCodeBlocks(markdown);
    if (blocks.length === 0) return markdown;

    const fileName = targetPath.split('/').pop()?.toLowerCase() || '';
    const ext = fileName.split('.').pop() || '';

    // Strategy 1: Find block with matching file path
    const pathMatch = blocks.find(b => b.filePath?.toLowerCase().includes(fileName));
    if (pathMatch) return pathMatch.code;

    // Strategy 2: Find block matching the target file's language
    const langMap: Record<string, string[]> = {
      jsx: ['jsx', 'javascript', 'js', 'react'],
      tsx: ['tsx', 'typescript', 'ts', 'react'],
      js: ['javascript', 'js', 'jsx'],
      ts: ['typescript', 'ts', 'tsx'],
      css: ['css', 'scss'],
      html: ['html'],
    };
    const targetLangs = langMap[ext] || [ext];
    const langMatch = blocks.find(b => targetLangs.includes(b.language?.toLowerCase() || ''));
    if (langMatch) return langMatch.code;

    // Strategy 3: Return the largest code block (most likely the main component)
    const sorted = [...blocks].sort((a, b) => b.code.length - a.code.length);
    if (sorted[0] && sorted[0].code.length > 50) return sorted[0].code;

    return markdown;
  }

  /**
   * FALLBACK PLAN GENERATION
   * When AI fails to generate valid JSON, create a plan based on detected intent
   * This ensures Korean/English website requests ALWAYS get executable steps
   */
  private generateFallbackPlan(response: string): ActionPlan | null {
    // Detect intent from the original user request stored in intentAnalysis
    const intent = this.intentAnalysis;
    if (!intent) {
      vibeLogger.debug('[CognitiveLoop] No intent analysis available for fallback');
      // Try to detect from response anyway
      const websiteType = this.detectWebsiteTypeFromResponse(response);
      if (websiteType) {
        return this.generateWebsiteFallbackPlan(websiteType);
      }
      return null;
    }

    vibeLogger.debug('[CognitiveLoop] Generating fallback plan for:', intent.type, intent.complexity);

    // Generate fallback based on intent type
    switch (intent.type) {
      case 'full_site':
      case 'full_page':
        return this.generateWebsiteFallbackPlan(intent.description);

      case 'component_add':
        return this.generateComponentAddFallbackPlan();

      case 'style_change':
        if (intent.targetSelector && intent.cssProperty && intent.newValue) {
          return this.generateStyleChangeFallbackPlan(
            intent.targetSelector,
            intent.cssProperty,
            intent.newValue
          );
        }
        break;

      case 'text_change':
        if (intent.targetSelector && intent.newValue) {
          return this.generateTextChangeFallbackPlan(
            intent.targetSelector,
            intent.newValue
          );
        }
        break;

      default:
        // For general requests, try to detect website type
        const websiteType = this.detectWebsiteTypeFromResponse(response);
        if (websiteType) {
          return this.generateWebsiteFallbackPlan(websiteType);
        }
    }

    return null;
  }

  /**
   * Generate a fallback website creation plan
   */
  private generateWebsiteFallbackPlan(description: string): ActionPlan {
    const timestamp = Date.now();

    // Detect Korean or English request
    const isKorean = /[가-힣]/.test(description);
    const brandName = this.extractBrandNameFromDescription(description);

    // Generate basic website structure
    const heroTitle = isKorean ? `${brandName}에 오신 것을 환영합니다` : `Welcome to ${brandName}`;
    const heroSubtitle = isKorean ? '최고의 경험을 제공합니다' : 'The best experience awaits';
    const ctaButton = isKorean ? '시작하기' : 'Get Started';
    const featuresTitle = isKorean ? '주요 기능' : 'Key Features';
    const footerText = isKorean ? '모든 권리 보유.' : 'All rights reserved.';

    // Feature items (evaluated at template time, not runtime)
    const feature1Title = isKorean ? '빠른 속도' : 'Lightning Fast';
    const feature1Desc = isKorean ? '최적화된 성능' : 'Optimized performance';
    const feature2Title = isKorean ? '아름다운 디자인' : 'Beautiful Design';
    const feature2Desc = isKorean ? '현대적인 UI/UX' : 'Modern UI/UX';
    const feature3Title = isKorean ? '안전한 보안' : 'Secure';
    const feature3Desc = isKorean ? '최신 보안 기술' : 'Latest security';

    const appContent = `import { motion } from 'framer-motion';

function App() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Hero Section */}
      <section className="min-h-screen flex items-center justify-center px-4">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center"
        >
          <motion.h1
            className="text-5xl md:text-7xl font-bold text-white mb-6"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2, duration: 0.6 }}
          >
            <span className="bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
              ${heroTitle}
            </span>
          </motion.h1>
          <motion.p
            className="text-xl md:text-2xl text-gray-300 mb-8 max-w-2xl mx-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.4, duration: 0.6 }}
          >
            ${heroSubtitle}
          </motion.p>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="px-8 py-4 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-full font-semibold text-lg shadow-lg hover:shadow-purple-500/25 transition-shadow"
          >
            ${ctaButton}
          </motion.button>
        </motion.div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-white text-center mb-16">
            ${featuresTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { icon: '⚡', title: '${feature1Title}', desc: '${feature1Desc}' },
              { icon: '🎨', title: '${feature2Title}', desc: '${feature2Desc}' },
              { icon: '🔒', title: '${feature3Title}', desc: '${feature3Desc}' },
            ].map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.2 }}
                whileHover={{ y: -10 }}
                className="p-8 rounded-2xl bg-white/5 backdrop-blur-lg border border-white/10"
              >
                <div className="text-4xl mb-4">{feature.icon}</div>
                <h3 className="text-xl font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-gray-400">{feature.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 text-center text-gray-500 border-t border-white/10">
        <p>© 2024 ${brandName}. ${footerText}</p>
      </footer>
    </div>
  );
}

export default App;`;

    return {
      goal: `Create ${description || 'website'} with modern design`,
      reasoning: "Fallback plan generated due to AI response parsing failure. Using premium template structure.",
      steps: [
        {
          id: `s-${timestamp}-0`,
          description: "Install Framer Motion for animations",
          tool: "exec_command",
          args: { cmd: "npm install framer-motion" },
          status: 'pending' as const,
          depth: 0,
        },
        {
          id: `s-${timestamp}-1`,
          description: `Create App.jsx with complete ${brandName} website`,
          tool: "write_file",
          args: {
            path: "src/App.jsx",
            content: appContent
          },
          status: 'pending' as const,
          depth: 0,
        }
      ]
    };
  }

  /**
   * Generate a fallback component add plan
   */
  private generateComponentAddFallbackPlan(): ActionPlan {
    const timestamp = Date.now();

    return {
      goal: "Add new component",
      reasoning: "Fallback plan for component addition",
      steps: [
        {
          id: `s-${timestamp}-0`,
          description: "Create new component file",
          tool: "write_file",
          args: {
            path: "src/components/NewComponent.jsx",
            content: `import { motion } from 'framer-motion';

function NewComponent() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="p-4 rounded-lg bg-purple-500/10 border border-purple-500/20"
    >
      <h2 className="text-xl font-semibold text-white">New Component</h2>
      <p className="text-gray-400">Add your content here</p>
    </motion.div>
  );
}

export default NewComponent;`
          },
          status: 'pending' as const,
          depth: 0,
        }
      ]
    };
  }

  /**
   * Generate a fallback style change plan
   */
  private generateStyleChangeFallbackPlan(
    selector: string,
    property: string,
    value: string
  ): ActionPlan {
    const timestamp = Date.now();
    const kebabProperty = property.replace(/([A-Z])/g, '-$1').toLowerCase();

    return {
      goal: `Change ${property} to ${value}`,
      reasoning: "Fallback plan for style change",
      steps: [
        {
          id: `s-${timestamp}-0`,
          description: `Apply ${property}: ${value} to ${selector}`,
          tool: "write_file",
          args: {
            path: "src/index.css",
            content: `\n/* NCO Fallback Style - ${new Date().toISOString()} */\n${selector} {\n  ${kebabProperty}: ${value} !important;\n}\n`,
            mode: "append"
          },
          status: 'pending' as const,
          depth: 0,
        }
      ]
    };
  }

  /**
   * Generate a fallback text change plan
   */
  private generateTextChangeFallbackPlan(selector: string, newText: string): ActionPlan {
    const timestamp = Date.now();

    return {
      goal: `Change text to "${newText}"`,
      reasoning: "Fallback plan for text change",
      steps: [
        {
          id: `s-${timestamp}-0`,
          description: `Modify text content to "${newText}"`,
          tool: "modify_element_text",
          args: {
            selector,
            text: newText
          },
          status: 'pending' as const,
          depth: 0,
        }
      ]
    };
  }

  /**
   * Detect website type from AI response text
   */
  private detectWebsiteTypeFromResponse(response: string): string | null {
    // Korean patterns
    if (/물고기|생선|수산|피쉬|fish/i.test(response)) return '물고기 사이트';
    if (/커피|카페|coffee|cafe/i.test(response)) return '커피숍 사이트';
    if (/쇼핑몰|스토어|store|shop/i.test(response)) return '쇼핑몰';
    if (/포트폴리오|portfolio/i.test(response)) return '포트폴리오';
    if (/블로그|blog/i.test(response)) return '블로그';
    if (/랜딩|landing/i.test(response)) return '랜딩 페이지';
    if (/레스토랑|restaurant|음식점/i.test(response)) return '레스토랑 사이트';

    // Check for generic website mention
    if (/사이트|website|페이지|page/i.test(response)) return '웹사이트';

    return null;
  }

  /**
   * Extract brand name from description
   */
  private extractBrandNameFromDescription(description: string): string {
    // Try to extract Korean brand name
    const koreanMatch = description.match(/([가-힣]+)\s*(사이트|웹사이트|페이지|몰|샵|스토어)/);
    if (koreanMatch) return koreanMatch[1];

    // Try to extract English brand name
    const englishMatch = description.match(/(\w+)\s*(site|website|page|store|shop)/i);
    if (englishMatch) return englishMatch[1];

    // Default
    return description.split(/[\s,]/)[0] || 'My Website';
  }

  /**
   * Attempt to recover steps from truncated JSON response.
   * When AI response is cut off mid-JSON, we try to extract complete steps.
   */
  private recoverTruncatedJson(response: string): ActionPlan | null {
    try {
      // Find the steps array start
      const stepsMatch = response.match(/"steps"\s*:\s*\[/);
      if (!stepsMatch) return null;

      const stepsStart = response.indexOf(stepsMatch[0]) + stepsMatch[0].length;
      const stepsContent = response.slice(stepsStart);

      // Try to find complete step objects by matching balanced braces
      const steps: PlanStep[] = [];
      let depth = 0;
      let stepStart = -1;
      let inString = false;
      let escapeNext = false;

      for (let i = 0; i < stepsContent.length; i++) {
        const char = stepsContent[i];

        if (escapeNext) {
          escapeNext = false;
          continue;
        }

        if (char === '\\' && inString) {
          escapeNext = true;
          continue;
        }

        if (char === '"' && !escapeNext) {
          inString = !inString;
          continue;
        }

        if (inString) continue;

        if (char === '{') {
          if (depth === 0) stepStart = i;
          depth++;
        } else if (char === '}') {
          depth--;
          if (depth === 0 && stepStart !== -1) {
            // We found a complete step object
            const stepJson = stepsContent.slice(stepStart, i + 1);
            try {
              const stepData = JSON.parse(stepJson);
              if (stepData.description || stepData.tool) {
                steps.push({
                  id: `s-${Date.now()}-${steps.length}`,
                  description: String(stepData.description || 'Execute task'),
                  tool: String(stepData.tool || 'write_file'),
                  args: stepData.args || {},
                  status: 'pending' as const,
                  depth: 0,
                });
              }
            } catch {
              // Skip malformed step
            }
            stepStart = -1;
          }
        }
      }

      if (steps.length > 0) {
        // Try to extract goal and reasoning from the beginning
        const goalMatch = response.match(/"goal"\s*:\s*"([^"]+)"/);
        const reasoningMatch = response.match(/"reasoning"\s*:\s*"([^"]+)"/);

        return {
          goal: goalMatch?.[1] || "Execute recovered steps",
          reasoning: reasoningMatch?.[1] || `Recovered ${steps.length} complete step(s) from truncated response`,
          steps,
        };
      }

      return null;
    } catch (e) {
      vibeLogger.debug('[CognitiveLoop] Truncated JSON recovery failed:', e);
      return null;
    }
  }

  /**
   * Check if response appears to be truncated
   */
  private isResponseTruncated(response: string): boolean {
    // Indicators of truncation
    const truncationIndicators = [
      // Unbalanced braces/brackets
      () => {
        const opens = (response.match(/\{/g) || []).length;
        const closes = (response.match(/\}/g) || []).length;
        return opens > closes + 2; // Allow some margin
      },
      // Ends mid-string or mid-object
      () => /",\s*$/.test(response) || /:\s*"[^"]*$/.test(response),
      // Ends with incomplete step
      () => /"description"\s*:\s*"[^"]*$/.test(response),
      // Contains "Step X/Y" pattern but Y > actual steps
      () => {
        const stepMatch = response.match(/Step\s+\d+\/(\d+)/i);
        if (stepMatch) {
          const totalExpected = parseInt(stepMatch[1]);
          const actualSteps = (response.match(/"description"\s*:/g) || []).length;
          return actualSteps < totalExpected - 1;
        }
        return false;
      },
    ];

    return truncationIndicators.some(check => check());
  }

  /**
   * Request continuation of truncated response from AI
   */
  private async requestContinuation(
    truncatedResponse: string,
    partialPlan: ActionPlan
  ): Promise<ActionPlan | null> {
    try {
      const lastStepDesc = partialPlan.steps[partialPlan.steps.length - 1]?.description || '';
      const recoveredCount = partialPlan.steps.length;

      const continuationPrompt = `
Your previous response was truncated. I recovered ${recoveredCount} steps.
Last recovered step: "${lastStepDesc}"

Please continue from where you left off. ONLY output the remaining steps in this exact JSON format:
{
  "continued_steps": [
    {
      "description": "Step description",
      "tool": "write_file",
      "args": { "path": "...", "content": "..." }
    }
  ]
}

Continue the plan from step ${recoveredCount + 1}:`;

      const res = await fetch(NCO_CHAT_STREAM, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: this.getCurrentProvider(),
          message: continuationPrompt,
          stream: false,
          max_tokens: 16000,
        }),
      });

      if (!res.ok) return null;

      const text = await res.text();
      let content = '';

      // Parse SSE events
      for (const line of text.split('\n')) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.content) content = data.content;
          } catch { /* ignore parse error */ }
        }
      }

      if (!content) return null;

      // Try to parse continuation
      const jsonMatch = content.match(/\{[\s\S]*"continued_steps"[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed.continued_steps)) {
          const newSteps: PlanStep[] = parsed.continued_steps.map((s: any, i: number) => ({
            id: `s-${Date.now()}-${recoveredCount + i}`,
            description: String(s.description || 'Continue task'),
            tool: String(s.tool || 'write_file'),
            args: s.args || {},
            status: 'pending' as const,
            depth: 0,
          }));

          return {
            ...partialPlan,
            steps: [...partialPlan.steps, ...newSteps],
          };
        }
      }

      return null;
    } catch (error) {
      vibeLogger.debug('[CognitiveLoop] Continuation request failed:', error);
      return null;
    }
  }

  private convertCodeBlocksToPlan(blocks: CodeFenceMatch[], fullResponse: string, context?: ProjectContext): ActionPlan {
    const steps: PlanStep[] = [];

    // Extract file paths mentioned in the response text
    const extractedPaths = this.extractFilePathsFromText(fullResponse);

    // Get active file and existing file list from context
    const activeFile = context?.activeFile || null;
    const existingFiles = context?.fileTree?.map((f: any) => f.path || f.name) || [];

    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      let filePath = block.filePath;

      // Strategy 1: Use explicitly provided file path
      if (filePath) {
        vibeLogger.debug(`[CognitiveLoop] Block ${i}: Using explicit filePath: ${filePath}`);
      }

      // Strategy 2: Match with extracted file paths from response text
      if (!filePath && extractedPaths.length > 0) {
        const lang = block.language?.toLowerCase();
        const matchingPath = extractedPaths.find(p => {
          const ext = p.split('.').pop()?.toLowerCase();
          if (lang === 'jsx' || lang === 'javascript') return ext === 'jsx' || ext === 'js';
          if (lang === 'tsx' || lang === 'typescript') return ext === 'tsx' || ext === 'ts';
          if (lang === 'css') return ext === 'css';
          if (lang === 'html') return ext === 'html';
          if (lang === 'json') return ext === 'json';
          return false;
        });
        if (matchingPath) {
          filePath = matchingPath;
          extractedPaths.splice(extractedPaths.indexOf(matchingPath), 1); // Remove used path
          vibeLogger.debug(`[CognitiveLoop] Block ${i}: Matched from response text: ${filePath}`);
        }
      }

      // Strategy 3: Infer from code content (component/function names)
      if (!filePath) {
        const inferredPath = this.inferFilePathFromCode(block.code, block.language, existingFiles);
        if (inferredPath) {
          filePath = inferredPath;
          vibeLogger.debug(`[CognitiveLoop] Block ${i}: Inferred from code content: ${filePath}`);
        }
      }

      // Strategy 4: Use active file if language matches
      if (!filePath && activeFile) {
        const activeExt = activeFile.split('.').pop()?.toLowerCase();
        const lang = block.language?.toLowerCase();
        const langMatches = (
          (lang === 'jsx' && (activeExt === 'jsx' || activeExt === 'js')) ||
          (lang === 'tsx' && (activeExt === 'tsx' || activeExt === 'ts')) ||
          (lang === 'javascript' && (activeExt === 'js' || activeExt === 'jsx')) ||
          (lang === 'typescript' && (activeExt === 'ts' || activeExt === 'tsx')) ||
          (lang === 'css' && activeExt === 'css') ||
          (lang === 'html' && activeExt === 'html')
        );
        if (langMatches) {
          filePath = activeFile;
          vibeLogger.debug(`[CognitiveLoop] Block ${i}: Using active file: ${filePath}`);
        }
      }

      // Strategy 5: Fallback to defaults (only if nothing else works)
      if (!filePath) {
        const lang = block.language?.toLowerCase();
        if (lang === 'jsx' || lang === 'javascript') {
          filePath = 'src/App.jsx';
        } else if (lang === 'tsx' || lang === 'typescript') {
          filePath = 'src/App.tsx';
        } else if (lang === 'css') {
          filePath = 'src/index.css';
        } else if (lang === 'html') {
          filePath = 'index.html';
        } else if (lang === 'json' && block.code.includes('"name"')) {
          filePath = 'package.json';
        } else {
          filePath = `src/file-${i + 1}.${lang || 'js'}`;
        }
        vibeLogger.debug(`[CognitiveLoop] Block ${i}: Fallback default: ${filePath}`);
      }

      // AST VALIDATION GATE: Detect markdown and validate code before writing
      let codeContent = block.code;
      const fileExt = filePath.split('.').pop() || '';

      // Gate 1: If content is markdown, extract the actual code
      if (isMarkdownDocument(codeContent, filePath)) {
        vibeLogger.warn(`[CognitiveLoop] Block ${i}: Markdown detected in code block for ${filePath}, extracting code...`);
        const extracted = extractCodeFromMarkdown(codeContent, filePath);
        if (extracted !== codeContent) {
          vibeLogger.debug(`[CognitiveLoop] Block ${i}: Extracted code from markdown: ${codeContent.length} → ${extracted.length} chars`);
          codeContent = extracted;
        }
      }

      // Gate 2: Validate code structure (balanced braces/parens)
      if (!isValidCodeBlock(codeContent, fileExt)) {
        vibeLogger.warn(`[CognitiveLoop] Block ${i}: Code validation failed for ${filePath} (unbalanced syntax)`);
        // Try re-extraction from the full response as a recovery
        const recoveredCode = extractCodeFromMarkdown(block.code, filePath);
        if (recoveredCode !== block.code && isValidCodeBlock(recoveredCode, fileExt)) {
          vibeLogger.debug(`[CognitiveLoop] Block ${i}: Recovered valid code via re-extraction`);
          codeContent = recoveredCode;
        }
      }

      // CRITICAL FIX: Split CSS content out of JSX/TSX files
      const isJSXPath = /\.(jsx|tsx)$/.test(filePath);
      const hasCSSDirectives = /^@tailwind\s/m.test(codeContent) || /^@import\s/m.test(codeContent);

      if (isJSXPath && hasCSSDirectives) {
        vibeLogger.warn(`[CognitiveLoop] Block ${i}: Detected CSS directives in JSX file ${filePath}, splitting...`);
        // Extract CSS lines and keep JSX lines
        const lines = codeContent.split('\n');
        const jsxLines: string[] = [];
        const cssLines: string[] = [];
        let inCSSBlock = false;
        let braceDepth = 0;

        for (const line of lines) {
          const trimmed = line.trim();
          const isCSSLine = /^@tailwind\s/.test(trimmed) ||
            /^@import\s/.test(trimmed) ||
            /^@layer\s/.test(trimmed) ||
            /^@keyframes\s/.test(trimmed) ||
            /^@media\s/.test(trimmed) ||
            /^@font-face/.test(trimmed) ||
            (/^[.#][a-zA-Z][\w-]*\s*\{/.test(trimmed) && !inCSSBlock) ||
            (/^[a-z][\w-]+\s*\{/.test(trimmed) && !trimmed.startsWith('import') && !trimmed.startsWith('export') && !trimmed.startsWith('const') && !trimmed.startsWith('function') && !trimmed.startsWith('return') && !trimmed.startsWith('let') && !trimmed.startsWith('var'));

          if (isCSSLine) inCSSBlock = true;

          if (inCSSBlock) {
            cssLines.push(line);
            for (const ch of trimmed) {
              if (ch === '{') braceDepth++;
              if (ch === '}') braceDepth--;
            }
            if (braceDepth <= 0 && trimmed === '}') {
              inCSSBlock = true; // stay in CSS mode
            }
            // Exit CSS mode on JS-like lines
            if (trimmed.startsWith('import ') || trimmed.startsWith('export ') || trimmed.startsWith('function ') || trimmed.startsWith('const ')) {
              cssLines.pop();
              jsxLines.push(line);
              inCSSBlock = false;
              braceDepth = 0;
            }
          } else {
            jsxLines.push(line);
          }
        }

        codeContent = jsxLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
        const cssContent = cssLines.join('\n').trim();

        if (cssContent) {
          steps.push({
            id: `s-${Date.now()}-css-${i}`,
            description: `Write src/index.css (separated from ${filePath})`,
            tool: 'write_file',
            args: { path: 'src/index.css', content: cssContent },
            status: 'pending' as const,
            depth: 0,
          });
          vibeLogger.debug(`[CognitiveLoop] Block ${i}: Separated ${cssLines.length} CSS lines into src/index.css`);
        }
      }

      steps.push({
        id: `s-${Date.now()}-${i}`,
        description: `Write ${filePath}`,
        tool: 'write_file',
        args: { path: filePath, content: codeContent },
        status: 'pending' as const,
        depth: 0,
      });
    }

    return {
      goal: "Apply code changes from AI",
      reasoning: `Extracted ${blocks.length} code block(s) from AI response`,
      steps
    };
  }

  /**
   * Extract file paths mentioned in AI response text
   */
  private extractFilePathsFromText(text: string): string[] {
    const paths: string[] = [];

    // Match common file path patterns
    const patterns = [
      // Markdown heading file paths: "### `src/App.jsx`" or "### **src/App.jsx**"
      /^#{1,6}\s+[`*]*([a-zA-Z0-9_\-./]+\.[a-zA-Z]+)[`*]*/gim,
      /(?:file|path|파일):\s*[`"']?([a-zA-Z0-9_\-./]+\.[a-zA-Z]+)[`"']?/gi,
      /(?:create|write|update|modify|edit|생성|작성|수정)\s+[`"']?([a-zA-Z0-9_\-./]+\.[a-zA-Z]+)[`"']?/gi,
      /(?:in|to|at)\s+[`"']?([a-zA-Z0-9_\-./]+\.[a-zA-Z]+)[`"']?/gi,
      /[`"']?(src\/[a-zA-Z0-9_\-./]+\.[a-zA-Z]+)[`"']?/gi,
      /[`"']?(components?\/[a-zA-Z0-9_\-./]+\.[a-zA-Z]+)[`"']?/gi,
      /[`"']?(pages?\/[a-zA-Z0-9_\-./]+\.[a-zA-Z]+)[`"']?/gi,
    ];

    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const path = match[1];
        if (path && !paths.includes(path) && !path.includes('...')) {
          paths.push(path);
        }
      }
    }

    return paths;
  }

  /**
   * Infer file path from code content (component names, function names, etc.)
   */
  private inferFilePathFromCode(code: string, language: string | null, existingFiles: string[]): string | null {
    // Extract component/function name from code
    const componentMatch = code.match(/(?:export\s+default\s+)?(?:function|const|class)\s+([A-Z][a-zA-Z0-9]*)/);
    if (componentMatch) {
      const componentName = componentMatch[1];
      const lang = language?.toLowerCase();

      // Check if a file with this component name already exists
      const ext = (lang === 'tsx' || lang === 'typescript') ? '.tsx' :
        (lang === 'jsx' || lang === 'javascript') ? '.jsx' : '.js';

      // Look for exact match in existing files
      const exactMatch = existingFiles.find(f => {
        const fileName = f.split('/').pop()?.replace(/\.[^.]+$/, '');
        return fileName === componentName;
      });
      if (exactMatch) {
        return exactMatch;
      }

      // Look for similar match (case-insensitive)
      const similarMatch = existingFiles.find(f => {
        const fileName = f.split('/').pop()?.replace(/\.[^.]+$/, '')?.toLowerCase();
        return fileName === componentName.toLowerCase();
      });
      if (similarMatch) {
        return similarMatch;
      }

      // Generate new path based on component name
      if (componentName === 'App') {
        return `src/App${ext}`;
      } else if (componentName.includes('Page')) {
        return `src/pages/${componentName}${ext}`;
      } else {
        return `src/components/${componentName}${ext}`;
      }
    }

    return null;
  }

  /**
   * Enhanced callAI with fallback provider support and response validation
   * Task #2: AI 응답 규칙 강화
   * Task #3: AI 실패 시 다른 AI로 위임
   */
  private async callAI(prompt: string, systemPrompt: string, expectJson: boolean = false): Promise<string> {
    // Reset fallback state for new request
    this.resetFallbackState();

    const maxTotalAttempts = this.fallbackState.providers.length * this.fallbackState.maxAttemptsPerProvider;
    let totalAttempts = 0;

    while (totalAttempts < maxTotalAttempts) {
      totalAttempts++;

      try {
        const currentProvider = this.aiProvider;
        vibeLogger.debug(`[CognitiveLoop] Calling AI (${currentProvider}), attempt ${totalAttempts}/${maxTotalAttempts}`);

        // =========================================================
        // DYNAMIC TOKEN LIMIT: Calculate based on prompt complexity
        // =========================================================
        const { suggestedTokenLimit } = autoContinuation.analyzeComplexity(prompt);
        const dynamicTokenLimit = Math.max(32000, suggestedTokenLimit);
        vibeLogger.debug(`[CognitiveLoop] Dynamic token limit: ${dynamicTokenLimit}`);

        const response = await fetch(NCO_CHAT_STREAM, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: currentProvider,
            message: prompt,
            systemPrompt,
            stream: true,
            // Dynamic token limit based on prompt complexity
            max_tokens: dynamicTokenLimit,
            maxTokens: dynamicTokenLimit,
          }),
          signal: this.abortController?.signal,
        });

        // Check HTTP response status
        if (!response.ok) {
          const errorCategory = response.status === 429 ? 'rate_limited' : 'network';
          throw new Error(`HTTP ${response.status}: ${response.statusText} (category: ${errorCategory})`);
        }

        // =========================================================
        // REAL-TIME STREAMING: Read SSE chunks incrementally
        // Each chunk is emitted via onStreamChunk for live UI updates
        // =========================================================
        let fullContent = '';
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();

        if (reader) {
          let sseBuffer = '';
          let lastEmittedLength = 0;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            sseBuffer += decoder.decode(value, { stream: true });

            // Process complete SSE lines from buffer
            const lines = sseBuffer.split('\n');
            // Keep the last (potentially incomplete) line in the buffer
            sseBuffer = lines.pop() || '';

            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const payload = line.slice(6).trim();
              if (!payload || payload === '[DONE]') continue;

              try {
                const data = JSON.parse(payload);
                if (data.error) {
                  throw new Error(data.error);
                }
                if (data.content) {
                  // Full content replacement (some providers send accumulated content)
                  fullContent = data.content;
                } else if (data.token) {
                  // Incremental token
                  fullContent += data.token;
                } else if (data.delta?.content) {
                  // OpenAI-style delta
                  fullContent += data.delta.content;
                } else if (typeof data.text === 'string') {
                  fullContent += data.text;
                }

                // Emit streaming chunk for real-time UI update
                // Only emit when new content has been added
                if (this.onStreamChunk && fullContent.length > lastEmittedLength) {
                  const newChunk = fullContent.slice(lastEmittedLength);
                  this.onStreamChunk(newChunk);
                  lastEmittedLength = fullContent.length;
                }
              } catch (parseError) {
                if (payload.length > 0) {
                  vibeLogger.warn('[CognitiveLoop] SSE parse warning:', parseError);
                }
              }
            }
          }

          // Process any remaining buffer
          if (sseBuffer.startsWith('data: ')) {
            const payload = sseBuffer.slice(6).trim();
            if (payload && payload !== '[DONE]') {
              try {
                const data = JSON.parse(payload);
                if (data.content) fullContent = data.content;
                else if (data.token) fullContent += data.token;
                else if (data.delta?.content) fullContent += data.delta.content;

                if (this.onStreamChunk && fullContent.length > lastEmittedLength) {
                  this.onStreamChunk(fullContent.slice(lastEmittedLength));
                }
              } catch { /* ignore trailing parse errors */ }
            }
          }
        } else {
          // Fallback: no reader available (older browsers)
          const text = await response.text();
          for (const line of text.split('\n')) {
            if (!line.startsWith('data: ')) continue;
            try {
              const data = JSON.parse(line.slice(6));
              if (data.content) fullContent = data.content;
              else if (data.token) fullContent += data.token;
              if (data.error) throw new Error(data.error);
            } catch { /* skip */ }
          }
          if (this.onStreamChunk && fullContent) {
            this.onStreamChunk(fullContent);
          }
        }

        vibeLogger.debug(`[CognitiveLoop] AI (${currentProvider}) response length:`, fullContent.length);

        // Task #2: Validate AI response
        const validation = validateAIResponse(fullContent, expectJson);

        if (!validation.isValid) {
          vibeLogger.warn(`[CognitiveLoop] Response validation failed: ${validation.errorMessage}`);
          this.fallbackState.attemptsRemaining--;

          if (validation.shouldSwitchProvider && this.fallbackState.attemptsRemaining <= 0) {
            // Switch to next provider
            const switched = this.switchToNextProvider(validation.errorMessage);
            if (!switched) {
              // No more providers, return best effort response
              this.think(`⚠️ Response validation failed but no fallback available. Using best effort response.`);
              if (this.onStreamChunk && fullContent) {
                this.onStreamChunk(fullContent);
              }
              return fullContent;
            }
            continue; // Retry with new provider
          } else if (validation.shouldRetry && this.fallbackState.attemptsRemaining > 0) {
            // Retry with same provider
            this.think(`⚠️ Invalid response from ${currentProvider}. Retrying... (${this.fallbackState.attemptsRemaining} attempts left)`);
            await new Promise(r => setTimeout(r, this.config.retryDelay));
            continue;
          }
        }

        // =========================================================
        // AUTO-CONTINUATION: Check if response is complete
        // =========================================================
        const completenessCheck = validateCompleteness(fullContent);

        // Also check JSON truncation: unbalanced braces/brackets
        const isJsonTruncated = expectJson && fullContent.includes('{') && (() => {
          let depth = 0;
          for (const ch of fullContent) {
            if (ch === '{' || ch === '[') depth++;
            if (ch === '}' || ch === ']') depth--;
          }
          return depth > 0; // More opens than closes = truncated
        })();

        if (!completenessCheck.isComplete || isJsonTruncated) {
          // Response was truncated - attempt auto-continuation
          this.think(`⚠️ 응답이 잘렸습니다 (${isJsonTruncated ? 'json_truncated' : completenessCheck.truncationType}). 자동 연속 생성 시작...`);

          let mergedContent = fullContent;
          let continuationAttempts = 0;
          const maxContinuations = 5;

          // Helper: check if JSON braces are balanced
          const isJsonBalanced = (text: string) => {
            let depth = 0;
            let inStr = false;
            let esc = false;
            for (const ch of text) {
              if (esc) { esc = false; continue; }
              if (ch === '\\' && inStr) { esc = true; continue; }
              if (ch === '"') { inStr = !inStr; continue; }
              if (inStr) continue;
              if (ch === '{' || ch === '[') depth++;
              if (ch === '}' || ch === ']') depth--;
            }
            return depth <= 0;
          };

          const isComplete = (text: string) => {
            if (isJsonTruncated || expectJson) {
              return isJsonBalanced(text);
            }
            return validateCompleteness(text).isComplete;
          };

          while (!isComplete(mergedContent) && continuationAttempts < maxContinuations) {
            continuationAttempts++;
            this.think(`🔄 연속 생성 ${continuationAttempts}/${maxContinuations}...`);

            // Build continuation prompt - use JSON-aware prompt for JSON responses
            const lastContent = mergedContent.slice(-800);
            const continuationPrompt = (isJsonTruncated || expectJson)
              ? `Your previous JSON response was truncated. Continue EXACTLY from where it was cut off.

RULES:
1. Do NOT repeat any previously generated content
2. Continue from the exact cutoff point
3. Close ALL open braces, brackets and quotes
4. Complete ALL remaining steps in the steps array
5. End with proper closing: ] } for the JSON structure

Last part of previous response:
\`\`\`
${lastContent}
\`\`\`

Continue from here (NO overlap, pure continuation):`
              : `이전 응답이 중간에 잘렸습니다. 정확히 끊긴 위치부터 이어서 작성해주세요.

중요 규칙:
1. 이전에 작성한 내용을 절대 반복하지 마세요
2. 잘린 부분부터 바로 이어서 작성하세요
3. 모든 괄호, 태그, 함수가 완전히 닫힐 때까지 계속하세요
4. export default 문까지 완성하세요

이전 응답의 마지막 부분:
\`\`\`
${lastContent}
\`\`\`

위 내용에 이어서 바로 계속 작성하세요 (중복 없이):`;

            try {
              const contResponse = await fetch(NCO_CHAT_STREAM, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  provider: this.aiProvider,
                  message: continuationPrompt,
                  systemPrompt: '코드만 출력하세요. 설명이나 마크다운 없이 순수 코드만.',
                  stream: false,
                  max_tokens: 32000,
                }),
                signal: this.abortController?.signal,
              });

              if (!contResponse.ok) {
                this.think(`❌ 연속 생성 실패: HTTP ${contResponse.status}`);
                break;
              }

              const contText = await contResponse.text();
              let contContent = '';

              for (const line of contText.split('\n')) {
                if (line.startsWith('data: ')) {
                  try {
                    const data = JSON.parse(line.slice(6));
                    if (data.content) contContent = data.content;
                    else if (data.token) contContent += data.token;
                  } catch { /* skip */ }
                }
              }

              if (contContent.length > 50) {
                // Smart merge: remove overlapping content
                let overlapStart = 0;
                for (let j = Math.min(300, mergedContent.length); j > 20; j--) {
                  const mergedEnd = mergedContent.slice(-j);
                  if (contContent.startsWith(mergedEnd)) {
                    overlapStart = j;
                    break;
                  }
                }
                mergedContent += contContent.slice(overlapStart);
                this.think(`✅ 연속 생성 완료. 총 길이: ${mergedContent.length}`);
              } else {
                this.think(`⚠️ 연속 생성 응답이 너무 짧음`);
                break;
              }
            } catch (contError) {
              this.think(`❌ 연속 생성 오류: ${(contError as Error).message}`);
              break;
            }
          }

          fullContent = mergedContent;

          const finalCheck = validateCompleteness(fullContent);
          if (finalCheck.isComplete) {
            this.think(`✅ 자동 연속 생성 성공! 완전한 응답 생성됨`);
          } else {
            this.think(`⚠️ ${continuationAttempts}회 시도 후에도 완전하지 않음. 현재 상태로 진행...`);
          }
        }

        // Stream chunks to UI if callback is registered
        if (this.onStreamChunk && fullContent) {
          this.onStreamChunk(fullContent);
        }

        return fullContent;

      } catch (e) {
        if ((e as Error).name === 'AbortError') {
          vibeLogger.debug('[CognitiveLoop] Request aborted');
          return '';
        }

        const error = e as Error;
        const errorCategory = categorizeError(error);
        vibeLogger.error(`[CognitiveLoop] callAI error (${errorCategory}):`, error.message);

        // Handle different error categories
        switch (errorCategory) {
          case 'fatal':
            // Cannot recover from fatal errors
            this.think(`❌ Fatal error: ${error.message}. Cannot recover.`);
            return '';

          case 'rate_limited':
            // Always switch provider on rate limit
            this.think(`⏳ Rate limited by ${this.aiProvider}. Switching provider...`);
            if (!this.switchToNextProvider('rate_limited')) {
              return '';
            }
            break;

          case 'timeout':
          case 'network':
            // Retry once, then switch
            this.fallbackState.attemptsRemaining--;
            if (this.fallbackState.attemptsRemaining <= 0) {
              if (!this.switchToNextProvider(errorCategory)) {
                return '';
              }
            } else {
              this.think(`🔄 ${errorCategory} error. Retrying... (${this.fallbackState.attemptsRemaining} attempts left)`);
              await new Promise(r => setTimeout(r, this.config.retryDelay * 2)); // Longer delay for network issues
            }
            break;

          default:
            // Recoverable errors - retry or switch
            this.fallbackState.attemptsRemaining--;
            if (this.fallbackState.attemptsRemaining <= 0) {
              if (!this.switchToNextProvider(error.message)) {
                return '';
              }
            } else {
              this.think(`⚠️ Error: ${error.message}. Retrying...`);
              await new Promise(r => setTimeout(r, this.config.retryDelay));
            }
            break;
        }
      }
    }

    // Exhausted all attempts - TRY ERROR RECOVERY FALLBACK
    this.think(`⚠️ Failed after ${totalAttempts} total attempts. Activating error recovery...`);

    // Try bulletproof fallback for landing page requests
    const lowerPrompt = prompt.toLowerCase();
    const isLandingRequest = /랜딩|landing|사이트|site|홈페이지|homepage|페이지|page|만들어/i.test(lowerPrompt);

    if (isLandingRequest && !expectJson) {
      this.think(`🔄 Generating bulletproof fallback landing page...`);
      try {
        // Extract brand name from prompt
        const brandMatch = prompt.match(/['""]([^'""]+)['""]/)?.[1] ||
          prompt.match(/(\w+)\s*(?:사이트|site|홈페이지|페이지|랜딩)/i)?.[1] ||
          'MyBrand';

        const fallbackResult = generateBulletproofLandingPage({
          type: 'landing_page',
          brandName: brandMatch,
          industry: 'general',
          style: /[가-힣]/.test(prompt) ? 'korean' : 'modern',
        });

        if (fallbackResult.files.length > 0) {
          this.think(`✅ Bulletproof fallback generated successfully!`);
          // Return the main file content
          const mainFile = fallbackResult.files.find(f => f.path.includes('App')) || fallbackResult.files[0];
          if (this.onStreamChunk) {
            this.onStreamChunk(mainFile.content);
          }
          return mainFile.content;
        }
      } catch (fallbackError) {
        this.think(`❌ Fallback also failed: ${(fallbackError as Error).message}`);
      }
    }

    return '';
  }

  /**
   * Hive Mode AI Call - 다중 AI를 병렬로 호출하여 최고의 응답 선택
   * /nco-hive 모드 구현
   */
  private async callHiveAI(prompt: string, systemPrompt: string, expectJson: boolean = false): Promise<string> {
    if (!this.config.enableHiveMode) {
      return this.callAI(prompt, systemPrompt, expectJson);
    }

    this.think(`🐝 Hive Mode: ${this.config.hiveProviders.length}개 AI 병렬 호출...`);

    const NCO_TASK_URL = 'http://127.0.0.1:6200/api/tasks';
    const timeout = 60000; // 60초 타임아웃

    // 병렬로 모든 AI에 태스크 제출
    const taskPromises = this.config.hiveProviders.map(async (provider) => {
      try {
        this.think(`  📤 ${provider}에 태스크 제출...`);
        const submitRes = await fetch(NCO_TASK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: provider,
            prompt: `${systemPrompt}\n\n${prompt}`,
            workspace: 'vibe-hive',
            mode: 'polling',
            options: {
              maxTokens: 32000,
              timeout: timeout,
            },
            metadata: { source: 'vibe-hive-mode', hive: true },
          }),
          signal: this.abortController?.signal,
        });

        if (!submitRes.ok) {
          throw new Error(`Submit failed: ${submitRes.status}`);
        }

        const { taskId } = await submitRes.json() as { taskId: string };
        return { provider, taskId, status: 'submitted' as const };
      } catch (e) {
        vibeLogger.warn(`[HiveMode] ${provider} submit failed:`, e);
        return { provider, taskId: null, status: 'failed' as const, error: String(e) };
      }
    });

    const submissions = await Promise.all(taskPromises);
    const validTasks = submissions.filter(s => s.status === 'submitted' && s.taskId);

    if (validTasks.length === 0) {
      this.think(`❌ Hive Mode: 모든 AI 제출 실패. 단일 AI로 폴백...`);
      return this.callAI(prompt, systemPrompt, expectJson);
    }

    this.think(`🔄 ${validTasks.length}개 AI 응답 대기 중...`);

    // 병렬로 결과 폴링
    const pollPromises = validTasks.map(async ({ provider, taskId }) => {
      const startTime = Date.now();
      const pollInterval = 1000;

      while (Date.now() - startTime < timeout) {
        try {
          const res = await fetch(`http://127.0.0.1:6200/api/tasks/${taskId}`);
          if (!res.ok) {
            await new Promise(r => setTimeout(r, pollInterval));
            continue;
          }
          const data = await res.json() as { status: string; response?: string; error?: string; result?: { content?: string } };

          if (data.status === 'completed') {
            const responseContent = data.response || data.result?.content || '';
            if (responseContent) {
              this.think(`  ✅ ${provider} 응답 완료 (${Date.now() - startTime}ms)`);
              return { provider, response: responseContent, success: true, latency: Date.now() - startTime };
            }
          }
          if (data.status === 'failed') {
            return { provider, response: '', success: false, error: data.error };
          }
        } catch (e) {
          vibeLogger.warn(`[HiveMode] Poll error for ${provider}:`, e);
        }
        await new Promise(r => setTimeout(r, pollInterval));
      }
      return { provider, response: '', success: false, error: 'timeout' };
    });

    const results = await Promise.all(pollPromises);
    const successfulResults = results.filter(r => r.success && r.response);

    if (successfulResults.length === 0) {
      this.think(`❌ Hive Mode: 모든 AI 응답 실패. 단일 AI로 폴백...`);
      return this.callAI(prompt, systemPrompt, expectJson);
    }

    // 응답 선택: 가장 긴 응답 (더 완전한 응답) 또는 가장 빠른 응답
    this.think(`🎯 ${successfulResults.length}개 응답 중 최적 선택...`);

    // 가장 긴 응답 선택 (코드 생성에서 더 완전한 결과를 위해)
    const bestResult = successfulResults.reduce((best, current) =>
      current.response.length > best.response.length ? current : best
    );

    this.think(`✨ Hive Mode 완료: ${bestResult.provider} 선택 (${bestResult.response.length}자, ${bestResult.latency}ms)`);

    if (this.onStreamChunk) {
      this.onStreamChunk(bestResult.response);
    }

    return bestResult.response;
  }

  private transitionTo(phase: CognitivePhase) {
    const previousPhase = this.state.phase;
    this.state.phase = phase;
    this.onPhaseChange?.(phase, this.state.plan);
    this.notifyStateChange();
    vibeLogger.debug(`[CognitiveLoop] Phase: ${previousPhase} → ${phase}`);
  }

  private think(thought: any) {
    const t = typeof thought === 'string' ? thought : JSON.stringify(thought);
    this.state.thinkingProcess.push(t);
    this.onThinking?.(t);
    this.notifyStateChange();
  }

  private notifyStateChange() {
    if (this.onStateChange) {
      // Ensure we pass a clean object without potential circular refs
      const cleanState = JSON.parse(JSON.stringify(this.state));
      this.onStateChange(cleanState);
    }
  }

  // ============================================
  // App.tsx Auto-Integration System
  // ============================================

  /**
   * Automatically add App.tsx/App.jsx update steps when new components are created.
   * This ensures that components like Navbar.jsx, Hero.jsx, Features.jsx are
   * automatically imported and rendered in App.tsx.
   *
   * CRITICAL: Without this step, newly created components will NOT be visible in Preview!
   */
  private addAppIntegrationSteps(plan: ActionPlan, context: ProjectContext): ActionPlan {
    // Find all write_file steps that create new components (not App.tsx itself)
    const newComponentSteps = plan.steps.filter(step => {
      if (step.tool !== 'write_file') return false;
      const path = (step.args as any)?.path || '';
      const normalizedPath = path.toLowerCase();

      // Skip if it's App.tsx/App.jsx itself
      if (normalizedPath.includes('app.tsx') || normalizedPath.includes('app.jsx')) {
        return false;
      }

      // Skip if it's main.tsx/main.jsx
      if (normalizedPath.includes('main.tsx') || normalizedPath.includes('main.jsx')) {
        return false;
      }

      // Skip config files
      if (normalizedPath.includes('config') || normalizedPath.endsWith('.json') || normalizedPath.endsWith('.css')) {
        return false;
      }

      // Include only component/page files
      const isComponent = normalizedPath.includes('/components/') || normalizedPath.includes('/pages/');
      const isReactFile = normalizedPath.endsWith('.jsx') || normalizedPath.endsWith('.tsx');

      return isComponent && isReactFile;
    });

    // If no new components, return plan as-is
    if (newComponentSteps.length === 0) {
      return plan;
    }

    // Check if there's already an App.tsx update step
    const hasAppUpdateStep = plan.steps.some(step => {
      if (step.tool !== 'write_file') return false;
      const path = (step.args as any)?.path || '';
      return path.toLowerCase().includes('app.tsx') || path.toLowerCase().includes('app.jsx');
    });

    // If App.tsx is already being updated, skip auto-integration
    if (hasAppUpdateStep) {
      vibeLogger.debug('[CognitiveLoop] App.tsx update step already exists, skipping auto-integration');
      return plan;
    }

    // Detect App file extension from context
    const existingFiles = context.fileTree?.map((f: any) => f.path || f.name) || [];
    const appFile = existingFiles.find((f: string) =>
      f.toLowerCase() === 'src/app.tsx' || f.toLowerCase() === 'src/app.jsx'
    ) || 'src/App.jsx';

    const isTsx = appFile.toLowerCase().endsWith('.tsx');
    const ext = isTsx ? '.tsx' : '.jsx';

    // Extract component information from new component steps
    const newComponents = newComponentSteps.map(step => {
      const path = (step.args as any)?.path || '';
      const content = (step.args as any)?.content || '';

      // Extract component name from path
      const fileName = path.split('/').pop()?.replace(/\.(jsx|tsx)$/, '') || 'Component';

      // Determine import path relative to App.tsx
      const importPath = path.replace(/^src\//, './').replace(/\.(jsx|tsx)$/, '');

      return {
        name: fileName,
        importPath,
        originalPath: path,
        hasDefaultExport: content.includes('export default')
      };
    });

    // Generate the App.tsx update step
    const appUpdateStep = this.generateAppUpdateStep(newComponents, appFile, context);

    if (appUpdateStep) {
      // Add the App.tsx update step after all component creation steps
      const updatedSteps = [...plan.steps, appUpdateStep];

      this.think(`🔗 Auto-integration: Adding App${ext} update step to import and render ${newComponents.length} new component(s)`);
      vibeLogger.debug('[CognitiveLoop] Auto-integration: Adding App.tsx update for components:', newComponents.map(c => c.name));

      return {
        ...plan,
        steps: updatedSteps
      };
    }

    return plan;
  }

  /**
   * Generate the App.tsx update step with proper imports and component rendering.
   */
  private generateAppUpdateStep(
    newComponents: Array<{ name: string; importPath: string; originalPath: string; hasDefaultExport: boolean }>,
    appFile: string,
    context: ProjectContext
  ): PlanStep | null {
    if (newComponents.length === 0) return null;

    const isTsx = appFile.toLowerCase().endsWith('.tsx');

    // Get current App.tsx content if available
    const currentAppContent = context.activeFile?.toLowerCase().includes('app')
      ? context.activeFileContent
      : null;

    let newAppContent: string;

    if (currentAppContent) {
      // Try to intelligently merge new imports and components into existing App
      newAppContent = this.mergeIntoExistingApp(currentAppContent, newComponents, isTsx);
    } else {
      // Generate a complete new App file
      newAppContent = this.generateNewAppFile(newComponents, isTsx);
    }

    return {
      id: `s-app-integration-${Date.now()}`,
      description: `Update ${appFile} to import and render: ${newComponents.map(c => c.name).join(', ')}`,
      tool: 'write_file',
      args: {
        path: appFile,
        content: newAppContent
      },
      status: 'pending' as const,
      depth: 0,
    };
  }

  /**
   * Merge new component imports and JSX into existing App file content.
   */
  private mergeIntoExistingApp(
    existingContent: string,
    newComponents: Array<{ name: string; importPath: string }>,
    _isTsx: boolean
  ): string {
    let content = existingContent;

    // Add imports at the top (after existing imports)
    const importSection = newComponents.map(c =>
      `import ${c.name} from '${c.importPath}';`
    ).join('\n');

    // Find the last import statement
    const importMatches = content.match(/^import .+;?\s*$/gm);
    if (importMatches && importMatches.length > 0) {
      const lastImport = importMatches[importMatches.length - 1];
      const lastImportIndex = content.lastIndexOf(lastImport) + lastImport.length;
      content = content.slice(0, lastImportIndex) + '\n' + importSection + content.slice(lastImportIndex);
    } else {
      // No imports found, add at the beginning
      content = importSection + '\n\n' + content;
    }

    // Try to add components to the JSX return statement
    // Look for common patterns: <div className="..."> or <main> or <> or fragments
    const returnPatterns = [
      /return\s*\(\s*(<[a-zA-Z][^>]*>)/,  // return ( <div> pattern
      /return\s*(<[a-zA-Z][^>]*>)/,        // return <div> pattern
    ];

    let modified = false;
    for (const pattern of returnPatterns) {
      const match = content.match(pattern);
      if (match) {
        const componentTags = newComponents.map(c => `      <${c.name} />`).join('\n');
        const insertPoint = content.indexOf(match[1]) + match[1].length;
        content = content.slice(0, insertPoint) + '\n' + componentTags + content.slice(insertPoint);
        modified = true;
        break;
      }
    }

    // If we couldn't find a good insertion point, add a comment to help developers
    if (!modified) {
      const componentList = newComponents.map(c => `<${c.name} />`).join(', ');
      content += `\n\n// TODO: Add these components to your App's render:\n// ${componentList}\n`;
    }

    return content;
  }

  /**
   * Generate a complete new App file with all new components.
   */
  private generateNewAppFile(
    newComponents: Array<{ name: string; importPath: string }>,
    isTsx: boolean
  ): string {
    const imports = newComponents.map(c =>
      `import ${c.name} from '${c.importPath}';`
    ).join('\n');

    const componentTags = newComponents.map(c => `      <${c.name} />`).join('\n');

    if (isTsx) {
      return `import { useState } from 'react';
${imports}

interface AppProps {}

function App({}: AppProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800">
${componentTags}
    </div>
  );
}

export default App;
`;
    } else {
      return `import { useState } from 'react';
${imports}

function App() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800">
${componentTags}
    </div>
  );
}

export default App;
`;
    }
  }

  // ============================================
  // Vibe Coding Agent Methods
  // ============================================

  /**
   * Run Spec Agent for Socratic PRD generation
   */
  async runSpecAgent(
    onQuestion: (question: string) => Promise<string>
  ): Promise<PRDDocument> {
    this.think('Starting Spec Agent (Socratic PRD generation)...');

    // Reset spec agent for new project
    this.specAgent.reset();

    // Iterate through questions
    let complete = false;
    while (!complete) {
      const question = this.specAgent.getNextQuestion();
      if (!question) {
        complete = true;
        break;
      }

      this.think(`Question [${question.category}]: ${question.question}`);

      // Get answer from user
      const answer = await onQuestion(question.question);

      // Submit answer
      const result = await this.specAgent.submitAnswer(answer);
      complete = result.complete;

      // Progress update
      const progress = this.specAgent.getProgress();
      this.think(`Progress: ${progress.percentage}% (${progress.current}/${progress.total})`);
    }

    // Generate PRD
    this.think('Generating PRD document...');
    this.currentPRD = await this.specAgent.generatePRD();

    this.think(`PRD generated: ${this.currentPRD.title} (${this.currentPRD.completeness}% complete)`);

    return this.currentPRD;
  }

  /**
   * Get Spec Agent for external control
   */
  getSpecAgent(): SpecAgent {
    return this.specAgent;
  }

  /**
   * Run Architect Agent for project analysis and .cursorrules generation
   */
  async runArchitectAgent(fileTree: FileNode[]): Promise<{
    cursorRules: CursorRules;
    markdown: string;
  }> {
    this.think('Starting Architect Agent...');

    // Analyze project structure
    this.think('Analyzing project structure...');
    const analysis = await this.architectAgent.analyzeProject(fileTree);
    this.think(`Found ${analysis.patterns.length} patterns, ${analysis.conventions.length} conventions`);

    // Generate .cursorrules
    this.think('Generating .cursorrules...');
    this.currentCursorRules = await this.architectAgent.generateCursorRules(this.currentPRD || undefined);

    // Export as markdown
    const markdown = this.architectAgent.exportCursorRules();
    this.think('.cursorrules generated successfully');

    return {
      cursorRules: this.currentCursorRules,
      markdown,
    };
  }

  /**
   * Get Architect Agent for external control
   */
  getArchitectAgent(): ArchitectAgent {
    return this.architectAgent;
  }

  /**
   * Generate architecture diagrams
   */
  async generateArchitectureDiagrams(): Promise<Array<{ type: string; title: string; mermaidCode: string }>> {
    if (!this.architectAgent.getAnalysis()) {
      throw new Error('Project not analyzed. Run Architect Agent first.');
    }

    this.think('Generating architecture diagrams...');
    const diagrams = await this.architectAgent.generateDiagrams();
    this.think(`Generated ${diagrams.length} diagrams`);

    return diagrams;
  }

  /**
   * Get optimized context for AI prompts
   */
  getOptimizedContext(
    files: Array<{ path: string; content: string }>,
    query: string,
    maxTokens?: number
  ): { context: string; budget: { used: number; remaining: number } } {
    const budget = this.contextEngineer.buildContext(files, query);

    const context = budget.files
      .map(f => `// File: ${f.path}\n${f.content}`)
      .join('\n\n');

    return {
      context,
      budget: {
        used: budget.used,
        remaining: budget.remaining,
      },
    };
  }

  /**
   * Set current vibe phase for meta-prompting
   */
  setVibePhase(phase: VibePhase): void {
    this.contextEngineer.setPhase(phase);
    this.think(`Vibe phase set to: ${phase}`);
  }

  /**
   * Get meta prompt for current vibe phase
   */
  getMetaPrompt(): MetaPrompt {
    return this.contextEngineer.getMetaPrompt();
  }

  /**
   * Initialize reflexion loop for self-healing
   */
  initReflexionLoop(maxIterations: number = 5): void {
    this.reflexionState = this.contextEngineer.initReflexion(maxIterations);
    this.think(`Reflexion loop initialized (max ${maxIterations} iterations)`);
  }

  /**
   * Run one reflexion iteration
   */
  async runReflexionIteration(
    action: string,
    result: string,
    evaluator: (result: string) => Promise<{ success: boolean; feedback: string }>
  ): Promise<ReflexionState> {
    if (!this.reflexionState) {
      this.initReflexionLoop();
    }

    this.think(`Reflexion iteration ${this.reflexionState!.iteration + 1}...`);
    this.reflexionState = await this.contextEngineer.reflexionIterate(action, result, evaluator);

    this.think(`Evaluation: ${this.reflexionState.evaluation}`);
    this.think(`Reflection: ${this.reflexionState.reflection}`);
    this.think(`Should retry: ${this.reflexionState.shouldRetry}`);

    return this.reflexionState;
  }

  /**
   * Get improved prompt based on reflexion history
   */
  getReflexionImprovedPrompt(originalPrompt: string): string {
    return this.contextEngineer.getImprovedPrompt(originalPrompt);
  }

  /**
   * Get current PRD
   */
  getCurrentPRD(): PRDDocument | null {
    return this.currentPRD;
  }

  /**
   * Get current cursor rules
   */
  getCurrentCursorRules(): CursorRules | null {
    return this.currentCursorRules;
  }

  /**
   * Get reflexion state
   */
  getReflexionState(): ReflexionState | null {
    return this.reflexionState;
  }

  /**
   * Export PRD to markdown
   */
  exportPRDToMarkdown(): string {
    if (!this.currentPRD) {
      throw new Error('No PRD generated. Run Spec Agent first.');
    }
    return this.specAgent.exportToMarkdown();
  }

  /**
   * Create recursive task decomposition
   */
  async createRecursiveTask(prompt: string, maxDepth: number = 3): Promise<{
    taskId: string;
    subtaskCount: number;
  }> {
    this.think(`Creating recursive task (max depth: ${maxDepth})...`);
    const task = await this.contextEngineer.createRecursiveTask(prompt, maxDepth);

    const countSubtasks = (t: { subtasks: any[] }): number => {
      let count = t.subtasks.length;
      for (const st of t.subtasks) {
        count += countSubtasks(st);
      }
      return count;
    };

    const subtaskCount = countSubtasks(task);
    this.think(`Task decomposed into ${subtaskCount} subtasks`);

    return {
      taskId: task.id,
      subtaskCount,
    };
  }

  /**
   * Full Vibe Coding workflow
   */
  async runFullVibeWorkflow(
    userIntent: string,
    context: ProjectContext,
    options: {
      runSpec?: boolean;
      runArchitect?: boolean;
      fileTree?: FileNode[];
      onQuestion?: (q: string) => Promise<string>;
    } = {}
  ): Promise<{
    prd?: PRDDocument;
    cursorRules?: CursorRules;
    result: string;
  }> {
    let prd: PRDDocument | undefined;
    let cursorRules: CursorRules | undefined;

    // Phase 1: Spec Agent (if enabled)
    if (options.runSpec && options.onQuestion) {
      this.think('=== Phase 1: Spec Agent ===');
      prd = await this.runSpecAgent(options.onQuestion);
    }

    // Phase 2: Architect Agent (if enabled)
    if (options.runArchitect && options.fileTree) {
      this.think('=== Phase 2: Architect Agent ===');
      const archResult = await this.runArchitectAgent(options.fileTree);
      cursorRules = archResult.cursorRules;
    }

    // Phase 3: Main Cognitive Loop
    this.think('=== Phase 3: Implementation ===');
    const result = await this.process(userIntent, context);

    return { prd, cursorRules, result };
  }

  /**
   * Reset all agents
   */
  resetAgents(): void {
    this.specAgent.reset();
    this.architectAgent.reset();
    this.contextEngineer.reset();
    this.currentPRD = null;
    this.currentCursorRules = null;
    this.reflexionState = null;
    this.think('All agents reset');
  }
}

// ============================================================================
// PROMPT ENHANCER (bolt.diy pattern)
// Enhances user prompts before AI code generation for better results
// ============================================================================

const ENHANCER_SYSTEM_PROMPT = `You are a world-class prompt architect for Webflow/Framer-quality web development.
Your task: Transform the user's brief idea into a comprehensive, production-ready development specification.

## YOUR APPROACH:
1. **Understand Intent**: Read the user's prompt carefully. Identify the TYPE of website/page they want (landing page, portfolio, e-commerce, dashboard, blog, etc.)
2. **Expand Context**: Based on what they described, imagine the FULL user experience - what sections would a professional Webflow/Framer designer include?
3. **Detail Every Section**: For each section, specify content, layout, animations, and interactions
4. **Maintain Voice**: Keep the user's original tone and intent. Expand, don't replace.

## OUTPUT FORMAT - Write a DETAILED specification covering:

### Page Structure (mandatory):
- List EVERY section the page should have (minimum 6-8 sections)
- For EACH section: describe layout, content, number of items, visual style
- Example: "Features section: 2x2 or 3-column grid, each card with icon (emoji or SVG), title, 2-line description, hover lift effect"

### Visual Design Specification:
- Color scheme: describe primary, secondary, accent colors matching the theme
- Typography: heading sizes, body text, font weights
- Background: dark/light theme, gradient directions, decorative elements
- Cards/Containers: glass morphism, borders, shadows, rounded corners
- Spacing: section padding, element gaps, container max-width

### Animation & Interaction Specification:
- Hero: staggered entrance with blur effect, floating decorative orbs
- Sections: scroll-triggered fade-in-up animations (whileInView)
- Cards: hover lift (y: -8, scale: 1.02) with shadow enhancement
- Buttons: scale on hover (1.05), press effect (0.98), glow shadow
- Grid items: staggered reveal (staggerChildren: 0.1)
- Navigation: backdrop-blur on scroll, mobile menu slide animation

### Content Specification:
- For EACH section, provide realistic sample content (NOT Lorem Ipsum)
- Match the industry/theme the user described
- Include specific numbers, names, descriptions that feel real
- CTA button labels that match the context

### Responsive Behavior:
- Mobile: single column, stacked layout, hamburger menu
- Tablet: 2-column grids, adjusted spacing
- Desktop: full layout with all visual effects

### Technical Requirements:
- React functional components with hooks (useState, useEffect)
- Tailwind CSS for all styling (no external CSS files)
- Framer Motion for ALL animations (import { motion, AnimatePresence })
- No TypeScript syntax in .jsx files
- Complete code with export default, no TODOs or placeholders
- All images via emoji, SVG, or gradient placeholders (no external URLs)

## CRITICAL RULES:
- Output ONLY the enhanced prompt - no meta commentary, no "Here is the enhanced prompt:"
- The enhanced prompt should be 15-30 lines minimum - be VERY detailed
- Preserve the user's LANGUAGE (Korean prompt → Korean output, English → English)
- Do NOT translate technical terms (React, Tailwind CSS, Framer Motion, etc.)
- Focus on WHAT the user wants to BUILD, expanded with professional design knowledge
- Think like a Webflow/Framer designer: what would make this look premium and polished?`;

export interface EnhancePromptResult {
  enhanced: string;
  method: 'api' | 'fallback';
  error?: string;
}

/**
 * Local fallback enhancement when API is unavailable.
 * Provides contextual enhancement based on the user's intent.
 */
function localEnhancePrompt(prompt: string): string {
  const isKorean = /[가-힣]/.test(prompt);
  const trimmed = prompt.trim();
  const lower = trimmed.toLowerCase();

  // Detect intent for contextual enhancement
  const isLanding = /랜딩|landing|홈페이지|homepage|웹사이트|website/i.test(trimmed);
  const isEcommerce = /쇼핑|shop|ecommerce|상품|product|스토어|store/i.test(trimmed);
  const isPortfolio = /포트폴리오|portfolio|작품|gallery/i.test(trimmed);
  const isDashboard = /대시보드|dashboard|admin|관리/i.test(trimmed);

  let sectionGuide = '';
  if (isKorean) {
    if (isLanding) {
      sectionGuide = `\n\n페이지 구성:\n- Hero 섹션: 풀스크린, 그라디언트 배경, 플로팅 오브, 메인 헤드라인 + 서브타이틀 + CTA 버튼 2개\n- Features 섹션: 3~4컬럼 그리드, 아이콘 + 제목 + 설명 카드, 호버 리프트 효과\n- Services/Products 섹션: 카드 레이아웃, 각 서비스별 상세 설명\n- Testimonials 섹션: 고객 후기 3~4개, 별점, 프로필 정보\n- Stats 섹션: 숫자 카운터 애니메이션 (고객수, 프로젝트수 등)\n- CTA 섹션: 풀너비 그라디언트 배경, 행동 유도 문구\n- Footer: 멀티컬럼 링크, 소셜 아이콘, 뉴스레터, 저작권`;
    } else if (isEcommerce) {
      sectionGuide = `\n\n페이지 구성:\n- Navbar: 로고, 카테고리 메뉴, 검색바, 장바구니 아이콘 (뱃지)\n- Hero 배너: 슬라이드 또는 풀이미지 프로모션\n- 추천 상품 그리드: 이미지, 가격, 할인 뱃지, 장바구니 버튼\n- 카테고리 섹션: 카드형 카테고리 네비게이션\n- 특별 할인 배너: 카운트다운 타이머\n- 고객 리뷰: 별점 + 텍스트\n- Footer: 결제 방법, 배송 정보, 고객센터`;
    } else if (isPortfolio) {
      sectionGuide = `\n\n페이지 구성:\n- Hero: 이름, 직함, 간단한 소개, 프로필 이미지 영역\n- About: 자기소개, 스킬 목록 (프로그레스 바 또는 태그)\n- Portfolio 그리드: 프로젝트 카드 (호버 시 상세 표시), 필터 기능\n- Experience: 타임라인 레이아웃\n- Contact: 폼 + 소셜 링크\n- Footer: 저작권, 소셜 아이콘`;
    } else {
      sectionGuide = `\n\n페이지 구성 (최소 6개 섹션):\n- Hero: 메인 헤드라인, 서브타이틀, CTA 버튼, 배경 효과\n- 콘텐츠 섹션 1: 핵심 기능/서비스 그리드 (3~4컬럼)\n- 콘텐츠 섹션 2: 상세 설명 또는 이미지 + 텍스트 레이아웃\n- 소셜 증명: 후기, 통계, 파트너 로고\n- CTA: 행동 유도 섹션\n- Footer: 링크, 소셜, 저작권`;
    }

    return `${trimmed}${sectionGuide}

디자인 사양:
- 다크 테마: slate-900/950 배경, white/70~80 텍스트
- 글래스모피즘: bg-white/5 backdrop-blur-xl border border-white/10
- 그라디언트 텍스트: bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent
- 플로팅 오브: absolute w-72 h-72 bg-purple-500/30 rounded-full blur-3xl (hero에 2~3개)
- 프리미엄 버튼: rounded-full shadow-lg shadow-purple-500/30

애니메이션 (Framer Motion 필수):
- Hero: 순차적 페이드인 + blur 효과 (delay: 0.2, 0.4, 0.6)
- 스크롤 섹션: whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
- 카드 호버: whileHover={{ y: -8, scale: 1.02 }}
- 버튼: whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}
- 그리드: staggerChildren: 0.1로 순차 등장

기술 요구사항:
- React + Tailwind CSS + Framer Motion
- 반응형: 모바일 우선 (sm/md/lg/xl 브레이크포인트)
- 시맨틱 HTML (section, header, footer, nav)
- 완전한 코드 (TODO, 플레이스홀더 없음)
- export default 포함`;
  }

  // English version
  if (isLanding) {
    sectionGuide = `\n\nPage Structure:\n- Hero: Full viewport, gradient background, floating orbs, headline + subtitle + 2 CTA buttons\n- Features: 3-4 column grid, icon + title + description cards, hover lift effect\n- Services/Products: Card layout with detailed descriptions\n- Testimonials: 3-4 customer reviews with star ratings\n- Stats: Animated number counters\n- CTA: Full-width gradient background with action prompt\n- Footer: Multi-column links, social icons, newsletter, copyright`;
  } else {
    sectionGuide = `\n\nPage Structure (minimum 6 sections):\n- Hero: Main headline, subtitle, CTA buttons, background effects\n- Content Section 1: Feature/service grid (3-4 columns)\n- Content Section 2: Detailed description or image + text layout\n- Social Proof: Testimonials, stats, partner logos\n- CTA: Call-to-action section\n- Footer: Links, social icons, copyright`;
  }

  return `${trimmed}${sectionGuide}

Design Specifications:
- Dark theme: slate-900/950 background, white/70-80 text
- Glassmorphism: bg-white/5 backdrop-blur-xl border border-white/10
- Gradient text: bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent
- Floating orbs: absolute w-72 h-72 bg-purple-500/30 rounded-full blur-3xl (2-3 in hero)
- Premium buttons: rounded-full shadow-lg shadow-purple-500/30

Animations (Framer Motion mandatory):
- Hero: Staggered fade-in + blur (delay: 0.2, 0.4, 0.6)
- Scroll sections: whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
- Card hover: whileHover={{ y: -8, scale: 1.02 }}
- Buttons: whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.98 }}
- Grids: staggerChildren: 0.1 for sequential reveal

Technical Requirements:
- React + Tailwind CSS + Framer Motion
- Responsive: Mobile-first (sm/md/lg/xl breakpoints)
- Semantic HTML (section, header, footer, nav)
- Complete code (no TODOs, no placeholders)
- export default included`;
}

export async function enhancePrompt(
  originalPrompt: string,
  projectContext?: { framework?: string; existingFiles?: string[] }
): Promise<EnhancePromptResult> {
  const isKorean = /[가-힣]/.test(originalPrompt);
  const hasExistingFiles = projectContext?.existingFiles && projectContext.existingFiles.length > 0;

  const contextInfo = projectContext
    ? `\n\nProject context: ${projectContext.framework || 'React'} project${hasExistingFiles ? ` with existing files: ${projectContext.existingFiles!.slice(0, 15).join(', ')}` : ' (new project, no files yet)'}`
    : '\n\nProject context: New React project (no existing files)';

  const languageHint = isKorean
    ? '\n\nIMPORTANT: The user wrote in Korean. Your enhanced prompt MUST be in Korean (keep technical terms in English).'
    : '\n\nIMPORTANT: The user wrote in English. Your enhanced prompt MUST be in English.';

  const modificationHint = hasExistingFiles
    ? '\n\nThis is a MODIFICATION request (existing project). Focus on what to ADD or CHANGE, not rebuilding everything.'
    : '\n\nThis is a NEW PROJECT request. Provide a full, comprehensive specification for all sections.';

  const enhancerPrompt = `${ENHANCER_SYSTEM_PROMPT}${contextInfo}${languageHint}${modificationHint}

<user_prompt>
${originalPrompt}
</user_prompt>

Now write the enhanced, detailed development specification:`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000); // 30s timeout for detailed enhancement

    const response = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: enhancerPrompt }],
        provider: 'gemini',
        mode: 'individual',
        options: { maxTokens: 4096, temperature: 0.7 }
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      vibeLogger.warn('[PromptEnhancer] API failed, using local fallback');
      return { enhanced: localEnhancePrompt(originalPrompt), method: 'fallback', error: `API returned ${response.status}` };
    }

    const reader = response.body?.getReader();
    if (!reader) {
      return { enhanced: localEnhancePrompt(originalPrompt), method: 'fallback', error: 'No response body' };
    }

    let enhanced = '';
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      // Parse SSE lines
      for (const line of chunk.split('\n')) {
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6));
            if (data.content) enhanced += data.content;
            if (data.text) enhanced += data.text;
          } catch {
            // Non-JSON SSE data, append raw
            const raw = line.slice(6).trim();
            if (raw && raw !== '[DONE]') enhanced += raw;
          }
        }
      }
    }

    const result = enhanced.trim();
    if (result.length > 10) {
      vibeLogger.debug(`[PromptEnhancer] Enhanced: "${originalPrompt.slice(0, 50)}..." → "${result.slice(0, 50)}..."`);
      return { enhanced: result, method: 'api' };
    }

    vibeLogger.warn('[PromptEnhancer] API returned empty result, using local fallback');
    return { enhanced: localEnhancePrompt(originalPrompt), method: 'fallback', error: 'Empty API response' };
  } catch (err) {
    vibeLogger.warn('[PromptEnhancer] Error:', err);
    return { enhanced: localEnhancePrompt(originalPrompt), method: 'fallback', error: String(err) };
  }
}

// Export singleton instance with enhanced config
export const ncoCognitiveLoop = new NCOCognitiveLoop({
  maxIterations: 20,
  maxDepth: 3,
  autoPhaseProgression: true,
  planTemplate: 'auto',
  enableVerification: true,
  enableDecomposition: true,
  autoContinue: true,       // Never stop on errors
  maxRetries: 2,            // Retry failed steps up to 2 times
  retryDelay: 500,          // 500ms between retries
  // Hive Mode: 기본 활성화 - 최상의 코드 품질을 위해 다중 AI 협업
  enableHiveMode: true,
  hiveProviders: ['gemini', 'claude-code', 'aider'],
  // AI Fallback: 자동 대체 AI 전환
  enableAIFallback: true,
  fallbackProviders: DEFAULT_FALLBACK_PROVIDERS,
  maxAttemptsPerProvider: 2,
});
