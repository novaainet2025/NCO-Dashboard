/**
 * ContextMenu - Figma-style Right-Click Context Menu
 *
 * Global context menu system with keyboard navigation,
 * nested menus, icons, shortcuts, and dividers.
 */

import React, { useState, useCallback, useEffect, useRef, memo, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronRight, Copy, Clipboard, Scissors, Trash2, Layers,
  Group, Ungroup, Lock, Unlock, Eye, EyeOff, Edit3, Type,
  Image, Frame, Component, Code, Sparkles, Download, Upload,
  RefreshCw, Undo, Redo, ZoomIn, ZoomOut, Maximize, Grid3X3,
  AlignLeft, AlignCenter, AlignRight, AlignStartVertical, AlignCenterVertical, AlignEndVertical,
  FlipHorizontal, FlipVertical, RotateCw, RotateCcw,
  Palette, Settings, ExternalLink, FileText, FolderOpen, Save, Plus
} from 'lucide-react';

// ============================================================================
// Types
// ============================================================================

export interface MenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  children?: MenuItem[];
  divider?: boolean;
  onClick?: () => void;
}

export interface ContextMenuPosition {
  x: number;
  y: number;
}

interface ContextMenuContextValue {
  openMenu: (items: MenuItem[], position: ContextMenuPosition) => void;
  closeMenu: () => void;
  isOpen: boolean;
}

const ContextMenuContext = createContext<ContextMenuContextValue>({
  openMenu: () => {},
  closeMenu: () => {},
  isOpen: false,
});

// ============================================================================
// useContextMenu Hook
// ============================================================================

export function useContextMenu() {
  return useContext(ContextMenuContext);
}

// ============================================================================
// ContextMenuProvider
// ============================================================================

interface ContextMenuProviderProps {
  children: React.ReactNode;
}

