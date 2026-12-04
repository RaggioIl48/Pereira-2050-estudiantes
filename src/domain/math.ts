import { Vec2 } from "./types";

export function normalizeDeg(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod === 0 ? 0 : mod;
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function snapToGrid(value: number, step: number): number {
  return Math.round(value / step) * step + 0;
}

export function degToRad(deg: number): number {
  return (normalizeDeg(deg) * Math.PI) / 180;
}

export function distance2D(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}
