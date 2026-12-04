import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2, Vector3 } from "three";
import { materialGroupKey, vertexColour } from "../../materials/surfaceMaterials";

/**
 * Small geometry kit for procedural architecture (TypeScript port of the Blender pipeline in
 * `experiments/unity-catedral-urp/pipeline/meshkit.py`).
 *
 * Faces take a material name (`Kind_RRGGBB`, see `materials/surfaceMaterials.ts`); they are grouped
 * by material kind with the tint in vertex colours, so one tile needs about a dozen draw calls.
 * Every triangle records its owner, so a picked `faceIndex` still finds its building. UVs are a
 * world-space projection in metres; each material sets its own texture repeat.
 */

export const UP = new Vector3(0, 1, 0);

/** Local frame: u along `ex`, o along `ey` (outward), h along `ez` (up). */
export class Frame {
  constructor(
    readonly o: Vector3,
    readonly ex: Vector3,
    readonly ey: Vector3,
    readonly ez: Vector3 = UP
  ) {}

  p(u: number, o: number, h: number): Vector3 {
    return new Vector3(
      this.o.x + this.ex.x * u + this.ey.x * o + this.ez.x * h,
      this.o.y + this.ex.y * u + this.ey.y * o + this.ez.y * h,
      this.o.z + this.ex.z * u + this.ey.z * o + this.ez.z * h
    );
  }

  /** Frame at a point of the ground plane, rotated `angle` around the vertical axis. */
  static at(x: number, y: number, z: number, angle = 0): Frame {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return new Frame(new Vector3(x, y, z), new Vector3(c, 0, -s), new Vector3(s, 0, c));
  }
}

interface Bucket {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  owners: number[];
}

export interface GroupedGeometry {
  geometry: BufferGeometry;
  /** Material group key of each geometry group (see `materialGroupKey`), in group order. */
  materials: string[];
  /** Owner index of each triangle, in final triangle order. */
  owners: Uint32Array;
}

const tmpA = new Vector3();
const tmpB = new Vector3();
const tmpN = new Vector3();

export class MeshBuilder {
  /** Owner index recorded for the triangles that follow. */
  owner = 0;
  private readonly buckets = new Map<string, Bucket>();

