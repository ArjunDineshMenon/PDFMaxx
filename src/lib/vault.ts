'use client';

export interface VaultEntryMeta {
  id: string;
  toolId: string;
  toolTitle: string;
  filename: string;
  mime: string;
  ext: string;
  size: number;
  summary: string;
  createdAt: number;
}

export interface VaultEntry extends VaultEntryMeta {
  bytes: Uint8Array;
}

const DB_NAME = 'pdfmaxx_vault_db';
const DB_VERSION = 1;
const STORE_NAME = 'outputs';
const MAX_VAULT_ITEMS = 10;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDb()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

function toMeta(rows: VaultEntry[]): VaultEntryMeta[] {
  return rows
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((r) => ({
      id: r.id,
      toolId: r.toolId,
      toolTitle: r.toolTitle,
      filename: r.filename,
      mime: r.mime,
      ext: r.ext,
      size: r.size,
      summary: r.summary,
      createdAt: r.createdAt,
    }));
}

export async function listVaultEntries(): Promise<VaultEntryMeta[]> {
  if (!hasIndexedDb()) return [];
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDb();
    const database = db;
    const rows = await new Promise<VaultEntry[]>((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as VaultEntry[]) || []);
      req.onerror = () => reject(req.error);
    });
    return toMeta(rows);
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function getVaultEntry(id: string): Promise<VaultEntry | null> {
  if (!hasIndexedDb()) return null;
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDb();
    const database = db;
    return await new Promise((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as VaultEntry) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  } finally {
    db?.close();
  }
}

export async function saveToVault(entry: Omit<VaultEntry, 'id' | 'createdAt'>): Promise<VaultEntryMeta[]> {
  if (!hasIndexedDb()) return [];
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDb();
    const database = db;
    const record: VaultEntry = {
      ...entry,
      bytes: new Uint8Array(entry.bytes),
      id: `vault_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
    };

    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    const rows = await new Promise<VaultEntry[]>((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as VaultEntry[]) || []);
      req.onerror = () => reject(req.error);
    });
    const sorted = toMeta(rows);

    if (sorted.length > MAX_VAULT_ITEMS) {
      const toDelete = sorted.slice(MAX_VAULT_ITEMS);
      await new Promise<void>((resolve, reject) => {
        const tx = database.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const item of toDelete) {
          store.delete(item.id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return sorted.slice(0, MAX_VAULT_ITEMS);
    }

    return sorted;
  } catch {
    return [];
  } finally {
    db?.close();
  }
}

export async function deleteVaultEntry(id: string): Promise<VaultEntryMeta[]> {
  if (!hasIndexedDb()) return [];
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDb();
    const database = db;
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore delete failure
  } finally {
    db?.close();
  }
  return listVaultEntries();
}

export async function clearVault(): Promise<void> {
  if (!hasIndexedDb()) return;
  let db: IDBDatabase | null = null;
  try {
    db = await openVaultDb();
    const database = db;
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore clear failure
  } finally {
    db?.close();
  }
}
