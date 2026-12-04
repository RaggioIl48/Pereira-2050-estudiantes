import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";

interface Vec2 {
  x: number;
  z: number;
}

interface StructurePolygonCollider {
  id: string;
  label: string;
  kind: "structure";
  points: Vec2[];
  yMin: number;
  yMax: number;
}

interface StructureColliderAsset {
  assetId: string;
  glbPath: string;
  sha256: string;
  bridgeIds: string[];
  halfThickness: number;
  walls: number[];
  polygons: StructurePolygonCollider[];
}

interface FurnitureObstacle {
  id: string;
  elementId: string;
  role: string;
  glbPath: string;
  source: string;
  kind: "structure";
  shape:
    | { kind: "polygon"; points: Vec2[] }
    | { kind: "wall"; points: [Vec2, Vec2]; halfThickness: number };
  yMin: number;
  yMax: number;
  elevationSource: "worldY" | "groundAt+localLiftM";
  clearanceToCarriagewayM: number;
}

interface WalkableSurface {
  id: string;
  assetId: string;
  label: string;
  kind: "terrace" | "ramp" | "promenade";
  polygon: Vec2[];
  yMin: number;
  yMax: number;
  slope?: {
    start: { x: number; y: number; z: number };
    end: { x: number; y: number; z: number };
  };
}

interface CollisionManifest {
  schemaVersion: string;
  targetCollisionBranch: string;
  targetCollisionCommit: string;
  zoneId: string;
  coveredByProjectBuildings: string[];
  coveredByProjectBuildingsNotes: Array<{
    buildingId: string;
    landmarkId: string;
    handledBy: string;
    roadOverlapFlag: unknown;
  }>;
  structureColliders: {
    zoneId: string;
    chunkM: number;
    assets: StructureColliderAsset[];
  };
  furnitureObstacles: FurnitureObstacle[];
  walkableSurfaces: WalkableSurface[];
  verification: {
    requiredMinClearanceM: number;
    measuredMinClearanceM: number;
    passed: boolean;
  };
}

interface ZoneManifest {
  environmentAssets: Array<{ id: string; glbPath: string; sha256: string }>;
  reusedUrbanElements: Array<{ id: string; glbPath: string }>;
}

interface WorldJson {
  roads: Array<{
    id: string;
    type: string;
    width: number;
    bridge?: boolean;
    nodes: Array<{ id: string; position: Vec2 }>;
  }>;
}

function polygonArea2D(points: readonly Vec2[]): number {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    area += a.x * b.z - b.x * a.z;
  }
  return Math.abs(area) * 0.5;
}

function segSegDist2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
  dx: number,
  dz: number
): number {
  const ux = bx - ax;
  const uz = bz - az;
  const vx = dx - cx;
  const vz = dz - cz;
  const wx = ax - cx;
  const wz = az - cz;
  const a = ux * ux + uz * uz;
  const b = ux * vx + uz * vz;
  const c = vx * vx + vz * vz;
  const d = ux * wx + uz * wz;
  const e = vx * wx + vz * wz;
  const D = a * c - b * b;
  let sN: number;
  let sD = D;
  let tN: number;
  let tD = D;

  if (D < 1e-12) {
    sN = 0;
    sD = 1;
    tN = e;
    tD = c;
  } else {
    sN = b * e - c * d;
    tN = a * e - b * d;
    if (sN < 0) {
      sN = 0;
      tN = e;
      tD = c;
    } else if (sN > sD) {
      sN = sD;
      tN = e + b;
      tD = c;
    }
  }

  if (tN < 0) {
    tN = 0;
    if (-d < 0) sN = 0;
    else if (-d > a) sN = sD;
    else {
      sN = -d;
      sD = a;
    }
  } else if (tN > tD) {
    tN = tD;
    if (-d + b < 0) sN = 0;
    else if (-d + b > a) sN = sD;
    else {
      sN = -d + b;
      sD = a;
    }
  }

  const sc = Math.abs(sN) < 1e-12 ? 0 : sN / sD;
  const tc = Math.abs(tN) < 1e-12 ? 0 : tN / tD;
  return Math.hypot(wx + sc * ux - tc * vx, wz + sc * uz - tc * vz);
}

