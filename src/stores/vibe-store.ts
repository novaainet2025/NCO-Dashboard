/**
 * OpenVibe Studio - Zustand State Store
 *
 * Centralized state management for the Vibe Coding platform.
 * Manages project state, file system, terminal, and AI interactions.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CognitiveState, ProjectContext } from '@/lib/vibe/nco-cognitive-loop';
import type { FileTreeNode } from '@/lib/vibe/webcontainer-hooks';
import type { HistoryEntry, BatchHistoryEntry } from '@/lib/vibe/vibe-transaction';
import type { Artifact } from '@/lib/vibe/artifact-system';
import type { FileLock } from '@/lib/vibe/file-lock-manager';
import type { ConfidenceScore } from '@/lib/vibe/confidence-scorer';
import type { PRPDocument } from '@/lib/vibe/prp-system';
import type { VibeBranch, VersionHistoryEntry } from '@/lib/vibe/branch-manager';
import {
  listProjects,
  listLocalProjects,
  needsMigration,
  migrateLocalStorageToSQLite,
  saveProject as saveProjectToSQLite,
  loadProject as loadProjectFromSQLite,
  updateProjectFile as updateProjectFileInSQLite,
  updateProject as updateProjectInSQLite,
} from '@/lib/vibe/project-utils';

import { storeLogger } from '@/lib/logger';
// ============================================================================
// Helper Functions
// ============================================================================

function getLanguageFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const langMap: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
    json: 'json', html: 'html', css: 'css', scss: 'scss', md: 'markdown',
    py: 'python', go: 'go', rs: 'rust', java: 'java', yml: 'yaml', yaml: 'yaml',
  };
  return langMap[ext] || 'plaintext';
}

// ============================================================================
// Element Selection Types (for Visual Editing)
// ============================================================================

export interface VibeSourceLocation {
  file: string;
  line: number;
  column: number;
  component?: string;
}

export interface VibeElementInfo {
  selector: string;
  tagName: string;
  className: string;
  id: string;
  text: string;
  innerHTML: string;
  outerHTML: string;
  styles: VibeComputedStyles;
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  path: string[];
  dataAttributes?: Record<string, string>;
  componentName?: string;
  // Phase 1: Visual Editing - Source location from data-vibe-source
  sourceLocation?: VibeSourceLocation;
  componentFile?: string;
  componentLine?: number;
  tailwindClasses?: string[] | Record<string, string[]>;
  isDropTarget?: boolean;
  boxModel?: BoxModelInfo;
  props?: Array<{ name: string; value: string; type: 'string' | 'number' | 'boolean' | 'expression' | 'unknown'; isEditable: boolean }>;
}

export interface BoxModelInfo {
  margin: { top: number; right: number; bottom: number; left: number };
  padding: { top: number; right: number; bottom: number; left: number };
  border: { top: number; right: number; bottom: number; left: number };
  content: { width: number; height: number };
}

export type DragMode = 'layout' | 'absolute';

export interface DragState {
  elementSelector: string;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  mode: DragMode;
  originalRect: { x: number; y: number; width: number; height: number };
}

export interface ComponentNode {
  name: string;
  file: string | null;
  line: number | null;
  props: string[];
  children: ComponentNode[];
  domElements: number;
  isSelected: boolean;
}

export interface VibeComputedStyles {
  // Layout
  display?: string;
  position?: string;
  width?: string;
  height?: string;
  margin?: string;
  marginTop?: string;
  marginRight?: string;
  marginBottom?: string;
  marginLeft?: string;
  padding?: string;
  paddingTop?: string;
  paddingRight?: string;
  paddingBottom?: string;
  paddingLeft?: string;
  // Typography
  color?: string;
  fontSize?: string;
  fontWeight?: string;
  fontFamily?: string;
  lineHeight?: string;
  textAlign?: string;
  letterSpacing?: string;
  // Visual
  backgroundColor?: string;
  background?: string;
  border?: string;
  borderWidth?: string;
  borderColor?: string;
  borderStyle?: string;
  borderRadius?: string;
  boxShadow?: string;
  opacity?: string;
  // Flex/Grid
  flexDirection?: string;
  justifyContent?: string;
  alignItems?: string;
  gap?: string;
  // Transform
  transform?: string;
  transition?: string;
  // Other
  cursor?: string;
  overflow?: string;
  zIndex?: string;
}

// ============================================================================
// Types
// ============================================================================

export interface VibeProject {
  id: string;
  name: string;
  description: string;
  framework: 'react' | 'vue' | 'svelte' | 'next' | 'node' | 'python' | 'go';
  status: 'idle' | 'initializing' | 'ready' | 'running' | 'building' | 'error';
  createdAt: number;
  lastModified: number;
  settings: ProjectSettings;
}

export interface ProjectSettings {
  packageManager: 'npm' | 'pnpm' | 'yarn';
  autoSave: boolean;
  autoFormat: boolean;
  livePreview: boolean;
  aiAssist: boolean;
}

export interface VibeFile {
  path: string;
  name: string;
  content: string;
  language: string;
  isModified: boolean;
  isSaved: boolean;
  lastModified: number;
}

export interface VibeMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  timestamp: number;
  thinking?: string;
  toolCalls?: ToolCallResult[];
  isStreaming?: boolean;
}

export interface ToolCallResult {
  tool: string;
  args: Record<string, any>;
  result?: string;
  status: 'pending' | 'executing' | 'completed' | 'failed';
  error?: string;
}

export interface TerminalSession {
  id: string;
  name: string;
  output: string[];
  isActive: boolean;
  cwd: string;
}

export type LayoutMode = 'default' | 'editor-focus' | 'preview-focus' | 'terminal-focus' | 'zen';

// Loading stage for project operations
export type LoadingStage =
  | 'idle'
  | 'booting'      // WebContainer 부팅 중
  | 'mounting'     // 파일 마운트 중
  | 'installing'   // npm install 중
  | 'starting'     // 개발 서버 시작 중
  | 'ready';       // 완료

export interface PanelState {
  fileTree: boolean;
  terminal: boolean;
  preview: boolean;
  chat: boolean;
  aiStatus: boolean;
  git: boolean;
}

// ============================================================================
// Checkpoint Types (for Vibe Coding backup/restore)
// ============================================================================

export interface VibeCheckpoint {
  id: string;
  projectId: string;
  projectName: string;
  description: string;
  timestamp: number;
  files: Record<string, string>; // path -> content
  messages: VibeMessage[];
  trigger: 'manual' | 'auto-before-ai' | 'auto-periodic';
}

export interface CheckpointMeta {
  id: string;
  projectId: string;
  projectName: string;
  description: string;
  timestamp: number;
  fileCount: number;
  messageCount: number;
  trigger: string;
}

// ============================================================================
// Store Interface
// ============================================================================

export interface VibeStore {
  // Project State
  currentProject: VibeProject | null;
  recentProjects: VibeProject[];
  isProjectLoading: boolean;
  loadingStage: LoadingStage;
  loadingMessage: string;
  setCurrentProject: (project: VibeProject | null) => void;
  updateProject: (updates: Partial<VibeProject>) => void;
  addRecentProject: (project: VibeProject) => void;
  setProjectLoading: (loading: boolean, stage?: LoadingStage, message?: string) => void;

  // File System State
  fileTree: FileTreeNode[];
  openFiles: VibeFile[];
  activeFile: VibeFile | null;
  setFileTree: (tree: FileTreeNode[]) => void;
  openFile: (file: VibeFile) => void;
  closeFile: (path: string) => void;
  setActiveFile: (path: string | null) => void;
  updateFileContent: (path: string, content: string) => void;
  markFileSaved: (path: string) => void;
  // Diff-based context tracking (bolt.diy pattern)
  fileOriginals: Map<string, string>;  // path → original content (set by AI writes)
  setFileOriginal: (path: string, content: string) => void;
  getFileModifications: () => { path: string; original: string; current: string }[];

  // Editor State
  editorTheme: 'vs-dark' | 'light' | 'hc-black';
  fontSize: number;
  wordWrap: 'on' | 'off' | 'wordWrapColumn';
  minimap: boolean;
  pendingCursorPosition: { line: number; column: number } | null;
  setEditorTheme: (theme: 'vs-dark' | 'light' | 'hc-black') => void;
  setFontSize: (size: number) => void;
  setWordWrap: (wrap: 'on' | 'off' | 'wordWrapColumn') => void;
  setMinimap: (show: boolean) => void;
  setPendingCursorPosition: (pos: { line: number; column: number } | null) => void;

  // Terminal State
  terminalSessions: TerminalSession[];
  activeTerminalId: string | null;
  addTerminalSession: (session: TerminalSession) => void;
  removeTerminalSession: (id: string) => void;
  setActiveTerminal: (id: string | null) => void;
  appendTerminalOutput: (id: string, output: string) => void;
  clearTerminalOutput: (id: string) => void;

  // Preview State
  previewUrl: string | null;
  previewPort: number | null;
  isPreviewLoading: boolean;
  previewError: string | null;
  setPreviewUrl: (url: string | null, port?: number | null) => void;
  setPreviewLoading: (loading: boolean) => void;
  setPreviewError: (error: string | null) => void;

  // Auto Recovery State
  autoRecoveryStatus: 'idle' | 'recovering' | 'resolved' | 'failed';
  autoRecoveryMessage: string;
  setAutoRecoveryStatus: (status: 'idle' | 'recovering' | 'resolved' | 'failed', message?: string) => void;

  // AI Chat State
  messages: VibeMessage[];
  isAIThinking: boolean;
  cognitiveState: CognitiveState | null;
  /** Per-message AI provider (bolt.diy pattern). Null = auto. */
  preferredAIProvider: string | null;
  addMessage: (message: VibeMessage) => void;
  updateMessage: (id: string, updates: Partial<VibeMessage>) => void;
  clearMessages: () => void;
  setAIThinking: (thinking: boolean) => void;
  setCognitiveState: (state: CognitiveState | null) => void;
  setPreferredAIProvider: (provider: string | null) => void;

  // Element Selection State (Visual Editing)
  selectedElement: VibeElementInfo | null;
  hoveredElement: VibeElementInfo | null;
  isEditMode: boolean;
  styleSyncMode: 'tailwind' | 'inline' | 'css-module';
  componentTree: ComponentNode[];
  boxModelVisible: boolean;
  dragState: DragState | null;
  elementHistory: HistoryEntry[];
  redoHistory: HistoryEntry[];
  selectedElements: VibeElementInfo[];
  setSelectedElement: (element: VibeElementInfo | null) => void;
  setHoveredElement: (element: VibeElementInfo | null) => void;
  setEditMode: (enabled: boolean) => void;
  setStyleSyncMode: (mode: 'tailwind' | 'inline' | 'css-module') => void;
  setComponentTree: (tree: ComponentNode[]) => void;
  toggleBoxModel: () => void;
  setDragState: (state: DragState | null) => void;
  clearElementSelection: () => void;
  pushElementHistory: (entry: { action: string; element: VibeElementInfo; previousValue?: string; newValue?: string }) => void;
  pushBatchHistory: (entry: BatchHistoryEntry) => void;
  undoElementChange: () => HistoryEntry | null;
  redoElementChange: () => HistoryEntry | null;
  toggleElementSelection: (element: VibeElementInfo) => void;
  clearMultiSelection: () => void;

  // Artifact State (bolt.diy pattern)
  artifacts: Artifact[];
  activeArtifact: Artifact | null;
  fileLocks: FileLock[];
  addArtifact: (artifact: Artifact) => void;
  setActiveArtifact: (artifact: Artifact | null) => void;
  updateArtifact: (id: string, updates: Partial<Artifact>) => void;
  clearArtifacts: () => void;
  setFileLocks: (locks: FileLock[]) => void;
  addFileLock: (lock: FileLock) => void;
  removeFileLock: (path: string) => void;

  // Prompt Engineering State (Phase 2)
  lastConfidenceScore: ConfidenceScore | null;
  lastPRP: PRPDocument | null;
  promptEnhancementHistory: Array<{ original: string; enhanced: string; timestamp: number }>;
  setLastConfidenceScore: (score: ConfidenceScore | null) => void;
  setLastPRP: (prp: PRPDocument | null) => void;
  addPromptEnhancement: (entry: { original: string; enhanced: string; timestamp: number }) => void;

  // Clone Pipeline State (Phase 6)
  cloneStage: 'idle' | 'fetching' | 'analyzing' | 'generating' | 'refining' | 'installing' | 'done' | 'error';
  cloneProgress: number;
  cloneMessage: string;
  cloneSimilarity: number;
  setCloneStage: (stage: 'idle' | 'fetching' | 'analyzing' | 'generating' | 'refining' | 'installing' | 'done' | 'error') => void;
  setCloneProgress: (progress: number) => void;
  setCloneMessage: (message: string) => void;
  setCloneSimilarity: (similarity: number) => void;
  resetClone: () => void;

  // Deploy State (Phase 7)
  deployStatus: 'idle' | 'preparing' | 'uploading' | 'building' | 'deployed' | 'error';
  deployProgress: number;
  deployMessage: string;
  deployUrl: string | null;
  setDeployStatus: (status: 'idle' | 'preparing' | 'uploading' | 'building' | 'deployed' | 'error') => void;
  setDeployProgress: (progress: number) => void;
  setDeployMessage: (message: string) => void;
  setDeployUrl: (url: string | null) => void;
  resetDeploy: () => void;

  // Security State (Phase 9)
  securityFindings: Array<{ id: string; severity: string; message: string; file: string; line: number }>;
  securityScore: number;
  setSecurityFindings: (findings: Array<{ id: string; severity: string; message: string; file: string; line: number }>) => void;
  setSecurityScore: (score: number) => void;

  // BYOK State (Phase 9)
  byokKeys: Record<string, { key: string; provider: string; lastUsed?: number }>;
  setBYOKKey: (provider: string, key: string) => void;
  removeBYOKKey: (provider: string) => void;

  // Preview Mode State (Phase 4)
  previewMode: 'single' | 'dual' | 'responsive';
  previewWidth: number;
  setPreviewMode: (mode: 'single' | 'dual' | 'responsive') => void;
  setPreviewWidth: (width: number) => void;

  // Branch & Version State (Phase 3)
  branches: VibeBranch[];
  activeBranch: VibeBranch | null;
  versionHistory: VersionHistoryEntry[];
  setBranches: (branches: VibeBranch[]) => void;
  setActiveBranch: (branch: VibeBranch | null) => void;
  addBranch: (branch: VibeBranch) => void;
  removeBranch: (branchId: string) => void;
  addVersionHistoryEntry: (entry: VersionHistoryEntry) => void;

  // Layout State
  layoutMode: LayoutMode;
  panels: PanelState;
  panelAnimationEnabled: boolean;
  sidebarWidth: number;
  terminalHeight: number;
  chatWidth: number;
  setLayoutMode: (mode: LayoutMode) => void;
  togglePanel: (panel: keyof PanelState) => void;
  setPanels: (panels: Partial<PanelState>) => void;
  setPanelAnimationEnabled: (enabled: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setTerminalHeight: (height: number) => void;
  setChatWidth: (width: number) => void;

  // Actions
  createNewProject: (name: string, framework: VibeProject['framework']) => VibeProject;
  selectProject: (id: string) => Promise<boolean>;
  deleteProject: (id: string) => void;
  loadRecentProjects: () => Promise<void>;
  syncFilesToSQLite: () => Promise<void>;
  reset: () => void;

  // Checkpoint Actions (backup/restore)
  checkpoints: CheckpointMeta[];
  createCheckpoint: (description: string, trigger?: 'manual' | 'auto-before-ai' | 'auto-periodic') => Promise<string | null>;
  restoreCheckpoint: (checkpointId: string) => Promise<boolean>;
  deleteCheckpoint: (checkpointId: string) => Promise<boolean>;
  loadCheckpoints: () => Promise<void>;
}

