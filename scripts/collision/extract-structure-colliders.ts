// Writes src/domain/world/gobernacionStructureColliders.json from the Gobernación structure GLBs.
// Run after changing a structure asset: npx vite-node scripts/collision/extract-structure-colliders.ts
import { writeFileSync } from "node:fs";
import { extractStructureColliders } from "./structureColliders";

const set = extractStructureColliders();
writeFileSync("src/domain/world/gobernacionStructureColliders.json", JSON.stringify(set) + "\n");
for (const a of set.assets) console.log(a.assetId, a.walls.length / 6, "walls", a.sha256.slice(0, 12));
