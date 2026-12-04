export interface SimState { simSchemaVersion: number; seed: number; rngState: number; tick: number }
export interface SimWorld { projectHash: string }
export type SimSystem = { name: string; everyTicks: number; run(world: SimWorld, state: SimState): SimState };
