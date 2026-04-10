import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { AIProviderStatusInfo, ALL_AI_PROVIDERS, AIProvider, AIProviderStatusType } from '@/types/ai-provider';
import { ncoWebSocket, WebSocketEvent } from '@/lib/nco-websocket';
import { storeLogger } from '@/lib/logger';

const log = storeLogger.child('ai-status');

interface AIStatusStore {
  providers: Record<AIProvider, AIProviderStatusInfo>;
  isInitialized: boolean;
  
  updateProviderStatus: (provider: AIProvider, updates: Partial<AIProviderStatusInfo>) => void;
  setAllProviders: (statuses: Record<AIProvider, AIProviderStatusInfo>) => void;
  initialize: () => void;
  handleWebSocketEvent: (event: WebSocketEvent) => void;
}

// Default to 'connecting' before first API fetch completes.
// This shows a brief cyan indicator, then resolves to real status (idle/offline/working).
// Previously defaulted to 'idle' which falsely showed all 9 providers as green/ready.
const DEFAULT_STATUS: AIProviderStatusInfo = {
  provider: 'gemini',
  status: 'connecting',  // Show 'connecting' until real status arrives from API
  isConnected: false,    // Unknown until API responds
  queueLength: 0,
  completedTasks: 0,
  isRateLimited: false,
  updatedAt: new Date().toISOString(),
};

const INITIAL_PROVIDERS = ALL_AI_PROVIDERS.reduce((acc, provider) => {
  acc[provider] = {
    ...DEFAULT_STATUS,
    provider,
  };
  return acc;
}, {} as Record<AIProvider, AIProviderStatusInfo>);

export const useAIStatusStore = create<AIStatusStore>()(
  devtools(
    (set, get) => ({
      providers: INITIAL_PROVIDERS,
      isInitialized: false,

      updateProviderStatus: (provider, updates) => {
        set((state) => ({
          providers: {
            ...state.providers,
            [provider]: {
              ...state.providers[provider],
              ...updates,
              updatedAt: new Date().toISOString(),
            },
          },
        }));
      },

      setAllProviders: (statuses) => {
        set({ providers: statuses });
      },

      initialize: () => {
        if (get().isInitialized) return;

        fetch('/api/ai-providers/status')
          .then((res) => res.json())
          .then((data) => {
            if (data.statuses) {
              const newStatuses = { ...get().providers };
              Object.entries(data.statuses).forEach(([key, val]) => {
                if (key in newStatuses) {
                  newStatuses[key as AIProvider] = {
                    ...newStatuses[key as AIProvider],
                    ...(val as Partial<AIProviderStatusInfo>),
                  };
                }
              });
              set({ providers: newStatuses });
            }
          })
          .catch((err) => log.error('Failed to fetch initial AI status', err));

        const ws = ncoWebSocket;
        
        ws.on('ai_status_update', (event) => get().handleWebSocketEvent(event));
        ws.on('task_start', (event) => get().handleWebSocketEvent(event));
        ws.on('task_complete', (event) => get().handleWebSocketEvent(event));
        ws.on('task_failed', (event) => get().handleWebSocketEvent(event));
        ws.on('rate_limit', (event) => get().handleWebSocketEvent(event));

        set({ isInitialized: true });
      },

      handleWebSocketEvent: (event) => {
        if (event.type === 'ai_status_update' && event.ai) {
          const updates = event.data as Partial<AIProviderStatusInfo> | undefined;
          if (updates) {
             get().updateProviderStatus(event.ai as AIProvider, updates);
          }
          return;
        }

        if (event.type === 'task_start' && event.ai) {
           get().updateProviderStatus(event.ai as AIProvider, {
             status: 'working' as AIProviderStatusType,
             activeTask: {
               taskId: event.taskId || '',
               taskName: 'Processing...', 
               startedAt: new Date().toISOString(),
               prompt: event.prompt, 
             }
           });
        }

        if ((event.type === 'task_complete' || event.type === 'task_failed') && event.ai) {
           get().updateProviderStatus(event.ai as AIProvider, {
             status: 'idle' as AIProviderStatusType,
             activeTask: undefined,
           });
        }
        
        if (event.type === 'rate_limit' && event.ai) {
           get().updateProviderStatus(event.ai as AIProvider, {
             status: 'rate_limited' as AIProviderStatusType,
             isRateLimited: true,
             rateLimitReason: event.reason,
             rateLimitEndsAt: event.endsAt,
           });
        }
      },
    }),
    { name: 'AIStatusStore' }
  )
);
