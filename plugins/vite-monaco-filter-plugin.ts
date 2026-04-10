/**
 * Vite Plugin: Monaco Editor Language Filter
 *
 * Reduces bundle size by excluding unused Monaco Editor language modules.
 * Only keeps: typescript, javascript, json, markdown, css, html
 *
 * Expected savings: 500-700KB uncompressed (~150KB gzipped)
 *
 * This plugin intercepts Monaco Editor language imports and returns empty modules
 * for languages that are not in the allowed list.
 *
 * Strategy:
 * 1. Intercept ALL Monaco language imports (basic-languages, language, advanced)
 * 2. Use resolveId + load to replace with virtual empty modules
 * 3. Filter at module resolution time (before bundling)
 */

import type { Plugin } from 'vite';

// Languages to keep in the bundle (MUST match editor usage)
const ALLOWED_LANGUAGES = new Set([
  'typescript',
  'javascript',
  'json',
  'markdown',
  'css',
  'html',
]);

// Languages to exclude (comprehensive list from bundle analysis)
const EXCLUDED_LANGUAGES = new Set([
  'abap', 'apex', 'azcli', 'bat', 'bicep', 'cameligo', 'clojure', 'coffee',
  'cpp', 'csharp', 'csp', 'dart', 'dockerfile', 'ecl', 'elixir', 'flow9',
  'freemarker2', 'fsharp', 'go', 'graphql', 'handlebars', 'hcl', 'ini',
  'java', 'julia', 'kotlin', 'less', 'lexon', 'lua', 'm3', 'mips', 'msdax',
  'mysql', 'objective-c', 'pascal', 'pascaligo', 'perl', 'pgsql', 'php',
  'pla', 'postiats', 'powerquery', 'powershell', 'protobuf', 'pug', 'python',
  'qsharp', 'r', 'razor', 'redis', 'redshift', 'restructuredtext', 'ruby',
  'rust', 'sb', 'scala', 'scheme', 'scss', 'shell', 'solidity', 'sophia',
  'sparql', 'sql', 'st', 'swift', 'systemverilog', 'tcl', 'twig',
  'vb', 'verilog', 'xml', 'yaml',
]);

export function monacoLanguageFilterPlugin(): Plugin {
  let excludedCount = 0;

  return {
    name: 'vite-monaco-language-filter',
    enforce: 'pre', // Run before other plugins

    resolveId(source, importer) {
      // Skip if not a Monaco Editor module
      if (!source.includes('monaco-editor')) {
        return null;
      }

      // Pattern 1: monaco-editor/esm/vs/basic-languages/{lang}/{lang}.js
      const basicLangMatch = source.match(/\/basic-languages\/([^/]+)\//);
      if (basicLangMatch) {
        const language = basicLangMatch[1];
        if (EXCLUDED_LANGUAGES.has(language) && !ALLOWED_LANGUAGES.has(language)) {
          excludedCount++;
          return `\0virtual:monaco-excluded:basic-${language}`;
        }
      }

      // Pattern 2: monaco-editor/esm/vs/language/{lang}/{lang}Service.js
      const advancedLangMatch = source.match(/\/language\/([^/]+)\//);
      if (advancedLangMatch) {
        const language = advancedLangMatch[1];
        if (EXCLUDED_LANGUAGES.has(language) && !ALLOWED_LANGUAGES.has(language)) {
          excludedCount++;
          return `\0virtual:monaco-excluded:advanced-${language}`;
        }
      }

      // Pattern 3: Full path resolution from node_modules
      if (source.includes('node_modules/monaco-editor')) {
        for (const lang of EXCLUDED_LANGUAGES) {
          if (source.includes(`/basic-languages/${lang}/`) || source.includes(`/language/${lang}/`)) {
            excludedCount++;
            return `\0virtual:monaco-excluded:${lang}`;
          }
        }
      }

      return null;
    },

    load(id) {
      // Provide empty module for excluded Monaco languages
      if (id.startsWith('\0virtual:monaco-excluded:')) {
        return 'export default {};';
      }
      return null;
    },

    buildEnd() {
      if (excludedCount > 0) {
        this.info(`[Monaco Filter] ✅ Excluded ${excludedCount} unused language modules`);
        this.info(`[Monaco Filter] Kept languages: ${Array.from(ALLOWED_LANGUAGES).join(', ')}`);
      }
    },
  };
}
