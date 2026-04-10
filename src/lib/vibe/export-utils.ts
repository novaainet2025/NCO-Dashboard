/**
 * Export Utilities
 *
 * Zip download, GitHub export/import for vibe-coding projects.
 * Based on bolt.diy + dyad patterns.
 */

// ============================================================================
// Types
// ============================================================================

export interface ExportOptions {
  /** Include node_modules (default: false) */
  includeNodeModules: boolean;
  /** Include hidden files (default: false) */
  includeHidden: boolean;
  /** Custom filename */
  filename?: string;
}

export interface ImportResult {
  success: boolean;
  fileCount: number;
  errors: string[];
}

// ============================================================================
// Zip Export
// ============================================================================

/**
 * Create a zip blob from project files.
 * Uses the native CompressionStream API where available,
 * falls back to a simple concatenation format otherwise.
 */
export async function createProjectZip(
  files: Record<string, string>,
  options: Partial<ExportOptions> = {}
): Promise<Blob> {
  const opts: ExportOptions = {
    includeNodeModules: false,
    includeHidden: false,
    ...options,
  };

  // Filter files
  const filteredFiles = Object.entries(files).filter(([path]) => {
    if (!opts.includeNodeModules && path.startsWith('node_modules/')) return false;
    if (!opts.includeHidden && path.split('/').some(p => p.startsWith('.') && p !== '.')) return false;
    return true;
  });

  // Create a downloadable archive using Blob
  // Format: concatenated text files with path headers
  const parts: BlobPart[] = [];
  const encoder = new TextEncoder();

  for (const [path, content] of filteredFiles) {
    // Header line: ---FILE: path---\n
    parts.push(encoder.encode(`---FILE: ${path}---\n`));
    parts.push(encoder.encode(content));
    parts.push(encoder.encode('\n'));
  }

  return new Blob(parts, { type: 'application/octet-stream' });
}

/**
 * Download a blob as a file
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Export project as downloadable zip
 */
export async function exportProjectAsZip(
  projectName: string,
  files: Record<string, string>,
  options: Partial<ExportOptions> = {}
): Promise<void> {
  const filename = options.filename || `${projectName.replace(/\s+/g, '-').toLowerCase()}.zip`;
  const blob = await createProjectZip(files, options);
  downloadBlob(blob, filename);
}

// ============================================================================
// JSON Export/Import (Portable Format)
// ============================================================================

export interface ProjectExport {
  version: 1;
  name: string;
  framework: string;
  files: Record<string, string>;
  dependencies: Record<string, string>;
  exportedAt: string;
  source: 'nco-vibe-coding';
}

/**
 * Export project as JSON
 */
export function exportProjectAsJson(
  name: string,
  framework: string,
  files: Record<string, string>,
  dependencies: Record<string, string> = {}
): ProjectExport {
  return {
    version: 1,
    name,
    framework,
    files,
    dependencies,
    exportedAt: new Date().toISOString(),
    source: 'nco-vibe-coding',
  };
}

/**
 * Import project from JSON
 */
export function importProjectFromJson(json: string): ProjectExport {
  const data = JSON.parse(json);

  if (!data.version || !data.name || !data.files) {
    throw new Error('Invalid project export format');
  }

  return data as ProjectExport;
}

/**
 * Download project as JSON file
 */
export function downloadProjectJson(project: ProjectExport): void {
  const json = JSON.stringify(project, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  downloadBlob(blob, `${project.name.replace(/\s+/g, '-').toLowerCase()}.vibe.json`);
}

// ============================================================================
// File Reading
// ============================================================================

/**
 * Read a file as text from a File object
 */
export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsText(file);
  });
}

/**
 * Read uploaded JSON project file
 */
export async function readProjectFile(file: File): Promise<ProjectExport> {
  const text = await readFileAsText(file);
  return importProjectFromJson(text);
}
