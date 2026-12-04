// Usage: npx vite-node scripts/evidence/circunvalar-corridor/audit.ts [--baseline] [--out <dir>]
// Audits Avenida Circunvalar between Calle 8 and Calle 1 (Parque Arboleda – Comfamiliar – Parque La Rebeca)
// as the application builds it. --baseline leaves out the corridor grading (the state before this fix).
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildingBase } from "../../../src/domain/geometry/foundation";
import { GRADED_STREETS } from "../../../src/domain/world/streetGrades";
import {
  CIRCUNVALAR_CORRIDOR_BOUNDS, CIRCUNVALAR_CORRIDOR_CHAIN, CIRCUNVALAR_CORRIDOR_GRADED_STREETS, PARQUE_ARBOLEDA_EAST_ACCESS,
} from "../../../src/domain/world/circunvalarCorridor";
import { loadCorridorWorld } from "./load";
import {
  analyseProfile, carriagewayClearance, inBounds, junctionSpread, orderChain, pavementSurface, reverseChain, sampleChain,
} from "./metrics";

const args = process.argv.slice(2);
const baseline = args.includes("--baseline");
const outIdx = args.indexOf("--out");
const outDir = outIdx >= 0 ? resolve(args[outIdx + 1]) : null;
const corridorIds = new Set(CIRCUNVALAR_CORRIDOR_GRADED_STREETS.map((g) => g.roadId));
const graded = baseline ? GRADED_STREETS.filter((g) => !corridorIds.has(g.roadId)) : GRADED_STREETS;

const t0 = performance.now();
const w = loadCorridorWorld(graded);
const tLoad = performance.now() - t0;
const roadsById = new Map(w.project.roads.map((r) => [r.id, r]));
const chain = orderChain(roadsById, CIRCUNVALAR_CORRIDOR_CHAIN);
const chainIds = new Set<string>(CIRCUNVALAR_CORRIDOR_CHAIN);
const area = { ...CIRCUNVALAR_CORRIDOR_BOUNDS };
const nearby = w.project.roads.filter((r) => r.nodes.some((n) => inBounds(n.position, area)));
const t1 = performance.now();
const { mesh, surface } = pavementSurface(nearby, w.decks, w.groundAt, w.streets, w.levelled, { roads: w.project.roads, junctions: w.junctions });
const tMesh = performance.now() - t1;
const stations = sampleChain(chain, 1, { ...w, wheels: surface });
const findings = analyseProfile(stations);
// Drives A (La Rebeca → Arboleda, the chain backwards) and B (Arboleda → La Rebeca) in the right-hand
// lane, 2.6 m off the centreline.
const drives = {
  A_rebeca_a_arboleda: analyseProfile(sampleChain(reverseChain(chain), 0.5, { ...w, wheels: surface }, 2.6)),
  B_arboleda_a_rebeca: analyseProfile(sampleChain(chain, 0.5, { ...w, wheels: surface }, 2.6)),
};

// Query cost: the vehicle reads the pavement under each wheel every frame.
const t2 = performance.now();
let probes = 0;
for (let k = 0; k < 20; k++) for (const p of stations) { surface.heightsAt(p.x + 1.2, p.z); probes++; }
const queryUs = ((performance.now() - t2) * 1000) / probes;

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

const touching = w.junctions.filter((j) => j.members.some((m) => chainIds.has(m.roadId)));
const junctions = touching.map((j) => {
  const road = roadsById.get(j.members[0].roadId)!;
  const p = road.nodes.find((n) => n.id === j.members[0].nodeId)!.position;
  const { heights, spread } = junctionSpread(j, roadsById, w.streets, w.levelled);
  return { id: j.id, x: r3(p.x), z: r3(p.z), ground: r3(w.groundAt(p.x, p.z)), spread: r3(spread),
    heights: heights.map((h) => ({ roadId: h.roadId, y: r3(h.y) })) };
});

