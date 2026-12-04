import { describe, expect, it } from "vitest";
import {
  extractAssetRefs,
  extractScriptRefs,
  findDuplicates,
  isAbsoluteWindowsOrPosix,
  matchSectorFiles,
} from "../../../scripts/workspace/assetManifest";

describe("extractAssetRefs", () => {
  it("finds full paths and bare file names, dropping template roots", () => {
    const text = [
      'const a = "models/zones/arboleda-pinares/villa-italia.glb";',
      "const b = `${PARQUE_EL_LAGO_GLB_ROOT}parque-el-lago.glb`;",
      "const c = 'pabellon-cafe-lago.glb';",
      'const d = "/models/modular-buildings/components-kit.glb";',
    ].join("\n");
    const refs = extractAssetRefs(text);
    expect(refs).toEqual(
      expect.arrayContaining([
        { raw: "models/zones/arboleda-pinares/villa-italia.glb", kind: "path" },
        { raw: "parque-el-lago.glb", kind: "basename" },
        { raw: "pabellon-cafe-lago.glb", kind: "basename" },
        { raw: "models/modular-buildings/components-kit.glb", kind: "path" },
      ])
    );
    expect(refs).toHaveLength(4);
  });

  it("ignores bare extensions, remote URLs and other file types", () => {
    const text = 'x.endsWith(".glb"); load("https://example.org/a.glb"); img = "a.png";';
    expect(extractAssetRefs(text)).toEqual([]);
  });

  it("deduplicates repeated references", () => {
    expect(extractAssetRefs('"a/b.glb" "a/b.glb"')).toHaveLength(1);
  });
});

describe("extractScriptRefs", () => {
  it("keeps relative and absolute references and skips formatted names", () => {
    const text = [
      'SRC = "../blend/pereira_street_materials.blend"',
      "OUT = 'C:/Users/someone/out.glb'",
      'NAME = f"{name}.glb"',
      "KIT = f\"{spec['name']}.blend\"",
      'TEX = "textures/brick.png"',
    ].join("\n");
    expect(extractScriptRefs(text).sort()).toEqual(
      ["../blend/pereira_street_materials.blend", "C:/Users/someone/out.glb", "textures/brick.png"].sort()
    );
  });
});

describe("isAbsoluteWindowsOrPosix", () => {
  it("detects drive, root and UNC paths", () => {
    expect(isAbsoluteWindowsOrPosix("C:\\x\\y.blend")).toBe(true);
    expect(isAbsoluteWindowsOrPosix("/tmp/y.blend")).toBe(true);
    expect(isAbsoluteWindowsOrPosix("\\\\server\\share\\y.blend")).toBe(true);
    expect(isAbsoluteWindowsOrPosix("art/y.blend")).toBe(false);
  });
});

describe("findDuplicates", () => {
  it("groups identical large blobs at different paths and ignores small ones", () => {
    const dups = findDuplicates(
      [
        { path: "docs/a.png", blob: "b1", size: 300_000 },
        { path: "experiments/a.png", blob: "b1", size: 300_000 },
        { path: "small/1.txt", blob: "b2", size: 10 },
        { path: "small/2.txt", blob: "b2", size: 10 },
        { path: "unique.glb", blob: "b3", size: 900_000 },
      ],
      100 * 1024
    );
    expect(dups).toEqual([{ blob: "b1", size: 300_000, paths: ["docs/a.png", "experiments/a.png"] }]);
  });
});

describe("matchSectorFiles", () => {
  it("matches camelCase and dashed names without matching unrelated words", () => {
    const paths = ["src/domain/world/laRebecaIntegration.ts", "public/models/zones/la-rebeca/a.glb", "src/output.ts"];
    expect(matchSectorFiles(paths, ["larebeca", "la-rebeca"])).toEqual([
      "src/domain/world/laRebecaIntegration.ts",
      "public/models/zones/la-rebeca/a.glb",
    ]);
    expect(matchSectorFiles(paths, ["pinares", "alamos"])).toEqual([]);
  });
});