describe("laRebecaCollisionManifest: Opus collision contract", () => {
  let collisionManifest: CollisionManifest;
  let zoneManifest: ZoneManifest;
  let nonPedLocalRoads: WorldJson["roads"];

  beforeAll(() => {
    collisionManifest = JSON.parse(
      readFileSync("public/models/zones/la-rebeca/collision-manifest.json", "utf8")
    ) as CollisionManifest;
    zoneManifest = JSON.parse(
      readFileSync("public/models/zones/la-rebeca/manifest.json", "utf8")
    ) as ZoneManifest;
    const world = JSON.parse(
      readFileSync("public/data/pereira-ampliada/world.json", "utf8")
    ) as WorldJson;
    nonPedLocalRoads = world.roads.filter(
      (r) =>
        !r.bridge &&
        r.type !== "peatonal" &&
        r.nodes.some(
          (n) =>
            n.position.x >= 1340 &&
            n.position.x <= 1780 &&
            n.position.z >= 520 &&
            n.position.z <= 960
        )
    );
  });

  it("matches the top-level Opus collision contract schema and landmark coverage", () => {
    expect(collisionManifest.schemaVersion).toBe("1.0");
    expect(collisionManifest.targetCollisionBranch).toBe("claude/pereira-2050-colisiones");
    expect(collisionManifest.targetCollisionCommit).toBe("f879989");
    expect(collisionManifest.zoneId).toBe("la-rebeca-comfamiliar");
    expect(collisionManifest.coveredByProjectBuildings).toEqual([
      "bld_osm_w184332174",
      "bld_osm_w1321968722",
      "bld_osm_w1125209970",
    ]);
    const urgenciasNote = collisionManifest.coveredByProjectBuildingsNotes.find(
      (n) => n.buildingId === "bld_osm_w1321968722"
    );
    expect(urgenciasNote?.roadOverlapFlag).toBeTruthy();

    expect(collisionManifest.structureColliders.zoneId).toBe("la-rebeca-comfamiliar");
    expect(collisionManifest.structureColliders.chunkM).toBe(3);
    expect(collisionManifest.structureColliders.assets).toHaveLength(3);
    expect(collisionManifest.verification.passed).toBe(true);
    expect(collisionManifest.verification.measuredMinClearanceM).toBeGreaterThanOrEqual(0.5);
  });

  it("matches SHA-256 hashes of manifest.json and GLB files on disk", () => {
    const manifestById = new Map(zoneManifest.environmentAssets.map((e) => [e.id, e]));
    for (const asset of collisionManifest.structureColliders.assets) {
      const expected = manifestById.get(asset.assetId);
      expect(expected, asset.assetId).toBeDefined();
      expect(asset.glbPath).toBe(expected!.glbPath);
      expect(asset.sha256).toBe(expected!.sha256);
      const diskSha = createHash("sha256")
        .update(readFileSync(`public/${asset.glbPath}`))
        .digest("hex");
      expect(asset.sha256).toBe(diskSha);
      expect(asset.bridgeIds).toEqual([]);
      expect(asset.halfThickness).toBe(0.25);
    }
  });

  it("contains only finite coordinates and non-degenerate walls and polygons", () => {
    for (const asset of collisionManifest.structureColliders.assets) {
      expect(asset.walls.length % 6).toBe(0);
      expect(asset.walls.length).toBeGreaterThan(0);
      for (let i = 0; i < asset.walls.length; i += 6) {
        const [ax, az, bx, bz, yMin, yMax] = asset.walls.slice(i, i + 6);
        for (const v of [ax, az, bx, bz, yMin, yMax]) {
          expect(Number.isFinite(v)).toBe(true);
        }
        expect(Math.hypot(bx - ax, bz - az)).toBeGreaterThan(0.04);
        expect(yMax).toBeGreaterThanOrEqual(yMin);
      }

      expect(asset.polygons.length).toBeGreaterThan(0);
      for (const poly of asset.polygons) {
        expect(poly.points.length).toBeGreaterThanOrEqual(3);
        for (const p of poly.points) {
          expect(Number.isFinite(p.x)).toBe(true);
          expect(Number.isFinite(p.z)).toBe(true);
        }
        expect(polygonArea2D(poly.points)).toBeGreaterThan(0.05);
        expect(poly.yMax).toBeGreaterThanOrEqual(poly.yMin);
      }
    }

    for (const surf of collisionManifest.walkableSurfaces) {
      expect(surf.polygon.length).toBeGreaterThanOrEqual(3);
      for (const p of surf.polygon) {
        expect(Number.isFinite(p.x)).toBe(true);
        expect(Number.isFinite(p.z)).toBe(true);
      }
      expect(polygonArea2D(surf.polygon)).toBeGreaterThan(1.0);
      expect(surf.yMax).toBeGreaterThanOrEqual(surf.yMin);
    }
  });

  it("includes La Rebeca fountain, sculpture pedestal, 3 terraces, Popular Modelo terraces, and Comfamiliar plazas", () => {
    const rebeca = collisionManifest.structureColliders.assets.find(
      (a) => a.assetId === "parque-la-rebeca"
    )!;
    const fountain = rebeca.polygons.find((p) => p.id === "parque-la-rebeca:fountain-basin");
    const sculpture = rebeca.polygons.find((p) => p.id === "parque-la-rebeca:sculpture-pedestal");
    expect(fountain).toBeDefined();
    expect(fountain!.points).toHaveLength(12);
    expect(fountain!.yMin).toBe(45.65);
    expect(fountain!.yMax).toBe(46.55);

    expect(sculpture).toBeDefined();
    expect(sculpture!.points).toHaveLength(8);
    expect(sculpture!.yMin).toBe(45.65);
    expect(sculpture!.yMax).toBe(50.1);

    // Fountain center near (1526.88, 689.39) with r = 4.55 m
    const fCx = fountain!.points.reduce((s, p) => s + p.x, 0) / fountain!.points.length;
    const fCz = fountain!.points.reduce((s, p) => s + p.z, 0) / fountain!.points.length;
    expect(fCx).toBeCloseTo(1526.88, 1);
    expect(fCz).toBeCloseTo(689.39, 1);

    const surfacesById = new Map(collisionManifest.walkableSurfaces.map((s) => [s.id, s]));
    expect(surfacesById.get("rebeca-terrace-west")?.yMin).toBe(43.6);
    expect(surfacesById.get("rebeca-terrace-center")?.yMin).toBe(45.7);
    expect(surfacesById.get("rebeca-terrace-east")?.yMin).toBe(47.5);
    expect(surfacesById.get("modelo-terrace-west")?.yMin).toBe(41.2);
    expect(surfacesById.get("modelo-terrace-east")?.yMin).toBe(42.8);
    expect(surfacesById.get("comfamiliar-ne-promenade")?.kind).toBe("promenade");
    expect(surfacesById.get("comfamiliar-nw-forecourt")?.kind).toBe("promenade");
    expect(surfacesById.get("comfamiliar-west-island")?.kind).toBe("promenade");
    expect(surfacesById.get("comfamiliar-sw-transit-apron")?.kind).toBe("promenade");
  });

  it("covers all 70 reusedUrbanElements 1-to-1 with finite heights", () => {
    expect(zoneManifest.reusedUrbanElements).toHaveLength(70);
    expect(collisionManifest.furnitureObstacles).toHaveLength(70);
    const manifestIds = zoneManifest.reusedUrbanElements.map((e) => e.id).sort();
    const obstacleIds = collisionManifest.furnitureObstacles.map((f) => f.elementId).sort();
    expect(obstacleIds).toEqual(manifestIds);

    for (const f of collisionManifest.furnitureObstacles) {
      expect(Number.isFinite(f.yMin)).toBe(true);
      expect(Number.isFinite(f.yMax)).toBe(true);
      expect(f.yMax).toBeGreaterThan(f.yMin);
      if (f.shape.kind === "wall") {
        expect(f.shape.points).toHaveLength(2);
        expect(f.shape.halfThickness).toBeGreaterThan(0);
      } else {
        expect(f.shape.points.length).toBeGreaterThanOrEqual(4);
        expect(polygonArea2D(f.shape.points)).toBeGreaterThan(0.01);
      }
    }
  });

  it("has zero solid-obstacle overlap and >= 0.50 m clearance from every drivable carriageway in world.json", () => {
    const segClearance = (ax: number, az: number, bx: number, bz: number, halfThickness: number) => {
      let best = Infinity;
      for (const r of nonPedLocalRoads) {
        const hw = r.width * 0.5;
        for (let i = 1; i < r.nodes.length; i++) {
          const p = r.nodes[i - 1].position;
          const q = r.nodes[i].position;
          const d = segSegDist2D(ax, az, bx, bz, p.x, p.z, q.x, q.z) - hw - halfThickness;
          if (d < best) best = d;
        }
      }
      return best;
    };

    for (const asset of collisionManifest.structureColliders.assets) {
      for (let i = 0; i < asset.walls.length; i += 6) {
        const d = segClearance(
          asset.walls[i],
          asset.walls[i + 1],
          asset.walls[i + 2],
          asset.walls[i + 3],
          asset.halfThickness
        );
        expect(d, `${asset.assetId}#wall:${i / 6}`).toBeGreaterThanOrEqual(0.5);
      }
      for (const poly of asset.polygons) {
        for (let i = 0; i < poly.points.length; i++) {
          const a = poly.points[i];
          const b = poly.points[(i + 1) % poly.points.length];
          expect(segClearance(a.x, a.z, b.x, b.z, 0), poly.id).toBeGreaterThanOrEqual(0.5);
        }
      }
    }

    for (const f of collisionManifest.furnitureObstacles) {
      if (f.shape.kind === "wall") {
        const [a, b] = f.shape.points;
        expect(segClearance(a.x, a.z, b.x, b.z, f.shape.halfThickness), f.id).toBeGreaterThanOrEqual(0.5);
      } else {
        const pts = f.shape.points;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          expect(segClearance(a.x, a.z, b.x, b.z, 0), f.id).toBeGreaterThanOrEqual(0.5);
        }
      }
    }
  });
});
