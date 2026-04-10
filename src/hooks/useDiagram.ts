/**
 * useDiagram Hook
 *
 * React hook for managing diagram state, analysis, and AI interactions.
 *
 * @module hooks/useDiagram
 */

import { useState, useCallback, useMemo } from 'react';
import {
  dependencyAnalyzer,
  type DependencyGraph,
  type ProjectStructure,
  type UMLDiagram,
} from '@/lib/diagram/dependency-analyzer';

// ============================================================================
// Types
// ============================================================================

export type DiagramTab = 'dependency' | 'uml' | 'structure' | 'ai-analysis';
export type UMLType = 'class' | 'sequence' | 'flowchart' | 'er';

export interface DiagramState {
  activeTab: DiagramTab;
  isLoading: boolean;
  error: string | null;
  dependencyGraph: DependencyGraph | null;
  projectStructure: ProjectStructure | null;
  umlDiagram: UMLDiagram | null;
  umlType: UMLType;
  aiSuggestions: Array<{ ai: string; suggestion: string }>;
  selectedNodes: string[];
  highlightCircular: boolean;
  showOrphans: boolean;
}

export interface DiagramActions {
  setActiveTab: (tab: DiagramTab) => void;
  analyzeDependencies: (rootPath: string) => Promise<void>;
  loadProjectStructure: (rootPath: string) => Promise<void>;
  generateUML: (files: string[], type: UMLType, ai?: string) => Promise<void>;
  analyzeWithAI: (rootPath: string, ais?: string[]) => Promise<void>;
  selectNode: (nodeId: string) => void;
  clearSelection: () => void;
  toggleCircularHighlight: () => void;
  toggleOrphans: () => void;
  setUMLType: (type: UMLType) => void;
  reset: () => void;
}

export interface UseDiagramReturn extends DiagramState, DiagramActions {}

// ============================================================================
// Initial State
// ============================================================================

const initialState: DiagramState = {
  activeTab: 'dependency',
  isLoading: false,
  error: null,
  dependencyGraph: null,
  projectStructure: null,
  umlDiagram: null,
  umlType: 'class',
  aiSuggestions: [],
  selectedNodes: [],
  highlightCircular: true,
  showOrphans: false,
};

// ============================================================================
// Hook Implementation
// ============================================================================

export function useDiagram(defaultRootPath?: string): UseDiagramReturn {
  const [state, setState] = useState<DiagramState>(initialState);

  // Tab navigation
  const setActiveTab = useCallback((tab: DiagramTab) => {
    setState((prev) => ({ ...prev, activeTab: tab, error: null }));
  }, []);

  // Analyze dependencies
  const analyzeDependencies = useCallback(async (rootPath: string) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const graph = await dependencyAnalyzer.analyzeDependencies(rootPath);
      setState((prev) => ({
        ...prev,
        dependencyGraph: graph,
        isLoading: false,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to analyze dependencies',
        isLoading: false,
      }));
    }
  }, []);

  // Load project structure
  const loadProjectStructure = useCallback(async (rootPath: string) => {
    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      const structure = await dependencyAnalyzer.getProjectStructure(rootPath);
      setState((prev) => ({
        ...prev,
        projectStructure: structure,
        isLoading: false,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : 'Failed to load project structure',
        isLoading: false,
      }));
    }
  }, []);

  // Generate UML diagram
  const generateUML = useCallback(
    async (files: string[], type: UMLType, ai: string = 'claude-code') => {
      setState((prev) => ({ ...prev, isLoading: true, error: null, umlType: type }));

      try {
        const diagram = await dependencyAnalyzer.generateUMLWithAI(
          { files, diagramType: type },
          ai
        );
        setState((prev) => ({
          ...prev,
          umlDiagram: diagram,
          isLoading: false,
        }));
      } catch (error) {
        setState((prev) => ({
          ...prev,
          error: error instanceof Error ? error.message : 'Failed to generate UML',
          isLoading: false,
        }));
      }
    },
    []
  );

  // AI analysis with multiple providers
  const analyzeWithAI = useCallback(
    async (rootPath: string, ais: string[] = ['claude-code', 'gemini', 'codex']) => {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        const result = await dependencyAnalyzer.analyzeWithMultipleAIs(rootPath, ais);
        setState((prev) => ({
          ...prev,
          dependencyGraph: result.dependencies,
          aiSuggestions: result.suggestions,
          isLoading: false,
        }));
      } catch (error) {
        setState((prev) => ({
          ...prev,
          error: error instanceof Error ? error.message : 'Failed to analyze with AI',
          isLoading: false,
        }));
      }
    },
    []
  );

  // Node selection
  const selectNode = useCallback((nodeId: string) => {
    setState((prev) => ({
      ...prev,
      selectedNodes: prev.selectedNodes.includes(nodeId)
        ? prev.selectedNodes.filter((id) => id !== nodeId)
        : [...prev.selectedNodes, nodeId],
    }));
  }, []);

  const clearSelection = useCallback(() => {
    setState((prev) => ({ ...prev, selectedNodes: [] }));
  }, []);

  // Toggle options
  const toggleCircularHighlight = useCallback(() => {
    setState((prev) => ({ ...prev, highlightCircular: !prev.highlightCircular }));
  }, []);

  const toggleOrphans = useCallback(() => {
    setState((prev) => ({ ...prev, showOrphans: !prev.showOrphans }));
  }, []);

  const setUMLType = useCallback((type: UMLType) => {
    setState((prev) => ({ ...prev, umlType: type }));
  }, []);

  // Reset state
  const reset = useCallback(() => {
    setState(initialState);
  }, []);

  // Memoized computed values
  const computedState = useMemo(() => {
    const circularNodes = state.dependencyGraph?.circularDependencies.flat() || [];
    const orphanNodes = state.dependencyGraph?.orphans || [];

    return {
      ...state,
      hasCircularDependencies: circularNodes.length > 0,
      hasOrphans: orphanNodes.length > 0,
      circularNodeIds: new Set(circularNodes),
      orphanNodeIds: new Set(orphanNodes),
    };
  }, [state]);

  return {
    ...computedState,
    setActiveTab,
    analyzeDependencies,
    loadProjectStructure,
    generateUML,
    analyzeWithAI,
    selectNode,
    clearSelection,
    toggleCircularHighlight,
    toggleOrphans,
    setUMLType,
    reset,
  };
}

export default useDiagram;
