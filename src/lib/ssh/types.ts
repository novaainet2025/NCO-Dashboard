/**
 * SSH Types
 * SSH 연결 및 원격 프로젝트 관련 타입 정의
 */

export interface SSHConnectionConfig {
  id?: string;
  name: string;
  host: string;
  port: number;
  username: string;
  authType: 'password' | 'privateKey' | 'agent';
  password?: string;
  privateKey?: string;
  passphrase?: string;
  keepaliveInterval?: number;
  readyTimeout?: number;
}

export interface SSHConnection {
  id: string;
  config: SSHConnectionConfig;
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  error?: string;
  connectedAt?: number;
  lastActivity?: number;
}

export interface RemoteProject {
  id: string;
  connectionId: string;
  name: string;
  remotePath: string;
  localPath?: string; // Local sync path if any
  description?: string;
  lastSynced?: number;
  status: 'idle' | 'syncing' | 'error';
  syncError?: string;
  settings?: RemoteProjectSettings;
}

export interface RemoteProjectSettings {
  autoSync?: boolean;
  syncInterval?: number; // in seconds
  excludePatterns?: string[];
  watchForChanges?: boolean;
}

export interface SSHExecResult {
  stdout: string;
  stderr: string;
  code: number;
  signal?: string;
}

export interface SFTPFileInfo {
  filename: string;
  longname: string;
  attrs: {
    mode: number;
    uid: number;
    gid: number;
    size: number;
    atime: number;
    mtime: number;
  };
  isDirectory: boolean;
  isFile: boolean;
  isSymbolicLink: boolean;
}

export interface SFTPTransferProgress {
  transferred: number;
  total: number;
  percentage: number;
  speed: number; // bytes per second
  eta: number; // seconds
}

export interface RemoteFileTree {
  name: string;
  path: string;
  type: 'file' | 'directory' | 'symlink';
  size?: number;
  modifiedAt?: number;
  children?: RemoteFileTree[];
  isExpanded?: boolean;
  isLoading?: boolean;
}

// API Request/Response types
export interface SSHConnectRequest {
  config: SSHConnectionConfig;
}

export interface SSHConnectResponse {
  success: boolean;
  connectionId?: string;
  error?: string;
}

export interface SSHExecRequest {
  connectionId: string;
  command: string;
  cwd?: string;
  env?: Record<string, string>;
}

export interface SSHExecResponse {
  success: boolean;
  result?: SSHExecResult;
  error?: string;
}

export interface SFTPListRequest {
  connectionId: string;
  path: string;
}

export interface SFTPListResponse {
  success: boolean;
  files?: SFTPFileInfo[];
  error?: string;
}

export interface SFTPReadRequest {
  connectionId: string;
  remotePath: string;
}

export interface SFTPReadResponse {
  success: boolean;
  content?: string;
  error?: string;
}

export interface SFTPWriteRequest {
  connectionId: string;
  remotePath: string;
  content: string;
}

export interface SFTPWriteResponse {
  success: boolean;
  error?: string;
}

export interface RemoteProjectCreateRequest {
  connectionId: string;
  name: string;
  remotePath: string;
  localPath?: string;
  description?: string;
}

export interface RemoteProjectResponse {
  success: boolean;
  project?: RemoteProject;
  error?: string;
}

// Saved connections storage type
export interface SavedSSHConnections {
  connections: SSHConnectionConfig[];
  defaultConnectionId?: string;
}

// Saved remote projects storage type
export interface SavedRemoteProjects {
  projects: RemoteProject[];
}
