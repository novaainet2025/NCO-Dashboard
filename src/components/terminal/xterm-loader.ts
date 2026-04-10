/**
 * Lazy loader utility for xterm
 * Ensures xterm (285KB) is only loaded when terminal is actually needed
 */

export type { Terminal } from '@xterm/xterm';
export type { FitAddon } from '@xterm/addon-fit';

/**
 * Lazy import function for xterm
 * Ensures xterm (285KB) is only loaded when terminal is actually needed
 */
export const loadXterm = async () => {
  const [{ Terminal }, { FitAddon }, { WebLinksAddon }] = await Promise.all([
    import('@xterm/xterm'),
    import('@xterm/addon-fit'),
    import('@xterm/addon-web-links'),
  ]);

  // Also import CSS
  await import('@xterm/xterm/css/xterm.css');

  return { Terminal, FitAddon, WebLinksAddon };
};
