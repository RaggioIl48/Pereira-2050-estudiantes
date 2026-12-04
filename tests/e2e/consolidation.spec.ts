import { expect, test, type Page } from "@playwright/test";
import { stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve, sep } from "node:path";
import type { BufferGeometry, Mesh, Object3D, PerspectiveCamera, Raycaster } from "three";
import type { OrbitControls } from "three-stdlib";

type FacadeVerification = {
  owners: Uint32Array;
  buildingIds: string[];
  materials: string[];
  walls: Array<{ name: string; group: string; color: number[] } | undefined>;
};
type FacadeBlock = { wave: number; block: number; sector: string; walls: Record<string, string> };
type CameraPose = { position: [number, number, number]; target: [number, number, number]; fov: number };

const require = createRequire(import.meta.url);
const { facadeBlocks, densificationFacadeOsmIds }: {
  facadeBlocks: FacadeBlock[];
  densificationFacadeOsmIds: string[];
} = require("../../docs/consolidation-manifest.json");
const { buildings: amcoInfill }: { buildings: Array<{ id: string }> } =
  require("../../src/domain/world/laRebecaInfill.data.json");
const wave1Views: CameraPose[] = require("../../docs/evidence/G1/CIRCUNVALAR-EXPANSION-FACHADAS/cameras.json");
const wave2Views: CameraPose[] = require("../../docs/evidence/G1/CIRCUNVALAR-EXPANSION-OLA2/cameras.json");

test.use({ storageState: { cookies: [], origins: [] } });
test.describe.configure({ timeout: 300_000 });

test.beforeEach(async ({ page, baseURL }) => {
  const dist = process.env.E2E_DIST;
  if (dist) {
    const root = resolve(dist);
    const origin = new URL(baseURL!).origin;
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      const path = resolve(root, "." + decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
      if (url.origin !== origin || !path.startsWith(root + sep)) return route.abort();
      if (!(await stat(path).catch(() => null))?.isFile()) return route.fulfill({ status: 404 });
      await route.fulfill({ path });
    });
  }
  await page.goto("/?perf=1&quality=high", { waitUntil: "domcontentloaded", timeout: 60_000 });
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);
  await page.waitForFunction(() => Boolean(window.__pereiraPerf?.state().controls));
  const revision = await page.locator('meta[name="pereira-build-revision"]').getAttribute("content");
  expect(revision).toMatch(/^[a-f0-9]{40}(-dirty)?$/);
  if (process.env.E2E_EXPECTED_COMMIT) expect(revision).toBe(process.env.E2E_EXPECTED_COMMIT);
  await expect(page.getByTestId("build-revision")).toHaveAttribute("title", revision!);
  await expect(page.getByTestId("build-revision")).toBeVisible();
});

async function drawnModels(page: Page, names: string[]) {
  return page.evaluate(async (names) => {
    const { scene, camera } = window.__pereiraPerf!.state();
    const drawn = new Set<string>();
    const restore: Array<() => void> = [];
    for (const name of names) {
      scene.getObjectByName(name)?.traverseVisible((object) => {
        if (!(object as Mesh).isMesh) return;
        const original = object.onAfterRender;
        object.onAfterRender = (...args) => {
          if (args[2] === camera) drawn.add(name);
          original.apply(object, args);
        };
        restore.push(() => { object.onAfterRender = original; });
      });
    }
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    restore.forEach((undo) => undo());
    return [...drawn].sort();
  }, names);
}

test("parks and landmarks are drawn when visited in the consolidated city", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const visits = [
    { id: "parque-arboleda", centre: [1205, 840], models: ["model-building-bld_osm_w131705685", "parque-arboleda-entorno"] },
    { id: "parque-la-rebeca", centre: [1526.88, 689.39], models: ["parque-la-rebeca"] },
    { id: "clinica-comfamiliar", centre: [1540.15, 862.46], models: ["model-building-bld_osm_w184332174", "model-building-bld_osm_w1151968210"] },
    { id: "parque-la-libertad", centre: [570, 61.2], models: ["parque-la-libertad", "model-building-bld_osm_w1571643720", "model-building-bld_osm_r7736584"] },
    { id: "parque-el-lago", centre: [-469.55, -50.9], models: ["parque-el-lago", "model-building-bld_osm_w529769730", "model-building-bld_osm_w742298440"] },
  ];
  for (const visit of visits) {
    await test.step(visit.id, async () => {
      await page.getByTestId("student-places").selectOption(visit.id);
      await page.waitForFunction(([x, z]) => {
        const controls = window.__pereiraPerf?.state().controls as OrbitControls | undefined;
        return Boolean(controls && Math.hypot(controls.target.x - x, controls.target.z - z) < 8);
      }, visit.centre, { timeout: 45_000 });
      await expect.poll(() => drawnModels(page, visit.models), { timeout: 45_000 }).toEqual([...visit.models].sort());
      await page.screenshot({ path: info.outputPath(`${visit.id}.png`) });
    });
  }
  expect(errors).toEqual([]);
});

