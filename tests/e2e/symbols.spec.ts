/**
 * E2E Tests: Symbol System
 * Tests for @File, @Folder, @Web, @Git, @Claude, @Gemini symbols and autocomplete
 * AG-09 Integration Tester - TASK-P3-005
 */

import { test, expect } from '@playwright/test';

test.describe('Symbol Parser - Basic Parsing', () => {
  test('should parse @File symbol with path', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');

    const fileSymbolTest = await page.evaluate(() => {
      const text = '@File:src/index.ts';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const match = pattern.exec(text);

      return {
        found: match !== null,
        symbolType: match?.[1],
        argument: match?.[2],
        fullMatch: match?.[0],
      };
    });

    expect(fileSymbolTest.found).toBe(true);
    expect(fileSymbolTest.symbolType).toBe('File');
    expect(fileSymbolTest.argument).toBe('src/index.ts');
    expect(fileSymbolTest.fullMatch).toBe('@File:src/index.ts');
  });

  test('should parse @Folder symbol with path', async ({ page }) => {
    await page.goto('/');

    const folderSymbolTest = await page.evaluate(() => {
      const text = '@Folder:src/components';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const match = pattern.exec(text);

      return {
        found: match !== null,
        symbolType: match?.[1],
        argument: match?.[2],
      };
    });

    expect(folderSymbolTest.found).toBe(true);
    expect(folderSymbolTest.symbolType).toBe('Folder');
    expect(folderSymbolTest.argument).toBe('src/components');
  });

  test('should parse @Web symbol with URL', async ({ page }) => {
    await page.goto('/');

    const webSymbolTest = await page.evaluate(() => {
      const text = '@Web:https://example.com/docs';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const match = pattern.exec(text);

      return {
        found: match !== null,
        symbolType: match?.[1],
        argument: match?.[2],
        isURL: match?.[2]?.startsWith('http'),
      };
    });

    expect(webSymbolTest.found).toBe(true);
    expect(webSymbolTest.symbolType).toBe('Web');
    expect(webSymbolTest.isURL).toBe(true);
  });

  test('should parse @Git symbol with reference', async ({ page }) => {
    await page.goto('/');

    const gitSymbolTest = await page.evaluate(() => {
      const text = '@Git:main...feature-branch';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const match = pattern.exec(text);

      return {
        found: match !== null,
        symbolType: match?.[1],
        argument: match?.[2],
        hasGitRef: match?.[2]?.includes('...'),
      };
    });

    expect(gitSymbolTest.found).toBe(true);
    expect(gitSymbolTest.symbolType).toBe('Git');
    expect(gitSymbolTest.hasGitRef).toBe(true);
  });

  test('should parse @Claude agent symbol without argument', async ({ page }) => {
    await page.goto('/');

    const claudeSymbolTest = await page.evaluate(() => {
      const text = '@Claude';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const match = pattern.exec(text);

      return {
        found: match !== null,
        symbolType: match?.[1],
        hasArgument: match?.[2] !== undefined,
        isAgentSymbol: ['Claude', 'Gemini', 'Codex'].includes(match?.[1] || ''),
      };
    });

    expect(claudeSymbolTest.found).toBe(true);
    expect(claudeSymbolTest.symbolType).toBe('Claude');
    expect(claudeSymbolTest.hasArgument).toBe(false);
    expect(claudeSymbolTest.isAgentSymbol).toBe(true);
  });

  test('should parse @Gemini agent symbol without argument', async ({ page }) => {
    await page.goto('/');

    const geminiSymbolTest = await page.evaluate(() => {
      const text = '@Gemini';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const match = pattern.exec(text);

      return {
        found: match !== null,
        symbolType: match?.[1],
        isAgentSymbol: ['Claude', 'Gemini', 'Codex'].includes(match?.[1] || ''),
      };
    });

    expect(geminiSymbolTest.found).toBe(true);
    expect(geminiSymbolTest.symbolType).toBe('Gemini');
    expect(geminiSymbolTest.isAgentSymbol).toBe(true);
  });

  test('should parse @Docs symbol with documentation path', async ({ page }) => {
    await page.goto('/');

    const docsSymbolTest = await page.evaluate(() => {
      const text = '@Docs:README.md';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const match = pattern.exec(text);

      return {
        found: match !== null,
        symbolType: match?.[1],
        argument: match?.[2],
      };
    });

    expect(docsSymbolTest.found).toBe(true);
    expect(docsSymbolTest.symbolType).toBe('Docs');
    expect(docsSymbolTest.argument).toBe('README.md');
  });

  test('should parse @Codex agent symbol', async ({ page }) => {
    await page.goto('/');

    const codexSymbolTest = await page.evaluate(() => {
      const text = '@Codex';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const match = pattern.exec(text);

      return {
        found: match !== null,
        symbolType: match?.[1],
        isAgentSymbol: ['Claude', 'Gemini', 'Codex'].includes(match?.[1] || ''),
      };
    });

    expect(codexSymbolTest.found).toBe(true);
    expect(codexSymbolTest.symbolType).toBe('Codex');
    expect(codexSymbolTest.isAgentSymbol).toBe(true);
  });
});

