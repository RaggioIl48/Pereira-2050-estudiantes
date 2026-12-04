// COLISIONES-2050: the solids follow the student's project in the running app. Applies the same
// commands the editor dispatches (move, demolish, undo, facade, export, import) to one building and,
// after each, walks the real walker body at it: it must stop at the building's wall where the
// building is, and pass where it is not. Then reloads with render sectors off and on and compares
// the obstacle index. The UI clicks themselves are covered by tests/e2e (student-editor,
// t1-building-edit, perf-motor-instanced, g1-persistence).
// Run: node scripts/evidence/collision-education.mjs [output]
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const [output = "docs/evidence/G1/COLISIONES-2050"] = process.argv.slice(2);
await mkdir(resolve(output, "capturas"), { recursive: true });
const PORT = 5217;
const server = await createServer({ root: resolve("."), server: { host: "127.0.0.1", port: PORT, strictPort: true, hmr: false, watch: null } });
let browser;
const steps = [];
try {
  await server.listen();
  browser = await chromium.launch({ args: ["--use-gl=angle", `--use-angle=${process.platform === "win32" ? "d3d11" : "swiftshader"}`] });
  const page = await browser.newPage({ viewport: { width: 1360, height: 768 } });

  const load = async (query) => {
    await page.goto(`http://127.0.0.1:${PORT}/?quality=low&debug=collision${query}`, { waitUntil: "domcontentloaded" });
    await page.getByTestId("attribution").waitFor({ timeout: 180_000 });
    await page.waitForFunction(async () => {
      const m = performance.getEntriesByType("resource").find((e) => e.name.includes("/src/state/collisionStore"))?.name;
      if (!m) return false;
      const { useCollisionStore } = await import(m);
      return useCollisionStore.getState().index.stats().obstacles > 40000;
    }, null, { timeout: 180_000, polling: 1000 });
    await page.waitForTimeout(1500);
  };

  await load("");
  const report = await page.evaluate(async () => {
    const module = (name) => performance.getEntriesByType("resource").find((e) => e.name.includes(name))?.name ?? `/src/${name}.ts`;
    const { useProjectStore } = await import(module("/src/state/projectStore"));
    const { useCollisionStore } = await import(module("/src/state/collisionStore"));
    const { useEditorStore } = await import(module("/src/state/editorStore"));
    const commands = await import("/src/domain/commands/buildings.ts");
    const { serializeProject, parseProject } = await import("/src/persistence/serialize.ts");
    const { moveBody, WALKER_BODY } = await import("/src/domain/collision/body.ts");
    const { createWalkableSurfaces } = await import("/src/domain/collision/surfaces.ts");
    const { useWorldStore } = await import(module("/src/state/worldStore"));
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const settle = async () => {
      const v = useCollisionStore.getState().version;
      for (let i = 0; i < 100 && useCollisionStore.getState().version === v; i++) await wait(50);
      await wait(200);
      return useCollisionStore.getState().lastSync;
    };
    const store = useProjectStore.getState;
    // A plain residential block near the Circunvalar pilot, not an emblematic building.
    const candidates = store().project.buildings.filter((b) => b.type === "residencial" && Math.hypot(b.position.x - 640, b.position.z - 700) < 250 && b.width > 8 && b.depth > 8);
    let building;
    for (const c of candidates) {
      if (commands.demolishBuilding(store().project, c.id) !== store().project) { building = c; break; }
    }
    const groundAt = useWorldStore.getState().groundAt;
    // Walk 30 m toward the building's centre from the west and say where the walker stopped.
    const walk = (target) => {
      const world = { obstacles: useCollisionStore.getState().index, surfaces: createWalkableSurfaces({ roads: [], decks: new Map(), groundAt }) };
      let state = { x: target.x - 30, z: target.z, y: groundAt(target.x - 30, target.z), heading: Math.PI / 2 };
      let contacts = 0;
      for (let i = 0; i < 300; i++) {
        const m = moveBody(world, WALKER_BODY, state, 0.1, 0, 0.02);
        contacts += m.contacts.length;
        state = m.state;
      }
      return { reachedX: +(state.x - target.x).toFixed(2), contacts };
    };
    const has = () => useCollisionStore.getState().index.hasSource(`building:${building.id}`);
    const solidAt = (p) => useCollisionStore.getState().index.query({ minX: p.x - 0.5, minZ: p.z - 0.5, maxX: p.x + 0.5, maxZ: p.z + 0.5 }).some((o) => o.source === `building:${building.id}`);
    const steps = [];
    const original = { ...building.position };
    const moved = { x: original.x + 15, z: original.z };
    steps.push({ step: "inicial", building: building.id, solid: has(), walkerStopsAt: walk(original) });
    useEditorStore.getState().setCameraFocus(original);

    store().dispatch(commands.moveBuilding, building.id, moved);
    let sync = await settle();
    steps.push({ step: "mover 15 m al este", sync, solidAtOld: solidAt(original), solidAtNew: solidAt(moved), walkerAtNew: walk(moved), walkerAtOld: walk(original) });

    store().dispatch(commands.demolishBuilding, building.id);
    sync = await settle();
    steps.push({ step: "demoler", sync, solid: has(), walkerAtNew: walk(moved) });

    store().undo();
    sync = await settle();
    steps.push({ step: "deshacer la demolición", sync, solid: has(), solidAtNew: solidAt(moved), walkerAtNew: walk(moved) });

    store().dispatch(commands.setBuildingAppearance, building.id, { materials: { facade: "Brick_9c4a3a" } });
    sync = await settle();
    steps.push({ step: "cambiar fachada", sync, solid: has(), walkerAtNew: walk(moved) });

    const text = serializeProject(store().project, new Date().toISOString());
    const before = useCollisionStore.getState().index.stats().obstacles;
    const parsed = parseProject(text);
    store().setProject(parsed.project);
    sync = await settle();
    const after = useCollisionStore.getState().index.stats().obstacles;
    const reloaded = store().project.buildings.find((b) => b.id === building.id);
    steps.push({ step: "exportar e importar", ok: parsed.ok, bytes: text.length, schemaVersion: parsed.project.schemaVersion, sync,
      obstaclesBefore: before, obstaclesAfter: after, positionKept: reloaded.position.x === moved.x, appearanceKept: reloaded.appearance?.materials?.facade === "Brick_9c4a3a",
      solidAtNew: solidAt(moved), walkerAtNew: walk(moved) });
    return { building: building.id, steps, project: text };
  });
  await writeFile(resolve("test-results", "educativo-proyecto-exportado.json"), report.project);
  delete report.project;
  steps.push(...report.steps);
  await page.screenshot({ path: resolve(output, "capturas/educativo-tras-importar.png") });

  // Render sectors on and off: the same solids either way.
  const census = async () => page.evaluate(async () => {
    const m = performance.getEntriesByType("resource").find((e) => e.name.includes("/src/state/collisionStore"))?.name;
    const { useCollisionStore } = await import(m);
    const s = useCollisionStore.getState();
    return { obstacles: s.index.stats().obstacles, sources: s.index.stats().sources, drawnTriangles: s.drawnRoads?.surface.triangles ?? 0 };
  });
  await load("&sectors=0");
  const off = await census();
  await load("&sectors=1&sectorHide=1");
  const on = await census();
  steps.push({ step: "sectores de render desactivados y activados", off, on, sameSolids: off.obstacles === on.obstacles && off.sources === on.sources });
  console.log(JSON.stringify(steps, null, 1));
  await writeFile(resolve(output, "educativo-colisiones.json"), JSON.stringify({ generatedAt: new Date().toISOString(), building: report.building, steps }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
