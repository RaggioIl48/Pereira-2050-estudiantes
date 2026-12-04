import { describe, expect, it } from "vitest";
import { EMPTY_DRAFT, PROPOSAL_SECTORS, locateSector, startProposal, validateDraft, type ProposalDraft } from "../../../src/domain/proposal";
import { PROPOSAL_FIELD_MAX } from "../../../src/domain/constants";
import { defaultProject } from "../../../src/seed/defaultProject";

const draft: ProposalDraft = {
  groupName: "  Los Guayacanes ",
  sector: "Ciudad Victoria",
  title: "Una estación más verde",
  problem: "Hace mucho calor en la plaza.",
  solution: "Plantar árboles y pintar fachadas claras.",
};

describe("proposal form", () => {
  it("asks for the five fields in plain language", () => {
    const errors = validateDraft(EMPTY_DRAFT);
    expect(Object.keys(errors).sort()).toEqual(["groupName", "problem", "sector", "solution", "title"]);
    expect(errors.groupName).toBe("Escribe el nombre de tu grupo.");
    expect(errors.problem).toBe("Cuenta qué problema de Pereira quieres resolver.");
  });

  it("treats blanks as empty and accepts a complete form", () => {
    expect(validateDraft({ ...draft, title: "   " }).title).toBeDefined();
    expect(validateDraft(draft)).toEqual({});
  });

  it("rejects text longer than a project file may hold", () => {
    const errors = validateDraft({ ...draft, title: "x".repeat(PROPOSAL_FIELD_MAX.title + 1) });
    expect(errors.title).toContain(String(PROPOSAL_FIELD_MAX.title));
  });
});

describe("startProposal", () => {
  const now = "2026-11-24T10:00:00.000Z";
  const proposal = startProposal(defaultProject, draft, now);

  it("carries the trimmed description in the metadata and keeps the schema version", () => {
    expect(proposal.metadata.proposal).toEqual({
      groupName: "Los Guayacanes",
      sector: "Ciudad Victoria",
      title: "Una estación más verde",
      problem: "Hace mucho calor en la plaza.",
      solution: "Plantar árboles y pintar fachadas claras.",
      createdAt: now,
    });
    expect(proposal.schemaVersion).toBe(defaultProject.schemaVersion);
  });

  it("starts as a copy of the reference and never modifies it", () => {
    expect(defaultProject.metadata.proposal).toBeUndefined();
    expect(proposal).not.toBe(defaultProject);
    expect(proposal.buildings).toBe(defaultProject.buildings);
    expect(proposal.roads).toBe(defaultProject.roads);
  });
});

describe("locateSector", () => {
  it("knows where Ciudad Victoria is and ignores a sector it has no point for", () => {
    expect(locateSector(defaultProject, "Ciudad Victoria")).toEqual({ x: 243.6, z: 335.8 });
    expect(locateSector(defaultProject, "Otro lugar inventado")).toBeUndefined();
  });

  it("offers Ciudad Victoria in the list of sectors", () => {
    expect(PROPOSAL_SECTORS.map((s) => s.label)).toContain("Ciudad Victoria");
  });
});
