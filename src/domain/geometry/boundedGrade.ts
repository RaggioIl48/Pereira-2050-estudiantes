interface GradeAnchor { station: number; y: number }

/** Fit the terrain between fixed anchors, using rise per metre of horizontal travel. */
export function boundGrade(
  stations: Float64Array,
  heights: Float64Array,
  anchors: readonly GradeAnchor[],
  maxGrade: number
): void {
  const pins = anchors.flatMap(({ station, y }) => {
    const index = stations.findIndex((s) => Math.abs(s - station) < 1e-4);
    return index < 0 ? [] : [{ index, y }];
  });
  for (let interval = 0; interval <= pins.length; interval++) {
    const left = pins[interval - 1], right = pins[interval];
    const start = left?.index ?? 0, end = right?.index ?? stations.length - 1;
    if (left) heights[start] = left.y;
    if (right) heights[end] = right.y;
    if (end <= start) continue;

    // An edit may place two fixed junctions too close for the target grade. Preserve both connections
    // and use the least steep feasible grade between them.
    const grade = left && right
      ? Math.max(maxGrade, Math.abs(right.y - left.y) / (stations[end] - stations[start])) : maxGrade;
    const lower = heights.slice(start, end + 1);
    const upper = Float64Array.from(lower);
    for (let i = 1; i < lower.length; i++) {
      const rise = grade * (stations[start + i] - stations[start + i - 1]);
      lower[i] = Math.min(lower[i], lower[i - 1] + rise);
      upper[i] = Math.max(upper[i], upper[i - 1] - rise);
    }
    for (let i = lower.length - 2; i >= 0; i--) {
      const rise = grade * (stations[start + i + 1] - stations[start + i]);
      lower[i] = Math.min(lower[i], lower[i + 1] + rise);
      upper[i] = Math.max(upper[i], upper[i + 1] - rise);
    }
    for (let i = start; i <= end; i++) {
      const leftRise = left ? grade * (stations[i] - stations[start]) : Infinity;
      const rightRise = right ? grade * (stations[end] - stations[i]) : Infinity;
      const min = Math.max((left?.y ?? 0) - leftRise, (right?.y ?? 0) - rightRise);
      const max = Math.min((left?.y ?? 0) + leftRise, (right?.y ?? 0) + rightRise);
      const local = i - start;
      heights[i] = Math.max(min, Math.min(max, (lower[local] + upper[local]) / 2));
    }
  }
}
