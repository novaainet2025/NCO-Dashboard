/**
 * Normalize paths in downloaded HTML files for standalone usage
 * Converts /api/downloader/preview/... paths to relative paths
 * Also handles srcset attributes
 */
const fs = require('fs');
const path = require('path');

const taskId = process.argv[2] || 'dl-1766561622702-7enigz2';
const downloadDir = path.join(__dirname, '..', 'downloads', taskId);

// Find all HTML files recursively
function findHtmlFiles(dir) {
  const files = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'screenshots' && entry.name !== 'html-modified') {
        files.push(...findHtmlFiles(fullPath));
      } else if (entry.name.endsWith('.html') || entry.name.endsWith('.htm')) {
        files.push(fullPath);
      }
    }
  } catch (err) {
    console.error('Error scanning directory:', err);
  }
  return files;
}

// Calculate relative path from HTML file to resource
function getRelativePath(htmlFilePath) {
  const htmlDir = path.dirname(htmlFilePath);
  const relativeFromDownload = path.relative(downloadDir, htmlDir);

  // Count directory levels
  const levels = relativeFromDownload ? relativeFromDownload.split(path.sep).length : 0;
  const prefix = levels > 0 ? '../'.repeat(levels) : './';

  return prefix;
}

// Process HTML file
function processHtmlFile(filePath) {
  let html = fs.readFileSync(filePath, 'utf-8');
  let fixCount = 0;
  const originalHtml = html;

  // Get relative prefix based on file location
  const prefix = getRelativePath(filePath);

  // Escape taskId for regex
  const escapedTaskId = taskId.replace(/[-]/g, '[-]');

  // Pattern 1: src/href with /api/downloader/preview/{taskId}/...
  const apiPreviewPattern = new RegExp(
    `((?:src|href)=["'])/api/downloader/preview/${escapedTaskId}/([^"']+)(["'])`,
    'gi'
  );
  html = html.replace(apiPreviewPattern, (match, attrStart, resourcePath, quote) => {
    fixCount++;
    return `${attrStart}${prefix}${resourcePath}${quote}`;
  });

  // Pattern 2: /api/downloader/file?path=...{taskId}/...
  const apiFilePattern = new RegExp(
    `/api/downloader/file\\?path=[^"']*${escapedTaskId}/([^"'\\s,]+)`,
    'gi'
  );
  html = html.replace(apiFilePattern, (match, resourcePath) => {
    fixCount++;
    return `${prefix}${decodeURIComponent(resourcePath)}`;
  });

  // Pattern 3: srcset with /api/downloader/preview/{taskId}/...
  // srcset format: "url1 1x, url2 2x" or "url1 500w, url2 1000w"
  const srcsetPattern = /srcset=["']([^"']+)["']/gi;
  html = html.replace(srcsetPattern, (match, srcsetValue) => {
    let modified = false;
    const newSrcset = srcsetValue.replace(
      new RegExp(`/api/downloader/preview/${escapedTaskId}/([^\\s,]+)`, 'gi'),
      (innerMatch, resourcePath) => {
        modified = true;
        return `${prefix}${resourcePath}`;
      }
    );
    if (modified) {
      fixCount++;
      return `srcset="${newSrcset}"`;
    }
    return match;
  });

  // Pattern 4: style url() with /api/downloader/...
  const styleUrlPattern = new RegExp(
    `url\\(['"]?/api/downloader/(?:preview/${escapedTaskId}/|file\\?path=[^)]*${escapedTaskId}/)([^)'\"]+)['"]?\\)`,
    'gi'
  );
  html = html.replace(styleUrlPattern, (match, resourcePath) => {
    fixCount++;
    return `url('${prefix}${decodeURIComponent(resourcePath)}')`;
  });

  if (html !== originalHtml) {
    fs.writeFileSync(filePath, html, 'utf-8');
    console.log(`[${path.relative(downloadDir, filePath)}] Fixed ${fixCount} paths (prefix: ${prefix})`);
  }

  return { filePath: path.relative(downloadDir, filePath), fixCount };
}

// Main
console.log('='.repeat(60));
console.log(`Normalizing paths in: ${downloadDir}`);
console.log('='.repeat(60));

if (!fs.existsSync(downloadDir)) {
  console.error('Download directory not found:', downloadDir);
  process.exit(1);
}

const htmlFiles = findHtmlFiles(downloadDir);
console.log(`Found ${htmlFiles.length} HTML files`);

let totalFixed = 0;
const results = [];

for (const file of htmlFiles) {
  const result = processHtmlFile(file);
  results.push(result);
  totalFixed += result.fixCount;
}

console.log('\n' + '='.repeat(60));
console.log(`Total paths normalized: ${totalFixed}`);
console.log(`Files modified: ${results.filter(r => r.fixCount > 0).length}`);
console.log('='.repeat(60));
