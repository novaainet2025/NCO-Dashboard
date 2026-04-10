/**
 * Fix ALL Webflow internal links in ALL downloaded HTML files
 * Converts absolute URLs to relative paths across ALL downloads
 */
const fs = require('fs');
const path = require('path');

const downloadsDir = path.join(__dirname, '..', 'downloads');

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

// Process HTML file
function processHtmlFile(filePath, downloadDir) {
  let html = fs.readFileSync(filePath, 'utf-8');
  let fixCount = 0;
  const fileName = path.relative(downloadDir, filePath);

  // Detect ALL Webflow site URLs in this file
  const webflowMatches = html.match(/https?:\/\/[^"'\s\/]+\.webflow\.io/gi) || [];
  const uniqueUrls = [...new Set(webflowMatches)];

  if (uniqueUrls.length === 0) {
    return { filePath: fileName, fixCount: 0, skipped: true };
  }

  const prefix = getRelativePrefix(filePath, downloadDir);

  for (const webflowSiteUrl of uniqueUrls) {
    // Escape special regex characters
    const escapedUrl = webflowSiteUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Fix href links
    const hrefPattern = new RegExp(`href=["']${escapedUrl}(/[^"']*)?["']`, 'gi');
    html = html.replace(hrefPattern, (match, urlPath) => {
      if (!urlPath || urlPath === '/' || urlPath === '/index') {
        fixCount++;
        return `href="${prefix}index.html"`;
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
        return `href="${prefix}${htmlPath}#${anchor}"`;
      }

      // Directory structure: /about-v1 -> about-v1/index.html
      const htmlPath = cleanPath.includes('.') ? cleanPath : `${cleanPath}/index.html`;
      fixCount++;
      return `href="${prefix}${htmlPath}"`;
    });

    // Fix src links (images, scripts)
    const srcPattern = new RegExp(`src=["']${escapedUrl}/([^"']+)["']`, 'gi');
    html = html.replace(srcPattern, (match, resourcePath) => {
      fixCount++;
      return `src="${prefix}${resourcePath}"`;
    });
  }

  if (fixCount > 0) {
    fs.writeFileSync(filePath, html, 'utf-8');
  }

  return { filePath: fileName, fixCount, skipped: false };
}

// Main
console.log('='.repeat(70));
console.log('FIXING ALL WEBFLOW LINKS IN ALL DOWNLOADS');
console.log('='.repeat(70));

// Get all download directories
const downloadDirs = fs.readdirSync(downloadsDir, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name.startsWith('dl-'))
  .map(d => path.join(downloadsDir, d.name));

console.log(`Found ${downloadDirs.length} download directories\n`);

let grandTotalFixed = 0;
let grandTotalFiles = 0;

for (const downloadDir of downloadDirs) {
  const dirName = path.basename(downloadDir);
  const htmlFiles = findHtmlFiles(downloadDir);

  if (htmlFiles.length === 0) continue;

  let totalFixed = 0;
  let filesProcessed = 0;

  for (const file of htmlFiles) {
    const result = processHtmlFile(file, downloadDir);
    if (!result.skipped && result.fixCount > 0) {
      totalFixed += result.fixCount;
      filesProcessed++;
    }
  }

  if (totalFixed > 0) {
    console.log(`[${dirName}] Fixed ${totalFixed} links in ${filesProcessed} files`);
    grandTotalFixed += totalFixed;
    grandTotalFiles += filesProcessed;
  }
}

console.log('\n' + '='.repeat(70));
console.log(`GRAND TOTAL: ${grandTotalFixed} links fixed in ${grandTotalFiles} files`);
console.log('='.repeat(70));

// Verification: Check remaining external links
console.log('\n--- VERIFICATION: Checking for remaining external links ---');
let remainingCount = 0;
for (const downloadDir of downloadDirs) {
  const htmlFiles = findHtmlFiles(downloadDir);
  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf-8');
    const matches = html.match(/href=["']https:\/\/[^"']+\.webflow\.io[^"']*["']/gi) || [];
    if (matches.length > 0) {
      remainingCount += matches.length;
      console.log(`[${path.relative(downloadsDir, file)}] ${matches.length} external links remain`);
    }
  }
}

if (remainingCount === 0) {
  console.log('✅ ALL external Webflow links have been fixed!');
} else {
  console.log(`\n⚠️ ${remainingCount} external links still remain (may be intentional external links)`);
}