  private bucket(material: string): Bucket {
    const key = materialGroupKey(material);
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { positions: [], normals: [], uvs: [], colors: [], owners: [] };
      this.buckets.set(key, bucket);
    }
    return bucket;
  }

  get triangleCount(): number {
    let count = 0;
    for (const bucket of this.buckets.values()) count += bucket.owners.length;
    return count;
  }

  /** A planar polygon. `hint` points to the side the face should look at. */
  face(points: readonly Vector3[], material: string, hint?: Vector3): void {
    const n = points.length;
    if (n < 3) return;
    const normal = new Vector3();
    for (let i = 0; i < n; i++) {
      const a = points[i];
      const b = points[(i + 1) % n];
      normal.x += (a.y - b.y) * (a.z + b.z);
      normal.y += (a.z - b.z) * (a.x + b.x);
      normal.z += (a.x - b.x) * (a.y + b.y);
    }
    if (normal.lengthSq() < 1e-14) return;
    normal.normalize();
    if (hint && normal.dot(hint) < 0) normal.negate();

    let triangles: number[][];
    if (n === 3) triangles = [[0, 1, 2]];
    else if (n === 4) triangles = [[0, 1, 2], [0, 2, 3]];
    else {
      const t1 = Math.abs(normal.y) < 0.9 ? new Vector3().crossVectors(UP, normal).normalize() : new Vector3(1, 0, 0);
      const t2 = new Vector3().crossVectors(normal, t1);
      const contour = points.map((p) => new Vector2(p.dot(t1), p.dot(t2)));
      triangles = ShapeUtils.triangulateShape(contour, []);
    }

    const horizontal = Math.abs(normal.y) > 0.7;
    const tangent = horizontal ? null : new Vector3(-normal.z, 0, normal.x).normalize();
    const bucket = this.bucket(material);
    const colour = vertexColour(material);
    for (const [i0, i1, i2] of triangles) {
      let a = points[i0];
      let b = points[i1];
      const c = points[i2];
      tmpN.crossVectors(tmpA.subVectors(b, a), tmpB.subVectors(c, a));
      if (tmpN.dot(normal) < 0) [a, b] = [b, a];
      for (const p of [a, b, c]) {
        bucket.positions.push(p.x, p.y, p.z);
        bucket.normals.push(normal.x, normal.y, normal.z);
        bucket.colors.push(colour.r, colour.g, colour.b);
        if (tangent) bucket.uvs.push(p.x * tangent.x + p.z * tangent.z, p.y);
        else bucket.uvs.push(p.x, -p.z);
      }
      bucket.owners.push(this.owner);
    }
  }

  /** Axis box in a frame. `skip` may hold l r i f b t (left, right, inner o0, front o1, bottom, top). */
  box(fr: Frame, u0: number, u1: number, o0: number, o1: number, h0: number, h1: number, material: string, skip = "", topMaterial?: string): void {
    if (u1 - u0 < 1e-4 || o1 - o0 < 1e-4 || h1 - h0 < 1e-4) return;
    const P = (u: number, o: number, h: number) => fr.p(u, o, h);
    const neg = (v: Vector3) => v.clone().negate();
    if (!skip.includes("l")) this.face([P(u0, o0, h0), P(u0, o1, h0), P(u0, o1, h1), P(u0, o0, h1)], material, neg(fr.ex));
    if (!skip.includes("r")) this.face([P(u1, o0, h0), P(u1, o1, h0), P(u1, o1, h1), P(u1, o0, h1)], material, fr.ex);
    if (!skip.includes("i")) this.face([P(u0, o0, h0), P(u1, o0, h0), P(u1, o0, h1), P(u0, o0, h1)], material, neg(fr.ey));
    if (!skip.includes("f")) this.face([P(u0, o1, h0), P(u1, o1, h0), P(u1, o1, h1), P(u0, o1, h1)], material, fr.ey);
    if (!skip.includes("b")) this.face([P(u0, o0, h0), P(u1, o0, h0), P(u1, o1, h0), P(u0, o1, h0)], material, neg(fr.ez));
    if (!skip.includes("t")) this.face([P(u0, o0, h1), P(u1, o0, h1), P(u1, o1, h1), P(u0, o1, h1)], topMaterial ?? material, fr.ez);
  }

  quad(fr: Frame, u0: number, u1: number, h0: number, h1: number, material: string, o = 0): void {
    if (u1 - u0 < 1e-4 || h1 - h0 < 1e-4) return;
    this.face([fr.p(u0, o, h0), fr.p(u1, o, h0), fr.p(u1, o, h1), fr.p(u0, o, h1)], material, fr.ey);
  }

  cylinder(fr: Frame, u: number, o: number, h0: number, h1: number, r0: number, r1: number, segments: number, material: string, capTop = true): void {
    const ring0: Vector3[] = [];
    const ring1: Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const a = (2 * Math.PI * i) / segments;
      ring0.push(fr.p(u + r0 * Math.cos(a), o + r0 * Math.sin(a), h0));
      ring1.push(fr.p(u + r1 * Math.cos(a), o + r1 * Math.sin(a), h1));
    }
    const axis = fr.p(u, o, h0);
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments;
      const hint = ring0[i].clone().add(ring0[j]).multiplyScalar(0.5).sub(axis);
      hint.addScaledVector(fr.ez, -hint.dot(fr.ez));
      this.face(r1 < 1e-5 ? [ring0[i], ring0[j], ring1[i]] : [ring0[i], ring0[j], ring1[j], ring1[i]], material, hint);
    }
    if (capTop && r1 > 1e-5) this.face(ring1, material, fr.ez);
  }

  /** Wall panel with a recessed rectangular opening [a0, a1] x [c0, c1]. */
  rectWall(fr: Frame, u0: number, u1: number, h0: number, h1: number, a0: number, a1: number, c0: number, c1: number,
    depth: number, wall: string, reveal: string, back: string | null, o = 0): void {
    this.quad(fr, u0, a0, h0, h1, wall, o);
    this.quad(fr, a1, u1, h0, h1, wall, o);
    this.quad(fr, a0, a1, h0, c0, wall, o);
    this.quad(fr, a0, a1, c1, h1, wall, o);
    const P = (u: number, oo: number, h: number) => fr.p(u, oo, h);
    const b = o - depth;
    this.face([P(a0, o, c0), P(a0, b, c0), P(a0, b, c1), P(a0, o, c1)], reveal, fr.ex);
    this.face([P(a1, o, c0), P(a1, b, c0), P(a1, b, c1), P(a1, o, c1)], reveal, fr.ex.clone().negate());
    this.face([P(a0, o, c0), P(a1, o, c0), P(a1, b, c0), P(a0, b, c0)], reveal, fr.ez);
    this.face([P(a0, o, c1), P(a1, o, c1), P(a1, b, c1), P(a0, b, c1)], reveal, fr.ez.clone().negate());
    if (back) this.quad(fr, a0, a1, c0, c1, back, b);
  }

  static archPoints(cu: number, spring: number, r: number, segments = 10, a0 = Math.PI, a1 = 0): [number, number][] {
    const out: [number, number][] = [];
    for (let i = 0; i <= segments; i++) {
      const a = a0 + ((a1 - a0) * i) / segments;
      out.push([cu + r * Math.cos(a), spring + r * Math.sin(a)]);
    }
    return out;
  }

  /** Wall panel with a recessed round-arched opening; `sill` is the bottom of the opening. */
  archWall(fr: Frame, u0: number, u1: number, h0: number, h1: number, cu: number, width: number, spring: number,
    depth: number, wall: string, reveal: string, back: string | null, segments = 10, o = 0, sill = h0): void {
    const r = width / 2;
    const arc = MeshBuilder.archPoints(cu, spring, r, segments);
    this.quad(fr, u0, cu - r, h0, h1, wall, o);
    this.quad(fr, cu + r, u1, h0, h1, wall, o);
    this.quad(fr, cu - r, cu + r, h0, sill, wall, o);
    const P = (u: number, oo: number, h: number) => fr.p(u, oo, h);
    for (let i = 0; i < segments; i++) {
      const [x0, y0] = arc[i];
      const [x1, y1] = arc[i + 1];
      this.face([P(x0, o, y0), P(x1, o, y1), P(x1, o, h1), P(x0, o, h1)], wall, fr.ey);
    }
    const outline: [number, number][] = [[cu - r, sill], ...arc, [cu + r, sill]];
    const b = o - depth;
    const centre = fr.p(cu, o - depth / 2, (sill + spring) / 2);
    for (let i = 0; i < outline.length - 1; i++) {
      const [x0, y0] = outline[i];
      const [x1, y1] = outline[i + 1];
      const quad = [P(x0, o, y0), P(x1, o, y1), P(x1, b, y1), P(x0, b, y0)];
      this.face(quad, reveal, centre.clone().sub(quad[0].clone().add(quad[1]).multiplyScalar(0.5)));
    }
    if (back) this.face(outline.map(([x, y]) => P(x, b, y)), back, fr.ey);
  }

  /** Projecting ring (archivolt) around an arch. */
  archBand(fr: Frame, cu: number, spring: number, rIn: number, rOut: number, o0: number, o1: number, material: string, segments = 10): void {
    const inner = MeshBuilder.archPoints(cu, spring, rIn, segments);
    const outer = MeshBuilder.archPoints(cu, spring, rOut, segments);
    const P = (u: number, oo: number, h: number) => fr.p(u, oo, h);
    for (let i = 0; i < segments; i++) {
      const [ax, ay] = inner[i];
      const [bx, by] = inner[i + 1];
      const [cx, cy] = outer[i + 1];
      const [dx, dy] = outer[i];
      this.face([P(ax, o1, ay), P(bx, o1, by), P(cx, o1, cy), P(dx, o1, dy)], material, fr.ey);
      const mid = fr.p((dx + cx) / 2 - cu, 0, (dy + cy) / 2 - spring).sub(fr.o);
      this.face([P(dx, o0, dy), P(cx, o0, cy), P(cx, o1, cy), P(dx, o1, dy)], material, mid);
      this.face([P(ax, o0, ay), P(bx, o0, by), P(bx, o1, by), P(ax, o1, ay)], material, mid.clone().negate());
    }
  }

  /** Non-indexed geometry with one group per material and per-triangle owners. */
  build(): GroupedGeometry {
    const materials = [...this.buckets.keys()].sort();
    let triangles = 0;
    for (const name of materials) triangles += this.buckets.get(name)!.owners.length;
    const positions = new Float32Array(triangles * 9);
    const normals = new Float32Array(triangles * 9);
    const uvs = new Float32Array(triangles * 6);
    const colors = new Float32Array(triangles * 9);
    const owners = new Uint32Array(triangles);
    const geometry = new BufferGeometry();
    let t = 0;
    materials.forEach((name, index) => {
      const bucket = this.buckets.get(name)!;
      positions.set(bucket.positions, t * 9);
      normals.set(bucket.normals, t * 9);
      colors.set(bucket.colors, t * 9);
      uvs.set(bucket.uvs, t * 6);
      owners.set(bucket.owners, t);
      geometry.addGroup(t * 3, bucket.owners.length * 3, index);
      t += bucket.owners.length;
    });
    geometry.setAttribute("position", new BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new BufferAttribute(normals, 3));
    geometry.setAttribute("uv", new BufferAttribute(uvs, 2));
    geometry.setAttribute("color", new BufferAttribute(colors, 3));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return { geometry, materials, owners };
  }
}
