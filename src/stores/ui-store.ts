/**
 * Unified UI Store - Zustand-based Layout and Theme Management
 *
 * Consolidates:
 * - layout-store.ts (panel visibility, sizes)
 * - ThemeContext (theme preferences)
 * - FilterContext (filter state)
 * - General UI state (modals, notifications)
 *
 * @created 2026-01-18
 */

import { create } from 'zustand';
import { devtools, persist, subscribeWithSelector } from 'zustand/middleware';
import { storeLogger } from '@/lib/logger';

// ============================================================================
// Types
// ============================================================================

export type PanelId = 'fileTree' | 'editor' | 'chat' | 'terminal' | 'preview' | 'sidebar';
export type ThemeMode = 'light' | 'dark' | 'system';
export type ViewMode = 'default' | 'focus' | 'zen' | 'presentation';

export interface PanelState {
  isVisible: boolean;
  size: number; // percentage or pixels depending on panel
  minSize?: number;
  maxSize?: number;
}

export interface LayoutPreset {
  name: string;
  panels: Record<PanelId, PanelState>;
}

export interface FilterState {
  searchQuery: string;
  selectedTags: string[];
  selectedStatus: string[];
  selectedAIs: string[];
  dateRange: { start: Date | null; end: Date | null };
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export interface ModalState {
  isOpen: boolean;
  modalId: string | null;
  modalProps?: Record<string, any>;
}

export interface ToastNotification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message?: string;
  duration?: number;
  action?: { label: string; onClick: () => void };
  dismissible?: boolean;
  createdAt: number;
}

// ============================================================================
// Store State
// ============================================================================

export interface UIStoreState {
  // Layout
  panels: Record<PanelId, PanelState>;
  activePanel: PanelId | null;
  viewMode: ViewMode;
  sidebarCollapsed: boolean;

  // Theme
  theme: ThemeMode;
  accentColor: string;
  fontSize: 'small' | 'medium' | 'large';
  reducedMotion: boolean;

  // Filters (global filter state)
  filters: FilterState;

  // Modals
  modal: ModalState;

  // Notifications/Toasts
  toasts: ToastNotification[];

  // Preferences
  showLineNumbers: boolean;
  wordWrap: boolean;
  minimap: boolean;
  autoSave: boolean;
  compactMode: boolean;

  // Responsive
  isMobile: boolean;
  isTablet: boolean;
  windowWidth: number;
  windowHeight: number;
}

export interface UIStoreActions {
  // Layout
  togglePanel: (panelId: PanelId) => void;
  setPanelVisibility: (panelId: PanelId, isVisible: boolean) => void;
  setPanelSize: (panelId: PanelId, size: number) => void;
  setActivePanel: (panelId: PanelId | null) => void;
  setViewMode: (mode: ViewMode) => void;
  toggleSidebar: () => void;
  resetLayout: () => void;
  applyLayoutPreset: (preset: LayoutPreset) => void;

  // Theme
  setTheme: (theme: ThemeMode) => void;
  setAccentColor: (color: string) => void;
  setFontSize: (size: 'small' | 'medium' | 'large') => void;
  toggleReducedMotion: () => void;

  // Filters
  setSearchQuery: (query: string) => void;
  setSelectedTags: (tags: string[]) => void;
  setSelectedStatus: (status: string[]) => void;
  setSelectedAIs: (ais: string[]) => void;
  setDateRange: (range: { start: Date | null; end: Date | null }) => void;
  setSortBy: (field: string) => void;
  setSortOrder: (order: 'asc' | 'desc') => void;
  clearFilters: () => void;

  // Modals
  openModal: (modalId: string, props?: Record<string, any>) => void;
  closeModal: () => void;

  // Toasts
  addToast: (toast: Omit<ToastNotification, 'id' | 'createdAt'>) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;

  // Preferences
  toggleLineNumbers: () => void;
  toggleWordWrap: () => void;
  toggleMinimap: () => void;
  toggleAutoSave: () => void;
  toggleCompactMode: () => void;

  // Responsive
  updateWindowSize: (width: number, height: number) => void;

  // Utility
  resetState: () => void;
}

export type UIStore = UIStoreState & UIStoreActions;

// ============================================================================
// Initial State
// ============================================================================

