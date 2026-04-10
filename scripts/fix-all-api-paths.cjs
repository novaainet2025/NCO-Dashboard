/**
 * Fix ALL API paths in ALL downloads for standalone usage
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const downloadsDir = path.join(__dirname, '..', 'downloads');

// Get all download directories
const downloadDirs = fs.readdirSync(downloadsDir, { withFileTypes: true })
  .filter(d => d.isDirectory() && d.name.startsWith('dl-'))
  .map(d => d.name);

console.log('='.repeat(70));
console.log('FIXING ALL API PATHS IN ALL DOWNLOADS');
console.log('='.repeat(70));
console.log(`Found ${downloadDirs.length} download directories\n`);

let grandTotal = 0;

for (const taskId of downloadDirs) {
  try {
    const result = execSync(`node "${path.join(__dirname, 'fix-api-paths.cjs')}" "${taskId}"`, {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe']
    });

    // Extract total from output
    const match = result.match(/Total paths fixed: (\d+)/);
    if (match && parseInt(match[1]) > 0) {
      console.log(`[${taskId}] Fixed ${match[1]} paths`);
      grandTotal += parseInt(match[1]);
    }
  } catch (err) {
    // Skip errors silently
  }
}

console.log('\n' + '='.repeat(70));
console.log(`GRAND TOTAL: ${grandTotal} API paths fixed`);
console.log('='.repeat(70));