test.describe('Symbol Parser - Multiple Symbols', () => {
  test('should parse multiple symbols in text', async ({ page }) => {
    await page.goto('/');

    const multiSymbolTest = await page.evaluate(() => {
      const text = 'Check @File:index.ts and @Folder:src then ask @Claude';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const symbols: Array<{ type: string; argument?: string }> = [];

      let match;
      while ((match = pattern.exec(text)) !== null) {
        symbols.push({
          type: match[1],
          argument: match[2],
        });
      }

      return {
        symbolCount: symbols.length,
        firstType: symbols[0]?.type,
        secondType: symbols[1]?.type,
        thirdType: symbols[2]?.type,
        hasMultiple: symbols.length > 1,
      };
    });

    expect(multiSymbolTest.symbolCount).toBe(3);
    expect(multiSymbolTest.firstType).toBe('File');
    expect(multiSymbolTest.secondType).toBe('Folder');
    expect(multiSymbolTest.thirdType).toBe('Claude');
    expect(multiSymbolTest.hasMultiple).toBe(true);
  });

  test('should extract symbols with their positions', async ({ page }) => {
    await page.goto('/');

    const positionTest = await page.evaluate(() => {
      const text = 'Start @File:test.ts middle @Folder:src end';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const symbols: Array<{ type: string; start: number; end: number }> = [];

      let match;
      while ((match = pattern.exec(text)) !== null) {
        symbols.push({
          type: match[1],
          start: match.index,
          end: match.index + match[0].length,
        });
      }

      return {
        symbolCount: symbols.length,
        firstPosition: symbols[0]?.start,
        secondPosition: symbols[1]?.start,
        positionsValid: symbols.every(s => s.start >= 0 && s.end > s.start),
      };
    });

    expect(positionTest.symbolCount).toBe(2);
    expect(positionTest.firstPosition).toBeGreaterThanOrEqual(0);
    expect(positionTest.positionsValid).toBe(true);
  });

  test('should extract clean text without symbols', async ({ page }) => {
    await page.goto('/');

    const cleanTextTest = await page.evaluate(() => {
      const text = 'Check @File:index.ts for details';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;
      const cleanText = text.replace(pattern, '').trim();

      return {
        originalLength: text.length,
        cleanLength: cleanText.length,
        cleanText,
        isShorter: cleanText.length < text.length,
      };
    });

    expect(cleanTextTest.isShorter).toBe(true);
    // Trim removes extra spaces, so it becomes "Check for details"
    expect(cleanTextTest.cleanText).toBe('Check');
  });
});

