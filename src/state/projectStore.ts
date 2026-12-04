import { create } from "zustand";
import { UrbanProject } from "../domain/types";
import { ensureBolivarMonument } from "../domain/world/places";
import { defaultProject } from "../seed/defaultProject";

export type ProjectCommand<Args extends unknown[]> = (
  project: UrbanProject,
  ...args: Args
) => UrbanProject;

export const HISTORY_LIMIT = 100;

export interface ProjectState {
  project: UrbanProject;
  /** Earlier versions, oldest first. Projects are immutable, so this costs little memory. */
  past: UrbanProject[];
  future: UrbanProject[];
  /** Version before the open transaction; a transaction becomes one undo step. */
  transactionBase: UrbanProject | null;
  /**
   * True while the reference city is shown for comparison. Nothing can change the project then, so a stray
   * click, shortcut or autosave can never touch the student's proposal or the reference.
   */
  locked: boolean;
  dispatch: <Args extends unknown[]>(command: ProjectCommand<Args>, ...args: Args) => void;
  /** Replaces the whole project in one undoable step (for example, a road drawn with several edits). */
  commit: (project: UrbanProject) => void;
  undo: () => void;
  redo: () => void;
  beginTransaction: () => void;
  commitTransaction: () => void;
  cancelTransaction: () => void;
  setProject: (project: UrbanProject) => void;
  resetToDefault: () => void;
}

const record = (state: ProjectState, next: UrbanProject): Partial<ProjectState> => {
  if (state.locked || next === state.project) return {};
  if (state.transactionBase) return { project: next };
  return { project: next, past: [...state.past, state.project].slice(-HISTORY_LIMIT), future: [] };
};

export const useProjectStore = create<ProjectState>((set) => ({
  project: defaultProject,
  past: [],
  future: [],
  transactionBase: null,
  locked: false,
  dispatch: (command, ...args) => set((state) => record(state, command(state.project, ...args))),
  commit: (project) => set((state) => record(state, project)),
  undo: () =>
    set((state) => {
      if (state.locked || state.transactionBase || state.past.length === 0) return {};
      const previous = state.past[state.past.length - 1];
      return { project: previous, past: state.past.slice(0, -1), future: [state.project, ...state.future] };
    }),
  redo: () =>
    set((state) => {
      if (state.locked || state.transactionBase || state.future.length === 0) return {};
      const [next, ...rest] = state.future;
      return { project: next, past: [...state.past, state.project].slice(-HISTORY_LIMIT), future: rest };
    }),
  beginTransaction: () => set((state) => (state.locked || state.transactionBase ? {} : { transactionBase: state.project })),
  commitTransaction: () =>
    set((state) => {
      const base = state.transactionBase;
      if (!base) return {};
      if (base === state.project) return { transactionBase: null };
      return { transactionBase: null, past: [...state.past, base].slice(-HISTORY_LIMIT), future: [] };
    }),
  cancelTransaction: () =>
    set((state) => (state.transactionBase ? { project: state.transactionBase, transactionBase: null } : {})),
  // A loaded or imported project always has the monument as an editable building (older saves lack it).
  setProject: (project) => set({ project: ensureBolivarMonument(project), past: [], future: [], transactionBase: null, locked: false }),
  resetToDefault: () => set({ project: defaultProject, past: [], future: [], transactionBase: null, locked: false }),
}));
