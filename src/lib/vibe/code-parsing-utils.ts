import { vibeLogger } from '../logger';
import { extractAllFencedCodeBlocks } from '../vibe/search-replace-parser';

// Built-in Node.js modules that don't need npm install
const NODE_BUILTINS = new Set([
    'assert', 'buffer', 'child_process', 'cluster', 'console', 'constants',
    'crypto', 'dgram', 'dns', 'domain', 'events', 'fs', 'http', 'https',
    'module', 'net', 'os', 'path', 'perf_hooks', 'process', 'punycode',
    'querystring', 'readline', 'repl', 'stream', 'string_decoder', 'sys',
    'timers', 'tls', 'tty', 'url', 'util', 'v8', 'vm', 'worker_threads', 'zlib',
    // Node prefixed
    'node:assert', 'node:buffer', 'node:child_process', 'node:crypto',
    'node:events', 'node:fs', 'node:http', 'node:https', 'node:net',
    'node:os', 'node:path', 'node:process', 'node:stream', 'node:url',
    'node:util', 'node:worker_threads', 'node:zlib',
]);

// Default packages included in Vibe React project template
const DEFAULT_PROJECT_PACKAGES = new Set([
    'react', 'react-dom', 'framer-motion', 'react-router-dom',
    'lucide-react', 'clsx', 'tailwind-merge',
    // devDependencies
    '@vitejs/plugin-react', 'vite', 'tailwindcss', 'postcss', 'autoprefixer',
    'typescript', '@types/react', '@types/react-dom',
]);

export interface ExtractedDependency {
    name: string;
    importedAs: string;
    source: 'import' | 'require';
}

/**
 * Extract external npm dependencies from code that are NOT built-in or already in project.
 * Parses import/require statements and filters out relative paths, builtins, and defaults.
 */
export function extractDependencies(
    code: string,
    existingPackages?: Set<string> | string[]
): ExtractedDependency[] {
    const existing = existingPackages instanceof Set
        ? existingPackages
        : new Set([...DEFAULT_PROJECT_PACKAGES, ...(existingPackages || [])]);

    const deps: ExtractedDependency[] = [];
    const seen = new Set<string>();

    // Pattern 1: ES import - import X from 'package'
    const importRegex = /import\s+(?:(?:\{[^}]*\}|[\w*]+(?:\s*,\s*\{[^}]*\})?)\s+from\s+)?['"]([^'"]+)['"]/g;
    let match: RegExpExecArray | null;
    while ((match = importRegex.exec(code)) !== null) {
        const specifier = match[1];
        const pkgName = resolvePackageName(specifier);
        if (pkgName && !seen.has(pkgName)) {
            seen.add(pkgName);
            deps.push({ name: pkgName, importedAs: specifier, source: 'import' });
        }
    }

    // Pattern 2: Dynamic import - import('package')
    const dynamicImportRegex = /import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((match = dynamicImportRegex.exec(code)) !== null) {
        const specifier = match[1];
        const pkgName = resolvePackageName(specifier);
        if (pkgName && !seen.has(pkgName)) {
            seen.add(pkgName);
            deps.push({ name: pkgName, importedAs: specifier, source: 'import' });
        }
    }

    // Pattern 3: require('package')
    const requireRegex = /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
    while ((match = requireRegex.exec(code)) !== null) {
        const specifier = match[1];
        const pkgName = resolvePackageName(specifier);
        if (pkgName && !seen.has(pkgName)) {
            seen.add(pkgName);
            deps.push({ name: pkgName, importedAs: specifier, source: 'require' });
        }
    }

    // Filter: remove relative paths, builtins, existing packages
    return deps.filter(dep => {
        if (dep.importedAs.startsWith('.') || dep.importedAs.startsWith('/')) return false;
        if (NODE_BUILTINS.has(dep.name) || NODE_BUILTINS.has(dep.importedAs)) return false;
        if (existing.has(dep.name)) return false;
        return true;
    });
}

/**
 * Resolve npm package name from an import specifier.
 * Handles scoped packages (@org/pkg) and deep imports (pkg/sub/path).
 */
function resolvePackageName(specifier: string): string | null {
    if (!specifier || specifier.startsWith('.') || specifier.startsWith('/')) return null;

    // Scoped package: @org/pkg or @org/pkg/sub
    if (specifier.startsWith('@')) {
        const parts = specifier.split('/');
        if (parts.length >= 2) return `${parts[0]}/${parts[1]}`;
        return null;
    }

    // Regular package: pkg or pkg/sub/path
    return specifier.split('/')[0];
}

/**
 * Extract dependencies from multiple code blocks/files at once.
 * Returns deduplicated list of packages to install.
 */