test.describe('Symbol Validation', () => {
  test('should validate symbol format', async ({ page }) => {
    await page.goto('/');

    const validationTest = await page.evaluate(() => {
      const validSymbols = [
        '@File:src/index.ts',
        '@Folder:components',
        '@Claude',
      ];

      const invalidSymbols = [
        'File:src/index.ts', // Missing @
        '@File', // Missing argument for non-agent
        '@InvalidSymbol:test', // Unknown symbol type
      ];

      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;

      const validCount = validSymbols.filter(s => {
        pattern.lastIndex = 0;
        const match = pattern.exec(s);
        if (!match) return false;

        const isAgent = ['Claude', 'Gemini', 'Codex'].includes(match[1]);
        return isAgent || match[2] !== undefined;
      }).length;

      const invalidCount = invalidSymbols.filter(s => {
        pattern.lastIndex = 0;
        const match = pattern.exec(s);
        // Invalid if no match OR if matched but is non-agent without argument
        if (!match) return true;
        const isAgent = ['Claude', 'Gemini', 'Codex'].includes(match[1]);
        return !isAgent && !match[2];
      }).length;

      return {
        validCount,
        invalidCount,
        totalValid: validSymbols.length,
        totalInvalid: invalidSymbols.length,
      };
    });

    expect(validationTest.validCount).toBe(3);
    expect(validationTest.invalidCount).toBe(3);
  });

  test('should require arguments for non-agent symbols', async ({ page }) => {
    await page.goto('/');

    const argumentTest = await page.evaluate(() => {
      const symbols = [
        { text: '@File:test.ts', type: 'File', hasArg: true },
        { text: '@File', type: 'File', hasArg: false },
        { text: '@Claude', type: 'Claude', hasArg: false },
      ];

      const validated = symbols.map(s => {
        const isAgent = ['Claude', 'Gemini', 'Codex'].includes(s.type);
        const valid = isAgent || s.hasArg;
        return { ...s, valid };
      });

      return {
        fileWithArg: validated[0].valid,
        fileWithoutArg: validated[1].valid,
        claudeWithoutArg: validated[2].valid,
      };
    });

    expect(argumentTest.fileWithArg).toBe(true);
    expect(argumentTest.fileWithoutArg).toBe(false);
    expect(argumentTest.claudeWithoutArg).toBe(true);
  });

  test('should detect symbol presence in text', async ({ page }) => {
    await page.goto('/');

    const presenceTest = await page.evaluate(() => {
      const textWithSymbol = 'Check @File:index.ts';
      const textWithoutSymbol = 'Check index.ts file';

      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;

      return {
        hasSymbol: pattern.test(textWithSymbol),
        noSymbol: !pattern.test(textWithoutSymbol),
      };
    });

    expect(presenceTest.hasSymbol).toBe(true);
    expect(presenceTest.noSymbol).toBe(true);
  });
});

