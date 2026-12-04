import { test, expect, type Page } from "@playwright/test";
import * as fs from "fs";
import * as path from "path";

const EVIDENCE_DIR = path.resolve(process.cwd(), "docs/evidence/G1/AG-GRAFICA-MOVILIDAD-1");

async function installWebGLCounters(page: Page) {
  await page.addInitScript(() => {
    const win = window as unknown as {
      __webglFrameStats?: { calls: number; triangles: number; lastCalls: number; lastTriangles: number };
    };
    win.__webglFrameStats = { calls: 0, triangles: 0, lastCalls: 0, lastTriangles: 0 };

    const patchProto = (proto: WebGLRenderingContext | WebGL2RenderingContext | undefined) => {
      if (!proto) return;
      const origDrawElements = proto.drawElements;
      proto.drawElements = function (mode: number, count: number, type: number, offset: number) {
        if (win.__webglFrameStats) {
          win.__webglFrameStats.calls += 1;
          if (mode === 4) win.__webglFrameStats.triangles += Math.floor(count / 3);
        }
        return origDrawElements.call(this, mode, count, type, offset);
      };
      const origDrawArrays = proto.drawArrays;
      proto.drawArrays = function (mode: number, first: number, count: number) {
        if (win.__webglFrameStats) {
          win.__webglFrameStats.calls += 1;
          if (mode === 4) win.__webglFrameStats.triangles += Math.floor(count / 3);
        }
        return origDrawArrays.call(this, mode, first, count);
      };
      if ("drawElementsInstanced" in proto) {
        const origInst = proto.drawElementsInstanced;
        proto.drawElementsInstanced = function (
          mode: number,
          count: number,
          type: number,
          offset: number,
          instanceCount: number
        ) {
          if (win.__webglFrameStats) {
            win.__webglFrameStats.calls += 1;
            if (mode === 4) win.__webglFrameStats.triangles += Math.floor(count / 3) * instanceCount;
          }
          return origInst.call(this, mode, count, type, offset, instanceCount);
        };
      }
    };

    patchProto(window.WebGLRenderingContext?.prototype);
    patchProto(window.WebGL2RenderingContext?.prototype);
  });
}

async function measurePerformance(page: Page, warmupFrames = 30, sampleFrames = 90) {
  return await page.evaluate(
    async ({ warmup, count }) => {
      const win = window as unknown as {
        __webglFrameStats?: { calls: number; triangles: number };
      };
      const times: number[] = [];
      const callsPerFrame: number[] = [];
      const trisPerFrame: number[] = [];

      return new Promise<{ median: number; p95: number; drawCalls: number; triangles: number }>((resolve) => {
        let last = performance.now();
        let frameIndex = 0;

        function step(now: number) {
          const dt = now - last;
          last = now;
          const calls = win.__webglFrameStats?.calls ?? 0;
          const tris = win.__webglFrameStats?.triangles ?? 0;
          if (win.__webglFrameStats) {
            win.__webglFrameStats.calls = 0;
            win.__webglFrameStats.triangles = 0;
          }

          if (frameIndex >= warmup) {
            times.push(dt);
            if (calls > 0) callsPerFrame.push(calls);
            if (tris > 0) trisPerFrame.push(tris);
          }

          frameIndex++;
          if (frameIndex < warmup + count) {
            requestAnimationFrame(step);
          } else {
            times.sort((a, b) => a - b);
            callsPerFrame.sort((a, b) => a - b);
            trisPerFrame.sort((a, b) => a - b);
            const median = times[Math.floor(times.length / 2)] ?? 0;
            const p95 = times[Math.floor(times.length * 0.95)] ?? 0;
            const drawCalls = callsPerFrame[Math.floor(callsPerFrame.length / 2)] ?? 0;
            const triangles = trisPerFrame[Math.floor(trisPerFrame.length / 2)] ?? 0;
            resolve({
              median: Math.round(median * 100) / 100,
              p95: Math.round(p95 * 100) / 100,
              drawCalls,
              triangles,
            });
          }
        }

        if (win.__webglFrameStats) {
          win.__webglFrameStats.calls = 0;
          win.__webglFrameStats.triangles = 0;
        }
        requestAnimationFrame(step);
      });
    },
    { warmup: warmupFrames, count: sampleFrames }
  );
}

