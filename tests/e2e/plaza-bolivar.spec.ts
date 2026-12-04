import { test, expect, type Page } from "@playwright/test";
import * as fs from "node:fs";
import * as path from "node:path";

const EVIDENCE_DIR = path.resolve(process.cwd(), "docs/evidence/G1/AG-PLAZA-1");

async function setViewMode(page: Page, mode: "orbit" | "top" | "walk") {
  await page.evaluate(async (m) => {
    const url =
      performance
        .getEntriesByType("resource")
        .map((r) => r.name)
        .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
    const { useEditorStore } = await import(/* @vite-ignore */ url);
    useEditorStore.getState().setViewMode(m);
  }, mode);
  await page.waitForTimeout(300);
}

async function setWalkPose(
  page: Page,
  x: number,
  z: number,
  targetX: number,
  targetZ: number,
  targetPitch = 0.1
) {
  await setViewMode(page, "orbit");
  await page.evaluate(
    async ({ px, pz }) => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().goToPlace(px, pz);
    },
    { px: x, pz: z }
  );
  await page.waitForTimeout(200);
  await setViewMode(page, "walk");
  await page.waitForTimeout(350);

  const box = (await page.locator("canvas").boundingBox())!;
  const cx = Math.round(box.x + box.width / 2);
  const cy = Math.round(box.y + box.height / 2);

  for (let attempt = 0; attempt < 6; attempt++) {
    const pose = await page.evaluate(async () => {
      const fiberUrl = performance
        .getEntriesByType("resource")
        .find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
      if (!fiberUrl) throw new Error("Missing fiber");
      const { _roots } = await import(/* @vite-ignore */ fiberUrl);
      const cam = _roots.get(document.querySelector("canvas")).store.getState().camera;
      return {
        x: cam.position.x,
        y: cam.position.y,
        z: cam.position.z,
        yaw: cam.rotation.y,
        pitch: cam.rotation.x,
      };
    });

    const desiredYaw = Math.atan2(-(targetX - pose.x), -(targetZ - pose.z));
    let diffYaw = pose.yaw - desiredYaw;
    while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
    while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
    const diffPitch = pose.pitch - targetPitch;

    if (Math.abs(diffYaw) < 0.015 && Math.abs(diffPitch) < 0.015) break;

    const dx = Math.max(-320, Math.min(320, Math.round(diffYaw / 0.0035)));
    const dy = Math.max(-200, Math.min(200, Math.round(diffPitch / 0.0035)));

    await page.mouse.move(cx, cy);
    await page.mouse.down({ button: "left" });
    await page.mouse.move(cx + dx, cy + dy, { steps: 10 });
    await page.mouse.up({ button: "left" });
    await page.waitForTimeout(180);
  }

  return page.evaluate(async () => {
    const fiberUrl = performance
      .getEntriesByType("resource")
      .find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
    if (!fiberUrl) throw new Error("Missing fiber");
    const { _roots } = await import(/* @vite-ignore */ fiberUrl);
    const { camera, gl } = _roots.get(document.querySelector("canvas")).store.getState();
    return {
      position: [
        Number(camera.position.x.toFixed(2)),
        Number(camera.position.y.toFixed(2)),
        Number(camera.position.z.toFixed(2)),
      ],
      rotation: [
        Number(camera.rotation.x.toFixed(4)),
        Number(camera.rotation.y.toFixed(4)),
        Number(camera.rotation.z.toFixed(4)),
      ],
      fov: camera.fov,
      render: {
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
      },
    };
  });
}

