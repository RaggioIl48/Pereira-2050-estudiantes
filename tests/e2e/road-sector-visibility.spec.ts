import { expect, test } from "@playwright/test";
import { type Fog, type Mesh, type Vector3 } from "three";

test("camera movement keeps road sectors visible as soon as they enter sight through fog", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/?perf=1&sectors=1");
  await expect(page.getByTestId("attribution")).toBeVisible({ timeout: 90_000 });
  await page.waitForFunction(() => {
    const state = window.__pereiraPerf?.state();
    return Boolean(state?.controls && state.scene.getObjectByName("roads")?.children.length);
  });

  const result = await page.evaluate(async () => {
    const { camera, controls: activeControls, scene } = window.__pereiraPerf!.state();
    const controls = activeControls as unknown as { target: Vector3; update: () => void };
    const cells = scene.getObjectByName("roads")!.children as Mesh[];
    const fogFar = (scene.fog as Fog).far;
    const eye = camera.position.clone();
    const forward = camera.position.clone();
    const violations: string[] = [];
    let hidden = 0;
    let shownAgain = 0;
    const previouslyHidden = new Set<string>();

    controls.target.set(240, 0, 335);
    for (let i = 0; i <= 36; i++) {
      const angle = -0.9 + i * 0.05;
      camera.position.set(240 + 2600 * Math.cos(angle), 1200, 335 + 2600 * Math.sin(angle));
      controls.update();
      await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
      camera.getWorldPosition(eye);
      camera.getWorldDirection(forward);

      for (const cell of cells) {
        if (cell.visible) {
          if (previouslyHidden.delete(cell.name)) shownAgain++;
          continue;
        }
        hidden++;
        previouslyHidden.add(cell.name);
        const bounds = cell.geometry.boundingBox!;
        const depths: number[] = [];
        for (const x of [bounds.min.x, bounds.max.x]) {
          for (const y of [bounds.min.y, bounds.max.y]) {
            for (const z of [bounds.min.z, bounds.max.z]) {
              depths.push((x - eye.x) * forward.x + (y - eye.y) * forward.y + (z - eye.z) * forward.z);
            }
          }
        }
        if (Math.min(...depths) <= fogFar) violations.push(cell.name);
      }
    }
    return { hidden, shownAgain, violations };
  });

  expect(result.hidden).toBeGreaterThan(0);
  expect(result.shownAgain).toBeGreaterThan(0);
  expect(result.violations).toEqual([]);
});
