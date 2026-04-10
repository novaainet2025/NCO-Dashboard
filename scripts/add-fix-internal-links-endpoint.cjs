/**
 * Add fix-internal-links API endpoint to vite-web-downloader-plugin.ts
 */
const fs = require('fs');

const filePath = '/mnt/d/NCO-Dashboard/vite-web-downloader-plugin.ts';
let content = fs.readFileSync(filePath, 'utf-8');

// Check if endpoint already exists
if (content.includes('fix-internal-links')) {
  console.log('fix-internal-links endpoint already exists');
  process.exit(0);
}

const searchText = `          } catch (error) {
            console.error('[WebDownloader] Scan broken links failed:', error);
            return sendJson(res, { error: String(error) }, 500);
          }
        }

        // Framer 애니메이션 수정 API (모든 페이지)`;

const newEndpoint = `          } catch (error) {
            console.error('[WebDownloader] Scan broken links failed:', error);
            return sendJson(res, { error: String(error) }, 500);
          }
        }

        // 내부 링크 수정 API (외부 URL -> 로컬 상대 경로)
        if (url.match(/^\\/api\\/downloader\\/tasks\\/[\\w-]+\\/fix-internal-links$/) && req.method === 'POST') {
          const taskId = url.split('/')[4];
          const task = downloadTasks.get(taskId);

          if (!task || !task.saveDir) {
            return sendJson(res, { error: 'Task not found or not completed' }, 404);
          }

          try {
            // 모든 HTML 파일 찾기
            const findHtmlFilesRecursive = async (dir: string): Promise<string[]> => {
              const files: string[] = [];
              try {
                const entries = await fs.readdir(dir, { withFileTypes: true });
                for (const entry of entries) {
                  const fullPath = path.join(dir, entry.name);
                  if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'screenshots' && entry.name !== 'html-modified') {
                    files.push(...await findHtmlFilesRecursive(fullPath));
                  } else if (entry.name.endsWith('.html') || entry.name.endsWith('.htm')) {
                    files.push(fullPath);
                  }
                }
              } catch (err) {
                console.error(\`[WebDownloader] Error scanning directory \${dir}:\`, err);
              }
              return files;
            };

            const htmlFiles = await findHtmlFilesRecursive(task.saveDir);
            let totalFixed = 0;
            let filesModified = 0;
            const results: Array<{ file: string; linksFixed: number }> = [];

            for (const filePath of htmlFiles) {
              try {
                let html = await fs.readFile(filePath, 'utf-8');
                let fixCount = 0;

                // Webflow 사이트 URL 감지
                const webflowMatch = html.match(/https?:\\/\\/([^"'\\s\\/]+\\.webflow\\.io)/i);
                if (webflowMatch) {
                  const webflowSiteUrl = webflowMatch[0];
                  const escapedUrl = webflowSiteUrl.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
                  const webflowLinkPattern = new RegExp(\`href=["']\${escapedUrl}(/[^"']*)?["']\`, 'gi');

                  html = html.replace(webflowLinkPattern, (match, urlPath) => {
                    if (!urlPath || urlPath === '/' || urlPath === '/index') {
                      return 'href="./index.html"';
                    }
                    const cleanPath = urlPath.replace(/^\\//, '').replace(/\\/$/, '');

                    if (cleanPath.includes('#')) {
                      const [pagePath, anchor] = cleanPath.split('#');
                      if (!pagePath) return \`href="#\${anchor}"\`;
                      const htmlPath = pagePath.includes('.') ? pagePath : \`\${pagePath}/index.html\`;
                      fixCount++;
                      return \`href="./\${htmlPath}#\${anchor}"\`;
                    }

                    const htmlPath = cleanPath.includes('.') ? cleanPath : \`\${cleanPath}/index.html\`;
                    fixCount++;
                    return \`href="./\${htmlPath}"\`;
                  });
                }

                // Framer 사이트 URL 감지
                const framerMatch = html.match(/https?:\\/\\/([^"'\\s\\/]+\\.framer\\.(?:website|ai))/i);
                if (framerMatch) {
                  const framerSiteUrl = framerMatch[0];
                  const escapedUrl = framerSiteUrl.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
                  const framerLinkPattern = new RegExp(\`href=["']\${escapedUrl}(/[^"']*)?["']\`, 'gi');

                  html = html.replace(framerLinkPattern, (match, urlPath) => {
                    if (!urlPath || urlPath === '/') {
                      return 'href="./index.html"';
                    }
                    const cleanPath = urlPath.replace(/^\\//, '').replace(/\\/$/, '');

                    if (cleanPath.includes('#')) {
                      const [pagePath, anchor] = cleanPath.split('#');
                      if (!pagePath) return \`href="#\${anchor}"\`;
                      const htmlPath = pagePath.includes('.') ? pagePath : \`\${pagePath}/index.html\`;
                      fixCount++;
                      return \`href="./\${htmlPath}#\${anchor}"\`;
                    }

                    const htmlPath = cleanPath.includes('.') ? cleanPath : \`\${cleanPath}/index.html\`;
                    fixCount++;
                    return \`href="./\${htmlPath}"\`;
                  });
                }

                if (fixCount > 0) {
                  await fs.writeFile(filePath, html, 'utf-8');
                  filesModified++;
                  totalFixed += fixCount;
                  results.push({
                    file: path.relative(task.saveDir, filePath),
                    linksFixed: fixCount,
                  });
                  console.log(\`[WebDownloader] Fixed \${fixCount} internal links in \${path.basename(filePath)}\`);
                }
              } catch (fileError) {
                console.error(\`[WebDownloader] Error processing \${filePath}:\`, fileError);
              }
            }

            return sendJson(res, {
              success: true,
              totalLinksFixed: totalFixed,
              filesModified,
              totalFilesScanned: htmlFiles.length,
              results,
            });
          } catch (error) {
            console.error('[WebDownloader] Fix internal links failed:', error);
            return sendJson(res, { error: String(error) }, 500);
          }
        }

        // Framer 애니메이션 수정 API (모든 페이지)`;

if (content.includes(searchText)) {
  content = content.replace(searchText, newEndpoint);
  fs.writeFileSync(filePath, content, 'utf-8');
  console.log('Successfully added fix-internal-links API endpoint');
} else {
  console.log('Search text not found. Content may have changed.');
  // Try to find where to insert
  const scanBrokenLinksEnd = content.indexOf("console.error('[WebDownloader] Scan broken links failed:'");
  if (scanBrokenLinksEnd === -1) {
    console.log('Could not find scan-broken-links endpoint');
  } else {
    console.log('Found scan-broken-links endpoint at index:', scanBrokenLinksEnd);
  }
}
