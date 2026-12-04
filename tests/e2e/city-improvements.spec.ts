import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { modelGlb } from "../helpers/modelGlb";
import { enterEditMode } from "./helpers/editMode";

test.describe("walkable plazas and Blender buildings", () => {
  test.setTimeout(120000);

  test("renders the enriched city and walks through Plaza de Bolívar without renderer errors", async ({
    page,
  }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto("/");
    await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60000 });
    await expect(page.getByTestId("world-loading")).toHaveCount(0);
    await page.getByTestId("toolbox-toggle").click();
    await page.getByTestId("place-plaza").click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: info.outputPath("city-plaza.png") });
    await page.getByRole("button", { name: "Caminar", exact: true }).click();
    await expect(page.getByTestId("walk-hint")).toBeVisible();
    await page.waitForTimeout(750);
    await page.screenshot({ path: info.outputPath("city-walk.png") });
    const canvas = (await page.locator("canvas").boundingBox())!;
    await page.mouse.click(canvas.x + canvas.width * 0.6, canvas.y + canvas.height * 0.7);
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(800);
    await page.keyboard.up("KeyW");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "3D libre", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(errors).toEqual([]);
  });

  test("imports, transforms, saves and reloads a self-contained Blender exterior", async ({
    page,
  }, info) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto("/");
    await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60000 });
    await page.getByTestId("toolbox-toggle").click();
    await enterEditMode(page);
    await page
      .getByTestId("model-import-input")
      .setInputFiles({
        name: "Casa.glb",
        mimeType: "model/gltf-binary",
        buffer: Buffer.from(modelGlb()),
      });
    await expect(page.getByTestId("model-import-status")).toContainText("Casa.glb añadido", {
      timeout: 20000,
    });
    await expect(page.getByTestId("model-building-info")).toBeVisible();
    await page.getByTestId("toggle-data-inspector").click();
    const original = JSON.parse((await page.getByTestId("inspector-json").textContent())!);
    expect(original.modelId).toBeTruthy();
    await page.getByTestId("input-height").fill("12");
    await page.getByTestId("input-height").press("Enter");
    await page.getByTestId("input-rotation").fill("30");
    await page.getByTestId("input-rotation").press("Enter");
    await page.waitForTimeout(1200);
    await page.screenshot({ path: info.outputPath("blender-import.png") });
    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("btn-export").click();
    const download = await downloadPromise;
    const saved = JSON.parse(await readFile((await download.path())!, "utf8"));
    expect(saved.models[original.modelId].data).toBe(Buffer.from(modelGlb()).toString("base64"));
    expect(saved.buildings.find((b: { id: string }) => b.id === original.id)).toMatchObject({
      height: 12,
      rotationDeg: 30,
    });
    await page.waitForTimeout(2500);
    await page.reload();
    await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 60000 });
    // The toolbox remembers its open state across reloads.
    if (!(await page.getByTestId("toolbox").isVisible())) {
      await page.getByTestId("toolbox-toggle").click();
    }
    await page.getByTestId("outliner-search").fill("Casa");
    await page.getByTestId(`outliner-item-${original.id}`).click();
    await expect(page.getByTestId("model-building-info")).toBeVisible();
    await expect(page.getByTestId("input-height")).toHaveValue("12");
    await expect(page.getByTestId("input-rotation")).toHaveValue("30");
    expect(errors).toEqual([]);
  });

  test("rejects external model resources without changing the city", async ({ page }) => {
    await page.goto("/?demo");
    await page.getByTestId("toolbox-toggle").click();
    const before = await page.getByTestId("outliner").textContent();
    await page
      .getByTestId("model-import-input")
      .setInputFiles({
        name: "External.glb",
        mimeType: "model/gltf-binary",
        buffer: Buffer.from(modelGlb("https://example.com/mesh.bin")),
      });
    await expect(page.getByTestId("model-import-status")).toContainText("recursos incrustados");
    expect(await page.getByTestId("outliner").textContent()).toBe(before);
  });
});
