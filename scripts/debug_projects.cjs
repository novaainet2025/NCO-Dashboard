
const fs = require('fs');
const path = require('path');

const DOWNLOADS_DIR = path.join(process.cwd(), 'downloads');

async function checkProjects() {
  console.log('Checking downloads dir:', DOWNLOADS_DIR);
  try {
    const entries = fs.readdirSync(DOWNLOADS_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && entry.name.endsWith('-nextjs')) {
        console.log('Found candidate:', entry.name);
        const projectPath = path.join(DOWNLOADS_DIR, entry.name);
        const packageJsonPath = path.join(projectPath, 'package.json');
        
        try {
            fs.accessSync(packageJsonPath);
            console.log('  - VALID: package.json exists');
        } catch (e) {
            console.log('  - INVALID: package.json missing');
        }
      }
    }
  } catch (e) {
    console.error('Error:', e);
  }
}

checkProjects();
