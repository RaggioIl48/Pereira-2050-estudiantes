import { test, expect } from "@playwright/test";

test.describe("Pereira 3D — Tarea 1 E2E", () => {
  test.setTimeout(120000);

  test("carga la app sin errores en consola y renderiza el canvas", async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/?demo");
    await page.getByTestId("toolbox-toggle").click();
    // The app opens in view mode; these tests edit through the real "Editar" button.
    await page.getByTestId("btn-edit-mode").click();

    // Canvas must be rendered
    const canvas = page.locator("canvas");
    await expect(canvas).toBeVisible();

    // Header and disclaimer
    await expect(page.locator(".app-title")).toHaveText("Pereira 3D");
    await expect(page.locator(".header-disclaimer")).toBeVisible();

    // Outliner shows 3 buildings
    const outlinerItems = page.locator(".outliner-item");
    await expect(outlinerItems).toHaveCount(3);

    // No critical console errors
    expect(consoleErrors).toEqual([]);
  });

  test("seleccionar edificio desde Outliner, cambiar altura y verificar DataInspector", async ({
    page,
  }) => {
    await page.goto("/?demo");
    await page.getByTestId("toolbox-toggle").click();
    // The app opens in view mode; these tests edit through the real "Editar" button.
    await page.getByTestId("btn-edit-mode").click();

    // Click on the first building in Outliner
    const firstItem = page.locator(".outliner-item").first();
    await firstItem.click();
    await page.getByTestId("toggle-data-inspector").click();

    // Verify properties panel is populated
    const heightInput = page.getByTestId("input-height");
    await expect(heightInput).toBeVisible();

    // Change height to 45 with Enter
    await heightInput.fill("45");
    await heightInput.press("Enter");

    // Verify live update in DataInspector
    const jsonView = page.getByTestId("inspector-json");
    await expect(jsonView).toContainText('"height": 45');

    // Deselect by pressing Escape with clean field
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("properties-panel")).toHaveCount(0);
  });

  test("anchura con tecleo inválido: teclear 500 y Enter no modifica DataInspector, Tab restaura", async ({
    page,
  }) => {
    await page.goto("/?demo");
    await page.getByTestId("toolbox-toggle").click();
    // The app opens in view mode; these tests edit through the real "Editar" button.
    await page.getByTestId("btn-edit-mode").click();

    const firstItem = page.locator(".outliner-item").first();
    await firstItem.click();
    await page.getByTestId("toggle-data-inspector").click();

    const widthInput = page.getByTestId("input-width");
    await widthInput.click();
    await widthInput.fill("");
    await widthInput.pressSequentially("500", { delay: 50 });
    await widthInput.press("Enter");

    // DataInspector still shows initial width 26
    const jsonView = page.getByTestId("inspector-json");
    await expect(jsonView).toContainText('"width": 26');

    // Error is visible
    const error = page.getByTestId("error-width");
    await expect(error).toBeVisible();

    // Tab blurs the field, restoring value to 26 and clearing error
    await page.keyboard.press("Tab");
    await expect(widthInput).toHaveValue("26");
    await expect(error).not.toBeVisible();
  });

  test("rotación negativa: teclear -15 y Enter actualiza inspector a 345", async ({
    page,
  }) => {
    await page.goto("/?demo");
    await page.getByTestId("toolbox-toggle").click();
    // The app opens in view mode; these tests edit through the real "Editar" button.
    await page.getByTestId("btn-edit-mode").click();

    const firstItem = page.locator(".outliner-item").first();
    await firstItem.click();
    await page.getByTestId("toggle-data-inspector").click();

    const rotInput = page.getByTestId("input-rotation");
    await rotInput.click();
    await rotInput.fill("");
    await rotInput.pressSequentially("-15", { delay: 50 });
    await rotInput.press("Enter");

    const jsonView = page.getByTestId("inspector-json");
    await expect(jsonView).toContainText('"rotationDeg": 345');
    await expect(rotInput).toHaveValue("345");
  });
});
