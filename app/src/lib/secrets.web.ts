// Ablage für die Sitzung in der Web-App: IndexedDB dieser Herkunft (https://leonlab28.github.io).
// Schwächer als der Schlüsselbund: Jedes Skript, das unter dieser Adresse läuft, kann den Eintrag lesen.
// Eine Home-Bildschirm-App hat ihren eigenen Speicher, getrennt von Safari; die 7-Tage-Löschregel von Safari gilt für sie nicht.

const DB = 'ldb';
const STORE = 'kv';

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const conn = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = conn.transaction(STORE, mode);
      const req = op(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    conn.close();
  }
}

export async function readSecret(key: string): Promise<string | null> {
  const v = await run<unknown>('readonly', (s) => s.get(key));
  return typeof v === 'string' ? v : null;
}

export async function writeSecret(key: string, value: string): Promise<void> {
  await run('readwrite', (s) => s.put(value, key));
  // Bitte an den Browser, den Speicher nicht bei Platzmangel zu räumen. Ablehnung ist kein Fehler.
  try {
    await navigator.storage?.persist?.();
  } catch {}
}

export async function deleteSecret(key: string): Promise<void> {
  await run('readwrite', (s) => s.delete(key));
}
