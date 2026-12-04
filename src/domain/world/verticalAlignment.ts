/**
 * A designed vertical alignment: tangents between points of vertical intersection (PVI), joined by
 * symmetric parabolic curves, as road profiles are drawn. Stations are metres along the alignment.
 */
export interface VerticalPoint {
  station: number;
  y: number;
  /** Length of the parabolic curve centred on this point; 0 or absent at the ends. */
  curveM?: number;
}

/** Height of the alignment at `station`; beyond the ends the end tangents continue. */
export function alignmentHeight(points: readonly VerticalPoint[], station: number): number {
  if (points.length === 0) return Number.NaN;
  if (points.length === 1) return points[0].y;
  const grade = (i: number) => (points[i + 1].y - points[i].y) / (points[i + 1].station - points[i].station);
  // Tangent height: the segment containing the station (or the end tangents).
  let k = 0;
  while (k < points.length - 2 && station > points[k + 1].station) k++;
  let y = points[k].y + grade(k) * (station - points[k].station);
  // Each curve replaces its two tangents within half its length of the PVI.
  for (let i = 1; i < points.length - 1; i++) {
    const half = (points[i].curveM ?? 0) / 2;
    const d = station - (points[i].station - half);
    if (half <= 0 || d < 0 || d > 2 * half) continue;
    const gIn = grade(i - 1), gOut = grade(i);
    y = points[i].y + gIn * (d - half) + ((gOut - gIn) / (4 * half)) * d * d;
  }
  return y;
}
