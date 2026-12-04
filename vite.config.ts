import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { defineConfig, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";

function buildRevision(): string {
  const cwd = fileURLToPath(new URL(".", import.meta.url));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

  try {
    const commit = git("rev-parse", "--verify", "HEAD");
    const changes = git("--no-optional-locks", "status", "--porcelain", "--untracked-files=normal");
    // Vite 5 loads the config through an untracked bundle and deletes it asynchronously.
    const dirty = changes.split(/\r?\n/).some((line) =>
      line && !/^\?\? vite\.config\.ts\.timestamp-\d+-[a-f0-9]+\.mjs$/.test(line)
    );
    return dirty ? `${commit}-dirty` : commit;
  } catch {
    return "unknown";
  }
}

export default defineConfig((): UserConfig => {
  const revision = buildRevision();
  return {
    plugins: [
      react(),
      {
        name: "pereira-build-revision",
        transformIndexHtml: () => [
          { tag: "meta", attrs: { name: "pereira-build-revision", content: revision }, injectTo: "head" },
        ],
      },
    ],
    server: {
      port: 5173,
      host: true,
    },
  };
});
