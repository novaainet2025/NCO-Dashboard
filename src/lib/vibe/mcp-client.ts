import { vibeLogger } from '../logger';
/**
 * MCP (Model Context Protocol) Client for OpenVibe Studio
 *
 * Enables NCO to connect with external tools and services through
 * the standardized MCP protocol proposed by Anthropic.
 *
 * Supported integrations:
 * - GitHub API (repository management)
 * - Vercel API (deployment)
 * - PostgreSQL (database operations)
 * - Custom MCP servers
 *
 * Based on Project Prometheus PRD and multi-AI discussion consensus.
 */

export interface MCPServer {
  id: string;
  name: string;
  description: string;
  transport: 'stdio' | 'http' | 'websocket';
  endpoint: string;
  status: 'connected' | 'disconnected' | 'error';
  tools: MCPTool[];
  resources: MCPResource[];
}

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: JSONSchema;
  handler?: (input: Record<string, any>) => Promise<any>;
}

export interface MCPResource {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
}

export interface JSONSchema {
  type: string;
  properties?: Record<string, JSONSchema>;
  required?: string[];
  items?: JSONSchema;
  description?: string;
  enum?: any[];
  default?: any;
}

export interface MCPMessage {
  jsonrpc: '2.0';
  id?: string | number;
  method?: string;
  params?: Record<string, any>;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

export interface MCPClientConfig {
  servers: MCPServerConfig[];
  timeout?: number;
  retryAttempts?: number;
}

export interface MCPServerConfig {
  id: string;
  name: string;
  transport: 'stdio' | 'http' | 'websocket';
  endpoint: string;
  auth?: {
    type: 'bearer' | 'basic' | 'api-key';
    token?: string;
    username?: string;
    password?: string;
    apiKey?: string;
  };
}

/**
 * MCP Client for managing connections to external tool servers
 */
export class MCPClient {
  private servers: Map<string, MCPServer> = new Map();
  private connections: Map<string, WebSocket | null> = new Map();
  private messageQueue: Map<string, Map<string, {
    resolve: (value: any) => void;
    reject: (error: Error) => void;
  }>> = new Map();
  private messageIdCounter = 0;
  private config: MCPClientConfig;

  constructor(config: MCPClientConfig) {
    this.config = config;
    this.initializeServers();
  }

  /**
   * Initialize configured servers
   */
  private initializeServers() {
    for (const serverConfig of this.config.servers) {
      const server: MCPServer = {
        id: serverConfig.id,
        name: serverConfig.name,
        description: '',
        transport: serverConfig.transport,
        endpoint: serverConfig.endpoint,
        status: 'disconnected',
        tools: [],
        resources: []
      };
      this.servers.set(server.id, server);
    }
  }

  /**
   * Connect to a specific MCP server
   */
  async connect(serverId: string): Promise<void> {
    const server = this.servers.get(serverId);
    if (!server) {
      throw new Error(`Server not found: ${serverId}`);
    }

    const config = this.config.servers.find(s => s.id === serverId);
    if (!config) {
      throw new Error(`Server config not found: ${serverId}`);
    }

    try {
      switch (server.transport) {
        case 'websocket':
          await this.connectWebSocket(server, config);
          break;
        case 'http':
          await this.connectHttp(server, config);
          break;
        case 'stdio':
          // stdio transport not supported in browser
          throw new Error('stdio transport is not supported in browser environment');
      }

      // Fetch server capabilities
      await this.discoverCapabilities(serverId);

      server.status = 'connected';

    } catch (error) {
      server.status = 'error';
      throw error;
    }
  }

  /**
   * Connect via WebSocket
   */
  private async connectWebSocket(server: MCPServer, config: MCPServerConfig): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(config.endpoint);

      ws.onopen = () => {
        this.connections.set(server.id, ws);
        this.messageQueue.set(server.id, new Map());
        resolve();
      };

      ws.onerror = (error) => {
        reject(new Error(`WebSocket connection failed: ${error}`));
      };

      ws.onmessage = (event) => {
        this.handleMessage(server.id, event.data);
      };

