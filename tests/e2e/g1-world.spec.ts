import { test, expect, type Page } from "@playwright/test";
import * as fs from "fs";
import { placeOneBuilding, spotsAroundCentre } from "./helpers/placement";
import * as path from "path";
import { enterEditMode } from "./helpers/editMode";

const EVIDENCE = path.resolve(process.cwd(), "docs/evidence/G1");

async function waitForCity(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60000 });
  await expect(page.getByTestId("world-loading")).toHaveCount(0);
  await enterEditMode(page);
}

async function openToolbox(page: Page) {
  await page.getByTestId("toolbox-toggle").click();
  await expect(page.getByTestId("toolbox")).toBeVisible();
}

async function showInspector(page: Page) {
  await page.getByTestId("toggle-data-inspector").click();
  await expect(page.getByTestId("data-inspector")).toBeVisible();
}

test.describe("Pereira 3D — prototipo sobre datos reales", () => {
  test.setTimeout(240000);

  test("carga la ciudad, navega por vistas y lugares sin errores", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(String(e)));
    fs.mkdirSync(EVIDENCE, { recursive: true });

    await waitForCity(page);
    await openToolbox(page);
    await expect(page.getByTestId("outliner")).toContainText(/Elementos \(2\d{4}\)/);
    await page.waitForTimeout(3000);

    const bench = await page.evaluate(() => {
      return new Promise<{ totalMs: number; avgMsPerFrame: number; fps: number }>((resolve) => {
        let count = 0;
        const start = performance.now();
        function step() {
          count++;
          if (count >= 120) {
            const total = performance.now() - start;
            const avg = total / 120;
            resolve({ totalMs: Math.round(total), avgMsPerFrame: +(avg.toFixed(2)), fps: +((1000 / avg).toFixed(1)) });
          } else {
            requestAnimationFrame(step);
          }
        }
        requestAnimationFrame(step);
      });
    });
    console.log("BENCHMARK_FRAMETIME:", JSON.stringify(bench));

    await page.screenshot({ path: path.join(EVIDENCE, "orbita.png") });
    await page.screenshot({ path: path.join(EVIDENCE, "orbita-despues.png") });

    await page.getByTestId("place-viaducto").click();
    await page.waitForTimeout(5000);
    await page.screenshot({ path: path.join(EVIDENCE, "viaducto.png") });
    await page.screenshot({ path: path.join(EVIDENCE, "viaducto-despues.png") });

    await page.getByRole("button", { name: "Cenital" }).click();
    await expect(page.getByRole("button", { name: "Cenital" })).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(EVIDENCE, "cenital.png") });

    await page.getByTestId("place-plaza").click();
    await page.getByRole("button", { name: "Caminar" }).click();
    await expect(page.getByTestId("walk-hint")).toBeVisible();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(EVIDENCE, "caminar-plaza.png") });
    await page.screenshot({ path: path.join(EVIDENCE, "caminar-plaza-despues.png") });

    const box = (await page.locator("canvas").boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.72);
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(1500);
    await page.keyboard.up("KeyW");
    await page.screenshot({ path: path.join(EVIDENCE, "caminar-avanzando.png") });

    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "3D libre" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("walk-hint")).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test("encuentra un edificio real, lo edita, lo duplica y lo elimina", async ({ page }) => {
    await waitForCity(page);
    await openToolbox(page);
    await page.getByTestId("outliner-search").fill("Pobreza");
    const item = page.getByTestId("outliner-item-bld_osm_w384169521");
    await item.click();
    await expect(page.getByTestId("height-estimated")).toBeVisible();
    await showInspector(page);

    const json = async () => JSON.parse((await page.getByTestId("inspector-json").textContent()) ?? "{}");
    expect((await json()).label).toBe("Nuestra Señora de la Pobreza");

    const height = page.getByTestId("input-height");
    await height.fill("");
    await height.pressSequentially("31");
    await height.press("Enter");
    expect((await json()).height).toBe(31);

    await page.getByTestId("btn-duplicate").click();
    const copy = await json();
    expect(copy.id).not.toBe("bld_osm_w384169521");
    expect(copy.label).toContain("(copia)");

    await page.getByTestId("btn-delete").click();
    await expect(page.getByTestId("inspector-json")).toHaveCount(0);
  });

  test("crea un edificio con un clic en el terreno", async ({ page }) => {
    await waitForCity(page);
    await openToolbox(page);
    await page.getByRole("button", { name: /2 · Edificio/ }).click();
    await page.getByTestId("new-building-type").selectOption("comercial");
    const initialCount = Number(((await page.getByTestId("outliner").textContent()) ?? "").match(/Elementos \((\d+)\)/)![1]);
    // The first frames of the city take a moment to build; a click before them has nothing to hit.
    await page.waitForTimeout(3000);
    await placeOneBuilding(page, await spotsAroundCentre(page));
    await expect(page.getByTestId("outliner")).toContainText(`Elementos (${initialCount + 1})`, { timeout: 15000 });
    // Principle P9: the tool stays active and the new building is not selected.
    await expect(page.getByTestId("tool-hint")).toContainText("Edificio");
    await expect(page.getByTestId("properties-panel")).toHaveCount(0);
    await page.keyboard.press("1");
    await page.getByTestId("outliner-search").fill("");
    await expect(page.getByRole("button", { name: /Seleccionar/, exact: false }).first()).toHaveAttribute("aria-pressed", "true");
  });
});