test.describe("Streetscape visual y vista de vehículos (AG-GRAFICA-MOVILIDAD-1)", () => {
  test.setTimeout(300000);

  test("ciudad unificada: mejoras visuales en lugares prioritarios y medición de frametime", async ({ page }) => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
    await page.setViewportSize({ width: 1280, height: 720 });
    await installWebGLCounters(page);
    const phase: string = "despues";
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    // 1. Cargar ciudad unificada en /
    await page.goto("/");
    await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 90000 });
    await page.waitForSelector("canvas");

    // Vehículos no deben montarse por defecto
    await expect(page.getByTestId("vehicle-preview-presentation")).toHaveCount(0);

    const toggle = page.getByTestId("toolbox-toggle");
    if ((await page.getByTestId("toolbox").count()) === 0) {
      await toggle.click();
    }

    // 2. Captura en Plaza de Bolívar + medición comparable en la misma cámara
    const plazaBtn = page.getByTestId("place-plaza");
    await expect(plazaBtn).toBeVisible();
    await plazaBtn.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, `plaza-bolivar-${phase}.png`) });
    if (phase === "despues") {
      await page.screenshot({ path: path.join(EVIDENCE_DIR, "plaza-bolivar-streetscape.png") });
    }

    const perf = await measurePerformance(page, 30, 90);
    console.log(
      `PERF_METRICS (${phase}): median=${perf.median}ms, p95=${perf.p95}ms, drawCalls=${perf.drawCalls}, triangles=${perf.triangles}`
    );

    // 3. Captura en Viaducto
    const viaductoBtn = page.getByTestId("place-viaducto");
    await expect(viaductoBtn).toBeVisible();
    await viaductoBtn.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, `viaducto-${phase}.png`) });
    if (phase === "despues") {
      await page.screenshot({ path: path.join(EVIDENCE_DIR, "viaducto-streetscape.png") });
    }

    // 4. Captura en Providencia
    const providenciaBtn = page.getByTestId("place-providencia");
    await expect(providenciaBtn).toBeVisible();
    await providenciaBtn.click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, `providencia-${phase}.png`) });
    if (phase === "despues") {
      await page.screenshot({ path: path.join(EVIDENCE_DIR, "providencia-streetscape.png") });
    }

    expect(errors).toEqual([]);
  });

  test("opt-in ?vehiclePreview: exhibe vehículos estacionarios con notas de prototipo", async ({ page }) => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
    await page.setViewportSize({ width: 1280, height: 720 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto("/?demo&vehiclePreview");
    await page.waitForSelector("canvas");
    await page.waitForTimeout(800);

    // Verificar que los vehículos y cartelas se montaron por URL opt-in
    await expect(page.getByTestId("badge-car")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("badge-urban-bus")).toBeVisible();
    await expect(page.getByTestId("badge-articulated-bus")).toBeVisible();

    // Comprobar notas de prototipo explícitas
    await expect(page.getByTestId("badge-urban-bus")).toContainText("Prototipo");
    await expect(page.getByTestId("badge-articulated-bus")).toContainText("Megabús");

    // Enfocar la cámara en el podio de vehículos para la captura de evidencia
    if ((await page.getByTestId("toolbox").count()) === 0) {
      await page.getByTestId("toolbox-toggle").click();
    }
    const vehicleBtn = page.getByRole("button", { name: "Ver vehículos de prueba" });
    await vehicleBtn.click(); // apaga
    await vehicleBtn.click(); // vuelve a encender y acerca la cámara al podio
    await page.waitForTimeout(800);

    // Captura de evidencia
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "vehicle-preview-stand.png") });

    expect(errors).toEqual([]);
  });
});
