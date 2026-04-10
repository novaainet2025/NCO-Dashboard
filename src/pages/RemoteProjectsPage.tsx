import { ChevronDown, ChevronRight, Expand, File, FileCode, Folder, FolderOpen, Maximize2, Minimize2, RefreshCw, Terminal, X } from 'lucide-react';

/**
 * RemoteProjectsPage
 * 원격 프로젝트 관리 페이지
 */

import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RemoteProjectList } from '@/components/remote';
import type { RemoteProject, RemoteFileTree, SFTPFileInfo } from '@/lib/ssh/types';
import { sshClient } from '@/lib/ssh';

import { componentLogger } from '@/lib/logger';
type PanelView = 'terminal' | 'files' | 'editor' | null;

interface FileNode extends RemoteFileTree {
  isExpanded?: boolean;
  isLoading?: boolean;
  children?: FileNode[];
}

export default function RemoteProjectsPage() {
  // Panel state
  const [activePanel, setActivePanel] = useState<PanelView>(null);
  const [isPanelMaximized, setIsPanelMaximized] = useState(false);
  const [selectedProject, setSelectedProject] = useState<RemoteProject | null>(null);

  // File browser state
  const [fileTree, setFileTree] = useState<FileNode | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<string>('');
  const [isLoadingFile, setIsLoadingFile] = useState(false);

  // Terminal state
  const [terminalOutput, setTerminalOutput] = useState<string[]>([]);
  const [terminalInput, setTerminalInput] = useState('');
  const [isExecuting, setIsExecuting] = useState(false);

  // Load file tree for a project
  const loadFileTree = useCallback(async (project: RemoteProject) => {
    try {
      const tree = await sshClient.getFileTree(project.connectionId, project.remotePath);
      setFileTree(tree as FileNode);
    } catch (error) {
      componentLogger.error('Failed to load file tree:', error);
    }
  }, []);

  // Toggle folder expansion
  const toggleFolder = async (node: FileNode) => {
    if (node.type !== 'directory' || !selectedProject) return;

    if (node.isExpanded) {
      // Collapse
      setFileTree(prev => updateTreeNode(prev, node.path, { isExpanded: false }));
    } else {
      // Expand - load children
      setFileTree(prev => updateTreeNode(prev, node.path, { isLoading: true, isExpanded: true }));
      try {
        const children = await sshClient.listDirectory(selectedProject.connectionId, node.path);
        const childNodes: FileNode[] = children.map(file => ({
          name: file.filename,
          path: `${node.path}/${file.filename}`.replace(/\/+/g, '/'),
          type: file.isDirectory ? 'directory' : file.isSymbolicLink ? 'symlink' : 'file',
          size: file.attrs.size,
          modifiedAt: file.attrs.mtime * 1000,
          isExpanded: false,
          isLoading: false,
        }));
        setFileTree(prev => updateTreeNode(prev, node.path, { children: childNodes, isLoading: false }));
      } catch (error) {
        componentLogger.error('Failed to load directory:', error);
        setFileTree(prev => updateTreeNode(prev, node.path, { isLoading: false }));
      }
    }
  };

  // Helper to update tree node
  const updateTreeNode = (tree: FileNode | null, path: string, updates: Partial<FileNode>): FileNode | null => {
    if (!tree) return null;
    if (tree.path === path) {
      return { ...tree, ...updates };
    }
    if (tree.children) {
      return {
        ...tree,
        children: tree.children.map(child => updateTreeNode(child, path, updates) as FileNode),
      };
    }
    return tree;
  };

  // Load file content
  const loadFileContent = async (filePath: string) => {
    if (!selectedProject) return;

    setIsLoadingFile(true);
    setSelectedFile(filePath);
    try {
      const content = await sshClient.readFile(selectedProject.connectionId, filePath);
      setFileContent(content);
      setActivePanel('editor');
    } catch (error) {
      componentLogger.error('Failed to read file:', error);
      setFileContent('// Error loading file');
    } finally {
      setIsLoadingFile(false);
    }
  };

  // Execute terminal command
  const executeCommand = async () => {
    if (!selectedProject || !terminalInput.trim()) return;

    setIsExecuting(true);
    const cmd = terminalInput.trim();
    setTerminalOutput(prev => [...prev, `$ ${cmd}`]);
    setTerminalInput('');

    try {
      const result = await sshClient.exec(selectedProject.connectionId, cmd, {
        cwd: selectedProject.remotePath,
      });

      if (result.stdout) {
        setTerminalOutput(prev => [...prev, result.stdout]);
      }
      if (result.stderr) {
        setTerminalOutput(prev => [...prev, `[stderr] ${result.stderr}`]);
      }
      if (result.code !== 0) {
        setTerminalOutput(prev => [...prev, `[exit code: ${result.code}]`]);
      }
    } catch (error) {
      setTerminalOutput(prev => [...prev, `[error] ${error instanceof Error ? error.message : 'Command failed'}`]);
    } finally {
      setIsExecuting(false);
    }
  };

  // Handle panel actions
  const openTerminal = (project: RemoteProject) => {
    setSelectedProject(project);
    setActivePanel('terminal');
    setTerminalOutput([`Connected to ${project.name}`, `Working directory: ${project.remotePath}`, '']);
  };

  const openFileBrowser = async (project: RemoteProject) => {
    setSelectedProject(project);
    setActivePanel('files');
    await loadFileTree(project);
  };

  // Render file tree node
  const renderFileNode = (node: FileNode, depth: number = 0) => {
    const isDir = node.type === 'directory';
    const isSelected = selectedFile === node.path;

    return (
      <div key={node.path}>
        <button
          onClick={() => isDir ? toggleFolder(node) : loadFileContent(node.path)}
          className={`
            w-full flex items-center gap-2 px-2 py-1 text-sm rounded
            hover:bg-slate-700/50 text-left
            ${isSelected ? 'bg-blue-500/20 text-blue-400' : 'text-slate-300'}
          `}
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
        >
          {isDir ? (
            node.isLoading ? (
              <RefreshCw className="w-3.5 h-3.5 text-slate-500 animate-spin" />
            ) : node.isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            )
          ) : (
            <span className="w-3.5" />
          )}
          {isDir ? (
            node.isExpanded ? (
              <FolderOpen className="w-4 h-4 text-yellow-400" />
            ) : (
              <Folder className="w-4 h-4 text-yellow-400" />
            )
          ) : (
            <File className="w-4 h-4 text-slate-400" />
          )}
          <span className="truncate">{node.name}</span>
        </button>

        {isDir && node.isExpanded && node.children && (
          <div>
            {node.children.map(child => renderFileNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex">
      {/* Main Content - Project List */}
      <div className={`
        flex-1 transition-all duration-300
        ${activePanel && !isPanelMaximized ? 'mr-[500px]' : ''}
        ${activePanel && isPanelMaximized ? 'hidden' : ''}
      `}>
        <RemoteProjectList
          onSelectProject={setSelectedProject}
          onOpenTerminal={openTerminal}
          onBrowseFiles={openFileBrowser}
        />
      </div>

      {/* Side Panel */}
      <AnimatePresence>
        {activePanel && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className={`
              fixed right-0 top-0 h-full bg-slate-900 border-l border-slate-700
              flex flex-col
              ${isPanelMaximized ? 'w-full' : 'w-[500px]'}
            `}
          >
            {/* Panel Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
              <div className="flex items-center gap-3">
                {activePanel === 'terminal' && <Terminal className="w-4 h-4 text-emerald-400" />}
                {activePanel === 'files' && <Folder className="w-4 h-4 text-yellow-400" />}
                {activePanel === 'editor' && <FileCode className="w-4 h-4 text-blue-400" />}
                <span className="font-medium text-white">
                  {activePanel === 'terminal' && '터미널'}
                  {activePanel === 'files' && '파일 탐색기'}
                  {activePanel === 'editor' && selectedFile?.split('/').pop()}
                </span>
                {selectedProject && (
                  <span className="text-xs text-slate-500">({selectedProject.name})</span>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={() => setIsPanelMaximized(!isPanelMaximized)}
                  className="p-1.5 rounded hover:bg-slate-700/50 text-slate-400 hover:text-white"
                >
                  {isPanelMaximized ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={() => {
                    setActivePanel(null);
                    setIsPanelMaximized(false);
                  }}
                  className="p-1.5 rounded hover:bg-slate-700/50 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Panel Content */}
            <div className="flex-1 overflow-auto">
              {/* Terminal */}
              {activePanel === 'terminal' && (
                <div className="h-full flex flex-col">
                  <div className="flex-1 overflow-auto p-4 font-mono text-sm">
                    {terminalOutput.map((line, i) => (
                      <div
                        key={i}
                        className={`whitespace-pre-wrap ${
                          line.startsWith('$') ? 'text-emerald-400' :
                          line.startsWith('[stderr]') ? 'text-red-400' :
                          line.startsWith('[error]') ? 'text-red-400' :
                          line.startsWith('[exit code') ? 'text-yellow-400' :
                          'text-slate-300'
                        }`}
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                  <div className="p-3 border-t border-slate-700">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400">$</span>
                      <input
                        type="text"
                        value={terminalInput}
                        onChange={(e) => setTerminalInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && executeCommand()}
                        placeholder="명령어 입력..."
                        disabled={isExecuting}
                        className="flex-1 bg-transparent text-white placeholder-slate-500 outline-none font-mono"
                      />
                      {isExecuting && <RefreshCw className="w-4 h-4 text-slate-500 animate-spin" />}
                    </div>
                  </div>
                </div>
              )}

              {/* File Browser */}
              {activePanel === 'files' && (
                <div className="p-2">
                  {fileTree ? (
                    renderFileNode(fileTree)
                  ) : (
                    <div className="flex items-center justify-center py-8 text-slate-500">
                      <RefreshCw className="w-5 h-5 animate-spin" />
                    </div>
                  )}
                </div>
              )}

              {/* Editor */}
              {activePanel === 'editor' && (
                <div className="h-full">
                  {isLoadingFile ? (
                    <div className="flex items-center justify-center h-full">
                      <RefreshCw className="w-6 h-6 text-slate-500 animate-spin" />
                    </div>
                  ) : (
                    <pre className="p-4 text-sm text-slate-300 font-mono overflow-auto h-full">
                      {fileContent}
                    </pre>
                  )}
                </div>
              )}
            </div>

            {/* Panel Footer - Quick Actions */}
            {activePanel === 'files' && (
              <div className="flex items-center gap-2 p-3 border-t border-slate-700">
                <button
                  onClick={() => selectedProject && loadFileTree(selectedProject)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-sm text-slate-300"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  새로고침
                </button>
                <button
                  onClick={() => setActivePanel('terminal')}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-sm text-slate-300"
                >
                  <Terminal className="w-3.5 h-3.5" />
                  터미널 열기
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
