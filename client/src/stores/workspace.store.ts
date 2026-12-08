import { create } from 'zustand';
import { z } from 'zod';
import { BUSINESS_CATEGORY_IDS, SALES_GOAL_IDS } from '@jual-lah/shared';
import { readVersioned, writeVersioned, STORAGE_KEYS } from '@/services/storage.service';
import { useUiStore } from '@/stores/ui.store';

export const workspaceSchema = z.object({
  workspaceId: z.string().uuid(),
  displayName: z.string().trim().min(1).max(80),
  businessName: z.string().trim().max(120),
  businessType: z.enum(BUSINESS_CATEGORY_IDS).nullable(),
  preferredLanguage: z.enum(['ms', 'en', 'zh']),
  onboardingStatus: z.enum(['pending', 'completed', 'skipped']),
  primarySalesGoal: z.enum(SALES_GOAL_IDS).nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type LocalWorkspace = z.infer<typeof workspaceSchema>;
type PersistenceStatus = 'saved' | 'missing' | 'invalid' | 'unavailable' | 'write-failed';

function newWorkspace(): LocalWorkspace {
  const now = new Date().toISOString();
  const workspaceId = globalThis.crypto?.randomUUID?.() ?? (() => {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  })();
  return {
    workspaceId, displayName: 'Boss', businessName: '', businessType: null,
    preferredLanguage: useUiStore.getState().locale, onboardingStatus: 'pending', primarySalesGoal: null,
    createdAt: now, updatedAt: now,
  };
}

interface WorkspaceState {
  workspace: LocalWorkspace;
  persistenceStatus: PersistenceStatus;
  update: (patch: Partial<Pick<LocalWorkspace, 'displayName' | 'businessName' | 'businessType' | 'preferredLanguage' | 'onboardingStatus' | 'primarySalesGoal'>>) => boolean;
}

const restored = readVersioned(STORAGE_KEYS.workspace, workspaceSchema);
const initialWorkspace = restored.status === 'ok' ? restored.data : newWorkspace();
const initialSaved = restored.status === 'missing' ? writeVersioned(STORAGE_KEYS.workspace, initialWorkspace) : false;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  workspace: initialWorkspace,
  persistenceStatus: restored.status === 'ok' || initialSaved ? 'saved' : restored.status === 'missing' ? 'write-failed' : restored.status,
  update: (patch) => {
    const next = workspaceSchema.parse({ ...get().workspace, ...patch, updatedAt: new Date().toISOString() });
    const current = get().persistenceStatus;
    if (current === 'invalid' || current === 'unavailable') {
      set({ workspace: next });
      return false;
    }
    const saved = writeVersioned(STORAGE_KEYS.workspace, next);
    set({ workspace: next, persistenceStatus: saved ? 'saved' : 'write-failed' });
    return saved;
  },
}));

