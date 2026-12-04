import { test, expect, type Page } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import { spotsAroundCentre, type ScreenSpot } from "./helpers/placement";

// The usability demo: a student changes a facade, plants three trees, saves, reloads and finds the work.
// It only uses what a student sees on screen; the stores are read afterwards to prove what the screen shows.
// The older specs start in the advanced mode, so this one starts from an empty storage like a new browser.
test.use({ storageState: { cookies: [], origins: [] } });

const EVIDENCE = process.env.PEREIRA_EVIDENCE_DIR ?? path.resolve(process.cwd(), "docs/evidence/G1/EDITOR-EDUCATIVO");

async function waitForCity(page: Page) {
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 90000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);
}

interface ProjectSummary {
  props: { id: string; elementId: string; position: { x: number; z: number }; rotationDeg: number }[];
  painted: { id: string; materials?: Record<string, string> }[];
  undoSteps: number;
}

async function readProject(page: Page): Promise<ProjectSummary> {
  await page.waitForFunction(() =>
    performance.getEntriesByType("resource").some((r) => r.name.includes("/src/state/projectStore")));
  return page.evaluate(async (): Promise<ProjectSummary> => {
    const url = performance.getEntriesByType("resource").map((r) => r.name)
      .find((u) => u.includes("/src/state/projectStore"))!;
    const { useProjectStore } = await import(/* @vite-ignore */ url);
    const state = useProjectStore.getState();
    return {
      props: state.project.props ?? [],
      painted: state.project.buildings
        .filter((b: { appearance?: unknown }) => b.appearance)
        .map((b: { id: string; appearance: { materials?: Record<string, string> } }) => ({ id: b.id, materials: b.appearance.materials })),
      undoSteps: state.past.length,
    };
  });
}

async function shot(page: Page, name: string) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.screenshot({ path: path.join(EVIDENCE, name) });
}

/** Clicks around the middle of the view until a building the student may change is selected. */
async function chooseEditableBuilding(page: Page, spots: ScreenSpot[]) {
  for (const spot of spots) {
    await page.mouse.click(spot.x, spot.y);
    await page.waitForTimeout(150);
    if (await page.getByTestId("student-facade").count()) return spot;
  }
  throw new Error("No se encontró un edificio que se pueda cambiar");
}

/** Plants trees on free ground: the preview shows a red circle and a reason where it cannot be planted. */
async function plantTrees(page: Page, spots: ScreenSpot[], wanted: number) {
  let planted = (await readProject(page)).props.length;
  const target = planted + wanted;
  let previewShot = false;
  for (const spot of spots) {
    if (planted >= target) break;
    await page.mouse.move(spot.x, spot.y);
    await page.waitForTimeout(140);
    if ((await page.getByTestId("planting-hint").count()) > 0) continue;
    if (!previewShot) {
      await shot(page, "05-vista-previa-arbol.png");
      previewShot = true;
    }
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(250);
    planted = (await readProject(page)).props.length;
  }
  expect(planted).toBe(target);
}

