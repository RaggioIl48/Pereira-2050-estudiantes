const { defineConfig } = require("@playwright/test");
const path = require("node:path");
const root = path.resolve(__dirname, "../../../../../..");
module.exports = defineConfig({
  workers: 1,
  reporter: "list",
  outputDir: path.join(root, "test-results/ps-b"),
  use: { baseURL: "http://127.0.0.1:5241", launchOptions: { args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] } },
  webServer: { command: "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5241 --strictPort", cwd: root, url: "http://127.0.0.1:5241", reuseExistingServer: false },
  projects: [
    { name: "catedral", testDir: __dirname, testMatch: "plaza-catedral.spec.ts" },
    { name: "monumento", testDir: path.join(root, "tests/e2e"), testMatch: "plaza-monument.spec.ts" },
  ],
});
