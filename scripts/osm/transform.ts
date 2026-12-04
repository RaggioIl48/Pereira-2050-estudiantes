// Pure transforms from OpenStreetMap data to the editor's vocabulary. No network, no file system.

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Point {
  x: number;
  z: number;
}

export type Tags = Record<string, string>;
export type EditorBuildingType = "residencial" | "comercial" | "institucional" | "religioso" | "otro";
export type EditorRoadType = "calle" | "avenida" | "peatonal";
export type HeightSource = "height" | "levels" | "default";

const EARTH_RADIUS_M = 6371008.8;
const DEG = Math.PI / 180;
const METRES_PER_LEVEL = 3;
const LANE_WIDTH_M = 3.5;
const HEIGHT_LIMITS = { min: 1, max: 200 };
const ROAD_WIDTH_LIMITS = { min: 2, max: 40 };

/** Local tangent plane centred on `origin`: x grows east and z grows south, in metres. */
export function projectToLocal(point: LatLon, origin: LatLon): Point {
  const x = (point.lon - origin.lon) * DEG * EARTH_RADIUS_M * Math.cos(origin.lat * DEG);
  const z = -(point.lat - origin.lat) * DEG * EARTH_RADIUS_M;
  return { x: x + 0, z: z + 0 };
}

const RELIGIOUS = new Set(["cathedral", "church", "chapel", "mosque", "temple", "synagogue", "religious", "monastery"]);
const RESIDENTIAL = new Set(["apartments", "house", "residential", "detached", "terrace", "dormitory", "semidetached_house"]);
const COMMERCIAL = new Set(["commercial", "retail", "office", "supermarket", "hotel", "kiosk", "warehouse", "industrial"]);
const INSTITUTIONAL = new Set(["government", "public", "civic", "school", "university", "college", "hospital", "transportation", "train_station", "fire_station", "museum"]);
const INSTITUTIONAL_AMENITIES = new Set(["school", "university", "college", "hospital", "clinic", "townhall", "library", "courthouse", "police", "fire_station", "theatre", "community_centre"]);

export function mapBuildingType(tags: Tags): EditorBuildingType {
  const kind = tags.building ?? "";
  if (RELIGIOUS.has(kind) || tags.amenity === "place_of_worship") return "religioso";
  if (INSTITUTIONAL.has(kind) || INSTITUTIONAL_AMENITIES.has(tags.amenity ?? "")) return "institucional";
  if (COMMERCIAL.has(kind) || tags.shop !== undefined || tags.office !== undefined) return "comercial";
  if (RESIDENTIAL.has(kind)) return "residencial";
  return "otro";
}

const DEFAULT_HEIGHT: Record<EditorBuildingType, number> = {
  residencial: 9,
  comercial: 12,
  institucional: 12,
  religioso: 20,
  otro: 9,
};

function clampHeight(value: number): number {
  return Math.min(HEIGHT_LIMITS.max, Math.max(HEIGHT_LIMITS.min, value));
}

/** Height in metres, reporting where it came from so that estimates are never presented as data. */
export function estimateHeight(tags: Tags): { height: number; source: HeightSource } {
  const tagged = Number.parseFloat(tags.height ?? "");
  if (Number.isFinite(tagged) && tagged > 0) return { height: clampHeight(tagged), source: "height" };

  const levels = Number.parseFloat(tags["building:levels"] ?? "");
  if (Number.isFinite(levels) && levels > 0) {
    return { height: clampHeight(levels * METRES_PER_LEVEL), source: "levels" };
  }

  const height = tags.building === "cathedral" ? 30 : DEFAULT_HEIGHT[mapBuildingType(tags)];
  return { height, source: "default" };
}

const ROAD_CLASSES: Record<string, { type: EditorRoadType; width: number }> = {
  motorway: { type: "avenida", width: 18 },
  trunk: { type: "avenida", width: 16 },
  primary: { type: "avenida", width: 14 },
  secondary: { type: "avenida", width: 12 },
  tertiary: { type: "calle", width: 10 },
  motorway_link: { type: "calle", width: 7 },
  trunk_link: { type: "calle", width: 7 },
  primary_link: { type: "calle", width: 7 },
  secondary_link: { type: "calle", width: 7 },
  tertiary_link: { type: "calle", width: 7 },
  residential: { type: "calle", width: 8 },
  unclassified: { type: "calle", width: 8 },
  living_street: { type: "calle", width: 7 },
  service: { type: "calle", width: 5 },
  pedestrian: { type: "peatonal", width: 6 },
  footway: { type: "peatonal", width: 3 },
  path: { type: "peatonal", width: 2 },
  steps: { type: "peatonal", width: 3 },
  cycleway: { type: "peatonal", width: 3 },
  track: { type: "calle", width: 4 },
};

export function mapRoad(tags: Tags): { type: EditorRoadType; width: number } {
  const base = ROAD_CLASSES[tags.highway ?? ""] ?? { type: "calle" as const, width: 8 };
  const tagged = Number.parseFloat(tags.width ?? "");
  const lanes = Number.parseInt(tags.lanes ?? "", 10);
  let width = base.width;
  if (Number.isFinite(tagged) && tagged > 0) width = tagged;
  else if (Number.isFinite(lanes) && lanes > 0) width = lanes * LANE_WIDTH_M;
  return {
    type: base.type,
    width: Math.min(ROAD_WIDTH_LIMITS.max, Math.max(ROAD_WIDTH_LIMITS.min, width)),
  };
}

export function isDrivableOrWalkable(tags: Tags): boolean {
  return tags.highway !== undefined && tags.highway in ROAD_CLASSES;
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lengthSq));
  return Math.hypot(p.x - (a.x + t * dx), p.z - (a.z + t * dz));
}

/** Drops the repeated closing point and vertices closer than `toleranceM` to their neighbours' line. */
export function simplifyClosedRing(ring: Point[], toleranceM: number): Point[] {
  const open = [...ring];
  const first = open[0];
  const last = open[open.length - 1];
  if (open.length > 1 && first.x === last.x && first.z === last.z) open.pop();

  let changed = true;
  while (changed && open.length > 3) {
    changed = false;
    for (let i = 0; i < open.length && open.length > 3; i++) {
      const prev = open[(i - 1 + open.length) % open.length];
      const next = open[(i + 1) % open.length];
      if (distanceToSegment(open[i], prev, next) < toleranceM) {
        open.splice(i, 1);
        changed = true;
        i--;
      }
    }
  }
  return open;
}

export function polygonAreaM2(polygon: Point[]): number {
  let doubled = 0;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i];
    const b = polygon[(i + 1) % polygon.length];
    doubled += a.x * b.z - b.x * a.z;
  }
  return Math.abs(doubled) / 2;
}

export interface Grid {
  cols: number;
  rows: number;
  data: ArrayLike<number>;
}

/** Samples a row-major grid at normalised (u, v), clamped to [0, 1]. */
export function sampleBilinear(grid: Grid, u: number, v: number): number {
  const fx = Math.max(0, Math.min(1, u)) * (grid.cols - 1);
  const fy = Math.max(0, Math.min(1, v)) * (grid.rows - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(grid.cols - 1, x0 + 1);
  const y1 = Math.min(grid.rows - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const at = (x: number, y: number) => grid.data[y * grid.cols + x];
  const top = at(x0, y0) * (1 - tx) + at(x1, y0) * tx;
  const bottom = at(x0, y1) * (1 - tx) + at(x1, y1) * tx;
  return top * (1 - ty) + bottom * ty;
}
