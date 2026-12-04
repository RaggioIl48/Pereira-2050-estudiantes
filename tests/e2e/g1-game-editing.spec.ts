import { test, expect, type Page } from "@playwright/test";
import path from "path";
import fs from "fs";
import { placeOneBuilding, readBuildingCount, spotsAroundCentre, type ScreenSpot } from "./helpers/placement";
import { enterEditMode } from "./helpers/editMode";

const EVIDENCE = path.resolve("docs/evidence/G1");

async function waitForCity(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 60000 });
  await enterEditMode(page);
}

async function openToolbox(page: Page) {
  const toggle = page.getByTestId("toolbox-toggle");
  if (await toggle.isVisible()) {
    const expanded = await toggle.getAttribute("aria-expanded");
    if (expanded !== "true") {
      await toggle.click();
      await expect(page.getByTestId("toolbox")).toBeVisible();
    }
  }
}

test.describe("Pereira 3D — G1-T16 Edición tipo juego (ciudad real)", () => {
  test.setTimeout(240000);

  test.beforeAll(() => {
    fs.mkdirSync(EVIDENCE, { recursive: true });
  });

  test("colocar 3 edificios seguidos, rotación con R, demoler y capturas de evidencia", async ({ page }) => {
    await waitForCity(page);
    await openToolbox(page);

    const initialCount = await readBuildingCount(page);
    expect(initialCount).toBeGreaterThan(20000);

    await page.getByTestId("place-plaza").click();
    await page.waitForTimeout(5000);

    const box = (await page.locator("canvas").boundingBox())!;
    const spots = await spotsAroundCentre(page);

    await page.keyboard.press("2");
    await expect(page.getByTestId("tool-hint")).toContainText("Edificio");
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.45);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(EVIDENCE, "g1-fantasma-verde.png") });

    const placed: ScreenSpot[] = [];
    for (let i = 0; i < 3; i++) {
      if (i === 1) {
        await page.keyboard.press("r");
        await page.keyboard.press("r");
      }
      placed.push(await placeOneBuilding(page, spots, placed));
      // Principle P9: the tool stays active and the new building is not selected.
      await expect(page.getByTestId("tool-hint")).toContainText("Edificio");
      await expect(page.getByTestId("properties-panel")).toHaveCount(0);
    }
    await expect(page.getByTestId("outliner")).toContainText(`Elementos (${initialCount + 3})`);

    // A click on a taken spot is rejected with the red ghost.
    await page.mouse.move(placed[0].x, placed[0].y);
    await page.waitForTimeout(500);
    await expect(page.getByTestId("ghost-overlap-hint")).toContainText("Hay un edificio aquí");
    await page.screenshot({ path: path.join(EVIDENCE, "g1-fantasma-rojo.png") });
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(300);
    expect(await readBuildingCount(page)).toBe(initialCount + 3);

    await page.keyboard.press("1");
    await expect(page.getByTestId("tool-hint")).toHaveCount(0);

    await page.keyboard.press("4");
    await expect(page.getByTestId("tool-hint")).toContainText("Demoler");
    const last = placed[2];
    await page.mouse.move(last.x, last.y);
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(EVIDENCE, "g1-demoler.png") });
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId("outliner")).toContainText(`Elementos (${initialCount + 2})`);
  });
});
