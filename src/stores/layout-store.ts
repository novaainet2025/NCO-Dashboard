import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { ReactNode } from 'react';
import { storeLogger } from '@/lib/logger';

const log = storeLogger.child('layout');

export type PanelId = 'fileTree' | 'editor' | 'chat' | 'terminal';

export interface PanelState {
  isVisible: boolean;
  size: number;
}

export interface LayoutState {
  panels: Record<PanelId, PanelState>;
  activePanel: PanelId | null;
}

export interface LayoutActions {
  togglePanel: (panelId: PanelId) => void;
  setPanelVisibility: (panelId: PanelId, isVisible: boolean) => void;
  setPanelSize: (panelId: PanelId, size: number) => void;
  setActivePanel: (panelId: PanelId | null) => void;
  resetLayout: () => void;
}

export type LayoutContextType = LayoutState & LayoutActions;

const STORAGE_KEY = 'ide-layout-state';

const DEFAULT_LAYOUT_STATE: LayoutState = {
  panels: {
    fileTree: { isVisible: true, size: 15 },
    editor: { isVisible: true, size: 65 },
    chat: { isVisible: true, size: 20 },
    terminal: { isVisible: true, size: 25 },
  },
  activePanel: null,
};

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export interface LayoutProviderProps {
  children: ReactNode;
  initialState?: Partial<LayoutState>;
}

export function LayoutProvider({ children, initialState }: LayoutProviderProps) {
  // Load initial state from localStorage or use defaults
  const [state, setState] = useState<LayoutState>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as LayoutState;
        return {
          ...DEFAULT_LAYOUT_STATE,
          ...parsed,
          ...initialState,
          panels: {
            ...DEFAULT_LAYOUT_STATE.panels,
            ...parsed.panels,
            ...initialState?.panels,
          },
        };
      }
    } catch (error) {
      log.warn('Failed to load layout state from localStorage', error);
    }
    return {
      ...DEFAULT_LAYOUT_STATE,
      ...initialState,
      panels: {
        ...DEFAULT_LAYOUT_STATE.panels,
        ...initialState?.panels,
      },
    };
  });

  // Persist state to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      log.warn('Failed to save layout state to localStorage', error);
    }
  }, [state]);

  const togglePanel = useCallback((panelId: PanelId) => {
    setState((prev) => ({
      ...prev,
      panels: {
        ...prev.panels,
        [panelId]: {
          ...prev.panels[panelId],
          isVisible: !prev.panels[panelId].isVisible,
        },
      },
    }));
  }, []);

  const setPanelVisibility = useCallback((panelId: PanelId, isVisible: boolean) => {
    setState((prev) => ({
      ...prev,
      panels: {
        ...prev.panels,
        [panelId]: {
          ...prev.panels[panelId],
          isVisible,
        },
      },
    }));
  }, []);

  const setPanelSize = useCallback((panelId: PanelId, size: number) => {
    setState((prev) => ({
      ...prev,
      panels: {
        ...prev.panels,
        [panelId]: {
          ...prev.panels[panelId],
          size,
        },
      },
    }));
  }, []);

  const setActivePanel = useCallback((panelId: PanelId | null) => {
    setState((prev) => ({
      ...prev,
      activePanel: panelId,
    }));
  }, []);

  const resetLayout = useCallback(() => {
    setState(DEFAULT_LAYOUT_STATE);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value: LayoutContextType = {
    ...state,
    togglePanel,
    setPanelVisibility,
    setPanelSize,
    setActivePanel,
    resetLayout,
  };

  return React.createElement(LayoutContext.Provider, { value }, children);
}

export function useLayout(): LayoutContextType {
  const context = useContext(LayoutContext);
  if (!context) {
    throw new Error('useLayout must be used within LayoutProvider');
  }
  return context;
}

// Convenience hooks for specific panels
export function usePanel(panelId: PanelId) {
  const { panels, togglePanel, setPanelVisibility, setPanelSize } = useLayout();
  return {
    ...panels[panelId],
    toggle: () => togglePanel(panelId),
    setVisibility: (isVisible: boolean) => setPanelVisibility(panelId, isVisible),
    setSize: (size: number) => setPanelSize(panelId, size),
  };
}
