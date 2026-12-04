import { useEffect, useState } from "react";
import type { Group } from "three";
import { loadVehicleTemplate, type VehicleModelId } from "./vehicleLibrary";

/**
 * Templates of the given vehicle models, as they finish loading. A model that fails to load stays
 * absent, and its vehicles keep the procedural prototype (with a warning in the console).
 */
export function useVehicleTemplates(ids: readonly VehicleModelId[]): ReadonlyMap<VehicleModelId, Group> {
  const [templates, setTemplates] = useState<ReadonlyMap<VehicleModelId, Group>>(new Map());
  const key = [...new Set(ids)].sort().join("|");
  useEffect(() => {
    let cancelled = false;
    for (const id of key ? (key.split("|") as VehicleModelId[]) : []) {
      loadVehicleTemplate(id)
        .then((template) => {
          if (!cancelled) setTemplates((previous) => (previous.get(id) === template ? previous : new Map(previous).set(id, template)));
        })
        .catch((error: unknown) => console.warn(`Se conserva el vehículo provisional para ${id}`, error));
    }
    return () => {
      cancelled = true;
    };
  }, [key]);
  return templates;
}