      ws.onclose = () => {
        server.status = 'disconnected';
        this.connections.set(server.id, null);
      };
    });
  }

  /**
   * Connect via HTTP (stateless)
   */
  private async connectHttp(server: MCPServer, config: MCPServerConfig): Promise<void> {
    // For HTTP transport, we just verify the endpoint is reachable
    const response = await fetch(config.endpoint, {
      method: 'POST',
      headers: this.getAuthHeaders(config),
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: this.generateMessageId(),
        method: 'ping'
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP connection failed: ${response.status}`);
    }
  }

  /**
   * Get authentication headers for a server
   */
  private getAuthHeaders(config: MCPServerConfig): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (config.auth) {
      switch (config.auth.type) {
        case 'bearer':
          headers['Authorization'] = `Bearer ${config.auth.token}`;
          break;
        case 'basic':
          const credentials = btoa(`${config.auth.username}:${config.auth.password}`);
          headers['Authorization'] = `Basic ${credentials}`;
          break;
        case 'api-key':
          headers['X-API-Key'] = config.auth.apiKey || '';
          break;
      }
    }

    return headers;
  }

  /**
   * Handle incoming message from server
   */
  private handleMessage(serverId: string, data: string) {
    try {
      const message: MCPMessage = JSON.parse(data);
      const queue = this.messageQueue.get(serverId);

      if (message.id && queue) {
        const pending = queue.get(String(message.id));
        if (pending) {
          if (message.error) {
            pending.reject(new Error(message.error.message));
          } else {
            pending.resolve(message.result);
          }
          queue.delete(String(message.id));
        }
      }
    } catch (error) {
      vibeLogger.error('Failed to parse MCP message:', error);
    }
  }

  /**
   * Send a message to an MCP server
   */
  async sendMessage(serverId: string, method: string, params?: Record<string, any>): Promise<any> {
    const server = this.servers.get(serverId);
    if (!server || server.status !== 'connected') {
      throw new Error(`Server not connected: ${serverId}`);
    }

    const config = this.config.servers.find(s => s.id === serverId);
    if (!config) {
      throw new Error(`Server config not found: ${serverId}`);
    }

    const messageId = this.generateMessageId();
    const message: MCPMessage = {
      jsonrpc: '2.0',
      id: messageId,
      method,
      params
    };

    switch (server.transport) {
      case 'websocket':
        return this.sendWebSocketMessage(serverId, message);
      case 'http':
        return this.sendHttpMessage(config, message);
      default:
        throw new Error(`Unsupported transport: ${server.transport}`);
    }
  }

  /**
   * Send message via WebSocket
   */
  private sendWebSocketMessage(serverId: string, message: MCPMessage): Promise<any> {
    return new Promise((resolve, reject) => {
      const ws = this.connections.get(serverId);
      const queue = this.messageQueue.get(serverId);

      if (!ws || !queue) {
        reject(new Error('WebSocket not connected'));
        return;
      }

      queue.set(String(message.id), { resolve, reject });
      ws.send(JSON.stringify(message));

      // Timeout
      setTimeout(() => {
        if (queue.has(String(message.id))) {
          queue.delete(String(message.id));
          reject(new Error('Request timeout'));
        }
      }, this.config.timeout || 30000);
    });
  }

  /**
   * Send message via HTTP
   */
  private async sendHttpMessage(config: MCPServerConfig, message: MCPMessage): Promise<any> {
    const response = await fetch(config.endpoint, {
      method: 'POST',
      headers: this.getAuthHeaders(config),
      body: JSON.stringify(message)
    });

    if (!response.ok) {
      throw new Error(`HTTP request failed: ${response.status}`);
    }

    const result: MCPMessage = await response.json();

    if (result.error) {
      throw new Error(result.error.message);
    }

    return result.result;
  }

  /**
   * Discover server capabilities (tools and resources)
   */
  private async discoverCapabilities(serverId: string): Promise<void> {
    const server = this.servers.get(serverId);
    if (!server) return;

    try {
      // List tools
      const toolsResult = await this.sendMessage(serverId, 'tools/list');
      server.tools = toolsResult.tools || [];

      // List resources
      const resourcesResult = await this.sendMessage(serverId, 'resources/list');
      server.resources = resourcesResult.resources || [];

    } catch (error) {
      vibeLogger.warn(`Failed to discover capabilities for ${serverId}:`, error);
    }
  }

  /**
   * Call a tool on an MCP server
   */
  async callTool(serverId: string, toolName: string, args: Record<string, any>): Promise<any> {
    return this.sendMessage(serverId, 'tools/call', {
      name: toolName,
      arguments: args
    });
  }

  /**
   * Read a resource from an MCP server
   */
  async readResource(serverId: string, uri: string): Promise<any> {
    return this.sendMessage(serverId, 'resources/read', { uri });
  }

  /**
   * Get all connected servers
   */
  getServers(): MCPServer[] {
    return Array.from(this.servers.values());
  }

  /**
   * Get a specific server
   */
  getServer(serverId: string): MCPServer | undefined {
    return this.servers.get(serverId);
  }

  /**
   * Disconnect from a server
   */
  disconnect(serverId: string): void {
    const ws = this.connections.get(serverId);
    if (ws) {
      ws.close();
    }

    const server = this.servers.get(serverId);
    if (server) {
      server.status = 'disconnected';
    }
  }

  /**
   * Disconnect from all servers
   */
  disconnectAll(): void {
    for (const serverId of this.servers.keys()) {
      this.disconnect(serverId);
    }
  }

  /**
   * Generate unique message ID
   */
  private generateMessageId(): string {
    return `msg_${Date.now()}_${++this.messageIdCounter}`;
  }
}

/**
 * Pre-configured MCP server factories
 */
export const MCPServers = {
  /**
   * GitHub MCP Server configuration
   */
  github(token: string): MCPServerConfig {
    return {
      id: 'github',
      name: 'GitHub',
      transport: 'http',
      endpoint: 'https://api.github.com/graphql', // Or use official MCP server
      auth: {
        type: 'bearer',
        token
      }
    };
  },

  /**
   * Vercel MCP Server configuration
   */
  vercel(token: string): MCPServerConfig {
    return {
      id: 'vercel',
      name: 'Vercel',
      transport: 'http',
      endpoint: 'https://api.vercel.com/v1',
      auth: {
        type: 'bearer',
        token
      }
    };
  },

  /**
   * PostgreSQL MCP Server configuration (requires MCP server running)
   */
  postgres(host: string, port: number = 5432): MCPServerConfig {
    return {
      id: 'postgres',
      name: 'PostgreSQL',
      transport: 'websocket',
      endpoint: `ws://${host}:${port}/mcp`
    };
  },

  /**
   * Custom MCP Server configuration
   */
  custom(id: string, name: string, endpoint: string, transport: 'http' | 'websocket' = 'http'): MCPServerConfig {
    return {
      id,
      name,
      transport,
      endpoint
    };
  }
};