test("Neon facade waves register and draw their six blocks in La Rebeca and Comfamiliar", async ({ page }, info) => {
  const buildingIds = facadeBlocks.flatMap((block) => Object.keys(block.walls));
  expect(new Set(buildingIds).size).toBe(30);
  for (const wave of [1, 2]) {
    expect(facadeBlocks.filter((block) => block.wave === wave).flatMap((block) => Object.keys(block.walls))).toHaveLength(15);
  }
  const walls = Object.fromEntries(facadeBlocks.flatMap((block) => Object.entries(block.walls)));
  let inventory: Record<string, number> = {};
  await expect.poll(async () => {
    inventory = await page.evaluate((walls) => {
      const result: Record<string, number> = {};
      const { scene } = window.__pereiraPerf!.state();
      scene.getObjectByName("buildings-layer")?.traverseVisible((object) => {
        const geometry = (object as Mesh<BufferGeometry>).geometry;
        const detail = geometry?.userData.facadeVerification as FacadeVerification | undefined;
        if (!detail) return;
        const color = geometry.attributes.color;
        for (const group of geometry.groups) {
          const material = detail.materials[group.materialIndex ?? 0];
          const end = (group.start + group.count) / 3;
          for (let i = group.start / 3; i < end; i++) {
            const owner = detail.owners[i];
            const id = detail.buildingIds[owner];
            const wall = detail.walls[owner];
            if (wall && walls[id] === wall.name && material === wall.group &&
                Math.abs(color.getX(i * 3) - wall.color[0]) < 1e-5 &&
                Math.abs(color.getY(i * 3) - wall.color[1]) < 1e-5 &&
                Math.abs(color.getZ(i * 3) - wall.color[2]) < 1e-5) {
              result[id] = (result[id] ?? 0) + 1;
            }
          }
        }
      });
      return result;
    }, walls);
    return Object.keys(inventory).sort();
  }, { timeout: 45_000 }).toEqual([...buildingIds].sort());

  const views = [wave1Views[1], wave1Views[3], wave1Views[4], wave2Views[1], wave2Views[2], wave2Views[0]];
  const evidence = [];
  for (const [index, block] of facadeBlocks.entries()) {
    const pose = views[index];
    const visible = await test.step(`ola ${block.wave}, manzana ${block.block}`, async () => {
      const ids = await page.evaluate(async ({ pose, ids, walls }) => {
        const { scene, camera, controls, raycaster, invalidate } = window.__pereiraPerf!.state();
        const orbit = controls as OrbitControls;
        const perspective = camera as PerspectiveCamera;
        const v = camera.position.clone();
        // Same fixed viewpoints as the handoffs. Raise the camera first so collision
        // clearance can settle from a valid point before checking the street view.
        camera.position.set(pose.position[0], pose.position[1] + 80, pose.position[2]);
        orbit.target.set(pose.target[0], pose.target[1], pose.target[2]);
        orbit.update();
        await new Promise<void>((done) => requestAnimationFrame(() => done()));
        camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
        perspective.fov = pose.fov;
        perspective.updateProjectionMatrix();
        orbit.update();
        invalidate();

        const buildings = scene.getObjectByName("buildings-layer")!;
        const submitted = new Map<Object3D, Set<number>>();
        const restore: Array<() => void> = [];
        buildings.traverseVisible((object) => {
          const mesh = object as Mesh;
          const detail = mesh.geometry?.userData.facadeVerification as FacadeVerification | undefined;
          const materials = mesh.material;
          if (!detail?.buildingIds.some((id) => ids.includes(id)) || !Array.isArray(materials)) return;
          const groups = new Set<number>();
          submitted.set(object, groups);
          const original = object.onAfterRender;
          object.onAfterRender = (...args) => {
            if (args[2] === camera) groups.add(materials.indexOf(args[4]));
            original.apply(object, args);
          };
          restore.push(() => { object.onAfterRender = original; });
        });
        await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
        restore.forEach((undo) => undo());

        const ray = new (raycaster.constructor as typeof Raycaster)();
        const normal = v.clone();
        const candidate = v.clone();
        const screen = v.clone();
        const visible = new Set<string>();
        for (const [object, renderedGroups] of submitted) {
          const geometry = (object as Mesh).geometry;
          const detail = geometry.userData.facadeVerification as FacadeVerification;
          const positions = geometry.attributes.position;
          const normals = geometry.attributes.normal;
          const color = geometry.attributes.color;
          for (const group of geometry.groups) {
            const materialIndex = group.materialIndex ?? 0;
            if (!renderedGroups.has(materialIndex)) continue;
            for (let i = group.start; i < group.start + group.count; i += 3) {
              const owner = detail.owners[i / 3];
              const id = detail.buildingIds[owner];
              const wall = detail.walls[owner];
              if (!ids.includes(id) || visible.has(id) || !wall || walls[id] !== wall.name ||
                  wall.group !== detail.materials[materialIndex] ||
                  Math.abs(color.getX(i) - wall.color[0]) >= 1e-5 ||
                  Math.abs(color.getY(i) - wall.color[1]) >= 1e-5 ||
                  Math.abs(color.getZ(i) - wall.color[2]) >= 1e-5) continue;
              candidate.fromBufferAttribute(positions, i)
                .add(v.fromBufferAttribute(positions, i + 1)).add(v.fromBufferAttribute(positions, i + 2))
                .divideScalar(3).applyMatrix4(object.matrixWorld);
              screen.copy(candidate).project(camera);
              if (Math.abs(screen.x) >= 0.96 || Math.abs(screen.y) >= 0.96 || Math.abs(screen.z) >= 1) continue;
              normal.fromBufferAttribute(normals, i).transformDirection(object.matrixWorld);
              if (Math.abs(normal.y) > 0.2 || normal.dot(v.copy(camera.position).sub(candidate)) < 0.1) continue;
              v.copy(candidate).sub(camera.position);
              ray.far = v.length() + 0.1;
              ray.set(camera.position, v.normalize());
              const hit = ray.intersectObject(buildings, true).find((hit) => {
                for (let node: Object3D | null = hit.object; node; node = node.parent) {
                  if (!node.visible) return false;
                }
                return true;
              });
              if (hit?.object === object && hit.faceIndex != null && detail.buildingIds[detail.owners[hit.faceIndex]] === id) {
                visible.add(id);
              }
            }
          }
        }
        return [...visible].sort();
      }, { pose, ids: Object.keys(block.walls), walls: block.walls });
      expect(ids.length, `${block.sector}: paredes en pantalla alcanzables por rayo`).toBeGreaterThan(0);
      await page.screenshot({ path: info.outputPath(`ola-${block.wave}-manzana-${block.block}.png`) });
      return ids;
    });
    evidence.push({ ...block, pose, visible });
  }
  const record = info.outputPath("fachadas-verificadas.json");
  const revision = await page.getByTestId("build-revision").getAttribute("title");
  await writeFile(record, JSON.stringify({ revision, inventory, blocks: evidence }, null, 2) + "\n");
  await info.attach("fachadas-verificadas", { path: record, contentType: "application/json" });
});

