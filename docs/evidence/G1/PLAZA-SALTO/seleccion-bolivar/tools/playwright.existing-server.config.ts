import { defineConfig } from "@playwright/test";
import base from "../../../../../../playwright.config";

// Runs the project's E2E specs against an already running dev server of THIS checkout
// (PW_BASE_URL, default http://127.0.0.1:5174). Port 5173 may belong to another worktree's server,
// and the base config would silently reuse it.
const baseURL = process.env.PW_BASE_URL ?? "http://127.0.0.1:5174";

export default defineConfig({
  ...base,
  testDir: "../../../../../../tests/e2e",
  outputDir: "../../../../../../test-results/existing-server",
  workers: 1,
  use: { ...base.use, baseURL },
  webServer: { command: "echo using existing server", url: baseURL, reuseExistingServer: true },
});