export function extractDependenciesFromMultipleFiles(
    files: Array<{ path: string; content: string }>,
    existingPackages?: Set<string> | string[]
): string[] {
    const allDeps = new Set<string>();
    for (const file of files) {
        // Only scan JS/TS files for dependencies
        if (!file.path.match(/\.(jsx?|tsx?|mjs|cjs)$/)) continue;
        const deps = extractDependencies(file.content, existingPackages);
        for (const dep of deps) {
            allDeps.add(dep.name);
        }
    }
    return [...allDeps].sort();
}

/**
 * Detect if content is a markdown document rather than executable code.
 * AI sometimes returns full markdown documentation with embedded code blocks
 * instead of raw code.
 */
export function isMarkdownDocument(content: string, filePath: string): boolean {
    // Only check code files
    if (!filePath.match(/\.(jsx?|tsx?|css|html|vue|svelte)$/)) return false;

    const trimmed = content.trim();
    if (trimmed.length === 0) return false;

    // Quick check: if it starts with valid code syntax, it's NOT markdown
    const codeStarters = [
        'import ', 'export ', 'function ', 'const ', 'let ', 'var ', 'class ',
        '//', '/*', '<', '@', '{', '(', '"use ', "'use ", '#!/'
    ];
    if (codeStarters.some(s => trimmed.startsWith(s))) return false;

    // Markdown indicators
    const hasMarkdownHeadings = /^#{1,6}\s+/m.test(trimmed);
    const hasCodeFences = /^```/m.test(trimmed);
    const firstLine = trimmed.split('\n')[0];

    // Pattern 1: Markdown headings + code fences = definitely markdown
    if (hasMarkdownHeadings && hasCodeFences) return true;

    // Pattern 2: AI preamble patterns (multilingual)
    const aiPreamblePatterns = [
        /^(Okay|Sure|Here|I('ll| will)|Let me|Below|The following|This|Alright|Great)/i,
        /^(네|알겠|이|다음|좋|아래|생성|수정|만들|코드)/,
        /^(This (is|creates?|implements?|shows?|defines?))/i,
        /^(I've (created|updated|modified|generated|written))/i,
        /^(Here's|Here is|Below is|Following is)/i,
    ];
    const looksLikeAIPreamble = aiPreamblePatterns.some(p => p.test(firstLine));

    if (looksLikeAIPreamble && hasCodeFences) return true;
    // AI text without code fences and no code-like content
    if (looksLikeAIPreamble && !trimmed.includes('import ') && !trimmed.includes('export ') && trimmed.length > 200) {
        return true;
    }

    // Pattern 3: First line is natural language text followed by code fences
    const firstLineIsText = firstLine.length > 20 &&
        !/[(){}=;]/.test(firstLine) &&
        !firstLine.startsWith('#');
    if (firstLineIsText && hasCodeFences) return true;

    // Pattern 4: Contains multiple code fences (likely explanation with multiple blocks)
    const fenceCount = (trimmed.match(/^```/gm) || []).length;
    if (fenceCount >= 4) return true; // 2+ code blocks (open+close each)

    return false;
}

/**
 * Validate extracted code has balanced braces/brackets and looks like real code.
 */
export function isValidCodeBlock(code: string, ext: string): boolean {
    if (!code || code.length < 10) return false;

    // For CSS, check for balanced braces
    if (ext === 'css' || ext === 'scss') {
        const open = (code.match(/{/g) || []).length;
        const close = (code.match(/}/g) || []).length;
        return Math.abs(open - close) <= 1; // Allow 1 off for partial blocks
    }

    // For JS/TS/JSX/TSX, check balanced braces and parentheses
    if (['js', 'jsx', 'ts', 'tsx'].includes(ext)) {
        const braceOpen = (code.match(/{/g) || []).length;
        const braceClose = (code.match(/}/g) || []).length;
        const parenOpen = (code.match(/\(/g) || []).length;
        const parenClose = (code.match(/\)/g) || []).length;
        // Allow small imbalance (AI might have trailing text)
        return Math.abs(braceOpen - braceClose) <= 2 && Math.abs(parenOpen - parenClose) <= 2;
    }

    return true; // For other extensions, accept as-is
}

/**
 * Extract the most relevant code block from a markdown document.
 * Finds the code block that matches the target file path.
 */
