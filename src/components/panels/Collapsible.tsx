import type { CSSProperties, ReactNode } from 'react';

/**
 * Accessible collapse toggle — renders arrow + label as a real <button>.
 *
 * Native <button> handles Enter/Space activation for free, so no hand-rolled
 * keydown handlers are needed. `aria-expanded` reflects open state and
 * `label` supplies the accessible name. Action buttons that live in the same
 * header row must stay as siblings of this component (never nested inside),
 * to avoid invalid nested-button markup.
 */
export function SectionToggle({
  collapsed,
  onToggle,
  label,
  children,
  arrowSize = 7,
  style,
}: {
  collapsed: boolean;
  onToggle: () => void;
  label: string;
  children: ReactNode;
  arrowSize?: number;
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={!collapsed}
      aria-label={label}
      style={{
        background: 'none',
        border: 'none',
        padding: 0,
        margin: 0,
        font: 'inherit',
        color: 'inherit',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        textAlign: 'left',
        flex: 1,
        minWidth: 0,
        ...style,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          color: '#5a6a7a',
          fontSize: arrowSize,
          marginRight: 4,
          transition: 'transform 0.2s',
          display: 'inline-block',
          transform: collapsed ? 'rotate(-90deg)' : 'rotate(0deg)',
          flexShrink: 0,
        }}
      >
        ▼
      </span>
      {children}
    </button>
  );
}

/**
 * Animated collapse body. Uses the grid-template-rows 0fr↔1fr technique so no
 * fixed pixel height is required (works with variable / inner-scrolling
 * content). The inner wrapper MUST keep `min-height: 0` + `overflow: hidden`
 * or the row track will not collapse. Content stays mounted (state preserved)
 * and is removed from the accessibility tree via `aria-hidden` when collapsed.
 */
export function SectionBody({
  collapsed,
  children,
  style,
}: {
  collapsed: boolean;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden={collapsed}
      style={{
        display: 'grid',
        gridTemplateRows: collapsed ? '0fr' : '1fr',
        opacity: collapsed ? 0 : 1,
        transition: 'grid-template-rows 0.2s ease, opacity 0.2s ease',
      }}
    >
      <div style={{ overflow: 'hidden', minHeight: 0, ...style }}>{children}</div>
    </div>
  );
}
