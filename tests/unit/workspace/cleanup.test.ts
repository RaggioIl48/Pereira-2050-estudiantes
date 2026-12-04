// @vitest-environment node
// Safety controls of `p2050 cleanup` (scripts/workspace/Invoke-WorkspaceCleanup.ps1).
// Builds a throwaway workspace with git worktrees, links and a busy process, runs the real
// script with Windows PowerShell and checks what it deletes and, above all, what it keeps.
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const SCRIPT = resolve(__dirname, "../../../scripts/workspace/Invoke-WorkspaceCleanup.ps1");
const isWindows = process.platform === "win32";

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
  return r.stdout.trim();
}

function write(path: string, text = "x".repeat(1024)): void {
  mkdirSync(resolve(path, ".."), { recursive: true });
  writeFileSync(path, text);
}

function junction(link: string, target: string): void {
  const r = spawnSync("cmd.exe", ["/c", "mklink", "/J", link, target], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`mklink failed: ${r.stdout} ${r.stderr}`);
}

function runCleanup(root: string, policy: string, ...extra: string[]) {
  return spawnSync(
    "powershell.exe",
    [
      "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", SCRIPT,
      "-PolicyPath", policy, "-InactiveDays", "0", "-SkipUsage", ...extra,
    ],
    { env: { ...process.env, P2050_ROOT: root }, encoding: "utf8", timeout: 180_000 },
  );
}

