/**
 * Switches of the sector renderer (SECTORES-1), read once from the URL like the quality switches:
 *
 * - `?sectors=0` draws the territory-wide meshes whole, as before (comparison and fallback).
 * - `?sectorSize=<m>` cell side in metres (default 500).
 * - `?sectorHide=0` keeps the sectors beyond the fog (frustum culling only).
 * - `?sectorFar=0` keeps every sector at full detail (no `far` level).
 */
export interface SectorSettings {
  enabled: boolean;
  cellSize: number;
  hideBeyondFog: boolean;
  farLevel: boolean;
  /** Distance from which a sector drops its fine-detail groups. */
  farFrom: number;
}

export const DEFAULT_SECTOR_SETTINGS: SectorSettings = {
  enabled: true,
  cellSize: 500,
  hideBeyondFog: true,
  farLevel: true,
  farFrom: 1500,
};

const MIN_CELL_M = 50;
const MAX_CELL_M = 5000;

export function readSectorSettings(search: string = typeof window === "undefined" ? "" : window.location.search): SectorSettings {
  const params = new URLSearchParams(search);
  const flag = (name: string, fallback: boolean) => {
    const value = params.get(name);
    return value === "0" ? false : value === "1" ? true : fallback;
  };
  const size = Number(params.get("sectorSize"));
  return {
    enabled: flag("sectors", DEFAULT_SECTOR_SETTINGS.enabled),
    cellSize: Number.isFinite(size) && size >= MIN_CELL_M && size <= MAX_CELL_M ? size : DEFAULT_SECTOR_SETTINGS.cellSize,
    hideBeyondFog: flag("sectorHide", DEFAULT_SECTOR_SETTINGS.hideBeyondFog),
    farLevel: flag("sectorFar", DEFAULT_SECTOR_SETTINGS.farLevel),
    farFrom: DEFAULT_SECTOR_SETTINGS.farFrom,
  };
}
