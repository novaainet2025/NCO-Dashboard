/**
 * Vite Personas Plugin
 * Provides AI Personas management APIs
 *
 * Features:
 * - GET /api/personas - List all personas
 * - POST /api/personas - Create new persona
 * - PUT /api/personas/:name - Update persona
 * - DELETE /api/personas/:name - Delete persona
 * - GET /api/personas/ai-metadata - List AI metadata
 * - POST /api/personas/ai-metadata - Create AI metadata
 * - PUT /api/personas/ai-metadata/:ai - Update AI metadata
 * - DELETE /api/personas/ai-metadata/:ai - Delete AI metadata
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';

interface Persona {
  name: string;
  ai: string;
  prompt: string;
  inherits?: string;
  tags?: string[];
}

interface AIPersonaMetadata {
  name: string;
  ai: string;
  role: string;
  icon: string;
  color: string;
  accentColor: string;
  characteristics: {
    primary: string;
    secondary: string;
    speed: string;
    strength: string;
    personality: string;
  };
  priorities: {
    '1': string;
    '2': string;
    '3': string;
  };
  description: string;
  tags: string[];
}

// Data file paths
const DATA_DIR = path.join(process.cwd(), '.nco-workspace', 'data');
const PERSONAS_FILE = path.join(DATA_DIR, 'personas.json');
const AI_METADATA_FILE = path.join(DATA_DIR, 'ai-personas-metadata.json');

// Ensure data directory exists
function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// Load personas from file
function loadPersonas(): Persona[] {
  ensureDataDir();
  try {
    if (fs.existsSync(PERSONAS_FILE)) {
      const data = JSON.parse(fs.readFileSync(PERSONAS_FILE, 'utf-8'));
      return data.personas || [];
    }
  } catch (err) {
    console.error('Error loading personas:', err);
  }
  return getDefaultPersonas();
}

// Save personas to file
function savePersonas(personas: Persona[]): void {
  ensureDataDir();
  fs.writeFileSync(PERSONAS_FILE, JSON.stringify({ personas }, null, 2));
}

// Load AI metadata from file
function loadAIMetadata(): Record<string, AIPersonaMetadata> {
  ensureDataDir();
  try {
    if (fs.existsSync(AI_METADATA_FILE)) {
      const data = JSON.parse(fs.readFileSync(AI_METADATA_FILE, 'utf-8'));
      return data.personas || data;
    }
  } catch (err) {
    console.error('Error loading AI metadata:', err);
  }
  return getDefaultAIMetadata();
}

// Save AI metadata to file
function saveAIMetadata(metadata: Record<string, AIPersonaMetadata>): void {
  ensureDataDir();
  fs.writeFileSync(AI_METADATA_FILE, JSON.stringify({ personas: metadata }, null, 2));
}

// Default personas
function getDefaultPersonas(): Persona[] {
  return [
    {
      name: 'Code Reviewer',
      ai: 'claude-code',
      prompt: 'You are a meticulous code reviewer. Focus on code quality, best practices, and potential bugs.',
      tags: ['review', 'quality'],
    },
    {
      name: 'Documentation Writer',
      ai: 'gemini',
      prompt: 'You are a technical documentation writer. Create clear, concise, and comprehensive documentation.',
      tags: ['docs', 'writing'],
    },
    {
      name: 'Performance Optimizer',
      ai: 'codex',
      prompt: 'You are a performance optimization expert. Analyze code for bottlenecks and suggest improvements.',
      tags: ['performance', 'optimization'],
    },
  ];
}

// Default AI metadata
function getDefaultAIMetadata(): Record<string, AIPersonaMetadata> {
  return {
    'gemini': {
      name: 'Gemini',
      ai: 'gemini',
      role: 'General Purpose AI',
      icon: '🌟',
      color: '#4285F4',
      accentColor: '#1A73E8',
      characteristics: {
        primary: 'Multimodal Understanding',
        secondary: 'Fast Response',
        speed: 'Very Fast',
        strength: 'Versatility',
        personality: 'Analytical',
      },
      priorities: {
        '1': 'Accuracy',
        '2': 'Speed',
        '3': 'Comprehensiveness',
      },
      description: 'Google\'s multimodal AI model with strong reasoning capabilities.',
      tags: ['google', 'multimodal', 'fast'],
    },
    'claude-code': {
      name: 'Claude Code',
      ai: 'claude-code',
      role: 'Code Assistant',
      icon: '🧠',
      color: '#D97706',
      accentColor: '#B45309',
      characteristics: {
        primary: 'Code Generation',
        secondary: 'Detailed Analysis',
        speed: 'Moderate',
        strength: 'Code Quality',
        personality: 'Thoughtful',
      },
      priorities: {
        '1': 'Code Quality',
        '2': 'Best Practices',
        '3': 'Documentation',
      },
      description: 'Anthropic\'s Claude specialized for coding tasks.',
      tags: ['anthropic', 'coding', 'quality'],
    },
    'codex': {
      name: 'Codex',
      ai: 'codex',
      role: 'Code Specialist',
      icon: '💻',
      color: '#10B981',
      accentColor: '#059669',
      characteristics: {
        primary: 'Code Completion',
        secondary: 'API Integration',
        speed: 'Fast',
        strength: 'Programming',
        personality: 'Technical',
      },
      priorities: {
        '1': 'Functionality',
        '2': 'Efficiency',
        '3': 'Readability',
      },
      description: 'OpenAI\'s Codex model for code generation and completion.',
      tags: ['openai', 'coding', 'completion'],
    },
    'ollama': {
      name: 'Ollama',
      ai: 'ollama',
      role: 'Local AI',
      icon: '🦙',
      color: '#8B5CF6',
      accentColor: '#7C3AED',
      characteristics: {
        primary: 'Privacy',
        secondary: 'Customizable',
        speed: 'Variable',
        strength: 'Local Execution',
        personality: 'Flexible',
      },
      priorities: {
        '1': 'Privacy',
        '2': 'Customization',
        '3': 'Offline Access',
      },
      description: 'Run LLMs locally with full privacy and customization.',
      tags: ['local', 'privacy', 'customizable'],
    },
    'copilot': {
      name: 'GitHub Copilot',
      ai: 'copilot',
      role: 'Pair Programmer',
      icon: '🤖',
      color: '#6366F1',
      accentColor: '#4F46E5',
      characteristics: {
        primary: 'Code Suggestions',
        secondary: 'Context Awareness',
        speed: 'Very Fast',
        strength: 'IDE Integration',
        personality: 'Helpful',
      },
      priorities: {
        '1': 'Productivity',
        '2': 'Code Suggestions',
        '3': 'Integration',
      },
      description: 'GitHub\'s AI pair programmer powered by OpenAI.',
      tags: ['github', 'ide', 'suggestions'],
    },
    'cursor-agent': {
      name: 'Cursor Agent',
      ai: 'cursor-agent',
      role: 'IDE Assistant',
      icon: '✨',
      color: '#EC4899',
      accentColor: '#DB2777',
      characteristics: {
        primary: 'Code Editing',
        secondary: 'File Operations',
        speed: 'Fast',
        strength: 'IDE Features',
        personality: 'Efficient',
      },
      priorities: {
        '1': 'Editing Speed',
        '2': 'Accuracy',
        '3': 'Context',
      },
      description: 'Cursor\'s AI agent for intelligent code editing.',
      tags: ['cursor', 'editing', 'ide'],
    },
    'gemini-api': {
      name: 'Gemini API',
      ai: 'gemini-api',
      role: 'API Integration',
      icon: '💎',
      color: '#1E88E5',
      accentColor: '#1565C0',
      characteristics: {
        primary: 'API Access',
        secondary: 'Programmatic Control',
        speed: 'Very Fast',
        strength: 'Flexibility',
        personality: 'Precise',
      },
      priorities: {
        '1': 'API Reliability',
        '2': 'Response Speed',
        '3': 'Token Efficiency',
      },
      description: 'Direct API access to Google Gemini models for programmatic integration.',
      tags: ['google', 'api', 'direct'],
    },
    'aider': {
      name: 'Aider',
      ai: 'aider',
      role: 'Code Editor',
      icon: '🔧',
      color: '#00BCD4',
      accentColor: '#0097A7',
      characteristics: {
        primary: 'Git-aware Editing',
        secondary: 'Multi-file Changes',
        speed: 'Moderate',
        strength: 'Precision Editing',
        personality: 'Methodical',
      },
      priorities: {
        '1': 'Code Accuracy',
        '2': 'Git Integration',
        '3': 'Context Awareness',
      },
      description: 'AI pair programming tool that makes changes directly to your codebase with git integration.',
      tags: ['editing', 'git', 'pair-programming'],
    },
    'opencode': {
      name: 'OpenCode',
      ai: 'opencode',
      role: 'Universal Gateway',
      icon: '🌐',
      color: '#FF5722',
      accentColor: '#E64A19',
      characteristics: {
        primary: 'Multi-Provider Access',
        secondary: '75+ LLM Support',
        speed: 'Variable',
        strength: 'Flexibility',
        personality: 'Adaptive',
      },
      priorities: {
        '1': 'Provider Coverage',
        '2': 'Cost Optimization',
        '3': 'Fallback Support',
      },
      description: 'Universal AI gateway providing access to 75+ LLM providers with automatic fallback.',
      tags: ['multi-provider', 'gateway', 'universal'],
    },
  };
}

// Parse request body
async function parseBody(req: any): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

// Send JSON response
function sendJson(res: any, data: any, status = 200): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

// Send error response
function sendError(res: any, message: string, status = 400): void {
  sendJson(res, { success: false, error: message }, status);
}

export function vitePersonasPlugin(): Plugin {
  return {
    name: 'vite-personas-plugin',
    configureServer(server: ViteDevServer) {
      // GET /api/personas - List all personas
      server.middlewares.use('/api/personas', async (req, res, next) => {
        // Skip if URL has more path segments (handled by other handlers)
        const urlPath = req.url?.split('?')[0] || '';
        if (urlPath.length > 1 && !urlPath.startsWith('/ai-metadata')) {
          // This is /api/personas/:name - handle below
          return next();
        }

        if (req.method === 'GET' && (urlPath === '' || urlPath === '/')) {
          try {
            const personas = loadPersonas();
            sendJson(res, { success: true, personas });
          } catch (err) {
            sendError(res, 'Failed to load personas', 500);
          }
          return;
        }

        if (req.method === 'POST' && (urlPath === '' || urlPath === '/')) {
          try {
            const body = await parseBody(req);
            if (!body.name || !body.ai || !body.prompt) {
              sendError(res, 'Name, AI, and prompt are required');
              return;
            }

            const personas = loadPersonas();
            const existing = personas.find((p) => p.name === body.name);
            if (existing) {
              sendError(res, 'Persona with this name already exists');
              return;
            }

            const newPersona: Persona = {
              name: body.name,
              ai: body.ai,
              prompt: body.prompt,
              inherits: body.inherits,
              tags: body.tags || [],
            };

            personas.push(newPersona);
            savePersonas(personas);
            sendJson(res, { success: true, persona: newPersona }, 201);
          } catch (err) {
            sendError(res, 'Failed to create persona', 500);
          }
          return;
        }

        next();
      });

      // PUT/DELETE /api/personas/:name
      server.middlewares.use('/api/personas', async (req, res, next) => {
        const urlPath = req.url?.split('?')[0] || '';

        // Skip ai-metadata routes
        if (urlPath.startsWith('/ai-metadata')) {
          return next();
        }

        // Extract name from URL (e.g., /some-name -> some-name)
        const name = decodeURIComponent(urlPath.slice(1));
        if (!name) {
          return next();
        }

        if (req.method === 'PUT') {
          try {
            const body = await parseBody(req);
            const personas = loadPersonas();
            const index = personas.findIndex((p) => p.name === name);

            if (index === -1) {
              sendError(res, 'Persona not found', 404);
              return;
            }

            personas[index] = {
              ...personas[index],
              ...body,
              name, // Keep original name
            };

            savePersonas(personas);
            sendJson(res, { success: true, persona: personas[index] });
          } catch (err) {
            sendError(res, 'Failed to update persona', 500);
          }
          return;
        }

        if (req.method === 'DELETE') {
          try {
            const personas = loadPersonas();
            const index = personas.findIndex((p) => p.name === name);

            if (index === -1) {
              sendError(res, 'Persona not found', 404);
              return;
            }

            personas.splice(index, 1);
            savePersonas(personas);
            sendJson(res, { success: true, message: 'Persona deleted' });
          } catch (err) {
            sendError(res, 'Failed to delete persona', 500);
          }
          return;
        }

        next();
      });

      // GET /api/personas/ai-metadata - List AI metadata
      server.middlewares.use('/api/personas/ai-metadata', async (req, res, next) => {
        const urlPath = req.url?.split('?')[0] || '';

        if (req.method === 'GET' && (urlPath === '' || urlPath === '/')) {
          try {
            const metadata = loadAIMetadata();
            sendJson(res, { success: true, personas: metadata });
          } catch (err) {
            sendError(res, 'Failed to load AI metadata', 500);
          }
          return;
        }

        if (req.method === 'POST' && (urlPath === '' || urlPath === '/')) {
          try {
            const body = await parseBody(req);
            if (!body.ai || !body.name || !body.role) {
              sendError(res, 'AI ID, name, and role are required');
              return;
            }

            const metadata = loadAIMetadata();
            if (metadata[body.ai]) {
              sendError(res, 'AI metadata with this ID already exists');
              return;
            }

            const newMetadata: AIPersonaMetadata = {
              name: body.name,
              ai: body.ai,
              role: body.role,
              icon: body.icon || '🤖',
              color: body.color || '#6366F1',
              accentColor: body.accentColor || '#4F46E5',
              characteristics: body.characteristics || {
                primary: '',
                secondary: '',
                speed: '',
                strength: '',
                personality: '',
              },
              priorities: body.priorities || { '1': '', '2': '', '3': '' },
              description: body.description || '',
              tags: body.tags || [],
            };

            metadata[body.ai] = newMetadata;
            saveAIMetadata(metadata);
            sendJson(res, { success: true, persona: newMetadata }, 201);
          } catch (err) {
            sendError(res, 'Failed to create AI metadata', 500);
          }
          return;
        }

        // Handle :ai parameter
        const aiId = decodeURIComponent(urlPath.slice(1));
        if (!aiId) {
          return next();
        }

        if (req.method === 'PUT') {
          try {
            const body = await parseBody(req);
            const metadata = loadAIMetadata();

            if (!metadata[aiId]) {
              sendError(res, 'AI metadata not found', 404);
              return;
            }

            metadata[aiId] = {
              ...metadata[aiId],
              ...body,
              ai: aiId, // Keep original AI ID
            };

            saveAIMetadata(metadata);
            sendJson(res, { success: true, persona: metadata[aiId] });
          } catch (err) {
            sendError(res, 'Failed to update AI metadata', 500);
          }
          return;
        }

        if (req.method === 'DELETE') {
          try {
            const metadata = loadAIMetadata();

            if (!metadata[aiId]) {
              sendError(res, 'AI metadata not found', 404);
              return;
            }

            delete metadata[aiId];
            saveAIMetadata(metadata);
            sendJson(res, { success: true, message: 'AI metadata deleted' });
          } catch (err) {
            sendError(res, 'Failed to delete AI metadata', 500);
          }
          return;
        }

        next();
      });

      console.log('[vite-personas-plugin] Personas API endpoints registered');
    },
  };
}

export default vitePersonasPlugin;
