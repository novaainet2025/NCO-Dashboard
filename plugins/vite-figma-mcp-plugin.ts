/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/**
 * Vite Figma MCP Plugin
 *
 * NCO Designer Vibe Tool의 핵심 플러그인
 * - Figma API 프록시
 * - 디자인 토큰 추출
 * - 코드 생성 (React TSX + Tailwind)
 * - AI 분석 통합
 *
 * Endpoints:
 * - GET  /api/figma/file/:fileKey - 파일 로드
 * - GET  /api/figma/nodes/:fileKey - 노드 목록
 * - GET  /api/figma/images/:fileKey - 이미지 내보내기
 * - POST /api/figma/import - 전체 가져오기
 * - POST /api/figma/generate-code - 코드 생성
 * - POST /api/figma/extract-tokens - 토큰 추출
 * - POST /api/figma/ai-analyze - AI 분석
 * - GET  /api/figma/status - 연결 상태
 */

import type { Plugin, ViteDevServer } from 'vite';
import type { IncomingMessage, ServerResponse } from 'http';
import * as fs from 'fs';
import * as path from 'path';

// ============================================================================
// Configuration
// ============================================================================

const FIGMA_API_BASE = 'https://api.figma.com/v1';
const NCO_GATEWAY_URL = 'http://localhost:6200';
const PLUGIN_NAME = 'vite-figma-mcp-plugin';

// Token storage
const TOKEN_FILE = path.join(process.cwd(), '.nco-workspace', 'figma-token.json');

interface TokenStorage {
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: number;
  lastUpdated?: number;
}

// ============================================================================
// Utility Functions
// ============================================================================

function loadToken(): TokenStorage {
  try {
    if (fs.existsSync(TOKEN_FILE)) {
      return JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf-8'));
    }
  } catch (e) {
    console.error(`[${PLUGIN_NAME}] Failed to load token:`, e);
  }
  return {};
}

