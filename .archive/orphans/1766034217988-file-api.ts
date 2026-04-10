/**
 * File System API with Enhanced Error Handling
 * Connects to Vite file-api-plugin for local filesystem operations
 * 파일 시스템 접근을 위한 클라이언트 라이브러리 (사용자 친화적 에러 처리 포함)
 */

import type { Result } from '@/lib/types/result';
import { APIError } from '@/lib/types/result';

const API_BASE = '/api/file-tree';
const DEFAULT_WORKSPACE = 'NCO-Dashboard';

/**
 * File error codes for user-friendly error handling
 */
export type FileErrorCode =
  | 'ACCESS_DENIED'
  | 'NOT_FOUND'
  | 'TOO_LARGE'
  | 'INVALID_WORKSPACE'
  | 'PATH_TRAVERSAL'
  | 'NETWORK_ERROR'
  | 'PERMISSION_DENIED'
  | 'UNKNOWN';

/**
 * Enhanced file error with user-friendly messages and suggestions
 */
export interface FileError {
  code: FileErrorCode;
  message: string;
  userMessage: string;
  suggestions: string[];
}

/**
 * Error messages and suggestions for each error code
 */
const ERROR_MESSAGES: Record<FileErrorCode, { message: string; suggestions: string[] }> = {
  ACCESS_DENIED: {
    message: '파일에 접근할 수 없습니다.',
    suggestions: [
      'Workspace가 올바르게 등록되었는지 확인하세요.',
      '파일 경로가 Workspace 내부에 있는지 확인하세요.',
      '파일 권한을 확인하세요.'
    ]
  },
  NOT_FOUND: {
    message: '파일을 찾을 수 없습니다.',
    suggestions: [
      '파일 경로가 올바른지 확인하세요.',
      '파일이 삭제되지 않았는지 확인하세요.',
      '파일 이름의 대소문자를 확인하세요.'
    ]
  },
  TOO_LARGE: {
    message: '파일이 너무 큽니다. (최대 5MB)',
    suggestions: [
      '더 작은 파일을 선택하세요.',
      '파일을 분할하여 업로드하세요.',
      '대용량 파일은 외부 도구를 사용하세요.'
    ]
  },
  INVALID_WORKSPACE: {
    message: '유효하지 않은 Workspace입니다.',
    suggestions: [
      '설정에서 Workspace를 등록하세요.',
      '올바른 Workspace 이름을 사용하세요.',
      'Workspace 목록을 새로고침하세요.'
    ]
  },
  PATH_TRAVERSAL: {
    message: '보안: 허용되지 않은 경로입니다.',
    suggestions: [
      'Workspace 내부의 파일만 접근할 수 있습니다.',
      '../ 같은 상대 경로를 사용하지 마세요.',
      '절대 경로를 사용하세요.'
    ]
  },
  NETWORK_ERROR: {
    message: '서버에 연결할 수 없습니다.',
    suggestions: [
      '인터넷 연결을 확인하세요.',
      'NCO 서버가 실행 중인지 확인하세요.',
      'Vite 개발 서버가 실행 중인지 확인하세요.'
    ]
  },
  PERMISSION_DENIED: {
    message: '파일 작업 권한이 없습니다.',
    suggestions: [
      '파일 시스템 권한을 확인하세요.',
      '읽기 전용 파일이 아닌지 확인하세요.',
      '관리자 권한이 필요할 수 있습니다.'
    ]
  },
  UNKNOWN: {
    message: '알 수 없는 오류가 발생했습니다.',
    suggestions: [
      '잠시 후 다시 시도하세요.',
      '브라우저 콘솔에서 자세한 오류를 확인하세요.',
      '문제가 지속되면 관리자에게 문의하세요.'
    ]
  }
};

/**
 * Convert HTTP status code to file error code
 */
function statusToErrorCode(status: number, errorMessage?: string): FileErrorCode {
  // Path traversal security error
  if (errorMessage?.toLowerCase().includes('traversal') ||
      errorMessage?.toLowerCase().includes('outside workspace')) {
    return 'PATH_TRAVERSAL';
  }

  // Permission and access errors
  if (status === 403) {
    if (errorMessage?.toLowerCase().includes('permission')) {
      return 'PERMISSION_DENIED';
    }
    return 'ACCESS_DENIED';
  }

  // Not found
  if (status === 404) {
    return 'NOT_FOUND';
  }

  // File too large
  if (status === 413) {
    return 'TOO_LARGE';
  }

  // Bad request - check for workspace errors
  if (status === 400) {
    if (errorMessage?.toLowerCase().includes('workspace')) {
      return 'INVALID_WORKSPACE';
    }
  }

  // Network errors
  if (status === 0 || status === 503 || status === 504) {
    return 'NETWORK_ERROR';
  }

  return 'UNKNOWN';
}