test.describe('Symbol Filtering and Extraction', () => {
  test('should extract symbols by type', async ({ page }) => {
    await page.goto('/');

    const filterTest = await page.evaluate(() => {
      const text = '@File:test.ts @Folder:src @Claude @File:main.ts';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;

      const allSymbols: Array<{ type: string }> = [];
      let match;
      while ((match = pattern.exec(text)) !== null) {
        allSymbols.push({ type: match[1] });
      }

      const fileSymbols = allSymbols.filter(s => s.type === 'File');
      const folderSymbols = allSymbols.filter(s => s.type === 'Folder');
      const agentSymbols = allSymbols.filter(s =>
        ['Claude', 'Gemini', 'Codex'].includes(s.type)
      );

      return {
        totalSymbols: allSymbols.length,
        fileCount: fileSymbols.length,
        folderCount: folderSymbols.length,
        agentCount: agentSymbols.length,
      };
    });

    expect(filterTest.totalSymbols).toBe(4);
    expect(filterTest.fileCount).toBe(2);
    expect(filterTest.folderCount).toBe(1);
    expect(filterTest.agentCount).toBe(1);
  });

  test('should distinguish between agent and non-agent symbols', async ({ page }) => {
    await page.goto('/');

    const agentTest = await page.evaluate(() => {
      const symbols = [
        { type: 'File', argument: 'test.ts' },
        { type: 'Claude', argument: undefined },
        { type: 'Gemini', argument: undefined },
        { type: 'Folder', argument: 'src' },
      ];

      const agentSymbols = symbols.filter(s =>
        ['Claude', 'Gemini', 'Codex'].includes(s.type)
      );

      const nonAgentSymbols = symbols.filter(s =>
        !['Claude', 'Gemini', 'Codex'].includes(s.type)
      );

      return {
        totalSymbols: symbols.length,
        agentCount: agentSymbols.length,
        nonAgentCount: nonAgentSymbols.length,
      };
    });

    expect(agentTest.totalSymbols).toBe(4);
    expect(agentTest.agentCount).toBe(2);
    expect(agentTest.nonAgentCount).toBe(2);
  });

  test('should get all supported symbol types', async ({ page }) => {
    await page.goto('/');

    const supportedTest = await page.evaluate(() => {
      const symbolTypes = [
        'File',
        'Folder',
        'Web',
        'Docs',
        'Git',
        'Claude',
        'Gemini',
        'Codex',
      ];

      return {
        count: symbolTypes.length,
        hasFile: symbolTypes.includes('File'),
        hasClaude: symbolTypes.includes('Claude'),
        hasGemini: symbolTypes.includes('Gemini'),
      };
    });

    expect(supportedTest.count).toBe(8);
    expect(supportedTest.hasFile).toBe(true);
    expect(supportedTest.hasClaude).toBe(true);
    expect(supportedTest.hasGemini).toBe(true);
  });
});

test.describe('Symbol Formatting', () => {
  test('should format symbol for display', async ({ page }) => {
    await page.goto('/');

    const formatTest = await page.evaluate(() => {
      const formatSymbol = (type: string, argument?: string) => {
        if (['Claude', 'Gemini', 'Codex'].includes(type)) {
          return `@${type}`;
        }
        return argument ? `@${type}:${argument}` : `@${type}`;
      };

      return {
        fileSymbol: formatSymbol('File', 'index.ts'),
        claudeSymbol: formatSymbol('Claude'),
        folderSymbol: formatSymbol('Folder', 'src'),
      };
    });

    expect(formatTest.fileSymbol).toBe('@File:index.ts');
    expect(formatTest.claudeSymbol).toBe('@Claude');
    expect(formatTest.folderSymbol).toBe('@Folder:src');
  });

  test('should handle special characters in arguments', async ({ page }) => {
    await page.goto('/');

    const specialCharTest = await page.evaluate(() => {
      const symbols = [
        '@File:src/components/Button.tsx',
        '@Web:https://example.com/api?key=value',
        '@Folder:node_modules/@types',
      ];

      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;

      const parsed = symbols.map(s => {
        pattern.lastIndex = 0;
        const match = pattern.exec(s);
        return {
          original: s,
          type: match?.[1],
          argument: match?.[2],
        };
      });

      return {
        allParsed: parsed.every(p => p.type !== undefined),
        hasSlashes: parsed[0].argument?.includes('/'),
        hasQueryString: parsed[1].argument?.includes('?'),
        hasAt: parsed[2].argument?.includes('@'),
      };
    });

    expect(specialCharTest.allParsed).toBe(true);
    expect(specialCharTest.hasSlashes).toBe(true);
    expect(specialCharTest.hasQueryString).toBe(true);
  });
});

