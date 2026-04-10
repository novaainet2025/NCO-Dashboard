/**
 * React Hook for NCO Healthcare Service
 */

import { useState, useEffect, useCallback } from 'react';
import {
  healthcareService,
  featureDetector,
  repairEngine,
  type HealthcareState,
  type SystemHealthStatus,
  type HealthcareConfig,
  type RepairAction,
  type Feature,
  type HealthcareEvent,
} from '../lib/healthcare';

/**
 * Main healthcare hook
 */
export function useHealthcare() {
  const [state, setState] = useState<HealthcareState>(healthcareService.getState());

  useEffect(() => {
    // Subscribe to state changes
    const unsubscribe = healthcareService.subscribe((newState) => {
      setState(newState);
    });

    // Get initial state
    setState(healthcareService.getState());

    return unsubscribe;
  }, []);

  // Actions
  const start = useCallback(() => {
    healthcareService.start();
  }, []);

  const stop = useCallback(() => {
    healthcareService.stop();
  }, []);

  const forceCheck = useCallback(async () => {
    return healthcareService.forceCheck();
  }, []);

  const triggerRepair = useCallback(async (action: RepairAction) => {
    return healthcareService.triggerRepair(action);
  }, []);

  const installFeature = useCallback(async (featureId: string) => {
    return healthcareService.installFeature(featureId);
  }, []);

  const updateConfig = useCallback((updates: Partial<HealthcareConfig>) => {
    healthcareService.updateConfig(updates);
  }, []);

  const clearHistory = useCallback(() => {
    healthcareService.clearHistory();
  }, []);

  const resetStatistics = useCallback(() => {
    healthcareService.resetStatistics();
  }, []);

  return {
    state,
    isRunning: state.isRunning,
    status: state.currentStatus,
    config: state.config,
    history: state.history,
    // Actions
    start,
    stop,
    forceCheck,
    triggerRepair,
    installFeature,
    updateConfig,
    clearHistory,
    resetStatistics,
  };
}

/**
 * Hook for health status only (lightweight)
 */
export function useHealthStatus() {
  const [status, setStatus] = useState<SystemHealthStatus | null>(
    healthcareService.getStatus()
  );

  useEffect(() => {
    const unsubscribe = healthcareService.subscribe((state) => {
      setStatus(state.currentStatus);
    });

    return unsubscribe;
  }, []);

  return status;
}

/**
 * Hook for healthcare events/history
 */
export function useHealthcareHistory(limit: number = 50) {
  const [history, setHistory] = useState<HealthcareEvent[]>([]);

  useEffect(() => {
    const unsubscribe = healthcareService.subscribe((state) => {
      setHistory(state.history.slice(0, limit));
    });

    // Initial load
    setHistory(healthcareService.getHistory().slice(0, limit));

    return unsubscribe;
  }, [limit]);

  return history;
}

/**
 * Hook for feature detection
 */
export function useFeatureDetection() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [missingFeatures, setMissingFeatures] = useState<Feature[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const detectFeatures = useCallback(async () => {
    setIsLoading(true);
    try {
      const all = await featureDetector.detectAll();
      setFeatures(all);
      setMissingFeatures(all.filter(f => f.status === 'missing'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    detectFeatures();
  }, [detectFeatures]);

  const installFeature = useCallback(async (featureId: string) => {
    const success = await featureDetector.installFeature(featureId);
    if (success) {
      await detectFeatures();
    }
    return success;
  }, [detectFeatures]);

  return {
    features,
    missingFeatures,
    isLoading,
    detectFeatures,
    installFeature,
    installQueue: featureDetector.getQueuedInstallCommands(),
    clearInstallQueue: () => featureDetector.clearInstallQueue(),
  };
}

/**
 * Hook for repair engine
 */
export function useRepairEngine() {
  const [history, setHistory] = useState(repairEngine.getHistory());

  useEffect(() => {
    repairEngine.onComplete(() => {
      setHistory(repairEngine.getHistory());
    });
  }, []);

  const executeRepair = useCallback(async (action: RepairAction) => {
    const result = await repairEngine.executeRepair(action);
    setHistory(repairEngine.getHistory());
    return result;
  }, []);

  return {
    history,
    executeRepair,
    clearHistory: () => {
      repairEngine.clearHistory();
      setHistory([]);
    },
  };
}

/**
 * Hook for healthcare configuration
 */
export function useHealthcareConfig() {
  const [config, setConfig] = useState<HealthcareConfig>(
    healthcareService.getConfig()
  );

  useEffect(() => {
    const unsubscribe = healthcareService.subscribe((state) => {
      setConfig(state.config);
    });

    return unsubscribe;
  }, []);

  const updateConfig = useCallback((updates: Partial<HealthcareConfig>) => {
    healthcareService.updateConfig(updates);
  }, []);

  return {
    config,
    updateConfig,
  };
}
