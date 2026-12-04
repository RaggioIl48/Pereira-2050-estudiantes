import { test, expect, type Page } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";
import { enterEditMode } from "./helpers/editMode";

const EVIDENCE = process.env.PEREIRA_EVIDENCE_DIR ?? path.resolve(process.cwd(), "docs/evidence/G1");

async function waitForCity(page: Page) {
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);
  await enterEditMode(page);
}

async function openToolbox(page: Page) {
  const toolbox = page.getByTestId("toolbox");
  if ((await toolbox.count()) === 0) {
    await page.getByTestId("toolbox-toggle").click();
    await expect(toolbox).toBeVisible();
  }
}

test.describe("Pereira 3D — G1-T10 Persistencia y Autoguardado (ciudad real)", () => {
  test.setTimeout(240000);

  test("edita una altura, exporta, autoguarda a los 2.5s, recarga conservando cambios, restaura y reimporta", async ({
    page,
  }) => {
    fs.mkdirSync(EVIDENCE, { recursive: true });

    // Handle confirms automatically
    page.on("dialog", (dialog) => dialog.accept());

    // 1. Cargar ciudad real
    await page.goto("/");
    await waitForCity(page);
    await openToolbox(page);

    // 2. Buscar y seleccionar edificio real (Catedral de la Pobreza)
    await page.getByTestId("outliner-search").fill("Pobreza");
    const item = page.getByTestId("outliner-item-bld_osm_w384169521");
    await item.click();
    await expect(page.getByTestId("properties-panel")).toBeVisible();

    // 3. Editar altura a 35 m
    const heightInput = page.getByTestId("input-height");
    await heightInput.fill("");
    await heightInput.pressSequentially("35");
    await heightInput.press("Enter");
    await expect(heightInput).toHaveValue("35");

    // 4. Exportar proyecto y esperar descarga
    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("btn-export").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^pereira3d-.*-\d{4}-\d{2}-\d{2}\.json$/);

    // Outside the source tree: the dev server watches the repo and crashes on a large file being written.
    const tempExportPath = test.info().outputPath("test-exported-pereira.json");
    await download.saveAs(tempExportPath);
    expect(fs.existsSync(tempExportPath)).toBe(true);

    // 5. Esperar 2.5s para que se active el autoguardado debounced (2s)
    await page.waitForTimeout(2500);

    // 6. Recargar y verificar que el autoguardado conservó la edición
    await page.reload();
    await waitForCity(page);
    await openToolbox(page);

    await page.getByTestId("outliner-search").fill("Pobreza");
    await page.getByTestId("outliner-item-bld_osm_w384169521").click();
    await expect(page.getByTestId("properties-panel")).toBeVisible();
    await expect(page.getByTestId("input-height")).toHaveValue("35");

    // Tomar captura de evidencia de autoguardado cargado
    await page.screenshot({ path: path.join(EVIDENCE, "g1-t10-autosave.png") });

    // 7. Restaurar ciudad original
    // Wait for the application's reload after clearing IndexedDB.
    await Promise.all([page.waitForEvent("load"), page.getByTestId("btn-restore").click()]);
    await waitForCity(page);
    await openToolbox(page);

    await page.getByTestId("outliner-search").fill("Pobreza");
    await page.getByTestId("outliner-item-bld_osm_w384169521").click();
    await expect(page.getByTestId("properties-panel")).toBeVisible();
    // La catedral en el dataset original tiene 25 m
    await expect(page.getByTestId("input-height")).toHaveValue("25");

    // 8. Importar el archivo previamente exportado
    const fileChooserPromise = page.waitForEvent("filechooser");
    await page.getByTestId("btn-import").click();
    const fileChooser = await fileChooserPromise;
    await fileChooser.setFiles(tempExportPath);

    // Verificar que vuelve a tener 35 m
    await page.getByTestId("outliner-search").fill("Pobreza");
    await page.getByTestId("outliner-item-bld_osm_w384169521").click();
    await expect(page.getByTestId("properties-panel")).toBeVisible();
    await expect(page.getByTestId("input-height")).toHaveValue("35");

    // Limpiar archivo temporal de prueba si es necesario
    if (fs.existsSync(tempExportPath)) {
      fs.unlinkSync(tempExportPath);
    }
  });
});
