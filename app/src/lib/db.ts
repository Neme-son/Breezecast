// IndexedDB storage for the web build. Shortcut: swap for the Rust/SQLite core (ARCHITECTURE §6) in the Tauri build.
export type StoreName = 'songs' | 'media' | 'themes' | 'kv';

let dbp: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  return dbp ??= new Promise((resolve, reject) => {
    const r = indexedDB.open('breezecast', 1);
    r.onupgradeneeded = () => {
      for (const s of ['songs', 'media', 'themes']) r.result.createObjectStore(s, { keyPath: 'id' });
      r.result.createObjectStore('kv');
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function req<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  return open().then(db => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const r = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(r ? (r.result as T) : (undefined as T));
    tx.onerror = tx.onabort = () => reject(tx.error);
  }));
}

export const getAll = <T>(store: StoreName) => req<T[]>(store, 'readonly', s => s.getAll());
export const get = <T>(store: StoreName, key: string) => req<T | undefined>(store, 'readonly', s => s.get(key));
export const put = (store: StoreName, value: unknown, key?: string) => req<void>(store, 'readwrite', s => { s.put(value, key); });
export const putMany = (store: StoreName, values: unknown[]) => req<void>(store, 'readwrite', s => { for (const v of values) s.put(v); });
export const del = (store: StoreName, key: string) => req<void>(store, 'readwrite', s => { s.delete(key); });
export const clear = (store: StoreName) => req<void>(store, 'readwrite', s => { s.clear(); });

/** Ask the browser not to evict our data under storage pressure. */
export const persist = () => navigator.storage?.persist?.().catch(() => false);
