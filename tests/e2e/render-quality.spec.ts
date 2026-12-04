import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });

test("balanced uses DPR 1.25 and reuses its postprocessing targets across camera modes", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/?quality=balanced&perf=1");
  await page.getByTestId("attribution").waitFor({ timeout: 120_000 });
  await page.waitForFunction(() => window.__pereiraPerf?.state().controls);
  const initial = await page.evaluate(() => {
    const { gl } = window.__pereiraPerf!.state();
    return { ratio: gl.getPixelRatio(), width: gl.domElement.width, cssWidth: gl.domElement.clientWidth };
  });
  expect(initial.ratio).toBe(1.25);
  expect(initial.width).toBe(Math.floor(initial.cssWidth * 1.25));

  const targets = await page.evaluate(async () => {
    const probe = window.__pereiraPerf!;
    const { gl, scene } = probe.state();
    const targetIds = new Set<string>();
    const original = gl.render;
    gl.render = (object, camera) => {
      const target = gl.getRenderTarget();
      if (object === scene && target) targetIds.add(target.texture.uuid);
      original.call(gl, object, camera);
    };
    try {
      for (const mode of ["orbit", "top", "orbit", "top", "orbit"] as const) {
        probe.stores.editor.getState().setViewMode(mode);
        for (let i = 0; i < 10; i++) {
          await new Promise<void>((done) => requestAnimationFrame(() => done()));
        }
        if (probe.state().camera.type !== (mode === "top" ? "OrthographicCamera" : "PerspectiveCamera")) {
          throw new Error(`Camera did not switch to ${mode}`);
        }
      }
      return [...targetIds];
    } finally {
      gl.render = original;
    }
  });
  expect(targets.length).toBeGreaterThan(0);
  expect(targets.length).toBeLessThanOrEqual(2);
});
