/**
import { Command } from 'lucide-react';

 * SSH Client (Frontend)
 * Backend SSH API와 통신하는 클라이언트
 */

import type {
  SSHConnectionConfig,
  SSHConnection,
  SSHExecResult,
  SFTPFileInfo,
  RemoteProject,
  RemoteFileTree,
} from './types';

class SSHClientAPI {
  private baseUrl = '/api/ssh';

  // Connection Management
  async connect(config: SSHConnectionConfig): Promise<{ connectionId: string }> {
    const response = await fetch(`${this.baseUrl}/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ config }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Connection failed');
    }

    return response.json();
  }

  async disconnect(connectionId: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/disconnect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Disconnect failed');
    }
  }

  async getConnections(): Promise<SSHConnection[]> {
    const response = await fetch(`${this.baseUrl}/connections`);
    if (!response.ok) {
      throw new Error('Failed to get connections');
    }
    const data = await response.json();
    return data.connections || [];
  }

  async testConnection(config: SSHConnectionConfig): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config }),
      });
      const data = await response.json();
      return data.success;
    } catch {
      return false;
    }
  }

  // Command Execution
  async exec(
    connectionId: string,
    command: string,
    options?: { cwd?: string; env?: Record<string, string> }
  ): Promise<SSHExecResult> {
    const response = await fetch(`${this.baseUrl}/exec`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        connectionId,
        command,
        ...options,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Command execution failed');
    }

    const data = await response.json();
    return data.result;
  }

  // SFTP Operations
  async listDirectory(connectionId: string, path: string): Promise<SFTPFileInfo[]> {
    const response = await fetch(`${this.baseUrl}/sftp/list`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId, path }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to list directory');
    }

    const data = await response.json();
    return data.files || [];
  }

  async readFile(connectionId: string, remotePath: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/sftp/read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId, remotePath }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to read file');
    }

    const data = await response.json();
    return data.content;
  }

  async writeFile(connectionId: string, remotePath: string, content: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/sftp/write`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId, remotePath, content }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to write file');
    }
  }

  async mkdir(connectionId: string, remotePath: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/sftp/mkdir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId, remotePath }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to create directory');
    }
  }

  async delete(connectionId: string, remotePath: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/sftp/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId, remotePath }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to delete');
    }
  }

  async rename(connectionId: string, oldPath: string, newPath: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/sftp/rename`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId, oldPath, newPath }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to rename');
    }
  }

  // Remote Projects
  async getProjects(): Promise<RemoteProject[]> {
    const response = await fetch(`${this.baseUrl}/projects`);
    if (!response.ok) {
      throw new Error('Failed to get projects');
    }
    const data = await response.json();
    return data.projects || [];
  }

  async createProject(project: Omit<RemoteProject, 'id' | 'status'>): Promise<RemoteProject> {
    const response = await fetch(`${this.baseUrl}/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(project),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to create project');
    }

    const data = await response.json();
    return data.project;
  }

  async deleteProject(projectId: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/projects/${projectId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to delete project');
    }
  }

  async syncProject(projectId: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/projects/${projectId}/sync`, {
      method: 'POST',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to sync project');
    }
  }

  // Build file tree from SFTP listing
  async getFileTree(connectionId: string, rootPath: string, depth = 1): Promise<RemoteFileTree> {
    const files = await this.listDirectory(connectionId, rootPath);

    const tree: RemoteFileTree = {
      name: rootPath.split('/').pop() || rootPath,
      path: rootPath,
      type: 'directory',
      children: files.map(file => ({
        name: file.filename,
        path: `${rootPath}/${file.filename}`.replace(/\/+/g, '/'),
        type: file.isDirectory ? 'directory' : file.isSymbolicLink ? 'symlink' : 'file',
        size: file.attrs.size,
        modifiedAt: file.attrs.mtime * 1000,
        isExpanded: false,
        isLoading: false,
      })),
    };

    return tree;
  }
}

// Singleton instance
export const sshClient = new SSHClientAPI();

// Hooks
import { useState, useCallback, useEffect } from 'react';

export function useSSHConnection(config?: SSHConnectionConfig) {
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async (overrideConfig?: SSHConnectionConfig) => {
    const cfg = overrideConfig || config;
    if (!cfg) {
      setError('No configuration provided');
      return;
    }

    setStatus('connecting');
    setError(null);

    try {
      const result = await sshClient.connect(cfg);
      setConnectionId(result.connectionId);
      setStatus('connected');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed');
      setStatus('error');
    }
  }, [config]);

  const disconnect = useCallback(async () => {
    if (!connectionId) return;

    try {
      await sshClient.disconnect(connectionId);
    } finally {
      setConnectionId(null);
      setStatus('disconnected');
    }
  }, [connectionId]);

  const exec = useCallback(async (command: string, options?: { cwd?: string }) => {
    if (!connectionId) throw new Error('Not connected');
    return sshClient.exec(connectionId, command, options);
  }, [connectionId]);

  return {
    connectionId,
    status,
    error,
    connect,
    disconnect,
    exec,
    isConnected: status === 'connected',
  };
}

export function useRemoteProjects() {
  const [projects, setProjects] = useState<RemoteProject[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProjects = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await sshClient.getProjects();
      setProjects(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch projects');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const createProject = useCallback(async (project: Omit<RemoteProject, 'id' | 'status'>) => {
    const result = await sshClient.createProject(project);
    setProjects(prev => [...prev, result]);
    return result;
  }, []);

  const deleteProject = useCallback(async (projectId: string) => {
    await sshClient.deleteProject(projectId);
    setProjects(prev => prev.filter(p => p.id !== projectId));
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  return {
    projects,
    isLoading,
    error,
    fetchProjects,
    createProject,
    deleteProject,
  };
}

export default sshClient;