/**
 * Create a user-friendly file error
 */
export function createFileError(status: number, serverMessage?: string): FileError {
  const code = statusToErrorCode(status, serverMessage);
  const errorInfo = ERROR_MESSAGES[code];

  return {
    code,
    message: serverMessage || errorInfo.message,
    userMessage: errorInfo.message,
    suggestions: errorInfo.suggestions
  };
}

/**
 * Create an enhanced APIError with user-friendly information
 */
function createEnhancedAPIError(status: number, serverMessage?: string, data?: unknown): APIError {
  const fileError = createFileError(status, serverMessage);

  // Add user-friendly information to the error data
  const enhancedData = {
    ...(typeof data === 'object' && data !== null ? data : {}),
    userMessage: fileError.userMessage,
    suggestions: fileError.suggestions,
    errorCode: fileError.code
  };

  return new APIError(fileError.message, status, enhancedData);
}

/**
 * Extract user-friendly error information from APIError
 */
export function extractErrorInfo(error: APIError): {
  userMessage: string;
  suggestions: string[];
  errorCode?: FileErrorCode;
} {
  const data = error.data as {
    userMessage?: string;
    suggestions?: string[];
    errorCode?: FileErrorCode;
  };

  return {
    userMessage: data?.userMessage || error.message,
    suggestions: data?.suggestions || ['잠시 후 다시 시도하세요.'],
    errorCode: data?.errorCode
  };
}

/**
 * Format error for user display
 */
export function formatErrorMessage(error: APIError): string {
  const info = extractErrorInfo(error);
  const suggestionText = info.suggestions.length > 0
    ? `\n\n제안:\n${info.suggestions.map(s => `• ${s}`).join('\n')}`
    : '';

  return `${info.userMessage}${suggestionText}`;
}

/**
 * File system entry (file or directory)
 */
export interface FileSystemEntry {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  modified?: string;
  modifiedAt?: string;
  created?: string;
  permissions?: string;
  children?: FileSystemEntry[];
}

/**
 * Directory listing response
 */
export interface DirectoryListing {
  path: string;
  entries: FileSystemEntry[];
  total: number;
}

/**
 * File content response
 */
export interface FileContent {
  path: string;
  content: string;
  encoding?: string;
  size: number;
  modified?: string;
}

/**
 * File operation response
 */
export interface FileOperationResponse {
  success: boolean;
  message?: string;
  path?: string;
}

/**
 * Workspace info
 */
export interface WorkspaceInfo {
  name: string;
  path: string;
}

/**
 * Generic fetch helper for file API with enhanced error handling
 */
async function fetchFileAPI<T>(
  endpoint: string,
  options?: RequestInit
): Promise<Result<T, APIError>> {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
      ...options,
    });

    if (!response.ok) {
      let errorMessage = `File API error: ${response.statusText}`;
      let errorData: unknown;

      try {
        errorData = await response.json();
        if (errorData && typeof errorData === 'object' && 'error' in errorData) {
          errorMessage = String((errorData as { error: string }).error);
        }
      } catch {
        // Ignore JSON parse errors, use status text
      }

      // Create enhanced error with user-friendly messages
      const enhancedError = createEnhancedAPIError(response.status, errorMessage, errorData);

      return {
        success: false,
        error: enhancedError,
        statusCode: response.status,
      };
    }

    const data: T = await response.json();
    return { success: true, data };
  } catch (error) {
    // Network error handling
    if (error instanceof TypeError && error.message === 'Failed to fetch') {
      const networkError = createEnhancedAPIError(0, 'Failed to fetch');
      return {
        success: false,
        error: networkError,
      };
    }

    // Generic error handling
    const unknownError = createEnhancedAPIError(
      500,
      error instanceof Error ? error.message : String(error),
      error
    );

    return {
      success: false,
      error: unknownError,
    };
  }
}

