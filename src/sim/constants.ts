// Engine constants (docs/roadmap/F4-motor-simulacion.md). The simulation core is pure: no React,
// three, zustand, Math.random, Date or performance in src/sim (enforced by ESLint).
export const SIM_SCHEMA_VERSION = 1;
export const SECONDS_PER_TICK = 2;
export const TICKS_PER_MINUTE = 30;
export const TICKS_PER_HOUR = 1800;
export const TICKS_PER_DAY = 43200;
/** Ticks per real second. */
export const SIM_SPEEDS = { paused: 0, x10: 5, x60: 30, x300: 150 } as const;
export const MAX_TICKS_PER_FRAME = 10;
