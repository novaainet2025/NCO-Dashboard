/**
 * Vite SSH Plugin
 * SSH 원격 프로젝트 연결 및 관리 API
 *
 * Features:
 * - POST /api/ssh/connect - SSH 연결
 * - POST /api/ssh/disconnect - SSH 연결 해제
 * - GET /api/ssh/connections - 활성 연결 목록
 * - POST /api/ssh/test - 연결 테스트
 * - POST /api/ssh/exec - 명령 실행
 * - POST /api/ssh/sftp/* - SFTP 작업
 * - GET/POST /api/ssh/projects - 원격 프로젝트 관리
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import type { SFTPWrapper } from 'ssh2';
import { Client } from 'ssh2';
import * as fs from 'fs';
import * as path from 'path';
import { parseBody as parseBodyUtil } from './vite-plugin-utils';

interface SSHConnectionConfig {
  id?: string;
  name: string;
  host: string;
  port: number;
  username: string;
  authType: 'password' | 'privateKey' | 'agent';
  password?: string;
  privateKey?: string;
  passphrase?: string;
}

interface ActiveConnection {
  id: string;
  config: SSHConnectionConfig;
  client: Client;
  sftp?: SFTPWrapper;
  status: 'connected' | 'error';
  connectedAt: number;
}

interface RemoteProject {
  id: string;
  connectionId: string;
  name: string;
  remotePath: string;
  localPath?: string;
  description?: string;
  lastSynced?: number;
  status: 'idle' | 'syncing' | 'error';
}

// Request body interfaces
interface ExecRequestBody {
  connectionId: string;
  command: string;
  cwd?: string;
}

interface SFTPPathRequestBody {
  connectionId: string;
  path: string;
}

interface SFTPRemotePathRequestBody {
  connectionId: string;
  remotePath: string;
}

interface SFTPWriteRequestBody {
  connectionId: string;
  remotePath: string;
  content: string;
}

interface SFTPRenameRequestBody {
  connectionId: string;
  oldPath: string;
  newPath: string;
}

interface CreateProjectRequestBody {
  connectionId: string;
  name: string;
  remotePath: string;
  localPath?: string;
  description?: string;
}

// Storage paths
const SSH_CONFIG_PATH = path.join(process.cwd(), '.nco-workspace', 'ssh-connections.json');
const PROJECTS_CONFIG_PATH = path.join(process.cwd(), '.nco-workspace', 'remote-projects.json');

// Active connections map
const activeConnections = new Map<string, ActiveConnection>();

// Parse body utility
const parseBody = parseBodyUtil;

// Generate unique ID
function generateId(): string {
  return `ssh-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Ensure config directory exists
function ensureConfigDir(): void {
  const dir = path.dirname(SSH_CONFIG_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Load saved connections
function loadSavedConnections(): SSHConnectionConfig[] {
  try {
    if (fs.existsSync(SSH_CONFIG_PATH)) {
      const data = fs.readFileSync(SSH_CONFIG_PATH, 'utf-8');
      const config = JSON.parse(data);
      return config.connections || [];
    }
  } catch (error) {
    console.error('[SSH Plugin] Error loading connections:', error);
  }
  return [];
}

// Save connections
function saveConnections(connections: SSHConnectionConfig[]): void {
  try {
    ensureConfigDir();
    // Remove sensitive data before saving
    const sanitized = connections.map(c => ({
      ...c,
      password: undefined,
      privateKey: c.privateKey ? '[REDACTED]' : undefined,
    }));
    fs.writeFileSync(SSH_CONFIG_PATH, JSON.stringify({ connections: sanitized }, null, 2));
  } catch (error) {
    console.error('[SSH Plugin] Error saving connections:', error);
  }
}

// Load remote projects
function loadProjects(): RemoteProject[] {
  try {
    if (fs.existsSync(PROJECTS_CONFIG_PATH)) {
      const data = fs.readFileSync(PROJECTS_CONFIG_PATH, 'utf-8');
      const config = JSON.parse(data);
      return config.projects || [];
    }
  } catch (error) {
    console.error('[SSH Plugin] Error loading projects:', error);
  }
  return [];
}

// Save remote projects
function saveProjects(projects: RemoteProject[]): void {
  try {
    ensureConfigDir();
    fs.writeFileSync(PROJECTS_CONFIG_PATH, JSON.stringify({ projects }, null, 2));
  } catch (error) {
    console.error('[SSH Plugin] Error saving projects:', error);
  }
}

// Create SSH connection
async function createConnection(config: SSHConnectionConfig): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = new Client();
    const connectionId = generateId();

    const connectConfig: any = {
      host: config.host,
      port: config.port || 22,
      username: config.username,
      readyTimeout: 10000,
      keepaliveInterval: 30000,
    };

    if (config.authType === 'password') {
      connectConfig.password = config.password;
    } else if (config.authType === 'privateKey') {
      connectConfig.privateKey = config.privateKey;
      if (config.passphrase) {
        connectConfig.passphrase = config.passphrase;
      }
    } else if (config.authType === 'agent') {
      connectConfig.agent = process.env.SSH_AUTH_SOCK;
    }

    client.on('ready', () => {
      console.log(`[SSH Plugin] Connected to ${config.host}`);

      activeConnections.set(connectionId, {
        id: connectionId,
        config,
        client,
        status: 'connected',
        connectedAt: Date.now(),
      });

      resolve(connectionId);
    });

    client.on('error', (err) => {
      console.error(`[SSH Plugin] Connection error:`, err.message);
      activeConnections.delete(connectionId);
      reject(new Error(err.message));
    });

    client.on('close', () => {
      console.log(`[SSH Plugin] Connection closed: ${connectionId}`);
      activeConnections.delete(connectionId);
    });

    client.connect(connectConfig);
  });
}

// Get SFTP client
async function getSFTP(connectionId: string): Promise<SFTPWrapper> {
  const connection = activeConnections.get(connectionId);
  if (!connection) {
    throw new Error('Connection not found');
  }

  if (connection.sftp) {
    return connection.sftp;
  }

  return new Promise((resolve, reject) => {
    connection.client.sftp((err, sftp) => {
      if (err) {
        reject(err);
        return;
      }
      connection.sftp = sftp;
      resolve(sftp);
    });
  });
}

// Execute command
async function execCommand(
  connectionId: string,
  command: string,
  options?: { cwd?: string }
): Promise<{ stdout: string; stderr: string; code: number }> {
  const connection = activeConnections.get(connectionId);
  if (!connection) {
    throw new Error('Connection not found');
  }

  return new Promise((resolve, reject) => {
    const fullCommand = options?.cwd ? `cd ${options.cwd} && ${command}` : command;

    connection.client.exec(fullCommand, (err, stream) => {
      if (err) {
        reject(err);
        return;
      }

      let stdout = '';
      let stderr = '';

      stream.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      stream.stderr.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      stream.on('close', (code: number) => {
        resolve({ stdout, stderr, code });
      });
    });
  });
}

export function sshPlugin(): Plugin {
  return {
    name: 'vite-ssh-plugin',

    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url || '';

        // POST /api/ssh/connect - Create SSH connection
        if (req.method === 'POST' && url === '/api/ssh/connect') {
          try {
            const body = await parseBody(req);
            const config = body.config as SSHConnectionConfig;

            if (!config.host || !config.username) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Host and username required' }));
              return;
            }

            const connectionId = await createConnection(config);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, connectionId }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // POST /api/ssh/disconnect - Disconnect SSH
        if (req.method === 'POST' && url === '/api/ssh/disconnect') {
          try {
            const body = await parseBody(req);
            const connectionId = body.connectionId as string;

            const connection = activeConnections.get(connectionId);
            if (connection) {
              connection.client.end();
              activeConnections.delete(connectionId);
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // GET /api/ssh/connections - List active connections
        if (req.method === 'GET' && url === '/api/ssh/connections') {
          const connections = Array.from(activeConnections.values()).map(c => ({
            id: c.id,
            config: {
              name: c.config.name,
              host: c.config.host,
              port: c.config.port,
              username: c.config.username,
              authType: c.config.authType,
            },
            status: c.status,
            connectedAt: c.connectedAt,
          }));

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ connections }));
          return;
        }

        // POST /api/ssh/test - Test connection
        if (req.method === 'POST' && url === '/api/ssh/test') {
          try {
            const body = await parseBody(req);
            const config = body.config as SSHConnectionConfig;

            const connectionId = await createConnection(config);
            const connection = activeConnections.get(connectionId);
            if (connection) {
              connection.client.end();
              activeConnections.delete(connectionId);
            }

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (error: any) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // POST /api/ssh/exec - Execute command
        if (req.method === 'POST' && url === '/api/ssh/exec') {
          try {
            const body = await parseBody(req) as ExecRequestBody;
            const { connectionId, command, cwd } = body;

            const result = await execCommand(connectionId, command, { cwd });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, result }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // POST /api/ssh/sftp/list - List directory
        if (req.method === 'POST' && url === '/api/ssh/sftp/list') {
          try {
            const body = await parseBody(req) as SFTPPathRequestBody;
            const { connectionId, path: dirPath } = body;

            const sftp = await getSFTP(connectionId);

            const files = await new Promise<any[]>((resolve, reject) => {
              sftp.readdir(dirPath, (err, list) => {
                if (err) reject(err);
                else resolve(list.map(item => ({
                  filename: item.filename,
                  longname: item.longname,
                  attrs: item.attrs,
                  isDirectory: (item.attrs.mode & 0o40000) !== 0,
                  isFile: (item.attrs.mode & 0o100000) !== 0,
                  isSymbolicLink: (item.attrs.mode & 0o120000) !== 0,
                })));
              });
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, files }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // POST /api/ssh/sftp/read - Read file
        if (req.method === 'POST' && url === '/api/ssh/sftp/read') {
          try {
            const body = await parseBody(req) as SFTPRemotePathRequestBody;
            const { connectionId, remotePath } = body;

            const sftp = await getSFTP(connectionId);

            const content = await new Promise<string>((resolve, reject) => {
              let data = '';
              const stream = sftp.createReadStream(remotePath, { encoding: 'utf8' });
              stream.on('data', (chunk: string) => { data += chunk; });
              stream.on('end', () => resolve(data));
              stream.on('error', reject);
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, content }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // POST /api/ssh/sftp/write - Write file
        if (req.method === 'POST' && url === '/api/ssh/sftp/write') {
          try {
            const body = await parseBody(req) as SFTPWriteRequestBody;
            const { connectionId, remotePath, content } = body;

            const sftp = await getSFTP(connectionId);

            await new Promise<void>((resolve, reject) => {
              const stream = sftp.createWriteStream(remotePath);
              stream.on('close', () => resolve());
              stream.on('error', reject);
              stream.end(content);
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // POST /api/ssh/sftp/mkdir - Create directory
        if (req.method === 'POST' && url === '/api/ssh/sftp/mkdir') {
          try {
            const body = await parseBody(req) as SFTPRemotePathRequestBody;
            const { connectionId, remotePath } = body;

            const sftp = await getSFTP(connectionId);

            await new Promise<void>((resolve, reject) => {
              sftp.mkdir(remotePath, (err) => {
                if (err) reject(err);
                else resolve();
              });
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // POST /api/ssh/sftp/delete - Delete file/directory
        if (req.method === 'POST' && url === '/api/ssh/sftp/delete') {
          try {
            const body = await parseBody(req) as SFTPRemotePathRequestBody;
            const { connectionId, remotePath } = body;

            const sftp = await getSFTP(connectionId);

            await new Promise<void>((resolve, reject) => {
              sftp.unlink(remotePath, (err) => {
                if (err) {
                  // Try rmdir if unlink fails
                  sftp.rmdir(remotePath, (err2) => {
                    if (err2) reject(err2);
                    else resolve();
                  });
                } else {
                  resolve();
                }
              });
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // POST /api/ssh/sftp/rename - Rename file/directory
        if (req.method === 'POST' && url === '/api/ssh/sftp/rename') {
          try {
            const body = await parseBody(req) as SFTPRenameRequestBody;
            const { connectionId, oldPath, newPath } = body;

            const sftp = await getSFTP(connectionId);

            await new Promise<void>((resolve, reject) => {
              sftp.rename(oldPath, newPath, (err) => {
                if (err) reject(err);
                else resolve();
              });
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // GET /api/ssh/projects - List remote projects
        if (req.method === 'GET' && url === '/api/ssh/projects') {
          const projects = loadProjects();
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ projects }));
          return;
        }

        // POST /api/ssh/projects - Create remote project
        if (req.method === 'POST' && url === '/api/ssh/projects') {
          try {
            const body = await parseBody(req) as CreateProjectRequestBody;
            const { connectionId, name, remotePath, localPath, description } = body;

            const project: RemoteProject = {
              id: generateId(),
              connectionId,
              name,
              remotePath,
              localPath,
              description,
              status: 'idle',
            };

            const projects = loadProjects();
            projects.push(project);
            saveProjects(projects);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, project }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // DELETE /api/ssh/projects/:id - Delete remote project
        if (req.method === 'DELETE' && url.startsWith('/api/ssh/projects/')) {
          try {
            const projectId = url.split('/').pop();
            const projects = loadProjects();
            const filtered = projects.filter(p => p.id !== projectId);

            if (filtered.length === projects.length) {
              res.statusCode = 404;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: false, error: 'Project not found' }));
              return;
            }

            saveProjects(filtered);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true }));
          } catch (error: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }

        // Not an SSH endpoint
        next();
      });

      console.log('[SSH Plugin] Initialized');
    },
  };
}

export default sshPlugin;