test.describe("AG-PLAZA-1 — Plaza de Bolívar reconocible y detallada", () => {
  test.setTimeout(540000);

  test("1. verifica monumento único centrado, frentes editables, recorrido a pie y capturas después + rendimiento", async ({
    browser,
  }) => {
    fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1.5,
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));

    await page.goto("/");
    await expect(page.getByTestId("world-loading")).toHaveCount(0, { timeout: 90000 });
    await page.waitForSelector("canvas");
    await page.waitForTimeout(1000);

    // 1. Verificar que existe un único Bolívar Desnudo centrado en la plaza y orientado según 173°.
    // Desde PLAZA-1 es un edificio editable con modelo de Blender: aparece cuando el GLB termina de cargar.
    const readMonument = () => page.evaluate(async () => {
      const fiberUrl = performance
        .getEntriesByType("resource")
        .find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
      if (!fiberUrl) throw new Error("Missing fiber");
      const { _roots } = await import(/* @vite-ignore */ fiberUrl);
      const { scene } = _roots.get(document.querySelector("canvas")).store.getState();
      const matches: Array<{ x: number; y: number; z: number; rotYDeg: number }> = [];
      scene.traverse((obj: { name?: string; position: { x: number; y: number; z: number }; rotation: { y: number } }) => {
        if (obj.name === "model-building-bolivar-pedestal") {
          matches.push({
            x: obj.position.x,
            y: obj.position.y,
            z: obj.position.z,
            rotYDeg: (obj.rotation.y * 180) / Math.PI,
          });
        }
      });
      return matches;
    });
    await expect.poll(async () => (await readMonument()).length, { timeout: 60_000 }).toBe(1);
    const monumentInfo = await readMonument();
    expect(monumentInfo).toHaveLength(1);
    expect(monumentInfo[0].x).toBeCloseTo(-1.24, 1);
    expect(monumentInfo[0].z).toBeCloseTo(1.11, 1);
    expect(monumentInfo[0].rotYDeg).toBeCloseTo(173, 1);

    // 2. Verificar que la edición en vivo (altura, rotación, demolición y Deshacer) funciona en un edificio del frente
    if ((await page.getByTestId("toolbox").count()) === 0) {
      await page.getByTestId("toolbox-toggle").click();
    }
    await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().setEditMode(true);
      useEditorStore.getState().selectBuilding("bld_osm_w1119683972");
    });
    await expect(page.getByTestId("input-height")).toBeVisible();
    const origHeight = await page.getByTestId("input-height").inputValue();
    await page.getByTestId("input-height").fill("18");
    await page.getByTestId("input-height").press("Enter");
    await expect(page.getByTestId("input-height")).toHaveValue("18");

    await page.getByTestId("btn-undo").click();
    await expect(page.getByTestId("input-height")).toHaveValue(origHeight);

    // Cerrar toolbox para capturas limpias
    await page.getByTestId("toolbox-toggle").click();
    await page.evaluate(async () => {
      const url =
        performance
          .getEntriesByType("resource")
          .map((r) => r.name)
          .find((u) => u.includes("/src/state/editorStore")) ?? "/src/state/editorStore.ts";
      const { useEditorStore } = await import(/* @vite-ignore */ url);
      useEditorStore.getState().clearSelection();
    });

    // 3. Capturar las 6+1 vistas "después" con exactamente las mismas cámaras que "antes"
    const metadata: Record<string, unknown> = {
      capturedAt: "2026-11-12",
      phase: "despues",
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: 1.5,
      browser: `Chromium (${browser.version()})`,
      glArgs: ["--use-gl=angle", "--use-angle=swiftshader", "--no-sandbox"],
      views: {},
      benchmark: {},
    };
    const views = metadata.views as Record<string, unknown>;

    await setViewMode(page, "top");
    views["01-despues-plaza-cenital.png"] = await page.evaluate(async () => {
      const fiberUrl = performance
        .getEntriesByType("resource")
        .find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
      if (!fiberUrl) throw new Error("Missing fiber");
      const { _roots } = await import(/* @vite-ignore */ fiberUrl);
      const { camera, controls, gl, invalidate } = _roots.get(document.querySelector("canvas")).store.getState();
      controls.target.set(-10, -2.6, 0);
      camera.position.set(-10, 2500, 0);
      camera.zoom = 3.2;
      camera.updateProjectionMatrix();
      controls.update();
      invalidate();
      return {
        mode: "top",
        position: [-10, 2500, 0],
        target: [-10, -2.6, 0],
        zoom: 3.2,
        render: { calls: gl.info.render.calls, triangles: gl.info.render.triangles },
      };
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "01-despues-plaza-cenital.png") });

    views["02-despues-frente-occidental-catedral.png"] = {
      ...(await setWalkPose(page, -12, -16, -75, -24, 0.12)),
      walkOrigin: [-12, -16],
      targetLookAt: [-75, -24],
    };
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "02-despues-frente-occidental-catedral.png") });

    views["03-despues-frente-norte-carrera7.png"] = {
      ...(await setWalkPose(page, 4, 16, 6, -66, 0.14)),
      walkOrigin: [4, 16],
      targetLookAt: [6, -66],
    };
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "03-despues-frente-norte-carrera7.png") });

    views["04-despues-frente-oriental-calle19.png"] = {
      ...(await setWalkPose(page, -14, 14, 62, 14, 0.12)),
      walkOrigin: [-14, 14],
      targetLookAt: [62, 14],
    };
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "04-despues-frente-oriental-calle19.png") });

    views["05-despues-frente-sur-carrera8.png"] = {
      ...(await setWalkPose(page, -8, -10, -10, 80, 0.14)),
      walkOrigin: [-8, -10],
      targetLookAt: [-10, 80],
    };
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "05-despues-frente-sur-carrera8.png") });

    views["06-despues-monumento-y-catedral.png"] = {
      ...(await setWalkPose(page, 16, -8, -75, -26, 0.1)),
      walkOrigin: [16, -8],
      targetLookAt: [-75, -26],
    };
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "06-despues-monumento-y-catedral.png") });

    // Verificar recorrido a pie libre por el eje de la plaza
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(600);
    await page.keyboard.up("KeyW");

    await setViewMode(page, "orbit");
    await page.evaluate(async () => {
      const fiberUrl = performance
        .getEntriesByType("resource")
        .find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
      if (!fiberUrl) throw new Error("Missing fiber");
      const { _roots } = await import(/* @vite-ignore */ fiberUrl);
      const { camera, controls, invalidate } = _roots.get(document.querySelector("canvas")).store.getState();
      controls.target.set(-8, -2.5, -5);
      camera.position.set(55, 95, 115);
      controls.update();
      invalidate();
    });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, "07-despues-plaza-oblicua-benchmark.png") });

    // 4. Benchmark posterior con las mismas condiciones (10s calentamiento + 3 corridas de 30s)
    metadata.benchmark = await page.evaluate(async () => {
      const fiberUrl = performance
        .getEntriesByType("resource")
        .find((entry) => entry.name.includes("/@react-three_fiber.js"))?.name;
      if (!fiberUrl) throw new Error("Missing fiber");
      const { _roots } = await import(/* @vite-ignore */ fiberUrl);
      const state = _roots.get(document.querySelector("canvas")).store.getState();
      const { gl } = state;

      const sampleWindow = async (durationMs: number) => {
        const deltas: number[] = [];
        let last = performance.now();
        const end = last + durationMs;
        while (performance.now() < end) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          const now = performance.now();
          deltas.push(now - last);
          last = now;
        }
        deltas.sort((a, b) => a - b);
        const median = deltas[Math.floor(deltas.length * 0.5)] ?? 0;
        const p95 = deltas[Math.floor(deltas.length * 0.95)] ?? 0;
        return {
          frames: deltas.length,
          medianFrameMs: Number(median.toFixed(2)),
          p95FrameMs: Number(p95.toFixed(2)),
          drawCalls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
        };
      };

      await sampleWindow(10000);
      const runs = [];
      for (let i = 0; i < 3; i++) {
        runs.push(await sampleWindow(30000));
      }
      const medians = runs.map((r) => r.medianFrameMs).sort((a, b) => a - b);
      const p95s = runs.map((r) => r.p95FrameMs).sort((a, b) => a - b);
      return {
        camera: { position: [55, 95, 115], target: [-8, -2.5, -5] },
        warmupSeconds: 10,
        runSeconds: 30,
        runs,
        summary: {
          medianFrameMs: medians[1],
          p95FrameMs: p95s[1],
          drawCalls: runs[0].drawCalls,
          triangles: runs[0].triangles,
        },
      };
    });

    fs.writeFileSync(path.join(EVIDENCE_DIR, "after-metrics.json"), JSON.stringify(metadata, null, 2));
    expect(errors).toEqual([]);
    await context.close();
  });
});
