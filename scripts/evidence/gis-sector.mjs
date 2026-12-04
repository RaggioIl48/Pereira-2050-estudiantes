import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
const out = "docs/evidence/GIS-SPRINT-1";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1056, height: 704 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(process.argv[2] || "http://127.0.0.1:5274/?quality=low", {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  await page.getByTestId("attribution").waitFor({ timeout: 120000 });
  await page.evaluate(async () => {
    window.projectStore = (await import("/src/state/projectStore.ts")).useProjectStore;
  });
  await page.waitForFunction(
    () => window.projectStore.getState().project.metadata.datasetId === "pereira-ampliada",
    null,
    { timeout: 120000 }
  );
  const metrics = await page.evaluate(async () => {
    const { useProjectStore } = await import("/src/state/projectStore.ts");
    const { useWorldStore } = await import("/src/state/worldStore.ts");
    const { useEditorStore } = await import("/src/state/editorStore.ts");
    const { listPlaces } = await import("/src/domain/world/places.ts");
    const { createAutosave, createIndexedDbStore } = await import("/src/persistence/autosave.ts");
    const project = useProjectStore.getState().project;
    const place = listPlaces(project).find((p) => p.id === "oriente");
    if (!place)
      throw Error(
        JSON.stringify({
          meta: project.metadata,
          places: listPlaces(project),
          modules: performance
            .getEntriesByType("resource")
            .map((e) => e.name)
            .filter((n) => n.includes("projectStore")),
        })
      );
    const building = project.buildings.find((b) => b.id.startsWith("gis_oriente_"));
    const autosave = createAutosave(createIndexedDbStore("pereira3d-expanded"));
    await autosave.save(
      {
        ...project,
        buildings: project.buildings.map((b) => (b === building ? { ...b, height: 19.25 } : b)),
      },
      new Date().toISOString()
    );
    const read = await autosave.load();
    if (!read?.ok) throw Error(JSON.stringify(read?.errors?.slice(0, 5)));
    if (read.project.buildings.find((b) => b.id === building.id)?.height !== 19.25)
      throw Error("Save lost height");
    useEditorStore.getState().goToPlace(place.x, place.z, place.id);
    const ground = useWorldStore.getState().groundAt(place.x, place.z);
    return {
      place,
      ground,
      building: building.id,
      buildings: project.buildings.length,
      roads: project.roads.length,
    };
  });
  console.log(JSON.stringify(metrics));
  await page.evaluate(async ({ place, ground }) => {
    const url = performance
      .getEntriesByType("resource")
      .find((e) => e.name.includes("/@react-three_fiber.js")).name;
    const { _roots } = await import(url);
    const state = _roots.get(document.querySelector("canvas")).store.getState();
    state.controls.target.set(place.x + 60, ground, place.z);
    state.camera.position.set(place.x + 230, ground + 260, place.z + 240);
    state.controls.update();
    state.invalidate();
  }, metrics);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: out + "/aerea.png", timeout: 90000 });
  await page.evaluate(async ({ place }) => {
    const { useEditorStore } = await import("/src/state/editorStore.ts");
    useEditorStore.getState().setViewMode("walk");
    useEditorStore.getState().goToPlace(place.x, place.z, place.id);
  }, metrics);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: out + "/peatonal.png", timeout: 90000 });
  await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
  await page.evaluate(async () => {
    window.projectStore = (await import("/src/state/projectStore.ts")).useProjectStore;
  });
  await page.waitForFunction(
    (id) =>
      window.projectStore
        .getState()
        .project.buildings.some((b) => b.id === id && b.height === 19.25),
    metrics.building,
    { timeout: 120000 }
  );
  if (errors.length) throw Error(errors.join("\n"));
  console.log("IndexedDB edit survived application reload.");
} finally {
  await browser.close();
}
