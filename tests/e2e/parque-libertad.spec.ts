import { mkdirSync } from "node:fs";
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

interface CameraLike {
  position: { set(x: number, y: number, z: number): void };
}

interface ControlsLike {
  target: { x: number; y: number; z: number; set(x: number, y: number, z: number): void };
  update(): void;
}

interface FiberRootEntry {
  store: {
    getState(): {
      scene: SceneObjLike;
      camera: CameraLike;
      controls?: ControlsLike;
      invalidate?(): void;
    };
  };
}

declare global {
  interface Window {
    __libertadE2eRoots?: Map<HTMLCanvasElement, FiberRootEntry>;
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

async function setCameraView(
  page: Page,
  pos: [number, number, number],
  target: [number, number, number]
): Promise<void> {
  await page.evaluate(
    ({ pos: p, target: t }) => {
      const canvas = document.querySelector("canvas")!;
      const state = window.__libertadE2eRoots!.get(canvas)!.store.getState();
      state.camera.position.set(p[0], p[1], p[2]);
      if (state.controls) {
        state.controls.target.set(t[0], t[1], t[2]);
        state.controls.update();
      }
      state.invalidate?.();
    },
    { pos, target }
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      )
  );
  await page.waitForTimeout(350);
}

test("Parque de la Libertad: espacio público, Iglesia La Valvanera, Estación Libertad y capturas", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/?quality=low", { waitUntil: "domcontentloaded" });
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
    window.__libertadE2eRoots = _roots;
  }, fiberUrl);

  const landmarkIds = [
    "model-building-bld_osm_w1571643720",
    "model-building-bld_osm_r7736584",
  ];

  await page.waitForFunction(
    ({ landmarkIds }) => {
      const canvas = document.querySelector("canvas");
      const scene = canvas ? window.__libertadE2eRoots?.get(canvas)?.store.getState().scene : undefined;
      if (!scene) return false;

      const buildings = scene.getObjectByName("buildings-layer");
      const landmarksOk = landmarkIds.every((id) => {
        const obj = buildings?.getObjectByName(id);
        return Boolean(obj && obj.children.some((c) => c.children.length > 0));
      });

      const sector = scene.getObjectByName("parque-libertad-sector");
      const envGroup = sector?.getObjectByName("parque-libertad-environment-assets");
      const envOk = Boolean(envGroup?.getObjectByName("parque-la-libertad"));

      const urban = sector?.getObjectByName("parque-libertad-urban-elements");
      const urbanCount = urban?.userData?.placementCount ?? 0;
      const hasInstanced = Boolean(urban?.children.some((c) => c.isInstancedMesh));

      return Boolean(landmarksOk && sector && envOk && urbanCount === 25 && hasInstanced);
    },
    { landmarkIds },
    { timeout: 120_000, polling: 250 }
  );

  // Navigate via Toolbox -> Lugares -> Parque de la Libertad · Centro
  if ((await page.getByTestId("toolbox").count()) === 0) {
    await page.getByTestId("toolbox-toggle").click();
  }
  const parqueBtn = page.getByTestId("place-parque-la-libertad");
  await expect(parqueBtn).toBeVisible();

  const editorUrl = await moduleUrl(page, "/src/state/editorStore");
  await page.evaluate(async (url) => {
    const { useEditorStore } = (await import(/* @vite-ignore */ url)) as {
      useEditorStore: {
        getState(): { setLayer(name: string, visible: boolean): void };
      };
    };
    useEditorStore.getState().setLayer("placeLabels", false);
  }, editorUrl);

  await parqueBtn.click();
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      const target = canvas ? window.__libertadE2eRoots?.get(canvas)?.store.getState().controls?.target : undefined;
      return Boolean(target && Math.hypot(target.x - 570.0, target.z - 61.2) < 4.0);
    },
    null,
    { timeout: 30_000, polling: 200 }
  );

  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("canvas");
      const scene = canvas ? window.__libertadE2eRoots?.get(canvas)?.store.getState().scene : undefined;
      const urban = scene
        ?.getObjectByName("parque-libertad-sector")
        ?.getObjectByName("parque-libertad-urban-elements");
      return Boolean(urban?.children.some((c) => c.isInstancedMesh && (c.count ?? 0) > 0));
    },
    null,
    { timeout: 15_000, polling: 100 }
  );

  // Close toolbox so screenshots show clean 3D viewport
  await page.getByTestId("toolbox-toggle").click();
  await page.waitForTimeout(200);

  const evidenceDir = "docs/evidence/G1/PARQUE-LIBERTAD";
  mkdirSync(evidenceDir, { recursive: true });

  // 1) Oblique overview of Parque de la Libertad, Monumento al Estudiante, palms & Iglesia La Valvanera
  await setCameraView(page, [618, 42, 134], [548, 2, 50]);
  await page.screenshot({ path: `${evidenceDir}/01-parque-oblique.png` });

  // 2) Street/plaza view looking north across Carrera 7 toward Iglesia La Valvanera Art Decó facade
  await setCameraView(page, [546, 6.2, 62], [534, 11.5, 4]);
  await page.screenshot({ path: `${evidenceDir}/02-iglesia-valvanera.png` });

  // 3) Pedestrian-level view of Monumento al Estudiante (Lucy Tejada, 1958), benches & jardineras
  await setCameraView(page, [552, 2.2, 58], [552, 1.8, 44]);
  await page.screenshot({ path: `${evidenceDir}/03-monumento-estudiante.png` });

  // 4) Looking southeast toward Carrera 8 commercial facades & Estación Megabús Libertad CL 13-K8
  await setCameraView(page, [535, 8.5, 62], [582, 4.5, 108]);
  await page.screenshot({ path: `${evidenceDir}/04-carrera8-facades.png` });

  await enterEditMode(page);
  if (!(await page.getByTestId("toolbox").isVisible())) {
    await page.getByTestId("toolbox-toggle").click();
  }
  const buildingId = "bld_osm_w1571645188";
  await page.getByTestId("outliner-search").fill(buildingId);
  await page.getByTestId(`outliner-item-${buildingId}`).click();
  const height = page.getByTestId("input-height");
  await expect(height).toHaveValue("9");
  await height.fill("");
  await height.pressSequentially("12");
  await height.press("Enter");
  await expect(height).toHaveValue("12");
  const undo = page.getByTestId("btn-undo");
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(height).toHaveValue("9");

  expect(pageErrors).toEqual([]);
});
