// Extracts the open data of Parque El Lago Uribe Uribe from OpenStreetMap (Overpass) into the
// curated offline file src/domain/world/parqueElLago.data.json.
// Usage: node scripts/parque-el-lago/extract-osm.mjs
// The projection is the one of scripts/osm/transform.ts (x east, z south, metres from the plaza origin).
import { writeFileSync } from "node:fs";

const ORIGIN = { lat: 4.8143212, lon: -75.694638 };
const R = 6371008.8;
const DEG = Math.PI / 180;
const project = (p) => ({
  x: +((p.lon - ORIGIN.lon) * DEG * R * Math.cos(ORIGIN.lat * DEG)).toFixed(2),
  z: +(-(p.lat - ORIGIN.lat) * DEG * R).toFixed(2),
});
const PARK_CENTRE = { lat: 4.81479, lon: -75.69885 };
const RADIUS_M = 150;

async function overpass(query) {
  for (const url of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
    const response = await fetch(url, {
      method: "POST",
      body: "data=" + encodeURIComponent(query),
      headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "pereira-2050-research/1.0" },
    });
    const text = await response.text();
    if (text.startsWith("{")) return JSON.parse(text);
  }
  throw new Error("Overpass is not answering.");
}

/** Joins the open ways of one role into closed rings (the way OSM stores multipolygons). */
function rings(members, role) {
  const pool = members.filter((m) => m.role === role && m.geometry).map((m) => m.geometry.map(project));
  const out = [];
  while (pool.length) {
    let ring = pool.shift();
    let grew = true;
    const same = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 0.05;
    while (grew && !same(ring[0], ring[ring.length - 1])) {
      grew = false;
      for (let i = 0; i < pool.length; i++) {
        const w = pool[i];
        const head = ring[0], tail = ring[ring.length - 1];
        if (same(tail, w[0])) ring = ring.concat(w.slice(1));
        else if (same(tail, w[w.length - 1])) ring = ring.concat([...w].reverse().slice(1));
        else if (same(head, w[w.length - 1])) ring = w.concat(ring.slice(1));
        else if (same(head, w[0])) ring = [...w].reverse().concat(ring.slice(1));
        else continue;
        pool.splice(i, 1);
        grew = true;
        break;
      }
    }
    out.push(ring.slice(0, same(ring[0], ring[ring.length - 1]) ? -1 : undefined));
  }
  return out;
}

const relations = await overpass("[out:json][timeout:60];rel(id:7394937,7423841,7423882,7423880,7423881);out geom;");
const byId = Object.fromEntries(relations.elements.map((e) => [e.id, e]));
const trees = await overpass(`[out:json][timeout:60];node["natural"="tree"](around:${RADIUS_M},${PARK_CENTRE.lat},${PARK_CENTRE.lon});out;`);
const furniture = await overpass(`[out:json][timeout:60];node["amenity"="waste_basket"](around:${RADIUS_M},${PARK_CENTRE.lat},${PARK_CENTRE.lon});out;`);

const data = {
  schemaVersion: 1,
  fetchedAt: new Date().toISOString().slice(0, 10),
  attribution: "© OpenStreetMap contributors (ODbL). Trees: 'Inventario de arboles Jardin Botanico UTP, y alcaldia de Pereira, 2018' as tagged in OSM.",
  origin: ORIGIN,
  park: {
    osmRelation: 7394937,
    outer: rings(byId[7394937].members, "outer"),
    holes: rings(byId[7394937].members, "inner"),
  },
  lakeBasin: { osmRelation: 7423841, rings: rings(byId[7423841].members, "outer") },
  lawns: { osmRelation: 7423882, rings: rings(byId[7423882].members, "outer") },
  platforms: [7423880, 7423881].map((id) => ({
    osmRelation: id,
    name: byId[id].tags.name,
    ring: rings(byId[id].members, "outer")[0],
  })),
  trees: trees.elements
    .map((n) => ({
      id: n.id,
      ...project(n),
      species: n.tags.species ?? undefined,
      commonName: n.tags["species:es"] ?? n.tags.name ?? undefined,
      heightM: n.tags.height ? Number(n.tags.height) : undefined,
      crownM: n.tags.diameter_crown ? Number(n.tags.diameter_crown) : undefined,
    }))
    .sort((a, b) => a.id - b.id),
  wasteBaskets: furniture.elements.map((n) => ({ id: n.id, ...project(n) })).sort((a, b) => a.id - b.id),
};

writeFileSync("src/domain/world/parqueElLago.data.json", JSON.stringify(data, null, 1) + "\n");
console.log({
  parkOuter: data.park.outer.map((r) => r.length),
  holes: data.park.holes.length,
  lake: data.lakeBasin.rings.map((r) => r.length),
  lawns: data.lawns.rings.length,
  trees: data.trees.length,
  baskets: data.wasteBaskets.length,
});
