/**
 * Migration Bridge
 * Connects the Downloader API with the Next.js Migrator
 */

import { migrateToNextJs, MigrationResult } from './nextjs-migrator';

import { systemLogger } from '../logger';
export async function performClientSideMigration(taskId: string): Promise<MigrationResult> {
  // 1. Fetch the analyzed data (which contains the downloaded HTML)
  const response = await fetch(`/api/downloader/tasks/${taskId}/comprehensive-analysis`);
  
  if (!response.ok) {
    throw new Error(`Failed to fetch analysis data: ${response.statusText}`);
  }

  const data = await response.json();
  
  // 2. Extract HTML files from the first page (or all pages)
  // The API structure returns { pages: [ { htmlFiles: [...] } ] }
  const htmlFiles: Array<{ path: string; content: string }> = [];
  const baseUrl = data.pages?.[0]?.url || 'http://localhost';

  if (data.pages && Array.isArray(data.pages)) {
    for (const page of data.pages) {
      if (page.htmlFiles) {
        for (const file of page.htmlFiles) {
          if (file.content) {
            htmlFiles.push({
              path: file.path || 'index.html',
              content: file.content
            });
          }
        }
      }
    }
  }

  if (htmlFiles.length === 0) {
    throw new Error('No HTML files found in the analysis data');
  }

  // 3. Run the migration logic
  systemLogger.info(`Starting migration for ${htmlFiles.length} files...`);
  const result = migrateToNextJs(htmlFiles, baseUrl);
  
  return result;
}
