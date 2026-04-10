#!/usr/bin/env node
/**
 * MCP HTTP Proxy Server
 * Provides HTTP API to MCP servers for AI providers that don't support MCP natively
 * 
 * Usage: node mcp-http-proxy.js
 * Port: 6262
 * 
 * API:
 * POST /mcp/execute - Execute MCP method
 * GET /mcp/status - Get running MCP servers
 * POST /mcp/stop - Stop MCP server
 */

const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const PORT = 6262;

// MCP configurations from .nco-workspace
const MCP_CONFIG_PATH = '/mnt/d/NCO-Dashboard/.nco-workspace/mcp-config.json';

// Active MCP connections
const mcpConnections = new Map();

// Parse JSON body
async function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

// Get MCP config
function getMCPConfig() {
  try {
    const data = fs.readFileSync(MCP_CONFIG_PATH, 'utf8');
    return JSON.parse(data);
  } catch (e) {
    console.error('Failed to read MCP config:', e);
    return { mcps: [] };
  }
}

// Start an MCP server
function startMCPServer(serverName, command) {
  if (mcpConnections.has(serverName)) {
    console.log(`[MCP Proxy] Server ${serverName} already running`);
    return mcpConnections.get(serverName);
  }

  try {
    // Add default paths for filesystem MCP
    let fullCommand = command;
    if (serverName === 'filesystem' && !command.includes('/mnt/')) {
      fullCommand = `${command} /mnt/d/NCO-Dashboard /home/nova`;
    }

    const parts = fullCommand.split(' ');
    const cmd = parts[0];
    const args = parts.slice(1);

    console.log(`[MCP Proxy] Starting: ${serverName} - ${command}`);

    const mcpProcess = spawn(cmd, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      shell: true,
      env: { ...process.env, NODE_NO_WARNINGS: '1' },
    });

    const connection = {
      process: mcpProcess,
      name: serverName,
      startedAt: new Date(),
      requestId: 0,
      pendingRequests: new Map(),
    };

    // Handle stdout (JSON-RPC responses)
    let buffer = '';
    mcpProcess.stdout.on('data', (data) => {
      buffer += data.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (line.trim()) {
          try {
            const response = JSON.parse(line);
            if (response.id !== undefined) {
              const pending = connection.pendingRequests.get(response.id);
              if (pending) {
                clearTimeout(pending.timeout);
                connection.pendingRequests.delete(response.id);
                if (response.error) {
                  pending.reject(new Error(response.error.message || 'MCP error'));
                } else {
                  pending.resolve(response.result);
                }
              }
            }
          } catch (e) {
            // Skip invalid JSON lines
          }
        }
      }
    });

    mcpProcess.stderr.on('data', (data) => {
      console.error(`[MCP ${serverName}] stderr:`, data.toString());
    });

    mcpProcess.on('close', (code) => {
      console.log(`[MCP Proxy] ${serverName} exited with code ${code}`);
      mcpConnections.delete(serverName);
    });

    mcpConnections.set(serverName, connection);
    return connection;
  } catch (error) {
    console.error(`[MCP Proxy] Failed to start ${serverName}:`, error);
    return null;
  }
}

// Send JSON-RPC request to MCP server
async function sendMCPRequest(serverName, method, params = {}) {
  // Find and start MCP if not running
  let connection = mcpConnections.get(serverName);
  
  if (!connection) {
    const config = getMCPConfig();
    const mcpConfig = config.mcps.find(m => m.name === serverName);
    
    if (!mcpConfig || !mcpConfig.command) {
      throw new Error(`MCP server '${serverName}' not found or not configured`);
    }
    
    connection = startMCPServer(serverName, mcpConfig.command);
    if (!connection) {
      throw new Error(`Failed to start MCP server '${serverName}'`);
    }
    
    // Wait for server to initialize
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  return new Promise((resolve, reject) => {
    const id = ++connection.requestId;
    
    const request = {
      jsonrpc: '2.0',
      id,
      method,
      params,
    };

    const timeout = setTimeout(() => {
      connection.pendingRequests.delete(id);
      reject(new Error(`MCP request timeout for ${serverName}.${method}`));
    }, 30000);

    connection.pendingRequests.set(id, { resolve, reject, timeout });
    connection.process.stdin.write(JSON.stringify(request) + '\n');
  });
}

// Stop MCP server
function stopMCPServer(serverName) {
  const connection = mcpConnections.get(serverName);
  if (connection) {
    connection.process.kill();
    mcpConnections.delete(serverName);
    return true;
  }
  return false;
}

// HTTP Server
const server = http.createServer(async (req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  const url = req.url?.split('?')[0] || '';
  res.setHeader('Content-Type', 'application/json');

  try {
    // POST /mcp/execute
    if (req.method === 'POST' && url === '/mcp/execute') {
      const body = await parseBody(req);
      const { server, method, params, caller } = body;

      if (!server || !method) {
        res.statusCode = 400;
        res.end(JSON.stringify({ success: false, error: 'server and method are required' }));
        return;
      }

      console.log(`[MCP Proxy] Execute: ${server}.${method} (caller: ${caller || 'unknown'})`);
      
      const result = await sendMCPRequest(server, method, params || {});
      res.end(JSON.stringify({ success: true, result }));
      return;
    }

    // GET /mcp/status
    if (req.method === 'GET' && url === '/mcp/status') {
      const status = Array.from(mcpConnections.entries()).map(([name, conn]) => ({
        name,
        running: true,
        startedAt: conn.startedAt.toISOString(),
        pendingRequests: conn.pendingRequests.size,
      }));
      res.end(JSON.stringify({ success: true, status }));
      return;
    }

    // POST /mcp/stop
    if (req.method === 'POST' && url === '/mcp/stop') {
      const body = await parseBody(req);
      const { server } = body;
      const stopped = stopMCPServer(server);
      res.end(JSON.stringify({ success: stopped }));
      return;
    }

    // GET /mcp/servers
    if (req.method === 'GET' && url === '/mcp/servers') {
      const config = getMCPConfig();
      res.end(JSON.stringify({ success: true, servers: config.mcps }));
      return;
    }

    // Health check
    if (req.method === 'GET' && url === '/health') {
      res.end(JSON.stringify({ 
        status: 'healthy', 
        service: 'mcp-http-proxy',
        activeConnections: mcpConnections.size 
      }));
      return;
    }

    // 404
    res.statusCode = 404;
    res.end(JSON.stringify({ success: false, error: 'Not found' }));

  } catch (error) {
    console.error('[MCP Proxy] Error:', error);
    res.statusCode = 500;
    res.end(JSON.stringify({ success: false, error: error.message }));
  }
});

server.listen(PORT, () => {
  console.log(`[MCP HTTP Proxy] Running on http://localhost:${PORT}`);
  console.log('Endpoints:');
  console.log('  POST /mcp/execute - Execute MCP method');
  console.log('  GET /mcp/status - Get running MCP servers');
  console.log('  POST /mcp/stop - Stop MCP server');
  console.log('  GET /mcp/servers - List available MCP servers');
  console.log('  GET /health - Health check');
});

// Cleanup on exit
process.on('SIGINT', () => {
  console.log('[MCP Proxy] Shutting down...');
  for (const [name] of mcpConnections) {
    stopMCPServer(name);
  }
  process.exit(0);
});
