import type { UrbanProject } from "../types";
import { toBuilding, type WorldBuilding } from "./worldToProject";
import sector from "./pinaresAlamos.data.json";

const creditSeparator = " · ";

export function attachPinaresAlamos(project: UrbanProject, occupiedIds?: ReadonlySet<string>): UrbanProject {
  return attachSupplement(project, sector, occupiedIds);
}

/** Add a building-only sector to the reference or one independent proposal. */
export function attachSupplement(
  project: UrbanProject,
  supplement: { id: string; source: { attribution: string }; buildings: readonly object[] },
  occupiedIds?: ReadonlySet<string>
): UrbanProject {
  const sectorBuildings = supplement.buildings as readonly WorldBuilding[];
  const sectorBuildingIds = new Set(sectorBuildings.map(({ id }) => id));
  const attribution = supplement.source.attribution;
  const { metadata } = project;
  const { bounds, appliedSectorIds = [] } = metadata;
  if (
    metadata.datasetId !== "pereira-ampliada" ||
    !bounds ||
    appliedSectorIds.includes(supplement.id)
  ) {
    return project;
  }
  if (
    !sectorBuildings.every(({ footprint }) =>
      footprint.every(
        ({ x, z }) => x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ
      )
    )
  )
    return project;

  // Older clients keep building IDs and source credits while stripping new metadata fields.
  // Any evidence of prior application means remaining gaps may be intentional demolitions.
  const credited = metadata.attribution?.split(creditSeparator).includes(attribution) ?? false;
  const wasApplied = credited || project.buildings.some(({ id }) => sectorBuildingIds.has(id));
  const buildings = wasApplied
    ? project.buildings
    : [
        ...project.buildings,
        ...sectorBuildings.filter(({ id }) => !occupiedIds?.has(id)).map(toBuilding),
      ];
  return {
    ...project,
    buildings,
    metadata: {
      ...metadata,
      appliedSectorIds: [...appliedSectorIds, supplement.id],
      attribution: credited
        ? metadata.attribution
        : [metadata.attribution, attribution].filter(Boolean).join(creditSeparator),
    },
  };
}
