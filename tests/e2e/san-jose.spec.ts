import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// San José – Pereira Plaza – Circunvalar sector in the running app: the four models are mounted at
// their authored size, their buildings are solid, and the sector keeps the editor's rules (landmarks are
// protected from students, context buildings can be demolished and brought back).

const PLACEMENTS = JSON.parse(readFileSync("src/domain/world/sanJose.models.json", "utf8")) as Record<
  string,
  { sizeM: [number, number, number] }
>;
const INVICO = "bld_osm_w547107825";

const moduleUrl = (page: Page, part: string) =>
  page.evaluate(
    (name) => performance.getEntriesByType("resource").map((r) => r.name).find((u) => u.includes(name)) ?? name + ".ts",
    part
  );

test("sector models are mounted at their authored size, solid, and respect editing rules", async ({ page }) => {
  test.setTimeout(480_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));
  await page.goto("/?quality=low", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 180_000 });
  await page.getByTestId("attribution").waitFor({ timeout: 180_000 });

  const urls = {
    fiber: await moduleUrl(page, "/@react-three_fiber.js"),
    three: await moduleUrl(page, "/deps/three.js"),
    collision: await moduleUrl(page, "/src/state/collisionStore"),
    project: await moduleUrl(page, "/src/state/projectStore"),
    uiMode: await moduleUrl(page, "/src/state/uiModeStore"),
    demolish: await moduleUrl(page, "/src/state/demolish"),
  };
  const ids = Object.keys(PLACEMENTS);

  // Size in the scene of every landmark, once its GLB is mounted.
  const sizes = await page.waitForFunction(
    async ({ urls, ids }) => {
      const { _roots } = await import(/* @vite-ignore */ urls.fiber);
      const { Box3, Vector3 } = await import(/* @vite-ignore */ urls.three);
      const scene = _roots.get(document.querySelector("canvas"))?.store.getState().scene;
      const out: Record<string, number[]> = {};
      for (const id of ids) {
        const object = scene?.getObjectByName(`model-building-${id}`);
        if (!object?.children.some((c: { children: unknown[] }) => c.children.length > 0)) return null;
        out[id] = new Box3().setFromObject(object).getSize(new Vector3()).toArray();
      }
      return out;
    },
    { urls, ids },
    { timeout: 180_000, polling: 1000 }
  );
  const measured = (await sizes.jsonValue()) as Record<string, number[]>;
  console.log("measured sizes", JSON.stringify(measured));
  for (const id of ids) {
    PLACEMENTS[id].sizeM.forEach((metres, axis) => expect(Math.abs(measured[id][axis] - metres), `${id} axis ${axis}`).toBeLessThan(0.5));
  }

  // Walls: every sector building is a solid obstacle.
  await page.waitForFunction(
    async ({ url, ids }) => {
      const { useCollisionStore } = await import(/* @vite-ignore */ url);
      return ids.every((id: string) => useCollisionStore.getState().index.sourceObstacles(`building:${id}`).length > 0);
    },
    { url: urls.collision, ids: [...ids, INVICO] },
    { timeout: 180_000, polling: 1000 }
  );

  const edit = await page.evaluate(
    async ({ urls, ids, invico }) => {
      const { useProjectStore } = await import(/* @vite-ignore */ urls.project);
      const { useUiMode } = await import(/* @vite-ignore */ urls.uiMode);
      const { demolishBuildingById } = await import(/* @vite-ignore */ urls.demolish);
      const { useCollisionStore } = await import(/* @vite-ignore */ urls.collision);
      const exists = (id: string) => useProjectStore.getState().project.buildings.some((b: { id: string }) => b.id === id);
      const solids = () => useCollisionStore.getState().index.sourceObstacles(`building:${invico}`).length;
      const settle = () => new Promise((r) => setTimeout(r, 2000));
      useUiMode.setState({ mode: "simple" });
      const protectedLandmarks = ids.filter((id: string) => !demolishBuildingById(id) && exists(id));
      const demolished = demolishBuildingById(invico);
      await settle();
      const afterDemolish = { exists: exists(invico), solids: solids() };
      useProjectStore.getState().undo();
      await settle();
      return { protectedLandmarks, demolished, afterDemolish, restored: { exists: exists(invico), solids: solids() } };
    },
    { urls, ids, invico: INVICO }
  );
  expect(edit.protectedLandmarks).toEqual(ids);
  expect(edit.demolished).toBe(true);
  expect(edit.afterDemolish).toEqual({ exists: false, solids: 0 });
  expect(edit.restored).toEqual({ exists: true, solids: 1 });
  expect(pageErrors).toEqual([]);
});
