import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Group, Mesh, BoxGeometry, MeshStandardMaterial } from "three";
import type { Area, Building, Road } from "../../../src/domain/types";
import { PLAZA_BOLIVAR_AREA_ID, plazaFurnitureLayout } from "../../../src/domain/world/plazaBolivar";
import { headingRotation, PROP_VARIANTS, streetLifeLayout } from "../../../src/domain/world/streetLife";
import { collectProps, parsePropName } from "../../../src/scene/props/propLibrary";
import { mergedPropMeshes } from "../../../src/scene/StreetLifeLayer";

const plaza: Area = {
  id: PLAZA_BOLIVAR_AREA_ID,
  type: "plaza",
  polygon: [{ x: 36.45, z: 56.5 }, { x: 47.6, z: -38.93 }, { x: -45.34, z: -49.73 }, { x: -56.13, z: 45.83 }],
};
const centre = { x: -1.24, z: 1.11 };
const node = (id: string, x: number, z: number) => ({ id, position: { x, z } });
const street: Road = { id: "carrera", type: "avenida", width: 8, nodes: [node("a", -60, -70), node("b", 60, -70)] };
const block: Building = { id: "block", type: "otro", position: { x: 0, z: -84 }, rotationDeg: 0, width: 80, depth: 14, height: 12 };

describe("street life layout", () => {
  const layout = streetLifeLayout({ plaza, centre, roads: [street], buildings: [block] });

  it("keeps the editable plaza furniture positions", () => {
    const furniture = plazaFurnitureLayout(plaza, centre);
    const planters = layout.filter((p) => p.kind === "planter");
    expect(planters).toHaveLength(furniture.planters.length);
    planters.forEach((p, i) => {
      expect(p.x).toBeCloseTo(furniture.planters[i].x);
      expect(p.z).toBeCloseTo(furniture.planters[i].z);
    });
    expect(layout.filter((p) => p.kind === "bench")).toHaveLength(furniture.benches.length);
    expect(layout.filter((p) => p.kind === "lamp")).toHaveLength(furniture.lamps.length);
    expect(layout.filter((p) => p.kind === "palm" || p.kind === "tree").filter((p) => p.lift > 0)).toHaveLength(furniture.trees.length);
  });

  it("places two separate open shoeshine shelters on the Carrera 7 side", () => {
    const shelters = layout.filter((p) => p.kind === "shoeshine");
    expect(shelters).toHaveLength(2);
    expect(shelters.every((p) => p.z < centre.z && p.variant === 0)).toBe(true);
    expect(Math.hypot(shelters[0].x - shelters[1].x, shelters[0].z - shelters[1].z)).toBeGreaterThan(4);
  });

  it("puts people on the plaza but off the monument and the planters", () => {
    const people = layout.filter((p) => (p.kind === "person" || p.kind === "person_standing") && Math.abs(p.z) < 45);
    expect(people.length).toBeGreaterThanOrEqual(40);
    for (const p of people) expect(Math.hypot(p.x - centre.x, p.z - centre.z)).toBeGreaterThan(8);
  });

  it("drives cars on the carriageway, on the right of their direction, never inside buildings", () => {
    const vehicles = layout.filter((p) => p.kind === "car" || p.kind === "bus");
    expect(vehicles.length).toBeGreaterThan(0);
    for (const v of vehicles) {
      expect(Math.abs(v.z - -70)).toBeLessThanOrEqual(2.01);
      const eastbound = Math.abs(v.rotation - headingRotation(1, 0)) < 1e-6;
      // Heading east (+x), the right-hand side is south (+z).
      expect(v.z > -70).toBe(eastbound);
    }
    const sidewalk = layout.filter((p) => p.kind === "street_lamp" || (p.kind === "tree" && p.lift === 0));
    for (const p of sidewalk) expect(p.z < -77 && p.z > -91 && Math.abs(p.x) < 40).toBe(false);
  });

  it("is deterministic, uses existing variants and only finite values", () => {
    const again = streetLifeLayout({ plaza, centre, roads: [street], buildings: [block] });
    expect(again).toEqual(layout);
    for (const p of layout) {
      expect(p.variant).toBeLessThan(PROP_VARIANTS[p.kind]);
      expect([p.x, p.z, p.lift, p.rotation, p.scale].every(Number.isFinite)).toBe(true);
    }
  });

  it("turns local +X toward a heading", () => {
    const r = headingRotation(0, -1);
    expect(Math.cos(r)).toBeCloseTo(0);
    expect(-Math.sin(r)).toBeCloseTo(-1);
  });
});