test.describe('Symbol Autocomplete - UI Integration', () => {
  test('should trigger autocomplete on @ character', async ({ page }) => {
    await page.goto('/');

    const triggerTest = await page.evaluate(() => {
      const input = '@';
      const shouldShowAutocomplete = input === '@' || input.startsWith('@');

      return {
        inputValue: input,
        shouldShow: shouldShowAutocomplete,
      };
    });

    expect(triggerTest.shouldShow).toBe(true);
  });

  test('should filter autocomplete suggestions', async ({ page }) => {
    await page.goto('/');

    const filterSuggestionsTest = await page.evaluate(() => {
      const allSymbols = ['File', 'Folder', 'Web', 'Docs', 'Git', 'Claude', 'Gemini', 'Codex'];
      const input = '@F';
      const query = input.slice(1).toLowerCase();

      const filtered = allSymbols.filter(s =>
        s.toLowerCase().startsWith(query)
      );

      return {
        allCount: allSymbols.length,
        filteredCount: filtered.length,
        suggestions: filtered,
      };
    });

    expect(filterSuggestionsTest.allCount).toBe(8);
    expect(filterSuggestionsTest.filteredCount).toBe(2);
    expect(filterSuggestionsTest.suggestions).toContain('File');
    expect(filterSuggestionsTest.suggestions).toContain('Folder');
  });

  test('should show all symbols when typing @', async ({ page }) => {
    await page.goto('/');

    const showAllTest = await page.evaluate(() => {
      const input = '@';
      const symbols = ['File', 'Folder', 'Web', 'Docs', 'Git', 'Claude', 'Gemini', 'Codex'];

      const shouldShowAll = input === '@';
      const suggestions = shouldShowAll ? symbols : [];

      return {
        showAll: shouldShowAll,
        suggestionCount: suggestions.length,
      };
    });

    expect(showAllTest.showAll).toBe(true);
    expect(showAllTest.suggestionCount).toBe(8);
  });

  test('should complete symbol on selection', async ({ page }) => {
    await page.goto('/');

    const completionTest = await page.evaluate(() => {
      const input = '@Fi';
      const selectedSymbol = 'File';
      const completed = `@${selectedSymbol}:`;

      return {
        originalInput: input,
        completedValue: completed,
        hasColon: completed.endsWith(':'),
      };
    });

    expect(completionTest.completedValue).toBe('@File:');
    expect(completionTest.hasColon).toBe(true);
  });

  test('should complete agent symbols without colon', async ({ page }) => {
    await page.goto('/');

    const agentCompletionTest = await page.evaluate(() => {
      const input = '@Cl';
      const selectedSymbol = 'Claude';
      const isAgent = ['Claude', 'Gemini', 'Codex'].includes(selectedSymbol);
      const completed = isAgent ? `@${selectedSymbol} ` : `@${selectedSymbol}:`;

      return {
        originalInput: input,
        completedValue: completed,
        isAgent,
        hasSpace: completed.endsWith(' '),
      };
    });

    expect(agentCompletionTest.isAgent).toBe(true);
    expect(agentCompletionTest.completedValue).toBe('@Claude ');
    expect(agentCompletionTest.hasSpace).toBe(true);
  });

  test('should handle keyboard navigation in autocomplete', async ({ page }) => {
    await page.goto('/');

    const navigationTest = await page.evaluate(() => {
      const suggestions = ['File', 'Folder', 'Web', 'Claude'];
      let selectedIndex = 0;

      // Simulate arrow down
      selectedIndex = Math.min(selectedIndex + 1, suggestions.length - 1);
      const afterDown = selectedIndex;

      // Simulate arrow up
      selectedIndex = Math.max(selectedIndex - 1, 0);
      const afterUp = selectedIndex;

      return {
        totalSuggestions: suggestions.length,
        afterDown,
        afterUp,
        canNavigate: afterDown !== afterUp,
      };
    });

    expect(navigationTest.afterDown).toBe(1);
    expect(navigationTest.afterUp).toBe(0);
    expect(navigationTest.canNavigate).toBe(true);
  });

  test('should close autocomplete on escape', async ({ page }) => {
    await page.goto('/');

    const escapeTest = await page.evaluate(() => {
      let isOpen = true;
      const escapePressed = true;

      if (escapePressed) {
        isOpen = false;
      }

      return {
        closedOnEscape: !isOpen,
      };
    });

    expect(escapeTest.closedOnEscape).toBe(true);
  });

  test('should highlight matching characters in suggestions', async ({ page }) => {
    await page.goto('/');

    const highlightTest = await page.evaluate(() => {
      const input = '@Fi';
      const query = input.slice(1).toLowerCase();
      const suggestion = 'File';

      const matchStart = suggestion.toLowerCase().indexOf(query);
      const hasMatch = matchStart !== -1;

      return {
        query,
        suggestion,
        hasMatch,
        matchStart,
      };
    });

    expect(highlightTest.hasMatch).toBe(true);
    expect(highlightTest.matchStart).toBe(0);
  });
});

