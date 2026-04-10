
import { issueLogger } from '../src/lib/issue-logger';

async function registerIssues() {
  console.log('Registering Web Downloader issues...');

  await issueLogger.log('Web Downloader: Extraction Failure', {
    description: 'Skill and Component extraction is unreliable. Regex-based matching fails on complex DOM structures.',
    severity: 'high',
    category: 'general',
    tags: ['web-downloader', 'extraction', 'parsing'],
    source: 'system-check'
  });

  await issueLogger.log('Web Downloader: Preview Broken', {
    description: 'Preview generation renders messy output. CSS paths are likely broken.',
    severity: 'medium',
    category: 'general',
    tags: ['web-downloader', 'preview', 'css'],
    source: 'system-check'
  });

  await issueLogger.log('Web Downloader: Migration Errors', {
    description: 'Next.js migration fails due to unresolved dependencies.',
    severity: 'high',
    category: 'configuration',
    tags: ['web-downloader', 'migration', 'nextjs'],
    source: 'system-check'
  });

  console.log('Issues registered successfully.');
}

registerIssues().catch(console.error);