test("La Rebeca densification registers the 82 editable footprints and generates 116 facades", async ({ page }, info) => {
  const expectedFootprints = amcoInfill.map(({ id }) => id).sort();
  const expectedIds = [...densificationFacadeOsmIds, ...expectedFootprints].sort();
  expect(expectedFootprints).toHaveLength(82);
  expect(new Set(expectedIds).size).toBe(116);
  await page.getByTestId("student-places").selectOption("parque-la-rebeca");
  const inventory = () => page.evaluate((expectedIds) => {
    const { state, stores } = window.__pereiraPerf!;
    const project = stores.project.getState().project;
    const footprints = project.buildings
      .filter(({ id, footprint }) => id.startsWith("amco_la-rebeca_") && footprint)
      .map(({ id }) => id).sort();
    const expected = new Set(expectedIds);
    const facades = new Set<string>();
    state().scene.getObjectByName("buildings-layer")?.traverseVisible((object) => {
      const geometry = (object as Mesh<BufferGeometry>).geometry;
      const detail = geometry?.userData.facadeVerification as FacadeVerification | undefined;
      if (!detail) return;
      const color = geometry.attributes.color;
      for (const group of geometry.groups) {
        const material = detail.materials[group.materialIndex ?? 0];
        for (let i = group.start; i < group.start + group.count; i += 3) {
          const owner = detail.owners[i / 3];
          const id = detail.buildingIds[owner];
          const wall = detail.walls[owner];
          if (expected.has(id) && wall && wall.group === material &&
              Math.abs(color.getX(i) - wall.color[0]) < 1e-5 &&
              Math.abs(color.getY(i) - wall.color[1]) < 1e-5 &&
              Math.abs(color.getZ(i) - wall.color[2]) < 1e-5) facades.add(id);
        }
      }
    });
    return { footprints, facades: [...facades].sort() };
  }, expectedIds);
  await expect.poll(inventory, { timeout: 45_000 }).toEqual({
    footprints: expectedFootprints,
    facades: expectedIds,
  });
  await writeFile(info.outputPath("densificacion-verificada.json"), JSON.stringify(await inventory(), null, 2) + "\n");
});
