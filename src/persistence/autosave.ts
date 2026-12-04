import { UrbanProject } from "../domain/types";
import { ImportResult, parseProject, serializeProject } from "./serialize";

export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

const STORE_NAME = "keyvalue";
const AUTOSAVE_KEY = "autosave.v1";

export function createIndexedDbStore(dbName = "pereira3d"): KeyValueStore {
  function openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof window === "undefined" || !window.indexedDB) {
        return reject(new Error("IndexedDB no está disponible en este entorno"));
      }

      const request = window.indexedDB.open(dbName, 1);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error ?? new Error("Error abriendo base de datos IndexedDB"));
      };
    });
  }

  return {
    async get(key: string): Promise<string | null> {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        try {
          const tx = db.transaction(STORE_NAME, "readonly");
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(key);
          req.onsuccess = () => {
            const val = req.result;
            resolve(typeof val === "string" ? val : null);
          };
          req.onerror = () => reject(req.error);
        } catch (err) {
          reject(err);
        }
      });
    },

    async set(key: string, value: string): Promise<void> {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        try {
          const tx = db.transaction(STORE_NAME, "readwrite");
          const store = tx.objectStore(STORE_NAME);
          const req = store.put(value, key);
          // A successful request can still be rolled back. Navigation must wait
          // for the transaction commit before treating the city as saved.
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onabort = () => {
            db.close();
            reject(tx.error ?? new Error("No se pudo confirmar el guardado"));
          };
          tx.onerror = () => { db.close(); reject(tx.error); };
          req.onerror = () => reject(req.error);
        } catch (err) {
          reject(err);
        }
      });
    },

    async delete(key: string): Promise<void> {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        try {
          const tx = db.transaction(STORE_NAME, "readwrite");
          const store = tx.objectStore(STORE_NAME);
          const req = store.delete(key);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        } catch (err) {
          reject(err);
        }
      });
    },
  };
}

export function createAutosave(store: KeyValueStore) {
  return {
    async save(project: UrbanProject, now: string): Promise<void> {
      const json = serializeProject(project, now);
      await store.set(AUTOSAVE_KEY, json);
    },

    async load(): Promise<ImportResult | null> {
      const text = await store.get(AUTOSAVE_KEY);
      if (!text) return null;
      return parseProject(text);
    },

    async clear(): Promise<void> {
      await store.delete(AUTOSAVE_KEY);
    },
  };
}