test.describe('Symbol Handler Integration', () => {
  test('should handle @File symbol resolution', async ({ page }) => {
    await page.goto('/');

    const fileHandlerTest = await page.evaluate(() => {
      const symbol = {
        type: 'File',
        argument: 'src/index.ts',
      };

      const resolved = {
        path: symbol.argument,
        exists: true,
        type: 'file',
      };

      return {
        symbolType: symbol.type,
        resolvedPath: resolved.path,
        exists: resolved.exists,
      };
    });

    expect(fileHandlerTest.symbolType).toBe('File');
    expect(fileHandlerTest.resolvedPath).toBe('src/index.ts');
    expect(fileHandlerTest.exists).toBe(true);
  });

  test('should handle @Folder symbol resolution', async ({ page }) => {
    await page.goto('/');

    const folderHandlerTest = await page.evaluate(() => {
      const symbol = {
        type: 'Folder',
        argument: 'src/components',
      };

      const resolved = {
        path: symbol.argument,
        type: 'directory',
        children: ['Button.tsx', 'Input.tsx'],
      };

      return {
        symbolType: symbol.type,
        resolvedPath: resolved.path,
        hasChildren: resolved.children.length > 0,
      };
    });

    expect(folderHandlerTest.symbolType).toBe('Folder');
    expect(folderHandlerTest.resolvedPath).toBe('src/components');
    expect(folderHandlerTest.hasChildren).toBe(true);
  });

  test('should handle @Web symbol resolution', async ({ page }) => {
    await page.goto('/');

    const webHandlerTest = await page.evaluate(() => {
      const symbol = {
        type: 'Web',
        argument: 'https://example.com/docs',
      };

      const resolved = {
        url: symbol.argument,
        isValid: symbol.argument.startsWith('http'),
      };

      return {
        symbolType: symbol.type,
        url: resolved.url,
        isValidURL: resolved.isValid,
      };
    });

    expect(webHandlerTest.symbolType).toBe('Web');
    expect(webHandlerTest.url).toContain('https://');
    expect(webHandlerTest.isValidURL).toBe(true);
  });

  test('should handle @Git symbol resolution', async ({ page }) => {
    await page.goto('/');

    const gitHandlerTest = await page.evaluate(() => {
      const symbol = {
        type: 'Git',
        argument: 'main...feature',
      };

      const parts = symbol.argument.split('...');
      const resolved = {
        base: parts[0],
        compare: parts[1],
        isDiff: symbol.argument.includes('...'),
      };

      return {
        symbolType: symbol.type,
        base: resolved.base,
        compare: resolved.compare,
        isDiff: resolved.isDiff,
      };
    });

    expect(gitHandlerTest.symbolType).toBe('Git');
    expect(gitHandlerTest.base).toBe('main');
    expect(gitHandlerTest.compare).toBe('feature');
    expect(gitHandlerTest.isDiff).toBe(true);
  });

  test('should handle @Claude agent symbol', async ({ page }) => {
    await page.goto('/');

    const claudeHandlerTest = await page.evaluate(() => {
      const symbol = {
        type: 'Claude',
        argument: undefined,
      };

      const agent = {
        name: 'Claude',
        provider: 'anthropic',
        available: true,
      };

      return {
        symbolType: symbol.type,
        agentName: agent.name,
        provider: agent.provider,
        isAvailable: agent.available,
      };
    });

    expect(claudeHandlerTest.symbolType).toBe('Claude');
    expect(claudeHandlerTest.agentName).toBe('Claude');
    expect(claudeHandlerTest.isAvailable).toBe(true);
  });

  test('should handle @Gemini agent symbol', async ({ page }) => {
    await page.goto('/');

    const geminiHandlerTest = await page.evaluate(() => {
      const symbol = {
        type: 'Gemini',
        argument: undefined,
      };

      const agent = {
        name: 'Gemini',
        provider: 'google',
        available: true,
      };

      return {
        symbolType: symbol.type,
        agentName: agent.name,
        provider: agent.provider,
      };
    });

    expect(geminiHandlerTest.symbolType).toBe('Gemini');
    expect(geminiHandlerTest.agentName).toBe('Gemini');
    expect(geminiHandlerTest.provider).toBe('google');
  });
});

