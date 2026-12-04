import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

const catalog = JSON.parse(readFileSync("public/models/urban-elements/catalog.json", "utf8")) as {
  elements: { id: string }[];
};

test("shows all 23 Gemini urban models in the existing test views", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  await page.goto("/?quality=low");

  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 90_000 });
  await page.getByTestId("toolbox-toggle").click();
  const preview = page.getByRole("button", { name: "Elementos urbanos de prueba" });
  await expect(preview).toBeVisible({ timeout: 5_000 });
  await preview.click();
  await expect(preview).toHaveAttribute("aria-pressed", "true");

  const loaded = () => page.evaluate(async () => {
    const fiberUrl = performance.getEntriesByType("resource").find(
      ({ name }) => name.includes("/@react-three_fiber.js")
    )!.name;
    const { _roots } = await import(/* @vite-ignore */ fiberUrl);
    const { scene } = _roots.get(document.querySelector("canvas")).store.getState();
    const models = scene.getObjectByName("urban-elements-preview");
    const ids: string[] = [];
    let texturedStop = false;
    for (const model of models?.children ?? []) {
      if (!model.name) continue;
      let hasMesh = false;
      model.traverse((child: { isMesh?: boolean; material?: { map?: unknown; emissiveMap?: unknown } }) => {
        if (!child.isMesh) return;
        hasMesh = true;
        if (model.name === "senal-pare-octagonal" && (child.material?.map || child.material?.emissiveMap)) {
          texturedStop = true;
        }
      });
      if (hasMesh) ids.push(model.name);
    }
    return { ids: ids.sort(), texturedStop };
  });

  expect(catalog.elements).toHaveLength(23);
  await expect.poll(loaded, { timeout: 90_000 }).toEqual({
    ids: catalog.elements.map(({ id }) => id).sort(),
    texturedStop: true,
  });
  await page.screenshot({ path: testInfo.outputPath("elementos-urbanos.png"), timeout: 60_000 });

  const vehicles = page.getByRole("button", { name: "Ver vehículos de prueba" });
  await vehicles.click();
  await expect(vehicles).toHaveAttribute("aria-pressed", "true");
  await expect(preview).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("vehicle-preview-presentation")).toBeVisible();
});
