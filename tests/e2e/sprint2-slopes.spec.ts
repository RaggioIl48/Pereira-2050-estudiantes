import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

// SPRINT-2: buildings on slopes stand on separate foundations and a street that crosses a river with
// no mapped bridge stays on its ground. Captures at street level and from the air.

const EVIDENCE_DIR = path.join("docs", "evidence", "G1", "SPRINT-2");

async function moduleUrl(page: Page, part: string) {
  return page.evaluate((name) => performance.getEntriesByType("resource").map((r) => r.name)
    .find((u) => u.includes(name)) ?? name + ".ts", part);
}

async function loadCity(page: Page, url = "/") {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(url);
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60_000 });
  const editor = await moduleUrl(page, "/src/state/editorStore");
  await page.evaluate(async (module) => {
    const { useEditorStore } = await import(/* @vite-ignore */ module);
    useEditorStore.getState().setLayer("placeLabels", false);
  }, editor);
}

/** Camera at `from` (metres above the ground there) looking at `at` (metres above its ground). */
async function look(page: Page, at: [number, number, number], from: [number, number, number]) {
  const world = await moduleUrl(page, "/src/state/worldStore");
  await page.evaluate(async ({ module, at, from }) => {
    const { useWorldStore } = await import(/* @vite-ignore */ module);
    const ground = useWorldStore.getState().groundAt;
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    const state = _roots.get(document.querySelector("canvas")).store.getState();
    state.camera.position.set(from[0], ground(from[0], from[2]) + from[1], from[2]);
    const target = [at[0], ground(at[0], at[2]) + at[1], at[2]] as const;
    if (state.controls?.target) {
      state.controls.target.set(...target);
      state.controls.update();
    } else {
      state.camera.lookAt(...target);
    }
  }, { module: world, at, from });
  await page.waitForTimeout(2500);
}

async function foundationMeshes(page: Page) {
  return page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource").find((e) => e.name.includes("/@react-three_fiber.js"))?.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl!);
    let count = 0;
    _roots.get(document.querySelector("canvas")).store.getState().scene.traverse((o: { name: string }) => {
      if (o.name === "building-foundations") count++;
    });
    return count;
  });
}

test("slopes: foundations under hillside buildings and a street over a culvert", async ({ page }) => {
  test.setTimeout(600_000);
  await loadCity(page);
  expect(await foundationMeshes(page)).toBeGreaterThan(0);

  // Isolated hillside buildings, seen from their downhill side (`down` points down the slope).
  const views = async (x: number, z: number, down: [number, number], name: string) => {
    const side: [number, number] = [-down[1], down[0]];
    await look(page, [x, 0, z], [x + down[0] * 45 + side[0] * 25, 30, z + down[1] * 45 + side[1] * 25]);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, `${name}-aereo.png`) });
    await look(page, [x, -1, z], [x + down[0] * 24 + side[0] * 8, 1.7, z + down[1] * 24 + side[1] * 8]);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, `${name}-calle.png`) });
  };
  // bld_osm_w1550514618: 15 × 12 m, 9 m fall under its footprint: a slab on piles.
  await views(-120.1, -918.6, [-0.63, 0.78], "01-pilotes");
  // bld_osm_w244107950: 22 × 17 m, 5.4 m fall: too large for piles, a stepped base.
  await views(-1166.2, 1281.9, [0.17, -0.99], "03-escalonado");

  // Vía Pereira–Marsella over a stream with no mapped bridge: before, the carved channel sank it 30 m.
  await look(page, [-4874, 0, -650], [-4800, 80, -560]);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "05-alcantarilla-aereo.png") });
  await look(page, [-4874, 1, -640], [-4876, 1.7, -600]);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "06-alcantarilla-calle.png") });

  // Moving the house up the slope regenerates its foundation; undo brings it back.
  const id = "bld_osm_w1550514618";
  const project = await moduleUrl(page, "/src/state/projectStore");
  const moved = await page.evaluate(async ({ module, id }) => {
    const { useProjectStore } = await import(/* @vite-ignore */ module);
    const commands = "/src/domain/commands/buildings.ts";
    const { moveBuilding } = await import(/* @vite-ignore */ commands);
    useProjectStore.getState().dispatch(moveBuilding, id, { x: -112.1, z: -928.6 });
    return useProjectStore.getState().project.buildings.find((b: { id: string }) => b.id === id).position;
  }, { module: project, id });
  expect(moved.x).toBeCloseTo(-112.1, 3);
  await look(page, [-112.1, 0, -928.6], [-112.1 - 0.63 * 45 - 0.78 * 25, 30, -928.6 + 0.78 * 45 - 0.63 * 25]);
  await page.screenshot({ path: path.join(EVIDENCE_DIR, "07-pilotes-movido-aereo.png") });
  expect(await foundationMeshes(page)).toBeGreaterThan(0);
  const undone = await page.evaluate(async ({ module, id }) => {
    const { useProjectStore } = await import(/* @vite-ignore */ module);
    useProjectStore.getState().undo();
    return useProjectStore.getState().project.buildings.find((b: { id: string }) => b.id === id).position;
  }, { module: project, id });
  expect(undone.x).toBeCloseTo(-120.1, 0);
});

// Batch 2: ordinary streets on a level profile with embankments, against the draped surface before.
test("slopes: a T junction on a 22 % hillside, draped before and levelled after", async ({ page }) => {
  test.setTimeout(600_000);
  const [x, z] = [-312.7, -177.9];
  const down: [number, number] = [-0.55, -0.84];
  const side: [number, number] = [-down[1], down[0]];
  for (const [url, name] of [["/?levelled=0", "antes"], ["/", "despues"]] as const) {
    await loadCity(page, url);
    await look(page, [x, 0, z], [x + down[0] * 40 + side[0] * 30, 28, z + down[1] * 40 + side[1] * 30]);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, `08-empalme-ladera-aereo-${name}.png`) });
    await look(page, [x, 0.5, z], [x + down[0] * 14 + side[0] * 10, 1.7, z + down[1] * 14 + side[1] * 10]);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, `09-empalme-ladera-calle-${name}.png`) });
  }
});