const DEFAULT_PANELS: Record<PanelId, PanelState> = {
  fileTree: { isVisible: true, size: 15, minSize: 10, maxSize: 30 },
  editor: { isVisible: true, size: 55, minSize: 30, maxSize: 80 },
  chat: { isVisible: true, size: 30, minSize: 20, maxSize: 50 },
  terminal: { isVisible: true, size: 25, minSize: 15, maxSize: 50 },
  preview: { isVisible: false, size: 40, minSize: 20, maxSize: 60 },
  sidebar: { isVisible: true, size: 250, minSize: 180, maxSize: 400 },
};

const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  selectedTags: [],
  selectedStatus: [],
  selectedAIs: [],
  dateRange: { start: null, end: null },
  sortBy: 'updatedAt',
  sortOrder: 'desc',
};

const initialState: UIStoreState = {
  // Layout
  panels: DEFAULT_PANELS,
  activePanel: null,
  viewMode: 'default',
  sidebarCollapsed: false,

  // Theme
  theme: 'dark',
  accentColor: '#3b82f6', // blue-500
  fontSize: 'medium',
  reducedMotion: false,

  // Filters
  filters: DEFAULT_FILTERS,

  // Modals
  modal: { isOpen: false, modalId: null },

  // Toasts
  toasts: [],

  // Preferences
  showLineNumbers: true,
  wordWrap: true,
  minimap: true,
  autoSave: true,
  compactMode: false,

  // Responsive
  isMobile: false,
  isTablet: false,
  windowWidth: typeof window !== 'undefined' ? window.innerWidth : 1920,
  windowHeight: typeof window !== 'undefined' ? window.innerHeight : 1080,
};

// ============================================================================
// Store Implementation
// ============================================================================