describe.skipIf(!isWindows)("p2050 cleanup safety controls", () => {
  let root = "";
  let wt = "";
  let policy = "";
  let busy: ChildProcess | undefined;

  beforeAll(() => {
    // Long form (no 8.3 components): the script reports paths as Git lists them.
    root = realpathSync.native(mkdtempSync(join(tmpdir(), "p2050-cleanup-")));
    const repo = join(root, "repo");
    wt = join(root, "worktrees");
    writeFileSync(join(root, "workspace.json"), JSON.stringify({ schemaVersion: 1, name: "fixture" }));
    mkdirSync(repo, { recursive: true });
    git(repo, "init", "-q", "-b", "main");
    git(repo, "config", "user.email", "fixture@example.invalid");
    git(repo, "config", "user.name", "fixture");
    git(repo, "config", "pereira2050.canonical", "true");
    write(join(repo, ".gitignore"), "node_modules\ndist\ndist-*\ntest-results\n");
    write(join(repo, "package.json"), "{}");
    write(join(repo, "package-lock.json"), "{}");
    write(join(repo, "src", "main.ts"), "export {};\n");
    write(join(repo, "dist-pinned", "keep.txt"), "versioned build output");
    git(repo, "add", "-A");
    git(repo, "add", "-f", "dist-pinned/keep.txt");
    git(repo, "commit", "-q", "-m", "fixture");

    for (const name of ["idle", "target", "linked", "dirty", "busy", "guarded"]) {
      git(repo, "worktree", "add", "-q", "--detach", join(wt, name));
      write(join(wt, name, "node_modules", "pkg", "index.js"));
    }
    // idle: everything regenerable goes, except what is versioned or holds a link.
    write(join(wt, "idle", "dist", "index.html"));
    write(join(root, "outside", "precious.txt"), "must survive");
    mkdirSync(join(wt, "idle", "test-results"), { recursive: true });
    junction(join(wt, "idle", "test-results", "link-out"), join(root, "outside"));
    // linked: its node_modules is a junction to target's node_modules.
    rmSync(join(wt, "linked", "node_modules"), { recursive: true, force: true });
    junction(join(wt, "linked", "node_modules"), join(wt, "target", "node_modules"));
    // dirty: an uncommitted change and an unignored build folder keep the whole worktree.
    write(join(wt, "dirty", "src", "main.ts"), "export const changed = 1;\n");
    write(join(wt, "dirty", "dist", "index.html"));
    write(join(wt, "dirty", "dist_extra", "not-ignored.txt"));
    // busy: a running process mentions the worktree path.
    busy = spawn(process.execPath, ["-e", "setTimeout(() => {}, 120000)", join(wt, "busy")], { stdio: "ignore" });

    policy = join(root, "policy.json");
    const real = JSON.parse(readFileSync(resolve(__dirname, "../../../scripts/workspace/cleanup-policy.json"), "utf8"));
    writeFileSync(policy, JSON.stringify({ ...real, protectedWorktrees: ["guarded"] }));
  }, 120_000);

  afterAll(() => {
    busy?.kill();
    if (root) rmSync(root, { recursive: true, force: true });
  });

  it("rejects an unknown class without touching anything", () => {
    const r = runCleanup(root, policy, "-Classes", "everything");
    expect(r.status).toBe(2);
    expect(existsSync(join(wt, "idle", "node_modules"))).toBe(true);
  }, 180_000);

  it("only simulates without -Execute and lists the eligible folders in the plan", () => {
    const r = runCleanup(root, policy, "-Classes", "build,test-output,tool-cache,deps");
    expect(r.status, r.stdout + r.stderr).toBe(0);
    expect(existsSync(join(wt, "idle", "node_modules"))).toBe(true);
    expect(existsSync(join(wt, "idle", "dist"))).toBe(true);
    const plans = readdirSync(join(root, "local-data", "cleanup")).filter((f) => f.startsWith("plan-"));
    expect(plans.length).toBeGreaterThan(0);
    const plan = JSON.parse(readFileSync(join(root, "local-data", "cleanup", plans[plans.length - 1]), "utf8"));
    const eligible = plan.candidates.filter((c: { Eligible: boolean }) => c.Eligible).map((c: { Path: string }) => c.Path.toLowerCase());
    expect(eligible).toContain(join(wt, "idle", "node_modules").toLowerCase());
    expect(eligible).toContain(join(wt, "idle", "dist").toLowerCase());
    expect(plan.execute).toBe(false);
    // Each kept worktree is kept for its own reason, not by accident.
    const reasons = (name: string) =>
      String(plan.worktrees.find((w: { Path: string }) => w.Path.toLowerCase() === join(wt, name).toLowerCase())?.Reasons ?? "");
    expect(reasons("busy")).toMatch(/en uso por 1 procesos/);
    expect(reasons("guarded")).toMatch(/protegido/);
    expect(reasons("dirty")).toMatch(/cambios sin confirmar/);
    expect(reasons("idle")).toBe("");
  }, 180_000);

  it("deletes only eligible folders with -Execute and logs each deletion", () => {
    const r = runCleanup(root, policy, "-Classes", "build,test-output,tool-cache,deps", "-Execute");
    expect(r.status, r.stdout + r.stderr).toBe(0);

    // Deleted: ignored, unversioned, unlinked, regenerable, in an idle worktree.
    expect(existsSync(join(wt, "idle", "node_modules"))).toBe(false);
    expect(existsSync(join(wt, "idle", "dist"))).toBe(false);

    // Kept, one safety control each.
    expect(existsSync(join(wt, "dirty", "dist_extra", "not-ignored.txt"))).toBe(true); // not ignored by Git
    expect(existsSync(join(wt, "dirty", "dist", "index.html"))).toBe(true); // uncommitted changes
    expect(existsSync(join(wt, "idle", "dist-pinned", "keep.txt"))).toBe(true); // versioned files
    expect(existsSync(join(wt, "idle", "test-results", "link-out"))).toBe(true); // holds a link
    expect(existsSync(join(root, "outside", "precious.txt"))).toBe(true); // link target untouched
    expect(existsSync(join(wt, "target", "node_modules", "pkg", "index.js"))).toBe(true); // target of a junction
    expect(existsSync(join(wt, "linked", "node_modules"))).toBe(true); // is a junction
    expect(existsSync(join(wt, "dirty", "node_modules", "pkg", "index.js"))).toBe(true); // uncommitted changes
    expect(existsSync(join(wt, "busy", "node_modules", "pkg", "index.js"))).toBe(true); // process using it
    expect(existsSync(join(wt, "guarded", "node_modules", "pkg", "index.js"))).toBe(true); // protected by policy

    // The worktrees themselves are never removed.
    for (const name of ["idle", "target", "linked", "dirty", "busy", "guarded"]) {
      expect(existsSync(join(wt, name, "src", "main.ts"))).toBe(true);
    }

    const logs = readdirSync(join(root, "local-data", "cleanup")).filter((f) => f.endsWith(".jsonl"));
    const entries = logs
      .flatMap((f) => readFileSync(join(root, "local-data", "cleanup", f), "utf8").split("\n"))
      .filter(Boolean)
      .map((l) => JSON.parse(l));
    const deleted = entries.filter((e) => e.event === "delete").map((e) => String(e.path).toLowerCase());
    expect(deleted.sort()).toEqual(
      [join(wt, "idle", "dist"), join(wt, "idle", "node_modules")].map((p) => p.toLowerCase()).sort(),
    );
    expect(entries.every((e) => e.event !== "delete" || (e.bytes > 0 && e.reason))).toBe(true);
    expect(entries.some((e) => e.event === "end" && typeof e.recoveredBytes === "number")).toBe(true);
  }, 180_000);
});
