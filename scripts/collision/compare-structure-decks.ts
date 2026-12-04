// Visual deck (top of the Gobernación structure GLB) against the functional deck (road data) along
// each bridge it carries. A positive gap means the asset's concrete stands above the pavement the car
// drives on. Run: npx vite-node scripts/collision/compare-structure-decks.ts
import { readFileSync } from "node:fs";
import { createRoadLevels } from "../../src/domain/collision/roadLevels";
import { readGlbTriangles, topBelow } from "./glb";
import { loadHeadlessWorld } from "./headlessWorld";

const manifest = JSON.parse(readFileSync("public/models/zones/gobernacion/manifest.json", "utf8")) as {
  bridgeStructures: { id: string; glbPath: string; anchor: { x: number; y: number; z: number }; bridgeIds: string[] }[];
};
const w = loadHeadlessWorld();
const levels = createRoadLevels({ roads: w.project.roads, decks: w.decks, groundAt: w.groundAt, streets: w.streets, levelled: w.levelled });
for (const asset of manifest.bridgeStructures) {
  const mesh = readGlbTriangles(`public/${asset.glbPath}`, asset.anchor);
  for (const roadId of asset.bridgeIds) {
    const road = w.project.roads.find((r) => r.id === roadId);
    if (!road) continue;
    const gaps: number[] = [];
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1].position, b = road.nodes[i].position;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 0; d <= len; d += 2) {
        const x = a.x + (b.x - a.x) * d / len, z = a.z + (b.z - a.z) * d / len;
        const deck = levels.heightOnRoad(roadId, x, z)!;
        const top = topBelow(mesh, x, z, deck + 3);
        if (top !== undefined && top > deck - 3) gaps.push(top - deck);
      }
    }
    gaps.sort((p, q) => p - q);
    const q = (f: number) => gaps.length ? +gaps[Math.min(gaps.length - 1, Math.floor(f * gaps.length))].toFixed(2) : null;
    console.log(asset.id, roadId, { samples: gaps.length, min: q(0), median: q(0.5), max: q(0.999) });
  }
}
