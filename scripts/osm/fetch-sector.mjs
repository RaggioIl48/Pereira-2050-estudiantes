// Refresh an explicit small OSM API snapshot. Terrain PNGs are cached separately.
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
const directory = process.argv[2];
if (!directory) throw Error("Pass the directory containing config.json");
const config = JSON.parse(readFileSync(join(directory, "config.json"), "utf8"));
const url = new URL(config.extract);
if (url.origin !== "https://api.openstreetmap.org" || url.pathname !== "/api/0.6/map.json")
  throw Error("Expected the OSM API map.json endpoint");
const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
if (!response.ok) throw Error("OSM extract returned " + response.status);
const body = await response.json();
const elements = body.elements.flatMap((e) => {
  if (e.type === "node") return [{ type: e.type, id: e.id, lat: e.lat, lon: e.lon }];
  if (e.type === "way" && (e.tags?.building || e.tags?.highway))
    return [{ type: e.type, id: e.id, nodes: e.nodes, tags: e.tags }];
  return [];
});
if (!elements.length) throw Error("Empty extract");
const target = join(directory, "map.json");
writeFileSync(target + ".tmp", JSON.stringify(elements));
renameSync(target + ".tmp", target);
console.log("Snapshot refreshed. Record its acquisition date in config.json before generation.");