// ============================================================================
// Tab Session Management - prevents cross-tab state conflicts
// ============================================================================

const TAB_SESSION_ID = `vibe-tab-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// BroadcastChannel for cross-tab communication
let vibeTabChannel: BroadcastChannel | null = null;
try {
  vibeTabChannel = new BroadcastChannel('vibe-tab-sync');
  vibeTabChannel.onmessage = (event) => {
    const { type, tabId, projectId } = event.data || {};
    if (type === 'project-opened' && tabId !== TAB_SESSION_ID) {
      const currentProject = useVibeStore.getState().currentProject;
      if (currentProject && currentProject.id === projectId) {
        storeLogger.warn(`[VibeStore] ⚠️ Project "${projectId}" opened in another tab. This tab's WebContainer may be out of sync.`);
        // Mark this tab's project as potentially stale
        useVibeStore.getState().setPreviewError(
          '이 프로젝트가 다른 탭에서도 열려 있습니다. 동기화 문제가 발생할 수 있습니다.'
        );
      }
    }
  };
} catch {
  // BroadcastChannel not supported
}

/** Notify other tabs when a project is opened */
export function notifyProjectOpened(projectId: string) {
  try {
    vibeTabChannel?.postMessage({ type: 'project-opened', tabId: TAB_SESSION_ID, projectId });
  } catch { /* ignore */ }
}

