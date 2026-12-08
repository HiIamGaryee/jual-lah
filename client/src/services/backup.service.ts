import { z } from 'zod';
import { STORAGE_KEYS, readVersioned, writeVersioned } from './storage.service';
import { workspaceSchema, useWorkspaceStore } from '@/stores/workspace.store';
import { localProductsSchema, localProductsRepository, notifyProductsChanged } from '@/features/products/repositories/local-products.repository';
import { useUiStore } from '@/stores/ui.store';
import i18n from '@/config/i18n';
import { draftSchema, builderDraftStore } from '@/features/builder/hooks/useBuilderDraftStore';
import { savedPromotionsSchema } from '@/features/saved-promotions/saved-promotion.schema';
import { notifySavedPromotionsChanged } from '@/features/saved-promotions/saved-promotions.repository';
import { posterPreferencesSchema } from '@/features/posters/poster.schema';

const backupSchema = z.object({
  format: z.literal('jual-lah-backup'), schemaVersion: z.literal(1), exportedAt: z.string().datetime(),
  workspace: workspaceSchema, products: localProductsSchema,
  preferences: z.object({ preferredLanguage: z.enum(['ms', 'en', 'zh']) }).strict(),
  draft: draftSchema.nullable().optional(),
  // Step 13 additions — optional so earlier backups remain valid. Photos are referenced by id only.
  savedPromotions: savedPromotionsSchema.optional(),
  posterPreferences: posterPreferencesSchema.nullable().optional(),
}).strict();

export type LocalBackup = z.infer<typeof backupSchema>;
export const MAX_BACKUP_BYTES = 2_000_000;
const RECOVERY_KEY = 'jual-lah:backup-recovery:v1';

export function createBackup(): LocalBackup {
  const workspaceState = useWorkspaceStore.getState();
  const stored = readVersioned(STORAGE_KEYS.workspace, workspaceSchema);
  if (stored.status !== 'ok' || workspaceState.persistenceStatus !== 'saved') throw new Error('WORKSPACE_NOT_PERSISTED');
  const products = localProductsRepository.readAll();
  builderDraftStore.get();
  if (builderDraftStore.getStatus() === 'unsaved' && !builderDraftStore.flush()) throw new Error('DRAFT_NOT_PERSISTED');
  const draft = readVersioned(STORAGE_KEYS.builderDraft, draftSchema);
  if (draft.status === 'invalid' || draft.status === 'unavailable') throw new Error('DRAFT_NOT_READABLE');
  const saved = readVersioned(STORAGE_KEYS.savedPromotions, savedPromotionsSchema);
  if (saved.status === 'invalid' || saved.status === 'unavailable') throw new Error('SAVED_NOT_READABLE');
  const poster = readVersioned(STORAGE_KEYS.posterPreferences, posterPreferencesSchema);
  return backupSchema.parse({
    format: 'jual-lah-backup', schemaVersion: 1, exportedAt: new Date().toISOString(),
    workspace: stored.data, products, preferences: { preferredLanguage: stored.data.preferredLanguage }, draft: draft.status === 'ok' ? draft.data : null,
    savedPromotions: saved.status === 'ok' ? saved.data : [], posterPreferences: poster.status === 'ok' ? poster.data : null,
  });
}

export function parseBackup(text: string): LocalBackup {
  if (new Blob([text]).size > MAX_BACKUP_BYTES) throw new Error('BACKUP_TOO_LARGE');
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error('BACKUP_INVALID_JSON'); }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) throw new Error('BACKUP_INVALID_SCHEMA');
  if (parsed.data.preferences.preferredLanguage !== parsed.data.workspace.preferredLanguage) throw new Error('BACKUP_LANGUAGE_MISMATCH');
  return parsed.data;
}