function saveToken(token: TokenStorage): void {
  try {
    const dir = path.dirname(TOKEN_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(TOKEN_FILE, JSON.stringify({ ...token, lastUpdated: Date.now() }, null, 2));
  } catch (e) {
    console.error(`[${PLUGIN_NAME}] Failed to save token:`, e);
  }
}

function parseBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (e) {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function sendJSON(res: ServerResponse, data: any, status = 200): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function sendError(res: ServerResponse, message: string, status = 500): void {
  sendJSON(res, { error: message, status }, status);
}

// ============================================================================
// Figma API Proxy
// ============================================================================

async function figmaAPIRequest(
  endpoint: string,
  options: {
    method?: string;
    body?: any;
    accessToken?: string;
  } = {}
): Promise<any> {
  const token = options.accessToken || loadToken().accessToken;

  if (!token) {
    throw new Error('Figma access token not configured. Set token via /api/figma/auth/token');
  }

  const url = `${FIGMA_API_BASE}${endpoint}`;
  const fetchOptions: RequestInit = {
    method: options.method || 'GET',
    headers: {
      'X-Figma-Token': token,
      'Content-Type': 'application/json',
    },
  };

  if (options.body) {
    fetchOptions.body = JSON.stringify(options.body);
  }

  console.log(`[${PLUGIN_NAME}] API Request: ${fetchOptions.method} ${endpoint}`);

  const response = await fetch(url, fetchOptions);

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Figma API Error (${response.status}): ${errorText}`);
  }

  return response.json();
}

// ============================================================================
// Design Token Extraction
// ============================================================================

interface FigmaColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

function figmaColorToHex(color: FigmaColor): string {
  const toHex = (n: number) => Math.round(n * 255).toString(16).padStart(2, '0');
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

function figmaColorToRgba(color: FigmaColor): string {
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);
  return `rgba(${r}, ${g}, ${b}, ${color.a.toFixed(2)})`;
}

function kebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/[\s_]+/g, '-')
    .toLowerCase();
}

function extractTokensFromNode(node: any, tokens: any): void {
  // Extract colors from fills
  if (node.fills && Array.isArray(node.fills)) {
    for (const fill of node.fills) {
      if (fill.type === 'SOLID' && fill.color && fill.visible !== false) {
        const hex = figmaColorToHex(fill.color);
        if (!tokens.colors.some((c: any) => c.value === hex)) {
          tokens.colors.push({
            id: `color-${hex.replace('#', '')}`,
            name: hex,
            type: 'color',
            value: hex,
            rgba: figmaColorToRgba(fill.color),
            cssVariable: `--color-${hex.replace('#', '')}`,
          });
        }
      }
    }
  }

  // Extract border radius
  if (node.cornerRadius && node.cornerRadius > 0) {
    const radius = node.cornerRadius;
    if (!tokens.borderRadius.some((r: any) => r.value === radius)) {
      tokens.borderRadius.push({
        id: `radius-${radius}`,
        name: `${radius}px`,
        type: 'borderRadius',
        value: radius,
        cssVariable: `--radius-${radius}`,
      });
    }
  }

  // Extract spacing from auto-layout
  if (node.itemSpacing && node.itemSpacing > 0) {
    const spacing = node.itemSpacing;
    if (!tokens.spacing.some((s: any) => s.value === spacing)) {
      tokens.spacing.push({
        id: `spacing-${spacing}`,
        name: `${spacing}px`,
        type: 'spacing',
        value: spacing,
        cssVariable: `--spacing-${spacing}`,
      });
    }
  }

  // Extract padding
  const paddings = [node.paddingLeft, node.paddingRight, node.paddingTop, node.paddingBottom].filter(Boolean);
  for (const padding of paddings) {
    if (padding > 0 && !tokens.spacing.some((s: any) => s.value === padding)) {
      tokens.spacing.push({
        id: `spacing-${padding}`,
        name: `${padding}px`,
        type: 'spacing',
        value: padding,
        cssVariable: `--spacing-${padding}`,
      });
    }
  }

  // Extract shadows from effects
  if (node.effects && Array.isArray(node.effects)) {
    for (const effect of node.effects) {
      if ((effect.type === 'DROP_SHADOW' || effect.type === 'INNER_SHADOW') && effect.visible !== false) {
        const x = effect.offset?.x || 0;
        const y = effect.offset?.y || 0;
        const blur = effect.radius || 0;
        const spread = effect.spread || 0;
        const color = effect.color ? figmaColorToRgba(effect.color) : 'rgba(0,0,0,0.25)';
        const inset = effect.type === 'INNER_SHADOW' ? 'inset ' : '';
        const shadowCSS = `${inset}${x}px ${y}px ${blur}px ${spread}px ${color}`;

        if (!tokens.shadows.some((s: any) => s.value === shadowCSS)) {
          tokens.shadows.push({
            id: `shadow-${tokens.shadows.length}`,
            name: `Shadow ${tokens.shadows.length + 1}`,
            type: 'shadow',
            value: shadowCSS,
            cssVariable: `--shadow-${tokens.shadows.length}`,
          });
        }
      }
    }
  }

  // Extract typography from text nodes
  if (node.type === 'TEXT' && node.style) {
    const style = node.style;
    const fontKey = `${style.fontFamily}-${style.fontWeight}-${style.fontSize}`;
    if (!tokens.typography.some((t: any) => t.id === fontKey)) {
      tokens.typography.push({
        id: fontKey,
        name: `${style.fontFamily} ${style.fontWeight} ${style.fontSize}px`,
        type: 'typography',
        value: {
          fontFamily: style.fontFamily,
          fontWeight: style.fontWeight,
          fontSize: style.fontSize,
          lineHeight: style.lineHeightPx,
          letterSpacing: style.letterSpacing,
        },
        cssVariable: `--font-${kebabCase(fontKey)}`,
      });
    }
  }

  // Recursively process children
  if (node.children && Array.isArray(node.children)) {
    for (const child of node.children) {
      extractTokensFromNode(child, tokens);
    }
  }
}

// ============================================================================
// Code Generation
// ============================================================================

function nodeToReactCode(node: any, indent = 0): string {
  const spaces = '  '.repeat(indent);
  const styles: string[] = [];
  let tagName = 'div';

  // Determine tag name
  if (node.type === 'TEXT') {
    tagName = 'span';
  } else if (node.name?.toLowerCase().includes('button') || node.type === 'COMPONENT' && node.name?.toLowerCase().includes('button')) {
    tagName = 'button';
  } else if (node.name?.toLowerCase().includes('image') || node.type === 'RECTANGLE' && node.fills?.some((f: any) => f.type === 'IMAGE')) {
    tagName = 'img';
  } else if (node.name?.toLowerCase().includes('link') || node.name?.toLowerCase().includes('anchor')) {
    tagName = 'a';
  } else if (node.name?.toLowerCase().includes('input')) {
    tagName = 'input';
  } else if (node.type === 'FRAME' && node.layoutMode) {
    tagName = 'div';
  }

  // Generate Tailwind classes
  const classes: string[] = [];

  // Layout
  if (node.layoutMode === 'HORIZONTAL') {
    classes.push('flex', 'flex-row');
    if (node.primaryAxisAlignItems === 'CENTER') classes.push('justify-center');
    if (node.primaryAxisAlignItems === 'MAX') classes.push('justify-end');
    if (node.primaryAxisAlignItems === 'SPACE_BETWEEN') classes.push('justify-between');
    if (node.counterAxisAlignItems === 'CENTER') classes.push('items-center');
    if (node.counterAxisAlignItems === 'MAX') classes.push('items-end');
  } else if (node.layoutMode === 'VERTICAL') {
    classes.push('flex', 'flex-col');
    if (node.primaryAxisAlignItems === 'CENTER') classes.push('justify-center');
    if (node.counterAxisAlignItems === 'CENTER') classes.push('items-center');
  }

  // Spacing
  if (node.itemSpacing) {
    const gapClass = Math.round(node.itemSpacing / 4);
    classes.push(`gap-${gapClass}`);
  }

  // Padding
  if (node.paddingLeft || node.paddingRight || node.paddingTop || node.paddingBottom) {
    const pl = node.paddingLeft ? Math.round(node.paddingLeft / 4) : 0;
    const pr = node.paddingRight ? Math.round(node.paddingRight / 4) : 0;
    const pt = node.paddingTop ? Math.round(node.paddingTop / 4) : 0;
    const pb = node.paddingBottom ? Math.round(node.paddingBottom / 4) : 0;

    if (pl === pr && pt === pb && pl === pt) {
      classes.push(`p-${pl}`);
    } else if (pl === pr && pt === pb) {
      classes.push(`px-${pl}`, `py-${pt}`);
    } else {
      if (pl) classes.push(`pl-${pl}`);
      if (pr) classes.push(`pr-${pr}`);
      if (pt) classes.push(`pt-${pt}`);
      if (pb) classes.push(`pb-${pb}`);
    }
  }

  // Size
  if (node.absoluteBoundingBox) {
    const { width, height } = node.absoluteBoundingBox;
    if (node.primaryAxisSizingMode === 'FIXED') {
      classes.push(`w-[${Math.round(width)}px]`);
    }
    if (node.counterAxisSizingMode === 'FIXED') {
      classes.push(`h-[${Math.round(height)}px]`);
    }
  }

  // Background
  if (node.fills && node.fills.length > 0) {
    const fill = node.fills[0];
    if (fill.type === 'SOLID' && fill.color && fill.visible !== false) {
      const hex = figmaColorToHex(fill.color);
      classes.push(`bg-[${hex}]`);
    }
  }

  // Border radius
  if (node.cornerRadius) {
    const radiusMap: Record<number, string> = {
      2: 'rounded-sm',
      4: 'rounded',
      6: 'rounded-md',
      8: 'rounded-lg',
      12: 'rounded-xl',
      16: 'rounded-2xl',
      24: 'rounded-3xl',
    };
    classes.push(radiusMap[node.cornerRadius] || `rounded-[${node.cornerRadius}px]`);
  }

  // Border
  if (node.strokes && node.strokes.length > 0 && node.strokeWeight) {
    const stroke = node.strokes[0];
    if (stroke.type === 'SOLID' && stroke.color && stroke.visible !== false) {
      const hex = figmaColorToHex(stroke.color);
      classes.push('border', `border-[${hex}]`);
      if (node.strokeWeight !== 1) {
        classes.push(`border-[${node.strokeWeight}px]`);
      }
    }
  }

  // Text styles
  if (node.type === 'TEXT' && node.style) {
    const style = node.style;

    // Font size
    const fontSizeMap: Record<number, string> = {
      12: 'text-xs',
      14: 'text-sm',
      16: 'text-base',
      18: 'text-lg',
      20: 'text-xl',
      24: 'text-2xl',
      30: 'text-3xl',
      36: 'text-4xl',
      48: 'text-5xl',
    };
    classes.push(fontSizeMap[style.fontSize] || `text-[${style.fontSize}px]`);

    // Font weight
    const fontWeightMap: Record<number, string> = {
      300: 'font-light',
      400: 'font-normal',
      500: 'font-medium',
      600: 'font-semibold',
      700: 'font-bold',
      800: 'font-extrabold',
    };
    if (style.fontWeight && style.fontWeight !== 400) {
      classes.push(fontWeightMap[style.fontWeight] || `font-[${style.fontWeight}]`);
    }

    // Text alignment
    if (style.textAlignHorizontal === 'CENTER') classes.push('text-center');
    if (style.textAlignHorizontal === 'RIGHT') classes.push('text-right');
    if (style.textAlignHorizontal === 'JUSTIFIED') classes.push('text-justify');
  }

  // Shadow
  if (node.effects) {
    const shadow = node.effects.find((e: any) => e.type === 'DROP_SHADOW' && e.visible !== false);
    if (shadow) {
      const blur = shadow.radius || 0;
      if (blur <= 3) classes.push('shadow-sm');
      else if (blur <= 6) classes.push('shadow');
      else if (blur <= 15) classes.push('shadow-md');
      else if (blur <= 25) classes.push('shadow-lg');
      else classes.push('shadow-xl');
    }
  }

  // Generate JSX
  const classString = classes.length > 0 ? ` className="${classes.join(' ')}"` : '';

  if (node.type === 'TEXT') {
    return `${spaces}<${tagName}${classString}>${node.characters || ''}</${tagName}>`;
  }

  if (!node.children || node.children.length === 0) {
    if (tagName === 'img') {
      return `${spaces}<${tagName}${classString} src="" alt="${node.name}" />`;
    }
    if (tagName === 'input') {
      return `${spaces}<${tagName}${classString} />`;
    }
    return `${spaces}<${tagName}${classString} />`;
  }

  const childrenCode = node.children
    .map((child: any) => nodeToReactCode(child, indent + 1))
    .join('\n');

  return `${spaces}<${tagName}${classString}>\n${childrenCode}\n${spaces}</${tagName}>`;
}

function generateReactComponent(node: any, componentName: string): string {
  const jsxContent = nodeToReactCode(node, 1);

  return `import React from 'react';

interface ${componentName}Props {
  className?: string;
}

export function ${componentName}({ className }: ${componentName}Props) {
  return (
${jsxContent}
  );
}

export default ${componentName};
`;
}

// ============================================================================
// AI Integration
// ============================================================================

async function analyzeWithAI(node: any, analysisType: string): Promise<any> {
  try {
    const response = await fetch(`${NCO_GATEWAY_URL}/task`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ai: 'gemini', // Vision AI for design analysis
        prompt: `Analyze this Figma design structure and provide ${analysisType} analysis:

Node Name: ${node.name}
Node Type: ${node.type}
Layout Mode: ${node.layoutMode || 'None'}
Children Count: ${node.children?.length || 0}

Provide a detailed analysis including:
1. Component structure recommendations
2. Tailwind CSS class suggestions
3. Accessibility improvements
4. Responsive design considerations
5. Performance optimization tips

Respond in JSON format.`,
        options: {
          maxTokens: 2000,
          temperature: 0.3,
        },
      }),
    });

    if (response.ok) {
      return await response.json();
    }
  } catch (error) {
    console.error(`[${PLUGIN_NAME}] AI analysis failed:`, error);
  }

  return { error: 'AI analysis unavailable' };
}

// ============================================================================
// Plugin Definition
// ============================================================================

export default function viteFigmaMCPPlugin(): Plugin {
  return {
    name: PLUGIN_NAME,
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = req.url || '';

        // Only handle /api/figma routes (but NOT /api/figma-proxy which is handled by separate proxy plugin)
        if (!url.startsWith('/api/figma') || url.startsWith('/api/figma-proxy')) {
          return next();
        }

        console.log(`[${PLUGIN_NAME}] ${req.method} ${url}`);

        try {
          // ----------------------------------------------------------------
          // GET /api/figma/status - Connection status
          // ----------------------------------------------------------------
          if (url === '/api/figma/status' && req.method === 'GET') {
            const token = loadToken();
            return sendJSON(res, {
              connected: !!token.accessToken,
              hasToken: !!token.accessToken,
              lastUpdated: token.lastUpdated,
              apiBase: FIGMA_API_BASE,
            });
          }

          // ----------------------------------------------------------------
          // POST /api/figma/auth/token - Set access token
          // ----------------------------------------------------------------
          if (url === '/api/figma/auth/token' && req.method === 'POST') {
            const body = await parseBody(req);
            if (!body.accessToken) {
              return sendError(res, 'accessToken is required', 400);
            }

            saveToken({ accessToken: body.accessToken });
            return sendJSON(res, { success: true, message: 'Token saved' });
          }

          // ----------------------------------------------------------------
          // GET /api/figma/file/:fileKey - Get Figma file
          // ----------------------------------------------------------------
          const fileMatch = url.match(/^\/api\/figma\/file\/([^/?]+)/);
          if (fileMatch && req.method === 'GET') {
            const fileKey = fileMatch[1];
            const urlObj = new URL(url, 'http://localhost');
            const depth = urlObj.searchParams.get('depth');
            const nodeIds = urlObj.searchParams.get('ids');

            let endpoint = `/files/${fileKey}`;
            const params = new URLSearchParams();
            if (depth) params.set('depth', depth);
            if (nodeIds) params.set('ids', nodeIds);
            if (params.toString()) endpoint += `?${params}`;

            const data = await figmaAPIRequest(endpoint);
            return sendJSON(res, data);
          }

          // ----------------------------------------------------------------
          // GET /api/figma/nodes/:fileKey - Get specific nodes
          // ----------------------------------------------------------------
          const nodesMatch = url.match(/^\/api\/figma\/nodes\/([^/?]+)/);
          if (nodesMatch && req.method === 'GET') {
            const fileKey = nodesMatch[1];
            const urlObj = new URL(url, 'http://localhost');
            const nodeIds = urlObj.searchParams.get('ids');

            if (!nodeIds) {
              return sendError(res, 'ids parameter is required', 400);
            }

            const data = await figmaAPIRequest(`/files/${fileKey}/nodes?ids=${nodeIds}`);
            return sendJSON(res, data);
          }

          // ----------------------------------------------------------------
          // GET /api/figma/images/:fileKey - Export images
          // ----------------------------------------------------------------
          const imagesMatch = url.match(/^\/api\/figma\/images\/([^/?]+)/);
          if (imagesMatch && req.method === 'GET') {
            const fileKey = imagesMatch[1];
            const urlObj = new URL(url, 'http://localhost');
            const nodeIds = urlObj.searchParams.get('ids');
            const format = urlObj.searchParams.get('format') || 'png';
            const scale = urlObj.searchParams.get('scale') || '2';

            if (!nodeIds) {
              return sendError(res, 'ids parameter is required', 400);
            }

            const data = await figmaAPIRequest(
              `/images/${fileKey}?ids=${nodeIds}&format=${format}&scale=${scale}`
            );
            return sendJSON(res, data);
          }

          // ----------------------------------------------------------------
          // POST /api/figma/extract-tokens - Extract design tokens
          // ----------------------------------------------------------------
          if (url === '/api/figma/extract-tokens' && req.method === 'POST') {
            const body = await parseBody(req);
            if (!body.fileKey) {
              return sendError(res, 'fileKey is required', 400);
            }

            const fileData = await figmaAPIRequest(`/files/${body.fileKey}`);

            const tokens = {
              colors: [],
              typography: [],
              spacing: [],
              shadows: [],
              borderRadius: [],
            };

            // Extract tokens from document
            extractTokensFromNode(fileData.document, tokens);

            // Extract from styles
            if (fileData.styles) {
              for (const [key, style] of Object.entries(fileData.styles as Record<string, any>)) {
                if (style.styleType === 'FILL') {
                  tokens.colors.push({
                    id: key,
                    name: style.name,
                    type: 'color',
                    value: style.name,
                    figmaStyleKey: key,
                    cssVariable: `--color-${kebabCase(style.name)}`,
                  });
                } else if (style.styleType === 'TEXT') {
                  tokens.typography.push({
                    id: key,
                    name: style.name,
                    type: 'typography',
                    value: style.name,
                    figmaStyleKey: key,
                    cssVariable: `--font-${kebabCase(style.name)}`,
                  });
                } else if (style.styleType === 'EFFECT') {
                  tokens.shadows.push({
                    id: key,
                    name: style.name,
                    type: 'shadow',
                    value: style.name,
                    figmaStyleKey: key,
                    cssVariable: `--shadow-${kebabCase(style.name)}`,
                  });
                }
              }
            }

            // Sort and deduplicate
            tokens.colors.sort((a, b) => String(a.value).localeCompare(String(b.value)));
            tokens.spacing.sort((a, b) => Number(a.value) - Number(b.value));
            tokens.borderRadius.sort((a, b) => Number(a.value) - Number(b.value));

            return sendJSON(res, {
              success: true,
              fileKey: body.fileKey,
              fileName: fileData.name,
              tokens,
              extractedAt: Date.now(),
            });
          }

          // ----------------------------------------------------------------
          // POST /api/figma/generate-code - Generate React code
          // ----------------------------------------------------------------
          if (url === '/api/figma/generate-code' && req.method === 'POST') {
            const body = await parseBody(req);
            if (!body.fileKey || !body.nodeId) {
              return sendError(res, 'fileKey and nodeId are required', 400);
            }

            // Get node data
            const nodesData = await figmaAPIRequest(`/files/${body.fileKey}/nodes?ids=${body.nodeId}`);
            const node = nodesData.nodes?.[body.nodeId]?.document;

            if (!node) {
              return sendError(res, `Node ${body.nodeId} not found`, 404);
            }

            // Generate component name from node name
            const componentName = node.name
              .replace(/[^a-zA-Z0-9]/g, '')
              .replace(/^[0-9]/, '_$&');

            // Generate code
            const code = generateReactComponent(node, componentName || 'Component');

            // Generate CSS variables
            const tokens = { colors: [], typography: [], spacing: [], shadows: [], borderRadius: [] };
            extractTokensFromNode(node, tokens);

            let cssVariables = ':root {\n';
            for (const token of [...tokens.colors, ...tokens.spacing, ...tokens.borderRadius, ...tokens.shadows]) {
              cssVariables += `  ${token.cssVariable}: ${token.value};\n`;
            }
            cssVariables += '}\n';

            return sendJSON(res, {
              success: true,
              nodeId: body.nodeId,
              nodeName: node.name,
              componentName,
              code,
              cssVariables,
              tokens,
              generatedAt: Date.now(),
            });
          }

          // ----------------------------------------------------------------
          // POST /api/figma/import - Full import
          // ----------------------------------------------------------------
          if (url === '/api/figma/import' && req.method === 'POST') {
            const body = await parseBody(req);
            if (!body.fileKey) {
              return sendError(res, 'fileKey is required', 400);
            }

            const startTime = Date.now();
            const results: any[] = [];
            const errors: string[] = [];

            // Get file data
            const fileData = await figmaAPIRequest(`/files/${body.fileKey}`);

            // Extract design tokens
            const tokens = { colors: [], typography: [], spacing: [], shadows: [], borderRadius: [] };
            extractTokensFromNode(fileData.document, tokens);

            // Process specified nodes or top-level frames
            const targetNodeIds = body.nodeIds || [];

            if (targetNodeIds.length === 0) {
              // Get all top-level frames
              const pages = fileData.document.children || [];
              for (const page of pages) {
                const frames = page.children || [];
                for (const frame of frames) {
                  if (frame.type === 'FRAME' || frame.type === 'COMPONENT') {
                    targetNodeIds.push(frame.id);
                  }
                }
              }
            }

            // Generate code for each node
            for (const nodeId of targetNodeIds.slice(0, 10)) { // Limit to 10 nodes
              try {
                const nodesData = await figmaAPIRequest(`/files/${body.fileKey}/nodes?ids=${nodeId}`);
                const node = nodesData.nodes?.[nodeId]?.document;

                if (node) {
                  const componentName = node.name.replace(/[^a-zA-Z0-9]/g, '') || 'Component';
                  const code = generateReactComponent(node, componentName);

                  results.push({
                    nodeId,
                    nodeName: node.name,
                    nodeType: node.type,
                    componentName,
                    code,
                  });
                }
              } catch (e) {
                errors.push(`Failed to process node ${nodeId}: ${e}`);
              }
            }

            return sendJSON(res, {
              success: true,
              fileKey: body.fileKey,
              fileName: fileData.name,
              results,
              tokens,
              errors: errors.length > 0 ? errors : undefined,
              processingTimeMs: Date.now() - startTime,
            });
          }

          // ----------------------------------------------------------------
          // POST /api/figma/ai-analyze - AI analysis
          // ----------------------------------------------------------------
          if (url === '/api/figma/ai-analyze' && req.method === 'POST') {
            const body = await parseBody(req);
            if (!body.fileKey) {
              return sendError(res, 'fileKey is required', 400);
            }

            // Get file or specific node
            let nodeData: any;
            if (body.nodeId) {
              const nodesData = await figmaAPIRequest(`/files/${body.fileKey}/nodes?ids=${body.nodeId}`);
              nodeData = nodesData.nodes?.[body.nodeId]?.document;
            } else {
              const fileData = await figmaAPIRequest(`/files/${body.fileKey}?depth=2`);
              nodeData = fileData.document;
            }

            if (!nodeData) {
              return sendError(res, 'Node data not found', 404);
            }

            const analysisType = body.analysisType || 'structure';
            const aiResult = await analyzeWithAI(nodeData, analysisType);

            return sendJSON(res, {
              success: true,
              fileKey: body.fileKey,
              nodeId: body.nodeId,
              analysisType,
              analysis: aiResult,
              analyzedAt: Date.now(),
            });
          }

          // ----------------------------------------------------------------
          // Not found
          // ----------------------------------------------------------------
          return sendError(res, `Unknown Figma API endpoint: ${url}`, 404);

        } catch (error: any) {
          console.error(`[${PLUGIN_NAME}] Error:`, error);
          return sendError(res, error.message || 'Internal server error', 500);
        }
      });
    },
  };
}
