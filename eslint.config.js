import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores([
    // Build outputs
    'dist/**',
    'build/**',
    'test-results/**',
    'playwright-report/**',
    '.next/**',

    // Test files
    '**/__tests__/**',
    '**/*.test.ts',
    '**/*.test.tsx',
    '**/*.spec.ts',
    '**/*.spec.tsx',
    'tests/**',

    // NCO workspace/archive
    '.archive/**',
    '.nco-skills/**',
    '.nco-workspace/**',
    'archive/**',

    // Scripts and service worker
    'scripts/**',
    'src/service-worker.ts',

    // External/third-party code
    'bolt-diy-integration/**',
    'downloads/**',
    'packages/**',
    'node_modules/**',

    // Generated files
    '**/*.generated.ts',
    '**/*.generated.tsx',

    // Patch files
    '**/*.patch.js',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // Allow unused vars with underscore prefix (intentional placeholders)
      '@typescript-eslint/no-unused-vars': 'off',
      // Allow explicit any (legacy surface area is large; targeted typing only when changed)
      '@typescript-eslint/no-explicit-any': 'off',
      // Disable exhaustive deps warnings (many hooks intentionally scoped)
      'react-hooks/exhaustive-deps': 'off',
      // Legacy code patterns allowed
      'no-case-declarations': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-this-alias': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      'no-useless-escape': 'off',
      'no-useless-catch': 'off',
      // Relax HMR export constraint (handled by bundler)
      'react-refresh/only-export-components': 'off',
    },
  },
])
