/**
 * Fix Webflow internal links in downloaded HTML files
 * Converts absolute URLs to relative paths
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

// Process HTML file
function processHtmlFile(filePath) {
  let html = fs.readFileSync(filePath, 'utf-8');
  let fixCount = 0;

  // Detect Webflow site URL
  const webflowMatch = html.match(/https?:\/\/([^"'\s\/]+\.webflow\.io)/i);
  if (!webflowMatch) {
    return { filePath, fixCount: 0, skipped: true };
  }

  const webflowSiteUrl = webflowMatch[0];
  console.log(`[${path.basename(filePath)}] Found Webflow URL: ${webflowSiteUrl}`);

  // Escape special regex characters
  const escapedUrl = webflowSiteUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const webflowLinkPattern = new RegExp(`href=["']${escapedUrl}(/[^"']*)?["']`, 'gi');

  html = html.replace(webflowLinkPattern, (match, urlPath) => {
    if (!urlPath || urlPath === '/' || urlPath === '/index') {
      return 'href="./index.html"';
    }
    // Clean path
    const cleanPath = urlPath.replace(/^\//, '').replace(/\/$/, '');

    // Handle anchor (#)
    if (cleanPath.includes('#')) {
      const [pagePath, anchor] = cleanPath.split('#');
      if (!pagePath) {
        return `href="#${anchor}"`;
      }
      const htmlPath = pagePath.includes('.') ? pagePath : `${pagePath}/index.html`;
      fixCount++;
      return `href="./${htmlPath}#${anchor}"`;
    }

    // Directory structure: /about-v1 -> about-v1/index.html
    const htmlPath = cleanPath.includes('.') ? cleanPath : `${cleanPath}/index.html`;
    fixCount++;
    return `href="./${htmlPath}"`;
  });

  if (fixCount > 0) {
    fs.writeFileSync(filePath, html, 'utf-8');
    console.log(`[${path.basename(filePath)}] Fixed ${fixCount} links`);
  }

  return { filePath, fixCount, skipped: false };
}

// Main
console.log('='.repeat(60));
console.log(`Fixing Webflow links in: ${downloadDir}`);
console.log('='.repeat(60));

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
console.log(`Total links fixed: ${totalFixed}`);
console.log(`Files processed: ${results.filter(r => !r.skipped).length}`);
console.log(`Files skipped: ${results.filter(r => r.skipped).length}`);
console.log('='.repeat(60));
