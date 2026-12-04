/**
 * `?debug=collision` turns on the collision debug view (a development aid: no menu shows it). Read
 * once; without the flag nothing of the debug view is mounted, so it costs nothing.
 */
export function collisionDebugEnabled(search: string = typeof window === "undefined" ? "" : window.location.search): boolean {
  return new URLSearchParams(search).getAll("debug").some((value) => value.split(",").includes("collision"));
}
