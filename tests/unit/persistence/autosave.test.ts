import { describe, it, expect } from "vitest";
import {
  createAutosave,
  KeyValueStore,
} from "../../../src/persistence/autosave";
import { defaultProject } from "../../../src/seed/defaultProject";

function createMemoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    async get(key: string) {
      return map.get(key) ?? null;
    },
    async set(key: string, value: string) {
      map.set(key, value);
    },
    async delete(key: string) {
      map.delete(key);
    },
  };
}

describe("Autoguardado (G1-T10)", () => {
  it("ida y vuelta con almacén en memoria", async () => {
    const store = createMemoryStore();
    const autosave = createAutosave(store);

    const empty = await autosave.load();
    expect(empty).toBeNull();

    const now = "2026-11-07T13:00:00Z";
    await autosave.save(defaultProject, now);

    const loaded = await autosave.load();
    expect(loaded).not.toBeNull();
    expect(loaded?.ok).toBe(true);
    if (loaded && loaded.ok) {
      expect(loaded.project.metadata.updatedAt).toBe(now);
    }
  });

  it("dato inválido devuelve errores sin lanzar excepción", async () => {
    const store = createMemoryStore();
    await store.set("autosave.v1", "{ not json ");
    const autosave = createAutosave(store);

    const loaded = await autosave.load();
    expect(loaded).not.toBeNull();
    expect(loaded?.ok).toBe(false);
    if (loaded && !loaded.ok) {
      expect(loaded.errors).toEqual(["El archivo no es JSON válido"]);
    }
  });

  it("clear borra el autoguardado", async () => {
    const store = createMemoryStore();
    const autosave = createAutosave(store);
    await autosave.save(defaultProject, "2026-11-07T13:00:00Z");

    await autosave.clear();
    const loaded = await autosave.load();
    expect(loaded).toBeNull();
  });
});
