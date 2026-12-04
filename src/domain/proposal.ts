import { PROPOSAL_FIELD_MAX } from "./constants";
import type { ProposalInfo, UrbanProject } from "./types";
import { listPlaces } from "./world/places";
import { CIUDAD_VICTORIA_PLAZA } from "./world/zones";

/** Sectors a group can work on. `placeId` is a navigation place of the city, when there is one. */
export interface ProposalSector {
  id: string;
  label: string;
  placeId?: string;
}

export const OTHER_SECTOR = "otro";

export const PROPOSAL_SECTORS: readonly ProposalSector[] = [
  { id: "centro", label: "Centro · Plaza de Bolívar", placeId: "plaza" },
  { id: "viaducto", label: "Viaducto César Gaviria", placeId: "viaducto" },
  { id: "ciudad-victoria", label: "Ciudad Victoria" },
  { id: "circunvalar", label: "Avenida Circunvalar", placeId: "circunvalar-fundadores" },
  { id: "providencia", label: "Providencia", placeId: "providencia" },
  { id: "lorena", label: "La Lorena", placeId: "lorena" },
  { id: "cuba", label: "Cuba", placeId: "cuba" },
  { id: "pinares", label: "Pinares", placeId: "pinares" },
  { id: "alamos", label: "Álamos", placeId: "alamos" },
  { id: "alfonso-lopez", label: "Alfonso López", placeId: "alfonso-lopez" },
  { id: "matecana", label: "Aeropuerto Matecaña", placeId: "airport" },
];

export interface ProposalDraft {
  groupName: string;
  sector: string;
  title: string;
  problem: string;
  solution: string;
}

export type ProposalField = keyof ProposalDraft;

export const EMPTY_DRAFT: ProposalDraft = { groupName: "", sector: "", title: "", problem: "", solution: "" };

const REQUIRED_MESSAGE: Record<ProposalField, string> = {
  groupName: "Escribe el nombre de tu grupo.",
  sector: "Elige el sector donde vas a intervenir.",
  title: "Ponle un título a tu propuesta.",
  problem: "Cuenta qué problema de Pereira quieres resolver.",
  solution: "Describe en pocas palabras tu solución.",
};

/** Plain-language errors by field; an empty object means the form can be sent. */
export function validateDraft(draft: ProposalDraft): Partial<Record<ProposalField, string>> {
  const errors: Partial<Record<ProposalField, string>> = {};
  for (const field of Object.keys(REQUIRED_MESSAGE) as ProposalField[]) {
    const value = draft[field].trim();
    if (!value) errors[field] = REQUIRED_MESSAGE[field];
    else if (value.length > PROPOSAL_FIELD_MAX[field]) {
      errors[field] = `Es muy largo: máximo ${PROPOSAL_FIELD_MAX[field]} letras.`;
    }
  }
  return errors;
}

export function proposalInfoOf(project: UrbanProject): ProposalInfo | undefined {
  return project.metadata.proposal;
}

/**
 * A new proposal: a copy of the reference city carrying the group's description. Only the metadata differs,
 * so every building, road and tree is the very same object as in the reference and nothing is duplicated.
 */
export function startProposal(reference: UrbanProject, draft: ProposalDraft, now: string): UrbanProject {
  const proposal: ProposalInfo = {
    groupName: draft.groupName.trim(),
    sector: draft.sector.trim(),
    title: draft.title.trim(),
    problem: draft.problem.trim(),
    solution: draft.solution.trim(),
    createdAt: now,
  };
  return { ...reference, metadata: { ...reference.metadata, proposal, createdAt: now, updatedAt: now } };
}

/** Where the camera should go for a sector, when the city has a reference point for it. */
export function locateSector(project: UrbanProject, sectorLabel: string): { x: number; z: number; placeId?: string } | undefined {
  const sector = PROPOSAL_SECTORS.find((s) => s.label === sectorLabel);
  if (!sector) return undefined;
  if (sector.id === "ciudad-victoria") return { ...CIUDAD_VICTORIA_PLAZA.position };
  const place = listPlaces(project).find((p) => p.id === sector.placeId);
  return place ? { x: place.x, z: place.z, ...(place.id === "viaducto" ? { placeId: place.id } : {}) } : undefined;
}
