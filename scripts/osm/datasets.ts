import { createHash } from "node:crypto";

export const ORIGIN = { lat: 4.8143212, lon: -75.694638 };
export const DATASETS = {
  center: { name: "Centro de Pereira y Viaducto", directory: "pereira-centro",
    bbox: { south: 4.806, west: -75.702, north: 4.824, east: -75.68 } },
  expanded: { name: "Pereira ampliada · Providencia, Cuba y Universidad", directory: "pereira-ampliada",
    bbox: { south: 4.785, west: -75.752, north: 4.824, east: -75.678 } },
} as const;

/** Query identity includes bounds, filters and output geometry, never category alone. */
export function osmCacheKey(category: string, query: string): string {
  return `${category}-${createHash("sha256").update(query).digest("hex").slice(0, 20)}.json`;
}
