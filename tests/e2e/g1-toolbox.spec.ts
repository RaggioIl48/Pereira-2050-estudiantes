import { test, expect } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

test.describe("Pereira 3D — G1-T8 Toolbox E2E", () => {
  test.setTimeout(120000);

  test("carga sin console.error, muestra la Toolbox y permite interactuar con los grupos", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/?demo");

    // 1. App title and header
    await expect(page.locator(".app-title")).toHaveText("Pereira 3D");
    await expect(page.locator(".app-badge")).toHaveCount(0);

    // 2. Toolbox visibility (closed by default; open it first)
    const toolbox = page.getByTestId("toolbox");
    await expect(toolbox).toHaveCount(0);
    await page.getByTestId("toolbox-toggle").click();
    await expect(toolbox).toBeVisible();

    // 3. Verify all 4 groups exist
    const herramientasBtn = toolbox.getByRole("button", { name: /Herramientas/i });
    const vistasBtn = toolbox.getByRole("button", { name: /Vistas/i });
    const objetosBtn = toolbox.getByRole("button", { name: /Objetos/i });
    const archivoBtn = toolbox.getByRole("button", { name: /Archivo/i });

    await expect(herramientasBtn).toBeVisible();
    await expect(vistasBtn).toBeVisible();
    await expect(objetosBtn).toBeVisible();
    await expect(archivoBtn).toBeVisible();

    // 4. Verify 3D libre has aria-pressed="true"
    const free3dBtn = page.getByRole("button", { name: /3D libre/i });
    await expect(free3dBtn).toHaveAttribute("aria-pressed", "true");

    // 5. The app opens in view mode: the editing tools appear after "Editar".
    await expect(page.getByRole("button", { name: /Carretera/i })).toHaveCount(0);
    await page.getByTestId("btn-edit-mode").click();
    await expect(page.getByTestId("btn-edit-mode")).toHaveAttribute("aria-pressed", "true");
    const roadBtn = page.getByRole("button", { name: /Carretera/i });
    await expect(roadBtn).toBeEnabled();
    await roadBtn.click();
    await expect(roadBtn).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: /Seleccionar/ }).first().click();

    await expect(toolbox.getByRole("button", { name: /Cenital/i })).toBeEnabled();
    await expect(toolbox.getByRole("button", { name: /Caminar/i })).toBeEnabled();

    const exportBtn = page.getByRole("button", { name: /Exportar/i });
    await expect(exportBtn).toBeEnabled();

    // 6. Test folding/unfolding groups
    await herramientasBtn.click();
    await expect(herramientasBtn).toHaveAttribute("aria-expanded", "false");
    await herramientasBtn.click();
    await expect(herramientasBtn).toHaveAttribute("aria-expanded", "true");

    // 7. Verify Outliner selection works within Toolbox
    const firstBuildingItem = page.locator(".outliner-item").first();
    await expect(firstBuildingItem).toBeVisible();
    await firstBuildingItem.click();

    // Property panel should be open
    await expect(page.getByTestId("properties-panel")).toBeVisible();

    // 8. Capture evidence screenshot
    const evidenceDir = process.env.PEREIRA_EVIDENCE_DIR ?? path.resolve(process.cwd(), "docs/evidence/G1");
    if (!fs.existsSync(evidenceDir)) {
      fs.mkdirSync(evidenceDir, { recursive: true });
    }
    await page.screenshot({ path: path.join(evidenceDir, "g1-t8-toolbox.png") });

    // 9. Zero console errors
    expect(consoleErrors).toEqual([]);
  });

  test("con la caja cerrada y sin selección, el lienzo ocupa al menos el 95 % del ancho (ciudad real)", async ({
    page,
  }) => {
    test.setTimeout(240000);
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (e) => consoleErrors.push(String(e)));
    await page.setViewportSize({ width: 1280, height: 720 });

    await page.goto("/");
    await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60000 });
    await expect(page.getByTestId("world-loading")).toHaveCount(0);

    await expect(page.getByTestId("toolbox")).toHaveCount(0);
    await expect(page.getByTestId("properties-panel")).toHaveCount(0);
    await expect(page.getByTestId("data-inspector")).toHaveCount(0);
    const header = (await page.locator("header.app-header").boundingBox())!;
    expect(header.height).toBeLessThanOrEqual(40);
    const canvas = (await page.locator("canvas").boundingBox())!;
    expect(canvas.width).toBeGreaterThanOrEqual(1280 * 0.95);

    const evidenceDir = path.resolve(process.cwd(), "docs/evidence/G1");
    fs.mkdirSync(evidenceDir, { recursive: true });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(evidenceDir, "g1-layout-cerrado.png") });

    await page.getByTestId("toolbox-toggle").click();
    await expect(page.getByTestId("toolbox")).toBeVisible();
    await page.getByTestId("outliner-search").fill("Pobreza");
    await page.getByTestId("outliner-item-bld_osm_w384169521").click();
    await expect(page.getByTestId("properties-panel")).toBeVisible();
    await page.getByTestId("toggle-data-inspector").click();
    await expect(page.getByTestId("inspector-json")).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(evidenceDir, "g1-layout-abierto.png") });

    expect(consoleErrors).toEqual([]);
  });
});
