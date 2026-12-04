import { expect, test, type Page } from "@playwright/test";
import { stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import type { BufferGeometry, Mesh } from "three";
import type { OrbitControls } from "three-stdlib";

type FacadeVerification = {
  owners: Uint32Array;
  buildingIds: string[];
  materials: string[];
};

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
        restore.push(() => {
          object.onAfterRender = original;
        });
      });
    }
    await new Promise<void>((resolveFrame) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolveFrame()))
    );
    restore.forEach((undo) => undo());
    return [...drawn].sort();
  }, names);
}

test("renders Pinares, Alamos, and UTP landmarks, facades, and preserves Arboleda-Pinares", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  // Verify detailed-facades contains curated Pinares, Alamos, and UTP IDs in merged tiles
  const sampleIds = [
    "bld_osm_w1101354983", // Hotel Pinares Plaza
    "bld_osm_w1337146061", // Carulla Pinares
    "bld_osm_w1373762837", // Pinares Médica
    "gis_pinares-alamos_bld_amco_207317", // AMCO Álamos
    "bld_osm_w1071777521", // Portería UTP
    "bld_osm_w150920629", // Biblioteca Jorge Roa Martínez
  ];
  await expect
    .poll(
      async () =>
        page.evaluate((ids) => {
          const found = new Set<string>();
          const { scene } = window.__pereiraPerf!.state();
          scene.getObjectByName("buildings-layer")?.traverseVisible((object) => {
            const geometry = (object as Mesh<BufferGeometry>).geometry;
            const detail = geometry?.userData.facadeVerification as FacadeVerification | undefined;
            if (!detail) return;
            for (const id of detail.buildingIds) {
              if (ids.includes(id)) found.add(id);
            }
          });
          return [...found].sort();
        }, sampleIds),
      { timeout: 45_000 }
    )
    .toEqual([...sampleIds].sort());

  // Visit Pinares and check OKO Tower + existing Villa Italia (no duplication)
  await page.getByTestId("student-places").selectOption("pinares");
  await page.waitForFunction(
    ([x, z]) => {
      const controls = window.__pereiraPerf?.state().controls as OrbitControls | undefined;
      return Boolean(controls && Math.hypot(controls.target.x - x, controls.target.z - z) < 10);
    },
    [818.41, 1195.34],
    { timeout: 45_000 }
  );
  await expect
    .poll(() => drawnModels(page, ["model-building-bld_osm_w1508538756"]), { timeout: 45_000 })
    .toEqual(["model-building-bld_osm_w1508538756"]);

  // Visit UTP Acceso Principal and confirm Edificio 1, Edificio 1A, and Entrance Entorno render
  await page.getByTestId("student-places").selectOption("utp-acceso");
  await page.waitForFunction(
    ([x, z]) => {
      const controls = window.__pereiraPerf?.state().controls as OrbitControls | undefined;
      return Boolean(controls && Math.hypot(controls.target.x - x, controls.target.z - z) < 10);
    },
    [698, 2085],
    { timeout: 45_000 }
  );
  const utpModels = [
    "model-building-bld_osm_w161733482",
    "model-building-bld_osm_w150917953",
    "utp-acceso-entorno",
  ];
  await expect.poll(() => drawnModels(page, utpModels), { timeout: 45_000 }).toEqual([...utpModels].sort());

  // Confirm existing Villa Italia landmark is not duplicated in project buildings
  const villaCount = await page.evaluate(
    () =>
      window.__pereiraPerf!.stores.project
        .getState()
        .project.buildings.filter((b) => b.id === "bld_osm_w949082601").length
  );
  expect(villaCount).toBe(1);
  expect(errors).toEqual([]);
});

test("edits a curated Pinares/UTP building and persists schema v3 across reload", async ({ page }) => {
  await page.getByTestId("student-edit").click();
  await page.evaluate(() => {
    const store = window.__pereiraPerf!.stores.project.getState();
    const project = store.project;
    store.commit({
      ...project,
      buildings: project.buildings.map((b) => {
        if (b.id === "bld_osm_w1101354983") {
          return {
            ...b,
            height: 29,
            appearance: {
              ...b.appearance,
              materials: { ...b.appearance?.materials, facade: "Brick_9e4934" },
            },
          };
        }
        if (b.id === "bld_osm_w150920629") {
          return { ...b, height: 18 };
        }
        return b;
      }),
    });
  });
  await page.getByTestId("student-save").click();
  await expect(page.getByTestId("student-save-status")).toContainText("Propuesta guardada");
  await page.reload({ waitUntil: "domcontentloaded", timeout: 60_000 });
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);
  await page.waitForFunction(() => Boolean(window.__pereiraPerf?.stores.project));
  const persisted = await page.evaluate(() => {
    const p = window.__pereiraPerf!.stores.project.getState().project;
    const hotel = p.buildings.find((b) => b.id === "bld_osm_w1101354983");
    const biblio = p.buildings.find((b) => b.id === "bld_osm_w150920629");
    return {
      schemaVersion: p.schemaVersion,
      hotelHeight: hotel?.height,
      hotelFacade: hotel?.appearance?.materials?.facade,
      biblioHeight: biblio?.height,
    };
  });
  expect(persisted).toEqual({
    schemaVersion: 3,
    hotelHeight: 29,
    hotelFacade: "Brick_9e4934",
    biblioHeight: 18,
  });
});
