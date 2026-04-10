import { Terminal } from 'lucide-react';

import type { ITheme } from '@xterm/xterm';

/**
 * Terminal theme configurations for xterm
 * Provides dark and light theme colors matching Monaco editor themes
 */

export interface TerminalThemeConfig {
  theme: ITheme;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  cursorBlink: boolean;
  cursorStyle: 'block' | 'underline' | 'bar';
}

/**
 * Dark theme matching Monaco's dark theme
 */
export const darkTheme: ITheme = {
  // Foreground and background
  foreground: '#D4D4D4',
  background: '#1E1E1E',

  // Cursor
  cursor: '#AEAFAD',
  cursorAccent: '#1E1E1E',

  // Selection
  selectionBackground: '#264F78',
  selectionForeground: '#D4D4D4',
  selectionInactiveBackground: '#3A3D41',

  // ANSI Colors (Normal)
  black: '#000000',
  red: '#CD3131',
  green: '#0DBC79',
  yellow: '#E5E510',
  blue: '#2472C8',
  magenta: '#BC3FBC',
  cyan: '#11A8CD',
  white: '#E5E5E5',

  // ANSI Colors (Bright)
  brightBlack: '#666666',
  brightRed: '#F14C4C',
  brightGreen: '#23D18B',
  brightYellow: '#F5F543',
  brightBlue: '#3B8EEA',
  brightMagenta: '#D670D6',
  brightCyan: '#29B8DB',
  brightWhite: '#E5E5E5',
};

/**
 * Light theme matching Monaco's light theme
 */
export const lightTheme: ITheme = {
  // Foreground and background
  foreground: '#000000',
  background: '#FFFFFF',

  // Cursor
  cursor: '#000000',
  cursorAccent: '#FFFFFF',

  // Selection
  selectionBackground: '#ADD6FF',
  selectionForeground: '#000000',
  selectionInactiveBackground: '#E5EBF1',

  // ANSI Colors (Normal)
  black: '#000000',
  red: '#CD3131',
  green: '#00BC00',
  yellow: '#949800',
  blue: '#0451A5',
  magenta: '#BC05BC',
  cyan: '#0598BC',
  white: '#555555',

  // ANSI Colors (Bright)
  brightBlack: '#666666',
  brightRed: '#CD3131',
  brightGreen: '#14CE14',
  brightYellow: '#B5BA00',
  brightBlue: '#0451A5',
  brightMagenta: '#BC05BC',
  brightCyan: '#0598BC',
  brightWhite: '#A5A5A5',
};

/**
 * Default dark terminal configuration
 */
export const defaultDarkConfig: TerminalThemeConfig = {
  theme: darkTheme,
  fontFamily: '"Cascadia Code", "Consolas", "Courier New", monospace',
  fontSize: 14,
  lineHeight: 1.2,
  cursorBlink: true,
  cursorStyle: 'block',
};

/**
 * Default light terminal configuration
 */
export const defaultLightConfig: TerminalThemeConfig = {
  theme: lightTheme,
  fontFamily: '"Cascadia Code", "Consolas", "Courier New", monospace',
  fontSize: 14,
  lineHeight: 1.2,
  cursorBlink: true,
  cursorStyle: 'block',
};

/**
 * Get terminal configuration based on theme preference
 */
export function getTerminalConfig(isDark: boolean = true): TerminalThemeConfig {
  return isDark ? defaultDarkConfig : defaultLightConfig;
}

/**
 * Custom theme builder for advanced configurations
 */
export function createCustomTheme(
  baseTheme: 'dark' | 'light',
  overrides?: Partial<ITheme>
): ITheme {
  const base = baseTheme === 'dark' ? darkTheme : lightTheme;
  return { ...base, ...overrides };
}

/**
 * Font configurations
 */
export const FONT_FAMILIES = {
  cascadia: '"Cascadia Code", "Cascadia Mono", monospace',
  consolas: '"Consolas", "Courier New", monospace',
  monaco: '"Monaco", "Menlo", monospace',
  firaCode: '"Fira Code", monospace',
  jetBrains: '"JetBrains Mono", monospace',
} as const;

export const FONT_SIZES = {
  small: 12,
  medium: 14,
  large: 16,
  xlarge: 18,
} as const;

/**
 * Cursor style options
 */
export const CURSOR_STYLES = ['block', 'underline', 'bar'] as const;
export type CursorStyle = typeof CURSOR_STYLES[number];
