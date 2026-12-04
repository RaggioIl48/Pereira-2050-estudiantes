import { expect, test, type Page } from "@playwright/test";

interface SceneObjLike {
  name: string;
  children: SceneObjLike[];
  isInstancedMesh?: boolean;
  isMesh?: boolean;
  geometry?: {
    attributes?: {
      position?: {
        count?: number;
      };
    };
  };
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
    __e2eRoots?: Map<HTMLCanvasElement, FiberRootEntry>;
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

test("Parque La Rebeca y Clínica Comfamiliar: landmarks, capa de sector, lugares y cero duplicación", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/?quality=low&facades=1", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 120_000 });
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
    window.__e2eRoots = _roots;
  }, fiberUrl);

  const landmarkIds = [
    "model-building-bld_osm_w184332174",
    "model-building-bld_osm_w1321968722",
    "model-building-bld_osm_w1125209970",
  ];
  const envAssetIds = [
    "parque-la-rebeca",
    "parque-popular-modelo",
    "comfamiliar-corredor-accesos",
  ];

  // 1) Wait synchronously until all 3 ZoneLandmarks, all 3 environment assets,
  //    all 58 urban elements, and circunvalar-identity are mounted in the Three.js scene.
  await page.waitForFunction(
    ({ landmarkIds, envAssetIds }) => {
      const canvas = document.querySelector("canvas");
      const scene = canvas ? window.__e2eRoots?.get(canvas)?.store.getState().scene : undefined;
      if (!scene) return false;

      const buildings = scene.getObjectByName("buildings-layer");
      const landmarksOk = landmarkIds.every((id) => {
        const obj = buildings?.getObjectByName(id);
        return Boolean(obj && obj.children.some((c) => c.children.length > 0));
      });

      const sector = scene.getObjectByName("la-rebeca-sector");
      const envGroup = sector?.getObjectByName("la-rebeca-environment-assets");
      const envOk = envAssetIds.every((id) => Boolean(envGroup?.getObjectByName(id)));

      const urban = sector?.getObjectByName("la-rebeca-urban-elements");
      const urbanCount = urban?.userData?.placementCount ?? 0;
      const hasInstanced = Boolean(urban?.children.some((c) => c.isInstancedMesh));

      const circunvalar = scene.getObjectByName("circunvalar-identity");
      return Boolean(landmarksOk && sector && envOk && urbanCount === 70 && hasInstanced && circunvalar);
    },
    { landmarkIds, envAssetIds },
    { timeout: 120_000, polling: 250 }
  );

  // Explicit assertions on scene graph state including zero double rendering in circunvalar-identity
  const sceneSummary = await page.evaluate(
    ({ landmarkIds, envAssetIds }) => {
      const canvas = document.querySelector("canvas")!;
      const scene = window.__e2eRoots!.get(canvas)!.store.getState().scene;
      const buildings = scene.getObjectByName("buildings-layer");
      const sector = scene.getObjectByName("la-rebeca-sector");
      const envGroup = sector?.getObjectByName("la-rebeca-environment-assets");
      const urban = sector?.getObjectByName("la-rebeca-urban-elements");
      const urbanCount = urban?.userData?.placementCount ?? 0;
      const instancedMeshCount = urban?.children.filter((c) => c.isInstancedMesh).length ?? 0;
      const circunvalar = scene.getObjectByName("circunvalar-identity");
      return {
        landmarksPresent: landmarkIds.filter((id) => Boolean(buildings?.getObjectByName(id))),
        hasSector: Boolean(sector),
        envAssetsPresent: envAssetIds.filter((id) => Boolean(envGroup?.getObjectByName(id))),
        urbanCount,
        instancedMeshCount,
        hasCircunvalarIdentity: Boolean(circunvalar),
        circunvalarHasParqueLaRebeca: Boolean(circunvalar?.getObjectByName("parque-la-rebeca")),
      };
    },
    { landmarkIds, envAssetIds }
  );

  expect(sceneSummary.landmarksPresent).toEqual(landmarkIds);
  expect(sceneSummary.hasSector).toBe(true);
  expect(sceneSummary.envAssetsPresent).toEqual(envAssetIds);
  expect(sceneSummary.urbanCount).toBe(70);
  expect(sceneSummary.instancedMeshCount).toBeGreaterThan(0);
  expect(sceneSummary.hasCircunvalarIdentity).toBe(true);
  expect(sceneSummary.circunvalarHasParqueLaRebeca).toBe(false);

  // 2) Verify place-parque-la-rebeca and place-clinica-comfamiliar are visible in Toolbox -> Lugares
  if ((await page.getByTestId("toolbox").count()) === 0) {
    await page.getByTestId("toolbox-toggle").click();
  }
  const parqueBtn = page.getByTestId("place-parque-la-rebeca");
  const clinicaBtn = page.getByTestId("place-clinica-comfamiliar");
  await expect(parqueBtn).toBeVisible();
  await expect(clinicaBtn).toBeVisible();

  const editorUrl = await moduleUrl(page, "/src/state/editorStore");
  await page.evaluate(async (url) => {
    const { useEditorStore } = (await import(/* @vite-ignore */ url)) as {
      useEditorStore: {
        getState(): { setLayer(name: string, visible: boolean): void };
      };
    };
    useEditorStore.getState().setLayer("placeLabels", false);
  }, editorUrl);

  // 3) Clicking each place moves camera focus near (1526.9, 689.4) and (1540.15, 862.46)
  await parqueBtn.click();
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      const target = canvas ? window.__e2eRoots?.get(canvas)?.store.getState().controls?.target : undefined;
      return Boolean(target && Math.hypot(target.x - 1526.9, target.z - 689.4) < 3.0);
    },
    null,
    { timeout: 30_000, polling: 200 }
  );

  const parqueFocus = await page.evaluate(async (url) => {
    const { useEditorStore } = (await import(/* @vite-ignore */ url)) as {
      useEditorStore: { getState(): { cameraFocus: { x: number; z: number } | null } };
    };
    const canvas = document.querySelector("canvas")!;
    const target = window.__e2eRoots!.get(canvas)!.store.getState().controls?.target;
    return {
      cameraFocus: useEditorStore.getState().cameraFocus,
      controlsTarget: target ? { x: target.x, z: target.z } : null,
    };
  }, editorUrl);
  expect(parqueFocus.controlsTarget).not.toBeNull();
  expect(Math.hypot(parqueFocus.controlsTarget!.x - 1526.9, parqueFocus.controlsTarget!.z - 689.4)).toBeLessThan(3.0);

  // Verify frustum culling activates instanced meshes once camera looks at Parque La Rebeca
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      const scene = canvas ? window.__e2eRoots?.get(canvas)?.store.getState().scene : undefined;
      const urban = scene?.getObjectByName("la-rebeca-sector")?.getObjectByName("la-rebeca-urban-elements");
      return Boolean(urban?.children.some((c) => c.isInstancedMesh && (c.count ?? 0) > 0));
    },
    null,
    { timeout: 15_000, polling: 100 }
  );

  await clinicaBtn.click();
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      const target = canvas ? window.__e2eRoots?.get(canvas)?.store.getState().controls?.target : undefined;
      return Boolean(target && Math.hypot(target.x - 1540.15, target.z - 862.46) < 3.0);
    },
    null,
    { timeout: 30_000, polling: 200 }
  );

  const clinicaFocus = await page.evaluate(async (url) => {
    const { useEditorStore } = (await import(/* @vite-ignore */ url)) as {
      useEditorStore: { getState(): { cameraFocus: { x: number; z: number } | null } };
    };
    const canvas = document.querySelector("canvas")!;
    const target = window.__e2eRoots!.get(canvas)!.store.getState().controls?.target;
    return {
      cameraFocus: useEditorStore.getState().cameraFocus,
      controlsTarget: target ? { x: target.x, z: target.z } : null,
    };
  }, editorUrl);
  expect(clinicaFocus.controlsTarget).not.toBeNull();
  expect(Math.hypot(clinicaFocus.controlsTarget!.x - 1540.15, clinicaFocus.controlsTarget!.z - 862.46)).toBeLessThan(3.0);

  // Also wait briefly for useReportFocus (runs every 0.5s) and verify cameraFocus updated
  await page.waitForTimeout(700);
  const finalCameraFocus = await page.evaluate(async (url) => {
    const { useEditorStore } = (await import(/* @vite-ignore */ url)) as {
      useEditorStore: { getState(): { cameraFocus: { x: number; z: number } | null } };
    };
    return useEditorStore.getState().cameraFocus;
  }, editorUrl);
  expect(finalCameraFocus).not.toBeNull();
  expect(Math.hypot(finalCameraFocus!.x - 1540.15, finalCameraFocus!.z - 862.46)).toBeLessThan(3.0);

  // 4) Verify AMCO infill, merged detailed-facades tile near La Rebeca, editable building height, and v3 persistence round-trip
  await parqueBtn.click();
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      const target = canvas ? window.__e2eRoots?.get(canvas)?.store.getState().controls?.target : undefined;
      return Boolean(target && Math.hypot(target.x - 1526.9, target.z - 689.4) < 3.0);
    },
    null,
    { timeout: 30_000, polling: 200 }
  );
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      const scene = canvas ? window.__e2eRoots?.get(canvas)?.store.getState().scene : undefined;
      const buildings = scene?.getObjectByName("buildings-layer");
      let detailedCount = 0;
      const stack = buildings ? [buildings] : [];
      while (stack.length > 0) {
        const obj = stack.pop()!;
        if (obj.isMesh && obj.name === "detailed-facades" && (obj.geometry?.attributes?.position?.count ?? 0) > 0) {
          detailedCount += 1;
        }
        stack.push(...obj.children);
      }
      return detailedCount > 0;
    },
    null,
    { timeout: 30_000, polling: 200 }
  );

  const projectUrl = await moduleUrl(page, "/src/state/projectStore");
  const buildingCmdUrl = await moduleUrl(page, "/src/domain/commands/buildings");
  const serializeUrl = await moduleUrl(page, "/src/persistence/serialize");

  const editAndPersistence = await page.evaluate(
    async ({ pUrl, cUrl, sUrl }) => {
      const { useProjectStore } = (await import(/* @vite-ignore */ pUrl)) as {
        useProjectStore: {
          getState(): {
            project: { buildings: Array<{ id: string; height: number }>; metadata: Record<string, unknown> };
            dispatch: (cmd: unknown, ...args: unknown[]) => void;
            undo: () => void;
          };
        };
      };
      const { updateBuilding } = (await import(/* @vite-ignore */ cUrl)) as { updateBuilding: unknown };
      const { serializeProject, parseProject } = (await import(/* @vite-ignore */ sUrl)) as {
        serializeProject: (p: unknown, now: string) => string;
        parseProject: (t: string) => { ok: boolean; project?: { buildings: Array<{ id: string; height: number }> } };
      };

      const initial = useProjectStore.getState().project;
      const infillCount = initial.buildings.filter((b) => b.id.startsWith("amco_la-rebeca_")).length;
      const targetId = "amco_la-rebeca_240830";
      const before = initial.buildings.find((b) => b.id === targetId)?.height ?? null;

      useProjectStore.getState().dispatch(updateBuilding, targetId, { height: 24 });
      const edited = useProjectStore.getState().project;
      const afterEdit = edited.buildings.find((b) => b.id === targetId)?.height ?? null;

      const jsonText = serializeProject(edited, "2026-12-03T18:00:00.000Z");
      const rawJson = JSON.parse(jsonText) as { schemaVersion?: number };
      const parsed = parseProject(jsonText);
      const persistedMatches = parsed.ok && parsed.project
        ? parsed.project.buildings.filter((b) => b.id === targetId).map((b) => b.height)
        : [];

      useProjectStore.getState().undo();
      const restored = useProjectStore.getState().project.buildings.find((b) => b.id === targetId)?.height ?? null;

      return {
        infillCount,
        before,
        afterEdit,
        schemaVersion: rawJson.schemaVersion ?? null,
        parsedOk: parsed.ok,
        persistedMatches,
        restored,
      };
    },
    { pUrl: projectUrl, cUrl: buildingCmdUrl, sUrl: serializeUrl }
  );

  expect(editAndPersistence.infillCount).toBe(82);
  expect(editAndPersistence.before).not.toBeNull();
  expect(editAndPersistence.afterEdit).toBe(24);
  expect(editAndPersistence.schemaVersion).toBe(3);
  expect(editAndPersistence.parsedOk).toBe(true);
  expect(editAndPersistence.persistedMatches).toEqual([24]);
  expect(editAndPersistence.restored).toBe(editAndPersistence.before);

  expect(pageErrors).toEqual([]);
});
