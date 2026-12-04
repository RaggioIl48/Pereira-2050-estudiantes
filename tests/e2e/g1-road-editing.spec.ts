import { test, expect, type Page } from "@playwright/test";
import { enterEditMode } from "./helpers/editMode";

async function click(page: Page, x: number, y: number) {
  await page.mouse.move(x, y);
  await page.waitForTimeout(120);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForTimeout(150);
}

test.describe("Edición de carreteras, deshacer y capas (G1-T11)", () => {
  test.setTimeout(240000);

  test("trazar carretera, editar anchura a 12 en panel, deshacer con btn-undo a 8, apagar capa y verificar no selección", async ({ page }) => {
    await page.goto("/?demo");
    await page.waitForSelector("canvas");
    await page.waitForTimeout(1200);
    await enterEditMode(page);

    const box = (await page.locator("canvas").boundingBox())!;
    const at = (fx: number, fy: number) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });

    // 1. Trazar una carretera
    await page.keyboard.press("3");
    await expect(page.getByTestId("tool-hint")).toContainText("Carretera");
    const a = at(0.62, 0.78);
    const b = at(0.85, 0.78);
    await click(page, a.x, a.y);
    await click(page, b.x, b.y);
    await page.keyboard.press("Enter");

    // 2. Seleccionarla y cambiar su anchura a 12 desde el panel
    await page.keyboard.press("1");
    const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    await click(page, midpoint.x, midpoint.y);
    await expect(page.getByTestId("road-summary")).toBeVisible();

    // Captura g1-panel-carretera.png
    await page.screenshot({ path: test.info().outputPath("g1-panel-carretera.png") });

    const widthInput = page.getByTestId("road-width");
    await expect(widthInput).toHaveValue("8");
    await widthInput.fill("");
    await widthInput.pressSequentially("12");
    await widthInput.press("Enter");
    await expect(widthInput).toHaveValue("12");

    // 3. btn-undo vuelve a 8
    const toggle = page.getByTestId("toolbox-toggle");
    if ((await page.getByTestId("toolbox").count()) === 0) {
      await toggle.click();
    }
    const undoBtn = page.getByTestId("btn-undo");
    await undoBtn.click();
    await expect(widthInput).toHaveValue("8");

    // 4. Apagar la capa Carreteras
    const layerRoads = page.getByTestId("layer-roads");
    await layerRoads.uncheck();
    await expect(layerRoads).not.toBeChecked();

    // Deselect first by pressing Escape or clicking outside
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("road-summary")).toHaveCount(0);

    // 5. Un clic donde estaba la vía ya no la selecciona
    await click(page, midpoint.x, midpoint.y);
    await expect(page.getByTestId("road-summary")).toHaveCount(0);
  });

  test("seleccionar nodo de carretera, editar coordenada X/Z en el inspector y deshacer con btn-undo", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));


    await page.goto("/?demo");
    await page.waitForSelector("canvas");
    await page.waitForTimeout(1200);
    await enterEditMode(page);

    const box = (await page.locator("canvas").boundingBox())!;
    const at = (fx: number, fy: number) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });

    // 1. Trazar una carretera con dos puntos
    await page.keyboard.press("3");
    await expect(page.getByTestId("tool-hint")).toContainText("Carretera");
    const a = at(0.62, 0.78);
    const b = at(0.85, 0.78);
    await click(page, a.x, a.y);
    await click(page, b.x, b.y);
    await page.keyboard.press("Enter");

    // 2. Con la herramienta Seleccionar (1), hacer clic en la carretera para seleccionarla
    await page.keyboard.press("1");
    const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    await click(page, midpoint.x, midpoint.y);
    await expect(page.getByTestId("road-summary")).toBeVisible();

    // 3. Hacer clic en el nodo b (segundo nodo)
    await click(page, b.x, b.y);
    await expect(page.getByTestId("road-node-editor")).toBeVisible();
    await expect(page.getByTestId("road-node-id")).toBeVisible();
    await expect(page.getByTestId("road-node-order")).toHaveText("2 / 2");

    const xInput = page.getByTestId("road-node-x");
    const zInput = page.getByTestId("road-node-z");
    await expect(xInput).toBeVisible();
    await expect(zInput).toBeVisible();

    const originalX = await xInput.inputValue();
    const nextX = String(Math.round(Number(originalX)) + 30);

    // 4. Captura g1-editor-nodo-vial.png
    await page.screenshot({ path: test.info().outputPath("g1-editor-nodo-vial.png") });

    // 5. Editar coordenada X
    await xInput.fill("");
    await xInput.pressSequentially(nextX);
    await xInput.press("Enter");
    await expect(xInput).toHaveValue(nextX);

    // 6. Deshacer con btn-undo
    const toggle = page.getByTestId("toolbox-toggle");
    if ((await page.getByTestId("toolbox").count()) === 0) {
      await toggle.click();
    }
    const undoBtn = page.getByTestId("btn-undo");
    await undoBtn.click();
    await expect(xInput).toHaveValue(originalX);

    expect(errors).toEqual([]);
  });
});
