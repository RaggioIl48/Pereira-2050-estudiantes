// Usage: npx vite-node scripts/evidence/circunvalar-corridor/foundations.ts [--out <dir>]
// Floor and foundation of every building near the corridor, before and after the corridor grading.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildingBase } from "../../../src/domain/geometry/foundation";
import { GRADED_STREETS } from "../../../src/domain/world/streetGrades";
import { CIRCUNVALAR_CORRIDOR_BOUNDS, CIRCUNVALAR_CORRIDOR_GRADED_STREETS } from "../../../src/domain/world/circunvalarCorridor";
import { loadCorridorWorld } from "./load";
import { inBounds } from "./metrics";

const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const ids = new Set(CIRCUNVALAR_CORRIDOR_GRADED_STREETS.map((g) => g.roadId));
const area = { minX: CIRCUNVALAR_CORRIDOR_BOUNDS.minX - 60, maxX: CIRCUNVALAR_CORRIDOR_BOUNDS.maxX + 60,
  minZ: CIRCUNVALAR_CORRIDOR_BOUNDS.minZ - 60, maxZ: CIRCUNVALAR_CORRIDOR_BOUNDS.maxZ + 60 };
const before = loadCorridorWorld(GRADED_STREETS.filter((g) => !ids.has(g.roadId)));
const after = loadCorridorWorld(GRADED_STREETS);
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const rows = after.project.buildings.filter((b) => inBounds(b.position, area)).map((b) => {
  const a = buildingBase(b, before.groundAt), c = buildingBase(b, after.groundAt);
  return { id: b.id, label: b.label ?? null, floorBefore: r3(a.floorY), floorAfter: r3(c.floorY), delta: r3(c.floorY - a.floorY),
    kindBefore: (a.plan as { kind?: string }).kind ?? null, kindAfter: (c.plan as { kind?: string }).kind ?? null };
});
const changed = rows.filter((r) => Math.abs(r.delta) > 0.01 || r.kindBefore !== r.kindAfter).sort((p, q) => Math.abs(q.delta) - Math.abs(p.delta));
console.log(`${rows.length} edificios en el área; ${changed.length} cambian de piso (>1 cm) o de cimentación`);
for (const r of changed) console.log(`${r.id} ${r.label ?? ""}: ${r.floorBefore} → ${r.floorAfter} (${r.delta >= 0 ? "+" : ""}${r.delta}) ${r.kindBefore}→${r.kindAfter}`);
if (outIdx >= 0) {
  const dir = resolve(args[outIdx + 1]);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, "foundations.json"), JSON.stringify({ buildings: rows.length, changed }, null, 2));
}