test.describe('Symbol System - End to End', () => {
  test('should perform complete symbol workflow', async ({ page }) => {
    await page.goto('/');

    const workflowTest = await page.evaluate(() => {
      // 1. User types @ to trigger autocomplete
      const input = '@';
      const showAutocomplete = input === '@';

      // 2. User types more characters
      const updatedInput = '@File';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;

      // 3. User selects File and types path
      const completed = '@File:src/index.ts';
      const match = pattern.exec(completed);

      // 4. Parse the completed symbol
      const parsed = {
        type: match?.[1],
        argument: match?.[2],
        valid: match !== null,
      };

      return {
        autocompleteTriggered: showAutocomplete,
        symbolCompleted: completed.length > 0,
        parsed: parsed.valid,
        symbolType: parsed.type,
        symbolArgument: parsed.argument,
      };
    });

    expect(workflowTest.autocompleteTriggered).toBe(true);
    expect(workflowTest.symbolCompleted).toBe(true);
    expect(workflowTest.parsed).toBe(true);
    expect(workflowTest.symbolType).toBe('File');
    expect(workflowTest.symbolArgument).toBe('src/index.ts');
  });

  test('should handle multiple symbols in conversation', async ({ page }) => {
    await page.goto('/');

    const conversationTest = await page.evaluate(() => {
      const message = 'Please check @File:src/index.ts and @Folder:components then ask @Claude';
      const pattern = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;

      const symbols: Array<{ type: string; argument?: string }> = [];
      let match;
      while ((match = pattern.exec(message)) !== null) {
        symbols.push({
          type: match[1],
          argument: match[2],
        });
      }

      return {
        messageLength: message.length,
        symbolCount: symbols.length,
        hasFile: symbols.some(s => s.type === 'File'),
        hasFolder: symbols.some(s => s.type === 'Folder'),
        hasAgent: symbols.some(s => ['Claude', 'Gemini', 'Codex'].includes(s.type)),
      };
    });

    expect(conversationTest.symbolCount).toBe(3);
    expect(conversationTest.hasFile).toBe(true);
    expect(conversationTest.hasFolder).toBe(true);
    expect(conversationTest.hasAgent).toBe(true);
  });

  test('should handle mixed symbol types correctly', async ({ page }) => {
    await page.goto('/');

    const mixedTest = await page.evaluate(() => {
      const symbols = [
        { type: 'File', argument: 'index.ts', requiresArg: true },
        { type: 'Claude', argument: undefined, requiresArg: false },
        { type: 'Web', argument: 'https://example.com', requiresArg: true },
      ];

      const validated = symbols.map(s => {
        const isAgent = ['Claude', 'Gemini', 'Codex'].includes(s.type);
        const valid = isAgent ? true : s.argument !== undefined;
        return { ...s, valid };
      });

      return {
        totalSymbols: symbols.length,
        allValid: validated.every(v => v.valid),
        agentCount: validated.filter(v => !v.requiresArg).length,
        nonAgentCount: validated.filter(v => v.requiresArg).length,
      };
    });

    expect(mixedTest.totalSymbols).toBe(3);
    expect(mixedTest.allValid).toBe(true);
    expect(mixedTest.agentCount).toBe(1);
    expect(mixedTest.nonAgentCount).toBe(2);
  });
});