// Cross streets: steepest 2 m grade within 40 m of the corridor junction, on the drawn pavement.
const crossStreets = [...new Set(touching.flatMap((j) => j.members.map((m) => m.roadId)))]
  .filter((id) => !chainIds.has(id))
  .map((id) => roadsById.get(id)!)
  .filter((road) => !road.bridge)
  .map((road) => {
    const st = sampleChain({ roads: [road], forward: [true] }, 1, { ...w, wheels: surface });
    const ends = touching.flatMap((j) => j.members.filter((m) => m.roadId === road.id).map((m) => road.nodes.find((n) => n.id === m.nodeId)!.position));
    let max = 0;
    for (let i = 2; i < st.length; i++) {
      if (!ends.some((e) => Math.hypot(st[i].x - e.x, st[i].z - e.z) < 40)) continue;
      const y = (p: typeof st[number]) => (Number.isFinite(p.wheelY) ? p.wheelY : p.profileY);
      max = Math.max(max, Math.abs(y(st[i]) - y(st[i - 2])) / (st[i].s - st[i - 2].s));
    }
    return { id: road.id, label: road.label ?? null, width: road.width, maxGradeNearJunction: r3(max) };
  });

// Building invasions by the corridor and its immediate connections.
const buildings = w.project.buildings.filter((b) => inBounds(b.position, { minX: area.minX - 60, maxX: area.maxX + 60, minZ: area.minZ - 60, maxZ: area.maxZ + 60 }));
const invasions = nearby.filter((r) => r.type !== "peatonal" && !r.bridge).flatMap((road) => buildings.map((b) => ({
  roadId: road.id, label: road.label ?? null, buildingId: b.id, building: b.label ?? null, clearance: r3(carriagewayClearance(road, b)),
})).filter((v) => v.clearance < 0));

// Vehicle accesses: where each one meets the building it serves, and the steepest 5 m of its street.
const access = roadsById.get(PARQUE_ARBOLEDA_EAST_ACCESS)!;
const accessHeights = Array.from(w.streets.profiles.get(access.id)?.heights ?? w.levelled.profileOf(access)!.heights);
const steepest = (h: readonly number[]) => Math.max(...h.slice(1).map((y, i) => Math.abs(y - h[i]) / 5));
const mall = w.project.buildings.find((b) => b.id === "bld_osm_w131705685")!;
const calle5 = w.levelled.profileOf(roadsById.get("road_osm_286339311")!)!;
const accesses = [{
  roadId: access.id, buildingId: mall.id, endY: r3(accessHeights[accessHeights.length - 1]),
  buildingFloorY: r3(buildingBase(mall, w.groundAt).floorY), maxGrade5m: r3(steepest(accessHeights)),
  fedBy: { roadId: "road_osm_286339311", label: "Calle 5", maxGrade5m: r3(steepest(Array.from(calle5.heights))) },
}];

const nodes = chain.roads.map((road) => ({
  id: road.id, label: road.label ?? null, width: road.width, graded: w.streets.profiles.has(road.id),
  nodes: road.nodes.map((n) => {
    const { x, z } = n.position;
    const st = stations.reduce((best, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(best.x - x, best.z - z) ? p : best));
    return { id: n.id, x: r3(x), z: r3(z), raw: r3(w.rawGroundAt(x, z)), ground: r3(w.groundAt(x, z)), road: r3(st.profileY), wheel: r3(st.wheelY) };
  }),
}));

const report = {
  mode: baseline ? "baseline (sin rasante del corredor)" : "con rasante del corredor",
  chain: CIRCUNVALAR_CORRIDOR_CHAIN,
  profile: {
    lengthM: r3(findings.lengthM),
    maxGrade10m: { ...findings.maxGrade10m, grade: r3(findings.maxGrade10m.grade), s: r3(findings.maxGrade10m.s) },
    maxGradeBreak: { ...findings.maxGradeBreak, delta: r3(findings.maxGradeBreak.delta), s: r3(findings.maxGradeBreak.s) },
    maxWheelStep: { ...findings.maxWheelStep, step: r3(findings.maxWheelStep.step), s: r3(findings.maxWheelStep.s) },
    maxWheelProfileGap: r3(findings.maxWheelProfileGap),
    dips: findings.dips.map((d) => ({ ...d, s: r3(d.s), y: r3(d.y), depth: r3(d.depth) })),
    clearance: { min: r3(findings.minClearance), max: r3(findings.maxClearance) },
  },
  drives: Object.fromEntries(Object.entries(drives).map(([k, d]) => [k, {
    maxGrade10m: r3(Math.abs(d.maxGrade10m.grade)), maxGradeBreak: r3(d.maxGradeBreak.delta),
    maxWheelStep: { step: r3(d.maxWheelStep.step), s: r3(d.maxWheelStep.s), roadId: d.maxWheelStep.roadId },
    maxWheelProfileGap: r3(d.maxWheelProfileGap),
  }])),
  junctions, crossStreets, invasions, accesses, nodes,
  cost: { loadMs: Math.round(tLoad), meshMs: Math.round(tMesh), corridorTriangles: surface.triangles,
    meshVertices: mesh.positions.length / 3, surfaceQueryUs: r3(queryUs) },
};

