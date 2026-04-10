/**
 * Vite LLM Agent Plugin
 * Proxies requests to NCO LLM Agent Service (localhost:6210)
 * Endpoints: /api/llm-agent/*
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';

const LLM_AGENT_URL = 'http://localhost:6270';

async function proxyToLLMAgent(
  req: IncomingMessage,
  res: ServerResponse,
  path: string,
  method: string = 'GET',
  body?: string
): Promise<boolean> {
  try {
    const url = `${LLM_AGENT_URL}${path}`;
    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(body ? { 'Content-Length': Buffer.byteLength(body).toString() } : {})
      },
      body: body || undefined
    });

    const data = await response.text();
    
    res.writeHead(response.status, {
      'Content-Type': response.headers.get('Content-Type') || 'application/json',
      'Access-Control-Allow-Origin': '*'
    });
    res.end(data);
    return true;
  } catch (error) {
    console.error(`[llm-agent-plugin] Proxy error: ${error}`);
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      error: 'LLM Agent Service unavailable',
      message: 'Please ensure LLM Agent is running on port 6210'
    }));
    return false;
  }
}

function getRequestBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => resolve(body));
  });
}

export function llmAgentPlugin(): Plugin {
  return {
    name: 'vite-llm-agent-plugin',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url || '';
        
        // Handle CORS preflight
        if (req.method === 'OPTIONS' && url.startsWith('/api/llm-agent')) {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization'
          });
          res.end();
          return;
        }

        // Proxy /api/llm-agent/* to LLM Agent Service
        if (url.startsWith('/api/llm-agent')) {
          const targetPath = url.replace('/api/llm-agent', '');
          const method = req.method || 'GET';
          
          if (['POST', 'PUT', 'PATCH'].includes(method)) {
            const body = await getRequestBody(req);
            await proxyToLLMAgent(req, res, targetPath || '/', method, body);
          } else {
            await proxyToLLMAgent(req, res, targetPath || '/', method);
          }
          return;
        }

        next();
      });

      console.log('[llm-agent-plugin] LLM Agent proxy enabled: /api/llm-agent/* -> localhost:6210');
    }
  };
}

export default llmAgentPlugin;
