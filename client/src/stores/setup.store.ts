import { create } from 'zustand';
import { fetchHealth, ApiRequestError } from '@/services/api-client';
import type { HealthData } from '@jual-lah/shared';

export type BackendState =
  | { status: 'checking' }
  | { status: 'online'; health: HealthData }
  | { status: 'offline'; message: string };

interface SetupState {
  backend: BackendState;
  checkHealth: () => Promise<void>;
}

/**
 * Holds live backend health status for the Step 01 setup screen.
 * Never fakes success: an unreachable backend stays visibly offline.
 */
export const useSetupStore = create<SetupState>((set) => ({
  backend: { status: 'checking' },
  checkHealth: async () => {
    set({ backend: { status: 'checking' } });
    try {
      const health = await fetchHealth();
      set({ backend: { status: 'online', health } });
    } catch (error) {
      const message =
        error instanceof ApiRequestError && error.status === 0
          ? 'Backend unreachable'
          : error instanceof Error
            ? error.message
            : 'Unknown error';
      set({ backend: { status: 'offline', message } });
    }
  },
}));
