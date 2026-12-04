import { create } from "zustand";
import { useProjectStore } from "./projectStore";
import { useEditorStore } from "./editorStore";
import { defaultProject } from "../seed/defaultProject";
import { startProposal, type ProposalDraft } from "../domain/proposal";
import type { UrbanProject } from "../domain/types";

/**
 * Which city the student is looking at. The reference city is the open data as delivered; "my proposal" is
 * the reference plus the student's changes. The data files are never modified: changes live in the
 * browser's own storage (or in a file the group hands in) and can always be discarded to get the reference back.
 */
export type CityView = "proposal" | "reference";

interface ProposalState {
  /** The project as loaded (data plus any earlier saved proposal). Edits are measured against it. */
  loaded: UrbanProject | null;
  /** The open data exactly as delivered, kept untouched so the proposal can be compared against it. */
  reference: UrbanProject | null;
  /** A saved proposal existed in this browser when the city loaded, or the student saved one since. */
  hasSavedProposal: boolean;
  lastSavedAt: string | null;
  /** What is on screen. While "reference", the project store is locked and the proposal waits in `held`. */
  view: CityView;
  /** The student's project while the reference city is shown. */
  held: UrbanProject | null;
  /** The presentation panel replaces the editing tools. */
  presenting: boolean;
  /** The "Nueva propuesta para Pereira 2050" form is open. */
  newProposalOpen: boolean;
  markLoaded: (project: UrbanProject, fromSavedProposal: boolean) => void;
  markSaved: (at: string) => void;
  setReference: (reference: UrbanProject) => void;
  setPresenting: (presenting: boolean) => void;
  setNewProposalOpen: (open: boolean) => void;
}

export const useProposalStore = create<ProposalState>((set) => ({
  loaded: null,
  reference: null,
  hasSavedProposal: false,
  lastSavedAt: null,
  view: "proposal",
  held: null,
  presenting: false,
  newProposalOpen: false,
  markLoaded: (loaded, hasSavedProposal) => set({ loaded, hasSavedProposal, lastSavedAt: null, view: "proposal", held: null }),
  markSaved: (lastSavedAt) => set({ hasSavedProposal: true, lastSavedAt }),
  setReference: (reference) => set({ reference }),
  setPresenting: (presenting) => set({ presenting }),
  setNewProposalOpen: (newProposalOpen) => set({ newProposalOpen }),
}));

export type ProposalStatus = "reference" | "proposal";

/** "proposal" once the city has changes or a saved proposal; "reference" while it is exactly the loaded data. */
export function useProposalStatus(): ProposalStatus {
  const project = useProjectStore((s) => s.project);
  const loaded = useProposalStore((s) => s.loaded);
  const hasSavedProposal = useProposalStore((s) => s.hasSavedProposal);
  return hasSavedProposal || project !== (loaded ?? defaultProject) ? "proposal" : "reference";
}

/** The city the student made, even while the reference is on screen for comparison. */
export function proposalProject(): UrbanProject {
  const { view, held } = useProposalStore.getState();
  return view === "reference" && held ? held : useProjectStore.getState().project;
}

/** The delivered city, or the small demo project when the real city was not loaded. */
export function referenceProject(): UrbanProject {
  return useProposalStore.getState().reference ?? defaultProject;
}

/**
 * Shows the reference city on the same camera and locks the project: the proposal is kept aside, untouched,
 * and nothing can be edited, undone or saved until the student returns to it.
 */
export function showReferenceCity(): void {
  const proposal = useProposalStore.getState();
  if (proposal.view === "reference") return;
  const editor = useEditorStore.getState();
  editor.setEditMode(false);
  editor.clearSelection();
  const held = useProjectStore.getState().project;
  useProposalStore.setState({ view: "reference", held });
  useProjectStore.setState({ project: referenceProject(), locked: true });
}

/** Brings the student's own project back, with its undo history intact. */
export function showProposalCity(): void {
  const { view, held } = useProposalStore.getState();
  if (view !== "reference") return;
  useEditorStore.getState().clearSelection();
  useProposalStore.setState({ view: "proposal", held: null });
  useProjectStore.setState({ project: held ?? useProjectStore.getState().project, locked: false });
}

/** Makes `project` the student's proposal, replacing the previous one. Used by new proposals and file imports. */
export function adoptProposal(project: UrbanProject): void {
  useEditorStore.getState().clearSelection();
  useProjectStore.getState().setProject(project);
  useProposalStore.getState().markLoaded(useProjectStore.getState().project, true);
}

/** Starts a proposal from the reference city (never from an earlier proposal) and returns it. */
export function startNewProposal(draft: ProposalDraft, now = new Date().toISOString()): UrbanProject {
  adoptProposal(startProposal(referenceProject(), draft, now));
  return useProjectStore.getState().project;
}
