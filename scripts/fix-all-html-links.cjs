/**
 * Fix ALL Webflow internal links in ALL files (including those without .html extension)
 */
const fs = require('fs');
const path = require('path');

const downloadsDir = path.join(__dirname, '..', 'downloads');

// Find all potential HTML files (check content)
function findAllFiles(dir, depth = 0) {
  if (depth > 10) return []; // Prevent infinite recursion
  const files = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'screenshots' && entry.name !== 'node_modules') {
        files.push(...findAllFiles(fullPath, depth + 1));
      } else if (entry.isFile()) {
        // Check if file contains HTML
        try {
          const content = fs.readFileSync(fullPath, 'utf-8').slice(0, 100);
          if (content.includes('<!DOCTYPE html') || content.includes('<html')) {
            files.push(fullPath);
          }
        } catch (e) {
          // Skip unreadable files
        }
      }
    }
  } catch (err) {
    // Skip unreadable directories
  }
  return files;
}

// Get relative path depth
function getRelativePrefix(filePath, baseDir) {
  const relativePath = path.relative(baseDir, path.dirname(filePath));
  const depth = relativePath ? relativePath.split(path.sep).length : 0;
  return depth > 0 ? '../'.repeat(depth) : './';
}

// Process file
function processFile(filePath, downloadDir) {
  let html = fs.readFileSync(filePath, 'utf-8');
  let fixCount = 0;
  const fileName = path.relative(downloadDir, filePath);

  // Detect ALL Webflow site URLs
  const webflowMatches = html.match(/https?:\/\/[^"'\s\/]+\.webflow\.io/gi) || [];
  const uniqueUrls = [...new Set(webflowMatches)];

  if (uniqueUrls.length === 0) return { filePath: fileName, fixCount: 0 };

  const prefix = getRelativePrefix(filePath, downloadDir);

  for (const webflowSiteUrl of uniqueUrls) {
    const escapedUrl = webflowSiteUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Fix href links
    const hrefPattern = new RegExp(`href=["']${escapedUrl}(/[^"']*)?["']`, 'gi');
    html = html.replace(hrefPattern, (match, urlPath) => {
      if (!urlPath || urlPath === '/' || urlPath === '/index') {
        fixCount++;
        return `href="${prefix}index.html"`;
      }
      const cleanPath = urlPath.replace(/^\//, '').replace(/\/$/, '');
      if (cleanPath.includes('#')) {
        const [pagePath, anchor] = cleanPath.split('#');
        if (!pagePath) return `href="#${anchor}"`;
        const htmlPath = pagePath.includes('.') ? pagePath : `${pagePath}/index.html`;
        fixCount++;
        return `href="${prefix}${htmlPath}#${anchor}"`;
      }
      const htmlPath = cleanPath.includes('.') ? cleanPath : `${cleanPath}/index.html`;
      fixCount++;
      return `href="${prefix}${htmlPath}"`;
    });

    // Fix src links
    const srcPattern = new RegExp(`src=["']${escapedUrl}/([^"']+)["']`, 'gi');
    html = html.replace(srcPattern, (match, resourcePath) => {
      fixCount++;
      return `src="${prefix}${resourcePath}"`;
    });
  }

  if (fixCount > 0) {
    fs.writeFileSync(filePath, html, 'utf-8');
  }

  return { filePath: fileName, fixCount };
}

// Main
console.log('='.repeat(70));
console.log('FIXING ALL WEBFLOW LINKS (INCLUDING NON-.HTML FILES)');
console.log('='.repeat(70));

const downloadDirs = fs.readdirSync(downloadsDir, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name.startsWith('dl-'))
  .map(d => path.join(downloadsDir, d.name));

console.log(`Found ${downloadDirs.length} download directories\n`);

let grandTotal = 0;

for (const downloadDir of downloadDirs) {
  const dirName = path.basename(downloadDir);
  const files = findAllFiles(downloadDir);
  let dirTotal = 0;

  for (const file of files) {
    const result = processFile(file, downloadDir);
    if (result.fixCount > 0) {
      dirTotal += result.fixCount;
    }
  }

  if (dirTotal > 0) {
    console.log(`[${dirName}] Fixed ${dirTotal} additional links`);
    grandTotal += dirTotal;
  }
}

console.log('\n' + '='.repeat(70));
console.log(`ADDITIONAL TOTAL: ${grandTotal} links fixed`);
console.log('='.repeat(70));

// Final verification
console.log('\n--- FINAL VERIFICATION ---');
let remaining = 0;
for (const downloadDir of downloadDirs) {
  const files = findAllFiles(downloadDir);
  for (const file of files) {
    const html = fs.readFileSync(file, 'utf-8');
    const matches = html.match(/href=["']https:\/\/[^"']+\.webflow\.io[^"']*["']/gi) || [];
    remaining += matches.length;
  }
}
console.log(`Remaining external href links: ${remaining}`);