export function missingBackupDraftProducts(backup: LocalBackup): string[] {
  const ids = new Set(backup.products.map((product) => product.id));
  const missing = new Set<string>();
  backup.draft?.blocks.forEach((block) => Object.values(block.values).forEach((value) => {
    if (!value || typeof value !== 'object') return;
    const field = value as Record<string, unknown>;
    const references = [field.productId, ...(Array.isArray(field.productIds) ? field.productIds : []), ...(Array.isArray(field.items) ? field.items.map((item) => item?.productId) : [])];
    references.forEach((id) => { if (typeof id === 'string' && !ids.has(id)) missing.add(id); });
  }));
  return [...missing];
}

/** Caller must obtain explicit confirmation after showing the parsed preview. */
export function restoreBackup(backup: LocalBackup): void {
  const validated = backupSchema.parse(backup);
  const currentWorkspace = readVersioned(STORAGE_KEYS.workspace, workspaceSchema);
  if (currentWorkspace.status === 'invalid' || currentWorkspace.status === 'unavailable') throw new Error('WORKSPACE_DATA_UNREADABLE');
  localProductsRepository.readAll(); // rejects invalid or unavailable current product records
  const currentDraft = readVersioned(STORAGE_KEYS.builderDraft, draftSchema);
  if (currentDraft.status === 'invalid' || currentDraft.status === 'unavailable') throw new Error('DRAFT_DATA_UNREADABLE');
  const keys = [STORAGE_KEYS.workspace, STORAGE_KEYS.products, STORAGE_KEYS.builderDraft, STORAGE_KEYS.savedPromotions, STORAGE_KEYS.posterPreferences] as const;
  let previous: Record<(typeof keys)[number], string | null>;
  try {
    previous = Object.fromEntries(keys.map((key) => [key, localStorage.getItem(key)])) as typeof previous;
    localStorage.setItem(RECOVERY_KEY, JSON.stringify({ workspace: previous[STORAGE_KEYS.workspace], products: previous[STORAGE_KEYS.products], draft: previous[STORAGE_KEYS.builderDraft], savedPromotions: previous[STORAGE_KEYS.savedPromotions], posterPreferences: previous[STORAGE_KEYS.posterPreferences], capturedAt: new Date().toISOString() }));
  } catch { throw new Error('BACKUP_RECOVERY_FAILED'); }
  const restoreRaw = (key: string, value: string | null) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
  let saved = writeVersioned(STORAGE_KEYS.products, validated.products) && writeVersioned(STORAGE_KEYS.workspace, validated.workspace);
  if (saved && validated.draft !== undefined) {
    if (validated.draft === null) {
      try { localStorage.removeItem(STORAGE_KEYS.builderDraft); } catch { saved = false; }
    } else saved = writeVersioned(STORAGE_KEYS.builderDraft, validated.draft);
  }
  // Older backups without these sections leave current saved promotions and poster preferences untouched.
  if (saved && validated.savedPromotions !== undefined) saved = writeVersioned(STORAGE_KEYS.savedPromotions, validated.savedPromotions);
  if (saved && validated.posterPreferences) saved = writeVersioned(STORAGE_KEYS.posterPreferences, validated.posterPreferences);
  if (!saved) {
    try { keys.forEach((key) => restoreRaw(key, previous[key])); } catch { throw new Error('BACKUP_ROLLBACK_FAILED'); }
    throw new Error('BACKUP_WRITE_FAILED');
  }
  useWorkspaceStore.setState({ workspace: validated.workspace, persistenceStatus: 'saved' });
  useUiStore.getState().setLocale(validated.preferences.preferredLanguage);
  void i18n.changeLanguage(validated.preferences.preferredLanguage);
  notifyProductsChanged();
  notifySavedPromotionsChanged();
  builderDraftStore.reload();
}

/** Photo references in a backup; image files themselves are not included in JSON backups. */
export function backupPhotoReferenceCount(backup: LocalBackup): number {
  const ids = new Set([...(backup.savedPromotions ?? []).flatMap((item) => item.posterSettings?.photos ?? []), ...(backup.posterPreferences?.manualDraft?.photos ?? [])].map((photo) => photo.assetId));
  return ids.size;
}
