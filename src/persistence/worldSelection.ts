/** One city, including the center. Historical map URLs are aliases, not separate saves. */
export function selectWorld(_search: string): { path: string; database: string } {
  return { path: "data/pereira-ampliada/", database: "pereira3d-expanded" };
}

export function currentWorld() {
  return selectWorld(typeof window === "undefined" ? "" : window.location.search);
}