/**
 * Get list of available workspaces
 */
export async function getWorkspaces(): Promise<Result<{ workspaces: WorkspaceInfo[] }, APIError>> {
  return fetchFileAPI<{ workspaces: WorkspaceInfo[] }>('/workspaces');
}

/**
 * File tree options
 */
export interface FileTreeOptions {
  showHidden?: boolean;
  showExcluded?: boolean;
}

/**
 * Get file tree for a workspace
 * @param workspace - Workspace name (default: NCO-Dashboard)
 * @param options - Options for file tree (showHidden, showExcluded)
 */
export async function getFileTree(
  workspace: string = DEFAULT_WORKSPACE,
  options: FileTreeOptions = {}
): Promise<Result<{ tree: FileSystemEntry }, APIError>> {
  const params = new URLSearchParams();
  params.set('workspace', workspace);
  if (options.showHidden) {
    params.set('showHidden', 'true');
  }
  if (options.showExcluded) {
    params.set('showExcluded', 'true');
  }
  return fetchFileAPI<{ tree: FileSystemEntry }>(`/tree?${params.toString()}`);
}

/**
 * List directory contents (compatibility wrapper around getFileTree)
 * @param path - Directory path to list
 * @param showHidden - Whether to show hidden files (default: false)
 */
export async function listDirectory(
  path: string,
  showHidden = false
): Promise<Result<DirectoryListing, APIError>> {
  // Extract workspace from path
  const workspace = path.includes('NCO-Dashboard') ? 'NCO-Dashboard' :
                    path.includes('neural-cli-orchestrator') ? 'NCO' : DEFAULT_WORKSPACE;

  const treeResult = await getFileTree(workspace);

  if (!treeResult.success) {
    return {
      success: false,
      error: treeResult.error,
    };
  }

  // Find the requested directory in the tree
  const tree = treeResult.data.tree;

  // Helper function to find directory by path
  const findDirectory = (node: FileSystemEntry, targetPath: string): FileSystemEntry | null => {
    const fullNodePath = `/mnt/d/${workspace}${node.path ? '/' + node.path : ''}`;

    if (fullNodePath === targetPath || node.path === targetPath) {
      return node;
    }

    if (node.children) {
      for (const child of node.children) {
        const found = findDirectory(child, targetPath);
        if (found) return found;
      }
    }

    return null;
  };

  // For root path, return the tree root
  const targetDir = path === `/mnt/d/${workspace}` ? tree : findDirectory(tree, path);

  if (!targetDir) {
    return {
      success: false,
      error: new APIError(`Directory not found: ${path}`, 404),
    };
  }

  // Filter hidden files if needed
  let entries = targetDir.children || [];
  if (!showHidden) {
    entries = entries.filter(e => !e.name.startsWith('.'));
  }

  return {
    success: true,
    data: {
      path: path,
      entries: entries,
      total: entries.length,
    },
  };
}

/**
 * Read file contents
 * @param path - File path to read
 * @param encoding - File encoding (default: utf-8)
 */
export async function readFile(
  path: string,
  encoding = 'utf-8'
): Promise<Result<FileContent, APIError>> {
  // Extract workspace and relative path
  const workspace = path.includes('NCO-Dashboard') ? 'NCO-Dashboard' :
                    path.includes('neural-cli-orchestrator') ? 'NCO' : DEFAULT_WORKSPACE;

  // Get relative path from workspace root
  const workspaceRoot = `/mnt/d/${workspace}`;
  const relativePath = path.startsWith(workspaceRoot)
    ? path.slice(workspaceRoot.length + 1)
    : path;

  const params = new URLSearchParams();
  params.set('workspace', workspace);
  params.set('path', relativePath);

  const result = await fetchFileAPI<{
    success: boolean;
    content: string;
    name: string;
    size: number;
    modifiedAt: string;
    encoding: string;
  }>(`/file?${params.toString()}`);

  if (!result.success) {
    return result as Result<FileContent, APIError>;
  }

  return {
    success: true,
    data: {
      path: path,
      content: result.data.content,
      encoding: result.data.encoding || encoding,
      size: result.data.size,
      modified: result.data.modifiedAt,
    },
  };
}

/**
 * Write file contents
 * @param path - File path to write
 * @param content - File content
 * @param encoding - File encoding (default: utf-8)
 */
