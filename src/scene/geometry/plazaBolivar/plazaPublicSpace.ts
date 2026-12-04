import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Area, Vec2 } from "../../../domain/types";
import { GroundFn } from "../../../domain/terrain";
import { plazaFurnitureLayout } from "../../../domain/world/plazaBolivar";

const SINK_M = 0.35;

/**
 * Builds a single batched vertex-colored BufferGeometry containing the public-space
 * planters, benches, pedestrian lamps, and palms/shade trees of Plaza de Bolívar.
 */
export function buildPlazaPublicSpaceGeometry(
  plazaArea: Area,
  monumentCenter: Vec2,
  groundAt: GroundFn
): BufferGeometry {
  const layout = plazaFurnitureLayout(plazaArea, monumentCenter);
  const parts: BufferGeometry[] = [];

  const pushPart = (
    source: BufferGeometry,
    hex: string,
    x: number,
    y: number,
    z: number,
    rotY = 0
  ) => {
    const geom = source.index ? source.toNonIndexed() : source;
    if (geom !== source) source.dispose();
    if (rotY !== 0) geom.rotateY(rotY);
    geom.translate(x, y, z);
    geom.deleteAttribute("uv");
    geom.computeVertexNormals();
    const count = geom.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    const tint = new Color(hex);
    for (let i = 0; i < count; i++) colors.set([tint.r, tint.g, tint.b], i * 3);
    geom.setAttribute("color", new BufferAttribute(colors, 3));
    parts.push(geom);
  };

  // 1. Raised brick-and-stone planters (jardineras)
  for (const planter of layout.planters) {
    const g = groundAt(planter.x, planter.z);
    const bodyH = planter.height + SINK_M;
    pushPart(
      new BoxGeometry(planter.width, bodyH, planter.depth),
      "#9d5c45",
      planter.x,
      g + (planter.height - SINK_M) / 2,
      planter.z,
      planter.rotationRad
    );
    pushPart(
      new BoxGeometry(planter.width + 0.24, 0.12, planter.depth + 0.24),
      "#c9bfae",
      planter.x,
      g + planter.height + 0.04,
      planter.z,
      planter.rotationRad
    );
    pushPart(
      new BoxGeometry(planter.width - 0.55, 0.08, planter.depth - 0.55),
      "#4f753d",
      planter.x,
      g + planter.height + 0.06,
      planter.z,
      planter.rotationRad
    );
  }

  // 2. Plaza trees & royal palms anchored inside planters
  for (const tree of layout.trees) {
    const g = groundAt(tree.x, tree.z) + 0.55;
    if (tree.variant === "palm") {
      pushPart(
        new CylinderGeometry(0.16, 0.28, tree.trunkHeight, 7),
        "#8a7763",
        tree.x,
        g + tree.trunkHeight / 2,
        tree.z
      );
      for (let i = 0; i < 10; i++) {
        const angle = i * Math.PI / 5;
        const positions: number[] = [];
        const length = tree.canopyRadius * (0.89 + 0.18 * Math.sin(i * 2.4));
        for (let j = 0; j < 6; j++) {
          const leaf = (t: number, side: number) => {
            const spread = Math.sin(Math.PI * t) * length * 0.15;
            return [t * length, length * (0.23 * Math.sin(Math.PI * t) - 0.22 * t * t), side * spread];
          };
          const a = j / 6;
          const b = (j + 1) / 6;
          for (const side of [-1, 1]) {
            const corners = [leaf(a, 0), leaf(a, side), leaf(b, 0), leaf(b, side)];
            const order = side === 1 ? [0, 1, 2, 2, 1, 3] : [0, 2, 1, 2, 3, 1];
            for (const k of order) positions.push(...corners[k]);
          }
        }
        const frond = new BufferGeometry();
        frond.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
        pushPart(frond, i % 2 === 0 ? "#547e3c" : "#75974c", tree.x, g + tree.trunkHeight, tree.z, angle);
      }
    } else {
      pushPart(
        new CylinderGeometry(0.18, 0.28, tree.trunkHeight, 7),
        "#6e523e",
        tree.x,
        g + tree.trunkHeight / 2,
        tree.z
      );
      const palette = ["#55743b", "#68834a", "#79964f", "#476438"];
      for (let i = 0; i < 9; i++) {
        const angle = i * 2.39996 + tree.x * 0.1;
        const ring = i === 0 ? 0 : tree.canopyRadius * 0.52;
        const size = tree.canopyRadius * (i === 0 ? 0.69 : 0.39 + 0.14 * (i % 3) / 2);
        pushPart(
          new IcosahedronGeometry(1, 1).scale(size, size * 0.74, size * 0.93),
          palette[i % palette.length],
          tree.x + Math.cos(angle) * ring,
          g + tree.trunkHeight + tree.canopyRadius * (0.30 + (i % 4) * 0.105),
          tree.z + Math.sin(angle) * ring,
          angle
        );
      }
    }
  }

  // 3. Stone/wood public benches along the promenade
  for (const bench of layout.benches) {
    const g = groundAt(bench.x, bench.z);
    pushPart(
      new BoxGeometry(bench.width, 0.1, bench.depth),
      "#6f4a32",
      bench.x,
      g + 0.44,
      bench.z,
      bench.rotationRad
    );
    pushPart(
      new BoxGeometry(bench.width, 0.34, 0.08),
      "#7d553a",
      bench.x - Math.sin(bench.rotationRad) * (bench.depth * 0.36),
      g + 0.64,
      bench.z - Math.cos(bench.rotationRad) * (bench.depth * 0.36),
      bench.rotationRad
    );
    for (const side of [-0.78, 0.78]) {
      const lx = bench.x + Math.cos(bench.rotationRad) * side;
      const lz = bench.z - Math.sin(bench.rotationRad) * side;
      pushPart(
        new BoxGeometry(0.16, 0.44 + SINK_M, bench.depth * 0.85),
        "#484d50",
        lx,
        g + (0.44 - SINK_M) / 2,
        lz,
        bench.rotationRad
      );
    }
  }

  // 4. Ornamental pedestrian lampposts
  for (const lamp of layout.lamps) {
    const g = groundAt(lamp.x, lamp.z);
    pushPart(
      new CylinderGeometry(0.18, 0.24, 0.55 + SINK_M, 7),
      "#363d42",
      lamp.x,
      g + (0.55 - SINK_M) / 2,
      lamp.z
    );
    pushPart(
      new CylinderGeometry(0.07, 0.1, lamp.height, 7),
      "#2d3338",
      lamp.x,
      g + 0.55 + lamp.height / 2,
      lamp.z
    );
    pushPart(
      new SphereGeometry(0.28, 7, 5),
      "#f6e8bd",
      lamp.x,
      g + 0.55 + lamp.height + 0.2,
      lamp.z
    );
  }

  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}
