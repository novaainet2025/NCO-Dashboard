/**
 * Fix API paths in downloaded HTML files for standalone usage
 * Converts /api/downloader/file?path=... to relative paths
 */
const fs = require('fs');
const path = require('path');

const taskId = process.argv[2];
if (!taskId) {
  console.error('Usage: node fix-api-paths.cjs <taskId>');
  process.exit(1);
}

const downloadDir = path.join(__dirname, '..', 'downloads', taskId);

// Find all HTML files recursively
function findHtmlFiles(dir) {
  const files = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'screenshots') {
        files.push(...findHtmlFiles(fullPath));
      } else if (entry.name.endsWith('.html')) {
        files.push(fullPath);
      }
    }
  } catch (err) {}
  return files;
}

// Get relative prefix based on HTML file location
function getRelativePrefix(htmlFilePath) {
  const htmlDir = path.dirname(htmlFilePath);
  const relativeFromDownload = path.relative(downloadDir, htmlDir);
  const levels = relativeFromDownload ? relativeFromDownload.split(path.sep).length : 0;
  return levels > 0 ? '../'.repeat(levels) : './';
}

// Process HTML file
function processHtmlFile(filePath) {
  let html = fs.readFileSync(filePath, 'utf-8');
  let fixCount = 0;
  const originalHtml = html;
  const prefix = getRelativePrefix(filePath);

  // Pattern 1: /api/downloader/file?path=%2F... (URL encoded)
  // Extract the resource path after the taskId
  const apiFilePattern = /(?:src|href)=["'](\/api\/downloader\/file\?path=[^"']+)["']/gi;
  html = html.replace(apiFilePattern, (match, apiPath) => {
    try {
      // Decode the URL
      const decodedPath = decodeURIComponent(apiPath);
      // Extract the part after the taskId
      const taskIdIndex = decodedPath.indexOf(taskId);
      if (taskIdIndex === -1) return match;

      const resourcePath = decodedPath.substring(taskIdIndex + taskId.length + 1);
      fixCount++;

      // Determine attribute (src or href)
      const attr = match.startsWith('src') ? 'src' : 'href';
      return `${attr}="${prefix}${resourcePath}"`;
    } catch (e) {
      return match;
    }
  });

  // Pattern 2: /api/downloader/preview/{taskId}/...
  const apiPreviewPattern = new RegExp(
    `((?:src|href)=["'])/api/downloader/preview/${taskId.replace(/-/g, '[-]')}/([^"']+)(["'])`,
    'gi'
  );
  html = html.replace(apiPreviewPattern, (match, attrStart, resourcePath, quote) => {
    fixCount++;
    return `${attrStart}${prefix}${resourcePath}${quote}`;
  });

  // Pattern 3: style url() with API paths
  const styleUrlPattern = /url\(['"]?(\/api\/downloader\/[^)'\"]+)['"]?\)/gi;
  html = html.replace(styleUrlPattern, (match, apiPath) => {
    try {
      const decodedPath = decodeURIComponent(apiPath);
      const taskIdIndex = decodedPath.indexOf(taskId);
      if (taskIdIndex === -1) return match;

      const resourcePath = decodedPath.substring(taskIdIndex + taskId.length + 1);
      fixCount++;
      return `url('${prefix}${resourcePath}')`;
    } catch (e) {
      return match;
    }
  });

  // Pattern 4: srcset with API paths
  html = html.replace(/srcset=["']([^"']+)["']/gi, (match, srcsetValue) => {
    let modified = false;
    const newSrcset = srcsetValue.replace(/\/api\/downloader\/[^\s,]+/g, (apiPath) => {
      try {
        const decodedPath = decodeURIComponent(apiPath);
        const taskIdIndex = decodedPath.indexOf(taskId);
        if (taskIdIndex === -1) return apiPath;

        const resourcePath = decodedPath.substring(taskIdIndex + taskId.length + 1);
        modified = true;
        return `${prefix}${resourcePath}`;
      } catch (e) {
        return apiPath;
      }
    });
    if (modified) fixCount++;
    return `srcset="${newSrcset}"`;
  });

  // Pattern 5: Catch-all for any remaining API paths (standalone or in attributes)
  const catchAllPattern = /(\/api\/downloader\/file\?path=[^"'\s>]+)/g;
  html = html.replace(catchAllPattern, (match) => {
    try {
      const decodedPath = decodeURIComponent(match);
      const taskIdIndex = decodedPath.indexOf(taskId);
      if (taskIdIndex === -1) return match;

      const resourcePath = decodedPath.substring(taskIdIndex + taskId.length + 1);
      fixCount++;
      return `${prefix}${resourcePath}`;
    } catch (e) {
      return match;
    }
  });

  if (html !== originalHtml) {
    fs.writeFileSync(filePath, html, 'utf-8');
    console.log(`[${path.relative(downloadDir, filePath)}] Fixed ${fixCount} paths`);
  }

  return { fixCount };
}

// Main
console.log('='.repeat(60));
console.log(`Fixing API paths in: ${downloadDir}`);
console.log('='.repeat(60));

if (!fs.existsSync(downloadDir)) {
  console.error('Download directory not found:', downloadDir);
  process.exit(1);
}

const htmlFiles = findHtmlFiles(downloadDir);
console.log(`Found ${htmlFiles.length} HTML files\n`);

let totalFixed = 0;
let filesModified = 0;

for (const file of htmlFiles) {
  const result = processHtmlFile(file);
  totalFixed += result.fixCount;
  if (result.fixCount > 0) filesModified++;
}

console.log('\n' + '='.repeat(60));
console.log(`Total paths fixed: ${totalFixed}`);
console.log(`Files modified: ${filesModified}`);
console.log('='.repeat(60));
