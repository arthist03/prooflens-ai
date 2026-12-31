import type { AuditExportRecord } from '../domain/exportFormatter';

export const HISTORY_CONSENT_STORAGE_KEY = 'prooflens_history_consent';
export const TOUR_DISMISSED_STORAGE_KEY = 'prooflens_tour_dismissed';
const DB_NAME = 'prooflens_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'audit_history';

export interface StoredAuditHistoryEntry {
  id: string;
  savedAtIso: string;
  documentName: string;
  merchant: string;
  date: string | null;
  currency: string;
  totalMinorUnits: number | null;
  status: string;
  record: AuditExportRecord;
}

export function getHistoryConsent(): boolean {
  try {
    return window.localStorage.getItem(HISTORY_CONSENT_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setHistoryConsent(enabled: boolean): void {
  try {
    if (enabled) {
      window.localStorage.setItem(HISTORY_CONSENT_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(HISTORY_CONSENT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction errors in hardened environments.
  }
}

function openHistoryDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      resolve(null);
      return;
    }
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveAuditHistoryEntry(
  record: AuditExportRecord,
): Promise<StoredAuditHistoryEntry | null> {
  if (!getHistoryConsent()) return null;
  const db = await openHistoryDb();
  if (!db) return null;

  const entry: StoredAuditHistoryEntry = {
    id: `${record.extracted.documentId}_${Date.now()}`,
    savedAtIso: new Date().toISOString(),
    documentName: record.documentName,
    merchant: record.extracted.merchant.value ?? 'Unknown merchant',
    date: record.extracted.date.value,
    currency: record.extracted.currency,
    totalMinorUnits: record.extracted.totalMinorUnits.value,
    status: record.verification.status,
    record,
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);
      tx.oncomplete = () => {
        db.close();
        resolve(entry);
      };
      tx.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function listAuditHistoryEntries(): Promise<StoredAuditHistoryEntry[]> {
  const db = await openHistoryDb();
  if (!db) return [];

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        db.close();
        const items = (req.result as StoredAuditHistoryEntry[]) ?? [];
        items.sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
        resolve(items);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    } catch {
      db.close();
      resolve([]);
    }
  });
}

export async function deleteAuditHistoryEntry(id: string): Promise<void> {
  const db = await openHistoryDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearAllLocalData(): Promise<void> {
  try {
    window.localStorage.removeItem(HISTORY_CONSENT_STORAGE_KEY);
    window.localStorage.removeItem(TOUR_DISMISSED_STORAGE_KEY);
  } catch {
    // Ignore
  }

  const db = await openHistoryDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
