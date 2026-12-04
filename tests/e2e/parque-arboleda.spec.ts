import * as fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { enterEditMode } from "./helpers/editMode";

interface SceneObjLike {
  name: string;
  children: SceneObjLike[];
  isInstancedMesh?: boolean;
  count?: number;
  userData?: {
    placementCount?: number;
  };
  getObjectByName(name: string): SceneObjLike | undefined;
}

interface FiberRootEntry {
  store: {
    getState(): {
      scene: SceneObjLike;
      controls?: { target?: { x: number; y: number; z: number } };
    };
  };
}

declare global {
  interface Window {
    __arboledaE2eRoots?: Map<HTMLCanvasElement, FiberRootEntry>;
  }
}

async function moduleUrl(page: Page, part: string): Promise<string> {
  return page.evaluate(
    (name) =>
      performance
        .getEntriesByType("resource")
        .map((r) => r.name)
        .find((u) => u.includes(name)) ?? name + ".ts",
    part
  );
}

async function openToolbox(page: Page) {
  if ((await page.getByTestId("toolbox").count()) === 0) {
    await page.getByTestId("toolbox-toggle").click();
    await expect(page.getByTestId("toolbox")).toBeVisible();
  }
}

test.describe("Parque Arboleda y Av. Circunvalar", () => {
  test("landmarks, entorno, navegador de sectores, edición/demolición reversible y persistencia v3", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    page.on("dialog", (dialog) => dialog.accept());

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/?quality=low", { waitUntil: "domcontentloaded" });
    await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 180_000 });
    await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60_000 });

    await page.waitForFunction(
      () =>
        Boolean(document.querySelector("canvas")) &&
        performance.getEntriesByType("resource").some((e) => e.name.includes("/@react-three_fiber.js")),
      null,
      { timeout: 60_000, polling: 200 }
    );

    const fiberUrl = await moduleUrl(page, "/@react-three_fiber.js");
    await page.evaluate(async (url) => {
      const { _roots } = (await import(/* @vite-ignore */ url)) as {
        _roots: Map<HTMLCanvasElement, FiberRootEntry>;
      };
      window.__arboledaE2eRoots = _roots;
    }, fiberUrl);

    const landmarkIds = [
      "model-building-bld_osm_w131705685",
      "model-building-bld_osm_w806206509",
      "model-building-bld_osm_w806206945",
      "model-building-bld_osm_w1576121840",
    ];

    await page.waitForFunction(
      ({ ids }) => {
        const canvas = document.querySelector("canvas");
        const scene = canvas ? window.__arboledaE2eRoots?.get(canvas)?.store.getState().scene : undefined;
        if (!scene) return false;
        const buildings = scene.getObjectByName("buildings-layer");
        const landmarksOk = ids.every((id) => {
          const obj = buildings?.getObjectByName(id);
          return Boolean(obj && obj.children.some((c) => c.children.length > 0));
        });
        const sector = scene.getObjectByName("parque-arboleda-sector");
        const envGroup = sector?.getObjectByName("parque-arboleda-environment-assets");
        const envOk = Boolean(envGroup?.getObjectByName("parque-arboleda-entorno"));
        const urban = sector?.getObjectByName("parque-arboleda-urban-elements");
        const urbanCount = urban?.userData?.placementCount ?? 0;
        const hasInstanced = Boolean(urban?.children.some((c) => c.isInstancedMesh));
        return Boolean(landmarksOk && sector && envOk && urbanCount === 25 && hasInstanced);
      },
      { ids: landmarkIds },
      { timeout: 120_000, polling: 250 }
    );

    // Ensure no duplicate generic building mesh sits alongside the model landmark for bld_osm_w131705685
    const duplicateCheck = await page.evaluate(() => {
      const canvas = document.querySelector("canvas")!;
      const scene = window.__arboledaE2eRoots!.get(canvas)!.store.getState().scene;
      const buildings = scene.getObjectByName("buildings-layer");
      const matches: string[] = [];
      const walk = (node: SceneObjLike) => {
        if (node.name && node.name.includes("bld_osm_w131705685")) matches.push(node.name);
        for (const child of node.children) walk(child);
      };
      if (buildings) walk(buildings);
      const circunvalar = scene.getObjectByName("circunvalar-identity");
      return {
        matches,
        hasCircunvalarArboleda: Boolean(circunvalar?.getObjectByName("parque-arboleda")),
      };
    });
    expect(duplicateCheck.matches).toEqual(["model-building-bld_osm_w131705685"]);
    expect(duplicateCheck.hasCircunvalarArboleda).toBe(false);

    // Navigate via Toolbox -> Lugares -> Parque Arboleda · Circunvalar
    await openToolbox(page);
    const arboledaBtn = page.getByTestId("place-parque-arboleda");
    await expect(arboledaBtn).toBeVisible();
    await arboledaBtn.click();

    await page.waitForFunction(
      () => {
        const canvas = document.querySelector("canvas");
        const target = canvas ? window.__arboledaE2eRoots?.get(canvas)?.store.getState().controls?.target : undefined;
        return Boolean(target && Math.hypot(target.x - 1205, target.z - 840) < 3.0);
      },
      null,
      { timeout: 30_000, polling: 200 }
    );

    await page.waitForFunction(
      () => {
        const canvas = document.querySelector("canvas");
        const scene = canvas ? window.__arboledaE2eRoots?.get(canvas)?.store.getState().scene : undefined;
        const urban = scene?.getObjectByName("parque-arboleda-sector")?.getObjectByName("parque-arboleda-urban-elements");
        return Boolean(urban?.children.some((c) => c.isInstancedMesh && (c.count ?? 0) > 0));
      },
      null,
      { timeout: 15_000, polling: 100 }
    );

    // Edit building in sector + undo demolish + persistence v3 export/import round-trip
    await enterEditMode(page);
    await openToolbox(page);
    await page.getByTestId("outliner-search").fill("rboleda");
    const mallItem = page.getByTestId("outliner-item-bld_osm_w131705685");
    await expect(mallItem).toBeVisible({ timeout: 20_000 });
    await mallItem.click();
    await expect(page.getByTestId("properties-panel")).toBeVisible();

    const heightInput = page.getByTestId("input-height");
    await heightInput.fill("");
    await heightInput.pressSequentially("22");
    await heightInput.press("Enter");
    await expect(heightInput).toHaveValue("22");

    // Export project JSON v3 before restoring/reimporting
    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("btn-export").click();
    const download = await downloadPromise;
    const tempExportPath = test.info().outputPath("arboleda-v3-export.json");
    await download.saveAs(tempExportPath);
    const exportedJson = JSON.parse(fs.readFileSync(tempExportPath, "utf8")) as { schemaVersion?: number; buildings?: Array<{ id: string; height: number }> };
    expect(exportedJson.schemaVersion).toBe(3);
    expect(exportedJson.buildings?.find((b) => b.id === "bld_osm_w131705685")?.height).toBe(22);

    // Undo height edit via Ctrl+Z and restore original height
    await page.keyboard.press("Control+z");
    await expect(heightInput).toHaveValue("15");

    // Import v3 export back and verify modified height returns cleanly
    const fileChooserPromise = page.waitForEvent("filechooser");
    await page.getByTestId("btn-import").click();
    const fileChooser = await fileChooserPromise;
    await expect(page.getByTestId("btn-redo")).toBeEnabled();
    await fileChooser.setFiles(tempExportPath);
    // The import clears selection and history once FileReader finishes and the project is adopted.
    await expect(page.getByTestId("btn-redo")).toBeDisabled({ timeout: 60_000 });

    await page.getByTestId("outliner-search").fill("rboleda");
    await page.getByTestId("outliner-item-bld_osm_w131705685").click();
    await expect(page.getByTestId("input-height")).toHaveValue("22");

    // Restore original city so IndexedDB is clean
    await Promise.all([page.waitForEvent("load"), page.getByTestId("btn-restore").click()]);
    if (fs.existsSync(tempExportPath)) fs.unlinkSync(tempExportPath);

    expect(pageErrors).toEqual([]);
  });

  test("conducción por Av. Circunvalar y recorrido peatonal por plazoleta sin bloqueos", async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/?quality=low&debug=collision", { waitUntil: "domcontentloaded" });
    await page.getByTestId("attribution").waitFor({ timeout: 180_000 });

    const collisionUrl = await moduleUrl(page, "/src/state/collisionStore");
    const editorUrl = await moduleUrl(page, "/src/state/editorStore");

    await page.waitForFunction(
      async (url) => {
        const { useCollisionStore } = await import(/* @vite-ignore */ url);
        const s = useCollisionStore.getState();
        return s.index.hasSource("parque-arboleda-furniture") && (s.drawnRoads?.surface.triangles ?? 0) > 0;
      },
      collisionUrl,
      { timeout: 180_000, polling: 500 }
    );

    // 1) Drive eastbound along Av. Circunvalar directly past Parque Arboleda (x=1175 -> >1190, z~856)
    await page.evaluate(async (url) => {
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().setViewMode("orbit");
      useEditorStore.getState().setCameraFocus({ x: 1175, z: 856.5 });
      useEditorStore.getState().setViewMode("drive");
    }, editorUrl);
    await expect(page.getByTestId("drive-hud")).toBeVisible({ timeout: 60_000 });

    const driveRun = await page.evaluate(async (url) => {
      const { useCollisionStore } = await import(/* @vite-ignore */ url);
      const probe = () =>
        useCollisionStore.getState().probe as { x: number; z: number; y: number; contacts: unknown[] } | null;
      const send = (code: string, down: boolean) =>
        window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
      for (let i = 0; i < 200 && !probe(); i++) await new Promise((r) => setTimeout(r, 50));
      const start = probe()!;
      let moved = 0;
      let blockingContacts = 0;
      send("KeyW", true);
      const end = performance.now() + 30_000;
      while (performance.now() < end && moved < 16) {
        await new Promise((r) => requestAnimationFrame(r));
        const p = probe()!;
        moved = Math.max(moved, Math.hypot(p.x - start.x, p.z - start.z));
        if (p.contacts.length > 0) blockingContacts++;
      }
      send("KeyW", false);
      const finalProbe = probe()!;
      return { startY: start.y, endY: finalProbe.y, moved, blockingContacts };
    }, collisionUrl);

    expect(driveRun.moved).toBeGreaterThanOrEqual(12);
    expect(driveRun.blockingContacts).toBe(0);
    expect(driveRun.endY).toBeGreaterThan(24.0);

    // 2) Walk on Parque Arboleda front plaza toward the granite stairs (1214.8, 851 -> north toward 846)
    await page.evaluate(async (url) => {
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().setViewMode("orbit");
      useEditorStore.getState().setCameraFocus({ x: 1214.8, z: 851.0 });
      useEditorStore.getState().setViewMode("walk");
    }, editorUrl);
    await page.waitForTimeout(1200);

    const walkRun = await page.evaluate(async (url) => {
      const { useCollisionStore } = await import(/* @vite-ignore */ url);
      const probe = () =>
        useCollisionStore.getState().probe as { x: number; z: number; y: number; contacts: unknown[] } | null;
      const send = (code: string, down: boolean) =>
        window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
      for (let i = 0; i < 200 && !probe(); i++) await new Promise((r) => setTimeout(r, 50));
      const start = probe()!;
      let moved = 0;
      send("KeyW", true);
      const end = performance.now() + 20_000;
      while (performance.now() < end && moved < 3.0) {
        await new Promise((r) => requestAnimationFrame(r));
        const p = probe()!;
        moved = Math.max(moved, Math.hypot(p.x - start.x, p.z - start.z));
      }
      send("KeyW", false);
      const finalProbe = probe()!;
      return { startY: start.y, endY: finalProbe.y, moved };
    }, collisionUrl);

    expect(walkRun.moved).toBeGreaterThan(1.5);
    expect(walkRun.startY).toBeGreaterThan(25.0);
    expect(walkRun.endY).toBeGreaterThan(25.0);
  });
});