/**
 * Built-in tools that NCO can use directly
 */
export const BuiltInTools: MCPTool[] = [
  {
    name: 'read_file',
    description: 'Read the contents of a file',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File path to read' }
      },
      required: ['path']
    }
  },
  {
    name: 'write_file',
    description: 'Write content to a file (creates or overwrites)',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File path to write' },
        content: { type: 'string', description: 'Content to write' }
      },
      required: ['path', 'content']
    }
  },
  {
    name: 'edit_file_diff',
    description: 'Apply surgical edits using search-replace blocks',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'File path to edit' },
        search: { type: 'string', description: 'Text to search for' },
        replace: { type: 'string', description: 'Text to replace with' }
      },
      required: ['path', 'search', 'replace']
    }
  },
  {
    name: 'exec_command',
    description: 'Execute a shell command',
    inputSchema: {
      type: 'object',
      properties: {
        cmd: { type: 'string', description: 'Command to execute' },
        cwd: { type: 'string', description: 'Working directory' }
      },
      required: ['cmd']
    }
  },
  {
    name: 'list_dir',
    description: 'List directory contents',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Directory path' }
      },
      required: ['path']
    }
  },
  {
    name: 'search_files',
    description: 'Search for files matching a pattern',
    inputSchema: {
      type: 'object',
      properties: {
        pattern: { type: 'string', description: 'Search pattern (glob or regex)' },
        path: { type: 'string', description: 'Directory to search in' }
      },
      required: ['pattern']
    }
  }
];

/**
 * Create default MCP client with common servers
 */
export function createDefaultMCPClient(config?: Partial<MCPClientConfig>): MCPClient {
  return new MCPClient({
    servers: config?.servers || [],
    timeout: config?.timeout || 30000,
    retryAttempts: config?.retryAttempts || 3
  });
}

export default MCPClient;
