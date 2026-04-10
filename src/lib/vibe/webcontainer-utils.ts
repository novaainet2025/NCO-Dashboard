import { vibeLogger } from '../logger';

/**
 * Detect errors from WebContainer by reading files and checking for common error patterns.
 * This is used by the auto-iteration loop to determine if generated code has issues.
 */
export async function detectWebContainerErrors(instance: any): Promise<string[]> {
    if (!instance) return [];
    const errors: string[] = [];

    try {
        // 1. Check ALL src/*.jsx/tsx files for CSS content (most common error)
        const jsxFiles = ['src/App.jsx', 'src/App.tsx', 'src/main.jsx', 'src/main.tsx', 'src/index.jsx', 'src/index.tsx'];
        for (const filePath of jsxFiles) {
            try {
                const content = await instance.fs.readFile(filePath, 'utf-8');
                const isAppFile = filePath.includes('App');

                // Check if JSX file contains CSS directives (Babel error)
                if (/^@tailwind\s/m.test(content) || /^@import\s/m.test(content) || /^@layer\s/m.test(content) || /^\.[a-z][\w-]*\s*\{/m.test(content) || /^@keyframes\s/m.test(content)) {
                    errors.push(`[Build Error] ${filePath} contains CSS directives which cause Babel parse errors`);

                    // AUTO-FIX: Split CSS from JSX immediately
                    const lines = content.split('\n');
                    const jsxPattern = /^(?:import\s|export\s|function\s|const\s|let\s|var\s|class\s|\/\/\s*(?!filepath)|'use |"use )/;
                    const cssLines: string[] = [];
                    const jsxLines: string[] = [];
                    let inCSS = false;

                    for (const line of lines) {
                        const trimmed = line.trim();
                        if (jsxPattern.test(trimmed)) {
                            inCSS = false;
                        }
                        if (!inCSS && (
                            /^@tailwind\s/.test(trimmed) || /^@import\s/.test(trimmed) ||
                            /^@layer\s/.test(trimmed) || /^@keyframes\s/.test(trimmed) ||
                            /^\.[a-z][\w-]*\s*\{/.test(trimmed) || /^(?:body|html|:root|\*)\s*\{/.test(trimmed) ||
                            /^\/\*\s*(?:Custom|Global|Animation)/.test(trimmed)
                        )) {
                            inCSS = true;
                        }
                        if (inCSS) {
                            cssLines.push(line);
                        } else {
                            jsxLines.push(line);
                        }
                    }

                    if (cssLines.length > 0 && jsxLines.length > 0) {
                        const cssContent = cssLines.join('\n').trim();
                        const jsxContent = jsxLines.join('\n').trim();
                        try {
                            // Write CSS to index.css
                            const existingCSS = await instance.fs.readFile('src/index.css', 'utf-8').catch(() => '');
                            if (!existingCSS.includes('@tailwind base')) {
                                await instance.fs.writeFile('src/index.css', cssContent);
                            }
                            // Write clean JSX back
                            if (jsxContent.length > 20) {
                                await instance.fs.writeFile(filePath, jsxContent);
                            }
                            vibeLogger.debug(`[detectWebContainerErrors] AUTO-FIXED: Split CSS from ${filePath}`);
                            // Remove this error since we fixed it
                            errors.pop();
                            errors.push(`[Auto-Fixed] Split CSS from ${filePath} into src/index.css`);
                        } catch (e) {
                            vibeLogger.warn('[detectWebContainerErrors] Auto-fix failed:', e);
                        }
                    }
                }

                if (isAppFile) {
                    // Check for unbalanced braces (lowered threshold to catch truncated code)
                    const braceOpen = (content.match(/{/g) || []).length;
                    const braceClose = (content.match(/}/g) || []).length;
                    if (Math.abs(braceOpen - braceClose) > 1) {
                        errors.push(`[Syntax Error] ${filePath} has unbalanced braces (open: ${braceOpen}, close: ${braceClose})`);
                    }

                    // Check for unbalanced parentheses (common in truncated JSX)
                    const parenOpen = (content.match(/\(/g) || []).length;
                    const parenClose = (content.match(/\)/g) || []).length;
                    if (Math.abs(parenOpen - parenClose) > 1) {
                        errors.push(`[Syntax Error] ${filePath} has unbalanced parentheses (open: ${parenOpen}, close: ${parenClose})`);
                    }

                    // Check for unclosed JSX tags (truncation detection)
                    // Find JSX component tags like <Component or <motion.div
                    const jsxOpenTags = content.match(/<(?:[A-Z][a-zA-Z]*|[a-z]+\.[a-z]+)(?:\s|>)/g) || [];
                    const jsxCloseTags = content.match(/<\/(?:[A-Z][a-zA-Z]*|[a-z]+\.[a-z]+)\s*>/g) || [];
                    const jsxSelfClosing = content.match(/<(?:[A-Z][a-zA-Z]*|[a-z]+\.[a-z]+)[^>]*\/>/g) || [];
                    const unclosedJSX = jsxOpenTags.length - jsxCloseTags.length - jsxSelfClosing.length;
                    if (unclosedJSX > 2) {
                        errors.push(`[Truncated JSX] ${filePath} has ${unclosedJSX} unclosed JSX tags - code appears truncated`);
                    }

                    // Detect export default after unclosed JSX (strong truncation signal)
                    const exportDefaultIdx = content.lastIndexOf('export default');
                    if (exportDefaultIdx > 0) {
                        const beforeExport = content.substring(Math.max(0, exportDefaultIdx - 200), exportDefaultIdx);
                        // If there's an unclosed JSX tag right before export default, code is truncated
                        const lastOpenTag = beforeExport.match(/<(?:[A-Z][a-zA-Z]*|[a-z]+\.[a-z]+)[^/>]*$/);
                        if (lastOpenTag) {
                            errors.push(`[Truncated Code] ${filePath} has 'export default' after unclosed JSX tag '${lastOpenTag[0].trim()}' - AI response was truncated`);
                        }
                    }

                    // Check for empty or minimal file
                    if (content.trim().length < 20) {
                        errors.push(`[Empty File] ${filePath} is nearly empty (${content.trim().length} chars)`);
                    }
                    // Check for missing export default
                    if (!content.includes('export default') && !content.includes('export {')) {
                        errors.push(`[Missing Export] ${filePath} has no default export - component won't render`);
                    }

                    // Verify App file exports 'App' (not a random helper component)
                    const exportDefaultMatch = content.match(/export\s+default\s+(\w+)/);
                    if (exportDefaultMatch && exportDefaultMatch[1] !== 'App') {
                        const exportedName = exportDefaultMatch[1];
                        // Check if 'App' function/const exists but isn't exported
                        if (content.includes('function App') || content.includes('const App')) {
                            errors.push(`[Wrong Export] ${filePath} exports '${exportedName}' instead of 'App' - likely truncated code`);
                        }
                    }
                }
            } catch {
                // File doesn't exist - skip
            }
        }

        // 2. Check index.css exists and has content (if App imports it)
        try {
            const appContent = await instance.fs.readFile('src/App.jsx', 'utf-8').catch(() =>
                instance.fs.readFile('src/App.tsx', 'utf-8').catch(() => '')
            );
            if (appContent.includes("'./index.css'") || appContent.includes('"./index.css"')) {
                try {
                    const css = await instance.fs.readFile('src/index.css', 'utf-8');
                    if (css.trim().length < 5) {
                        errors.push('[Missing CSS] src/index.css is empty but imported by App');
                    }
                } catch {
                    errors.push('[Missing File] src/index.css is imported by App but does not exist');
                }
            }
        } catch { /* ignore */ }

        // 3. Check main.jsx/main.tsx entry point exists
        let hasEntry = false;
        for (const entryPath of ['src/main.jsx', 'src/main.tsx', 'src/index.jsx', 'src/index.tsx']) {
            try {
                await instance.fs.readFile(entryPath, 'utf-8');
                hasEntry = true;
                break;
            } catch { /* try next */ }
        }
        if (!hasEntry) {
            errors.push('[Missing Entry] No entry point found (src/main.jsx or src/main.tsx)');
        }

        // 4. Fix tailwind.config.js containing CSS instead of JS
        try {
            const twConfig = await instance.fs.readFile('tailwind.config.js', 'utf-8');
            const hasCSSInConfig = /^@tailwind\s/m.test(twConfig) ||
                /^@import\s/m.test(twConfig) ||
                /^@layer\s/m.test(twConfig) ||
                /opacity:\s*['"]?\d/m.test(twConfig) ||
                /transform:\s*['"]?translate/m.test(twConfig) ||
                /^@keyframes\s/m.test(twConfig);
            const isMissingModuleExports = !twConfig.includes('module.exports') &&
                !twConfig.includes('export default');

            if (hasCSSInConfig || isMissingModuleExports) {
                errors.push(`[Config Error] tailwind.config.js contains CSS or is not valid JS`);
                // AUTO-FIX: Write correct tailwind.config.js
                const correctTWConfig = `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
};
`;
                await instance.fs.writeFile('tailwind.config.js', correctTWConfig);
                vibeLogger.debug('[detectWebContainerErrors] AUTO-FIXED: Regenerated tailwind.config.js');
                errors.pop();
                errors.push('[Auto-Fixed] Regenerated tailwind.config.js with correct JS config');
            }
        } catch { /* no tailwind.config.js, that's fine */ }

        // 5. Fix postcss.config.js - must exist when @tailwind directives are used
        try {
            const indexCSS = await instance.fs.readFile('src/index.css', 'utf-8').catch(() => '');
            const hasTailwindDirectives = /@tailwind\s+(base|components|utilities)/.test(indexCSS);

            if (hasTailwindDirectives) {
                let postcssOk = false;
                try {
                    const postcss = await instance.fs.readFile('postcss.config.js', 'utf-8');
                    postcssOk = postcss.includes('tailwindcss') && postcss.includes('autoprefixer');
                } catch { /* missing */ }

                if (!postcssOk) {
                    errors.push(`[Config Error] postcss.config.js missing or invalid for @tailwind directives`);
                    const correctPostCSS = `module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
`;
                    await instance.fs.writeFile('postcss.config.js', correctPostCSS);
                    vibeLogger.debug('[detectWebContainerErrors] AUTO-FIXED: Created postcss.config.js');
                    errors.pop();
                    errors.push('[Auto-Fixed] Created postcss.config.js with tailwindcss + autoprefixer');
                }

                // Also ensure tailwindcss + autoprefixer are in package.json
                try {
                    const pkgRaw = await instance.fs.readFile('package.json', 'utf-8');
                    const pkg = JSON.parse(pkgRaw);
                    let changed = false;
                    if (!pkg.devDependencies) pkg.devDependencies = {};
                    if (!pkg.devDependencies.tailwindcss && !pkg.dependencies?.tailwindcss) {
                        pkg.devDependencies.tailwindcss = '^3.4.0';
                        changed = true;
                    }
                    if (!pkg.devDependencies.autoprefixer && !pkg.dependencies?.autoprefixer) {
                        pkg.devDependencies.autoprefixer = '^10.4.0';
                        changed = true;
                    }
                    if (!pkg.devDependencies.postcss && !pkg.dependencies?.postcss) {
                        pkg.devDependencies.postcss = '^8.4.0';
                        changed = true;
                    }
                    if (changed) {
                        await instance.fs.writeFile('package.json', JSON.stringify(pkg, null, 2));
                        vibeLogger.debug('[detectWebContainerErrors] AUTO-FIXED: Added tailwind/postcss to package.json');
                        errors.push('[Auto-Fixed] Added tailwindcss/postcss/autoprefixer to package.json devDependencies');
                    }
                } catch { /* ignore */ }

                // Ensure tailwind.config.js exists
                try {
                    await instance.fs.readFile('tailwind.config.js', 'utf-8');
                } catch {
                    const correctTWConfig = `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
`;
                    await instance.fs.writeFile('tailwind.config.js', correctTWConfig);
                    errors.push('[Auto-Fixed] Created missing tailwind.config.js');
                }
            }
        } catch { /* ignore */ }

        // 6. Detect circular imports causing Maximum call stack exceeded
        try {
            const appContent = await instance.fs.readFile('src/App.jsx', 'utf-8').catch(() =>
                instance.fs.readFile('src/App.tsx', 'utf-8').catch(() => '')
            );
            const mainContent = await instance.fs.readFile('src/main.jsx', 'utf-8').catch(() =>
                instance.fs.readFile('src/main.tsx', 'utf-8').catch(() => '')
            );

            // Check if main imports App and App re-imports main (circular)
            if (appContent && mainContent) {
                const appImportsMain = /import\s+.*from\s+['"]\.\/main/i.test(appContent);
                const mainImportsApp = /import\s+.*from\s+['"]\.\/App/i.test(mainContent);
                if (appImportsMain && mainImportsApp) {
                    errors.push('[Circular Import] App.jsx imports main.jsx which imports App.jsx — causes Maximum call stack exceeded');
                    // AUTO-FIX: Remove the import from App back to main
                    const fixedApp = appContent.replace(/import\s+.*from\s+['"]\.\/main['"]\s*;?\n?/gi, '// circular import removed\n');
                    await instance.fs.writeFile('src/App.jsx', fixedApp).catch(() =>
                        instance.fs.writeFile('src/App.tsx', fixedApp).catch(() => {})
                    );
                    errors.pop();
                    errors.push('[Auto-Fixed] Removed circular import from App → main');
                }
            }

            // Check for recursive component render (component renders itself)
            if (appContent) {
                const selfRenderMatch = appContent.match(/<App\s*[/>]/g);
                if (selfRenderMatch && selfRenderMatch.length > 0) {
                    // Check it's inside the App component's own render
                    const fnMatch = appContent.match(/function\s+App|const\s+App\s*=/);
                    if (fnMatch) {
                        errors.push('[Recursive Render] App component renders itself (<App />) causing infinite recursion');
                    }
                }
            }
        } catch { /* ignore */ }

    } catch (err) {
        vibeLogger.warn('[detectWebContainerErrors] Error during detection:', err);
    }

    // Filter out auto-fixed items (only return real errors)
    return errors.filter(e => !e.startsWith('[Auto-Fixed]'));
}

/**
 * Fix common PostCSS/Tailwind configuration errors.
 * Called directly when Vite PostCSS error overlay is detected.
 */
export async function fixPostCSSErrors(instance: any, errorMessage: string): Promise<{ fixed: boolean; actions: string[] }> {
    if (!instance) return { fixed: false, actions: [] };
    const actions: string[] = [];

    try {
        // 1. Fix tailwind.config.js if it contains CSS instead of JS
        const isPostCSSError = /\[postcss\]/.test(errorMessage) || /Unexpected token/.test(errorMessage);
        const isTailwindError = /@tailwind/.test(errorMessage);

        if (isPostCSSError || isTailwindError) {
            // Check and fix tailwind.config.js
            try {
                const twConfig = await instance.fs.readFile('tailwind.config.js', 'utf-8');
                if (!twConfig.includes('module.exports') && !twConfig.includes('export default')) {
                    const correctConfig = `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
`;
                    await instance.fs.writeFile('tailwind.config.js', correctConfig);
                    actions.push('Regenerated tailwind.config.js');
                }
            } catch { /* no config */ }

            // Ensure postcss.config.js exists
            try {
                const postcss = await instance.fs.readFile('postcss.config.js', 'utf-8');
                if (!postcss.includes('tailwindcss')) throw new Error('invalid');
            } catch {
                await instance.fs.writeFile('postcss.config.js', `module.exports = {
  plugins: { tailwindcss: {}, autoprefixer: {} },
};
`);
                actions.push('Created postcss.config.js');
            }

            // Ensure tailwind.config.js exists
            try {
                await instance.fs.readFile('tailwind.config.js', 'utf-8');
            } catch {
                await instance.fs.writeFile('tailwind.config.js', `/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: {} },
  plugins: [],
};
`);
                actions.push('Created tailwind.config.js');
            }

            // Ensure deps in package.json
            try {
                const pkgRaw = await instance.fs.readFile('package.json', 'utf-8');
                const pkg = JSON.parse(pkgRaw);
                if (!pkg.devDependencies) pkg.devDependencies = {};
                let changed = false;
                for (const dep of ['tailwindcss', 'postcss', 'autoprefixer']) {
                    if (!pkg.devDependencies[dep] && !pkg.dependencies?.[dep]) {
                        pkg.devDependencies[dep] = dep === 'tailwindcss' ? '^3.4.0' : dep === 'postcss' ? '^8.4.0' : '^10.4.0';
                        changed = true;
                    }
                }
                if (changed) {
                    await instance.fs.writeFile('package.json', JSON.stringify(pkg, null, 2));
                    actions.push('Added tailwind/postcss/autoprefixer to package.json');
                }
            } catch { /* ignore */ }
        }

        // 2. Fix Maximum call stack exceeded
        if (/Maximum call stack/i.test(errorMessage)) {
            // Remove circular imports
            for (const filePath of ['src/App.jsx', 'src/App.tsx']) {
                try {
                    const content = await instance.fs.readFile(filePath, 'utf-8');
                    let fixed = content;
                    // Remove self-referential imports
                    fixed = fixed.replace(/import\s+.*from\s+['"]\.\/main['"]\s*;?\n?/gi, '');
                    // Remove recursive <App /> inside App component
                    const fnIdx = fixed.search(/function\s+App|const\s+App\s*=/);
                    if (fnIdx >= 0) {
                        const afterFn = fixed.substring(fnIdx);
                        const selfRender = afterFn.match(/<App\s*\/?\s*>/g);
                        if (selfRender && selfRender.length > 0) {
                            fixed = fixed.substring(0, fnIdx) + afterFn.replace(/<App\s*\/?\s*>/g, '{/* self-render removed */}');
                            actions.push(`Removed recursive <App /> from ${filePath}`);
                        }
                    }
                    if (fixed !== content) {
                        await instance.fs.writeFile(filePath, fixed);
                        actions.push(`Fixed circular import in ${filePath}`);
                    }
                } catch { /* file doesn't exist */ }
            }
        }

        // 3. Touch main files to trigger HMR reload
        if (actions.length > 0) {
            for (const p of ['src/App.jsx', 'src/App.tsx', 'src/main.jsx', 'src/main.tsx']) {
                try {
                    const c = await instance.fs.readFile(p, 'utf-8');
                    await instance.fs.writeFile(p, c);
                    break;
                } catch { /* try next */ }
            }
        }
    } catch (err) {
        vibeLogger.warn('[fixPostCSSErrors] Error:', err);
    }

    return { fixed: actions.length > 0, actions };
}