export async function writeFile(
  path: string,
  content: string,
  encoding = 'utf-8'
): Promise<Result<FileOperationResponse, APIError>> {
  // Extract workspace and relative path
  const workspace = path.includes('NCO-Dashboard') ? 'NCO-Dashboard' :
                    path.includes('neural-cli-orchestrator') ? 'NCO' : DEFAULT_WORKSPACE;

  const workspaceRoot = `/mnt/d/${workspace}`;
  const relativePath = path.startsWith(workspaceRoot)
    ? path.slice(workspaceRoot.length + 1)
    : path;

  return fetchFileAPI<FileOperationResponse>('/file', {
    method: 'POST',
    body: JSON.stringify({ workspace, path: relativePath, content }),
  });
}

/**
 * Create a new file
 * @param path - File path to create
 * @param content - Initial file content (optional)
 */
export async function createFile(
  path: string,
  content = ''
): Promise<Result<FileOperationResponse, APIError>> {
  // Extract workspace and relative path
  const workspace = path.includes('NCO-Dashboard') ? 'NCO-Dashboard' :
                    path.includes('neural-cli-orchestrator') ? 'NCO' : DEFAULT_WORKSPACE;

  const workspaceRoot = `/mnt/d/${workspace}`;
  const relativePath = path.startsWith(workspaceRoot)
    ? path.slice(workspaceRoot.length + 1)
    : path;

  return fetchFileAPI<FileOperationResponse>('/new-file', {
    method: 'POST',
    body: JSON.stringify({ workspace, path: relativePath }),
  });
}

/**
 * Create a new directory
 * @param path - Directory path to create
 */
export async function createDirectory(
  path: string
): Promise<Result<FileOperationResponse, APIError>> {
  // Extract workspace and relative path
  const workspace = path.includes('NCO-Dashboard') ? 'NCO-Dashboard' :
                    path.includes('neural-cli-orchestrator') ? 'NCO' : DEFAULT_WORKSPACE;

  const workspaceRoot = `/mnt/d/${workspace}`;
  const relativePath = path.startsWith(workspaceRoot)
    ? path.slice(workspaceRoot.length + 1)
    : path;

  return fetchFileAPI<FileOperationResponse>('/new-folder', {
    method: 'POST',
    body: JSON.stringify({ workspace, path: relativePath }),
  });
}

/**
 * Delete a file or directory
 * @param path - Path to delete
 * @param recursive - Delete directories recursively (default: false)
 */
export async function deleteFile(
  path: string,
  recursive = false
): Promise<Result<FileOperationResponse, APIError>> {
  // Extract workspace and relative path
  const workspace = path.includes('NCO-Dashboard') ? 'NCO-Dashboard' :
                    path.includes('neural-cli-orchestrator') ? 'NCO' : DEFAULT_WORKSPACE;

  const workspaceRoot = `/mnt/d/${workspace}`;
  const relativePath = path.startsWith(workspaceRoot)
    ? path.slice(workspaceRoot.length + 1)
    : path;

  const params = new URLSearchParams();
  params.set('workspace', workspace);
  params.set('path', relativePath);

  return fetchFileAPI<FileOperationResponse>(`/delete?${params.toString()}`, {
    method: 'DELETE',
  });
}

/**
 * Rename/move a file or directory
 * @param oldPath - Current path
 * @param newPath - New path
 */
export async function renameFile(
  oldPath: string,
  newPath: string
): Promise<Result<FileOperationResponse, APIError>> {
  // Extract workspace
  const workspace = oldPath.includes('NCO-Dashboard') ? 'NCO-Dashboard' :
                    oldPath.includes('ipc-redis') ? 'ipc-redis' : DEFAULT_WORKSPACE;

  const workspaceRoot = `/mnt/d/${workspace}`;
  const relativeOldPath = oldPath.startsWith(workspaceRoot)
    ? oldPath.slice(workspaceRoot.length + 1)
    : oldPath;
  const relativeNewPath = newPath.startsWith(workspaceRoot)
    ? newPath.slice(workspaceRoot.length + 1)
    : newPath;

  return fetchFileAPI<FileOperationResponse>('/rename', {
    method: 'PUT',
    body: JSON.stringify({ workspace, oldPath: relativeOldPath, newPath: relativeNewPath }),
  });
}

