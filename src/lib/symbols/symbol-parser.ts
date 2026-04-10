/**
import { Check } from 'lucide-react';

 * Symbol Parser for @mention system
 * Parses text containing @symbols and extracts structured information
 */

export const SymbolType = {
  FILE: 'File',
  FOLDER: 'Folder',
  WEB: 'Web',
  DOCS: 'Docs',
  GIT: 'Git',
  CLAUDE: 'Claude',
  GEMINI: 'Gemini',
  CODEX: 'Codex',
} as const;

export type SymbolType = (typeof SymbolType)[keyof typeof SymbolType];

export interface ParsedSymbol {
  type: SymbolType;
  argument: string;
  raw: string;
  startIndex: number;
  endIndex: number;
}

export interface ParseResult {
  symbols: ParsedSymbol[];
  cleanText: string;
  originalText: string;
}

/**
 * Regular expression to match @Symbol:argument patterns
 * Matches: @SymbolType:argument or @SymbolType (for agents)
 */
const SYMBOL_REGEX = /@(File|Folder|Web|Docs|Git|Claude|Gemini|Codex)(?::([^\s@]+(?:\s+[^\s@]+)*))?/gi;

/**
 * Parse text and extract all @symbol references
 */
export function parseSymbols(text: string): ParseResult {
  const symbols: ParsedSymbol[] = [];
  let match: RegExpExecArray | null;

  // Reset regex state
  SYMBOL_REGEX.lastIndex = 0;

  while ((match = SYMBOL_REGEX.exec(text)) !== null) {
    const [raw, symbolTypeStr, argument] = match;
    const symbolType = symbolTypeStr as keyof typeof SymbolType;

    // Validate symbol type
    if (!SymbolType[symbolType]) {
      continue;
    }

    // Agent symbols (@Claude, @Gemini, @Codex) don't require arguments
    const isAgentSymbol = ['Claude', 'Gemini', 'Codex'].includes(symbolType);

    symbols.push({
      type: SymbolType[symbolType],
      argument: argument?.trim() || '',
      raw,
      startIndex: match.index,
      endIndex: match.index + raw.length,
    });
  }

  // Create clean text by removing symbol references (optional)
  const cleanText = text.replace(SYMBOL_REGEX, '').trim();

  return {
    symbols,
    cleanText,
    originalText: text,
  };
}

/**
 * Extract only symbols of a specific type
 */
export function extractSymbolsByType(
  text: string,
  type: SymbolType
): ParsedSymbol[] {
  const result = parseSymbols(text);
  return result.symbols.filter((symbol) => symbol.type === type);
}

/**
 * Check if text contains any symbols
 */
export function hasSymbols(text: string): boolean {
  SYMBOL_REGEX.lastIndex = 0;
  return SYMBOL_REGEX.test(text);
}

/**
 * Validate symbol format
 */
export function validateSymbol(symbolText: string): {
  valid: boolean;
  error?: string;
} {
  if (!symbolText.startsWith('@')) {
    return { valid: false, error: 'Symbol must start with @' };
  }

  const result = parseSymbols(symbolText);

  if (result.symbols.length === 0) {
    return { valid: false, error: 'Invalid symbol format' };
  }

  const symbol = result.symbols[0];
  const isAgentSymbol = ['Claude', 'Gemini', 'Codex'].includes(symbol.type);

  // Non-agent symbols require arguments
  if (!isAgentSymbol && !symbol.argument) {
    return {
      valid: false,
      error: `${symbol.type} symbol requires an argument (e.g., @${symbol.type}:argument)`,
    };
  }

  return { valid: true };
}

/**
 * Get all supported symbol types
 */
export function getSupportedSymbols(): string[] {
  return Object.values(SymbolType);
}

/**
 * Format symbol for display
 */
export function formatSymbol(type: SymbolType, argument?: string): string {
  if (['Claude', 'Gemini', 'Codex'].includes(type)) {
    return `@${type}`;
  }
  return argument ? `@${type}:${argument}` : `@${type}`;
}

/**
 * Check if a symbol is an agent symbol
 */
export function isAgentSymbol(type: SymbolType): boolean {
  return [SymbolType.CLAUDE, SymbolType.GEMINI, SymbolType.CODEX].includes(type as any);
}