console.log(`# Circunvalar La Rebeca–Arboleda · ${report.mode}`);
console.log(`longitud ${report.profile.lengthM} m · pendiente máx. (10 m) ${pct(findings.maxGrade10m.grade)} en s=${report.profile.maxGrade10m.s} (${findings.maxGrade10m.roadId})`);
console.log(`quiebre máx. de rasante ${pct(findings.maxGradeBreak.delta)} en s=${report.profile.maxGradeBreak.s} (${findings.maxGradeBreak.roadId})`);
console.log(`escalón máx. de rueda ${report.profile.maxWheelStep.step} m en s=${report.profile.maxWheelStep.s} (${findings.maxWheelStep.roadId}) · brecha malla/perfil ${report.profile.maxWheelProfileGap} m`);
console.log(`depresiones cerradas (≥1 m en ±60 m): ${report.profile.dips.map((d) => `s=${d.s} ${d.roadId} y=${d.y} prof=${d.depth}`).join("; ") || "ninguna"}`);
console.log(`holgura sobre terreno ${report.profile.clearance.min}..${report.profile.clearance.max} m`);
for (const [k, d] of Object.entries(report.drives)) {
  console.log(`recorrido ${k}: pendiente 10 m ${pct(d.maxGrade10m)} · quiebre ${pct(d.maxGradeBreak)} · escalón ${d.maxWheelStep.step} m en s=${d.maxWheelStep.s} (${d.maxWheelStep.roadId}) · brecha malla/perfil ${d.maxWheelProfileGap} m`);
}
console.log("## Nodos");
for (const r of nodes) {
  console.log(`${r.id} ${r.label ?? ""} w=${r.width} graded=${r.graded}`);
  for (const n of r.nodes) console.log(`  ${n.id} (${n.x},${n.z}) raw=${n.raw} ground=${n.ground} road=${n.road} wheel=${n.wheel}`);
}
console.log("## Juntas (spread > 0.05 m)");
for (const j of junctions.filter((j) => j.spread > 0.05)) console.log(`${j.id} (${j.x},${j.z}) spread=${j.spread} ${j.heights.map((h) => `${h.roadId.replace("road_osm_", "")}=${h.y}`).join(" ")}`);
console.log("## Transversales (pendiente máx. 2 m a ≤40 m de la junta)");
for (const c of crossStreets) console.log(`${c.id} ${c.label ?? ""} w=${c.width} ${pct(c.maxGradeNearJunction)}`);
console.log("## Invasiones calzada/huella");
for (const v of invasions) console.log(`${v.roadId} ${v.label ?? ""} × ${v.buildingId} ${v.building ?? ""}: ${v.clearance} m`);
console.log("## Accesos");
for (const a of accesses) console.log(`${a.roadId} → ${a.buildingId}: termina a ${a.endY} m, piso ${a.buildingFloorY} m · pendiente máx. 5 m ${pct(a.maxGrade5m)} · ${a.fedBy.label} ${pct(a.fedBy.maxGrade5m)}`);
console.log(`## Coste: carga ${report.cost.loadMs} ms · malla ${report.cost.meshMs} ms · ${report.cost.corridorTriangles} triángulos · consulta ${report.cost.surfaceQueryUs} µs`);

if (outDir) {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, "audit.json"), JSON.stringify(report, null, 2));
  const csv = ["s,x,z,roadId,rawGround,ground,profileY,wheelY",
    ...stations.map((p) => [p.s, p.x, p.z].map((v) => v.toFixed(2)).concat(p.roadId, ...[p.rawGround, p.ground, p.profileY, p.wheelY].map((v) => v.toFixed(3))).join(","))];
  writeFileSync(resolve(outDir, "profile.csv"), csv.join("\n") + "\n");
}
