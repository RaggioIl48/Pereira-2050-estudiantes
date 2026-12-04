// Writes the solids of the Terminal apron as structure colliders, standing on the application's ground.
// Run with: npx vite-node scripts/corredor-terminal/build-colliders.ts
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import type { StructureColliderSet } from "../../src/domain/collision/structureColliders";
import { apronSolids, CORREDOR_GLB_ROOT } from "../../src/domain/world/corredorTerminal";
import { loadHeadlessWorld } from "../parque-el-lago/headless-ground";

const { groundAt } = loadHeadlessWorld();
const round = (v: number) => Math.round(v * 100) / 100;
const glbPath = `${CORREDOR_GLB_ROOT}terminal-apron.glb`;

const set: StructureColliderSet = {
  zoneId: "corredor-terminal",
  chunkM: 3,
  assets: [{
    assetId: "terminal-apron",
    glbPath,
    sha256: createHash("sha256").update(readFileSync(`public/${glbPath}`)).digest("hex"),
    bridgeIds: [],
    halfThickness: 0,
    walls: [],
    polygons: apronSolids().map((solid) => {
      const grounds = solid.points.map((p) => groundAt(p.x, p.z));
      return {
        id: solid.id,
        points: solid.points.map((p) => ({ x: round(p.x), z: round(p.z) })),
        yMin: round(Math.min(...grounds) - 0.5),
        yMax: round(Math.max(...grounds) + solid.heightM),
      };
    }),
  }],
};

writeFileSync("src/domain/world/corredorTerminalColliders.json", `${JSON.stringify(set)}\n`);
console.log(`${set.assets[0].polygons!.length} solids`);