export function extractCodeFromMarkdown(markdown: string, targetPath: string): string {
    const blocks = extractAllFencedCodeBlocks(markdown);
    if (blocks.length === 0) return markdown; // No code blocks found, return as-is

    const fileName = targetPath.split('/').pop()?.toLowerCase() || '';
    const ext = fileName.split('.').pop() || '';

    // Strategy 1: Exact file path match (highest confidence)
    const exactPathMatch = blocks.find(b =>
        b.filePath?.toLowerCase() === targetPath.toLowerCase() ||
        b.filePath?.toLowerCase().endsWith('/' + fileName)
    );
    if (exactPathMatch && isValidCodeBlock(exactPathMatch.code, ext)) return exactPathMatch.code;

    // Strategy 2: Partial path match
    const pathMatch = blocks.find(b => b.filePath?.toLowerCase().includes(fileName));
    if (pathMatch && isValidCodeBlock(pathMatch.code, ext)) return pathMatch.code;

    // Strategy 3: Find block matching the target file's language/extension
    const langMap: Record<string, string[]> = {
        jsx: ['jsx', 'javascript', 'react'],
        tsx: ['tsx', 'typescript', 'react'],
        js: ['javascript', 'js', 'node'],
        ts: ['typescript', 'ts'],
        css: ['css', 'scss', 'sass'],
        html: ['html', 'htm'],
        vue: ['vue'],
        svelte: ['svelte'],
    };
    const targetLangs = langMap[ext] || [ext];
    const langMatches = blocks.filter(b => targetLangs.includes(b.language?.toLowerCase() || ''));

    // If multiple language matches, pick the one with valid code structure
    for (const match of langMatches) {
        if (isValidCodeBlock(match.code, ext)) return match.code;
    }
    if (langMatches.length > 0) return langMatches[0].code;

    // Strategy 4: Return the largest valid code block
    const sorted = [...blocks]
        .filter(b => b.code.length > 50)
        .sort((a, b) => b.code.length - a.code.length);
    for (const block of sorted) {
        if (isValidCodeBlock(block.code, ext)) return block.code;
    }
    if (sorted.length > 0) return sorted[0].code;

    // Strategy 5: Return the first block
    return blocks[0].code;
}

/**
 * Ensure framer-motion imports include all used components
 * AI often forgets to import AnimatePresence when using motion
 */
export function ensureFramerMotionImports(content: string, filePath: string): string {
    // Only process JSX/TSX files
    if (!filePath.match(/\.(jsx?|tsx?)$/)) return content;

    // Check if framer-motion is used at all
    if (!content.includes('framer-motion') && !content.includes('motion') && !content.includes('AnimatePresence')) {
        return content;
    }

    // Build list of framer-motion components/hooks used in code (excluding import lines)
    const framerComponents = ['motion', 'AnimatePresence', 'useAnimation', 'useMotionValue', 'useTransform', 'useScroll', 'useSpring', 'LayoutGroup', 'Reorder', 'LazyMotion', 'domAnimation', 'MotionConfig'];
    const usedComponents: string[] = [];

    // Check code body (excluding import statements) for usage
    const codeWithoutImports = content.replace(/^import\s+.*$/gm, '');

    for (const comp of framerComponents) {
        // Match component usage patterns:
        // - <motion.div, <AnimatePresence
        // - motion.div, AnimatePresence (as JSX element)
        // - useAnimation(), useMotionValue()
        const usagePattern = new RegExp(`(?:<${comp}[.\\s>]|\\b${comp}\\s*[.(]|\\b${comp}\\b)`, 'g');
        if (usagePattern.test(codeWithoutImports)) {
            usedComponents.push(comp);
        }
    }

    if (usedComponents.length === 0) return content;

    // Check existing import statement
    const importMatch = content.match(/import\s*\{([^}]+)\}\s*from\s*['"]framer-motion['"]/);

    if (importMatch) {
        // Parse existing imports
        const existingImports = importMatch[1].split(',').map(s => s.trim()).filter(Boolean);
        const missingImports = usedComponents.filter(c => !existingImports.includes(c));

        if (missingImports.length > 0) {
            // Add missing imports
            const allImports = [...new Set([...existingImports, ...missingImports])].sort();
            const newImportLine = `import { ${allImports.join(', ')} } from 'framer-motion'`;
            const fixedContent = content.replace(/import\s*\{[^}]+\}\s*from\s*['"]framer-motion['"]/, newImportLine);
            vibeLogger.info('[ImportFixer] Added missing framer-motion imports:', missingImports);
            return fixedContent;
        }
    } else if (usedComponents.length > 0) {
        // No import existing but components are used - add new import at top
        const sortedComponents = [...new Set(usedComponents)].sort();
        const newImportLine = `import { ${sortedComponents.join(', ')} } from 'framer-motion';\n`;

        // Find a good place to insert (after other imports or at start)
        const lastImportMatch = content.match(/^import\s+.*$/gm);
        if (lastImportMatch && lastImportMatch.length > 0) {
            const lastImport = lastImportMatch[lastImportMatch.length - 1];
            const insertIndex = content.lastIndexOf(lastImport) + lastImport.length;
            const fixedContent = content.slice(0, insertIndex) + '\n' + newImportLine + content.slice(insertIndex + 1);
            vibeLogger.info('[ImportFixer] Added new framer-motion import:', sortedComponents);
            return fixedContent;
        } else {
            vibeLogger.info('[ImportFixer] Added framer-motion import at top:', sortedComponents);
            return newImportLine + content;
        }
    }

    return content;
}
