import { UrbanProject } from "../domain/types";
import { PROJECT_DISCLAIMER } from "../domain/constants";

export const defaultProject: UrbanProject = {
  schemaVersion: 1,
  metadata: {
    name: "Plaza de Bolívar - Pereira (Conceptual)",
    createdAt: "2026-10-30T10:00:00.000Z",
    updatedAt: "2026-10-30T10:00:00.000Z",
    units: "m",
    disclaimer: PROJECT_DISCLAIMER,
  },
  buildings: [
    {
      id: "bld_seed_1",
      type: "religioso",
      label: "Catedral Nuestra Señora de la Pobreza (Conceptual)",
      position: { x: 0, z: -40 },
      rotationDeg: 0,
      width: 26,
      depth: 42,
      height: 30,
    },
    {
      id: "bld_seed_2",
      type: "institucional",
      label: "Palacio Municipal (Conceptual)",
      position: { x: -50, z: 5 },
      rotationDeg: 90,
      width: 36,
      depth: 22,
      height: 18,
    },
    {
      id: "bld_seed_3",
      type: "comercial",
      label: "Edificio Comercial Esquina (Conceptual)",
      position: { x: 45, z: 25 },
      rotationDeg: 0,
      width: 28,
      depth: 24,
      height: 14,
    },
  ],
  roads: [],
  areas: [],
};
