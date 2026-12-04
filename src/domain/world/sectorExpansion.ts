import type { Junction, Road, UrbanProject, WorldBounds } from "../types";
import type { TerrainGrid } from "../terrain";
import type { WorldData } from "./worldToProject";

import sectorCatalog from "./sectorCatalog.json";
type Sector = Pick<WorldData, "buildings" | "roads" | "areas" | "junctions"> & {
  before: WorldBounds;
  bounds: WorldBounds;
  extraCols: number;
};
function sameBounds(a: WorldBounds | undefined, b: WorldBounds) {
  return a && a.minX === b.minX && a.maxX === b.maxX && a.minZ === b.minZ && a.maxZ === b.maxZ;
}
function appendUnique<T extends { id: string }>(old: T[], added: T[]) {
  const ids = new Set(old.map((x) => x.id));
  return [...old, ...added.filter((x) => !ids.has(x.id))];
}

/** Reuse the existing junction identity where the new strip meets an old intersection. */
function joinSeams(old: Junction[], additions: Junction[]): Junction[] {
  const byNode = new Map(old.flatMap((j) => j.members.map((n) => [n.nodeId, j] as const)));
  const replacements = new Map<string, Junction>();
  const fresh: Junction[] = [];
  const occupied = new Set(old.map((j) => j.id));
  for (const patch of additions) {
    const owner = patch.members.map((n) => byNode.get(n.nodeId)).find(Boolean);
    if (!owner) {
      // A user may have moved the entire original intersection. Keep each network independent.
      const id = occupied.has(patch.id) ? "gis_detached_" + patch.members[0].nodeId : patch.id;
      fresh.push({ ...patch, id });
      continue;
    }
    const members = replacements.get(owner.id)?.members ?? owner.members;
    const known = new Set(members.map((n) => n.nodeId));
    replacements.set(owner.id, {
      ...owner,
      members: [...members, ...patch.members.filter((n) => !known.has(n.nodeId))],
    });
  }
  return [...old.map((j) => replacements.get(j.id) ?? j), ...fresh];
}

export function attachSector(
  world: WorldData,
  grid: TerrainGrid,
  sector: Sector,
  strip: ArrayBuffer
) {
  const extra = sector.extraCols;
  if (
    !sameBounds(world.meta.bounds, sector.before) ||
    !Number.isSafeInteger(extra) ||
    extra <= 0 ||
    strip.byteLength !== grid.rows * extra * 2
  )
    throw Error("Extensión GIS incompatible con el terreno base");
  const cols = grid.cols + extra;
  const heights = new Float32Array(grid.rows * cols);
  const dm = new DataView(strip);
  for (let row = 0; row < grid.rows; row++) {
    for (let c = 0; c < grid.cols; c++) heights[row * cols + c] = grid.heights[row * grid.cols + c];
    for (let c = 0; c < extra; c++)
      heights[row * cols + grid.cols + c] = dm.getInt16((row * extra + c) * 2, true) / 10;
  }
  return {
    grid: { ...grid, cols, heights },
    world: {
      ...world,
      meta: { ...world.meta, bounds: sector.bounds },
      terrain: { ...world.terrain, cols },
      buildings: appendUnique(world.buildings, sector.buildings),
      roads: appendUnique(world.roads, sector.roads),
      areas: appendUnique(world.areas, sector.areas),
      junctions: joinSeams(world.junctions, sector.junctions),
    },
  };
}

/** Only expand saves from the known earlier extent. Its new extent survives JSON/IndexedDB. */
export function appendSectorToSave(saved: UrbanProject, current: UrbanProject): UrbanProject {
  const first = sectorCatalog.findIndex((s) => sameBounds(saved.metadata.bounds, s.before));
  const last = sectorCatalog.findIndex((s) => sameBounds(current.metadata.bounds, s.bounds));
  if (
    saved.metadata.datasetId !== "pereira-ampliada" ||
    current.metadata.datasetId !== saved.metadata.datasetId ||
    first < 0 ||
    last < first
  )
    return saved;
  const prefixes = sectorCatalog.slice(first, last + 1).map((s) => "gis_" + s.id + "_");
  const addedId = (id: string) => prefixes.some((prefix) => id.startsWith(prefix));
  const added = (e: { id: string }) => addedId(e.id);
  const roads = appendUnique(saved.roads, current.roads.filter(added));
  const seamJunctions = (current.junctions ?? []).filter((j) =>
    j.members.some((n) => addedId(n.roadId))
  );
  const needed = new Set(seamJunctions.flatMap((j) => j.members.map((n) => n.roadId)));
  const positions = (list: Road[]) =>
    new Map(
      list
        .filter((r) => needed.has(r.id))
        .flatMap((r) => r.nodes.map((n) => [n.id, n.position] as const))
    );
  const savedPoints = positions(roads),
    reference = positions(current.roads);
  const savedJunctions = new Set(saved.junctions?.map((j) => j.id));
  const junctions = seamJunctions
    .filter((j) => added(j) || savedJunctions.has(j.id))
    .map((j) => ({
      ...j,
      members: j.members.filter((n) => {
        const p = savedPoints.get(n.nodeId),
          q = reference.get(n.nodeId);
        return (
          p &&
          q &&
          p.x === q.x &&
          p.z === q.z &&
          (added(j) ||
            addedId(n.roadId) ||
            saved.junctions
              ?.find((old) => old.id === j.id)
              ?.members.some((m) => m.nodeId === n.nodeId))
        );
      }),
    }))
    .filter((j) => new Set(j.members.map((n) => n.roadId)).size > 1);
  return {
    ...saved,
    metadata: { ...saved.metadata, bounds: current.metadata.bounds },
    buildings: appendUnique(saved.buildings, current.buildings.filter(added)),
    roads,
    areas: appendUnique(saved.areas, current.areas.filter(added)),
    junctions: joinSeams(saved.junctions ?? [], junctions),
  };
}