describe("merged props", () => {
  it("merges every instance into one mesh per material group, placed on the ground", () => {
    const box = () => new BoxGeometry(1, 1, 1).toNonIndexed();
    const library = new Map([["car", [[{ geometry: box(), material: "CarPaint_27436b" }, { geometry: box(), material: "Glass_1c252c" }]]]]);
    const other = new Map([["car", [[{ geometry: box(), material: "CarPaint_8f1d1d" }]]]]);
    const instances = [
      { kind: "car" as const, variant: 0, x: 10, z: 0, lift: 0, rotation: 0, scale: 1 },
      { kind: "car" as const, variant: 0, x: -10, z: 5, lift: 0.5, rotation: Math.PI / 2, scale: 1 },
    ];
    const meshes = mergedPropMeshes(library, instances, () => 2);
    expect(meshes.map((m) => m.name).sort()).toEqual(["street-life-CarPaint", "street-life-Glass"]);
    const paint = meshes.find((m) => m.name === "street-life-CarPaint")!;
    expect(paint.geometry.getAttribute("position").count).toBe(36 * 2);
    paint.geometry.computeBoundingBox();
    expect(paint.geometry.boundingBox!.min.y).toBeCloseTo(1.5);
    expect(paint.geometry.boundingBox!.max.y).toBeCloseTo(3);
    // Two paints share the CarPaint group but keep their own colours.
    const red = mergedPropMeshes(other, instances.slice(0, 1), () => 0)[0];
    expect(red.material).toBe(paint.material);
    expect(red.geometry.getAttribute("color").getX(0)).not.toBeCloseTo(paint.geometry.getAttribute("color").getX(0), 3);
  });
});

describe("prop library", () => {
  it("reads exported and sanitised node names", () => {
    expect(parsePropName("prop:tree_lite:2")).toEqual({ kind: "tree_lite", variant: 2 });
    expect(parsePropName("prop_person_standing_5")).toEqual({ kind: "person_standing", variant: 5 });
    expect(parsePropName("Scene")).toBeNull();
  });

  it("collects every mesh of a prop node with its material name", () => {
    const root = new Group();
    const node = new Group();
    // As GLTFLoader r160 leaves it: reserved ":" stripped from name, original in userData.
    node.name = "propcar3";
    node.userData.name = "prop:car:3";
    node.position.set(2, 0, 0);
    const body = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name: "CarPaint_27436b" }));
    const glass = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name: "Glass_1c252c" }));
    node.add(body, glass);
    root.add(node);
    const library = collectProps(root);
    const parts = library.get("car")?.[3];
    expect(parts?.map((p) => p.material)).toEqual(["CarPaint_27436b", "Glass_1c252c"]);
    parts?.[0].geometry.computeBoundingBox();
    expect(parts?.[0].geometry.boundingBox?.min.x).toBeCloseTo(1.5);
  });
});

it("ships every vegetation variant within the GLB budgets, with ringed palm trunks", () => {
  const bytes = readFileSync("public/models/props/street-props.glb");
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString("utf8", 20, 20 + jsonLength)) as {
    nodes: { name: string; mesh: number }[];
    meshes: { primitives: { indices: number; material: number }[] }[];
    accessors: { count: number }[];
    materials: { name: string }[];
    images?: unknown[];
  };

  expect(bytes.length).toBeLessThanOrEqual(3_000_000);
  expect(gltf.images ?? []).toHaveLength(0);
  const meshTriangles = gltf.meshes.map(({ primitives }) =>
    primitives.reduce((sum, part) => sum + gltf.accessors[part.indices].count / 3, 0)
  );
  expect(meshTriangles.reduce((sum, count) => sum + count, 0)).toBeLessThanOrEqual(60_000);
  for (const kind of ["tree", "tree_lite", "palm", "planter"] as const) {
    for (let variant = 0; variant < PROP_VARIANTS[kind]; variant++) {
      const name = `prop:${kind}:${variant}`;
      const nodes = gltf.nodes.filter((node) => node.name === name);
      expect(nodes, name).toHaveLength(1);
      const mesh = nodes[0].mesh;
      expect(meshTriangles[mesh], name).toBeGreaterThan(0);
      if (kind !== "planter") expect(meshTriangles[mesh], name).toBeLessThanOrEqual(3_000);
      if (kind === "palm") {
        const materials = gltf.meshes[mesh].primitives.map((p) => gltf.materials[p.material].name);
        expect(materials.some((m) => m.startsWith("Frond_")), name).toBe(true);
        expect(materials.filter((m) => m.startsWith("Bark_")).length, name).toBeGreaterThanOrEqual(2);
      }
    }
  }
});