export function ContextMenuProvider({ children }: ContextMenuProviderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [position, setPosition] = useState<ContextMenuPosition>({ x: 0, y: 0 });

  const openMenu = useCallback((menuItems: MenuItem[], pos: ContextMenuPosition) => {
    setItems(menuItems);
    setPosition(pos);
    setIsOpen(true);
  }, []);

  const closeMenu = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Close on click outside or escape
  useEffect(() => {
    const handleClick = () => closeMenu();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu();
    };

    if (isOpen) {
      document.addEventListener('click', handleClick);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('click', handleClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closeMenu]);

  return (
    <ContextMenuContext.Provider value={{ openMenu, closeMenu, isOpen }}>
      {children}
      {isOpen && createPortal(
        <ContextMenuPortal items={items} position={position} onClose={closeMenu} />,
        document.body
      )}
    </ContextMenuContext.Provider>
  );
}

// ============================================================================
// ContextMenuPortal
// ============================================================================

interface ContextMenuPortalProps {
  items: MenuItem[];
  position: ContextMenuPosition;
  onClose: () => void;
}

const ContextMenuPortal = memo(function ContextMenuPortal({
  items,
  position,
  onClose,
}: ContextMenuPortalProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [adjustedPosition, setAdjustedPosition] = useState(position);
  const [focusedIndex, setFocusedIndex] = useState(-1);

  // Adjust position to fit in viewport
  useEffect(() => {
    if (menuRef.current) {
      const rect = menuRef.current.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      let x = position.x;
      let y = position.y;

      // Adjust horizontal position
      if (x + rect.width > viewportWidth - 10) {
        x = viewportWidth - rect.width - 10;
      }

      // Adjust vertical position
      if (y + rect.height > viewportHeight - 10) {
        y = viewportHeight - rect.height - 10;
      }

      setAdjustedPosition({ x: Math.max(10, x), y: Math.max(10, y) });
    }
  }, [position]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const enabledItems = items.filter(item => !item.divider && !item.disabled);

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setFocusedIndex(prev => (prev + 1) % enabledItems.length);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setFocusedIndex(prev => (prev - 1 + enabledItems.length) % enabledItems.length);
          break;
        case 'Enter':
          e.preventDefault();
          if (focusedIndex >= 0) {
            const item = enabledItems[focusedIndex];
            if (item.onClick) {
              item.onClick();
              onClose();
            }
          }
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [items, focusedIndex, onClose]);

  return (
    <motion.div
      ref={menuRef}
      initial={{ opacity: 0, scale: 0.95, y: -5 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -5 }}
      transition={{ duration: 0.1 }}
      className="fixed z-[9999] min-w-[200px] py-1 bg-popover border border-border rounded-lg shadow-xl"
      style={{ left: adjustedPosition.x, top: adjustedPosition.y }}
      onClick={(e) => e.stopPropagation()}
    >
      {items.map((item, index) => (
        <ContextMenuItem
          key={item.id}
          item={item}
          isFocused={focusedIndex === index}
          onClose={onClose}
        />
      ))}
    </motion.div>
  );
});

// ============================================================================
// ContextMenuItem
// ============================================================================

interface ContextMenuItemProps {
  item: MenuItem;
  isFocused: boolean;
  onClose: () => void;
}

const ContextMenuItem = memo(function ContextMenuItem({
  item,
  isFocused,
  onClose,
}: ContextMenuItemProps) {
  const [showSubmenu, setShowSubmenu] = useState(false);
  const itemRef = useRef<HTMLDivElement>(null);

  // Handle divider
  if (item.divider) {
    return <div className="my-1 h-px bg-border" />;
  }

  const handleClick = () => {
    if (item.disabled) return;
    if (item.children) {
      setShowSubmenu(!showSubmenu);
    } else if (item.onClick) {
      item.onClick();
      onClose();
    }
  };

  const handleMouseEnter = () => {
    if (item.children) {
      setShowSubmenu(true);
    }
  };

  const handleMouseLeave = () => {
    if (item.children) {
      setShowSubmenu(false);
    }
  };

  return (
    <div
      ref={itemRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        onClick={handleClick}
        className={`
          flex items-center gap-3 px-3 py-1.5 cursor-pointer
          ${item.disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-accent'}
          ${item.danger ? 'text-red-500 hover:bg-red-500/10' : ''}
          ${isFocused ? 'bg-accent' : ''}
        `}
      >
        {/* Icon */}
        <span className="w-4 h-4 flex items-center justify-center text-muted-foreground">
          {item.icon}
        </span>

        {/* Label */}
        <span className="flex-1 text-sm">{item.label}</span>

        {/* Shortcut or submenu arrow */}
        {item.shortcut && (
          <span className="text-xs text-muted-foreground">{item.shortcut}</span>
        )}
        {item.children && (
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        )}
      </div>

      {/* Submenu */}
      <AnimatePresence>
        {showSubmenu && item.children && (
          <motion.div
            initial={{ opacity: 0, x: -5 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -5 }}
            transition={{ duration: 0.1 }}
            className="absolute left-full top-0 ml-0.5 min-w-[180px] py-1 bg-popover border border-border rounded-lg shadow-xl"
          >
            {item.children.map((child, index) => (
              <ContextMenuItem
                key={child.id}
                item={child}
                isFocused={false}
                onClose={onClose}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

// ============================================================================
// Pre-built Menu Items
// ============================================================================

export const menuIcons = {
  copy: <Copy className="w-4 h-4" />,
  paste: <Clipboard className="w-4 h-4" />,
  cut: <Scissors className="w-4 h-4" />,
  delete: <Trash2 className="w-4 h-4" />,
  duplicate: <Copy className="w-4 h-4" />,
  group: <Group className="w-4 h-4" />,
  ungroup: <Ungroup className="w-4 h-4" />,
  lock: <Lock className="w-4 h-4" />,
  unlock: <Unlock className="w-4 h-4" />,
  show: <Eye className="w-4 h-4" />,
  hide: <EyeOff className="w-4 h-4" />,
  rename: <Edit3 className="w-4 h-4" />,
  text: <Type className="w-4 h-4" />,
  image: <Image className="w-4 h-4" />,
  frame: <Frame className="w-4 h-4" />,
  component: <Component className="w-4 h-4" />,
  code: <Code className="w-4 h-4" />,
  ai: <Sparkles className="w-4 h-4" />,
  download: <Download className="w-4 h-4" />,
  upload: <Upload className="w-4 h-4" />,
  refresh: <RefreshCw className="w-4 h-4" />,
  undo: <Undo className="w-4 h-4" />,
  redo: <Redo className="w-4 h-4" />,
  zoomIn: <ZoomIn className="w-4 h-4" />,
  zoomOut: <ZoomOut className="w-4 h-4" />,
  fit: <Maximize className="w-4 h-4" />,
  grid: <Grid3X3 className="w-4 h-4" />,
  alignLeft: <AlignLeft className="w-4 h-4" />,
  alignCenter: <AlignCenter className="w-4 h-4" />,
  alignRight: <AlignRight className="w-4 h-4" />,
  alignTop: <AlignStartVertical className="w-4 h-4" />,
  alignMiddle: <AlignCenterVertical className="w-4 h-4" />,
  alignBottom: <AlignEndVertical className="w-4 h-4" />,
  flipH: <FlipHorizontal className="w-4 h-4" />,
  flipV: <FlipVertical className="w-4 h-4" />,
  rotateCW: <RotateCw className="w-4 h-4" />,
  rotateCCW: <RotateCcw className="w-4 h-4" />,
  layers: <Layers className="w-4 h-4" />,
  color: <Palette className="w-4 h-4" />,
  settings: <Settings className="w-4 h-4" />,
  link: <ExternalLink className="w-4 h-4" />,
  file: <FileText className="w-4 h-4" />,
  folder: <FolderOpen className="w-4 h-4" />,
  save: <Save className="w-4 h-4" />,
  add: <Plus className="w-4 h-4" />,
};

/**
 * Create default edit menu items
 */
export function createEditMenuItems(handlers: {
  onCopy?: () => void;
  onCut?: () => void;
  onPaste?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
}): MenuItem[] {
  return [
    { id: 'undo', label: 'Undo', icon: menuIcons.undo, shortcut: 'Ctrl+Z', onClick: handlers.onUndo },
    { id: 'redo', label: 'Redo', icon: menuIcons.redo, shortcut: 'Ctrl+Shift+Z', onClick: handlers.onRedo },
    { id: 'divider1', label: '', divider: true },
    { id: 'cut', label: 'Cut', icon: menuIcons.cut, shortcut: 'Ctrl+X', onClick: handlers.onCut },
    { id: 'copy', label: 'Copy', icon: menuIcons.copy, shortcut: 'Ctrl+C', onClick: handlers.onCopy },
    { id: 'paste', label: 'Paste', icon: menuIcons.paste, shortcut: 'Ctrl+V', onClick: handlers.onPaste },
    { id: 'duplicate', label: 'Duplicate', icon: menuIcons.duplicate, shortcut: 'Ctrl+D', onClick: handlers.onDuplicate },
    { id: 'divider2', label: '', divider: true },
    { id: 'delete', label: 'Delete', icon: menuIcons.delete, shortcut: 'Del', danger: true, onClick: handlers.onDelete },
  ];
}

/**
 * Create default object menu items
 */
export function createObjectMenuItems(handlers: {
  onGroup?: () => void;
  onUngroup?: () => void;
  onFrame?: () => void;
  onComponent?: () => void;
  onLock?: () => void;
  onHide?: () => void;
  onBringToFront?: () => void;
  onSendToBack?: () => void;
}): MenuItem[] {
  return [
    { id: 'group', label: 'Group', icon: menuIcons.group, shortcut: 'Ctrl+G', onClick: handlers.onGroup },
    { id: 'ungroup', label: 'Ungroup', icon: menuIcons.ungroup, shortcut: 'Ctrl+Shift+G', onClick: handlers.onUngroup },
    { id: 'frame', label: 'Frame Selection', icon: menuIcons.frame, shortcut: 'Ctrl+Alt+G', onClick: handlers.onFrame },
    { id: 'component', label: 'Create Component', icon: menuIcons.component, shortcut: 'Ctrl+Alt+K', onClick: handlers.onComponent },
    { id: 'divider1', label: '', divider: true },
    {
      id: 'arrange',
      label: 'Arrange',
      icon: menuIcons.layers,
      children: [
        { id: 'bringToFront', label: 'Bring to Front', shortcut: 'Ctrl+]', onClick: handlers.onBringToFront },
        { id: 'sendToBack', label: 'Send to Back', shortcut: 'Ctrl+[', onClick: handlers.onSendToBack },
      ]
    },
    { id: 'divider2', label: '', divider: true },
    { id: 'lock', label: 'Lock', icon: menuIcons.lock, shortcut: 'Ctrl+Shift+L', onClick: handlers.onLock },
    { id: 'hide', label: 'Hide', icon: menuIcons.hide, shortcut: 'Ctrl+Shift+H', onClick: handlers.onHide },
  ];
}

/**
 * Create default canvas menu items (for right-click on empty canvas)
 */
export function createCanvasMenuItems(handlers: {
  onPaste?: () => void;
  onAddFrame?: () => void;
  onAddRectangle?: () => void;
  onAddEllipse?: () => void;
  onAddText?: () => void;
  onAddImage?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onZoomFit?: () => void;
  onToggleGrid?: () => void;
}): MenuItem[] {
  return [
    { id: 'paste', label: 'Paste', icon: menuIcons.paste, shortcut: 'Ctrl+V', onClick: handlers.onPaste },
    { id: 'divider1', label: '', divider: true },
    {
      id: 'add',
      label: 'Add',
      icon: menuIcons.add,
      children: [
        { id: 'addFrame', label: 'Frame', icon: menuIcons.frame, shortcut: 'F', onClick: handlers.onAddFrame },
        { id: 'addRectangle', label: 'Rectangle', shortcut: 'R', onClick: handlers.onAddRectangle },
        { id: 'addEllipse', label: 'Ellipse', shortcut: 'O', onClick: handlers.onAddEllipse },
        { id: 'addText', label: 'Text', icon: menuIcons.text, shortcut: 'T', onClick: handlers.onAddText },
        { id: 'addImage', label: 'Image', icon: menuIcons.image, onClick: handlers.onAddImage },
      ]
    },
    { id: 'divider2', label: '', divider: true },
    {
      id: 'view',
      label: 'View',
      icon: menuIcons.zoomIn,
      children: [
        { id: 'zoomIn', label: 'Zoom In', icon: menuIcons.zoomIn, shortcut: 'Ctrl++', onClick: handlers.onZoomIn },
        { id: 'zoomOut', label: 'Zoom Out', icon: menuIcons.zoomOut, shortcut: 'Ctrl+-', onClick: handlers.onZoomOut },
        { id: 'zoomFit', label: 'Zoom to Fit', icon: menuIcons.fit, shortcut: 'Shift+1', onClick: handlers.onZoomFit },
        { id: 'divider', label: '', divider: true },
        { id: 'toggleGrid', label: 'Toggle Grid', icon: menuIcons.grid, shortcut: "Ctrl+'", onClick: handlers.onToggleGrid },
      ]
    },
  ];
}

// ============================================================================
// useGlobalContextMenu Hook - For automatic context menu handling
// ============================================================================

interface GlobalContextMenuOptions {
  onContextMenu?: (e: MouseEvent) => MenuItem[] | null;
  enabled?: boolean;
}

export function useGlobalContextMenu(options: GlobalContextMenuOptions = {}) {
  const { enabled = true, onContextMenu } = options;
  const { openMenu } = useContextMenu();

  useEffect(() => {
    if (!enabled) return;

    const handleContextMenu = (e: MouseEvent) => {
      // Allow default context menu on inputs and textareas
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      if (onContextMenu) {
        const items = onContextMenu(e);
        if (items && items.length > 0) {
          e.preventDefault();
          openMenu(items, { x: e.clientX, y: e.clientY });
        }
      }
    };

    document.addEventListener('contextmenu', handleContextMenu);
    return () => document.removeEventListener('contextmenu', handleContextMenu);
  }, [enabled, onContextMenu, openMenu]);
}

// ============================================================================
// Exports
// ============================================================================

export default ContextMenuProvider;
