import type { UrbanProject } from "../types";
import { toBuilding, type WorldBuilding } from "./worldToProject";
import sector from "./laRebecaInfill.data.json";

export const LA_REBECA_INFILL_SECTOR_ID = sector.id;
export const LA_REBECA_INFILL_PREFIX = "amco_la-rebeca_";

const sectorBuildings = sector.buildings as WorldBuilding[];
const sectorBuildingIds = new Set(sectorBuildings.map(({ id }) => id));
const attribution = sector.source.attribution;
const creditSeparator = " · ";

/**
 * Attaches verified AMCO Construccion 2026 infill footprints in the La Rebeca–Comfamiliar
 * corridor on world load and on import of compatible projects made before this sector.
 */
export function attachLaRebecaInfill(
  project: UrbanProject,
  occupiedIds?: ReadonlySet<string>
): UrbanProject {
  const { metadata } = project;
  const { bounds } = metadata;
  if (metadata.datasetId !== "pereira-ampliada" || !bounds) {
    return project;
  }
  if (
    !sectorBuildings.every(({ footprint }) =>
      footprint.every(
        ({ x, z }) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ
      )
    )
  ) {
    return project;
  }

  const credited = metadata.attribution?.split(creditSeparator).includes(attribution) ?? false;
  // The source credit survives even if a saved proposal demolished every footprint.
  if (credited) return project;
  const wasApplied = project.buildings.some(({ id }) => sectorBuildingIds.has(id));

  return {
    ...project,
    buildings: wasApplied
      ? project.buildings
      : [...project.buildings, ...sectorBuildings.filter(({ id }) => !occupiedIds?.has(id)).map(toBuilding)],
    metadata: {
      ...metadata,
      attribution: [metadata.attribution, attribution].filter(Boolean).join(creditSeparator),
    },
  };
}