// ============================================================================
// Initial State
// ============================================================================

const initialState = {
  // Project
  currentProject: null,
  recentProjects: [],
  isProjectLoading: false,
  loadingStage: 'idle' as LoadingStage,
  loadingMessage: '',

  // Checkpoints
  checkpoints: [] as CheckpointMeta[],

  // File System
  fileTree: [],
  openFiles: [],
  activeFile: null,
  fileOriginals: new Map<string, string>(),

  // Editor
  editorTheme: 'vs-dark' as const,
  fontSize: 14,
  wordWrap: 'on' as const,
  minimap: true,
  pendingCursorPosition: null,

  // Terminal
  terminalSessions: [],
  activeTerminalId: null,

  // Preview
  previewUrl: null,
  previewPort: null,
  isPreviewLoading: false,
  previewError: null,

  // Auto Recovery
  autoRecoveryStatus: 'idle' as const,
  autoRecoveryMessage: '',

  // AI Chat
  messages: [],
  isAIThinking: false,
  cognitiveState: null,
  preferredAIProvider: null,

  // Artifacts (bolt.diy pattern)
  artifacts: [] as Artifact[],
  activeArtifact: null as Artifact | null,
  fileLocks: [] as FileLock[],

  // Prompt Engineering (Phase 2)
  lastConfidenceScore: null as ConfidenceScore | null,
  lastPRP: null as PRPDocument | null,
  promptEnhancementHistory: [] as Array<{ original: string; enhanced: string; timestamp: number }>,

  // Clone Pipeline (Phase 6)
  cloneStage: 'idle' as const,
  cloneProgress: 0,
  cloneMessage: '',
  cloneSimilarity: 0,

  // Deploy (Phase 7)
  deployStatus: 'idle' as const,
  deployProgress: 0,
  deployMessage: '',
  deployUrl: null as string | null,

  // Security (Phase 9)
  securityFindings: [] as Array<{ id: string; severity: string; message: string; file: string; line: number }>,
  securityScore: 100,

  // BYOK (Phase 9)
  byokKeys: {} as Record<string, { key: string; provider: string; lastUsed?: number }>,

  // Preview Mode (Phase 4)
  previewMode: 'single' as const,
  previewWidth: 1440,

  // Branch & Version (Phase 3)
  branches: [] as VibeBranch[],
  activeBranch: null as VibeBranch | null,
  versionHistory: [] as VersionHistoryEntry[],

  // Element Selection (Visual Editing)
  selectedElement: null,
  hoveredElement: null,
  isEditMode: false,
  styleSyncMode: 'tailwind' as const,
  componentTree: [],
  boxModelVisible: false,
  dragState: null,
  elementHistory: [],
  redoHistory: [],
  selectedElements: [],

  // Layout
  layoutMode: 'default' as LayoutMode,
  panels: {
    fileTree: true,
    terminal: true,
    preview: true,
    chat: true,
    aiStatus: true,
    git: false,
  },
  panelAnimationEnabled: true,
  sidebarWidth: 250,
  terminalHeight: 200,
  chatWidth: 400
};