test.describe("Pereira 2050 — editor educativo", () => {
  // Software rendering of 40,000 buildings makes every mouse move slow; the whole tour takes several minutes.
  test.setTimeout(900000);

  test("cambia una fachada, planta tres árboles, guarda y recupera todo tras recargar", async ({ page }) => {
    page.on("dialog", (dialog) => dialog.accept());
    await page.goto("/");
    await waitForCity(page);

    // The student starts in the reference city, looking, with one obvious way in.
    await expect(page.getByTestId("proposal-badge")).toHaveAttribute("data-status", "reference");
    await expect(page.getByTestId("student-edit")).toHaveText("Editar mi propuesta");
    await shot(page, "01-ciudad-de-referencia.png");

    await page.getByTestId("student-places").selectOption("plaza");
    await page.waitForTimeout(3000);
    await page.getByTestId("student-edit").click();
    await expect(page.getByTestId("student-tool-select")).toBeVisible();
    await shot(page, "02-edicion-activa.png");

    // 1. Change the facade of a building.
    const spots = await spotsAroundCentre(page);
    await chooseEditableBuilding(page, spots);
    await shot(page, "03-edificio-elegido.png");
    await page.locator("[data-testid=student-facade] [data-material='Brick_9e4934']").click();
    await expect(page.getByTestId("student-facade")).toContainText("Ahora: Ladrillo");
    await page.getByTestId("student-look-close").click();
    await page.waitForTimeout(2500);
    await shot(page, "04-fachada-cambiada.png");
    const painted = (await readProject(page)).painted;
    expect(painted).toHaveLength(1);
    expect(painted[0].materials?.facade).toBe("Brick_9e4934");

    // 2. Plant three trees.
    await page.getByTestId("student-tool-plant").click();
    await expect(page.getByTestId("student-tree-card")).toBeVisible();
    await page.getByTestId("student-tree-arbol-guayacan-rosado").click();
    await expect(page.getByTestId("student-tree-arbol-guayacan-rosado")).toHaveAttribute("aria-pressed", "true");
    await plantTrees(page, await spotsAroundCentre(page), 3);
    await shot(page, "06-tres-arboles.png");
    const afterPlanting = await readProject(page);
    expect(afterPlanting.props).toHaveLength(3);
    expect(new Set(afterPlanting.props.map((p) => `${p.position.x},${p.position.z}`)).size).toBe(3);
    expect(afterPlanting.props.every((p) => p.elementId === "arbol-guayacan-rosado")).toBe(true);

    // Deshacer takes back the last tree and Rehacer plants it again.
    await page.getByTestId("student-undo").click();
    expect((await readProject(page)).props).toHaveLength(2);
    await page.getByTestId("student-redo").click();
    expect((await readProject(page)).props).toHaveLength(3);

    // 3. Save the proposal and find everything after reloading.
    await page.getByTestId("student-save").click();
    await expect(page.getByTestId("student-save-status")).toContainText("Propuesta guardada");
    await expect(page.getByTestId("proposal-badge")).toHaveAttribute("data-status", "proposal");
    await shot(page, "07-propuesta-guardada.png");

    // Compare at the same camera pose and check that the reference retains its original trees.
    await page.getByTestId("student-edit").click();
    await page.getByTestId("compare-reference").click();
    await expect(page.getByTestId("compare-reference")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("view-banner")).toContainText("ANTES");
    expect((await readProject(page)).props).toHaveLength(0);
    await shot(page, "07a-comparacion-antes.png");
    await page.getByTestId("compare-proposal").click();
    await expect(page.getByTestId("compare-proposal")).toHaveAttribute("aria-pressed", "true");
    expect((await readProject(page)).props).toEqual(afterPlanting.props);
    await shot(page, "07b-comparacion-despues.png");

    await page.reload();
    await waitForCity(page);
    await expect(page.getByTestId("proposal-badge")).toHaveAttribute("data-status", "proposal");
    await expect(page.getByTestId("proposal-badge")).toContainText("Mi propuesta para Pereira 2050");
    const reloaded = await readProject(page);
    expect(reloaded.props).toEqual(afterPlanting.props);
    expect(reloaded.painted).toEqual(painted);
    await page.getByTestId("student-places").selectOption("plaza");
    await page.waitForTimeout(3000);
    await shot(page, "08-propuesta-recuperada.png");

    // The reference city is never lost: one button brings it back.
    await page.getByText("Más opciones").click();
    await Promise.all([page.waitForEvent("load"), page.getByTestId("student-reset").click()]);
    await waitForCity(page);
    await expect(page.getByTestId("proposal-badge")).toHaveAttribute("data-status", "reference");
    const restored = await readProject(page);
    expect(restored.props).toHaveLength(0);
    expect(restored.painted).toHaveLength(0);
    await shot(page, "09-ciudad-de-referencia-recuperada.png");
  });

  test("el modo avanzado sigue disponible y se puede volver al sencillo", async ({ page }) => {
    await page.goto("/");
    await waitForCity(page);
    await expect(page.getByTestId("toolbox-toggle")).toHaveCount(0);
    await page.getByText("Más opciones").click();
    await page.getByTestId("student-advanced").click();
    await expect(page.getByTestId("student-toolbar")).toHaveCount(0);
    await page.getByTestId("toolbox-toggle").click();
    await expect(page.getByTestId("toolbox")).toBeVisible();
    await shot(page, "10-modo-avanzado.png");
    await page.getByTestId("btn-simple-mode").click();
    await expect(page.getByTestId("student-toolbar")).toBeVisible();
  });
});
