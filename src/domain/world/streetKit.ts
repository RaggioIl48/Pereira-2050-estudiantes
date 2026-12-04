export type DecalId = "decal_linea_carril_blanca_discontinua" | "decal_paso_cebra" | "decal_linea_doble_amarilla";

export interface StreetKitManifest {
  pbrSets: {
    id: string;
    tileSizeM: number;
    meanLuminanceLinear: number;
    recommendedAlbedo: number;
    maps: Record<"diff" | "normal" | "arm", { path: string }>;
  }[];
  decals: {
    id: string;
    path: string;
    dimensionsM: { length: number; width: number };
  }[];
}
