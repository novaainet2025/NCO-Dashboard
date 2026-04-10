/**
 * useEnvironment Hook
 * Fetches and caches environment information
 * Note: Falls back to default NCO environment when API not available
 */

import { useState, useEffect } from 'react';

export interface EnvironmentBadge {
  type: string;
  name: string;
  icon: string;
  color: string;
}

// Default NCO environment badge
const DEFAULT_NCO_BADGE: EnvironmentBadge = {
  type: 'nco',
  name: 'NCO Dashboard',
  icon: 'terminal',
  color: '#22c55e', // Green for NCO
};

export function useEnvironment() {
  const [badge, setBadge] = useState<EnvironmentBadge | null>(DEFAULT_NCO_BADGE);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchEnvironment = async () => {
      try {
        const response = await fetch('/api/environment/badge');
        if (!response.ok) {
          // API not available, use default NCO badge
          setBadge(DEFAULT_NCO_BADGE);
          return;
        }
        const data = await response.json();

        if (data.success && data.badge) {
          setBadge(data.badge);
        } else {
          // Fallback to default NCO badge
          setBadge(DEFAULT_NCO_BADGE);
        }
      } catch (err) {
        // API not available in NCO-only mode, use default badge silently
        setBadge(DEFAULT_NCO_BADGE);
      } finally {
        setIsLoading(false);
      }
    };

    fetchEnvironment();
  }, []);

  return { badge, isLoading, error };
}
