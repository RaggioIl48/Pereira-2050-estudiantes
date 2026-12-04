// Extracts the Plaza de Bolívar / Cathedral neighbourhood from the open-data world file
// into a compact layout consumed by the Blender model builder. Read-only on the Three.js project.
//
// Usage: node pipeline/export_layout.mjs   (run from experiments/unity-catedral-urp)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "..", "..", "..");
const world = JSON.parse(readFileSync(resolve(repo, "public/data/pereira-centro/world.json"), "utf8"));
const specSource = readFileSync(resolve(repo, "src/domain/world/plazaBolivar.ts"), "utf8");

const RADIUS = 190;
const CENTER = { x: -4.4, z: 3.4 };
const CATHEDRAL_ID = "bld_osm_w384169521";

// Plaza building specs (id, front, name, archetype, referenceHeight, observedFloors) from the domain file.
const specs = {};
const specRe =
  /id:\s*(?:"([^"]+)"|CATHEDRAL_ID),\s*front:\s*"([^"]+)",\s*name:\s*"([^"]+)",[\s\S]*?archetype:\s*"([^"]+)",[\s\S]*?referenceHeight:\s*([\d.]+),\s*observedFloors:\s*(\d+)/g;
for (const m of specSource.matchAll(specRe)) {
  specs[m[1] ?? CATHEDRAL_ID] = {
    front: m[2],
    name: m[3],
    archetype: m[4],
    referenceHeight: Number(m[5]),
    floors: Number(m[6]),
  };
}

const dist = (p) => Math.hypot(p.x - CENTER.x, p.z - CENTER.z);
const centroid = (pts) => ({
  x: pts.reduce((s, p) => s + p.x, 0) / pts.length,
  z: pts.reduce((s, p) => s + p.z, 0) / pts.length,
});
const round = (pts) => pts.map((p) => [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100]);

const buildings = world.buildings
  .filter((b) => b.footprint.length >= 3 && dist(centroid(b.footprint)) < RADIUS)
  .map((b) => {
    const spec = specs[b.id];
    return {
      id: b.id,
      label: b.label ?? spec?.name ?? null,
      type: b.type,
      height: spec?.referenceHeight ?? b.height,
      heightSource: spec ? "plaza-spec" : b.heightSource,
      floors: spec?.floors ?? null,
      archetype: spec?.archetype ?? null,
      front: spec?.front ?? null,
      footprint: round(b.footprint),
    };
  });

const roads = world.roads
  .filter((r) => !r.tunnel && r.nodes.some((n) => dist(n.position) < RADIUS))
  .map((r) => ({
    id: r.id,
    type: r.type,
    label: r.label ?? null,
    width: r.width,
    bridge: Boolean(r.bridge),
    nodes: round(r.nodes.map((n) => n.position)),
  }));

const areas = world.areas
  .filter((a) => a.polygon.length >= 3 && dist(centroid(a.polygon)) < RADIUS)
  .map((a) => ({ id: a.id, type: a.type, label: a.label ?? null, polygon: round(a.polygon) }));

const layout = {
  source: {
    file: "public/data/pereira-centro/world.json",
    attribution: world.meta.attribution,
    disclaimer: world.meta.disclaimer,
    axes: "x east, z south, y up, metres (same frame as the Three.js project)",
  },
  center: CENTER,
  radius: RADIUS,
  cathedralId: CATHEDRAL_ID,
  buildings,
  roads,
  areas,
};

const out = resolve(here, "generated", "layout.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(layout));
const tagged = buildings.filter((b) => b.archetype).length;
console.log(
  `layout: ${buildings.length} buildings (${tagged} with plaza spec), ${roads.length} roads, ${areas.length} areas -> ${out}`
);
for (const r of roads) console.log(`road ${r.type} w=${r.width} ${r.label ?? ""} nodes=${r.nodes.length}`);
for (const a of areas) console.log(`area ${a.type} ${a.label ?? ""} pts=${a.polygon.length}`);
