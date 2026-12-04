import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { STRUCTURES_WITHOUT_COLLISION, type StructureColliderSet } from "../../src/domain/collision/structureColliders";
import type { Vec2 } from "../../src/domain/types";
import { readGlbTriangles } from "./glb";

interface StructurePiece { points: [Vec2, Vec2]; yMin: number; yMax: number }

// Derives the solid faces of the Gobernación bridge structures (Antigravity's Blender assets), once,
// offline. A body is stopped by the steep faces of a structure (pier and abutment walls, railings,
// the sides of a girder), never by its horizontal ones: the pavement a body stands on is the road
// data's deck, drawn 0.18 m above the asset's slab. So every steep triangle becomes a thin wall in plan
// view, cut in lengths of at most CHUNK_M with its own height range, so that a sloping face does not
// become a tall one. The asset is not modified; its SHA-256 is recorded and a drift test re-extracts.

const CHUNK_M = 3;
/** Faces shorter than this in plan (the sides of railing posts) are covered by the rail they hold. */
const MIN_PLAN_M = 0.1;
/** A face is steep when its normal is within 60° of horizontal. */
const STEEP_NORMAL_Y = 0.5;
const WALL_HALF_THICKNESS_M = 0.05;

interface ManifestAsset { id: string; glbPath: string; anchor: { x: number; y: number; z: number }; bridgeIds: string[] }
type P3 = { x: number; y: number; z: number };

const round = (v: number) => Math.round(v * 100) / 100;

/** Plan-view walls of one steep triangle. */
function triangleWalls(t: [P3, P3, P3]): StructurePiece[] {
  // Its plan extent: the two vertices furthest apart in plan view.
  let a = t[0], b = t[1], best = -1;
  for (const [p, q] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
    const d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d > best) {
      best = d;
      a = p;
      b = q;
    }
  }
  if (best < MIN_PLAN_M) return [];
  const ux = (b.x - a.x) / best, uz = (b.z - a.z) / best;
  const along = t.map((p) => (p.x - a.x) * ux + (p.z - a.z) * uz);
  const across = t.reduce((s, p) => s + (-(p.x - a.x) * uz + (p.z - a.z) * ux), 0) / 3;
  const lo0 = Math.min(...along), hi0 = Math.max(...along);
  const chunks = Math.max(1, Math.ceil((hi0 - lo0) / CHUNK_M));
  const out: StructurePiece[] = [];
  for (let k = 0; k < chunks; k++) {
    const lo = lo0 + ((hi0 - lo0) * k) / chunks, hi = lo0 + ((hi0 - lo0) * (k + 1)) / chunks;
    // The triangle between the two cuts: its vertices there and where its edges cross them.
    const ys: number[] = [];
    t.forEach((p, i) => {
      if (along[i] >= lo - 1e-9 && along[i] <= hi + 1e-9) ys.push(p.y);
    });
    for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
      for (const cut of [lo, hi]) {
        if ((along[i] - cut) * (along[j] - cut) >= 0) continue;
        ys.push(t[i].y + ((t[j].y - t[i].y) * (cut - along[i])) / (along[j] - along[i]));
      }
    }
    if (ys.length === 0) continue;
    const at = (s: number) => ({ x: round(a.x + ux * s - uz * across), z: round(a.z + uz * s + ux * across) });
    out.push({ points: [at(lo), at(hi)], yMin: round(Math.min(...ys)), yMax: round(Math.max(...ys)) });
  }
  return out;
}

export function extractStructureColliders(manifestPath = "public/models/zones/gobernacion/manifest.json", root = "public"): StructureColliderSet {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { bridgeStructures: ManifestAsset[] };
  const assets = manifest.bridgeStructures.filter((asset) => !(asset.id in STRUCTURES_WITHOUT_COLLISION)).map((asset) => {
    const path = `${root}/${asset.glbPath}`;
    const sha256 = createHash("sha256").update(readFileSync(path)).digest("hex");
    const mesh = readGlbTriangles(path, asset.anchor);
    const seen = new Set<string>();
    const pieces: StructurePiece[] = [];
    const p = mesh.positions;
    for (let i = 0; i < p.length; i += 9) {
      const t: [P3, P3, P3] = [
        { x: p[i], y: p[i + 1], z: p[i + 2] }, { x: p[i + 3], y: p[i + 4], z: p[i + 5] }, { x: p[i + 6], y: p[i + 7], z: p[i + 8] },
      ];
      const e1 = { x: t[1].x - t[0].x, y: t[1].y - t[0].y, z: t[1].z - t[0].z };
      const e2 = { x: t[2].x - t[0].x, y: t[2].y - t[0].y, z: t[2].z - t[0].z };
      const nx = e1.y * e2.z - e1.z * e2.y, ny = e1.z * e2.x - e1.x * e2.z, nz = e1.x * e2.y - e1.y * e2.x;
      const length = Math.hypot(nx, ny, nz);
      if (length < 1e-12 || Math.abs(ny / length) > STEEP_NORMAL_Y) continue;
      for (const piece of triangleWalls(t)) {
        // Both triangles of a quad give the same wall: keep one, orientation-free.
        const [q, r] = piece.points;
        const ends = [`${q.x},${q.z}`, `${r.x},${r.z}`].sort().join("|");
        const key = `${ends}|${piece.yMin}|${piece.yMax}`;
        if (seen.has(key)) continue;
        seen.add(key);
        pieces.push(piece);
      }
    }
    const walls = pieces.flatMap((w) => [w.points[0].x, w.points[0].z, w.points[1].x, w.points[1].z, w.yMin, w.yMax]);
    return { assetId: asset.id, glbPath: asset.glbPath, sha256, bridgeIds: asset.bridgeIds, halfThickness: WALL_HALF_THICKNESS_M, walls };
  });
  return { zoneId: "gobernacion", chunkM: CHUNK_M, assets };
}
