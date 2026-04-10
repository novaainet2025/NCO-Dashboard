/**
 * Component System Vite Plugin
 *
 * Next.js 스타일 컴포넌트 저장/관리 API
 * - 컴포넌트 CRUD
 * - 리소스 중복 방지 (해시 기반)
 * - 인스턴스 관리
 * - 향상된 HTML → TSX 변환 (component-generator 통합)
 */

import type { Plugin, ViteDevServer } from 'vite';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { generateNextJsComponent, cssToTailwind as advancedCssToTailwind } from '../src/lib/component-generator';
import type { GeneratorOptions } from '../src/lib/component-generator';
import { getDB } from './shared/db-manager';

const COMPONENTS_DIR = '.nco-workspace/components';
const REGISTRY_PATH = `${COMPONENTS_DIR}/registry.json`;

interface ComponentRegistry {
  version: string;
  lastUpdated: string;
  components: any[];
  resources: {
    styles: any[];
    scripts: any[];
    assets: any[];
  };
  instances: any[];
}

// 레지스트리 로드 (DB primary, JSON fallback)
function loadRegistry(): ComponentRegistry {
  try {
    const db = getDB();
    if (db) {
      const rows = db.prepare(`SELECT * FROM ComponentRegistry ORDER BY createdAt DESC`).all() as any[];
      if (rows.length > 0) {
        return {
          version: '1.0.0',
          lastUpdated: new Date().toISOString(),
          components: rows.map((r: any) => ({
            id: r.id,
            name: r.name,
            type: r.componentType,
            sourceUrl: r.sourceUrl,
            sourceProject: r.sourceProject,
            extractedFrom: r.extractedFrom,
            description: r.description,
            previewImage: r.previewImage,
            code: r.code_json ? JSON.parse(r.code_json) : undefined,
            props: r.props_json ? JSON.parse(r.props_json) : undefined,
            category: r.category,
            tags: r.tags_json ? JSON.parse(r.tags_json) : [],
            downloadCount: r.downloadCount || 0,
            fingerprint: r.fingerprint,
            createdAt: r.createdAt,
            updatedAt: r.updatedAt,
          })),
          resources: { styles: [], scripts: [], assets: [] },
          instances: []
        };
      }
    }
  } catch (error) {
    console.warn('[ComponentSystem] DB load failed, falling back to JSON:', error);
  }
  // JSON fallback
  try {
    const data = fs.readFileSync(REGISTRY_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    return {
      version: '1.0.0',
      lastUpdated: new Date().toISOString(),
      components: [],
      resources: { styles: [], scripts: [], assets: [] },
      instances: []
    };
  }
}

// 레지스트리 저장 (DB primary, JSON fallback)
function saveRegistry(registry: ComponentRegistry): void {
  registry.lastUpdated = new Date().toISOString();
  // DB primary
  try {
    const db = getDB();
    if (db && Array.isArray(registry.components)) {
      const upsert = db.prepare(`INSERT OR REPLACE INTO ComponentRegistry
        (id, name, componentType, sourceUrl, sourceProject, extractedFrom, description, previewImage, code_json, props_json, category, tags_json, downloadCount, fingerprint, createdAt, updatedAt)
        VALUES (@id, @name, @componentType, @sourceUrl, @sourceProject, @extractedFrom, @description, @previewImage, @code_json, @props_json, @category, @tags_json, @downloadCount, @fingerprint, @createdAt, @updatedAt)`);
      const tx = db.transaction(() => {
        for (const c of registry.components) {
          upsert.run({
            id: c.id || `comp-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
            name: c.name || 'unnamed',
            componentType: c.type || null,
            sourceUrl: c.sourceUrl || null,
            sourceProject: c.sourceProject || null,
            extractedFrom: c.extractedFrom || null,
            description: c.description || null,
            previewImage: c.previewImage || null,
            code_json: c.code ? JSON.stringify(c.code) : null,
            props_json: c.props ? JSON.stringify(c.props) : null,
            category: c.category || null,
            tags_json: JSON.stringify(c.tags || []),
            downloadCount: c.downloadCount || 0,
            fingerprint: c.fingerprint || null,
            createdAt: c.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
        }
      });
      tx();
      return;
    }
  } catch (error) {
    console.warn('[ComponentSystem] DB save failed, falling back to JSON:', error);
  }
  // JSON fallback
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(registry, null, 2));
}

// 콘텐츠 해시 생성
function generateHash(content: string): string {
  return crypto.createHash('md5').update(content).digest('hex').substring(0, 8);
}

// HTML을 TSX로 변환 (향상된 generator 사용)
function htmlToTsx(html: string, componentName: string, css?: string): string {
  const options: GeneratorOptions = {
    componentName,
    useShadcn: true,
    useTypeScript: true,
    useClientDirective: false,
    propsInterface: true
  };

  const result = generateNextJsComponent(html, css || '', options);
  return result.tsx;
}

// 컴포넌트 생성 결과 타입
interface ComponentGenerationResult {
  tsx: string;
  tailwindClasses: string[];
  shadcnImports: string[];
  unconvertedStyles: string[];
}

// CSS를 Tailwind 클래스로 변환 (향상된 버전 사용)
function cssToTailwind(css: string): { className: string; unconverted: string[] } {
  const result = advancedCssToTailwind(css);
  return {
    className: result.classes.join(' '),
    unconverted: result.unconverted
  };
}

export function componentSystemPlugin(): Plugin {
  return {
    name: 'vite-component-system-plugin',

    configureServer(server: ViteDevServer) {
      // 컴포넌트 목록 조회
      server.middlewares.use('/api/components', async (req, res, next) => {
        if (req.method === 'GET' && req.url === '/') {
          try {
            const registry = loadRegistry();
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              components: registry.components,
              total: registry.components.length
            }));
          } catch (error: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
          return;
        }
        next();
      });

      // 컴포넌트 생성
      server.middlewares.use('/api/components/create', async (req, res, next) => {
        if (req.method !== 'POST') return next();

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', async () => {
          try {
            const data = JSON.parse(body);
            const { name, description, category, tags, html, css, sourceUrl, taskId } = data;

            if (!name || !html) {
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'name and html required' }));
              return;
            }

            const registry = loadRegistry();
            
            // 컴포넌트 ID 생성
            const id = `comp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
            const safeName = name.replace(/[^a-zA-Z0-9]/g, '');
            
            // TSX 코드 생성 (향상된 generator 사용 - CSS 포함)
            const tsxCode = htmlToTsx(html, safeName, css);

            // CSS를 Tailwind로 변환
            const tailwindResult = css ? cssToTailwind(css) : { className: '', unconverted: [] };

            // 리소스 해시 생성 및 중복 체크
            const resources: any[] = [];
            
            if (css) {
              const cssHash = generateHash(css);
              const existingStyle = registry.resources.styles.find(s => s.hash === cssHash);
              
              if (existingStyle) {
                // 기존 리소스 재사용
                existingStyle.usedBy.push(id);
                resources.push({ id: existingStyle.id, type: 'style', path: existingStyle.path, hash: cssHash });
              } else {
                // 새 리소스 생성
                const styleId = `style-${cssHash}`;
                const stylePath = `${COMPONENTS_DIR}/resources/styles/${styleId}.css`;
                fs.writeFileSync(stylePath, css);
                
                const newStyle = {
                  id: styleId,
                  type: 'style',
                  hash: cssHash,
                  path: stylePath,
                  size: css.length,
                  mimeType: 'text/css',
                  usedBy: [id],
                  createdAt: new Date().toISOString()
                };
                registry.resources.styles.push(newStyle);
                resources.push({ id: styleId, type: 'style', path: stylePath, hash: cssHash });
              }
            }

            // 컴포넌트 파일 저장
            const componentDir = `${COMPONENTS_DIR}/originals/${id}`;
            fs.mkdirSync(componentDir, { recursive: true });
            fs.writeFileSync(`${componentDir}/${safeName}.tsx`, tsxCode);
            fs.writeFileSync(`${componentDir}/meta.json`, JSON.stringify({
              id, name, description, category, tags
            }, null, 2));

            // 새 컴포넌트
            const newComponent = {
              id,
              name,
              description: description || '',
              category: category || 'custom',
              tags: tags || [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
              version: '1.0.0',
              sourceUrl,
              taskId,
              code: {
                tsx: tsxCode,
                styles: css || '',
                tailwindClasses: tailwindResult.className,
                unconvertedStyles: tailwindResult.unconverted
              },
              preview: '', // 프리뷰 스크린샷은 나중에 생성
              resources,
              path: componentDir
            };

            registry.components.push(newComponent);
            saveRegistry(registry);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, component: newComponent }));
          } catch (error: any) {
            console.error('Component create error:', error);
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
      });

      // 컴포넌트 상세 조회
      server.middlewares.use('/api/components/get', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        const url = new URL(req.url || '', `http://${req.headers.host}`);
        const id = url.searchParams.get('id');

        if (!id) {
          res.statusCode = 400;
          res.end(JSON.stringify({ success: false, error: 'id required' }));
          return;
        }

        try {
          const registry = loadRegistry();
          const component = registry.components.find(c => c.id === id);

          if (!component) {
            res.statusCode = 404;
            res.end(JSON.stringify({ success: false, error: 'Component not found' }));
            return;
          }

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: true, component }));
        } catch (error: any) {
          res.statusCode = 500;
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      // 컴포넌트 수정
      server.middlewares.use('/api/components/update', async (req, res, next) => {
        if (req.method !== 'PUT' && req.method !== 'POST') return next();

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { id, updates } = JSON.parse(body);

            if (!id) {
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'id required' }));
              return;
            }

            const registry = loadRegistry();
            const componentIndex = registry.components.findIndex(c => c.id === id);

            if (componentIndex === -1) {
              res.statusCode = 404;
              res.end(JSON.stringify({ success: false, error: 'Component not found' }));
              return;
            }

            // 업데이트 적용
            registry.components[componentIndex] = {
              ...registry.components[componentIndex],
              ...updates,
              updatedAt: new Date().toISOString()
            };

            // 버전 증가
            const [major, minor, patch] = registry.components[componentIndex].version.split('.').map(Number);
            registry.components[componentIndex].version = `${major}.${minor}.${patch + 1}`;

            saveRegistry(registry);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, component: registry.components[componentIndex] }));
          } catch (error: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
      });

      // 컴포넌트 삭제
      server.middlewares.use('/api/components/delete', async (req, res, next) => {
        if (req.method !== 'DELETE' && req.method !== 'POST') return next();

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { id } = JSON.parse(body);

            if (!id) {
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'id required' }));
              return;
            }

            const registry = loadRegistry();
            const componentIndex = registry.components.findIndex(c => c.id === id);

            if (componentIndex === -1) {
              res.statusCode = 404;
              res.end(JSON.stringify({ success: false, error: 'Component not found' }));
              return;
            }

            const component = registry.components[componentIndex];

            // 리소스 참조 정리
            for (const resource of component.resources || []) {
              const resourceList = registry.resources[resource.type + 's' as keyof typeof registry.resources] as any[];
              const resourceIndex = resourceList.findIndex(r => r.id === resource.id);
              if (resourceIndex !== -1) {
                const idx = resourceList[resourceIndex].usedBy.indexOf(id);
                if (idx !== -1) {
                  resourceList[resourceIndex].usedBy.splice(idx, 1);
                }
                // 더 이상 사용되지 않으면 리소스 삭제
                if (resourceList[resourceIndex].usedBy.length === 0) {
                  try {
                    fs.unlinkSync(resourceList[resourceIndex].path);
                  } catch { /* ignore */ }
                  resourceList.splice(resourceIndex, 1);
                }
              }
            }

            // 관련 인스턴스 삭제
            registry.instances = registry.instances.filter(i => i.componentId !== id);

            // 컴포넌트 폴더 삭제
            try {
              fs.rmSync(component.path, { recursive: true, force: true });
            } catch { /* ignore */ }

            registry.components.splice(componentIndex, 1);
            saveRegistry(registry);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, deleted: id }));
          } catch (error: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
      });

      // 인스턴스 생성
      server.middlewares.use('/api/components/instances/create', async (req, res, next) => {
        if (req.method !== 'POST') return next();

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { componentId, name, position } = JSON.parse(body);

            if (!componentId) {
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'componentId required' }));
              return;
            }

            const registry = loadRegistry();
            const component = registry.components.find(c => c.id === componentId);

            if (!component) {
              res.statusCode = 404;
              res.end(JSON.stringify({ success: false, error: 'Component not found' }));
              return;
            }

            const instanceId = `inst-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

            const newInstance = {
              id: instanceId,
              componentId,
              name: name || `${component.name} Instance`,
              position: position || { x: 0, y: 0 },
              overrides: [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };

            registry.instances.push(newInstance);
            saveRegistry(registry);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, instance: newInstance }));
          } catch (error: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
      });

      // 인스턴스 수정 (오버라이드)
      server.middlewares.use('/api/components/instances/update', async (req, res, next) => {
        if (req.method !== 'PUT' && req.method !== 'POST') return next();

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { id, position, overrides } = JSON.parse(body);

            if (!id) {
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'id required' }));
              return;
            }

            const registry = loadRegistry();
            const instanceIndex = registry.instances.findIndex(i => i.id === id);

            if (instanceIndex === -1) {
              res.statusCode = 404;
              res.end(JSON.stringify({ success: false, error: 'Instance not found' }));
              return;
            }

            if (position) {
              registry.instances[instanceIndex].position = position;
            }
            if (overrides) {
              registry.instances[instanceIndex].overrides = overrides;
            }
            registry.instances[instanceIndex].updatedAt = new Date().toISOString();

            saveRegistry(registry);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ success: true, instance: registry.instances[instanceIndex] }));
          } catch (error: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
      });

      // 인스턴스 목록 조회
      server.middlewares.use('/api/components/instances', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const registry = loadRegistry();
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            instances: registry.instances,
            total: registry.instances.length
          }));
        } catch (error: any) {
          res.statusCode = 500;
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      // 리소스 목록 조회
      server.middlewares.use('/api/components/resources', async (req, res, next) => {
        if (req.method !== 'GET') return next();

        try {
          const registry = loadRegistry();
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            success: true,
            resources: registry.resources
          }));
        } catch (error: any) {
          res.statusCode = 500;
          res.end(JSON.stringify({ success: false, error: error.message }));
        }
      });

      // HTML을 Next.js 컴포넌트로 변환 (향상된 generator 사용)
      server.middlewares.use('/api/components/convert', async (req, res, next) => {
        if (req.method !== 'POST') return next();

        let body = '';
        req.on('data', (chunk) => { body += chunk; });
        req.on('end', async () => {
          try {
            const { html, css, componentName, useShadcn, useClientDirective } = JSON.parse(body);

            if (!html || !componentName) {
              res.statusCode = 400;
              res.end(JSON.stringify({ success: false, error: 'html and componentName required' }));
              return;
            }

            // 향상된 generator 사용
            const options: GeneratorOptions = {
              componentName,
              useShadcn: useShadcn !== false,
              useTypeScript: true,
              useClientDirective: useClientDirective === true,
              propsInterface: true
            };

            const result = generateNextJsComponent(html, css || '', options);

            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              success: true,
              tsx: result.tsx,
              tailwindClasses: result.tailwindClasses.join(' '),
              unconvertedStyles: result.unconvertedStyles,
              shadcnImports: result.shadcnImports
            }));
          } catch (error: any) {
            res.statusCode = 500;
            res.end(JSON.stringify({ success: false, error: error.message }));
          }
        });
      });
    }
  };
}