// ============================================================================
// Store Implementation
// ============================================================================

export const useVibeStore = create<VibeStore>()(
  persist(
    (set, get) => ({
      ...initialState,

      // Project Actions
      setCurrentProject: (project) => set({ currentProject: project }),

      updateProject: (updates) => set((state) => ({
        currentProject: state.currentProject
          ? { ...state.currentProject, ...updates, lastModified: Date.now() }
          : null
      })),

      addRecentProject: (project) => set((state) => {
        const filtered = state.recentProjects.filter(p => p.id !== project.id);
        return {
          recentProjects: [project, ...filtered].slice(0, 10)
        };
      }),

      setProjectLoading: (loading, stage = 'idle', message = '') => set({
        isProjectLoading: loading,
        loadingStage: loading ? stage : 'idle',
        loadingMessage: loading ? message : ''
      }),

      // File System Actions
      setFileTree: (tree) => set({ fileTree: tree }),

      openFile: (file) => set((state) => {
        const existingIndex = state.openFiles.findIndex(f => f.path === file.path);
        if (existingIndex >= 0) {
          // P2 FIX: Update existing file with new data (for AI auto-reload)
          const updatedFiles = [...state.openFiles];
          updatedFiles[existingIndex] = { ...updatedFiles[existingIndex], ...file };
          return {
            openFiles: updatedFiles,
            activeFile: updatedFiles[existingIndex]
          };
        }
        return {
          openFiles: [...state.openFiles, file],
          activeFile: file
        };
      }),

      closeFile: (path) => set((state) => {
        const newOpenFiles = state.openFiles.filter(f => f.path !== path);
        const newActiveFile = state.activeFile?.path === path
          ? newOpenFiles[newOpenFiles.length - 1] || null
          : state.activeFile;
        return {
          openFiles: newOpenFiles,
          activeFile: newActiveFile
        };
      }),

      setActiveFile: (path) => set((state) => ({
        activeFile: path ? state.openFiles.find(f => f.path === path) || null : null
      })),

      updateFileContent: (path, content) => {
        const { currentProject } = get();

        // Update local state
        set((state) => ({
          openFiles: state.openFiles.map(f =>
            f.path === path
              ? { ...f, content, isModified: true, lastModified: Date.now() }
              : f
          ),
          activeFile: state.activeFile?.path === path
            ? { ...state.activeFile, content, isModified: true, lastModified: Date.now() }
            : state.activeFile
        }));

        // 🔄 SYNC: Save file to SQLite (debounced background sync)
        if (currentProject?.id) {
          updateProjectFileInSQLite(currentProject.id, path, content)
            .catch(err => storeLogger.warn('[VibeStore] Background file sync failed:', err));
        }
      },

      markFileSaved: (path) => set((state) => ({
        openFiles: state.openFiles.map(f =>
          f.path === path ? { ...f, isModified: false, isSaved: true } : f
        ),
        activeFile: state.activeFile?.path === path
          ? { ...state.activeFile, isModified: false, isSaved: true }
          : state.activeFile
      })),

      // Diff-based context tracking (bolt.diy pattern)
      setFileOriginal: (path, content) => {
        const originals = new Map(get().fileOriginals);
        originals.set(path, content);
        set({ fileOriginals: originals });
      },
      getFileModifications: () => {
        const { openFiles, fileOriginals } = get();
        const modifications: { path: string; original: string; current: string }[] = [];
        for (const file of openFiles) {
          if (file.isModified && file.content) {
            const original = fileOriginals.get(file.path);
            if (original && original !== file.content) {
              modifications.push({ path: file.path, original, current: file.content });
            }
          }
        }
        return modifications;
      },

      // Editor Actions
      setEditorTheme: (theme) => set({ editorTheme: theme }),
      setFontSize: (size) => set({ fontSize: size }),
      setWordWrap: (wrap) => set({ wordWrap: wrap }),
      setMinimap: (show) => set({ minimap: show }),
      setPendingCursorPosition: (pos) => set({ pendingCursorPosition: pos }),

      // Terminal Actions
      addTerminalSession: (session) => set((state) => ({
        terminalSessions: [...state.terminalSessions, session],
        activeTerminalId: session.id
      })),

      removeTerminalSession: (id) => set((state) => {
        const newSessions = state.terminalSessions.filter(s => s.id !== id);
        return {
          terminalSessions: newSessions,
          activeTerminalId: state.activeTerminalId === id
            ? newSessions[0]?.id || null
            : state.activeTerminalId
        };
      }),

      setActiveTerminal: (id) => set({ activeTerminalId: id }),

      appendTerminalOutput: (id, output) => set((state) => ({
        terminalSessions: state.terminalSessions.map(s =>
          s.id === id ? { ...s, output: [...s.output, output] } : s
        )
      })),

      clearTerminalOutput: (id) => set((state) => ({
        terminalSessions: state.terminalSessions.map(s =>
          s.id === id ? { ...s, output: [] } : s
        )
      })),

      // Preview Actions
      setPreviewUrl: (url, port = null) => set({
        previewUrl: url,
        previewPort: port,
        previewError: null
      }),

      setPreviewLoading: (loading) => set({ isPreviewLoading: loading }),
      setPreviewError: (error) => set({ previewError: error }),

      // Auto Recovery Actions
      setAutoRecoveryStatus: (status, message = '') => set({
        autoRecoveryStatus: status,
        autoRecoveryMessage: message,
      }),

      // AI Chat Actions
      addMessage: (message) => set((state) => ({
        messages: [...state.messages, message]
      })),

      updateMessage: (id, updates) => set((state) => ({
        messages: state.messages.map(m =>
          m.id === id ? { ...m, ...updates } : m
        )
      })),

      clearMessages: () => set({ messages: [] }),
      setAIThinking: (thinking) => set({ isAIThinking: thinking }),
      setCognitiveState: (state) => set({ cognitiveState: state }),
      setPreferredAIProvider: (provider) => set({ preferredAIProvider: provider }),

      // Element Selection Actions (Visual Editing)
      setSelectedElement: (element) => set({ selectedElement: element }),
      setHoveredElement: (element) => set({ hoveredElement: element }),
      setEditMode: (enabled) => set((state) => ({
        isEditMode: enabled,
        // Clear selection when disabling edit mode
        selectedElement: enabled ? state.selectedElement : null,
        hoveredElement: enabled ? state.hoveredElement : null
      })),
      setStyleSyncMode: (mode) => set({ styleSyncMode: mode }),
      setComponentTree: (tree) => set({ componentTree: tree }),
      toggleBoxModel: () => set((state) => ({ boxModelVisible: !state.boxModelVisible })),
      setDragState: (dragState) => set({ dragState }),
      clearElementSelection: () => set({
        selectedElement: null,
        hoveredElement: null
      }),
      pushElementHistory: (entry) => set((state) => ({
        elementHistory: [
          ...state.elementHistory.slice(-49),
          { type: 'single' as const, ...entry, timestamp: Date.now() }
        ],
        redoHistory: []
      })),
      pushBatchHistory: (entry) => set((state) => ({
        elementHistory: [
          ...state.elementHistory.slice(-49),
          entry
        ],
        redoHistory: []
      })),
      undoElementChange: () => {
        const state = get();
        if (state.elementHistory.length === 0) return null;
        const lastEntry = state.elementHistory[state.elementHistory.length - 1];
        set({
          elementHistory: state.elementHistory.slice(0, -1),
          redoHistory: [...state.redoHistory, lastEntry]
        });
        return lastEntry;
      },
      redoElementChange: () => {
        const state = get();
        if (state.redoHistory.length === 0) return null;
        const lastEntry = state.redoHistory[state.redoHistory.length - 1];
        set({
          redoHistory: state.redoHistory.slice(0, -1),
          elementHistory: [...state.elementHistory.slice(-49), lastEntry]
        });
        return lastEntry;
      },
      toggleElementSelection: (element) => set((state) => {
        const idx = state.selectedElements.findIndex(
          (el) => el.selector === element.selector
        );
        if (idx >= 0) {
          return { selectedElements: state.selectedElements.filter((_, i) => i !== idx) };
        }
        return { selectedElements: [...state.selectedElements, element] };
      }),
      clearMultiSelection: () => set({ selectedElements: [] }),

      // Artifact Actions (bolt.diy pattern)
      addArtifact: (artifact) => set((state) => ({
        artifacts: [artifact, ...state.artifacts].slice(0, 50)
      })),
      setActiveArtifact: (artifact) => set({ activeArtifact: artifact }),
      updateArtifact: (id, updates) => set((state) => ({
        artifacts: state.artifacts.map(a => a.id === id ? { ...a, ...updates } : a),
        activeArtifact: state.activeArtifact?.id === id
          ? { ...state.activeArtifact, ...updates } as Artifact
          : state.activeArtifact
      })),
      clearArtifacts: () => set({ artifacts: [], activeArtifact: null }),
      setFileLocks: (locks) => set({ fileLocks: locks }),
      addFileLock: (lock) => set((state) => ({
        fileLocks: [...state.fileLocks.filter(l => l.path !== lock.path), lock]
      })),
      removeFileLock: (path) => set((state) => ({
        fileLocks: state.fileLocks.filter(l => l.path !== path)
      })),

      // Prompt Engineering Actions (Phase 2)
      setLastConfidenceScore: (score) => set({ lastConfidenceScore: score }),
      setLastPRP: (prp) => set({ lastPRP: prp }),
      addPromptEnhancement: (entry) => set((state) => ({
        promptEnhancementHistory: [entry, ...state.promptEnhancementHistory].slice(0, 30)
      })),

      // Clone Pipeline Actions (Phase 6)
      setCloneStage: (stage) => set({ cloneStage: stage }),
      setCloneProgress: (progress) => set({ cloneProgress: progress }),
      setCloneMessage: (message) => set({ cloneMessage: message }),
      setCloneSimilarity: (similarity) => set({ cloneSimilarity: similarity }),
      resetClone: () => set({ cloneStage: 'idle' as const, cloneProgress: 0, cloneMessage: '', cloneSimilarity: 0 }),

      // Deploy Actions (Phase 7)
      setDeployStatus: (status) => set({ deployStatus: status }),
      setDeployProgress: (progress) => set({ deployProgress: progress }),
      setDeployMessage: (message) => set({ deployMessage: message }),
      setDeployUrl: (url) => set({ deployUrl: url }),
      resetDeploy: () => set({ deployStatus: 'idle' as const, deployProgress: 0, deployMessage: '', deployUrl: null }),

      // Security Actions (Phase 9)
      setSecurityFindings: (findings) => set({ securityFindings: findings }),
      setSecurityScore: (score) => set({ securityScore: score }),

      // BYOK Actions (Phase 9)
      setBYOKKey: (provider, key) => set((state) => ({
        byokKeys: { ...state.byokKeys, [provider]: { key, provider, lastUsed: Date.now() } }
      })),
      removeBYOKKey: (provider) => set((state) => {
        const next = { ...state.byokKeys };
        delete next[provider];
        return { byokKeys: next };
      }),

      // Preview Mode Actions (Phase 4)
      setPreviewMode: (mode) => set({ previewMode: mode }),
      setPreviewWidth: (width) => set({ previewWidth: width }),

      // Branch & Version Actions (Phase 3)
      setBranches: (branches) => set({ branches }),
      setActiveBranch: (branch) => set({ activeBranch: branch }),
      addBranch: (branch) => set((state) => ({
        branches: [...state.branches, branch]
      })),
      removeBranch: (branchId) => set((state) => ({
        branches: state.branches.filter(b => b.id !== branchId),
        activeBranch: state.activeBranch?.id === branchId ? null : state.activeBranch,
      })),
      addVersionHistoryEntry: (entry) => set((state) => ({
        versionHistory: [entry, ...state.versionHistory].slice(0, 100)
      })),

      // Layout Actions
      setLayoutMode: (mode) => {
        const panels = { ...get().panels };

        switch (mode) {
          case 'editor-focus':
            panels.preview = false;
            panels.chat = false;
            break;
          case 'preview-focus':
            panels.fileTree = false;
            panels.terminal = false;
            panels.chat = false;
            panels.preview = true;
            break;
          case 'terminal-focus':
            panels.preview = false;
            break;
          case 'zen':
            panels.fileTree = false;
            panels.terminal = false;
            panels.preview = false;
            panels.chat = false;
            panels.aiStatus = false;
            break;
          case 'default':
            panels.fileTree = true;
            panels.terminal = true;
            panels.preview = true;
            panels.chat = true;
            panels.aiStatus = true;
            break;
        }

        set({ layoutMode: mode, panels });
      },

      togglePanel: (panel) => set((state) => ({
        panels: { ...state.panels, [panel]: !state.panels[panel] }
      })),

      setPanels: (updates) => set((state) => ({
        panels: { ...state.panels, ...updates }
      })),

      setPanelAnimationEnabled: (enabled) => set({ panelAnimationEnabled: enabled }),
      setSidebarWidth: (width) => set({ sidebarWidth: width }),
      setTerminalHeight: (height) => set({ terminalHeight: height }),
      setChatWidth: (width) => set({ chatWidth: width }),

      // Create New Project (saves to SQLite)
      createNewProject: (name, framework) => {
        const project: VibeProject = {
          id: `proj_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          name,
          description: '',
          framework,
          status: 'idle',
          createdAt: Date.now(),
          lastModified: Date.now(),
          settings: {
            packageManager: 'npm',
            autoSave: true,
            autoFormat: true,
            livePreview: true,
            aiAssist: true
          }
        };

        set({
          currentProject: project,
          recentProjects: [project, ...get().recentProjects].slice(0, 10),
          openFiles: [],
          activeFile: null,
          messages: [],
          terminalSessions: [],
          previewUrl: null
        });

        // NOTE: SQLite save is handled by useVibeProject.createProject() which includes actual files.
        // Do NOT save here with empty files{} - it causes a race condition where the empty save
        // wins over the full save, resulting in lost files after page refresh.

        return project;
      },

      // Select and load a project with all its files from SQLite
      selectProject: async (id: string) => {
        set({ isProjectLoading: true, loadingStage: 'booting', loadingMessage: 'Loading project...' });

        try {
          const fullProject = await loadProjectFromSQLite(id);
          if (!fullProject) {
            storeLogger.error('[VibeStore] Project not found in SQLite:', id);
            set({ isProjectLoading: false, loadingStage: 'idle' });
            return false;
          }

          // Convert files to VibeFile format
          const openFiles: VibeFile[] = Object.entries(fullProject.files || {}).map(([path, content]) => ({
            path,
            name: path.split('/').pop() || path,
            content: String(content),
            language: getLanguageFromPath(path),
            isModified: false,
            isSaved: true,
            lastModified: fullProject.lastModified,
          }));

          const project: VibeProject = {
            id: fullProject.id,
            name: fullProject.name,
            description: fullProject.description || '',
            framework: (fullProject.framework || 'react') as VibeProject['framework'],
            status: 'ready',
            createdAt: fullProject.createdAt,
            lastModified: fullProject.lastModified,
            settings: {
              packageManager: (fullProject.settings?.packageManager as 'npm' | 'pnpm' | 'yarn') || 'npm',
              autoSave: fullProject.settings?.autoSave ?? true,
              autoFormat: fullProject.settings?.autoFormat ?? true,
              livePreview: fullProject.settings?.livePreview ?? true,
              aiAssist: fullProject.settings?.aiAssist ?? true,
            }
          };

          set({
            currentProject: project,
            openFiles,
            activeFile: openFiles[0] || null,
            isProjectLoading: false,
            loadingStage: 'idle',
            loadingMessage: '',
          });

          storeLogger.info('[VibeStore] ✅ Loaded project with', openFiles.length, 'files from SQLite');
          return true;
        } catch (error) {
          storeLogger.error('[VibeStore] Failed to load project:', error);
          set({ isProjectLoading: false, loadingStage: 'idle' });
          return false;
        }
      },

      deleteProject: (id) => set((state) => {
        const isCurrent = state.currentProject?.id === id;
        return {
          currentProject: isCurrent ? null : state.currentProject,
          recentProjects: state.recentProjects.filter(p => p.id !== id),
          // Reset workspace if current project was deleted
          ...(isCurrent ? {
            openFiles: [],
            activeFile: null,
            messages: [],
            terminalSessions: [],
            previewUrl: null
          } : {})
        };
      }),

      // Load Recent Projects from SQLite (with localStorage migration)
      loadRecentProjects: async () => {
        // Check if migration is needed (localStorage -> SQLite)
        if (needsMigration()) {
          storeLogger.info('[VibeStore] Migrating localStorage projects to SQLite...');
          await migrateLocalStorageToSQLite();
        }

        // Load from SQLite API (fallback to localStorage if API fails)
        try {
          const projects = await listProjects();
          const recentProjects: VibeProject[] = projects.map(p => ({
            id: p.id,
            name: p.name,
            description: p.description || '',
            framework: (p.framework || 'react') as VibeProject['framework'],
            status: 'idle' as const,
            createdAt: p.createdAt || p.lastModified,
            lastModified: p.lastModified,
            settings: {
              packageManager: 'npm' as const,
              autoSave: true,
              autoFormat: true,
              livePreview: true,
              aiAssist: true
            }
          }));
          set({ recentProjects });
        } catch (error) {
          storeLogger.error('[VibeStore] Failed to load projects from API, falling back to localStorage:', error);
          // Fallback to localStorage
          const localProjects = listLocalProjects();
          const recentProjects: VibeProject[] = localProjects.map(p => ({
            id: p.id,
            name: p.name,
            description: '',
            framework: (p.framework || 'react') as VibeProject['framework'],
            status: 'idle' as const,
            createdAt: p.lastModified,
            lastModified: p.lastModified,
            settings: {
              packageManager: 'npm' as const,
              autoSave: true,
              autoFormat: true,
              livePreview: true,
              aiAssist: true
            }
          }));
          set({ recentProjects });
        }
      },

      // ================================================================
      // Checkpoint Methods (Backup/Restore for Vibe Coding)
      // ================================================================

      // Create a checkpoint of current project state
      createCheckpoint: async (description, trigger = 'manual') => {
        const state = get();
        const project = state.currentProject;

        if (!project) {
          storeLogger.warn('[VibeStore] Cannot create checkpoint: no project loaded');
          return null;
        }

        // Collect all open file contents
        const files: Record<string, string> = {};
        for (const file of state.openFiles) {
          files[file.path] = file.content;
        }

        const checkpoint: VibeCheckpoint = {
          id: `vcp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          projectId: project.id,
          projectName: project.name,
          description,
          timestamp: Date.now(),
          files,
          messages: state.messages.slice(-50), // Keep last 50 messages
          trigger,
        };

        try {
          const res = await fetch('/api/vibe/checkpoints', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(checkpoint),
          });

          if (res.ok) {
            const data = await res.json();
            storeLogger.info('[VibeStore] ✅ Checkpoint created:', checkpoint.id);

            // Update local checkpoints list
            const meta: CheckpointMeta = {
              id: checkpoint.id,
              projectId: checkpoint.projectId,
              projectName: checkpoint.projectName,
              description: checkpoint.description,
              timestamp: checkpoint.timestamp,
              fileCount: Object.keys(files).length,
              messageCount: checkpoint.messages.length,
              trigger,
            };

            set({ checkpoints: [meta, ...state.checkpoints].slice(0, 20) });
            return checkpoint.id;
          } else {
            storeLogger.error('[VibeStore] Failed to save checkpoint:', await res.text());
            return null;
          }
        } catch (error) {
          storeLogger.error('[VibeStore] Checkpoint creation error:', error);
          return null;
        }
      },

      // Restore project state from checkpoint
      restoreCheckpoint: async (checkpointId) => {
        try {
          const res = await fetch(`/api/vibe/checkpoints/${checkpointId}`);
          if (!res.ok) {
            storeLogger.error('[VibeStore] Checkpoint not found:', checkpointId);
            return false;
          }

          const checkpoint: VibeCheckpoint = await res.json();
          storeLogger.info('[VibeStore] 🔄 Restoring checkpoint:', checkpointId);

          // Restore files
          const openFiles: VibeFile[] = Object.entries(checkpoint.files).map(([path, content]) => ({
            path,
            name: path.split('/').pop() || path,
            content,
            language: getLanguageFromPath(path),
            isModified: false,
            isSaved: true,
            lastModified: checkpoint.timestamp,
          }));

          // Restore messages
          const messages = checkpoint.messages;

          set({
            openFiles,
            activeFile: openFiles[0] || null,
            messages,
          });

          // Also restore files to the project via API
          for (const [path, content] of Object.entries(checkpoint.files)) {
            try {
              await fetch('/api/vibe/files/write', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  projectId: checkpoint.projectId,
                  path,
                  content,
                }),
              });
            } catch (e) {
              storeLogger.warn('[VibeStore] Failed to restore file:', path);
            }
          }

          storeLogger.info('[VibeStore] ✅ Checkpoint restored successfully');
          return true;
        } catch (error) {
          storeLogger.error('[VibeStore] Restore checkpoint error:', error);
          return false;
        }
      },

      // Delete a checkpoint
      deleteCheckpoint: async (checkpointId) => {
        try {
          const res = await fetch(`/api/vibe/checkpoints/${checkpointId}`, {
            method: 'DELETE',
          });

          if (res.ok) {
            set((state) => ({
              checkpoints: state.checkpoints.filter((cp) => cp.id !== checkpointId),
            }));
            return true;
          }
          return false;
        } catch (error) {
          storeLogger.error('[VibeStore] Delete checkpoint error:', error);
          return false;
        }
      },

      // Load checkpoints for current project
      loadCheckpoints: async () => {
        const project = get().currentProject;
        if (!project) return;

        try {
          const res = await fetch(`/api/vibe/checkpoints?projectId=${project.id}`);
          if (res.ok) {
            const data = await res.json();
            set({ checkpoints: data.checkpoints || [] });
          } else if (res.status === 404) {
            set({ checkpoints: [] });
          }
        } catch (error) {
          storeLogger.error('[VibeStore] Load checkpoints error:', error);
        }
      },

      // Sync all open files to SQLite (for manual save or before unload)
      syncFilesToSQLite: async () => {
        const { currentProject, openFiles } = get();
        if (!currentProject?.id || openFiles.length === 0) return;

        const files: Record<string, string> = {};
        for (const file of openFiles) {
          files[file.path] = file.content;
        }

        try {
          await updateProjectInSQLite(currentProject.id, { files });
          storeLogger.info('[VibeStore] ✅ Synced', openFiles.length, 'files to SQLite');
        } catch (error) {
          storeLogger.error('[VibeStore] Sync to SQLite failed:', error);
        }
      },

      // Reset Store
      reset: () => set(initialState)
    }),
    {
      name: 'vibe-store',
      partialize: (state) => {
        // Persist active file content for crash/refresh recovery (max 10 files, 50KB each)
        const MAX_PERSISTED_FILES = 10;
        const MAX_FILE_CONTENT_SIZE = 50 * 1024; // 50KB
        const activeFilePath = state.activeFile?.path || null;
        const filesToPersist = state.openFiles
          .filter(f => f.content && f.content.length <= MAX_FILE_CONTENT_SIZE)
          .sort((a, b) => {
            // Prioritize: active file first, then modified files, then by lastModified
            if (activeFilePath && a.path === activeFilePath) return -1;
            if (activeFilePath && b.path === activeFilePath) return 1;
            if (a.isModified && !b.isModified) return -1;
            if (!a.isModified && b.isModified) return 1;
            return (b.lastModified || 0) - (a.lastModified || 0);
          })
          .slice(0, MAX_PERSISTED_FILES);

        return {
          // Layout & UI Settings
          recentProjects: state.recentProjects,
          editorTheme: state.editorTheme,
          fontSize: state.fontSize,
          wordWrap: state.wordWrap,
          minimap: state.minimap,
          layoutMode: state.layoutMode,
          panels: state.panels,
          panelAnimationEnabled: state.panelAnimationEnabled,
          sidebarWidth: state.sidebarWidth,
          terminalHeight: state.terminalHeight,
          chatWidth: state.chatWidth,
          // Session Data Persistence (P0 Fix - Context Retention)
          // Keep last 100 messages for conversation continuity across page refreshes
          messages: state.messages.slice(-100).map(m => ({
            id: m.id,
            role: m.role,
            content: m.content,
            timestamp: m.timestamp,
            // Preserve tool calls for session recovery
            toolCalls: m.toolCalls?.slice(0, 10) // Limit to prevent storage bloat
          })),
          // Preserve current project state
          currentProject: state.currentProject,
          // Keep open files WITH content for refresh recovery
          openFiles: filesToPersist.map(f => ({
            path: f.path,
            name: f.name,
            content: f.content,
            language: f.language,
            isModified: f.isModified,
            isSaved: f.isSaved,
            lastModified: f.lastModified
          })),
          // Persist active file path (store only the path string for lightweight persistence)
          activeFile: state.activeFile ? { path: state.activeFile.path } : null
        };
      }
    }
  )
);

export default useVibeStore;
