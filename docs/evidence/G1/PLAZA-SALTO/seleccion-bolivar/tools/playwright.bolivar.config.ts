import { defineConfig, devices } from "@playwright/test";

// Runs only the evidence copy of the monument E2E, on its own port and the real GPU (ANGLE D3D11).
export default defineConfig({
  testDir: ".",
  testMatch: "bolivar-monument-override.spec.ts",
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: "list",
  outputDir: "../../../../../../test-results/seleccion-bolivar",
  use: { baseURL: "http://127.0.0.1:5199", trace: "off" },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 5199 --strictPort",
    cwd: "../../../../../..",
    url: "http://127.0.0.1:5199",
    reuseExistingServer: false,
    timeout: 120000,
  },
  projects: [
    {
      name: "chromium-gpu",
      use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] } },
    },
  ],
});
