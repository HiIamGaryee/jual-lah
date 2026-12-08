import type { PosterImage } from './poster-renderer';

export const POSTER_ASSET_DB = { name: 'jual-lah-poster-assets', version: 1, store: 'assets' } as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_SOURCE_SIDE = 12_000;
export const MAX_STORED_SIDE = 2400;
type AllowedType = 'image/jpeg' | 'image/png' | 'image/webp';

export class PosterAssetError extends Error {
  constructor(readonly code: 'IMAGE_TOO_LARGE' | 'IMAGE_UNSUPPORTED' | 'IMAGE_DECODE_FAILED' | 'IMAGE_DIMENSIONS_TOO_LARGE' | 'ASSET_STORAGE_UNAVAILABLE' | 'ASSET_WRITE_FAILED' | 'ASSET_NOT_FOUND') {
    super(code);
  }
}

interface StoredAsset { id: string; blob: Blob; type: AllowedType; width: number; height: number; createdAt: string }

/** Detects the real format from magic bytes; the file name and declared MIME type are ignored. */
export async function sniffImageType(file: Blob): Promise<AllowedType | null> {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG' && bytes[4] === 0x0d && bytes[5] === 0x0a) return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

async function decode(blob: Blob): Promise<ImageBitmap> {
  if (typeof createImageBitmap !== 'function') throw new PosterAssetError('IMAGE_DECODE_FAILED');
  try { return await createImageBitmap(blob); } catch { throw new PosterAssetError('IMAGE_DECODE_FAILED'); }
}

/** Validates, decodes and (when needed) downsizes a merchant photo before persistence. */
export async function prepareImage(file: Blob): Promise<{ blob: Blob; type: AllowedType; image: PosterImage }> {
  if (file.size > MAX_IMAGE_BYTES) throw new PosterAssetError('IMAGE_TOO_LARGE');
  const type = await sniffImageType(file);
  if (!type) throw new PosterAssetError('IMAGE_UNSUPPORTED');
  const bitmap = await decode(file);
  if (!bitmap.width || !bitmap.height) throw new PosterAssetError('IMAGE_DECODE_FAILED');
  if (Math.max(bitmap.width, bitmap.height) > MAX_SOURCE_SIDE) { bitmap.close(); throw new PosterAssetError('IMAGE_DIMENSIONS_TOO_LARGE'); }
  const scale = Math.min(1, MAX_STORED_SIDE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1) return { blob: file, type, image: { source: bitmap, width: bitmap.width, height: bitmap.height } };
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new PosterAssetError('IMAGE_DECODE_FAILED');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const outType: AllowedType = type === 'image/png' ? 'image/png' : 'image/jpeg';
  const resized = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, outType, 0.9));
  if (!resized) throw new PosterAssetError('IMAGE_DECODE_FAILED');
  const image = await decode(resized);
  return { blob: resized, type: outType, image: { source: image, width: image.width, height: image.height } };
}

/* ── IndexedDB with an in-memory session fallback ───────────────────── */

const sessionAssets = new Map<string, StoredAsset>();
let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new PosterAssetError('ASSET_STORAGE_UNAVAILABLE'));
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(POSTER_ASSET_DB.name, POSTER_ASSET_DB.version);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(POSTER_ASSET_DB.store)) request.result.createObjectStore(POSTER_ASSET_DB.store, { keyPath: 'id' }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new PosterAssetError('ASSET_STORAGE_UNAVAILABLE'));
    request.onblocked = () => reject(new PosterAssetError('ASSET_STORAGE_UNAVAILABLE'));
  }).catch((error) => { dbPromise = null; throw error; });
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then((db) => new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(POSTER_ASSET_DB.store, mode);
    const request = action(transaction.objectStore(POSTER_ASSET_DB.store));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(new PosterAssetError(mode === 'readwrite' ? 'ASSET_WRITE_FAILED' : 'ASSET_STORAGE_UNAVAILABLE'));
    transaction.onabort = () => reject(new PosterAssetError('ASSET_WRITE_FAILED'));
  }));
}

export const posterAssetsRepository = {
  /** Persists a prepared photo. `persisted: false` means it only lives for this session. */
  async saveAsset(prepared: { blob: Blob; type: AllowedType; image: PosterImage }): Promise<{ id: string; persisted: boolean }> {
    const asset: StoredAsset = { id: crypto.randomUUID(), blob: prepared.blob, type: prepared.type, width: prepared.image.width, height: prepared.image.height, createdAt: new Date().toISOString() };
    try {
      await run('readwrite', (store) => store.put(asset));
      return { id: asset.id, persisted: true };
    } catch {
      sessionAssets.set(asset.id, asset);
      return { id: asset.id, persisted: false };
    }
  },
  async loadImage(id: string): Promise<PosterImage> {
    let asset = sessionAssets.get(id);
    if (!asset) {
      try { asset = await run<StoredAsset | undefined>('readonly', (store) => store.get(id) as IDBRequest<StoredAsset | undefined>); } catch { asset = undefined; }
    }
    if (!asset) throw new PosterAssetError('ASSET_NOT_FOUND');
    const bitmap = await decode(asset.blob);
    return { source: bitmap, width: bitmap.width, height: bitmap.height };
  },
  /** Deletes stored photos no saved promotion or poster draft still references. */
  async cleanupUnreferenced(referenced: ReadonlySet<string>): Promise<number> {
    [...sessionAssets.keys()].filter((id) => !referenced.has(id)).forEach((id) => sessionAssets.delete(id));
    try {
      const ids = await run<IDBValidKey[]>('readonly', (store) => store.getAllKeys());
      const orphaned = ids.filter((id): id is string => typeof id === 'string' && !referenced.has(id));
      await Promise.all(orphaned.map((id) => run('readwrite', (store) => store.delete(id))));
      return orphaned.length;
    } catch { return 0; }
  },
};