/**
 * Copy a file or directory
 * @param sourcePath - Source path
 * @param destPath - Destination path
 */
export async function copyFile(
  sourcePath: string,
  destPath: string
): Promise<Result<FileOperationResponse, APIError>> {
  // This would need backend support - for now, return not implemented
  return {
    success: false,
    error: new APIError('Copy operation not yet implemented', 501),
  };
}

/**
 * Check if path exists
 * @param path - Path to check
 */
export async function pathExists(
  path: string
): Promise<Result<{ exists: boolean; type?: 'file' | 'directory' }, APIError>> {
  // Try to get the file tree and check if path exists
  const workspace = path.includes('NCO-Dashboard') ? 'NCO-Dashboard' :
                    path.includes('neural-cli-orchestrator') ? 'NCO' : DEFAULT_WORKSPACE;

  const treeResult = await getFileTree(workspace);

  if (!treeResult.success) {
    return {
      success: false,
      error: treeResult.error,
    };
  }

  // Search for the path in the tree
  const findPath = (node: FileSystemEntry, targetPath: string): FileSystemEntry | null => {
    const fullNodePath = `/mnt/d/${workspace}${node.path ? '/' + node.path : ''}`;

    if (fullNodePath === targetPath || node.path === targetPath) {
      return node;
    }

    if (node.children) {
      for (const child of node.children) {
        const found = findPath(child, targetPath);
        if (found) return found;
      }
    }

    return null;
  };

  const found = findPath(treeResult.data.tree, path);

  return {
    success: true,
    data: {
      exists: !!found,
      type: found?.type,
    },
  };
}

/**
 * Get file or directory metadata
 * @param path - Path to get metadata for
 */
export async function getMetadata(
  path: string
): Promise<Result<FileSystemEntry, APIError>> {
  const existsResult = await pathExists(path);

  if (!existsResult.success) {
    return {
      success: false,
      error: existsResult.error,
    };
  }

  if (!existsResult.data.exists) {
    return {
      success: false,
      error: new APIError(`Path not found: ${path}`, 404),
    };
  }

  // For more detailed metadata, read the file
  if (existsResult.data.type === 'file') {
    const readResult = await readFile(path);
    if (readResult.success) {
      return {
        success: true,
        data: {
          name: path.split('/').pop() || '',
          path: path,
          type: 'file',
          size: readResult.data.size,
          modified: readResult.data.modified,
        },
      };
    }
  }

  return {
    success: true,
    data: {
      name: path.split('/').pop() || '',
      path: path,
      type: existsResult.data.type || 'file',
    },
  };
}

/**
 * Search for files
 * @param query - Search query
 * @param rootPath - Root path to search in
 * @param options - Search options
 */
export async function searchFiles(
  query: string,
  rootPath: string,
  options?: {
    fileTypes?: string[];
    maxResults?: number;
    caseSensitive?: boolean;
  }
): Promise<Result<{ results: FileSystemEntry[]; total: number }, APIError>> {
  // Get file tree and search locally
  const workspace = rootPath.includes('NCO-Dashboard') ? 'NCO-Dashboard' :
                    rootPath.includes('ipc-redis') ? 'ipc-redis' : DEFAULT_WORKSPACE;

  const treeResult = await getFileTree(workspace);

  if (!treeResult.success) {
    return {
      success: false,
      error: treeResult.error,
    };
  }

  const results: FileSystemEntry[] = [];
  const maxResults = options?.maxResults || 100;
  const caseSensitive = options?.caseSensitive ?? false;
  const searchQuery = caseSensitive ? query : query.toLowerCase();

  const searchTree = (node: FileSystemEntry) => {
    if (results.length >= maxResults) return;

    const name = caseSensitive ? node.name : node.name.toLowerCase();

    if (name.includes(searchQuery)) {
      // Check file type filter
      if (options?.fileTypes && options.fileTypes.length > 0) {
        const ext = node.name.split('.').pop()?.toLowerCase();
        if (!ext || !options.fileTypes.includes(ext)) {
          // Skip if doesn't match file type
        } else {
          results.push(node);
        }
      } else {
        results.push(node);
      }
    }

    if (node.children) {
      for (const child of node.children) {
        searchTree(child);
      }
    }
  };

  searchTree(treeResult.data.tree);

  return {
    success: true,
    data: {
      results,
      total: results.length,
    },
  };
}