export const useUIStore = create<UIStore>()(
  devtools(
    subscribeWithSelector(
      persist(
        (set, get) => ({
          ...initialState,

          // ==================== Layout ====================

          togglePanel: (panelId) => {
            set((state) => ({
              panels: {
                ...state.panels,
                [panelId]: {
                  ...state.panels[panelId],
                  isVisible: !state.panels[panelId].isVisible,
                },
              },
            }));
            storeLogger.debug('Panel toggled', { panelId, isVisible: !get().panels[panelId].isVisible });
          },

          setPanelVisibility: (panelId, isVisible) => {
            set((state) => ({
              panels: {
                ...state.panels,
                [panelId]: {
                  ...state.panels[panelId],
                  isVisible,
                },
              },
            }));
          },

          setPanelSize: (panelId, size) => {
            const panel = get().panels[panelId];
            const clampedSize = Math.min(
              Math.max(size, panel.minSize || 0),
              panel.maxSize || 100
            );

            set((state) => ({
              panels: {
                ...state.panels,
                [panelId]: {
                  ...state.panels[panelId],
                  size: clampedSize,
                },
              },
            }));
          },

          setActivePanel: (panelId) => {
            set({ activePanel: panelId });
          },

          setViewMode: (mode) => {
            const panels = { ...get().panels };

            switch (mode) {
              case 'focus':
                panels.chat.isVisible = false;
                panels.terminal.isVisible = false;
                panels.preview.isVisible = false;
                break;
              case 'zen':
                panels.fileTree.isVisible = false;
                panels.chat.isVisible = false;
                panels.terminal.isVisible = false;
                panels.preview.isVisible = false;
                panels.sidebar.isVisible = false;
                break;
              case 'presentation':
                panels.fileTree.isVisible = false;
                panels.terminal.isVisible = false;
                panels.preview.isVisible = true;
                break;
              case 'default':
              default:
                // Restore default visibility
                Object.keys(DEFAULT_PANELS).forEach((key) => {
                  const panelKey = key as PanelId;
                  panels[panelKey].isVisible = DEFAULT_PANELS[panelKey].isVisible;
                });
                break;
            }

            set({ viewMode: mode, panels });
            storeLogger.debug('View mode changed', { mode });
          },

          toggleSidebar: () => {
            set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed }));
          },

          resetLayout: () => {
            set({
              panels: DEFAULT_PANELS,
              activePanel: null,
              viewMode: 'default',
              sidebarCollapsed: false,
            });
            storeLogger.info('Layout reset to defaults');
          },

          applyLayoutPreset: (preset) => {
            set({ panels: preset.panels });
            storeLogger.info('Layout preset applied', { preset: preset.name });
          },

          // ==================== Theme ====================

          setTheme: (theme) => {
            set({ theme });

            // Apply theme to document
            if (typeof document !== 'undefined') {
              const root = document.documentElement;
              root.classList.remove('light', 'dark');

              if (theme === 'system') {
                const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                root.classList.add(prefersDark ? 'dark' : 'light');
              } else {
                root.classList.add(theme);
              }
            }

            storeLogger.debug('Theme changed', { theme });
          },

          setAccentColor: (color) => {
            set({ accentColor: color });
          },

          setFontSize: (size) => {
            set({ fontSize: size });
          },

          toggleReducedMotion: () => {
            set((state) => ({ reducedMotion: !state.reducedMotion }));
          },

          // ==================== Filters ====================

          setSearchQuery: (query) => {
            set((state) => ({
              filters: { ...state.filters, searchQuery: query },
            }));
          },

          setSelectedTags: (tags) => {
            set((state) => ({
              filters: { ...state.filters, selectedTags: tags },
            }));
          },

          setSelectedStatus: (status) => {
            set((state) => ({
              filters: { ...state.filters, selectedStatus: status },
            }));
          },

          setSelectedAIs: (ais) => {
            set((state) => ({
              filters: { ...state.filters, selectedAIs: ais },
            }));
          },

          setDateRange: (range) => {
            set((state) => ({
              filters: { ...state.filters, dateRange: range },
            }));
          },

          setSortBy: (field) => {
            set((state) => ({
              filters: { ...state.filters, sortBy: field },
            }));
          },

          setSortOrder: (order) => {
            set((state) => ({
              filters: { ...state.filters, sortOrder: order },
            }));
          },

          clearFilters: () => {
            set({ filters: DEFAULT_FILTERS });
            storeLogger.debug('Filters cleared');
          },

          // ==================== Modals ====================

          openModal: (modalId, props) => {
            set({
              modal: { isOpen: true, modalId, modalProps: props },
            });
            storeLogger.debug('Modal opened', { modalId });
          },

          closeModal: () => {
            set({
              modal: { isOpen: false, modalId: null, modalProps: undefined },
            });
          },

          // ==================== Toasts ====================

          addToast: (toast) => {
            const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            const newToast: ToastNotification = {
              ...toast,
              id,
              createdAt: Date.now(),
              dismissible: toast.dismissible ?? true,
              duration: toast.duration ?? 5000,
            };

            set((state) => ({
              toasts: [...state.toasts, newToast],
            }));

            // Auto-remove after duration
            if (newToast.duration && newToast.duration > 0) {
              setTimeout(() => {
                get().removeToast(id);
              }, newToast.duration);
            }

            return id;
          },

          removeToast: (id) => {
            set((state) => ({
              toasts: state.toasts.filter((t) => t.id !== id),
            }));
          },

          clearToasts: () => {
            set({ toasts: [] });
          },

          // ==================== Preferences ====================

          toggleLineNumbers: () => {
            set((state) => ({ showLineNumbers: !state.showLineNumbers }));
          },

          toggleWordWrap: () => {
            set((state) => ({ wordWrap: !state.wordWrap }));
          },

          toggleMinimap: () => {
            set((state) => ({ minimap: !state.minimap }));
          },

          toggleAutoSave: () => {
            set((state) => ({ autoSave: !state.autoSave }));
          },

          toggleCompactMode: () => {
            set((state) => ({ compactMode: !state.compactMode }));
          },

          // ==================== Responsive ====================

          updateWindowSize: (width, height) => {
            set({
              windowWidth: width,
              windowHeight: height,
              isMobile: width < 768,
              isTablet: width >= 768 && width < 1024,
            });
          },

          // ==================== Utility ====================

          resetState: () => {
            set(initialState);
            storeLogger.info('UI store reset');
          },
        }),
        {
          name: 'nco-ui-store',
          partialize: (state) => ({
            // Persist UI preferences
            panels: state.panels,
            theme: state.theme,
            accentColor: state.accentColor,
            fontSize: state.fontSize,
            reducedMotion: state.reducedMotion,
            showLineNumbers: state.showLineNumbers,
            wordWrap: state.wordWrap,
            minimap: state.minimap,
            autoSave: state.autoSave,
            compactMode: state.compactMode,
            viewMode: state.viewMode,
            sidebarCollapsed: state.sidebarCollapsed,
          }),
        }
      )
    ),
    { name: 'UIStore' }
  )
);

