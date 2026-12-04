// Pure helpers for the asset and sector manifest (scripts/workspace/check-assets.ts).
// No file system access here so the rules can be unit tested.

export const ASSET_EXTENSIONS = ["glb", "gltf", "bin", "ktx2", "hdr", "exr", "png", "jpg", "jpeg", "webp", "json"] as const;
const BLENDER_EXTENSIONS = ["blend", "glb", "gltf", "png", "jpg", "jpeg", "hdr", "exr", "json", "csv"];

export interface AssetRef {
  /** Path as written in the source, without quotes. */
  raw: string;
  /** "path" when it contains a folder (resolved from public/), "basename" when it is a bare file name. */
  kind: "path" | "basename";
}

/** Finds model and data references in TypeScript or JSON text. Template expressions are dropped. */
export function extractAssetRefs(text: string, extensions: readonly string[] = ["glb", "gltf", "ktx2", "hdr"]): AssetRef[] {
  const ext = extensions.join("|");
  const re = new RegExp(String.raw`["'\`]([^"'\`\s]*?\.(?:${ext}))["'\`]`, "g");
  const refs = new Map<string, AssetRef>();
  for (const m of text.matchAll(re)) {
    let raw = m[1];
    // `${ROOT}file.glb` -> file.glb ; leading "/" or "./" are relative to public/
    raw = raw.replace(/^.*\}/, "").replace(/^\.?\//, "");
    if (!raw || raw.startsWith(".")) continue; // bare extensions such as ".glb"
    if (/^[a-z]+:\/\//i.test(raw)) continue; // remote URLs are out of scope
    const kind: AssetRef["kind"] = raw.includes("/") ? "path" : "basename";
    refs.set(raw, { raw, kind });
  }
  return [...refs.values()];
}

/** Finds file references in Blender/Python scripts: string literals ending in a known asset extension. */
export function extractScriptRefs(text: string): string[] {
  const ext = BLENDER_EXTENSIONS.join("|");
  const re = new RegExp(String.raw`["']([^"'\n]*?\.(?:${ext}))["']`, "g");
  const out = new Set<string>();
  for (const m of text.matchAll(re)) {
    const raw = m[1];
    if (raw.startsWith(".") && !raw.startsWith("./") && !raw.startsWith("../")) continue;
    if (/[{}[\]%]/.test(raw)) continue; // formatted names (f-strings, %-format, indexing) are built at run time
    out.add(raw);
  }
  return [...out];
}

export function isAbsoluteWindowsOrPosix(p: string): boolean {
  return /^[a-zA-Z]:[\\/]/.test(p) || p.startsWith("/") || p.startsWith("\\\\");
}

export interface BlobEntry {
  path: string;
  blob: string;
  size: number;
}

/** Groups tracked files with identical content (same blob id) at different paths. */
export function findDuplicates(entries: BlobEntry[], minSize = 100 * 1024): { blob: string; size: number; paths: string[] }[] {
  const byBlob = new Map<string, BlobEntry[]>();
  for (const e of entries) {
    if (e.size < minSize) continue;
    const list = byBlob.get(e.blob) ?? [];
    list.push(e);
    byBlob.set(e.blob, list);
  }
  return [...byBlob.values()]
    .filter((list) => list.length > 1)
    .map((list) => ({ blob: list[0].blob, size: list[0].size, paths: list.map((e) => e.path).sort() }))
    .sort((a, b) => b.size * b.paths.length - a.size * a.paths.length);
}

/** Sectors the workspace contract asks to watch, with the words that identify their files. */
export const WATCHED_SECTORS: { id: string; label: string; keys: string[] }[] = [
  { id: "la-rebeca", label: "La Rebeca y Comfamiliar", keys: ["larebeca", "la-rebeca", "comfamiliar"] },
  { id: "parque-arboleda", label: "Parque Arboleda", keys: ["arboleda"] },
  { id: "pinares-alamos-utp", label: "Pinares-Alamos-UTP", keys: ["pinares", "alamos"] },
  { id: "parque-el-lago", label: "Parque El Lago", keys: ["parqueellago", "el-lago"] },
  { id: "parque-libertad", label: "Parque de la Libertad", keys: ["libertad"] },
  { id: "san-jose", label: "San Jose y Pereira Plaza", keys: ["sanjose", "san-jose", "pereira-plaza", "pereiraplaza"] },
  { id: "terminal-calle-17", label: "Terminal y Calle 17", keys: ["corredorterminal", "corredor-terminal", "terminal"] },
  { id: "parque-olaya", label: "Parque Olaya", keys: ["olaya"] },
  { id: "ciudad-victoria", label: "Ciudad Victoria", keys: ["ciudadvictoria", "ciudad-victoria", "victoria"] },
  { id: "circunvalar", label: "Circunvalar", keys: ["circunvalar"] },
];

/** Returns the repository paths that belong to a watched sector (case and dash insensitive on the key). */
export function matchSectorFiles(paths: string[], keys: string[]): string[] {
  const norm = (s: string) => s.toLowerCase();
  return paths.filter((p) => {
    const lp = norm(p);
    const compact = lp.replace(/[-_]/g, "");
    return keys.some((k) => lp.includes(k) || compact.includes(k.replace(/[-_]/g, "")));
  });
}
