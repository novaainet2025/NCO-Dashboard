import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 테스트용 loadResourcesFromDir 함수 구현
function getResourceType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (['.html', '.htm'].includes(ext)) return 'html';
  if (['.css'].includes(ext)) return 'css';
  if (['.js', '.mjs', '.cjs'].includes(ext)) return 'js';
  if (['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.avif'].includes(ext)) return 'image';
  if (['.woff', '.woff2', '.ttf', '.eot', '.otf'].includes(ext)) return 'font';
  return 'other';
}

async function loadResourcesFromDir(saveDir) {
  const resources = [];

  try {
    const resourceMapPath = path.join(saveDir, 'resource-map.json');
    const mapContent = await fs.readFile(resourceMapPath, 'utf-8');
    const resourceMap = JSON.parse(mapContent);

    // 기존 리소스 맵 항목 변환 (수정된 로직)
    // resourceMap은 { resources: [...] } 또는 { originalUrl: localPath } 형태일 수 있음
    const resourcesArray = Array.isArray(resourceMap.resources)
      ? resourceMap.resources
      : (Array.isArray(resourceMap) ? resourceMap : []);

    let count = 0;
    for (const item of resourcesArray) {
      const localPathStr = item.localPath || item.relativePath;
      if (!localPathStr) continue;

      const fullPath = path.isAbsolute(localPathStr) ? localPathStr : path.join(saveDir, localPathStr);
      const type = item.type || getResourceType(localPathStr);

      try {
        const stats = await fs.stat(fullPath);
        resources.push({
          originalUrl: item.originalUrl || localPathStr,
          localPath: fullPath,
          type,
          size: item.size || stats.size,
          status: 'success'
        });
        count++;
      } catch {
        // 파일 없음
      }
    }
    console.log('resource-map.json에서 로드된 리소스:', count);

    // [FIX] HTML 파일 추가 스캔
    const scanHtmlFiles = async (dir, baseUrl, depth = 0) => {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory() && !entry.name.startsWith('_') && !entry.name.startsWith('.') && entry.name !== 'screenshots') {
            await scanHtmlFiles(fullPath, baseUrl, depth + 1);
          } else if (entry.isFile() && (entry.name.endsWith('.html') || entry.name.endsWith('.htm'))) {
            const alreadyExists = resources.some(r => r.localPath === fullPath);
            if (!alreadyExists) {
              try {
                const stats = await fs.stat(fullPath);
                const relativePath = path.relative(saveDir, fullPath).replace(/\\/g, '/');
                let origUrl = relativePath;
                if (resourceMap.baseUrl) {
                  try {
                    const base = new URL(resourceMap.baseUrl);
                    if (relativePath === 'index.html') {
                      origUrl = base.href;
                    } else {
                      origUrl = new URL(relativePath, base.href).href;
                    }
                  } catch {
                    // URL 파싱 실패
                  }
                }
                resources.push({
                  id: 'res-html-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
                  originalUrl: origUrl,
                  localPath: fullPath,
                  type: 'html',
                  size: stats.size,
                  status: 'success',
                  depth
                });
              } catch {
                // 파일 읽기 실패
              }
            }
          }
        }
      } catch {
        // 디렉토리 읽기 실패
      }
    };

    await scanHtmlFiles(saveDir, resourceMap.baseUrl || '');
    return resources;
  } catch (e) {
    console.error('Error:', e.message);
    return resources;
  }
}

// 테스트 실행
const saveDir = '/mnt/d/NCO-Dashboard/downloads/dl-1767161689302-x3ry92e';
const resources = await loadResourcesFromDir(saveDir);

console.log('');
console.log('=== 결과 요약 ===');
console.log('전체 리소스 수:', resources.length);

const byType = {};
resources.forEach(r => {
  byType[r.type] = (byType[r.type] || 0) + 1;
});
console.log('타입별 분포:', byType);

// HTML 리소스 상세
const htmlResources = resources.filter(r => r.type === 'html');
console.log('');
console.log('=== HTML 리소스 (' + htmlResources.length + '개) ===');
htmlResources.forEach(r => {
  console.log('-', path.basename(r.localPath), '(' + (r.size / 1024).toFixed(1) + ' KB)');
  const urlDisplay = r.originalUrl.length > 70 ? r.originalUrl.substring(0, 67) + '...' : r.originalUrl;
  console.log('  URL:', urlDisplay);
});

// 검증 결과
console.log('');
console.log('=== 검증 결과 ===');
if (htmlResources.length > 0) {
  console.log('✅ HTML 파일 스캔 성공! 스킬/컴포넌트 추출 가능');
} else {
  console.log('❌ HTML 파일 없음 - 스킬 추출 불가');
}