// ============================================================================
// Selector Hooks
// ============================================================================

export const usePanel = (panelId: PanelId) => {
  const panel = useUIStore((state) => state.panels[panelId]);
  const togglePanel = useUIStore((state) => state.togglePanel);
  const setPanelVisibility = useUIStore((state) => state.setPanelVisibility);
  const setPanelSize = useUIStore((state) => state.setPanelSize);

  return {
    ...panel,
    toggle: () => togglePanel(panelId),
    setVisibility: (isVisible: boolean) => setPanelVisibility(panelId, isVisible),
    setSize: (size: number) => setPanelSize(panelId, size),
  };
};

export const useTheme = () => {
  const theme = useUIStore((state) => state.theme);
  const accentColor = useUIStore((state) => state.accentColor);
  const fontSize = useUIStore((state) => state.fontSize);
  const reducedMotion = useUIStore((state) => state.reducedMotion);
  const setTheme = useUIStore((state) => state.setTheme);
  const setAccentColor = useUIStore((state) => state.setAccentColor);
  const setFontSize = useUIStore((state) => state.setFontSize);
  const toggleReducedMotion = useUIStore((state) => state.toggleReducedMotion);

  return {
    theme, accentColor, fontSize, reducedMotion,
    setTheme, setAccentColor, setFontSize, toggleReducedMotion,
  };
};

export const useFilters = () => {
  const filters = useUIStore((state) => state.filters);
  const setSearchQuery = useUIStore((state) => state.setSearchQuery);
  const setSelectedTags = useUIStore((state) => state.setSelectedTags);
  const setSelectedStatus = useUIStore((state) => state.setSelectedStatus);
  const setSelectedAIs = useUIStore((state) => state.setSelectedAIs);
  const setDateRange = useUIStore((state) => state.setDateRange);
  const setSortBy = useUIStore((state) => state.setSortBy);
  const setSortOrder = useUIStore((state) => state.setSortOrder);
  const clearFilters = useUIStore((state) => state.clearFilters);

  return {
    filters,
    setSearchQuery, setSelectedTags, setSelectedStatus, setSelectedAIs,
    setDateRange, setSortBy, setSortOrder, clearFilters,
  };
};

export const useModal = () => {
  const modal = useUIStore((state) => state.modal);
  const openModal = useUIStore((state) => state.openModal);
  const closeModal = useUIStore((state) => state.closeModal);

  return { ...modal, openModal, closeModal };
};

export const useToasts = () => {
  const toasts = useUIStore((state) => state.toasts);
  const addToast = useUIStore((state) => state.addToast);
  const removeToast = useUIStore((state) => state.removeToast);
  const clearToasts = useUIStore((state) => state.clearToasts);

  return { toasts, addToast, removeToast, clearToasts };
};

export const useResponsive = () => {
  const isMobile = useUIStore((state) => state.isMobile);
  const isTablet = useUIStore((state) => state.isTablet);
  const windowWidth = useUIStore((state) => state.windowWidth);
  const windowHeight = useUIStore((state) => state.windowHeight);
  const updateWindowSize = useUIStore((state) => state.updateWindowSize);

  return { isMobile, isTablet, windowWidth, windowHeight, updateWindowSize };
};

// ============================================================================
// Window resize listener
// ============================================================================

if (typeof window !== 'undefined') {
  // Initialize window size
  useUIStore.getState().updateWindowSize(window.innerWidth, window.innerHeight);

  // Listen for resize events
  let resizeTimeout: ReturnType<typeof setTimeout> | null = null;
  window.addEventListener('resize', () => {
    if (resizeTimeout) clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(() => {
      useUIStore.getState().updateWindowSize(window.innerWidth, window.innerHeight);
    }, 100);
  });

  // Apply initial theme
  const theme = useUIStore.getState().theme;
  const root = document.documentElement;
  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.classList.add(prefersDark ? 'dark' : 'light');
  } else {
    root.classList.add(theme);
  }
}

export default useUIStore;
